package main

// BUILD_IDLE_TIMEOUT (studio.go reapIdle): a build left open between studio turns is closed as
// `idle` once nothing has worked on it for the timeout, so the instance build lock is released.
// A fake clock on the ledger drives reapIdle directly; one test runs the real ticker on a short
// timeout to show the wiring.

import (
	"context"
	"encoding/json"
	"net/http"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

// fakeClock is the ledger's activity clock: real time plus an offset moved by hand (so it never
// runs behind the builds' started_at, which is database time).
type fakeClock struct{ off atomic.Int64 }

func (c *fakeClock) now() time.Time            { return time.Now().Add(time.Duration(c.off.Load())) }
func (c *fakeClock) advance(d time.Duration)   { c.off.Add(int64(d)) }
func (c *fakeClock) since(t0 time.Time) string { return c.now().Sub(t0).Round(time.Second).String() }

// idleRig is a studio rig whose ledger runs on a fake clock, with a 20m idle timeout.
func newIdleRig(t *testing.T) (*studioRig, *fakeClock) {
	t.Helper()
	r := newStudioRig(t, time.Minute, time.Minute)
	clk := &fakeClock{}
	r.br.ledger.now = clk.now
	r.a.studio.idleTimeout = 20 * time.Minute
	return r, clk
}

func (r *studioRig) reap(t *testing.T) bool {
	t.Helper()
	ended, err := r.a.studio.reapIdle(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	return ended
}

func (r *studioRig) status(t *testing.T, id string) string {
	t.Helper()
	b, err := r.br.ledger.Build(context.Background(), id)
	if err != nil {
		t.Fatal(err)
	}
	return b.Status
}

type studioStatusBody struct {
	Build *struct {
		Status string `json:"status"`
	} `json:"build"`
	Last *struct {
		Status   string  `json:"status"`
		Stage    string  `json:"stage"`
		Message  string  `json:"message"`
		SpentUSD float64 `json:"spent_usd"`
		CapUSD   float64 `json:"cap_usd"`
	} `json:"last"`
}

func (r *studioRig) studioStatus(t *testing.T) studioStatusBody {
	t.Helper()
	resp, err := authGet(t, r.srv.URL+"/api/studio")
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	var st studioStatusBody
	if err := json.NewDecoder(resp.Body).Decode(&st); err != nil {
		t.Fatal(err)
	}
	return st
}

// An open build with no turn and no activity is closed after BUILD_IDLE_TIMEOUT — not a moment
// before — as `idle`; the thread is told, the panel's next open shows why, and tutor chat works again.
func TestIdleBuildIsClosedAndTutorChatWorksAgain(t *testing.T) {
	r, clk := newIdleRig(t)
	ev := r.watch(t, studioKey)
	r.mustAsk(t, studioSlug, "Build me a module about tide pools")
	b := r.active(t)
	r.endTurn(t, studioKey, "succeeded") // the agent asked something: the build stays open
	r.br.setSpent(t, b.ID, "0.4200")
	turnEnd := clk.now()

	clk.advance(19 * time.Minute)
	if r.reap(t) || r.status(t, b.ID) != "running" {
		t.Fatalf("build closed %s after its turn ended (timeout 20m)", clk.since(turnEnd))
	}
	if code, body := r.ask(t, "game-theory", "Q"); code != http.StatusConflict || !strings.Contains(body, "a module build is running") {
		t.Fatalf("tutor chat while the build is open = %d %s", code, body)
	}
	if st := r.studioStatus(t); st.Last != nil {
		t.Fatalf("GET /api/studio shows an idle notice for a running build: %+v", st.Last)
	}

	clk.advance(2 * time.Minute)
	if !r.reap(t) {
		t.Fatalf("build not closed %s after its turn ended (timeout 20m)", clk.since(turnEnd))
	}
	if s := r.status(t, b.ID); s != "idle" {
		t.Fatalf("closed build's status %q, want idle", s)
	}
	if r.active(t) != nil {
		t.Fatal("a build still holds the lock after the idle close")
	}
	const msg = "Your build was closed after 20 minutes idle; nothing was published."
	if e := ev.waitBuild(t, "idle"); e.Message != msg || e.SpentUSD == nil || *e.SpentUSD != 0.42 {
		t.Fatalf("idle event %+v", e)
	}
	st := r.studioStatus(t)
	if st.Build != nil || st.Last == nil || st.Last.Status != "idle" || st.Last.Stage != "idle" || st.Last.Message != msg ||
		st.Last.SpentUSD != 0.42 || st.Last.CapUSD != 5 {
		t.Fatalf("GET /api/studio after the idle close: build %+v last %+v", st.Build, st.Last)
	}
	if r.reap(t) {
		t.Fatal("a second reap ended something")
	}
	if code, body := r.ask(t, "game-theory", "Q after idle"); code != http.StatusAccepted {
		t.Fatalf("tutor chat after the idle close = %d %s", code, body)
	}
	r.endTurn(t, topicKey{User: testUser, Slug: "game-theory"}, "succeeded")

	// The next studio message starts a new build; the notice goes with it.
	r.mustAsk(t, studioSlug, "Try again: tide pools")
	if nb := r.active(t); nb == nil || nb.ID == b.ID {
		t.Fatalf("the next studio message did not start a new build: %+v", nb)
	}
	if st := r.studioStatus(t); st.Last != nil || st.Build == nil {
		t.Fatalf("GET /api/studio during the next build: build %+v last %+v", st.Build, st.Last)
	}
}

// A build whose studio turn is still running is never closed, however long past the timeout; the
// turn's end restarts the idle clock.
func TestIdleReaperNeverEndsABuildWithARunningTurn(t *testing.T) {
	r, clk := newIdleRig(t)
	r.mustAsk(t, studioSlug, "Build me a module about tide pools")
	b := r.active(t)
	clk.advance(3 * time.Hour)
	if r.reap(t) || r.status(t, b.ID) != "running" {
		t.Fatal("the idle reaper closed a build whose studio turn is running")
	}
	r.endTurn(t, studioKey, "succeeded")
	if r.reap(t) || r.status(t, b.ID) != "running" {
		t.Fatal("closed right after its turn ended: the turn's end did not restart the idle clock")
	}
	clk.advance(19 * time.Minute)
	if r.reap(t) {
		t.Fatal("closed 19m after its turn ended (timeout 20m)")
	}
	clk.advance(2 * time.Minute)
	if !r.reap(t) || r.status(t, b.ID) != "idle" {
		t.Fatalf("not closed 21m after its turn ended: %s", r.status(t, b.ID))
	}
}

// Activity on the build — a model call through the LLM proxy, an agent tool call — restarts the
// idle clock: closed 20m after the LAST activity, not after the turn's end.
func TestBuildActivityResetsTheIdleClock(t *testing.T) {
	for _, c := range []struct {
		name string
		act  func(t *testing.T, r *studioRig, id string)
	}{
		{"model call through the proxy", func(t *testing.T, r *studioRig, id string) {
			if code, body := r.br.post(t, "/llm/v1/chat/completions", msgBody(50, `"max_tokens":100,`)); code != http.StatusOK {
				t.Fatalf("proxy call = %d %s", code, body)
			}
		}},
		{"agent tool call", func(t *testing.T, r *studioRig, id string) {
			tools := &agentTools{pool: r.br.store.pool, ledger: r.br.ledger, store: r.a.moduleStore, llm: r.br.proxy}
			if _, err := tools.runningBuild(context.Background(), id); err != nil {
				t.Fatal(err)
			}
		}},
	} {
		t.Run(c.name, func(t *testing.T) {
			r, clk := newIdleRig(t)
			r.mustAsk(t, studioSlug, "Build me a module about tide pools")
			b := r.active(t)
			r.endTurn(t, studioKey, "succeeded")
			clk.advance(15 * time.Minute)
			c.act(t, r, b.ID)
			clk.advance(10 * time.Minute) // 25m after the turn ended, 10m after the activity
			if r.reap(t) || r.status(t, b.ID) != "running" {
				t.Fatalf("closed 25m after the turn but 10m after %s: the activity did not reset the clock", c.name)
			}
			clk.advance(11 * time.Minute)
			if !r.reap(t) || r.status(t, b.ID) != "idle" {
				t.Fatalf("not closed 21m after %s", c.name)
			}
		})
	}
}

// The real ticker (main.go starts it) closes an idle build on its own.
func TestIdleReaperTickerClosesTheBuild(t *testing.T) {
	r := newStudioRig(t, time.Minute, time.Minute)
	r.mustAsk(t, studioSlug, "Build me a module about tide pools")
	b := r.active(t)
	r.endTurn(t, studioKey, "succeeded")
	r.a.studio.idleTimeout = 300 * time.Millisecond
	ctx, cancel := context.WithCancel(context.Background())
	t.Cleanup(cancel)
	go r.a.studio.runIdleReaper(ctx)
	waitFor(t, "the ticker closed the idle build", func() bool { return r.status(t, b.ID) == "idle" })
}

// The CHECK constraint (migration 005) admits exactly the statuses EndBuild writes.
func TestBuildStatusCheckMatchesEndBuild(t *testing.T) {
	br := newBillingRig(t)
	for _, s := range []string{"published", "failed", "over_budget", "cancelled", "idle"} {
		id := br.start(t)
		if err := br.ledger.EndBuild(context.Background(), id, s, ""); err != nil {
			t.Fatalf("EndBuild(%s): %v", s, err)
		}
	}
	id := br.start(t)
	if _, err := br.store.pool.Exec(context.Background(), `UPDATE rh.module_builds SET status = 'bogus' WHERE id = $1::uuid`, id); err == nil ||
		!strings.Contains(err.Error(), "module_builds_status_check") {
		t.Fatalf("status 'bogus' accepted or refused by something else: %v", err)
	}
	if err := br.ledger.EndBuild(context.Background(), id, "bogus", ""); err == nil {
		t.Fatal("EndBuild accepted a non-terminal status")
	}
}

func TestHumanDuration(t *testing.T) {
	for d, want := range map[time.Duration]string{
		20 * time.Minute: "20 minutes", time.Minute: "1 minute", 90 * time.Second: "90 seconds",
		time.Second: "1 second", 1500 * time.Millisecond: "1.5s", 300 * time.Millisecond: "300ms",
	} {
		if got := humanDuration(d); got != want {
			t.Errorf("humanDuration(%s) = %q, want %q", d, got, want)
		}
	}
}
