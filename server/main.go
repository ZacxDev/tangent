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
//	GET  /api/stream?slug=       SSE of the user's thread on the topic (hub.go)
//	POST /api/stop               {slug}
//	GET  /api/threads?slug=      the user's history on the topic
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
// LLM proxy port (LLM_LISTEN): POST /llm/v1/{chat/completions,responses} (llmproxy.go).
//
// MCP port (MCP_LISTEN, only when MCP_TOKEN is set): read-only MCP server at /mcp (mcp.go).
package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net"
	"net/http"
	"net/url"
	"os"
	"os/signal"
	"path/filepath"
	"strings"
	"syscall"
	"time"
)

type config struct {
	Listen, LLMListen, StaticDir  string
	OpencodeURL, OpencodePassword string
	Workspace                     string
	TurnDeadline                  time.Duration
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
	SiteURL                       string // SITE_URL: public origin, no trailing slash; "" = none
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
	return config{
		Listen:            env("LISTEN", ":8080"),
		LLMListen:         env("LLM_LISTEN", ""),
		StaticDir:         env("STATIC_DIR", "."),
		OpencodeURL:       env("OPENCODE_URL", ""),
		OpencodePassword:  os.Getenv("OPENCODE_SERVER_PASSWORD"),
		Workspace:         env("AGENT_WORKSPACE", "/data/workspace"),
		TurnDeadline:      d,
		STTURL:            env("STT_URL", ""),
		STTToken:          os.Getenv("STT_TOKEN"),
		OpenRouterKey:     os.Getenv("OPENROUTER_API_KEY"),
		LLMProxyToken:     os.Getenv("LLM_PROXY_TOKEN"),
		LLMUpstream:       env("LLM_UPSTREAM", "https://openrouter.ai/api/v1"),
		Model:             env("LLM_MODEL", "openai/gpt-6-luna"),
		GoTrueURL:         env("GOTRUE_URL", ""),
		JWTSecret:         os.Getenv("GOTRUE_JWT_SECRET"),
		JWTAudience:       env("JWT_AUD", "authenticated"),
		JWTIssuer:         env("JWT_ISSUER", ""),
		DatabaseURL:       os.Getenv("DATABASE_URL"),
		LegacyThreadsUser: strings.ToLower(os.Getenv("LEGACY_THREADS_USER")),
		ChatAllowedUsers:  os.Getenv("CHAT_ALLOWED_USERS"),
		MCPListen:         env("MCP_LISTEN", ":8092"),
		MCPToken:          os.Getenv("MCP_TOKEN"),
		StudyIndex:        env("STUDY_INDEX", "/srv/mcp/study-index.json"),
		SiteURL:           mustSiteURL(os.Getenv("SITE_URL")),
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
	gate          *chatGate     // chatgate.go; nil = chat closed for everyone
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
	ctx, cancel := context.WithTimeout(r.Context(), 30*time.Second)
	defer cancel()
	id, err := a.hub.StartTurn(ctx, userFrom(r).ID, req)
	switch {
	case errors.Is(err, errBusy):
		writeJSON(w, http.StatusConflict, map[string]string{"error": err.Error()})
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
	a.apiRoute(m, "/api/progress", a.progress)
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
		go a.hub.Run(ctx)
	} else {
		log.Printf("OPENCODE_URL unset: serving the app with chat unavailable")
	}

	srv := &http.Server{Addr: cfg.Listen, Handler: a.routes(), ReadHeaderTimeout: 10 * time.Second}
	servers := []*http.Server{srv}
	if cfg.LLMListen != "" {
		if cfg.OpenRouterKey == "" || cfg.LLMProxyToken == "" {
			log.Fatal("LLM_LISTEN needs OPENROUTER_API_KEY and LLM_PROXY_TOKEN")
		}
		lmux := http.NewServeMux()
		lmux.Handle("/llm/v1/", newLLMProxy(cfg.LLMUpstream, cfg.OpenRouterKey, cfg.LLMProxyToken, cfg.Model, cfg.SiteURL))
		lmux.HandleFunc("/healthz", func(w http.ResponseWriter, r *http.Request) { w.WriteHeader(http.StatusNoContent) })
		servers = append(servers, &http.Server{Addr: cfg.LLMListen, Handler: lmux, ReadHeaderTimeout: 10 * time.Second})
	}
	if ms, err := mcpServerFor(cfg, a.hub); err != nil {
		log.Fatalf("MCP: %v", err)
	} else if ms != nil {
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
