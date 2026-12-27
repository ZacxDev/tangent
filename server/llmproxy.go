package main

// The LLM proxy: the agent's ONLY route to its model. It listens on its own port
// (LLM_LISTEN, default :8090), which the cluster NetworkPolicy opens to the agent pod
// alone and which no public route reaches.
//
// Why it exists: the agent runs arbitrary shell and Python and reads arbitrary web
// pages, so anything in its environment can be exfiltrated by a prompt injection. The
// OpenRouter key therefore never enters the agent pod. opencode is configured with
// this proxy as its OpenRouter baseURL and a per-deploy proxy token as its "apiKey";
// the proxy checks that token, PINS the model (whatever the request names), swaps in
// the real key and streams the answer back.
//
// While a module build runs (budget.go), every forwarded call is billed to it: reserve the
// worst case, clamp the output limit to what the reservation covers (or refuse with 402), then
// settle at the usage.cost OpenRouter reports in the response, read off the passthrough stream.
// A response that ends without usage.cost (the agent's turn was interrupted mid-stream — its
// deadline, a cancel — or the stream broke) is settled at the whole reservation at once; then, in
// the background, what OpenRouter billed for the generation id the stream did carry (GET
// /generation?id=, with the proxy's own key) corrects it downward — except for a cancelled
// generation, whose reported partial cost is not trusted (correctFromGeneration).

import (
	"bytes"
	"context"
	"crypto/subtle"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"math"
	"net/http"
	"net/url"
	"regexp"
	"strings"
	"sync"
	"time"
)

const maxLLMBody = 64 << 20

// maxLLMInflight caps concurrent upstream calls: one agent with a few sub-agents
// needs a handful; a runaway loop gets 429 (which opencode backs off on) instead of
// fanning out spend.
const maxLLMInflight = 6

// llmPaths is every upstream path the agent may call (POST only). opencode's
// openrouter provider uses chat/completions (measured on v2.3.2).
var llmPaths = map[string]bool{"chat/completions": true, "responses": true}

type llmProxy struct {
	upstream string // https://openrouter.ai/api/v1
	key      string // the OpenRouter key
	token    string // what the agent presents
	model    string // the one model the agent may use
	referer  string // SITE_URL + "/" for OpenRouter's app attribution; "" = header omitted
	client   *http.Client
	slots    chan struct{}

	// Build billing (budget.go). ledger nil = no builds on this instance: every call is
	// forwarded unbilled, as before. prices must cover every model a build call can use.
	ledger *buildLedger
	prices *priceBook
	latch  budgetLatch
	// onBudgetTrip runs (in its own goroutine) after a build was ended over_budget: the studio
	// tells the learner and stops the build's turn (studio.go). nil = nothing to tell.
	onBudgetTrip func(buildID string)
	// genLookupDelays: the waits between GET /generation attempts for a billed call that ended
	// without usage.cost (generation stats can lag the response by seconds); the first attempt is
	// immediate. nil = defaultGenLookupDelays.
	genLookupDelays []time.Duration
	// genLookupTimeout bounds one /generation attempt; 0 = defaultGenLookupTimeout.
	genLookupTimeout time.Duration
	// lifetime ends with the server: it cancels the background /generation lookups. nil = never.
	lifetime context.Context
}

var defaultGenLookupDelays = []time.Duration{time.Second, 2 * time.Second, 4 * time.Second, 8 * time.Second}

const defaultGenLookupTimeout = 5 * time.Second

func newLLMProxy(upstream, key, token, model, siteURL string) *llmProxy {
	referer := ""
	if siteURL != "" {
		referer = strings.TrimRight(siteURL, "/") + "/"
	}
	return &llmProxy{
		upstream: strings.TrimRight(upstream, "/"), key: key, token: token, model: model, referer: referer,
		// No overall timeout: a long streamed answer is fine. The turn deadline (hub)
		// bounds runs; the header timeout bounds a dead upstream.
		client: &http.Client{Transport: &http.Transport{ResponseHeaderTimeout: 5 * time.Minute, Proxy: http.ProxyFromEnvironment}},
		slots:  make(chan struct{}, maxLLMInflight),
	}
}

func (p *llmProxy) authorized(r *http.Request) bool {
	got := strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer ")
	if p.token == "" || got == "" {
		return false
	}
	return subtle.ConstantTimeCompare([]byte(got), []byte(p.token)) == 1
}

func (p *llmProxy) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	path := strings.TrimPrefix(r.URL.Path, "/llm/v1/")
	if !p.authorized(r) {
		writeJSON(w, http.StatusUnauthorized, map[string]any{"error": map[string]any{"code": 401, "message": "bad proxy token"}})
		return
	}
	if r.Method != http.MethodPost || !llmPaths[path] {
		writeJSON(w, http.StatusNotFound, map[string]any{"error": map[string]any{"code": 404, "message": "not proxied: " + r.Method + " " + path}})
		return
	}
	select {
	case p.slots <- struct{}{}:
		defer func() { <-p.slots }()
	default:
		w.Header().Set("Retry-After", "2")
		writeJSON(w, http.StatusTooManyRequests, map[string]any{"error": map[string]any{"code": 429, "message": "too many concurrent model calls"}})
		return
	}
	raw, err := io.ReadAll(io.LimitReader(r.Body, maxLLMBody+1))
	if err != nil || len(raw) > maxLLMBody {
		writeJSON(w, http.StatusRequestEntityTooLarge, map[string]any{"error": map[string]any{"code": 413, "message": "request too large"}})
		return
	}
	var body map[string]any
	if err := json.Unmarshal(raw, &body); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]any{"error": map[string]any{"code": 400, "message": "body is not JSON"}})
		return
	}
	body["model"] = p.model
	delete(body, "models") // OpenRouter fallback lists would escape the pin

	// While a module build runs, this call is billed to it (budget.go). A ledger we cannot read
	// fails closed: we would not know whether the call must be capped.
	var build *moduleBuild
	if p.ledger != nil {
		b, err := p.ledger.ActiveBuild(r.Context())
		if err != nil {
			log.Printf("llm proxy: build ledger unreadable, refusing the call: %v", err)
			writeJSON(w, http.StatusServiceUnavailable, map[string]any{"error": map[string]any{"code": 503, "message": "build ledger unavailable"}})
			return
		}
		build = b
	}
	out, resv, err := p.prepareBilled(r.Context(), path, body, build)
	if err != nil {
		writeBudgetError(w, err)
		return
	}

	req, err := http.NewRequestWithContext(r.Context(), http.MethodPost, p.upstream+"/"+path, bytes.NewReader(out))
	if err != nil {
		p.release(resv)
		writeJSON(w, http.StatusBadGateway, map[string]any{"error": map[string]any{"code": 502, "message": "bad upstream request"}})
		return
	}
	p.setUpstreamHeaders(req)
	if a := r.Header.Get("Accept"); a != "" {
		req.Header.Set("Accept", a)
	}
	scan := &costScanner{}
	defer func() { p.settle(resv, scan) }()
	resp, err := p.client.Do(req)
	if err != nil {
		// The request may have reached the model before the connection died: settle at the
		// reservation (no cost arrived), never release.
		writeJSON(w, http.StatusBadGateway, map[string]any{"error": map[string]any{"code": 502, "message": "upstream unreachable"}})
		return
	}
	defer resp.Body.Close()
	scan.sse = strings.Contains(resp.Header.Get("Content-Type"), "text/event-stream")
	for _, h := range []string{"Content-Type", "Cache-Control", "Retry-After"} {
		if v := resp.Header.Get(h); v != "" {
			w.Header().Set(h, v)
		}
	}
	w.WriteHeader(resp.StatusCode)
	fl, _ := w.(http.Flusher)
	buf := make([]byte, 16<<10)
	for {
		n, rerr := resp.Body.Read(buf)
		if n > 0 {
			// The client gets the bytes first and unchanged; the scanner only observes them.
			_, werr := w.Write(buf[:n])
			_, _ = scan.Write(buf[:n])
			if werr != nil {
				return
			}
			if fl != nil {
				fl.Flush()
			}
		}
		if rerr != nil {
			return
		}
	}
}

func (p *llmProxy) setUpstreamHeaders(req *http.Request) {
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+p.key)
	if p.referer != "" {
		req.Header.Set("HTTP-Referer", p.referer)
	}
	req.Header.Set("X-Title", "rabbit-hole study chat")
}

// ---------------------------------------------------------------- build billing

// minOutputTokens: a call that cannot be granted at least this much output is refused (402)
// rather than sent with a uselessly small max_tokens.
const minOutputTokens = 256

// defaultMaxOutputTokens bounds a build call that names no output limit when the price list
// does not give the model's own maximum either.
const defaultMaxOutputTokens = 32768

// Per-message and per-request token overheads added to the byte count: chat templates wrap each
// message in role/separator special tokens that are not bytes of the request. 8 per message and
// 16 per request are above what the common templates add (OpenAI's documented ~3-4 per message).
const (
	tokensPerMessage = 8
	tokensPerRequest = 16
)

// estimateInputTokens is an UPPER BOUND on the call's input tokens, not a guess:
//
//	UTF-8 bytes of the whole request body as sent + 8 × messages + 16
//
// Byte-level BPE tokenizers (GPT, Claude, Llama, Qwen, DeepSeek …) map every token to at least one
// byte of its text, so a text of N bytes is at most N tokens; the body's JSON is a superset of
// every prompt-bearing field (messages, tools, system/instructions, response_format schemas, any
// field we do not know about), and JSON escaping only adds bytes. The overheads cover the template
// tokens that are not request bytes. It typically over-reserves ~4x on English text; that is
// harmless (Settle replaces the reservation with the real cost) except that a build is refused
// earlier near its cap. bytes/4 — the old estimate — UNDER-reserved dense text (CJK is 3 bytes
// and ~1 token per character, base64-ish text ~2-3 bytes/token) and let spend pass the cap.
func estimateInputTokens(body map[string]any) int {
	b, _ := json.Marshal(body)
	n := len(b) + tokensPerRequest
	for _, k := range []string{"messages", "input"} {
		if list, ok := body[k].([]any); ok {
			n += tokensPerMessage * len(list)
		}
	}
	return n
}

// outputTokenKeys: the request fields that cap output tokens, per endpoint. The first is the
// one set when the request names none.
func outputTokenKeys(path string) []string {
	if path == "responses" {
		return []string{"max_output_tokens"}
	}
	return []string{"max_tokens", "max_completion_tokens"}
}

func positiveInt(v any) (int, bool) {
	f, ok := v.(float64)
	if !ok || f < 1 || math.IsNaN(f) || math.IsInf(f, 0) {
		if i, ok := v.(int); ok && i >= 1 {
			return i, true
		}
		return 0, false
	}
	if f > math.MaxInt32 {
		return math.MaxInt32, true
	}
	return int(f), true
}

// prepareBilled marshals the upstream body. Outside a build it is the body as given. Inside one
// it reserves the call's worst case against the build (budget.go Reserve) and clamps the output
// limit to what the grant covers: grant >= input estimate + max_tokens × completion price + per-
// request price.
func (p *llmProxy) prepareBilled(ctx context.Context, path string, body map[string]any, build *moduleBuild) ([]byte, *reservation, error) {
	// A build that hit its cap stays refused until the latch is cleared (see budgetLatch):
	// ending it must not turn the agent's next calls into unbilled ones.
	if be := p.budgetLatched(); be != nil {
		return nil, nil, be
	}
	if build == nil {
		out, err := json.Marshal(body)
		return out, nil, err
	}
	// Per-request extras billed outside token pricing (web-search plugin fees) are not bounded
	// by the reservation, so a build call may not ask for them.
	delete(body, "plugins")
	delete(body, "web_search_options")
	out, resv, err := p.reserveAndClamp(ctx, path, body, build)
	var be *budgetExceededError
	if errors.As(err, &be) {
		p.tripBudget(build.ID, be)
	}
	return out, resv, err
}

// budgetLatch: the first 402 of a build ends it as over_budget (EndBuild) and latches the
// refusal, so every later proxied or backend call gets the same 402 instead of going upstream
// unbilled (with the build ended, ActiveBuild finds none). Until ClearBudgetLatch, ALL proxy
// calls are refused, normal chat included. The studio clears it once the over-budget build's turn
// has ended and the learner has been told (studio.go ended) — before any next build can start.
// In memory: a restart clears it, and a restart also ends the agent's turn.
type budgetLatch struct {
	mu  sync.Mutex
	err *budgetExceededError
}

func (p *llmProxy) budgetLatched() *budgetExceededError {
	p.latch.mu.Lock()
	defer p.latch.mu.Unlock()
	return p.latch.err
}

// ClearBudgetLatch lets calls through again after a build ended over budget.
func (p *llmProxy) ClearBudgetLatch() {
	p.latch.mu.Lock()
	p.latch.err = nil
	p.latch.mu.Unlock()
}

func (p *llmProxy) tripBudget(buildID string, be *budgetExceededError) {
	p.latch.mu.Lock()
	p.latch.err = be
	p.latch.mu.Unlock()
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err := p.ledger.EndBuild(ctx, buildID, "over_budget", be.Error()); err != nil && !errors.Is(err, errBuildNotRunning) {
		log.Printf("ledger: ending build %s as over_budget: %v", buildID, err)
	} else if err == nil {
		log.Printf("build %s: %s — ended as over_budget", buildID, be.Error())
		if p.onBudgetTrip != nil {
			go p.onBudgetTrip(buildID)
		}
	}
}

// reserveAndClamp reserves the call's worst case against the build and clamps its output limit.
func (p *llmProxy) reserveAndClamp(ctx context.Context, path string, body map[string]any, build *moduleBuild) ([]byte, *reservation, error) {
	model, _ := body["model"].(string)
	mp, err := p.prices.priceFor(model)
	if err != nil {
		return nil, nil, err
	}
	inCost := float64(estimateInputTokens(body))*mp.Prompt + mp.Request
	keys := outputTokenKeys(path)
	requested := 0
	for _, k := range keys {
		if n, ok := positiveInt(body[k]); ok && (requested == 0 || n < requested) {
			requested = n
		}
	}
	if requested == 0 {
		requested = mp.MaxCompletionTokens
	}
	if requested <= 0 {
		requested = defaultMaxOutputTokens
	}
	minCost := inCost + float64(min(requested, minOutputTokens))*mp.Completion
	maxCost := inCost + float64(requested)*mp.Completion
	resv, err := p.ledger.Reserve(ctx, build.ID, minCost, maxCost)
	if err != nil {
		return nil, nil, err
	}
	allowed := requested
	if mp.Completion > 0 {
		// Floor, never round: one token over the grant is an overshoot.
		fit := math.Floor((resv.USD() - inCost) / mp.Completion)
		if fit < float64(allowed) {
			allowed = int(fit)
		}
	}
	if allowed < 1 {
		_ = p.ledger.Release(context.WithoutCancel(ctx), build.ID, resv.ID)
		b, _ := p.ledger.Build(context.WithoutCancel(ctx), build.ID)
		e := &budgetExceededError{CapUnits: build.CapUnits, SpentUnits: build.SpentUnits}
		if b != nil {
			e.CapUnits, e.SpentUnits = b.CapUnits, b.SpentUnits
		}
		return nil, nil, e
	}
	set := false
	for _, k := range keys {
		if _, ok := body[k]; ok {
			body[k] = allowed
			set = true
		}
	}
	if !set {
		body[keys[0]] = allowed
	}
	out, err := json.Marshal(body)
	if err != nil {
		_ = p.ledger.Release(context.WithoutCancel(ctx), build.ID, resv.ID)
		return nil, nil, err
	}
	return out, &resv, nil
}

// writeBudgetError answers a refused build call in OpenAI's error shape, so opencode shows the
// message to the model, which is told to stop.
func writeBudgetError(w http.ResponseWriter, err error) {
	var be *budgetExceededError
	switch {
	case errors.As(err, &be):
		writeJSON(w, http.StatusPaymentRequired, map[string]any{"error": map[string]any{"message": be.Error(), "type": "budget_exceeded"}})
	case errors.Is(err, errPricesUnavailable):
		log.Printf("llm proxy: build call refused: %v", err)
		writeJSON(w, http.StatusServiceUnavailable, map[string]any{"error": map[string]any{"message": "Model prices are unavailable, so this build cannot be budgeted; stop and tell the learner.", "type": "budget_unavailable"}})
	case errors.Is(err, errBuildNotRunning):
		writeJSON(w, http.StatusConflict, map[string]any{"error": map[string]any{"message": "The module build has ended; stop and tell the learner.", "type": "build_ended"}})
	default:
		log.Printf("llm proxy: build call refused: %v", err)
		writeJSON(w, http.StatusServiceUnavailable, map[string]any{"error": map[string]any{"message": "build ledger unavailable", "type": "budget_unavailable"}})
	}
}

func (p *llmProxy) release(resv *reservation) {
	if resv == nil {
		return
	}
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err := p.ledger.Release(ctx, resv.BuildID, resv.ID); err != nil {
		log.Printf("ledger: release %s: %v", resv.ID, err)
	}
}

// settle records a finished call. Billed: at the reported cost; with none (a cut-off or broken
// stream), at the whole reservation (conservative) — at once, so the response is never held. Then,
// when the stream carried a generation id, correctFromGeneration looks up what OpenRouter billed in
// the background and gives the overcharge back. Unbilled: the cost is only logged.
func (p *llmProxy) settle(resv *reservation, scan *costScanner) {
	cost, ok := scan.Cost()
	if resv == nil {
		if ok {
			log.Printf("llm proxy: call cost $%.6f (no build running)", cost)
		}
		return
	}
	id := scan.GenerationID()
	if !ok {
		cost = resv.USD()
		log.Printf("build %s: no usage.cost in the response (generation id %q); settling at the reserved $%.4f", resv.BuildID, id, cost)
	}
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err := p.ledger.Settle(ctx, resv.BuildID, resv.ID, cost); err != nil {
		log.Printf("ledger: settle %s at $%.6f: %v", resv.ID, cost, err)
		return
	}
	if !ok && id != "" {
		go p.correctFromGeneration(*resv, id)
	}
}

// generationStats is what GET /generation reports for one generation.
type generationStats struct {
	cost      float64 // data.total_cost: what OpenRouter billed
	cancelled bool    // data.cancelled: the client went away mid-stream
}

// correctFromGeneration runs after a call was settled at its whole reservation for want of
// usage.cost: it looks the generation up (bounded: genLookupDelays retries, genLookupTimeout each,
// all ended by the server's lifetime context) and, when OpenRouter billed less, takes the difference
// back off the build's spend (buildLedger.Correct: once per call). A CANCELLED generation keeps the
// reservation: its reported partial cost is not taken on trust (the provider may have generated, and
// billed, past the disconnect).
func (p *llmProxy) correctFromGeneration(resv reservation, id string) {
	ctx := p.lifetime
	if ctx == nil {
		ctx = context.Background()
	}
	st, found := p.generationStatsFor(ctx, id)
	switch {
	case !found:
		log.Printf("build %s: generation %s: no billed cost found; the reservation $%.4f stays booked", resv.BuildID, id, resv.USD())
		return
	case st.cancelled:
		log.Printf("build %s: generation %s was cancelled (OpenRouter reports $%.6f); the reservation $%.4f stays booked", resv.BuildID, id, st.cost, resv.USD())
		return
	}
	actual := usdToUnitsCeil(st.cost)
	if actual >= resv.Units {
		log.Printf("build %s: generation %s billed $%.6f, not below its reservation $%.4f: no correction", resv.BuildID, id, st.cost, resv.USD())
		return
	}
	cctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), 10*time.Second)
	defer cancel()
	if err := p.ledger.Correct(cctx, resv, actual); err != nil {
		log.Printf("build %s: correcting call %s to generation %s's $%.6f: %v", resv.BuildID, resv.ID, id, st.cost, err)
		return
	}
	log.Printf("build %s: call %s corrected from the reserved $%.4f to generation %s's billed $%.6f", resv.BuildID, resv.ID, resv.USD(), id, st.cost)
}

// generationStatsFor asks GET /generation?id=… at once and again after each genLookupDelays wait
// while the stats are not there yet; it gives up when ctx ends.
func (p *llmProxy) generationStatsFor(ctx context.Context, id string) (generationStats, bool) {
	delays := p.genLookupDelays
	if delays == nil {
		delays = defaultGenLookupDelays
	}
	for i := 0; ; i++ {
		st, err := p.generationStatsOnce(ctx, id)
		if err == nil {
			return st, true
		}
		if i >= len(delays) {
			log.Printf("llm proxy: generation %s cost not found: %v", id, err)
			return generationStats{}, false
		}
		select {
		case <-ctx.Done():
			return generationStats{}, false
		case <-time.After(delays[i]):
		}
	}
}

func (p *llmProxy) generationStatsOnce(ctx context.Context, id string) (generationStats, error) {
	timeout := p.genLookupTimeout
	if timeout <= 0 {
		timeout = defaultGenLookupTimeout
	}
	ctx, cancel := context.WithTimeout(ctx, timeout)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, p.upstream+"/generation?id="+url.QueryEscape(id), nil)
	if err != nil {
		return generationStats{}, err
	}
	p.setUpstreamHeaders(req)
	resp, err := p.client.Do(req)
	if err != nil {
		return generationStats{}, err
	}
	defer resp.Body.Close()
	body, err := io.ReadAll(io.LimitReader(resp.Body, 1<<20))
	if err != nil {
		return generationStats{}, err
	}
	if resp.StatusCode != http.StatusOK {
		return generationStats{}, fmt.Errorf("HTTP %d", resp.StatusCode)
	}
	var v struct {
		Data *struct {
			ID        string   `json:"id"`
			TotalCost *float64 `json:"total_cost"`
			Cancelled bool     `json:"cancelled"`
		} `json:"data"`
	}
	if err := json.Unmarshal(body, &v); err != nil {
		return generationStats{}, err
	}
	if v.Data == nil || v.Data.TotalCost == nil || v.Data.ID != id {
		return generationStats{}, errors.New("no total_cost for this id in the answer")
	}
	c := *v.Data.TotalCost
	if c < 0 || math.IsNaN(c) || math.IsInf(c, 0) {
		return generationStats{}, fmt.Errorf("total_cost %v", c)
	}
	return generationStats{cost: c, cancelled: v.Data.Cancelled}, nil
}

// callOpenRouterBilled makes a backend-originated, non-streaming chat/completions call billed to
// a running build through the same reserve/clamp/settle path as proxied calls (the P4 reviewer).
// req is a chat/completions body; model defaults to the pinned model and must be priced. It
// returns the upstream body; a non-2xx answer is an error (and is still settled).
func (p *llmProxy) callOpenRouterBilled(ctx context.Context, buildID string, req map[string]any) ([]byte, error) {
	if p.ledger == nil {
		return nil, errors.New("callOpenRouterBilled: no build ledger")
	}
	build, err := p.ledger.Build(ctx, buildID)
	if err != nil {
		return nil, fmt.Errorf("callOpenRouterBilled: build %s: %w", buildID, err)
	}
	body := make(map[string]any, len(req)+1)
	for k, v := range req {
		body[k] = v
	}
	if m, _ := body["model"].(string); m == "" {
		body["model"] = p.model
	}
	body["stream"] = false
	delete(body, "models")
	out, resv, err := p.prepareBilled(ctx, "chat/completions", body, build)
	if err != nil {
		return nil, err
	}
	hreq, err := http.NewRequestWithContext(ctx, http.MethodPost, p.upstream+"/chat/completions", bytes.NewReader(out))
	if err != nil {
		p.release(resv)
		return nil, err
	}
	p.setUpstreamHeaders(hreq)
	scan := &costScanner{}
	defer func() { p.settle(resv, scan) }()
	resp, err := p.client.Do(hreq)
	if err != nil {
		return nil, err
	}
	defer resp.Body.Close()
	data, err := io.ReadAll(io.LimitReader(resp.Body, maxLLMBody))
	_, _ = scan.Write(data)
	if err != nil {
		return nil, err
	}
	if resp.StatusCode/100 != 2 {
		return data, fmt.Errorf("callOpenRouterBilled: upstream HTTP %d", resp.StatusCode)
	}
	return data, nil
}

// ---------------------------------------------------------------- cost scanner

// costScanner observes a response as it streams past and extracts OpenRouter's usage.cost:
// chat/completions streams carry it in the last data chunk before [DONE]; responses streams in
// the response.completed/incomplete event (response.usage.cost); non-streamed bodies in the
// top-level usage.cost. It never blocks or alters the stream: Write always succeeds and the
// proxy writes to the client first. Memory is bounded (one SSE line, or a capped JSON body);
// an oversized line or body just yields no cost (settled at the reservation).
type costScanner struct {
	sse bool

	line     []byte
	skipping bool // current SSE line overflowed maxScanLine
	body     []byte
	overflow bool // JSON body overflowed maxScanBody

	cost  float64
	found bool
	genID string // the response's generation id (OpenRouter "gen-…"), from the first chunk that has one
}

// reGenID: an id we will put in a /generation lookup URL.
var reGenID = regexp.MustCompile(`^[A-Za-z0-9_-]{1,200}$`)

const (
	maxScanLine = 4 << 20
	maxScanBody = 16 << 20
)

func (s *costScanner) Write(b []byte) (int, error) {
	n := len(b)
	if !s.sse {
		if !s.overflow {
			if len(s.body)+len(b) > maxScanBody {
				s.overflow, s.body = true, nil
			} else {
				s.body = append(s.body, b...)
			}
		}
		return n, nil
	}
	for len(b) > 0 {
		i := bytes.IndexByte(b, '\n')
		if i < 0 {
			s.appendLine(b)
			break
		}
		s.appendLine(b[:i])
		s.endLine()
		b = b[i+1:]
	}
	return n, nil
}

func (s *costScanner) appendLine(b []byte) {
	if s.skipping {
		return
	}
	if len(s.line)+len(b) > maxScanLine {
		s.skipping, s.line = true, s.line[:0]
		return
	}
	s.line = append(s.line, b...)
}

func (s *costScanner) endLine() {
	if !s.skipping {
		line := bytes.TrimRight(s.line, "\r")
		if data, ok := bytes.CutPrefix(line, []byte("data:")); ok {
			s.observe(bytes.TrimSpace(data))
		}
	}
	s.line, s.skipping = s.line[:0], false
}

func (s *costScanner) observe(data []byte) {
	wantID := s.genID == "" && bytes.Contains(data, []byte(`"id"`))
	if !wantID && !bytes.Contains(data, []byte(`"cost"`)) {
		return
	}
	type usage struct {
		Cost *float64 `json:"cost"`
	}
	var v struct {
		ID       string `json:"id"`
		Usage    *usage `json:"usage"`
		Response *struct {
			ID    string `json:"id"`
			Usage *usage `json:"usage"`
		} `json:"response"`
	}
	if json.Unmarshal(data, &v) != nil {
		return
	}
	if wantID {
		id := v.ID
		if id == "" && v.Response != nil {
			id = v.Response.ID
		}
		if reGenID.MatchString(id) {
			s.genID = id
		}
	}
	var c *float64
	if v.Usage != nil && v.Usage.Cost != nil {
		c = v.Usage.Cost
	} else if v.Response != nil && v.Response.Usage != nil && v.Response.Usage.Cost != nil {
		c = v.Response.Usage.Cost
	}
	if c != nil && *c >= 0 && !math.IsInf(*c, 0) && !math.IsNaN(*c) {
		s.cost, s.found = *c, true
	}
}

// GenerationID is the response's generation id ("" when none was seen). Call it after Cost.
func (s *costScanner) GenerationID() string { return s.genID }

// Cost is the last usage.cost seen (a stream that ends without a trailing newline still counts).
func (s *costScanner) Cost() (float64, bool) {
	if s.sse {
		if len(s.line) > 0 {
			s.endLine()
		}
	} else if !s.overflow && len(s.body) > 0 {
		s.observe(s.body)
		s.body = nil
	}
	return s.cost, s.found
}
