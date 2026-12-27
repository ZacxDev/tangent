package main

// Books P4, the judge (claudedocs/book-mapping-design.md §7 P4, §8 Q1, §15), against a real Postgres,
// the recorded catalogue responses and STUBBED upstreams (no real call is ever made): the judge never
// runs without an explicit request; its spend lands on a book job, never a module build; the job cap
// holds; a verdict whose quote is not verbatim is dropped, and too many drops make the judgement
// malformed (its cells stay as the scorer left them); a stored judgement is reused for $0.

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync"
	"sync/atomic"
	"testing"

	"github.com/ZacxDev/tangent/server/ground"
)

const p4JudgeModel = "test/judge"

// fakeJudge: GET /models prices test/judge at $1 per M tokens in and out; POST /chat/completions
// answers every offered concept "partial" with true quotes (honest), or with a section quote the
// chapter never says (fabricate). usage.cost is $0.0001 a call.
type fakeJudge struct {
	srv       *httptest.Server
	posts     atomic.Int64
	mu        sync.Mutex
	fabricate bool
	noCost    bool
	bodies    []map[string]any
	// gate: when set, every chat call waits for it to close (a judge run that is still running).
	gate chan struct{}
}

func newFakeJudge(t *testing.T) *fakeJudge {
	f := &fakeJudge{}
	f.srv = httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		switch {
		case r.Method == http.MethodGet && r.URL.Path == "/models":
			io.WriteString(w, `{"data":[{"id":"test/judge","context_length":100000,"pricing":{"prompt":"0.000001","completion":"0.000001"}}]}`)
		case r.Method == http.MethodPost && r.URL.Path == "/chat/completions":
			f.posts.Add(1)
			var body map[string]any
			if err := json.NewDecoder(r.Body).Decode(&body); err != nil || body["model"] != p4JudgeModel || r.Header.Get("Authorization") != "Bearer test-key" {
				http.Error(w, `{"error":"bad request"}`, http.StatusBadRequest)
				return
			}
			f.mu.Lock()
			f.bodies = append(f.bodies, body)
			fabricate, noCost, gate := f.fabricate, f.noCost, f.gate
			f.mu.Unlock()
			if gate != nil {
				select {
				case <-gate:
				case <-r.Context().Done():
				}
			}
			msgs, _ := body["messages"].([]any)
			user, _ := msgs[len(msgs)-1].(map[string]any)["content"].(string)
			var q struct {
				Chapter  string `json:"chapter"`
				Concepts []struct {
					ID, Title string
				} `json:"concepts"`
			}
			_ = json.Unmarshal([]byte(user), &q)
			sq := strings.Join(strings.Fields(q.Chapter)[:min(3, len(strings.Fields(q.Chapter)))], " ")
			if fabricate {
				sq = "a sentence this chapter never says"
			}
			var matches []map[string]string
			for _, c := range q.Concepts {
				matches = append(matches, map[string]string{"concept_id": c.ID, "verdict": "partial", "section_quote": sq, "concept_quote": c.Title})
			}
			content, _ := json.Marshal(map[string]any{"matches": matches})
			usage := map[string]any{"prompt_tokens": 100, "completion_tokens": 100, "cost": 0.0001}
			if noCost {
				delete(usage, "cost")
			}
			_ = json.NewEncoder(w).Encode(map[string]any{"choices": []any{map[string]any{"message": map[string]any{"content": string(content)}}}, "usage": usage})
		default:
			http.Error(w, "no", http.StatusNotFound)
		}
	}))
	t.Cleanup(f.srv.Close)
	return f
}

// newBookRigP4: the P3 rig (embeddings on a stub) plus a judge on a stubbed chat upstream, capped at capUSD.
func newBookRigP4(t *testing.T, capUSD float64) (*bookRig, *fakeJudge) {
	t.Helper()
	rg, _ := newBookRigP3(t, defaultBookJobCap)
	f := newFakeJudge(t)
	prices := newPriceBook(f.srv.URL, "test-key", p4JudgeModel)
	if err := prices.refresh(context.Background()); err != nil {
		t.Fatal(err)
	}
	rg.svc.judge = newJudger(f.srv.URL, "test-key", p4JudgeModel, "", capUSD, prices)
	return rg, f
}

func (rg *bookRig) judgePlan(t *testing.T, id string) BookJudgePlan {
	t.Helper()
	code, raw := rg.req(t, http.MethodGet, testUser, "/api/books/"+id+"/judge", "")
	var p BookJudgePlan
	if code != 200 || json.Unmarshal([]byte(raw), &p) != nil {
		t.Fatalf("judge plan: %d %s", code, raw)
	}
	return p
}

func (rg *bookRig) judgeRun(t *testing.T, id string) BookJudgeResult {
	t.Helper()
	code, raw := rg.req(t, http.MethodPost, testUser, "/api/books/"+id+"/judge", "{}")
	var res BookJudgeResult
	if code != 200 || json.Unmarshal([]byte(raw), &res) != nil {
		t.Fatalf("judge run: %d %s", code, raw)
	}
	return res
}

func judgeJobs(t *testing.T, rg *bookRig) int {
	t.Helper()
	var n int
	if err := rg.svc.pool.QueryRow(context.Background(), `SELECT count(*) FROM rh.book_jobs WHERE kind = 'judge'`).Scan(&n); err != nil {
		t.Fatal(err)
	}
	return n
}

func cellBases(t *testing.T, rg *bookRig, record string) map[string]int {
	t.Helper()
	rows, err := rg.svc.pool.Query(context.Background(), `SELECT basis || ':' || verdict, count(*) FROM rh.book_gap_cells WHERE owner_id = $1 AND record_id = $2 GROUP BY 1`, testUser, record)
	if err != nil {
		t.Fatal(err)
	}
	defer rows.Close()
	out := map[string]int{}
	for rows.Next() {
		var k string
		var n int
		if err := rows.Scan(&k, &n); err != nil {
			t.Fatal(err)
		}
		out[k] = n
	}
	return out
}

// 🔴 ON REQUEST ONLY (design §8 Q1): adding the book, reading it, its gaps, the plan (REST and MCP
// plan_only) never call the judge, though there is something to judge; only POST does.
func TestBookJudgeNeverRunsWithoutRequest(t *testing.T) {
	rg, f := newBookRigP4(t, defaultBookJobCap)
	v := rg.add(t, testUser, axelrodAdd)
	if c, _ := rg.req(t, http.MethodGet, testUser, "/api/books/"+v.ID, ""); c != 200 {
		t.Fatalf("get %d", c)
	}
	rg.gapsOf(t, testUser, v.ID, "")
	p := rg.judgePlan(t, v.ID)
	cs := bookMCP(t, rg)
	text, isErr := call(t, cs, "judge_book", map[string]any{"book_id": v.ID, "plan_only": true})
	if isErr || !strings.Contains(text, `"calls"`) {
		t.Fatalf("judge_book plan_only: %s", text)
	}
	if !p.Available || p.Calls < 2 || p.Cells < p.Calls || p.WorstUSD <= 0 || p.AboutUSD <= 0 || p.AboutUSD > p.WorstUSD || p.CapUSD != defaultBookJobCap {
		t.Fatalf("plan %+v: want something to judge (>= 2 calls) with a cost", p)
	}
	if n := f.posts.Load(); n != 0 || judgeJobs(t, rg) != 0 {
		t.Fatalf("the judge was called %d time(s) (%d judge jobs) without a request", n, judgeJobs(t, rg))
	}
	if b := cellBases(t, rg, v.ID); b["judge:partial"] != 0 {
		t.Fatalf("judged cells before any request: %v", b)
	}
	res := rg.judgeRun(t, v.ID)
	if f.posts.Load() != int64(p.Calls) || res.Status != "done" || res.Judged != p.Calls {
		t.Fatalf("after POST: %d call(s) for a plan of %d; result %+v", f.posts.Load(), p.Calls, res)
	}
	t.Logf("plan: %d chapter(s), %d cell(s), about $%.4f, at most $%.4f; run: %+v", p.Sections, p.Cells, p.AboutUSD, p.WorstUSD, res)
}

// 🔴 The judge's spend lands on a BOOK JOB, never a module build: with a module build running, a judge
// run leaves the build untouched (no reservation, spend or call; still the active build); the job is
// kind judge, done, with one reservation per upstream call and nothing left reserved. Judged cells
// carry both quotes, re-mapping keeps them for $0, and a second run sends nothing.
func TestBookJudgeSpendGoesToABookJobAndIsReused(t *testing.T) {
	rg, f := newBookRigP4(t, defaultBookJobCap)
	ctx := context.Background()
	bprices := newPriceBook(rg.svc.judge.upstream, "test-key", p4JudgeModel)
	if err := bprices.refresh(ctx); err != nil {
		t.Fatal(err)
	}
	ledger := newBuildLedger(rg.svc.pool, bprices)
	buildID, err := ledger.StartBuild(ctx, tbOwner, "", 5)
	if err != nil {
		t.Fatal(err)
	}
	v := rg.add(t, testUser, axelrodAdd)
	res := rg.judgeRun(t, v.ID)
	if f.posts.Load() == 0 {
		t.Fatal("no judge call was made: the test would prove nothing")
	}
	b, err := ledger.Build(ctx, buildID)
	if err != nil {
		t.Fatal(err)
	}
	if b.Status != "running" || b.SpentUnits != 0 || b.ReservedUnits != 0 || b.Calls != 0 {
		t.Fatalf("the module build was billed for the judge: %+v", b)
	}
	if active, _ := ledger.ActiveBuild(ctx); active == nil || active.ID != buildID {
		t.Fatalf("the running build is no longer the active one: %+v", active)
	}
	var builds int
	_ = rg.svc.pool.QueryRow(ctx, `SELECT count(*) FROM rh.module_builds`).Scan(&builds)
	if builds != 1 {
		t.Fatalf("%d module builds, want only the one the test started", builds)
	}
	j := res.Job
	var reserved float64
	if j != nil {
		_ = rg.svc.pool.QueryRow(ctx, `SELECT reserved_usd::float8 FROM rh.book_jobs WHERE id = $1`, j.ID).Scan(&reserved)
	}
	if j == nil || j.Kind != "judge" || j.Status != "done" || j.Model != p4JudgeModel || j.SpentUSD <= 0 || int64(j.Calls) != f.posts.Load() || reserved != 0 {
		t.Fatalf("judge job %+v (upstream posts %d, reserved $%v)", j, f.posts.Load(), reserved)
	}
	// Settled at usage.cost ($0.0001 a call = 1 unit each), not at the reservation.
	if want := float64(f.posts.Load()) * 0.0001; j.SpentUSD > want+1e-9 {
		t.Fatalf("spent $%.4f for %d calls, want $%.4f (usage.cost)", j.SpentUSD, f.posts.Load(), want)
	}
	// The judged cells: basis judge, verdict partial, both quotes verbatim, the old verdict kept.
	_, g, _ := rg.gapsOf(t, testUser, v.ID, "")
	judged := 0
	for _, gv := range g.Gaps {
		for _, c := range gv.Cells {
			if c.Basis != "judge" {
				continue
			}
			judged++
			jd := c.Evidence.Judge
			// Was: an unclear or auto-covers cell, or a review cell (none, and it has a cosine: it was ranked).
			if c.Verdict != "partial" || jd == nil || jd.Model != p4JudgeModel || (jd.Was != "ambiguous" && jd.Was != "covers" && !(jd.Was == "none" && c.Evidence.Cosine != nil)) ||
				!ground.QuoteIn(jd.SectionQuote, c.Evidence.SectionQuote) || jd.ConceptQuote == "" {
				t.Fatalf("judged cell %+v", c)
			}
		}
	}
	if judged == 0 || judged != res.CellsSet {
		t.Fatalf("%d judged cells in the matrix, result says %d", judged, res.CellsSet)
	}
	// Re-mapping (a read with a changed module set forces it) keeps the judgements, for $0.
	before := cellsDump(t, rg, testUser, v.ID, "")
	if err := rg.svc.mapBook(ctx, testUser, v.ID, false); err != nil {
		t.Fatal(err)
	}
	if after := cellsDump(t, rg, testUser, v.ID, ""); after != before {
		t.Fatalf("re-mapping changed the judged cells:\n%s\n---\n%s", before, after)
	}
	posts := f.posts.Load()
	again := rg.judgeRun(t, v.ID)
	if f.posts.Load() != posts || again.Status != "nothing_to_judge" || again.Calls != 0 || again.Cached != res.Judged {
		t.Fatalf("a second run sent %d call(s): %+v", f.posts.Load()-posts, again)
	}
	t.Logf("judge job %d call(s), $%.4f; %d cells judged; module build untouched", j.Calls, j.SpentUSD, judged)
}

// 🔴 The cap holds: a job whose next call's worst case does not fit ends over_budget and sends nothing
// more; reservations = upstream calls; spent + reserved never passes the cap; the module build is
// untouched; the chapters not judged keep the scorer's verdicts.
func TestBookJudgeCapHolds(t *testing.T) {
	rg, f := newBookRigP4(t, defaultBookJobCap)
	v := rg.add(t, testUser, axelrodAdd)
	p := rg.judgePlan(t, v.ID)
	if p.Calls < 2 {
		t.Fatalf("plan %+v: need >= 2 calls", p)
	}
	// Each worst case is ~$0.007-0.009 at $1/M in and out (6000 output tokens): a cap a little above the
	// LARGEST single worst case admits one call and refuses the next.
	var maxWorst float64
	mp, _ := rg.svc.judge.prices.priceFor(p4JudgeModel)
	bm, err := rg.svc.prepareMap(context.Background(), testUser, v.ID, false)
	if err != nil {
		t.Fatal(err)
	}
	for _, it := range buildJudgeItems(bm.chapters, bm.judgeLinks(), p4JudgeModel) {
		maxWorst = max(maxWorst, judgeWorstUSD(judgeRequest(p4JudgeModel, it), mp))
	}
	// No usage.cost: a call settles at its whole reservation, so what is left after one call is below
	// any next worst case, whatever order the parallel calls run in.
	f.mu.Lock()
	f.noCost = true
	f.mu.Unlock()
	rg.svc.judge.capUSD = maxWorst + 0.002
	// At this cap the review calls (top-cosine cells left at none) are not planned at all (pickJudgeTodo):
	// what is left is the unclear chapters, whose summed worst case is above the cap.
	p = rg.judgePlan(t, v.ID)
	if p.Calls < 2 || p.ReviewSkipped == 0 || p.ReviewCells != 0 {
		t.Fatalf("plan at a cap of one call %+v: want >= 2 unclear calls and the review calls left out", p)
	}
	ctx := context.Background()
	bprices := newPriceBook(f.srv.URL, "test-key", p4JudgeModel)
	if err := bprices.refresh(ctx); err != nil {
		t.Fatal(err)
	}
	ledger := newBuildLedger(rg.svc.pool, bprices)
	buildID, err := ledger.StartBuild(ctx, tbOwner, "", 5)
	if err != nil {
		t.Fatal(err)
	}
	res := rg.judgeRun(t, v.ID)
	var status string
	var capU, spentU, reservedU, calls int64
	if err := rg.svc.pool.QueryRow(ctx, `SELECT status, (cap_usd*10000)::bigint, (spent_usd*10000)::bigint, (reserved_usd*10000)::bigint, calls FROM rh.book_jobs WHERE kind = 'judge'`).
		Scan(&status, &capU, &spentU, &reservedU, &calls); err != nil {
		t.Fatal(err)
	}
	if res.Status != "over_budget" || status != "over_budget" || calls == 0 || calls >= int64(p.Calls) || spentU+reservedU > capU || reservedU != 0 {
		t.Fatalf("result %s, job %s: %d call(s) of %d, spent %d + reserved %d units of a %d cap", res.Status, status, calls, p.Calls, spentU, reservedU, capU)
	}
	if calls != f.posts.Load() {
		t.Fatalf("%d reservations but %d upstream calls: a call went out unreserved", calls, f.posts.Load())
	}
	if b, _ := ledger.Build(ctx, buildID); b.Status != "running" || b.SpentUnits != 0 || b.Calls != 0 {
		t.Fatalf("an over-budget judge job touched the module build: %+v", b)
	}
	if bases := cellBases(t, rg, v.ID); bases["similarity:ambiguous"] == 0 {
		t.Fatalf("no cell left unclear after a capped run: %v", bases)
	}
	after := rg.judgePlan(t, v.ID)
	if after.Calls != p.Calls-int(res.Judged) || after.Cached != res.Judged {
		t.Fatalf("after the capped run the plan is %+v (judged %d of %d)", after, res.Judged, p.Calls)
	}
	t.Logf("cap $%.4f: %d of %d call(s) sent, spent %d units, job %s", rg.svc.judge.capUSD, calls, p.Calls, spentU, status)
}

// 🔴 A judge that cites a chapter quote the chapter does not contain: every item is dropped, every
// judgement is malformed, NO cell takes a judge verdict (they stay unclear), and the malformed
// judgements are asked again on the next request.
func TestBookJudgeFabricatedQuotesChangeNothing(t *testing.T) {
	rg, f := newBookRigP4(t, defaultBookJobCap)
	f.fabricate = true
	v := rg.add(t, testUser, axelrodAdd)
	before := cellBases(t, rg, v.ID)
	p := rg.judgePlan(t, v.ID)
	res := rg.judgeRun(t, v.ID)
	if res.Malformed != p.Calls || res.Judged != 0 || res.Dropped != res.Offered || res.Offered != p.Cells || res.CellsSet != 0 {
		t.Fatalf("fabricated quotes: %+v (plan %+v)", res, p)
	}
	after := cellBases(t, rg, v.ID)
	if fmt.Sprint(before) != fmt.Sprint(after) {
		t.Fatalf("cells changed on a malformed judgement: %v -> %v", before, after)
	}
	var reasons string
	_ = rg.svc.pool.QueryRow(context.Background(), `SELECT output->'dropped'->>0 FROM rh.book_judgements LIMIT 1`).Scan(&reasons)
	if !strings.Contains(reasons, "is not in the chapter") {
		t.Fatalf("the drop reason does not say why: %q", reasons)
	}
	f.fabricate = false
	again := rg.judgePlan(t, v.ID)
	if again.Calls != p.Calls || again.Cached != 0 {
		t.Fatalf("malformed judgements were treated as final: %+v", again)
	}
	rg.judgeRun(t, v.ID)
	if b := cellBases(t, rg, v.ID); b["judge:partial"] == 0 {
		t.Fatalf("an honest re-run judged nothing: %v", b)
	}
}

// The checks, item by item (pure): a section or concept quote not verbatim, a concept not offered or
// answered twice, a bad verdict, a missing concept: each dropped and counted; more than 25% dropped is
// malformed; none needs no quotes; a non-JSON answer is malformed.
func TestCheckJudgement(t *testing.T) {
	it := judgeItem{SectionID: "s", SectionTitle: "The Live-and-Let-Live System in Trench Warfare", SectionQuote: "The Live-and-Let-Live System in Trench Warfare in World War I"}
	for i := 1; i <= 8; i++ {
		it.Offers = append(it.Offers, judgeOffer{ID: fmt.Sprintf("t/c%d", i), Kind: "builtin", Slug: "t", ConceptID: fmt.Sprintf("c%d", i), Title: "Reciprocity", Text: fmt.Sprintf("topic Reciprocity %d: cooperation pays when the game repeats", i)})
	}
	ok := func(id string) map[string]string {
		return map[string]string{"concept_id": id, "verdict": "partial", "section_quote": "Live-and-Let-Live System", "concept_quote": "cooperation pays"}
	}
	answer := func(ms ...map[string]string) string {
		b, _ := json.Marshal(map[string]any{"matches": ms})
		return string(b)
	}
	all := func(edit func(i int, m map[string]string)) []map[string]string {
		var ms []map[string]string
		for i := range it.Offers {
			m := ok(it.Offers[i].ID)
			edit(i, m)
			ms = append(ms, m)
		}
		return ms
	}
	// All good, one "none" without quotes, and the World War I words only in the stored source quote.
	o, out, offered, dropped := checkJudgement(it, answer(all(func(i int, m map[string]string) {
		if i == 0 {
			m["verdict"], m["section_quote"], m["concept_quote"] = "none", "", ""
		}
		if i == 1 {
			m["section_quote"] = "in World War I"
		}
	})...))
	if o != "ok" || offered != 8 || dropped != 0 || out.Verdicts["t/c1"].Verdict != "none" || out.Verdicts["t/c2"].Verdict != "partial" {
		t.Fatalf("good answer: %s %d/%d %+v", o, dropped, offered, out)
	}
	cases := []struct {
		name    string
		edit    func(i int, m map[string]string)
		outcome string
		dropped int
		reason  string
	}{
		{"fabricated section quote", func(i int, m map[string]string) {
			if i == 0 {
				m["section_quote"] = "trench truces in the Somme"
			}
		}, "ok", 1, "is not in the chapter"},
		{"fabricated concept quote", func(i int, m map[string]string) {
			if i == 0 {
				m["concept_quote"] = "defection always wins"
			}
		}, "ok", 1, "is not in the concept"},
		{"concept not offered", func(i int, m map[string]string) {
			if i == 0 {
				m["concept_id"] = "t/c99"
			}
		}, "ok", 1, "not an offered concept"},
		{"bad verdict", func(i int, m map[string]string) {
			if i == 0 {
				m["verdict"] = "strong"
			}
		}, "ok", 1, `verdict "strong"`},
		{"two fabricated: 25% is still ok", func(i int, m map[string]string) {
			if i < 2 {
				m["section_quote"] = "made up"
			}
		}, "ok", 2, "is not in the chapter"},
		{"three fabricated: over 25% is malformed", func(i int, m map[string]string) {
			if i < 3 {
				m["section_quote"] = "made up"
			}
		}, "malformed", 3, "is not in the chapter"},
	}
	for _, c := range cases {
		o, out, _, dropped := checkJudgement(it, answer(all(c.edit)...))
		if o != c.outcome || dropped != c.dropped || len(out.Dropped) == 0 || !strings.Contains(strings.Join(out.Dropped, "|"), c.reason) {
			t.Errorf("%s: %s, dropped %d (%v)", c.name, o, dropped, out.Dropped)
		}
		if _, kept := out.Verdicts["t/c1"]; kept && c.dropped > 0 && c.name != "concept not offered" {
			t.Errorf("%s: the failing item was kept", c.name)
		}
	}
	// A missing concept counts; answered twice counts once and the first stands.
	ms := all(func(int, map[string]string) {})
	if o, _, _, d := checkJudgement(it, answer(ms[1:]...)); o != "ok" || d != 1 {
		t.Errorf("one concept missing: %s %d", o, d)
	}
	if o, out, _, d := checkJudgement(it, answer(append(ms, ms[0])...)); o != "ok" || d != 0 || !strings.Contains(strings.Join(out.Dropped, "|"), "answered twice") {
		t.Errorf("answered twice: %s %d %v", o, d, out.Dropped)
	}
	for _, bad := range []string{"", "not json", `{"matches": []} trailing`, `{"matches": [], "extra": 1}`} {
		if o, _, _, d := checkJudgement(it, bad); o != "malformed" || d != 8 {
			t.Errorf("%q: %s %d", bad, o, d)
		}
	}
}

// The request: the judge sees only the offered concepts of one chapter, strict structured output, no
// plugins; the hash changes with anything that changes the question.
func TestJudgeRequestAndHash(t *testing.T) {
	it := judgeItem{SectionTitle: "Chapter", Offers: []judgeOffer{{ID: "a/x", Title: "X", Text: "a X text"}}}
	body := judgeRequest("m/1", it)
	rf, _ := json.Marshal(body["response_format"])
	if !strings.Contains(string(rf), `"enum":["a/x"]`) || !strings.Contains(string(rf), `"strict":true`) || body["plugins"] != nil || body["max_tokens"] != judgeMaxTokens {
		t.Fatalf("request %s", rf)
	}
	h := judgeHash("m/1", it)
	for name, other := range map[string]string{
		"model":   judgeHash("m/2", it),
		"chapter": judgeHash("m/1", judgeItem{SectionTitle: "Chapter 2", Offers: it.Offers}),
		"concept": judgeHash("m/1", judgeItem{SectionTitle: "Chapter", Offers: []judgeOffer{{ID: "a/x", Title: "X", Text: "a X text, edited"}}}),
	} {
		if other == h {
			t.Errorf("changing the %s does not change the hash", name)
		}
	}
	if judgeHash("m/1", it) != h {
		t.Error("the hash is not deterministic")
	}
}
