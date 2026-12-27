// Command rabbit-hole-server serves the Rabbit Hole Field Guide and its agentic study
// chat. The chat agent is an `opencode serve` in its own pod (server/Dockerfile.agent);
// this process is the only thing that talks to it.
//
// Routes (app port, LISTEN):
//
//	GET  /                       the static app (STATIC_DIR)
//	GET  /healthz                204, for the kubelet (no auth: it says nothing about anyone)
//	/auth/v1/*                   allowlisted reverse proxy to GoTrue (gotrue_proxy.go)
//	GET  /api/health             {"chat":bool,"dictation":bool,"progress":bool}
//	POST /api/chat               {slug,question,highlight,context} -> 202 {turn}
//	                             (slug `claim--<id>`: a side-section claim's thread, claim_chat.go)
//	GET  /api/stream?slug=       SSE of the user's thread on the topic (hub.go)
//	POST /api/stop               {slug}
//	GET  /api/threads?slug=      the user's history on the topic
//	GET  /api/studio             the module studio's state (studio.go); slug `studio` is its thread
//	POST /api/studio/cancel      cancel the learner's running module build
//	POST /api/stt                multipart `audio` -> {text}
//	GET|PUT /api/progress        the user's merged progress (progress.go)
//
// 🔴 EVERY /api/* route needs a GoTrue access token (`Authorization: Bearer`, auth.go): routes()
// registers them only through apiRoute, which wraps requireUser, and the route-ledger test reads the
// mux's patterns back to prove it. Chat threads are per USER and topic.
//
// Every POST also needs the header `X-RH-Chat: 1` — a custom header a cross-site form or
// simple request cannot send.
//
// LLM proxy port (LLM_LISTEN): POST /llm/v1/{chat/completions,responses} (llmproxy.go), and, when
// AGENT_TOOLS_TOKEN is set, the module-builder MCP endpoint /agent/mcp (agenttools.go).
//
// MCP port (MCP_LISTEN, only when MCP_TOKEN is set): read-only MCP server at /mcp (mcp.go) and the owner API
// at /owner/ (owner.go).
package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"math"
	"net"
	"net/http"
	"net/url"
	"os"
	"os/signal"
	"path/filepath"
	"strconv"
	"strings"
	"syscall"
	"time"
)

type config struct {
	Listen, LLMListen, StaticDir  string
	OpencodeURL, OpencodePassword string
	Workspace                     string
	TurnDeadline                  time.Duration
	BuildDeadline                 time.Duration // BUILD_DEADLINE: a studio (module build) turn's deadline
	BuildIdleTimeout              time.Duration // BUILD_IDLE_TIMEOUT: an open build with no turn and no activity this long is closed (studio.go)
	STTURL, STTToken              string
	OpenRouterKey, LLMProxyToken  string
	LLMUpstream, Model            string
	GoTrueURL, JWTSecret          string
	JWTAudience, JWTIssuer        string
	DatabaseURL                   string
	LegacyThreadsUser             string
	ChatAllowedUsers              string
	MCPListen, MCPToken           string // mcp.go; MCP_TOKEN unset = no MCP listener
	StudyIndex                    string
	SiteURL                       string        // SITE_URL: public origin, no trailing slash; "" = none
	BuildCapUSD                   float64       // BUILD_CAP_USD: hard spend cap per module build (budget.go)
	PriceRefresh                  time.Duration // PRICE_REFRESH: how often model prices are re-fetched
	ReviewModel                   string        // REVIEW_MODEL: extra model builds may bill (P4 reviewer); "" = none
	AgentToolsToken               string        // AGENT_TOOLS_TOKEN: bearer for /agent/mcp (agenttools.go); "" = endpoint off
	ModuleValidatorDir            string        // MODULE_VALIDATOR_DIR: lib/validate-module.mjs + app.js + lesson-engine.js + static-slugs.txt
	NodeBin                       string        // NODE_BIN: the node binary that runs the validator
	BookLoCSRUHTTP                bool          // BOOK_LOC_SRU_HTTP=1: ask LoC's plain-HTTP SRU gateway (lx2.loc.gov:210) instead of https lccn.loc.gov (bookclient.go)
	EmbedModel                    string        // EMBED_MODEL: the OpenRouter embedding model for book gap matrices (bookembed.go)
	BookJobCapUSD                 float64       // BOOK_JOB_CAP_USD: hard spend cap of one book job, embeddings included (bookembed.go)
	BookJudgeModel                string        // BOOK_JUDGE_MODEL: the book judge (bookjudge.go); default REVIEW_MODEL, else meta/muse-ember-1.1
}

func env(k, def string) string {
	if v := os.Getenv(k); v != "" {
		return v
	}
	return def
}

func loadConfig() config {
	d, err := time.ParseDuration(env("TURN_DEADLINE", "15m"))
	if err != nil || d <= 0 {
		log.Fatalf("TURN_DEADLINE: %q is not a positive duration", os.Getenv("TURN_DEADLINE"))
	}
	buildDeadline, err := time.ParseDuration(env("BUILD_DEADLINE", "45m"))
	if err != nil || buildDeadline <= 0 {
		log.Fatalf("BUILD_DEADLINE: %q is not a positive duration", os.Getenv("BUILD_DEADLINE"))
	}
	buildIdle, err := time.ParseDuration(env("BUILD_IDLE_TIMEOUT", "20m"))
	if err != nil || buildIdle <= 0 {
		log.Fatalf("BUILD_IDLE_TIMEOUT: %q is not a positive duration", os.Getenv("BUILD_IDLE_TIMEOUT"))
	}
	buildCap, err := strconv.ParseFloat(env("BUILD_CAP_USD", "5"), 64)
	if err != nil || !(buildCap > 0) || math.IsInf(buildCap, 0) {
		log.Fatalf("BUILD_CAP_USD: %q is not a positive number of dollars", os.Getenv("BUILD_CAP_USD"))
	}
	bookJobCap, err := strconv.ParseFloat(env("BOOK_JOB_CAP_USD", strconv.FormatFloat(defaultBookJobCap, 'f', -1, 64)), 64)
	if err != nil || !(bookJobCap > 0) || math.IsInf(bookJobCap, 0) {
		log.Fatalf("BOOK_JOB_CAP_USD: %q is not a positive number of dollars", os.Getenv("BOOK_JOB_CAP_USD"))
	}
	priceRefresh, err := time.ParseDuration(env("PRICE_REFRESH", "1h"))
	if err != nil || priceRefresh <= 0 {
		log.Fatalf("PRICE_REFRESH: %q is not a positive duration", os.Getenv("PRICE_REFRESH"))
	}
	return config{
		BuildCapUSD:        buildCap,
		PriceRefresh:       priceRefresh,
		ReviewModel:        os.Getenv("REVIEW_MODEL"),
		AgentToolsToken:    os.Getenv("AGENT_TOOLS_TOKEN"),
		ModuleValidatorDir: env("MODULE_VALIDATOR_DIR", "/srv/validator"),
		NodeBin:            env("NODE_BIN", "node"),
		BookLoCSRUHTTP:     os.Getenv("BOOK_LOC_SRU_HTTP") == "1",
		EmbedModel:         env("EMBED_MODEL", defaultEmbedModel),
		BookJudgeModel:     env("BOOK_JUDGE_MODEL", env("REVIEW_MODEL", defaultBookJudgeModel)),
		BookJobCapUSD:      bookJobCap,
		Listen:             env("LISTEN", ":8080"),
		LLMListen:          env("LLM_LISTEN", ""),
		StaticDir:          env("STATIC_DIR", "."),
		OpencodeURL:        env("OPENCODE_URL", ""),
		OpencodePassword:   os.Getenv("OPENCODE_SERVER_PASSWORD"),
		Workspace:          env("AGENT_WORKSPACE", "/data/workspace"),
		TurnDeadline:       d,
		BuildDeadline:      buildDeadline,
		BuildIdleTimeout:   buildIdle,
		STTURL:             env("STT_URL", ""),
		STTToken:           os.Getenv("STT_TOKEN"),
		OpenRouterKey:      os.Getenv("OPENROUTER_API_KEY"),
		LLMProxyToken:      os.Getenv("LLM_PROXY_TOKEN"),
		LLMUpstream:        env("LLM_UPSTREAM", "https://openrouter.ai/api/v1"),
		Model:              env("LLM_MODEL", "openai/gpt-6-luna"),
		GoTrueURL:          env("GOTRUE_URL", ""),
		JWTSecret:          os.Getenv("GOTRUE_JWT_SECRET"),
		JWTAudience:        env("JWT_AUD", "authenticated"),
		JWTIssuer:          env("JWT_ISSUER", ""),
		DatabaseURL:        os.Getenv("DATABASE_URL"),
		LegacyThreadsUser:  strings.ToLower(os.Getenv("LEGACY_THREADS_USER")),
		ChatAllowedUsers:   os.Getenv("CHAT_ALLOWED_USERS"),
		MCPListen:          env("MCP_LISTEN", ":8092"),
		MCPToken:           os.Getenv("MCP_TOKEN"),
		StudyIndex:         env("STUDY_INDEX", "/srv/mcp/study-index.json"),
		SiteURL:            mustSiteURL(os.Getenv("SITE_URL")),
	}
}

func mustSiteURL(raw string) string {
	u, err := parseSiteURL(raw)
	if err != nil {
		log.Fatalf("SITE_URL: %v", err)
	}
	return u
}

// parseSiteURL validates SITE_URL, the deployment's public origin (e.g. https://tangent.example),
// and returns it without a trailing slash. Empty stays empty: no attribution header and a
// root-relative og:image. It is written into HTML and a request header, so anything beyond
// scheme + host + path (a query, a fragment, a quote) is refused rather than escaped.
func parseSiteURL(raw string) (string, error) {
	if raw == "" {
		return "", nil
	}
	u, err := url.Parse(raw)
	if err != nil || (u.Scheme != "http" && u.Scheme != "https") || u.Host == "" || u.User != nil ||
		u.RawQuery != "" || u.Fragment != "" || strings.ContainsAny(raw, "\"'<> ?#") {
		return "", fmt.Errorf("%q is not an absolute http(s) URL like https://tangent.example", raw)
	}
	return strings.TrimRight(raw, "/"), nil
}

// listenAddrsCollide reports whether two listen addresses would fight over one socket: the same
// port, and hosts that overlap — equal, either one a wildcard ("", 0.0.0.0, ::), or "localhost"
// against itself or any loopback IP (it may resolve to 127.0.0.1 or ::1). Distinct specific hosts
// on one port (127.0.0.1 vs 10.0.0.1, even 127.0.0.1 vs 127.0.0.2) can both bind, so they do not.
// Unparseable addresses count as colliding: a bad address must fail config, never start.
func listenAddrsCollide(a, b string) bool {
	ha, pa, errA := net.SplitHostPort(a)
	hb, pb, errB := net.SplitHostPort(b)
	if errA != nil || errB != nil {
		return true
	}
	if pa != pb {
		return false
	}
	if isWildcardHost(ha) || isWildcardHost(hb) {
		return true
	}
	if isLocalhost(ha) || isLocalhost(hb) {
		return isLoopbackHost(ha) && isLoopbackHost(hb)
	}
	if ipa, ipb := net.ParseIP(ha), net.ParseIP(hb); ipa != nil && ipb != nil {
		return ipa.Equal(ipb)
	}
	return strings.EqualFold(ha, hb) // hostnames: not resolved here, compared by name
}

func isWildcardHost(h string) bool {
	ip := net.ParseIP(h)
	return h == "" || (ip != nil && ip.IsUnspecified())
}

func isLocalhost(h string) bool { return strings.EqualFold(h, "localhost") }

func isLoopbackHost(h string) bool {
	ip := net.ParseIP(h)
	return isLocalhost(h) || (ip != nil && ip.IsLoopback())
}

func writeJSON(w http.ResponseWriter, code int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(code)
	_ = json.NewEncoder(w).Encode(v)
}

type app struct {
	cfg           config
	hub           *hub // nil when OPENCODE_URL is unset: chat unavailable
	stt           *sttProxy
	auth          *jwtVerifier  // nil: every /api route answers 503
	gotrue        http.Handler  // nil when GOTRUE_URL is unset
	progressStore progressStore // nil when DATABASE_URL is unset
	moduleStore   *moduleStore  // modules.go; nil when DATABASE_URL is unset
	gate          *chatGate     // chatgate.go; nil = chat closed for everyone
	ledger        *buildLedger  // budget.go; nil when DATABASE_URL is unset: no module builds
	llm           *llmProxy     // llmproxy.go; nil when LLM_LISTEN is unset
	studio        *studio       // studio.go; nil when chat is unavailable (no hub)
	books         *bookService  // books.go; nil when DATABASE_URL is unset
	studyIdx      *studyIndex   // STUDY_INDEX, loaded with the database: the built-in topics grounds may name (ground_store.go)
}

func (a *app) chatReady() bool { return a.hub != nil && a.hub.connected.Load() && a.gate.Open() }

func requirePost(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodPost {
			writeJSON(w, http.StatusMethodNotAllowed, map[string]string{"error": "POST only"})
			return
		}
		if r.Header.Get("X-RH-Chat") != "1" {
			writeJSON(w, http.StatusForbidden, map[string]string{"error": "missing X-RH-Chat header"})
			return
		}
		next(w, r)
	}
}

func (a *app) slugParam(w http.ResponseWriter, r *http.Request) (string, bool) {
	slug := r.URL.Query().Get("slug")
	if !slugRE.MatchString(slug) {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid topic slug"})
		return "", false
	}
	if a.hub == nil {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "chat is not configured on this server"})
		return "", false
	}
	return slug, true
}

func (a *app) health(w http.ResponseWriter, r *http.Request) {
	body := map[string]any{"chat": a.chatReady(), "dictation": a.stt.enabled(), "progress": a.progressStore != nil}
	if ok, why := a.gate.Permits(userFrom(r).ID); !ok && a.hub != nil {
		body["chatDisabled"] = why
	}
	writeJSON(w, http.StatusOK, body)
}

func (a *app) chat(w http.ResponseWriter, r *http.Request) {
	if a.hub == nil {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "chat is not configured on this server"})
		return
	}
	var req ChatRequest
	dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 256<<10))
	if err := dec.Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "body is not a chat request"})
		return
	}
	if err := req.Validate(); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}
	if req.Slug == studioSlug && a.studio == nil {
		writeJSON(w, errNoStudio.code, map[string]string{"error": errNoStudio.msg})
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 30*time.Second)
	defer cancel()
	id, err := a.hub.StartTurn(ctx, userFrom(r).ID, req)
	var ref *refusal
	switch {
	case errors.Is(err, errBusy):
		writeJSON(w, http.StatusConflict, map[string]string{"error": err.Error()})
	case errors.As(err, &ref): // the build lock, a build that cannot start (studio.go)
		writeJSON(w, ref.code, map[string]string{"error": ref.msg})
	case err != nil:
		log.Printf("chat %s: %v", req.Slug, err)
		writeJSON(w, http.StatusBadGateway, map[string]string{"error": "the agent could not take the question right now"})
	default:
		writeJSON(w, http.StatusAccepted, map[string]string{"turn": id})
	}
}

func (a *app) stop(w http.ResponseWriter, r *http.Request) {
	if a.hub == nil {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "chat is not configured on this server"})
		return
	}
	var body struct {
		Slug string `json:"slug"`
	}
	if json.NewDecoder(http.MaxBytesReader(w, r.Body, 4<<10)).Decode(&body) != nil || !slugRE.MatchString(body.Slug) {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid topic slug"})
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 10*time.Second)
	defer cancel()
	if err := a.hub.Stop(ctx, topicKey{User: userFrom(r).ID, Slug: body.Slug}); err != nil {
		log.Printf("stop %s: %v", body.Slug, err)
		writeJSON(w, http.StatusBadGateway, map[string]string{"error": "could not stop the agent"})
		return
	}
	writeJSON(w, http.StatusOK, map[string]bool{"stopped": true})
}

func (a *app) threads(w http.ResponseWriter, r *http.Request) {
	slug, ok := a.slugParam(w, r)
	if !ok {
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 15*time.Second)
	defer cancel()
	th, err := a.hub.LoadThread(ctx, topicKey{User: userFrom(r).ID, Slug: slug})
	if err != nil {
		log.Printf("threads %s: %v", slug, err)
		writeJSON(w, http.StatusBadGateway, map[string]string{"error": "could not load the history"})
		return
	}
	writeJSON(w, http.StatusOK, th)
}

const sseKeepalive = 15 * time.Second // well inside Cloudflare's 100 s origin read timeout

func (a *app) stream(w http.ResponseWriter, r *http.Request) {
	slug, ok := a.slugParam(w, r)
	if !ok {
		return
	}
	fl, ok := w.(http.Flusher)
	if !ok {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "streaming unsupported"})
		return
	}
	ch, replay, running, turnID, cancel := a.hub.Subscribe(topicKey{User: userFrom(r).ID, Slug: slug})
	defer cancel()
	h := w.Header()
	h.Set("Content-Type", "text/event-stream")
	h.Set("Cache-Control", "no-store")
	h.Set("X-Accel-Buffering", "no")
	w.WriteHeader(http.StatusOK)
	send := func(ev browserEvent) error {
		b, _ := json.Marshal(ev)
		if _, err := w.Write([]byte("data: " + string(b) + "\n\n")); err != nil {
			return err
		}
		fl.Flush()
		return nil
	}
	if send(browserEvent{Type: "hello", Running: running, Turn: turnID}) != nil {
		return
	}
	for _, ev := range replay {
		if send(ev) != nil {
			return
		}
	}
	tick := time.NewTicker(sseKeepalive)
	defer tick.Stop()
	for {
		select {
		case <-r.Context().Done():
			return
		case ev, ok := <-ch:
			if !ok {
				return // dropped as a slow subscriber; the browser reconnects
			}
			if send(ev) != nil {
				return
			}
		case <-tick.C:
			if _, err := w.Write([]byte(": keepalive\n\n")); err != nil {
				return
			}
			fl.Flush()
		}
	}
}

// ogImageRel is index.html's og:image as shipped: root-relative, so the source names no host.
// Link previews need an absolute URL, so with SITE_URL set staticHandler serves "/" with this
// attribute prefixed by the site URL (and nothing else in the page changed).
const ogImageRel = `<meta property="og:image" content="/`

// staticHandler serves the app. Only the web files are in STATIC_DIR (the image copies
// them explicitly), so nothing else of the repo is reachable.
func staticHandler(dir, siteURL string) http.Handler {
	fs := http.FileServer(http.Dir(dir))
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet && r.Method != http.MethodHead {
			http.Error(w, "method not allowed", http.StatusMethodNotAllowed)
			return
		}
		if strings.HasPrefix(r.URL.Path, "/api/") {
			writeJSON(w, http.StatusNotFound, map[string]string{"error": "no such route"})
			return
		}
		ext := filepath.Ext(r.URL.Path)
		if r.URL.Path == "/" || ext == ".html" || ext == ".js" || ext == ".css" || ext == ".md" {
			w.Header().Set("Cache-Control", "no-cache")
		}
		// Narration clips (narration/out/**/*.webm) are audio-only WebM/Opus. Go's built-in MIME table has
		// no .webm and distroless ships no /etc/mime.types, so FileServer would sniff "video/webm"; say
		// what it is. (FileServer keeps a preset Content-Type and still answers Range requests.)
		if ext == ".webm" {
			w.Header().Set("Content-Type", "audio/webm")
		}
		if siteURL != "" && r.URL.Path == "/" && serveIndexWithSiteURL(w, r, dir, siteURL) {
			return
		}
		fs.ServeHTTP(w, r)
	})
}

// serveIndexWithSiteURL serves dir/index.html with its og:image made absolute. It returns false
// (and writes nothing) when there is no index.html to read, so FileServer answers as before.
func serveIndexWithSiteURL(w http.ResponseWriter, r *http.Request, dir, siteURL string) bool {
	f, err := os.Open(filepath.Join(dir, "index.html"))
	if err != nil {
		return false
	}
	defer f.Close()
	st, err := f.Stat()
	if err != nil || st.IsDir() {
		return false
	}
	raw, err := io.ReadAll(f)
	if err != nil {
		return false
	}
	page := strings.ReplaceAll(string(raw), ogImageRel, `<meta property="og:image" content="`+siteURL+`/`)
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	http.ServeContent(w, r, "index.html", st.ModTime(), strings.NewReader(page))
	return true
}

// securityHeaders: the CSP is defence in depth behind chat-panel.js's escaping —
// even an injected <img onerror> or <script> from model output could not run.
func securityHeaders(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		h := w.Header()
		h.Set("Content-Security-Policy", "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; media-src 'self' blob:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'")
		h.Set("X-Content-Type-Options", "nosniff")
		h.Set("Referrer-Policy", "same-origin")
		h.Set("Permissions-Policy", "microphone=(self), camera=(), geolocation=()")
		next.ServeHTTP(w, r)
	})
}

// routeMux is a ServeMux that remembers its patterns, so a test can enumerate exactly what the
// router serves (Go's ServeMux cannot list them) and prove every /api pattern is behind requireUser.
//
// 🔴 The ServeMux is a PRIVATE field, not embedded: embedding promoted Handle/HandleFunc, so a route
// could be registered past the ledger (audit of PR #8). handle() is the only way in.
type routeMux struct {
	mux      *http.ServeMux
	patterns []string
	authed   map[string]bool
}

func (m *routeMux) handle(pattern string, h http.Handler, authed bool) {
	m.patterns = append(m.patterns, pattern)
	m.authed[pattern] = authed
	m.mux.Handle(pattern, h)
}

func (m *routeMux) ServeHTTP(w http.ResponseWriter, r *http.Request) { m.mux.ServeHTTP(w, r) }

// apiRoute is the only way an /api route is registered: always behind requireUser.
func (a *app) apiRoute(m *routeMux, pattern string, h http.HandlerFunc) {
	m.handle(pattern, a.requireUser(h), true)
}

func (a *app) buildMux() *routeMux {
	m := &routeMux{mux: http.NewServeMux(), authed: map[string]bool{}}
	a.apiRoute(m, "/api/health", a.health)
	// The chat routes also need the chat gate (chatgate.go): the agent is shared by all users.
	a.apiRoute(m, "/api/chat", a.requireChatUser(requirePost(a.chat)))
	a.apiRoute(m, "/api/stop", a.requireChatUser(requirePost(a.stop)))
	a.apiRoute(m, "/api/stt", a.requireChatUser(requirePost(a.stt.ServeHTTP)))
	a.apiRoute(m, "/api/threads", a.requireChatUser(a.threads))
	a.apiRoute(m, "/api/stream", a.requireChatUser(a.stream))
	// The module studio (studio.go): its thread is slug `studio` on the chat routes above.
	a.apiRoute(m, "/api/studio", a.requireChatUser(a.studioStatus))
	a.apiRoute(m, "/api/studio/cancel", a.requireChatUser(requirePost(a.studioCancel)))
	a.apiRoute(m, "/api/progress", a.progress)
	// User modules (modules.go): read + delete only, for the people who may chat (they build them).
	a.apiRoute(m, "/api/modules", a.requireChatUser(a.modules))
	a.apiRoute(m, "/api/modules/", a.requireChatUser(a.modules))
	// Base export (module_export.go): a published module as a base-topic kit. More specific than
	// "/api/modules/", so the mux sends exactly GET .../{slug}/export here.
	a.apiRoute(m, "GET /api/modules/{slug}/export", a.requireChatUser(a.moduleExport))
	// Books (books.go, design claudedocs/book-mapping-design.md P1): resolve, add to the shelf, read one.
	a.apiRoute(m, "POST /api/books/resolve", a.requireChatUser(requirePost(a.booksResolve)))
	a.apiRoute(m, "POST /api/books", a.requireChatUser(requirePost(a.booksAdd)))
	a.apiRoute(m, "GET /api/books/{id}", a.requireChatUser(a.bookGet))
	// P2 (booklinks.go, bookdiscover.go): the shelf with its topic links, and module -> books discovery.
	a.apiRoute(m, "GET /api/books", a.requireChatUser(a.booksList))
	a.apiRoute(m, "GET /api/books/discover", a.requireChatUser(a.booksDiscover))
	// P3 (bookgaps.go): a book's chapter x concept matrices (all links, or one topic's).
	a.apiRoute(m, "GET /api/books/{id}/gaps", a.requireChatUser(a.bookGaps))
	// P4 (bookjudge.go): the judge's plan and cost (GET), and a run, ON REQUEST only (POST).
	a.apiRoute(m, "GET /api/books/{id}/judge", a.requireChatUser(a.bookJudgePlan))
	a.apiRoute(m, "POST /api/books/{id}/judge", a.requireChatUser(requirePost(a.bookJudge)))
	// P5 (bookcandidates.go): missing-module candidates merged across the shelf, dismiss, and "Build a
	// module from these chapters" (a candidate's, or chosen chapters of one book): a seeded studio build.
	a.apiRoute(m, "GET /api/books/candidates", a.requireChatUser(a.bookCandidates))
	a.apiRoute(m, "POST /api/books/candidates/{id}/dismiss", a.requireChatUser(requirePost(a.bookCandidateDismiss)))
	a.apiRoute(m, "POST /api/books/candidates/{id}/build", a.requireChatUser(requirePost(a.bookCandidateBuild)))
	a.apiRoute(m, "POST /api/books/{id}/build", a.requireChatUser(requirePost(a.bookBuild)))
	// Grounding (ground_web.go, claudedocs/grounding-design.md §3 rule 6): the session user's grounded
	// claims, and the review mark — set ONLY here, under the operator's own session, never over MCP.
	a.apiRoute(m, "GET /api/ground/claims", a.groundClaims)
	a.apiRoute(m, "POST /api/ground/review", requirePost(a.groundReview))
	// Any other /api path: still a 401 without a token, a JSON 404 with one.
	apiNotFound := func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "no such route"})
	}
	a.apiRoute(m, "/api/", apiNotFound)
	a.apiRoute(m, "/api", apiNotFound) // else the mux 301s it to /api/
	gotrue := a.gotrue
	if gotrue == nil {
		gotrue = http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "sign-in is not configured on this server"})
		})
	}
	m.handle("/auth/v1/", gotrue, false)
	m.handle("/healthz", http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { w.WriteHeader(http.StatusNoContent) }), false)
	m.handle("/", staticHandler(a.cfg.StaticDir, a.cfg.SiteURL), false)
	return m
}

func (a *app) routes() http.Handler { return securityHeaders(a.buildMux()) }

func main() {
	cfg := loadConfig()
	if err := agentToolsConfigError(cfg); err != nil {
		log.Fatal(err)
	}
	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	a := &app{cfg: cfg, stt: newSTTProxy(cfg.STTURL, cfg.STTToken)}
	// Fail closed: without the GoTrue secret no /api route could verify anyone.
	if len(cfg.JWTSecret) < 32 {
		log.Fatal("GOTRUE_JWT_SECRET must be set (at least 32 bytes): every /api route verifies a GoTrue token")
	}
	a.auth = newJWTVerifier(cfg.JWTSecret, cfg.JWTAudience, cfg.JWTIssuer)
	if cfg.LegacyThreadsUser != "" && !uuidRE.MatchString(cfg.LegacyThreadsUser) {
		log.Fatalf("LEGACY_THREADS_USER %q is not a GoTrue user id (UUID)", cfg.LegacyThreadsUser)
	}
	if cfg.GoTrueURL != "" {
		p, err := newGoTrueProxy(cfg.GoTrueURL)
		if err != nil {
			log.Fatalf("GOTRUE_URL: %v", err)
		}
		a.gotrue = p
	} else {
		log.Printf("GOTRUE_URL unset: /auth/v1 answers 503 (no sign-in)")
	}
	if cfg.DatabaseURL != "" {
		sctx, cancel := context.WithTimeout(ctx, 60*time.Second)
		store, err := openProgressStore(sctx, cfg.DatabaseURL)
		cancel()
		if err != nil {
			log.Fatalf("progress store: %v", err)
		}
		defer store.Close()
		a.progressStore = store
		a.moduleStore = newModuleStore(store.pool)
		a.books = newBookService(store.pool, newBookClient(cfg.BookLoCSRUHTTP))
		a.books.mods = a.moduleStore
		// P2: topic links need the study index's crosswalk (lib/topic-anchors.json, exported). Without
		// it books still work; they are just not linked to topics.
		// Grounded claims (ground_store.go) may name the built-in topics too.
		if idx, err := loadStudyIndex(cfg.StudyIndex); err != nil {
			log.Printf("STUDY_INDEX: %v: books are not linked to topics, and claim grounds can name modules only", err)
		} else {
			a.studyIdx = idx
			if xw, err := newCrosswalk(idx); err != nil {
				log.Printf("books: %v: books are not linked to topics", err)
			} else {
				a.books.xw = xw
			}
		}
		if cfg.BookLoCSRUHTTP {
			log.Printf("BOOK_LOC_SRU_HTTP=1: LoC MARC records come from plain-HTTP lx2.loc.gov:210 (needs an egress rule for port 210)")
		}
		// Module-build ledger. Prices for every model a build may bill are fetched now and
		// every PRICE_REFRESH; until they load, StartBuild refuses (fail closed).
		prices := newPriceBook(cfg.LLMUpstream, cfg.OpenRouterKey, cfg.Model, cfg.ReviewModel)
		a.ledger = newBuildLedger(store.pool, prices)
		if err := a.ledger.FailStaleBuilds(ctx); err != nil {
			log.Fatalf("build ledger: %v", err)
		}
		if cfg.OpenRouterKey != "" {
			go prices.Run(ctx, cfg.PriceRefresh)
			// P3: book gap matrices use embeddings, priced from /embeddings/models and billed to book
			// jobs (rh.book_jobs, BOOK_JOB_CAP_USD), never to a module build.
			eprices := newEmbedPriceBook(cfg.LLMUpstream, cfg.OpenRouterKey, cfg.EmbedModel)
			a.books.embed = newEmbedder(store.pool, cfg.LLMUpstream, cfg.OpenRouterKey, cfg.EmbedModel, cfg.SiteURL, cfg.BookJobCapUSD, eprices)
			go eprices.Run(ctx, cfg.PriceRefresh)
			// P4: the judge, ON REQUEST only (POST /api/books/{id}/judge, judge_book), priced from /models
			// in its own book and billed to book jobs like the embeddings.
			jprices := newPriceBook(cfg.LLMUpstream, cfg.OpenRouterKey, cfg.BookJudgeModel)
			a.books.judge = newJudger(cfg.LLMUpstream, cfg.OpenRouterKey, cfg.BookJudgeModel, cfg.SiteURL, cfg.BookJobCapUSD, jprices)
			go jprices.Run(ctx, cfg.PriceRefresh)
			log.Printf("books: embeddings %s, judge %s (on request), book job cap $%.2f", cfg.EmbedModel, cfg.BookJudgeModel, cfg.BookJobCapUSD)
		} else {
			log.Printf("OPENROUTER_API_KEY unset: no model prices, so module builds cannot start (and book matrices are lexical only)")
		}
	} else {
		log.Printf("DATABASE_URL unset: progress sync unavailable")
	}
	var lister userLister
	if cfg.GoTrueURL != "" {
		lister = goTrueUserLister(cfg.GoTrueURL, cfg.JWTSecret)
	}
	a.gate = newChatGate(parseAllowedUsers(cfg.ChatAllowedUsers), lister)
	go a.gate.Run(ctx)
	if cfg.OpencodeURL != "" {
		a.hub = newHub(newOpencodeClient(cfg.OpencodeURL, cfg.OpencodePassword), cfg.TurnDeadline, cfg.Workspace, cfg.LegacyThreadsUser)
		// Claim chats need the study index whether or not the MCP server is on.
		if idx, err := loadStudyIndex(cfg.StudyIndex); err != nil {
			log.Printf("STUDY_INDEX: %v: chats about claims are refused", err)
		} else {
			a.hub.claims = newClaimBook(idx)
		}
		go a.hub.Run(ctx)
	} else {
		log.Printf("OPENCODE_URL unset: serving the app with chat unavailable")
	}

	srv := &http.Server{Addr: cfg.Listen, Handler: a.routes(), ReadHeaderTimeout: 10 * time.Second}
	servers := []*http.Server{srv}
	var builderTools *agentTools // the module-builder tools, when on: recover_build publishes through them
	if cfg.LLMListen != "" {
		if cfg.OpenRouterKey == "" || cfg.LLMProxyToken == "" {
			log.Fatal("LLM_LISTEN needs OPENROUTER_API_KEY and LLM_PROXY_TOKEN")
		}
		lmux := http.NewServeMux()
		a.llm = newLLMProxy(cfg.LLMUpstream, cfg.OpenRouterKey, cfg.LLMProxyToken, cfg.Model, cfg.SiteURL)
		a.llm.lifetime = ctx // ends the background /generation lookups on shutdown
		if a.ledger != nil {
			a.llm.ledger, a.llm.prices = a.ledger, a.ledger.prices
		}
		lmux.Handle("/llm/v1/", a.llm)
		if cfg.AgentToolsToken != "" {
			t, err := a.newAgentTools()
			if err != nil {
				log.Fatalf("AGENT_TOOLS_TOKEN: %v", err)
			}
			builderTools = t
			lmux.Handle("/agent/mcp", agentToolsHandler(cfg.AgentToolsToken, t))
			log.Printf("agent tools: /agent/mcp on %s (validator %s, %d static slugs, review model %q)", cfg.LLMListen, cfg.ModuleValidatorDir, len(t.staticSlugs), cfg.ReviewModel)
		} else {
			log.Printf("AGENT_TOOLS_TOKEN unset: module-builder tools disabled")
		}
		lmux.HandleFunc("/healthz", func(w http.ResponseWriter, r *http.Request) { w.WriteHeader(http.StatusNoContent) })
		servers = append(servers, &http.Server{Addr: cfg.LLMListen, Handler: lmux, ReadHeaderTimeout: 10 * time.Second})
	}
	if a.hub != nil {
		// After the LLM proxy: the studio clears its budget latch and hears its budget trips.
		a.studio = newStudio(a.hub, a.ledger, a.moduleStore, a.llm, cfg.BuildCapUSD, cfg.BuildDeadline)
		a.studio.idleTimeout = cfg.BuildIdleTimeout
		a.studio.books = a.books // a seeded build's publish: its candidate built, its books re-mapped
		a.studio.tools = builderTools
		go a.studio.runIdleReaper(ctx)
	}
	if ms, err := mcpServerFor(cfg, a.hub, a.tutorGuards(), a.moduleStore, a.studio, a.books); err != nil {
		log.Fatalf("MCP: %v", err)
	} else if ms != nil {
		ms.Handler = a.withOwnerAPI(cfg.MCPToken, cfg.LegacyThreadsUser, ms.Handler)
		servers = append(servers, ms)
	} else {
		log.Printf("MCP_TOKEN unset: MCP server disabled")
	}
	for _, s := range servers {
		go func(s *http.Server) {
			log.Printf("listening on %s", s.Addr)
			if err := s.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
				log.Fatal(err)
			}
		}(s)
	}
	<-ctx.Done()
	sctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	for _, s := range servers {
		_ = s.Shutdown(sctx)
	}
}
