package main

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"strconv"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

const (
	tbModel = "test/model"
	tbOwner = "11111111-1111-4111-8111-111111111111"
)

// Prices used by every billing test: $3/M prompt, $7/M completion. 7 does not divide the
// remaining budgets below, so a clamp lands strictly between token counts, never on one.
const tbModelsJSON = `{"data":[
 {"id":"test/model","context_length":200000,"pricing":{"prompt":"0.000003","completion":"0.000007","request":"0","image":"0"},
  "top_provider":{"max_completion_tokens":64000}},
 {"id":"other/model","pricing":{"prompt":"0.1","completion":"0.1"}}]}`

// fakeOpenRouter serves GET /models and a scriptable POST /chat/completions | /responses.
type fakeOpenRouter struct {
	srv       *httptest.Server
	modelsErr atomic.Bool
	hits      atomic.Int64
	mu        sync.Mutex
	lastBody  map[string]any
	handler   func(w http.ResponseWriter, r *http.Request)
}

func newFakeOpenRouter(t *testing.T) *fakeOpenRouter {
	f := &fakeOpenRouter{}
	f.srv = httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodGet && r.URL.Path == "/models" {
			if f.modelsErr.Load() {
				http.Error(w, "down", http.StatusInternalServerError)
				return
			}
			w.Header().Set("Content-Type", "application/json")
			io.WriteString(w, tbModelsJSON)
			return
		}
		f.hits.Add(1)
		var b map[string]any
		_ = json.NewDecoder(r.Body).Decode(&b)
		f.mu.Lock()
		f.lastBody = b
		h := f.handler
		f.mu.Unlock()
		h(w, r)
	}))
	t.Cleanup(f.srv.Close)
	return f
}

func (f *fakeOpenRouter) setHandler(h func(w http.ResponseWriter, r *http.Request)) {
	f.mu.Lock()
	f.handler = h
	f.mu.Unlock()
}

func (f *fakeOpenRouter) seen() map[string]any {
	f.mu.Lock()
	defer f.mu.Unlock()
	return f.lastBody
}

type billingRig struct {
	up     *fakeOpenRouter
	ledger *buildLedger
	proxy  *llmProxy
	srv    *httptest.Server
	store  *pgProgressStore
}

func newBillingRig(t *testing.T) *billingRig {
	t.Helper()
	up := newFakeOpenRouter(t)
	ctx := context.Background()
	store, err := openProgressStore(ctx, testDatabase(t))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(store.Close)
	prices := newPriceBook(up.srv.URL, "sk-test", tbModel)
	if err := prices.refresh(ctx); err != nil {
		t.Fatal(err)
	}
	ledger := newBuildLedger(store.pool, prices)
	p := newLLMProxy(up.srv.URL, "sk-test", "proxy-token", tbModel, "")
	p.ledger, p.prices = ledger, prices
	srv := httptest.NewServer(p)
	t.Cleanup(srv.Close)
	return &billingRig{up: up, ledger: ledger, proxy: p, srv: srv, store: store}
}

func (rg *billingRig) post(t *testing.T, path, body string) (int, []byte) {
	t.Helper()
	req, _ := http.NewRequest(http.MethodPost, rg.srv.URL+path, strings.NewReader(body))
	req.Header.Set("Authorization", "Bearer proxy-token")
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	data, _ := io.ReadAll(resp.Body)
	return resp.StatusCode, data
}

func (rg *billingRig) start(t *testing.T) string {
	t.Helper()
	id, err := rg.ledger.StartBuild(context.Background(), tbOwner, "test-module", 5)
	if err != nil {
		t.Fatal(err)
	}
	return id
}

func (rg *billingRig) setSpent(t *testing.T, id, usd string) {
	t.Helper()
	if _, err := rg.store.pool.Exec(context.Background(), `UPDATE rh.module_builds SET spent_usd = $2::numeric WHERE id = $1::uuid`, id, usd); err != nil {
		t.Fatal(err)
	}
}

func (rg *billingRig) build(t *testing.T, id string) *moduleBuild {
	t.Helper()
	b, err := rg.ledger.Build(context.Background(), id)
	if err != nil {
		t.Fatal(err)
	}
	return b
}

// msgBody is a one-message chat request. The input-token bound counts the WHOLE body as the
// proxy sends it (model pinned to test/model) + 8/message + 16; the byte counts quoted in the
// tests were computed independently (python json.dumps, sorted keys, compact).
func msgBody(n int, extra string) string {
	return `{"model":"whatever",` + extra + `"messages":[{"role":"user","content":"` + strings.Repeat("x", n) + `"}]}`
}

// ---------------------------------------------------------------- streaming + settle

func TestBuildProxyStreamsUnchangedAndSettlesReportedCost(t *testing.T) {
	rg := newBillingRig(t)
	id := rg.start(t)
	gotFirst := make(chan struct{})
	// The usage chunk arrives split across two writes, after an OpenRouter keepalive comment.
	parts := []string{
		": OPENROUTER PROCESSING\n\n",
		"data: {\"id\":\"gen-1\",\"choices\":[{\"index\":0,\"delta\":{\"content\":\"Hel\"}}]}\n\n",
		"data: {\"id\":\"gen-1\",\"choices\":[{\"index\":0,\"delta\":{\"content\":\"lo\"},\"finish_reason\":\"stop\"}]}\n\n",
		"data: {\"id\":\"gen-1\",\"choices\":[{\"index\":0,\"delta\":{\"content\":\"\"},\"finish_reason\":\"stop\"}],\"usage\":{\"prompt_tokens\":8,\"completion_tokens\":14,\"co",
		"st\":0.0123,\"cost_details\":{\"upstream_inference_cost\":0.0123}}}\n\n",
		"data: [DONE]\n\n",
	}
	want := strings.Join(parts, "")
	rg.up.setHandler(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/event-stream")
		fl := w.(http.Flusher)
		io.WriteString(w, parts[0])
		io.WriteString(w, parts[1])
		fl.Flush()
		// Not buffered: the client must hold the first chunk before the rest is even written.
		select {
		case <-gotFirst:
		case <-time.After(5 * time.Second):
			t.Error("client never received the first chunk while the stream was open (proxy buffers)")
		}
		for _, p := range parts[2:] {
			io.WriteString(w, p)
			fl.Flush()
		}
	})
	req, _ := http.NewRequest(http.MethodPost, rg.srv.URL+"/llm/v1/chat/completions", strings.NewReader(msgBody(370, `"stream":true,"max_tokens":1000,`)))
	req.Header.Set("Authorization", "Bearer proxy-token")
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	var got bytes.Buffer
	first := make([]byte, len(parts[0])+len(parts[1]))
	if _, err := io.ReadFull(resp.Body, first); err != nil {
		t.Fatal(err)
	}
	got.Write(first)
	close(gotFirst)
	rest, _ := io.ReadAll(resp.Body)
	got.Write(rest)
	if got.String() != want {
		t.Fatalf("client stream differs from upstream:\n got %q\nwant %q", got.String(), want)
	}
	b := rg.build(t, id)
	if b.SpentUnits != 123 || b.ReservedUnits != 0 || b.Calls != 1 {
		t.Fatalf("after settle: spent=%d reserved=%d calls=%d units, want spent=123 ($0.0123) reserved=0 calls=1",
			b.SpentUnits, b.ReservedUnits, b.Calls)
	}
}

func TestBuildProxyJSONResponseCostIsSettled(t *testing.T) {
	rg := newBillingRig(t)
	id := rg.start(t)
	const body = "\n\n{\"id\":\"gen-2\",\"choices\":[{\"message\":{\"role\":\"assistant\",\"content\":\"hi\"}}],\"usage\":{\"prompt_tokens\":10,\"completion_tokens\":4,\"cost\":0.0042}}"
	rg.up.setHandler(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		io.WriteString(w, body)
	})
	code, got := rg.post(t, "/llm/v1/chat/completions", msgBody(370, `"max_tokens":1000,`))
	if code != 200 || string(got) != body {
		t.Fatalf("got %d %q", code, got)
	}
	if b := rg.build(t, id); b.SpentUnits != 42 || b.ReservedUnits != 0 {
		t.Fatalf("spent=%d reserved=%d, want 42 ($0.0042) and 0", b.SpentUnits, b.ReservedUnits)
	}
}

func TestBuildProxyResponsesStreamCostIsSettled(t *testing.T) {
	rg := newBillingRig(t)
	id := rg.start(t)
	rg.up.setHandler(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/event-stream")
		io.WriteString(w, "event: response.output_text.delta\ndata: {\"type\":\"response.output_text.delta\",\"delta\":\"hi\"}\n\n")
		io.WriteString(w, "event: response.completed\ndata: {\"type\":\"response.completed\",\"response\":{\"usage\":{\"input_tokens\":5,\"output_tokens\":2,\"cost\":0.0031}}}\n\n")
	})
	code, _ := rg.post(t, "/llm/v1/responses", `{"input":"hello","max_output_tokens":900,"stream":true}`)
	if code != 200 {
		t.Fatal(code)
	}
	if v, _ := rg.up.seen()["max_output_tokens"].(float64); v != 900 {
		t.Fatalf("responses: upstream max_output_tokens = %v, want 900 (well inside the budget)", rg.up.seen()["max_output_tokens"])
	}
	if b := rg.build(t, id); b.SpentUnits != 31 || b.ReservedUnits != 0 {
		t.Fatalf("spent=%d reserved=%d, want 31 ($0.0031) and 0", b.SpentUnits, b.ReservedUnits)
	}
}

func TestBuildProxyNoCostSettlesAtTheReservation(t *testing.T) {
	rg := newBillingRig(t)
	id := rg.start(t)
	rg.up.setHandler(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/event-stream")
		io.WriteString(w, "data: {\"choices\":[{\"delta\":{\"content\":\"x\"}}]}\n\ndata: [DONE]\n\n")
	})
	// body 452 bytes + 8 + 16 = 476 tokens × $0.000003 = $0.001428; 1000 × $0.000007 = $0.007
	// → $0.008428, rounded up to $0.0085.
	// The web-search plugin bills per request outside token pricing: stripped from build calls
	// (before the bound is taken, so the byte count is the same as without it).
	code, _ := rg.post(t, "/llm/v1/chat/completions", msgBody(370, `"plugins":[{"id":"web"}],"web_search_options":{},"max_tokens":1000,`))
	if code != 200 {
		t.Fatal(code)
	}
	if _, ok := rg.up.seen()["plugins"]; ok {
		t.Fatal("build call forwarded plugins")
	}
	if _, ok := rg.up.seen()["web_search_options"]; ok {
		t.Fatal("build call forwarded web_search_options")
	}
	if b := rg.build(t, id); b.SpentUnits != 85 || b.ReservedUnits != 0 {
		t.Fatalf("spent=%d reserved=%d, want 85 ($0.0085: the whole reservation) and 0", b.SpentUnits, b.ReservedUnits)
	}
}

// ---------------------------------------------------------------- clamp + 402

func TestBuildProxyClampsMaxTokensToTheRemainingBudget(t *testing.T) {
	clampBody := map[string]any{"model": tbModel, "max_tokens": 4096, "max_completion_tokens": 8000,
		"messages": []any{map[string]any{"role": "user", "content": strings.Repeat("x", 370)}}}
	if n := estimateInputTokens(clampBody); n != 505 {
		t.Fatalf("fixture: input bound = %d tokens, want 505 (481 body bytes + 8 + 16)", n)
	}
	rg := newBillingRig(t)
	id := rg.start(t)
	// $5 cap, $4.9963 spent → $0.0037 left. Input 505 × $0.000003 = $0.001515 → $0.002185 for
	// output at $0.000007 = 312.14 tokens → 312 (floored; 313 would cost $0.002191).
	rg.setSpent(t, id, "4.9963")
	rg.up.setHandler(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		io.WriteString(w, `{"usage":{"cost":0.0030}}`)
	})
	code, body := rg.post(t, "/llm/v1/chat/completions", msgBody(370, `"max_tokens":4096,"max_completion_tokens":8000,`))
	if code != 200 {
		t.Fatalf("%d %s", code, body)
	}
	seen := rg.up.seen()
	if seen["max_tokens"] != float64(312) || seen["max_completion_tokens"] != float64(312) {
		t.Fatalf("clamp: upstream saw max_tokens=%v max_completion_tokens=%v, want 312 and 312", seen["max_tokens"], seen["max_completion_tokens"])
	}
	if b := rg.build(t, id); b.SpentUnits != 49993 || b.ReservedUnits != 0 {
		t.Fatalf("spent=%d reserved=%d, want 49993 and 0", b.SpentUnits, b.ReservedUnits)
	}

	// No limit named: the model's own maximum (64000) is the request, clamped the same way.
	// Body 434 bytes → 458 tokens = $0.001374 → $0.002326 / $0.000007 = 332.29 → 332.
	rg.setSpent(t, id, "4.9963")
	if code, body := rg.post(t, "/llm/v1/chat/completions", msgBody(370, "")); code != 200 {
		t.Fatalf("%d %s", code, body)
	}
	if v := rg.up.seen()["max_tokens"]; v != float64(332) {
		t.Fatalf("clamp with no limit named: upstream max_tokens=%v, want 332", v)
	}
}

func TestBuildProxyRefusesWith402WhenNothingFits(t *testing.T) {
	rg := newBillingRig(t)
	id := rg.start(t)
	// $0.03 left; a 40000-character prompt alone is > 40000 tokens = $0.12 before any output.
	rg.setSpent(t, id, "4.97")
	code, body := rg.post(t, "/llm/v1/chat/completions", msgBody(40000, `"max_tokens":1000,`))
	const want = `{"error":{"message":"Build budget of $5.00 reached ($4.97 spent); stop and tell the learner.","type":"budget_exceeded"}}` + "\n"
	if code != http.StatusPaymentRequired || string(body) != want {
		t.Fatalf("got %d %q\nwant 402 %q", code, body, want)
	}
	if rg.up.hits.Load() != 0 {
		t.Fatal("a refused call reached upstream")
	}
	b := rg.build(t, id)
	if b.ReservedUnits != 0 || b.SpentUnits != 49700 || b.Calls != 0 {
		t.Fatalf("refusal changed the spend: %+v", b)
	}
	// The first 402 ends the build as over_budget …
	if b.Status != "over_budget" || b.EndedAt == nil {
		t.Fatalf("after the first 402: status=%q ended_at=%v, want over_budget and set", b.Status, b.EndedAt)
	}
	if a, err := rg.ledger.ActiveBuild(context.Background()); err != nil || a != nil {
		t.Fatalf("ActiveBuild after over_budget = %+v, %v", a, err)
	}
	// … and the refusal is latched: a small call that WOULD fit is still refused, and does not
	// slip through unbilled now that no build is active.
	rg.up.setHandler(func(w http.ResponseWriter, r *http.Request) { io.WriteString(w, `{}`) })
	if code, body := rg.post(t, "/llm/v1/chat/completions", msgBody(10, `"max_tokens":10,`)); code != http.StatusPaymentRequired || string(body) != want {
		t.Fatalf("call after over_budget: %d %q, want the same 402", code, body)
	}
	if rg.up.hits.Load() != 0 {
		t.Fatal("a call after over_budget reached upstream")
	}
	rg.proxy.ClearBudgetLatch()
	if code, _ := rg.post(t, "/llm/v1/chat/completions", msgBody(10, "")); code != 200 || rg.up.hits.Load() != 1 {
		t.Fatalf("after ClearBudgetLatch: %d, upstream hits %d; want 200, 1", code, rg.up.hits.Load())
	}
}

// Dense text tokenises at far fewer than 4 bytes per token. The fake upstream bills like a
// tokenizer giving 1 token per CJK character (3 UTF-8 bytes) and charges the full max_tokens it
// was sent. Calls repeat until refused: spend must never pass the cap. With a bytes/4 input
// estimate the first call already overshoots ($5.0074 spent).
func TestDensePromptCannotPushSpendPastTheCap(t *testing.T) {
	rg := newBillingRig(t)
	id := rg.start(t)
	rg.setSpent(t, id, "4.9")
	const chars = 10000
	rg.up.setHandler(func(w http.ResponseWriter, r *http.Request) {
		mt, _ := rg.up.seen()["max_tokens"].(float64)
		cost := chars*0.000003 + mt*0.000007
		w.Header().Set("Content-Type", "application/json")
		io.WriteString(w, `{"usage":{"prompt_tokens":10000,"cost":`+strconv.FormatFloat(cost, 'f', -1, 64)+`}}`)
	})
	body := `{"max_tokens":20000,"messages":[{"role":"user","content":"` + strings.Repeat("漢", chars) + `"}]}`
	calls := 0
	for ; calls < 100; calls++ {
		code, _ := rg.post(t, "/llm/v1/chat/completions", body)
		if b := rg.build(t, id); b.SpentUnits > b.CapUnits {
			t.Fatalf("CAP BREACHED after call %d: spent $%.4f of $%.4f", calls+1, unitsToUSD(b.SpentUnits), unitsToUSD(b.CapUnits))
		}
		if code == http.StatusPaymentRequired {
			break
		}
		if code != 200 {
			t.Fatalf("call %d: %d", calls+1, code)
		}
	}
	if calls == 0 || calls == 100 {
		t.Fatalf("%d calls went through before the 402; want at least one and a refusal", calls)
	}
}

// ---------------------------------------------------------------- outside a build

func TestProxyOutsideABuildIsUntouched(t *testing.T) {
	rg := newBillingRig(t)
	const stream = "data: {\"choices\":[{\"delta\":{\"content\":\"a\"}}]}\n\ndata: {\"choices\":[],\"usage\":{\"cost\":0.5}}\n\ndata: [DONE]\n\n"
	rg.up.setHandler(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/event-stream")
		io.WriteString(w, stream)
	})
	// Huge prompt and no max_tokens: inside a build this would be clamped or refused.
	code, got := rg.post(t, "/llm/v1/chat/completions", msgBody(40000, `"stream":true,`))
	if code != 200 || string(got) != stream {
		t.Fatalf("got %d %q", code, got)
	}
	seen := rg.up.seen()
	if _, ok := seen["max_tokens"]; ok {
		t.Fatalf("non-build call got a max_tokens: %v", seen["max_tokens"])
	}
	if _, ok := seen["max_completion_tokens"]; ok {
		t.Fatal("non-build call got a max_completion_tokens")
	}
	rg.ledger.mu.Lock()
	open := len(rg.ledger.open)
	rg.ledger.mu.Unlock()
	var rows int
	_ = rg.store.pool.QueryRow(context.Background(), `SELECT count(*) FROM rh.module_builds`).Scan(&rows)
	if open != 0 || rows != 0 {
		t.Fatalf("non-build call touched the ledger: %d open reservations, %d builds", open, rows)
	}
}

// ---------------------------------------------------------------- ledger

func TestStartBuildRefusesWithoutPrices(t *testing.T) {
	up := newFakeOpenRouter(t)
	up.modelsErr.Store(true)
	store, err := openProgressStore(context.Background(), testDatabase(t))
	if err != nil {
		t.Fatal(err)
	}
	defer store.Close()
	prices := newPriceBook(up.srv.URL, "k", tbModel)
	if err := prices.refresh(context.Background()); err == nil {
		t.Fatal("refresh against a failing /models reported success")
	}
	l := newBuildLedger(store.pool, prices)
	if _, err := l.StartBuild(context.Background(), tbOwner, "x", 5); !errors.Is(err, errPricesUnavailable) {
		t.Fatalf("StartBuild with no prices = %v, want errPricesUnavailable", err)
	}
	// A model the list does not carry is unpriced too.
	up.modelsErr.Store(false)
	missing := newPriceBook(up.srv.URL, "k", tbModel, "no/such-model")
	_ = missing.refresh(context.Background())
	if _, err := newBuildLedger(store.pool, missing).StartBuild(context.Background(), tbOwner, "x", 5); !errors.Is(err, errPricesUnavailable) {
		t.Fatalf("StartBuild with an unpriced model = %v, want errPricesUnavailable", err)
	}
	// Positive control: once prices load, the same ledger starts a build.
	if err := prices.refresh(context.Background()); err != nil {
		t.Fatal(err)
	}
	if _, err := l.StartBuild(context.Background(), tbOwner, "x", 5); err != nil {
		t.Fatalf("StartBuild with prices: %v", err)
	}
}

func TestStartBuildIsAnInstanceWideLock(t *testing.T) {
	rg := newBillingRig(t)
	ctx := context.Background()
	id := rg.start(t)
	if _, err := rg.ledger.StartBuild(ctx, "22222222-2222-4222-8222-222222222222", "other", 5); !errors.Is(err, errBuildRunning) {
		t.Fatalf("second build = %v, want errBuildRunning", err)
	}
	if b, err := rg.ledger.ActiveBuild(ctx); err != nil || b == nil || b.ID != id || b.CapUnits != 50000 {
		t.Fatalf("ActiveBuild = %+v, %v", b, err)
	}
	if err := rg.ledger.EndBuild(ctx, id, "published", ""); err != nil {
		t.Fatal(err)
	}
	if b, err := rg.ledger.ActiveBuild(ctx); err != nil || b != nil {
		t.Fatalf("ActiveBuild after end = %+v, %v", b, err)
	}
	if _, err := rg.ledger.Reserve(ctx, id, 0.01, 0.01); !errors.Is(err, errBuildNotRunning) {
		t.Fatalf("Reserve on an ended build = %v", err)
	}
	if _, err := rg.ledger.StartBuild(ctx, tbOwner, "next", 5); err != nil {
		t.Fatalf("StartBuild after the previous ended: %v", err)
	}
}

// 50 concurrent reservations of up to $0.30 (at least $0.10) against a $5 cap: the row lock
// must serialise them so exactly 16 × $0.30 + 1 × $0.20 are granted — never more than the cap.
func TestReserveConcurrentNeverExceedsTheCap(t *testing.T) {
	rg := newBillingRig(t)
	ctx := context.Background()
	id := rg.start(t)
	var wg sync.WaitGroup
	var mu sync.Mutex
	var granted []reservation
	refused := 0
	for range 50 {
		wg.Add(1)
		go func() {
			defer wg.Done()
			r, err := rg.ledger.Reserve(ctx, id, 0.10, 0.30)
			mu.Lock()
			defer mu.Unlock()
			var be *budgetExceededError
			switch {
			case err == nil:
				granted = append(granted, r)
			case errors.As(err, &be):
				refused++
			default:
				t.Error(err)
			}
		}()
	}
	wg.Wait()
	var sum int64
	for _, r := range granted {
		sum += r.Units
	}
	b := rg.build(t, id)
	if sum > 50000 || b.SpentUnits+b.ReservedUnits > 50000 {
		t.Fatalf("CAP BREACHED: granted %d units in %d reservations; ledger spent+reserved=%d (cap 50000)", sum, len(granted), b.SpentUnits+b.ReservedUnits)
	}
	if len(granted) != 17 || sum != 50000 || b.ReservedUnits != 50000 || refused != 33 {
		t.Fatalf("granted %d (sum %d units), refused %d, ledger reserved %d; want 17, 50000, 33, 50000", len(granted), sum, refused, b.ReservedUnits)
	}
	// Settle concurrently at $0.25 (the $0.20 one at its own $0.20) and check the books.
	for _, r := range granted {
		wg.Add(1)
		go func(r reservation) {
			defer wg.Done()
			if err := rg.ledger.Settle(ctx, id, r.ID, min(0.25, r.USD())); err != nil {
				t.Error(err)
			}
		}(r)
	}
	wg.Wait()
	b = rg.build(t, id)
	if b.SpentUnits != 16*2500+2000 || b.ReservedUnits != 0 || b.Calls != 17 {
		t.Fatalf("after settle: spent=%d reserved=%d calls=%d, want 42000, 0, 17", b.SpentUnits, b.ReservedUnits, b.Calls)
	}
	if err := rg.ledger.Settle(ctx, id, granted[0].ID, 0.01); !errors.Is(err, errNoReservation) {
		t.Fatalf("double settle = %v, want errNoReservation", err)
	}
}

func TestReleaseReturnsTheReservation(t *testing.T) {
	rg := newBillingRig(t)
	ctx := context.Background()
	id := rg.start(t)
	r, err := rg.ledger.Reserve(ctx, id, 0.5, 1.2345)
	if err != nil || r.Units != 12345 {
		t.Fatalf("reserve: %+v %v", r, err)
	}
	if err := rg.ledger.Release(ctx, id, r.ID); err != nil {
		t.Fatal(err)
	}
	if b := rg.build(t, id); b.ReservedUnits != 0 || b.SpentUnits != 0 {
		t.Fatalf("after release: %+v", b)
	}
}

// ---------------------------------------------------------------- backend-made calls

func TestCallOpenRouterBilledGoesThroughTheLedger(t *testing.T) {
	rg := newBillingRig(t)
	id := rg.start(t)
	rg.setSpent(t, id, "4.9963")
	rg.up.setHandler(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		io.WriteString(w, `{"choices":[{"message":{"content":"{\"pass\":true}"}}],"usage":{"cost":0.0021}}`)
	})
	req := map[string]any{"stream": true, "max_tokens": 4096,
		"messages": []any{map[string]any{"role": "user", "content": strings.Repeat("x", 370)}}}
	out, err := rg.proxy.callOpenRouterBilled(context.Background(), id, req)
	if err != nil || !strings.Contains(string(out), `"pass`) {
		t.Fatalf("%s %v", out, err)
	}
	seen := rg.up.seen()
	// body 467 bytes → 491 tokens = $0.001473 → $0.002227 / $0.000007 = 318.14 → 318.
	if seen["stream"] != false || seen["max_tokens"] != float64(318) || seen["model"] != tbModel {
		t.Fatalf("upstream saw stream=%v max_tokens=%v model=%v; want false, 318, %s", seen["stream"], seen["max_tokens"], seen["model"], tbModel)
	}
	if b := rg.build(t, id); b.SpentUnits != 49963+21 || b.ReservedUnits != 0 {
		t.Fatalf("spent=%d reserved=%d", b.SpentUnits, b.ReservedUnits)
	}
	// Past the cap it is refused before any upstream call.
	rg.setSpent(t, id, "5")
	hits := rg.up.hits.Load()
	var be *budgetExceededError
	if _, err := rg.proxy.callOpenRouterBilled(context.Background(), id, req); !errors.As(err, &be) || rg.up.hits.Load() != hits {
		t.Fatalf("over-cap backend call: err=%v, upstream hits %d→%d", err, hits, rg.up.hits.Load())
	}
}

// ---------------------------------------------------------------- prices + scanner units

func TestPriceBookTakesTheHighestTierAndRefusesRouterPrices(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		io.WriteString(w, `{"data":[
		 {"id":"tiered","pricing":{"prompt":"0.0000025","completion":"0.00001","request":"0.0004","input_cache_write":"0.000003",
		   "overrides":[{"min_prompt_tokens":200000,"prompt":"0.000005","completion":"0.00002"}]}},
		 {"id":"router","pricing":{"prompt":"-1","completion":"-1"}}]}`)
	}))
	defer srv.Close()
	b := newPriceBook(srv.URL, "", "tiered", "router")
	if err := b.refresh(context.Background()); err == nil {
		t.Fatal("refresh accepted a -1 (router) price")
	}
	mp, err := b.priceFor("tiered")
	if err != nil || mp.Prompt != 0.000005 || mp.Completion != 0.00002 || mp.Request != 0.0004 {
		t.Fatalf("tiered = %+v %v; want prompt 0.000005 completion 0.00002 request 0.0004", mp, err)
	}
	if _, err := b.priceFor("router"); !errors.Is(err, errPricesUnavailable) {
		t.Fatalf("router price = %v", err)
	}
}

func TestCostScannerFormats(t *testing.T) {
	for _, tc := range []struct {
		name  string
		sse   bool
		parts []string
		want  float64
		found bool
	}{
		{"sse split mid-key, CRLF", true, []string{"data: {\"usage\":{\"co", "st\":0.25}}\r\n", "data: [DONE]\r\n"}, 0.25, true},
		{"sse last line has no newline", true, []string{"data: {\"usage\":{\"cost\":0.125}}"}, 0.125, true},
		{"sse no usage", true, []string{"data: {\"choices\":[]}\n\n"}, 0, false},
		{"sse cost in content is not usage", true, []string{"data: {\"choices\":[{\"delta\":{\"content\":\"\\\"cost\\\":9\"}}]}\n\n"}, 0, false},
		{"json", false, []string{"{\"usage\":{\"prompt_tokens\":1,", "\"cost\":0.0625}}"}, 0.0625, true},
		{"json negative cost ignored", false, []string{"{\"usage\":{\"cost\":-1}}"}, 0, false},
	} {
		s := &costScanner{sse: tc.sse}
		for _, p := range tc.parts {
			s.Write([]byte(p))
		}
		got, ok := s.Cost()
		if got != tc.want || ok != tc.found {
			t.Errorf("%s: got %v,%v want %v,%v", tc.name, got, ok, tc.want, tc.found)
		}
	}
}
