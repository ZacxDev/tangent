package main

// The judge's concurrency lock (claudedocs/book-mapping-design.md §15, §17; migration 011), against a
// real Postgres and a stubbed judge upstream: two judge requests for the same book must never both
// get a job (each job may spend up to BOOK_JOB_CAP_USD, so two would be 2x the cap).

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"strings"
	"sync"
	"testing"
	"time"

	"github.com/modelcontextprotocol/go-sdk/mcp"
)

// lineUp makes judgeJobInsertHook a barrier: each request waits there until n requests have arrived
// (or 5 s pass), so ALL of them have done everything before the insert when the first inserts. This is
// the interleaving that broke P4's check-then-insert; without the barrier it is a matter of luck.
func lineUp(t *testing.T, n int) {
	var mu sync.Mutex
	arrived := 0
	all := make(chan struct{})
	judgeJobInsertHook = func() {
		mu.Lock()
		arrived++
		if arrived == n {
			close(all)
		}
		mu.Unlock()
		select {
		case <-all:
		case <-time.After(5 * time.Second):
			mu.Lock()
			t.Logf("lineUp: only %d of %d requests reached the insert within 5 s", arrived, n)
			mu.Unlock()
		}
	}
	t.Cleanup(func() { judgeJobInsertHook = nil })
}

// 🔴 N simultaneous judge requests for ONE book (4 over HTTP, 2 through the judge_book MCP tool), all
// lined up right before the job insert: exactly ONE judge job exists, exactly one request runs, every
// other one is refused as already running (HTTP 409 with status already_running; MCP an error naming
// it), and the upstream sees one run's calls, never two. Then, with that run still running (the
// upstream holds its calls), a later request is refused the same way; once it ends, a new request
// is admitted again (the lock is released, nothing is stuck).
func TestBookJudgeConcurrentRequestsGetOneJob(t *testing.T) {
	rg, f := newBookRigP4(t, defaultBookJobCap)
	v := rg.add(t, testUser, axelrodAdd)
	p := rg.judgePlan(t, v.ID)
	if p.Calls < 2 {
		t.Fatalf("plan %+v: need >= 2 calls", p)
	}
	gate := make(chan struct{})
	f.mu.Lock()
	f.gate = gate
	f.mu.Unlock()
	const httpN, mcpN = 4, 2
	lineUp(t, httpN+mcpN)
	cs := bookMCP(t, rg)
	token := tokenFor(t, testUser)

	type outcome struct {
		via  string
		code int
		body string
	}
	results := make(chan outcome, httpN+mcpN)
	start := make(chan struct{})
	var wg sync.WaitGroup
	for i := 0; i < httpN; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			<-start
			req, _ := http.NewRequest(http.MethodPost, rg.srv.URL+"/api/books/"+v.ID+"/judge", strings.NewReader("{}"))
			req.Header.Set("Authorization", "Bearer "+token)
			req.Header.Set("X-RH-Chat", "1")
			req.Header.Set("Content-Type", "application/json")
			resp, err := http.DefaultClient.Do(req)
			if err != nil {
				results <- outcome{"http", -1, err.Error()}
				return
			}
			raw, _ := io.ReadAll(resp.Body)
			resp.Body.Close()
			results <- outcome{"http", resp.StatusCode, string(raw)}
		}()
	}
	for i := 0; i < mcpN; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			<-start
			res, err := cs.CallTool(context.Background(), &mcp.CallToolParams{Name: "judge_book", Arguments: map[string]any{"book_id": v.ID}})
			if err != nil {
				results <- outcome{"mcp", -1, err.Error()}
				return
			}
			text := ""
			if len(res.Content) == 1 {
				if tc, ok := res.Content[0].(*mcp.TextContent); ok {
					text = tc.Text
				}
			}
			code := 200
			if res.IsError {
				code = 409
			}
			results <- outcome{"mcp", code, text}
		}()
	}
	close(start)

	// The refusals come back while the winner's run is held at the upstream.
	var refused []outcome
	deadline := time.After(20 * time.Second)
	for len(refused) < httpN+mcpN-1 {
		select {
		case o := <-results:
			if o.code == 200 {
				t.Fatalf("a request finished its run while the upstream was held: %+v", o)
			}
			refused = append(refused, o)
		case <-deadline:
			t.Fatalf("only %d of %d requests came back refused: %+v (judge jobs: %d)", len(refused), httpN+mcpN-1, refused, judgeJobs(t, rg))
		}
	}
	for _, o := range refused {
		switch o.via {
		case "http":
			var body map[string]string
			_ = json.Unmarshal([]byte(o.body), &body)
			if o.code != http.StatusConflict || body["status"] != "already_running" || !strings.Contains(body["error"], "already running") {
				t.Errorf("HTTP refusal %d %s, want 409 already_running", o.code, o.body)
			}
		case "mcp":
			if o.code != 409 || !strings.Contains(o.body, "already running") {
				t.Errorf("MCP refusal %+v, want an error naming the running judge", o)
			}
		}
	}
	if n := judgeJobs(t, rg); n != 1 {
		t.Fatalf("%d judge jobs for one book after %d simultaneous requests, want exactly 1", n, httpN+mcpN)
	}

	// Still running: a later request is refused too (the index, not the barrier).
	judgeJobInsertHook = nil
	code, raw := rg.req(t, http.MethodPost, testUser, "/api/books/"+v.ID+"/judge", "{}")
	if code != http.StatusConflict || !strings.Contains(raw, "already_running") {
		t.Fatalf("a request during the run: %d %s, want 409", code, raw)
	}

	close(gate)
	var winner outcome
	select {
	case winner = <-results:
	case <-time.After(30 * time.Second):
		t.Fatal("the admitted run never finished")
	}
	wg.Wait()
	if winner.code != 200 {
		t.Fatalf("the admitted run: %+v", winner)
	}
	if got := f.posts.Load(); got != int64(p.Calls) {
		t.Fatalf("the upstream got %d calls for a plan of %d: more than one run was sent", got, p.Calls)
	}
	var running int
	_ = rg.svc.pool.QueryRow(context.Background(), `SELECT count(*) FROM rh.book_jobs WHERE kind = 'judge' AND status = 'running'`).Scan(&running)
	if running != 0 {
		t.Fatalf("%d judge jobs still running after the run ended", running)
	}
	// Released: the next request is admitted (nothing left to send, so it says so, without a job).
	again := rg.judgeRun(t, v.ID)
	if again.Status != "nothing_to_judge" {
		t.Fatalf("after the run: %+v", again)
	}
	t.Logf("%d simultaneous requests (%d HTTP, %d MCP): 1 job, %d refused, %d upstream calls (plan %d)", httpN+mcpN, httpN, mcpN, len(refused), f.posts.Load(), p.Calls)
}

// A running judge job left by a pod that died mid-run (older than judgeStaleAfter) does not lock the
// book for ever: the next request closes it as failed and runs. A RECENT running job still refuses.
func TestBookJudgeStaleRunningJobIsReclaimed(t *testing.T) {
	rg, f := newBookRigP4(t, defaultBookJobCap)
	v := rg.add(t, testUser, axelrodAdd)
	ctx := context.Background()
	var stuck string
	if err := rg.svc.pool.QueryRow(ctx, `INSERT INTO rh.book_jobs (owner_id, record_id, kind, model, cap_usd, started_at)
		VALUES ($1, $2, 'judge', $3, 0.25, now() - interval '5 minutes') RETURNING id::text`, testUser, v.ID, p4JudgeModel).Scan(&stuck); err != nil {
		t.Fatal(err)
	}
	if code, raw := rg.req(t, http.MethodPost, testUser, "/api/books/"+v.ID+"/judge", "{}"); code != http.StatusConflict {
		t.Fatalf("a 5-minute-old running job (a live run) must still refuse: %d %s", code, raw)
	}
	if _, err := rg.svc.pool.Exec(ctx, `UPDATE rh.book_jobs SET started_at = now() - interval '16 minutes' WHERE id = $1`, stuck); err != nil {
		t.Fatal(err)
	}
	res := rg.judgeRun(t, v.ID)
	var status string
	_ = rg.svc.pool.QueryRow(ctx, `SELECT status FROM rh.book_jobs WHERE id = $1`, stuck).Scan(&status)
	if res.Status != "done" || status != "failed" || f.posts.Load() == 0 {
		t.Fatalf("stale job %s, run %+v (%d calls)", status, res, f.posts.Load())
	}
}

// The index itself (migration 011): a second running judge row for the same owner's book is refused
// by Postgres whatever code inserts it; a finished one, another kind, or another book is not.
func TestBookJobsOneRunningJudgeIndex(t *testing.T) {
	rg, _ := newBookRigP4(t, defaultBookJobCap)
	v := rg.add(t, testUser, axelrodAdd)
	ctx := context.Background()
	ins := func(kind, status string) error {
		_, err := rg.svc.pool.Exec(ctx, `INSERT INTO rh.book_jobs (owner_id, record_id, kind, model, cap_usd, status, ended_at)
			VALUES ($1, $2, $3, 'm', 0.25, $4, CASE WHEN $4 = 'running' THEN NULL ELSE now() END)`, testUser, v.ID, kind, status)
		return err
	}
	if err := ins("judge", "running"); err != nil {
		t.Fatal(err)
	}
	if err := ins("judge", "running"); err == nil || !strings.Contains(err.Error(), "book_jobs_one_running_judge") {
		t.Fatalf("a second running judge job was stored: %v", err)
	}
	for _, c := range [][2]string{{"judge", "done"}, {"judge", "over_budget"}, {"embed", "running"}, {"embed", "running"}} {
		if err := ins(c[0], c[1]); err != nil {
			t.Fatalf("%s/%s refused: %v", c[0], c[1], err)
		}
	}
	if n := judgeJobs(t, rg); n != 3 {
		t.Fatalf("%d judge rows, want 3 (1 running, 1 done, 1 over_budget)", n)
	}
}

// 🔴 A run that hits judgeRunTimeout (every call still waiting upstream) still CLOSES its job: the job
// ends failed, the book is not left locked (the next request is admitted, not 409 until the 15-minute
// reclaim), and the reply says failed.
func TestBookJudgeRunTimeoutStillClosesTheJob(t *testing.T) {
	rg, f := newBookRigP4(t, defaultBookJobCap)
	v := rg.add(t, testUser, axelrodAdd)
	gate := make(chan struct{})
	f.mu.Lock()
	f.gate = gate
	f.mu.Unlock()
	old := judgeRunTimeout
	judgeRunTimeout = 300 * time.Millisecond
	t.Cleanup(func() { judgeRunTimeout = old })
	code, raw := rg.req(t, http.MethodPost, testUser, "/api/books/"+v.ID+"/judge", "{}")
	var status string
	_ = rg.svc.pool.QueryRow(context.Background(), `SELECT status FROM rh.book_jobs WHERE kind = 'judge'`).Scan(&status)
	if code != 200 || !strings.Contains(raw, `"status":"failed"`) || status != "failed" {
		t.Fatalf("a timed-out run: %d %.200s; its job is %q, want failed", code, raw, status)
	}
	close(gate)
	judgeRunTimeout = old
	if again := rg.judgeRun(t, v.ID); again.Status != "done" {
		t.Fatalf("the next request after a timed-out run: %+v", again)
	}
}
