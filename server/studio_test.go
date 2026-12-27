package main

// The module studio (studio.go, phase P5): build turns, the build lock, the deadline, the build /
// module events, cancel, over-budget + the budget latch, and where the studio instructions go.
// Real hub over the fake opencode, real Postgres ledger, real LLM proxy over a fake OpenRouter.

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"sync"
	"testing"
	"time"
)

type studioRig struct {
	f   *fakeOpencode
	br  *billingRig
	h   *hub
	a   *app
	srv *httptest.Server
}

func newStudioRig(t *testing.T, turnDeadline, buildDeadline time.Duration) *studioRig {
	t.Helper()
	br := newBillingRig(t)
	br.up.setHandler(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		io.WriteString(w, `{"choices":[{"message":{"role":"assistant","content":"ok"}}],"usage":{"cost":0.25}}`)
	})
	f := newFakeOpencode(t)
	h := newHub(newOpencodeClient(f.srv.URL, fakePassword), turnDeadline, "/data/workspace", "")
	a := &app{cfg: config{StaticDir: t.TempDir(), BuildCapUSD: 5}, hub: h, stt: newSTTProxy("", ""), auth: testVerifier(),
		gate: openTestGate(t), ledger: br.ledger, llm: br.proxy, moduleStore: newModuleStore(br.store.pool)}
	a.studio = newStudio(h, br.ledger, a.moduleStore, br.proxy, 5, buildDeadline)
	t.Cleanup(br.proxy.ClearBudgetLatch)
	ctx, cancel := contextWithCancel()
	t.Cleanup(cancel)
	go h.Run(ctx)
	waitFor(t, "event stream connected", func() bool { return h.connected.Load() })
	srv := httptest.NewServer(a.routes())
	t.Cleanup(srv.Close)
	return &studioRig{f: f, br: br, h: h, a: a, srv: srv}
}

var studioKey = topicKey{User: testUser, Slug: studioSlug}

func (r *studioRig) sid(k topicKey) string { return userSessionID(k.User, k.Slug) }

func (r *studioRig) ask(t *testing.T, slug, question string) (int, string) {
	t.Helper()
	resp, body := postJSON(t, r.srv.URL+"/api/chat", map[string]any{"slug": slug, "question": question, "context": map[string]any{}})
	return resp.StatusCode, body
}

func (r *studioRig) mustAsk(t *testing.T, slug, question string) fakePrompt {
	t.Helper()
	n := len(r.f.Prompts())
	if code, body := r.ask(t, slug, question); code != http.StatusAccepted {
		t.Fatalf("POST /api/chat %s = %d %s", slug, code, body)
	}
	waitFor(t, "the prompt reached opencode", func() bool { return len(r.f.Prompts()) > n })
	return r.f.Prompts()[n]
}

// endTurn ends the run on the thread the way opencode reports it.
func (r *studioRig) endTurn(t *testing.T, k topicKey, outcome string) {
	t.Helper()
	r.f.push("session.execution."+outcome, map[string]any{"sessionID": r.sid(k)})
	waitFor(t, "the turn ended", func() bool { running, _ := r.h.Running(k); return !running })
}

func (r *studioRig) active(t *testing.T) *moduleBuild {
	t.Helper()
	b, err := r.br.ledger.ActiveBuild(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	return b
}

func (r *studioRig) buildCount(t *testing.T) int {
	t.Helper()
	var n int
	if err := r.br.store.pool.QueryRow(context.Background(), `SELECT count(*) FROM rh.module_builds`).Scan(&n); err != nil {
		t.Fatal(err)
	}
	return n
}

// events collects a thread's events from now on.
type eventLog struct {
	mu  sync.Mutex
	evs []browserEvent
}

func (r *studioRig) watch(t *testing.T, k topicKey) *eventLog {
	t.Helper()
	ch, _, _, _, cancel := r.h.Subscribe(k)
	t.Cleanup(cancel)
	l := &eventLog{}
	go func() {
		for ev := range ch {
			l.mu.Lock()
			l.evs = append(l.evs, ev)
			l.mu.Unlock()
		}
	}()
	return l
}

func (l *eventLog) find(pred func(browserEvent) bool) *browserEvent {
	l.mu.Lock()
	defer l.mu.Unlock()
	for i := range l.evs {
		if pred(l.evs[i]) {
			ev := l.evs[i]
			return &ev
		}
	}
	return nil
}

func (l *eventLog) waitBuild(t *testing.T, stage string) browserEvent {
	t.Helper()
	var got *browserEvent
	waitFor(t, "build event stage "+stage, func() bool {
		got = l.find(func(e browserEvent) bool { return e.Type == "build" && e.Stage == stage })
		return got != nil
	})
	return *got
}

func (l *eventLog) stages() []string {
	l.mu.Lock()
	defer l.mu.Unlock()
	var out []string
	for _, e := range l.evs {
		if e.Type == "build" {
			out = append(out, e.Stage)
		}
	}
	return out
}

// ---------------------------------------------------------------- tests

// A studio message starts a build for the learner, and the prompt the agent gets names that build:
// its build_id, cap, spend and unbound slug, then the studio instructions, then the request.
func TestStudioTurnStartsABuildAndThePromptCarriesIt(t *testing.T) {
	r := newStudioRig(t, time.Minute, time.Minute)
	if r.active(t) != nil {
		t.Fatal("a build is running before any studio message")
	}
	p := r.mustAsk(t, studioSlug, "Build me a module about Q-TIDEPOOL-9 ecology")
	b := r.active(t)
	if b == nil || b.OwnerID != testUser || b.Slug != "" || b.CapUnits != usdToUnitsCeil(5) {
		t.Fatalf("running build after a studio message: %+v", b)
	}
	if p.Session != r.sid(studioKey) {
		t.Fatalf("prompt went to session %s, want the studio thread's %s", p.Session, r.sid(studioKey))
	}
	for _, want := range []string{
		"<studio_build>\n",
		"build_id: " + b.ID + "\n",
		"State: a NEW build started with this message.",
		"Budget: $5.00 cap; $0.00 spent so far; $5.00 left.",
		"Module slug: not fixed yet",
		"<studio_instructions>\n" + strings.TrimSpace(studioInstructions) + "\n</studio_instructions>",
		"<learner_request>\nBuild me a module about Q-TIDEPOOL-9 ecology\n</learner_request>\n",
	} {
		if !strings.Contains(p.Text, want) {
			t.Fatalf("studio prompt lacks %q:\n%s", want, p.Text)
		}
	}
	if strings.Contains(p.Text, "<study_context>") {
		t.Fatalf("a studio prompt carries a lesson study context:\n%s", p.Text)
	}
	// The thread shows the request as asked, not the assembled prompt.
	if q := p.Metadata["rh"].(map[string]any)["question"]; q != "Build me a module about Q-TIDEPOOL-9 ecology" {
		t.Fatalf("stored question %v", q)
	}
}

// A second studio message continues the running build: same build_id, no new build row.
func TestStudioSecondMessageContinuesTheBuild(t *testing.T) {
	r := newStudioRig(t, time.Minute, time.Minute)
	r.mustAsk(t, studioSlug, "Build me a module about tide pools")
	first := r.active(t)
	r.endTurn(t, studioKey, "succeeded")
	if b := r.active(t); b == nil || b.ID != first.ID {
		t.Fatalf("a turn that ended normally closed its build: %+v", b)
	}
	if err := r.br.ledger.BindSlug(context.Background(), first.ID, "tide-pools"); err != nil {
		t.Fatal(err)
	}
	r.br.setSpent(t, first.ID, "1.2500")
	p := r.mustAsk(t, studioSlug, "Yes, focus on the high zone")
	if n := r.buildCount(t); n != 1 {
		t.Fatalf("%d build rows after two studio messages, want 1", n)
	}
	for _, want := range []string{"build_id: " + first.ID + "\n", "State: the build started ", "continues with this message.",
		"Budget: $5.00 cap; $1.25 spent so far; $3.75 left.", `Module slug: "tide-pools" (fixed by module_scaffold`} {
		if !strings.Contains(p.Text, want) {
			t.Fatalf("second studio prompt lacks %q:\n%s", want, p.Text)
		}
	}
}

// Cancel: the turn is interrupted, the build ends cancelled, the thread is told; the lock is gone.
func TestStudioCancelEndsTheBuild(t *testing.T) {
	r := newStudioRig(t, time.Minute, time.Minute)
	ev := r.watch(t, studioKey)
	r.mustAsk(t, studioSlug, "Build me a module about tide pools")
	b := r.active(t)

	// The status the panel reads on open: the learner's own build, its stage and spend.
	resp, err := authGet(t, r.srv.URL+"/api/studio")
	if err != nil {
		t.Fatal(err)
	}
	var st struct {
		Available bool    `json:"available"`
		Cap       float64 `json:"cap_usd"`
		Running   bool    `json:"running"`
		Build     *struct {
			Status, Stage string
			Mine          bool
		} `json:"build"`
	}
	_ = json.NewDecoder(resp.Body).Decode(&st)
	resp.Body.Close()
	if !st.Available || st.Cap != 5 || !st.Running || st.Build == nil || !st.Build.Mine || st.Build.Status != "running" || st.Build.Stage != "researching" {
		t.Fatalf("GET /api/studio = %+v", st)
	}

	resp2, body := postJSON(t, r.srv.URL+"/api/studio/cancel", map[string]any{})
	if resp2.StatusCode != http.StatusOK {
		t.Fatalf("cancel = %d %s", resp2.StatusCode, body)
	}
	if got, _ := r.br.ledger.Build(context.Background(), b.ID); got.Status != "cancelled" {
		t.Fatalf("build after cancel: %s", got.Status)
	}
	if ints := r.f.Interrupts(); len(ints) != 1 || ints[0] != r.sid(studioKey) {
		t.Fatalf("interrupts %v, want the studio thread's run", ints)
	}
	if e := ev.waitBuild(t, "cancelled"); !strings.Contains(e.Message, "cancelled") {
		t.Fatalf("cancelled event %+v", e)
	}
	r.endTurn(t, studioKey, "interrupted")
	resp3, body := postJSON(t, r.srv.URL+"/api/studio/cancel", map[string]any{})
	if resp3.StatusCode != http.StatusConflict || !strings.Contains(body, "no module build is running") {
		t.Fatalf("second cancel = %d %s", resp3.StatusCode, body)
	}
	// The lock is released: tutor chat works again.
	if code, body := r.ask(t, "game-theory", "Q"); code != http.StatusAccepted {
		t.Fatalf("tutor chat after cancel = %d %s", code, body)
	}
}

// While a build runs, tutor chat on any topic is refused with the build-lock message (and nothing
// reaches the agent); a studio build cannot start while another chat turn runs.
func TestBuildLockRefusesTutorChat(t *testing.T) {
	r := newStudioRig(t, time.Minute, time.Minute)
	// Positive control first: tutor chat works with no build, and a build cannot start under it.
	r.mustAsk(t, "game-theory", "Q1")
	if code, body := r.ask(t, studioSlug, "Build me a module"); code != http.StatusConflict || !strings.Contains(body, "still answering in another chat") {
		t.Fatalf("studio during a tutor turn = %d %s", code, body)
	}
	if r.buildCount(t) != 0 {
		t.Fatal("a build started while a tutor turn was running")
	}
	r.endTurn(t, topicKey{User: testUser, Slug: "game-theory"}, "succeeded")

	r.mustAsk(t, studioSlug, "Build me a module")
	r.endTurn(t, studioKey, "succeeded") // the build stays open between turns: the lock holds
	n := len(r.f.Prompts())
	for _, slug := range []string{"game-theory", "history-of-metallurgy"} {
		code, body := r.ask(t, slug, "Q2")
		if code != http.StatusConflict || !strings.Contains(body, "a module build is running") {
			t.Fatalf("tutor chat on %s during a build = %d %s", slug, code, body)
		}
	}
	// Another user's studio message cannot take over the build either.
	resp, body := postJSONAs(t, testUserB, r.srv.URL+"/api/chat", map[string]any{"slug": studioSlug, "question": "mine now", "context": map[string]any{}})
	if resp.StatusCode != http.StatusConflict || !strings.Contains(body, "a module build is running") {
		t.Fatalf("another user's studio message = %d %s", resp.StatusCode, body)
	}
	if got := len(r.f.Prompts()); got != n {
		t.Fatalf("%d refused prompts reached opencode", got-n)
	}
}

// ask_tutor during a build is refused — by its own guard (the app's wiring) AND by the hub's
// admission when the guard did not see the build (a build started between its check and the turn).
func TestBuildLockRefusesAskTutor(t *testing.T) {
	r := newStudioRig(t, time.Minute, time.Minute)
	r.mustAsk(t, studioSlug, "Build me a module")
	idx := fixtureStudy(t)
	for _, c := range []struct {
		name   string
		guards tutorGuards
	}{
		{"app guards", r.a.tutorGuards()},
		{"admission only (stale guard)", tutorGuards{gate: r.a.gate}},
	} {
		t.Run(c.name, func(t *testing.T) {
			srv := httptest.NewServer(mcpHandler(mcpTestToken, newMCPServer(idx, nil, ownerThreads{h: r.h, owner: testUser}, ownerTutor{h: r.h, owner: testUser, guards: c.guards}, nil)))
			t.Cleanup(srv.Close)
			n := len(r.f.Prompts())
			text, isErr := call(t, mcpClient(t, srv.URL), "ask_tutor", map[string]any{"topic": "game-theory", "question": "Q"})
			if !isErr || !strings.Contains(text, "a module build is running on this Tangent instance") {
				t.Fatalf("ask_tutor during a build: %v %q", isErr, text)
			}
			if got := len(r.f.Prompts()); got != n {
				t.Fatal("the refused question reached opencode")
			}
		})
	}
}

// A studio turn is interrupted at BUILD_DEADLINE, not TURN_DEADLINE; its build then fails and the
// thread is told. A tutor turn keeps TURN_DEADLINE.
func TestStudioTurnDeadlineIsBuildDeadline(t *testing.T) {
	const turnDL, buildDL = 200 * time.Millisecond, 900 * time.Millisecond
	r := newStudioRig(t, turnDL, buildDL)
	ev := r.watch(t, studioKey)
	start := time.Now()
	r.mustAsk(t, studioSlug, "Build me a module")
	b := r.active(t)
	time.Sleep(3 * turnDL)
	if ints := r.f.Interrupts(); len(ints) != 0 {
		t.Fatalf("studio turn interrupted after %s (TURN_DEADLINE %s), before BUILD_DEADLINE %s", time.Since(start), turnDL, buildDL)
	}
	waitFor(t, "the studio turn's deadline interrupt", func() bool { return len(r.f.Interrupts()) == 1 })
	if el := time.Since(start); el < buildDL {
		t.Fatalf("interrupted after %s, before BUILD_DEADLINE %s", el, buildDL)
	}
	done := ev.find(func(e browserEvent) bool { return e.Type == "done" })
	waitFor(t, "done event", func() bool { done = ev.find(func(e browserEvent) bool { return e.Type == "done" }); return done != nil })
	if done.Outcome != "deadline" || !strings.Contains(done.Message, "900ms") {
		t.Fatalf("done %+v", done)
	}
	if e := ev.waitBuild(t, "failed"); !strings.Contains(e.Message, "900ms build time limit") {
		t.Fatalf("failed event %+v", e)
	}
	if got, _ := r.br.ledger.Build(context.Background(), b.ID); got.Status != "failed" {
		t.Fatalf("build after the deadline: %s", got.Status)
	}
	// Control: a tutor turn on the same hub is interrupted at TURN_DEADLINE.
	start = time.Now()
	r.mustAsk(t, "game-theory", "Q")
	waitFor(t, "the tutor turn's deadline interrupt", func() bool { return len(r.f.Interrupts()) == 2 })
	if el := time.Since(start); el >= buildDL {
		t.Fatalf("tutor turn interrupted after %s, want about TURN_DEADLINE %s", el, turnDL)
	}
}

// Tool activity becomes build stages with spend; a published build becomes a module event.
func TestStudioStagesAndModuleEvent(t *testing.T) {
	r := newStudioRig(t, time.Minute, time.Minute)
	ev := r.watch(t, studioKey)
	r.mustAsk(t, studioSlug, "Build me a module about tide pools")
	b := r.active(t)
	sid := r.sid(studioKey)
	tool := func(id, name string, input map[string]any, end string) {
		r.f.push("session.tool.input.started", map[string]any{"sessionID": sid, "id": id, "name": name})
		r.f.push("session.tool.called", map[string]any{"sessionID": sid, "id": id, "input": input})
		r.f.push("session.tool."+end, map[string]any{"sessionID": sid, "id": id})
	}
	tool("c1", "tangent_builder_fetch_source", map[string]any{"url": "https://example.org/x"}, "success")
	tool("c2", "tangent_builder_module_scaffold", map[string]any{"slug": "tide-pools"}, "success")
	r.br.setSpent(t, b.ID, "0.4200")
	tool("c3", "tangent_builder_module_validate", nil, "success")
	got := ev.waitBuild(t, "validating")
	if got.SpentUSD == nil || *got.SpentUSD != 0.42 || got.CapUSD == nil || *got.CapUSD != 5 {
		t.Fatalf("validating event spend %v cap %v", got.SpentUSD, got.CapUSD)
	}
	tool("c4", "tangent_builder_module_check_sources", nil, "success")
	tool("c5", "execute", map[string]any{"code": "await tangent_builder.module_check_sources(m); await tangent_builder.module_review(m)"}, "success")
	ev.waitBuild(t, "reviewing")
	// The tool label the learner sees for a builder tool.
	if e := ev.find(func(e browserEvent) bool { return e.Type == "tool" && e.ID == "c1" && e.Phase == "running" }); e == nil || e.Label != "Fetching a source: https://example.org/x" {
		t.Fatalf("fetch_source label: %+v", e)
	}
	// module_register published (what agenttools.register does: Put, then EndBuild).
	if err := r.br.ledger.BindSlug(context.Background(), b.ID, "tide-pools"); err != nil {
		t.Fatal(err)
	}
	if err := r.a.moduleStore.Put(context.Background(), testUser, Module{Slug: "tide-pools", Title: "Tide <pools>", Status: "published", Lesson: json.RawMessage(`{"concepts":[]}`), BuildID: b.ID}); err != nil {
		t.Fatal(err)
	}
	if err := r.br.ledger.EndBuild(context.Background(), b.ID, "published", ""); err != nil {
		t.Fatal(err)
	}
	tool("c6", "tangent_builder_module_register", nil, "success")
	ev.waitBuild(t, "done")
	m := ev.find(func(e browserEvent) bool { return e.Type == "module" })
	if m == nil || m.Slug != "tide-pools" || m.Title != "Tide <pools>" {
		t.Fatalf("module event %+v", m)
	}
	// admit, then per tool: its stage when it changes, then a spend refresh when it finishes. The
	// execute block shows the furthest builder tool it calls. register found the build published.
	want := []string{"researching", "researching", "drafting", "drafting", "validating", "validating", "checking_sources", "checking_sources", "reviewing", "reviewing", "done"}
	if got := ev.stages(); fmt.Sprint(got) != fmt.Sprint(want) {
		t.Fatalf("build stages %v\nwant %v", got, want)
	}
	// Told once: the turn's end does not repeat it.
	r.endTurn(t, studioKey, "succeeded")
	time.Sleep(100 * time.Millisecond)
	if s := ev.stages(); s[len(s)-1] != "done" || len(s) != len(want) {
		t.Fatalf("stages after the turn ended: %v", s)
	}
}

// Over budget: the proxy refuses at the cap and ends the build; the studio tells the thread and
// interrupts the turn; the latch stays set (chat refused) until that turn has ended, then is cleared,
// and the next build can start.
func TestStudioOverBudgetClearsTheLatchAfterTheLearnerIsTold(t *testing.T) {
	r := newStudioRig(t, time.Minute, time.Minute)
	ev := r.watch(t, studioKey)
	r.mustAsk(t, studioSlug, "Build me a module")
	b := r.active(t)
	r.br.setSpent(t, b.ID, "5.0000")
	if code, body := r.br.post(t, "/llm/v1/chat/completions", `{"messages":[{"role":"user","content":"hi"}]}`); code != http.StatusPaymentRequired {
		t.Fatalf("proxy at the cap = %d %s", code, body)
	}
	e := ev.waitBuild(t, "over_budget")
	if !strings.Contains(e.Message, "reached its $5.00 budget ($5.00 spent)") {
		t.Fatalf("over_budget event %+v", e)
	}
	if got, _ := r.br.ledger.Build(context.Background(), b.ID); got.Status != "over_budget" {
		t.Fatalf("build status %s", got.Status)
	}
	waitFor(t, "the over-budget turn interrupted", func() bool { ints := r.f.Interrupts(); return len(ints) == 1 && ints[0] == r.sid(studioKey) })
	// Still latched while the turn is finishing: tutor chat refused, the proxy refuses.
	if r.br.proxy.budgetLatched() == nil {
		t.Fatal("latch cleared before the build's turn ended")
	}
	if code, body := r.ask(t, "game-theory", "Q"); code != http.StatusConflict || !strings.Contains(body, "reached its budget") {
		t.Fatalf("tutor chat while latched = %d %s", code, body)
	}
	r.endTurn(t, studioKey, "interrupted")
	waitFor(t, "latch cleared", func() bool { return r.br.proxy.budgetLatched() == nil })
	// The done event went out before the latch was cleared (the learner was told first).
	if ev.find(func(e browserEvent) bool { return e.Type == "done" }) == nil {
		t.Fatal("no done event for the over-budget turn")
	}
	// The next build starts.
	p := r.mustAsk(t, studioSlug, "Try again, smaller")
	nb := r.active(t)
	if nb == nil || nb.ID == b.ID || !strings.Contains(p.Text, "build_id: "+nb.ID) || !strings.Contains(p.Text, "a NEW build") {
		t.Fatalf("next build %+v", nb)
	}
	r.endTurn(t, studioKey, "succeeded")
	if code, _ := r.br.post(t, "/llm/v1/chat/completions", `{"messages":[{"role":"user","content":"hi"}]}`); code != http.StatusOK {
		t.Fatalf("proxy in the new build = %d", code)
	}
}

// The studio instructions reach the agent in studio turns only: never in a tutor prompt, and the
// agent image does not install them where opencode's global `instructions` could load them.
func TestStudioInstructionsOnlyInStudioTurns(t *testing.T) {
	if len(studioInstructions) < 500 || !strings.Contains(studioInstructions, "module_scaffold") {
		t.Fatalf("embedded studio instructions look wrong (%d bytes)", len(studioInstructions))
	}
	r := newStudioRig(t, time.Minute, time.Minute)
	tutor := r.mustAsk(t, "game-theory", "What is a Nash equilibrium?")
	for _, banned := range []string{"<studio_instructions>", "module_scaffold", "Tangent studio", "build_id"} {
		if strings.Contains(tutor.Text, banned) {
			t.Fatalf("tutor prompt carries %q:\n%s", banned, tutor.Text)
		}
	}
	r.endTurn(t, topicKey{User: testUser, Slug: "game-theory"}, "succeeded")
	studio := r.mustAsk(t, studioSlug, "Build me a module")
	if !strings.Contains(studio.Text, strings.TrimSpace(studioInstructions)) {
		t.Fatal("studio prompt lacks the studio instructions")
	}
	raw, err := os.ReadFile(filepath.Join(repoRoot(t), "server", "Dockerfile.agent"))
	if err != nil {
		t.Fatal(err)
	}
	for _, line := range strings.Split(string(raw), "\n") {
		if strings.HasPrefix(strings.TrimSpace(line), "COPY") && strings.Contains(line, "studio-instructions") {
			t.Fatalf("the agent image installs the studio instructions (opencode would load them for every chat): %s", line)
		}
	}
}

// One build, one module: the first module_scaffold binds the build's slug; another slug is refused
// by scaffold and review (so register has no reviewed content of it); review before any scaffold is
// refused.
func TestBuildSlugIsBoundByTheFirstScaffold(t *testing.T) {
	rg := newToolsRig(t)
	id := rg.startBuild(t, 5)
	modB := rg.fixtureModule(t, "tide-pools-b")
	// No scaffold yet: review (the gate register re-runs) refuses.
	wantToolErr(t, rg.cs, "module_review", map[string]any{"build_id": id, "module_json": modB}, "call module_scaffold first")
	rg.scaffold(t, id, "tide-pools-a")
	rg.scaffold(t, id, "tide-pools-a") // the same slug again is fine
	if b := rg.build(t, id); b.Slug != "tide-pools-a" {
		t.Fatalf("ledger slug %q", b.Slug)
	}
	wantToolErr(t, rg.cs, "module_scaffold", map[string]any{"build_id": id, "slug": "tide-pools-b", "title": "T"}, `this build is for the module "tide-pools-a"`)
	args := map[string]any{"build_id": id, "module_json": modB}
	mustTool(t, rg.cs, "module_check_sources", args, nil)
	wantToolErr(t, rg.cs, "module_review", args, `the module's slug "tide-pools-b" is not this build's "tide-pools-a"`)
	wantToolErr(t, rg.cs, "module_register", regArgs(id, modB), "no stored review content")
	if rg.reviews.Load() != 0 {
		t.Fatal("reviewer called for a module of the wrong slug")
	}
	if b := rg.build(t, id); b.Slug != "tide-pools-a" || b.Status != "running" {
		t.Fatalf("build after refusals: %+v", b)
	}
	// Positive control: the bound slug goes all the way through.
	modA := rg.fixtureModule(t, "tide-pools-a")
	argsA := map[string]any{"build_id": id, "module_json": modA}
	mustTool(t, rg.cs, "module_check_sources", argsA, nil)
	mustTool(t, rg.cs, "module_review", argsA, nil)
	var reg map[string]any
	mustTool(t, rg.cs, "module_register", regArgs(id, modA), &reg)
	if reg["slug"] != "tide-pools-a" {
		t.Fatalf("register %v", reg)
	}
}
