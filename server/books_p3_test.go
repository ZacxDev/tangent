package main

// Books P3 (claudedocs/book-mapping-design.md §7 P3) against a real Postgres, the recorded catalogue
// responses (testdata/books) and a STUBBED embeddings upstream (no real call is ever made): book jobs
// pay for embeddings and module builds never do; the job cap holds; mapping twice is byte-identical;
// a deleted module's links turn topic_gone and its chapters come back as candidates; a reused slug is
// never read as the old module; and TOC-only evidence is worded "not visible in the table of contents".

import (
	"context"
	"crypto/sha256"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"regexp"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/modelcontextprotocol/go-sdk/mcp"
)

const (
	p3EmbedModel = "test/embed"
	axelrodAdd   = `{"isbn":"9780465005642"}`
	trenchSlug   = "trench-truces"
	trenchChap   = "The Live-and-Let-Live System in Trench Warfare in World War I"
	tftChap      = "The Success of TIT FOR TAT in Computer Tournaments"
	bioChap      = "The Evolution of Cooperation in Biological Systems (with William D. Hamilton)"
)

// fakeEmbedUpstream: GET /models (build prices), GET /embeddings/models (embedding prices: $1 per M
// input tokens, so a few KB of text is a few tenths of a cent) and POST /embeddings (a deterministic
// 16-dimensional vector per text, and usage.cost at that price).
type fakeEmbedUpstream struct {
	srv      *httptest.Server
	posts    atomic.Int64
	texts    atomic.Int64
	mu       sync.Mutex
	noCost   bool
	failNext bool
}

// fakeVec: a deterministic stand-in for an embedding: hashed word counts (64 dimensions), so texts that
// share words point the same way, as a real embedding of related texts would. Not a real model.
func fakeVec(s string) []float64 {
	v := make([]float64, 64)
	v[0] = 0.05
	for _, w := range words(s) {
		sum := sha256.Sum256([]byte(linkStem(w)))
		v[1+int(sum[0])%63] += 1
	}
	return v
}

func newFakeEmbedUpstream(t *testing.T) *fakeEmbedUpstream {
	f := &fakeEmbedUpstream{}
	f.srv = httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		switch {
		case r.Method == http.MethodGet && r.URL.Path == "/models":
			io.WriteString(w, tbModelsJSON)
		case r.Method == http.MethodGet && r.URL.Path == "/embeddings/models":
			io.WriteString(w, `{"data":[{"id":"test/embed","context_length":8194,"pricing":{"prompt":"0.000001","completion":"0"}}]}`)
		case r.Method == http.MethodPost && r.URL.Path == "/embeddings":
			f.posts.Add(1)
			var body struct {
				Model string   `json:"model"`
				Input []string `json:"input"`
			}
			if err := json.NewDecoder(r.Body).Decode(&body); err != nil || body.Model != p3EmbedModel || r.Header.Get("Authorization") != "Bearer test-key" {
				http.Error(w, `{"error":"bad request"}`, http.StatusBadRequest)
				return
			}
			f.mu.Lock()
			fail, noCost := f.failNext, f.noCost
			f.failNext = false
			f.mu.Unlock()
			if fail {
				http.Error(w, `{"error":"boom"}`, http.StatusBadGateway)
				return
			}
			f.texts.Add(int64(len(body.Input)))
			type item struct {
				Index     int       `json:"index"`
				Embedding []float64 `json:"embedding"`
			}
			var data []item
			tokens := 0
			for i, s := range body.Input {
				data = append(data, item{i, fakeVec(s)})
				tokens += len(s)/4 + 1
			}
			usage := map[string]any{"prompt_tokens": tokens}
			if !noCost {
				usage["cost"] = float64(tokens) * 1e-6
			}
			_ = json.NewEncoder(w).Encode(map[string]any{"object": "list", "data": data, "usage": usage})
		default:
			http.Error(w, "no", http.StatusNotFound)
		}
	}))
	t.Cleanup(f.srv.Close)
	return f
}

// newBookRigP3: the P2 rig plus an embedder billed to book jobs (capUSD) against the stubbed upstream.
func newBookRigP3(t *testing.T, capUSD float64) (*bookRig, *fakeEmbedUpstream) {
	t.Helper()
	rg := newBookRigP2(t)
	f := newFakeEmbedUpstream(t)
	prices := newEmbedPriceBook(f.srv.URL, "test-key", p3EmbedModel)
	if err := prices.refresh(context.Background()); err != nil {
		t.Fatal(err)
	}
	rg.svc.embed = newEmbedder(rg.svc.pool, f.srv.URL, "test-key", p3EmbedModel, "", capUSD, prices)
	return rg, f
}

func p3Lesson(title string, concepts ...[3]string) json.RawMessage {
	type c struct {
		ID       string   `json:"id"`
		Title    string   `json:"title"`
		Takeaway string   `json:"takeaway"`
		Explain  []string `json:"explain"`
	}
	l := struct {
		Title    string `json:"title"`
		Recap    string `json:"recap"`
		Concepts []c    `json:"concepts"`
	}{Title: title, Recap: title + "."}
	for _, x := range concepts {
		l.Concepts = append(l.Concepts, c{ID: x[0], Title: x[1], Takeaway: x[2], Explain: []string{x[2]}})
	}
	raw, _ := json.Marshal(l)
	return raw
}

// trenchModuleA: a module about the trench truces and the tournaments; trenchModuleB takes the SAME
// slug later with different concepts (biology).
func trenchModuleA() Module {
	return Module{Slug: trenchSlug, Title: "Trench truces (A)", Status: "published", Lesson: p3Lesson("Trench truces",
		[3]string{"tt-live", "Live and let live in trench warfare", "In World War I trench warfare, soldiers held fire: a live-and-let-live system."},
		[3]string{"tt-tournament", "TIT FOR TAT in computer tournaments", "TIT FOR TAT won both computer tournaments."})}
}

func trenchModuleB() Module {
	return Module{Slug: trenchSlug, Title: "Cooperation in biology (B)", Status: "published", Lesson: p3Lesson("Cooperation in biology",
		[3]string{"tb-bio", "Cooperation in biological systems", "The evolution of cooperation in biological systems, from bacteria to birds."})}
}

type linkRow struct {
	kind, slug, stamp, state, band string
	cells                          int
}

func linkRows(t *testing.T, rg *bookRig, owner, record string) []linkRow {
	t.Helper()
	rows, err := rg.svc.pool.Query(context.Background(), `SELECT l.topic_kind, l.topic_slug, l.topic_stamp, l.state, l.band,
		(SELECT count(*) FROM rh.book_gap_cells c WHERE (c.owner_id, c.record_id, c.topic_kind, c.topic_slug, c.topic_stamp) = (l.owner_id, l.record_id, l.topic_kind, l.topic_slug, l.topic_stamp))
		FROM rh.book_topic_links l WHERE l.owner_id = $1 AND l.record_id = $2 ORDER BY l.topic_kind, l.topic_slug, l.state`, owner, record)
	if err != nil {
		t.Fatal(err)
	}
	defer rows.Close()
	var out []linkRow
	for rows.Next() {
		var r linkRow
		if err := rows.Scan(&r.kind, &r.slug, &r.stamp, &r.state, &r.band, &r.cells); err != nil {
			t.Fatal(err)
		}
		out = append(out, r)
	}
	return out
}

func moduleLinks(rs []linkRow) []linkRow {
	var out []linkRow
	for _, r := range rs {
		if r.kind == "module" {
			out = append(out, r)
		}
	}
	return out
}

// cellsDump: every stored cell of a book, as text, in a fixed order (the byte-identical check).
func cellsDump(t *testing.T, rg *bookRig, owner, record, where string) string {
	t.Helper()
	var s string
	if err := rg.svc.pool.QueryRow(context.Background(), `SELECT COALESCE(string_agg(format('%s|%s|%s|%s|%s|%s|%s|%s', c.topic_kind, c.topic_slug, c.topic_stamp,
			sec.ord, c.concept_id, c.verdict, c.score, c.evidence::text), E'\n' ORDER BY c.topic_kind, c.topic_slug, c.topic_stamp, sec.ord, c.concept_id), '')
		FROM rh.book_gap_cells c JOIN rh.book_sections sec ON sec.id = c.section_id
		WHERE c.owner_id = $1 AND c.record_id = $2 `+where, owner, record).Scan(&s); err != nil {
		t.Fatal(err)
	}
	return s
}

func (rg *bookRig) gapsOf(t *testing.T, user, id, query string) (int, BookGaps, string) {
	t.Helper()
	code, raw := rg.req(t, http.MethodGet, user, "/api/books/"+id+"/gaps"+query, "")
	var g BookGaps
	if code == 200 {
		if err := json.Unmarshal([]byte(raw), &g); err != nil {
			t.Fatal(err)
		}
	}
	return code, g, raw
}

// bookMCP: the operator MCP's book tools, bound to testUser, over rg's service.
func bookMCP(t *testing.T, rg *bookRig) *mcp.ClientSession {
	t.Helper()
	idx := realStudyIndex(t)
	mods := &ownerModules{store: rg.svc.mods, owner: testUser}
	srv := newMCPServer(idx, mods, nil, nil, nil)
	registerBookTools(srv, library{idx: idx, mods: mods}, rg.svc, testUser)
	hs := httptest.NewServer(mcpHandler(mcpTestToken, srv))
	t.Cleanup(hs.Close)
	return mcpClient(t, hs.URL)
}

func candidateTitles(v BookView) []string {
	var out []string
	for _, c := range v.Candidates {
		out = append(out, c.Title)
	}
	return out
}

// ---------------------------------------------------------------- money

// 🔴 Embedding spend goes to a BOOK JOB, never to a module build: with a module build running (the
// instance's one running rh.module_builds row, which ActiveBuild bills all agent traffic to), adding a
// book embeds (the stub is called) and the build's row is untouched: no reservation, no spend, no
// call. The job is 'done' with the calls and a spend > 0, and the build still runs (no errBuildLock
// change, no over_budget).
func TestBookEmbeddingSpendGoesToABookJobNeverAModuleBuild(t *testing.T) {
	rg, f := newBookRigP3(t, defaultBookJobCap)
	ctx := context.Background()
	bprices := newPriceBook(f.srv.URL, "test-key", tbModel)
	if err := bprices.refresh(ctx); err != nil {
		t.Fatal(err)
	}
	ledger := newBuildLedger(rg.svc.pool, bprices)
	buildID, err := ledger.StartBuild(ctx, tbOwner, "", 5)
	if err != nil {
		t.Fatal(err)
	}
	v := rg.add(t, testUser, axelrodAdd)
	if f.posts.Load() == 0 {
		t.Fatal("no embedding call was made: the test would prove nothing")
	}
	b, err := ledger.Build(ctx, buildID)
	if err != nil {
		t.Fatal(err)
	}
	if b.Status != "running" || b.SpentUnits != 0 || b.ReservedUnits != 0 || b.Calls != 0 {
		t.Fatalf("the module build was billed for a book's embeddings: %+v", b)
	}
	if active, _ := ledger.ActiveBuild(ctx); active == nil || active.ID != buildID {
		t.Fatalf("the running build is no longer the active one: %+v", active)
	}
	if len(v.Jobs) != 1 {
		t.Fatalf("jobs %+v, want one", v.Jobs)
	}
	j := v.Jobs[0]
	if j.Kind != "embed" || j.Status != "done" || j.Model != p3EmbedModel || j.CapUSD != defaultBookJobCap || j.SpentUSD <= 0 || int64(j.Calls) != f.posts.Load() {
		t.Fatalf("book job %+v (upstream posts %d)", j, f.posts.Load())
	}
	var reserved float64
	_ = rg.svc.pool.QueryRow(ctx, `SELECT reserved_usd::float8 FROM rh.book_jobs WHERE id = $1`, j.ID).Scan(&reserved)
	if reserved != 0 {
		t.Fatalf("job ended with $%v still reserved", reserved)
	}
	t.Logf("book job: %d call(s), %d text(s), $%.4f recorded (ledger units are $0.0001 per call, rounded up); module build: %+v", j.Calls, f.texts.Load(), j.SpentUSD, *b)
}

// 🔴 The cap holds: a job whose next call's worst case does not fit ends over_budget and sends nothing
// more; spent + reserved never passes the cap; the book is still added and mapped (lexically where a
// vector is missing); a module build running meanwhile is untouched.
func TestBookJobCapHolds(t *testing.T) {
	// $1 per M input tokens, a token per byte reserved, 4 texts per call: the first call (concept texts)
	// reserves about $0.0029 and settles at about a quarter of that (the reported tokens), so a $0.0035
	// cap admits it and refuses the next (measured: $0.0028 admits none, $0.004 all five the book needs).
	const capUSD = 0.0035
	rg, f := newBookRigP3(t, capUSD)
	rg.svc.embed.batch = 4
	ctx := context.Background()
	bprices := newPriceBook(f.srv.URL, "test-key", tbModel)
	if err := bprices.refresh(ctx); err != nil {
		t.Fatal(err)
	}
	ledger := newBuildLedger(rg.svc.pool, bprices)
	buildID, err := ledger.StartBuild(ctx, tbOwner, "", 5)
	if err != nil {
		t.Fatal(err)
	}
	rg.svc.embed.client.Timeout = 10 * time.Second
	f.mu.Lock()
	f.noCost = true // settle at the reported tokens; still under the reservation
	f.mu.Unlock()
	v := rg.add(t, testUser, axelrodAdd)
	var status string
	var capU, spentU, reservedU, calls int64
	if err := rg.svc.pool.QueryRow(ctx, `SELECT status, (cap_usd*10000)::bigint, (spent_usd*10000)::bigint, (reserved_usd*10000)::bigint, calls FROM rh.book_jobs`).
		Scan(&status, &capU, &spentU, &reservedU, &calls); err != nil {
		t.Fatal(err)
	}
	if status != "over_budget" || calls == 0 || calls >= 5 || spentU+reservedU > capU || reservedU != 0 {
		t.Fatalf("job %s: spent %d + reserved %d units of a %d cap", status, spentU, reservedU, capU)
	}
	if calls != f.posts.Load() {
		t.Fatalf("%d reservations but %d upstream calls: a call went out unreserved (or a reservation was not sent)", calls, f.posts.Load())
	}
	if b, _ := ledger.Build(ctx, buildID); b.Status != "running" || b.SpentUnits != 0 || b.Calls != 0 {
		t.Fatalf("an over-budget book job touched the module build: %+v", b)
	}
	if len(v.Gaps) == 0 {
		t.Fatalf("the book was not mapped after its job ran out: %+v", v.Links)
	}
	var m struct {
		Embed *linkEmbed `json:"embed"`
	}
	l, _ := linkFor(v, "evolution-of-cooperation")
	_ = json.Unmarshal(l.Method, &m)
	if m.Embed == nil || m.Embed.Job != "over_budget" {
		t.Fatalf("the link does not say its job ran out: %s", l.Method)
	}
	t.Logf("cap $%.4f: %d call(s) sent, spent %d units, job %s", capUSD, calls, spentU, status)
}

// The embedding price comes from /embeddings/models (where OpenRouter lists embedding models), not
// /models; a model listed in neither has no price and no job can start (no unpriced spend).
func TestEmbedPriceBookAndNoPriceNoJob(t *testing.T) {
	f := newFakeEmbedUpstream(t)
	pb := newEmbedPriceBook(f.srv.URL, "k", p3EmbedModel)
	if err := pb.refresh(context.Background()); err != nil {
		t.Fatal(err)
	}
	if mp, err := pb.priceFor(p3EmbedModel); err != nil || mp.Prompt != 0.000001 {
		t.Fatalf("price %+v %v", mp, err)
	}
	chat := newPriceBook(f.srv.URL, "k", p3EmbedModel)
	if err := chat.refresh(context.Background()); err == nil {
		t.Fatal("the chat price list priced an embedding model")
	}
	e := &embedder{model: "not/listed", prices: pb, capUSD: 0.25}
	if _, err := e.startJob(context.Background(), testUser, "00000000-0000-4000-8000-000000000000"); err == nil || !strings.Contains(err.Error(), "embeddings unavailable") {
		t.Fatalf("an unpriced model started a job: %v", err)
	}
}

// ---------------------------------------------------------------- determinism and reads

// 🔴 P3 closing check: mapping the same book twice gives byte-identical cells (the cache works): the
// second add sends NO embedding call, and a read that re-maps (forced stale) gives the same cells too.
func TestBookMappingTwiceIsByteIdentical(t *testing.T) {
	rg, f := newBookRigP3(t, defaultBookJobCap)
	v := rg.add(t, testUser, axelrodAdd)
	first := cellsDump(t, rg, testUser, v.ID, "")
	posts := f.posts.Load()
	if first == "" || posts == 0 {
		t.Fatalf("no cells (%d bytes) or no embedding call (%d)", len(first), posts)
	}
	if !strings.Contains(first, `"cosine": `) || strings.Contains(first, `"cosine": null`) {
		t.Fatal("the cells were not scored with vectors for every chapter and concept")
	}
	// A book job is not a module build: with none running before, none runs after, so ActiveBuild
	// finds nothing and no chat turn can be refused with errBuildLock because of a book.
	var builds int
	if err := rg.svc.pool.QueryRow(context.Background(), `SELECT count(*) FROM rh.module_builds`).Scan(&builds); err != nil || builds != 0 {
		t.Fatalf("adding a book made %d module build row(s) (%v)", builds, err)
	}
	if b, err := newBuildLedger(rg.svc.pool, nil).ActiveBuild(context.Background()); err != nil || b != nil {
		t.Fatalf("a book job reads as the active build: %+v %v", b, err)
	}
	rg.add(t, testUser, axelrodAdd)
	if f.posts.Load() != posts {
		t.Fatalf("mapping again sent %d more embedding call(s): the cache did not hold", f.posts.Load()-posts)
	}
	if second := cellsDump(t, rg, testUser, v.ID, ""); second != first {
		t.Fatalf("mapping twice changed the cells:\n%s\n---\n%s", first, second)
	}
	if _, err := rg.svc.pool.Exec(context.Background(), `UPDATE rh.user_books SET modules_stamp = NULL WHERE owner_id = $1`, testUser); err != nil {
		t.Fatal(err)
	}
	if code, _ := rg.req(t, http.MethodGet, testUser, "/api/books/"+v.ID, ""); code != 200 {
		t.Fatal(code)
	}
	if third := cellsDump(t, rg, testUser, v.ID, ""); third != first {
		t.Fatal("a read's re-map changed the cells")
	}
}

// A read never spends: re-mapping on GET (a stale book, a new module) uses cached vectors only. A
// module published after the book was added is linked on the next read, lexically (its concepts have
// no cached vector) and with no job.
func TestBookReadNeverSpends(t *testing.T) {
	rg, f := newBookRigP3(t, defaultBookJobCap)
	v := rg.add(t, testUser, axelrodAdd)
	posts := f.posts.Load()
	if err := rg.svc.mods.Put(context.Background(), testUser, trenchModuleA()); err != nil {
		t.Fatal(err)
	}
	code, raw := rg.req(t, http.MethodGet, testUser, "/api/books/"+v.ID, "")
	if code != 200 {
		t.Fatal(code, raw)
	}
	var got BookView
	_ = json.Unmarshal([]byte(raw), &got)
	if f.posts.Load() != posts || len(got.Jobs) != 1 {
		t.Fatalf("a read spent: %d new call(s), %d job(s)", f.posts.Load()-posts, len(got.Jobs))
	}
	l, i := linkFor(got, trenchSlug)
	if i < 0 || l.Kind != "module" || l.State != "live" || l.Title != "Trench truces (A)" {
		t.Fatalf("the new module was not linked on read: %+v", got.Links)
	}
	var m struct {
		Embed *linkEmbed `json:"embed"`
	}
	_ = json.Unmarshal(l.Method, &m)
	if m.Embed == nil || m.Embed.Job != "cache" || m.Embed.Vectors != "some" {
		t.Fatalf("module link embed %+v, want a cache-only read with the module's concepts unembedded", m.Embed)
	}
}

// ---------------------------------------------------------------- modules: gone and reused

// 🔴 P3 closing check: deleting a module turns its links topic_gone IN THE DELETE ITSELF (before any
// book is read), keeps the link and its cells, and the chapters it covered come back as candidates.
func TestBookModuleDeleteGoneAndCandidatesReappear(t *testing.T) {
	rg, _ := newBookRigP3(t, defaultBookJobCap)
	ctx := context.Background()
	if err := rg.svc.mods.Put(ctx, testUser, trenchModuleA()); err != nil {
		t.Fatal(err)
	}
	v := rg.add(t, testUser, axelrodAdd)
	ml := moduleLinks(linkRows(t, rg, testUser, v.ID))
	if len(ml) != 1 || ml[0].state != "live" || ml[0].band == "weak" || ml[0].cells == 0 {
		t.Fatalf("module link %+v, want one live, matched link with cells", ml)
	}
	cands := candidateTitles(v)
	if containsStr(cands, trenchChap) || containsStr(cands, tftChap) {
		t.Fatalf("chapters the module covers are candidates: %q", cands)
	}
	cellsBefore := cellsDump(t, rg, testUser, v.ID, "AND c.topic_kind = 'module'")

	if code, raw := rg.req(t, http.MethodDelete, testUser, "/api/modules/"+trenchSlug, ""); code != 204 {
		t.Fatalf("DELETE: %d %s", code, raw)
	}
	// Straight after the delete, before any read re-maps anything:
	after := moduleLinks(linkRows(t, rg, testUser, v.ID))
	if len(after) != 1 || after[0].state != "topic_gone" || after[0].stamp != ml[0].stamp || after[0].cells != ml[0].cells {
		t.Fatalf("after the delete: %+v, want the same link and cells, topic_gone", after)
	}
	code, raw := rg.req(t, http.MethodGet, testUser, "/api/books/"+v.ID, "")
	if code != 200 {
		t.Fatal(code, raw)
	}
	var got BookView
	_ = json.Unmarshal([]byte(raw), &got)
	l, i := linkFor(got, trenchSlug)
	if i < 0 || l.State != "topic_gone" || l.Title != "Trench truces (A)" {
		t.Fatalf("the gone link reads %+v", l)
	}
	cands = candidateTitles(got)
	if !containsStr(cands, trenchChap) || !containsStr(cands, tftChap) {
		t.Fatalf("the deleted module's chapters did not come back as candidates: %q", cands)
	}
	if cellsDump(t, rg, testUser, v.ID, "AND c.topic_kind = 'module'") != cellsBefore {
		t.Fatal("the gone link's cells changed")
	}
	code, g, graw := rg.gapsOf(t, testUser, v.ID, "?kind=module&topic="+trenchSlug)
	if code != 200 || len(g.Gaps) != 1 || g.Gaps[0].State != "topic_gone" || g.Gaps[0].Note != moduleGoneWording || len(g.Gaps[0].Cells) != ml[0].cells {
		t.Fatalf("gaps of the gone module: %d %s", code, graw)
	}
}

// 🔴 A slug reused by a NEW module is never read as the old one: the old link stays topic_gone under
// its own stamp, with its own cells and title; the new module gets a separate live link scored on its
// own concepts. Covers both orders: re-created before any read, and read in between.
func TestBookReusedModuleSlugIsNotRemapped(t *testing.T) {
	for _, readBetween := range []bool{false, true} {
		t.Run(fmt.Sprintf("read between=%v", readBetween), func(t *testing.T) {
			rg, _ := newBookRigP3(t, defaultBookJobCap)
			ctx := context.Background()
			if err := rg.svc.mods.Put(ctx, testUser, trenchModuleA()); err != nil {
				t.Fatal(err)
			}
			v := rg.add(t, testUser, axelrodAdd)
			old := moduleLinks(linkRows(t, rg, testUser, v.ID))
			oldCells := cellsDump(t, rg, testUser, v.ID, "AND c.topic_kind = 'module'")
			if err := rg.svc.mods.Delete(ctx, testUser, trenchSlug); err != nil {
				t.Fatal(err)
			}
			if readBetween {
				rg.req(t, http.MethodGet, testUser, "/api/books/"+v.ID, "")
			}
			time.Sleep(5 * time.Millisecond) // created_at is the transaction's now(): a later module, a later stamp
			if err := rg.svc.mods.Put(ctx, testUser, trenchModuleB()); err != nil {
				t.Fatal(err)
			}
			code, raw := rg.req(t, http.MethodGet, testUser, "/api/books/"+v.ID, "")
			if code != 200 {
				t.Fatal(code, raw)
			}
			now := moduleLinks(linkRows(t, rg, testUser, v.ID))
			var gone, live []linkRow
			for _, r := range now {
				if r.state == "live" {
					live = append(live, r)
				} else {
					gone = append(gone, r)
				}
			}
			if len(gone) != 1 || gone[0].stamp != old[0].stamp || gone[0].state != "topic_gone" {
				t.Fatalf("old link %+v, want it gone under its own stamp (%s)", gone, old[0].stamp)
			}
			if len(live) != 1 || live[0].stamp == old[0].stamp {
				t.Fatalf("new link %+v: want one live link under a NEW stamp", live)
			}
			if c := cellsDump(t, rg, testUser, v.ID, "AND c.topic_kind = 'module' AND c.topic_stamp = '"+old[0].stamp+"'"); c != oldCells {
				t.Fatal("the old module's cells were rewritten")
			}
			code, g, graw := rg.gapsOf(t, testUser, v.ID, "?kind=module&topic="+trenchSlug)
			if code != 200 || len(g.Gaps) != 2 || g.Gaps[0].State != "live" || g.Gaps[1].State != "topic_gone" {
				t.Fatalf("gaps: %d %s", code, graw)
			}
			if g.Gaps[0].Title != "Cooperation in biology (B)" || g.Gaps[1].Title != "Trench truces (A)" {
				t.Fatalf("titles %q / %q", g.Gaps[0].Title, g.Gaps[1].Title)
			}
			for _, c := range g.Gaps[0].Cells {
				if c.ConceptID != "tb-bio" {
					t.Fatalf("the new module's matrix has the old module's concept %s", c.ConceptID)
				}
			}
			for _, c := range g.Gaps[1].Cells {
				if c.ConceptID == "tb-bio" {
					t.Fatal("the old module's matrix has the new module's concept")
				}
			}
			var view BookView
			_ = json.Unmarshal([]byte(raw), &view)
			l, _ := linkFor(view, trenchSlug)
			if l.State != "live" || l.Title != "Cooperation in biology (B)" {
				t.Fatalf("the first link for the slug is %+v, want the new live one", l)
			}
		})
	}
}

// A module that stops being published WITHOUT a delete (put back to draft) is gone too, found by the
// read path (its live link names a module that is no longer in the published set).
func TestBookModuleUnpublishedReadsGone(t *testing.T) {
	rg, _ := newBookRigP3(t, defaultBookJobCap)
	ctx := context.Background()
	if err := rg.svc.mods.Put(ctx, testUser, trenchModuleA()); err != nil {
		t.Fatal(err)
	}
	v := rg.add(t, testUser, axelrodAdd)
	draft := trenchModuleA()
	draft.Status = "draft"
	if err := rg.svc.mods.Put(ctx, testUser, draft); err != nil {
		t.Fatal(err)
	}
	if code, raw := rg.req(t, http.MethodGet, testUser, "/api/books/"+v.ID, ""); code != 200 {
		t.Fatal(code, raw)
	}
	ml := moduleLinks(linkRows(t, rg, testUser, v.ID))
	if len(ml) != 1 || ml[0].state != "topic_gone" || ml[0].cells == 0 {
		t.Fatalf("after unpublishing: %+v, want the link kept, topic_gone, with its cells", ml)
	}
}

// moduleStamp is the module's identity: the same row gives the same stamp, and a later row with the
// same slug (and no build id) does not.
func TestModuleStampIsIdentity(t *testing.T) {
	t0 := time.Date(2026, 12, 26, 10, 0, 0, 0, time.UTC)
	t1 := t0.Add(time.Millisecond)
	b := "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"
	a := moduleStamp("x", t0, &t0, &b)
	if a != moduleStamp("x", t0, &t0, &b) || a == moduleStamp("x", t1, &t1, &b) || a == moduleStamp("x", t0, &t1, &b) ||
		moduleStamp("x", t0, &t0, nil) == moduleStamp("x", t1, &t1, nil) || a == moduleStamp("y", t0, &t0, &b) || !regexp.MustCompile(`^[0-9a-f]{64}$`).MatchString(a) {
		t.Fatal("moduleStamp does not track the module's identity")
	}
}

// ---------------------------------------------------------------- wording

var forbiddenAbsence = regexp.MustCompile(`(?i)not covered|does not cover|doesn't cover|lacks|is missing`)

// 🔴 TOC-only evidence: a concept no chapter covers is "not visible in the table of contents", in the
// API, the book's summary and the MCP tool. Never "not covered" or "the book does not cover".
func TestBookGapsTOCWording(t *testing.T) {
	rg, _ := newBookRigP3(t, defaultBookJobCap)
	v := rg.add(t, testUser, axelrodAdd)
	code, g, raw := rg.gapsOf(t, testUser, v.ID, "?topic=game-theory")
	if code != 200 || len(g.Gaps) != 1 {
		t.Fatalf("%d %s", code, raw)
	}
	gt := g.Gaps[0]
	if gt.Evidence != "table of contents" || gt.AbsentWording != tocAbsentWording || len(gt.ConceptsUnvisited) == 0 {
		t.Fatalf("game-theory matrix %+v", gt)
	}
	for _, c := range gt.ConceptsUnvisited {
		if c.Status != "not visible in the table of contents" && c.Status != "unclear from the table of contents" {
			t.Errorf("concept %s status %q", c.ID, c.Status)
		}
	}
	if len(gt.Sections) != 9 || len(gt.Concepts) != 4 || len(gt.Cells) != 36 {
		t.Fatalf("matrix %d x %d (%d cells), want Axelrod's 9 chapters x game-theory's 4 concepts", len(gt.Sections), len(gt.Concepts), len(gt.Cells))
	}
	if !strings.Contains(raw, `"not visible in the table of contents"`) || forbiddenAbsence.MatchString(raw) {
		t.Fatalf("gaps wording: %s", raw)
	}
	_, braw := rg.req(t, http.MethodGet, testUser, "/api/books/"+v.ID, "")
	if !strings.Contains(braw, "not visible in the table of contents") || forbiddenAbsence.MatchString(braw) {
		t.Fatalf("book view wording: %s", braw)
	}
	// The MCP tool says the same.
	cs := bookMCP(t, rg)
	text, isErr := call(t, cs, "book_gaps", map[string]any{"book_id": v.ID, "topic": "game-theory"})
	if isErr || !strings.Contains(text, "not visible in the table of contents") || forbiddenAbsence.MatchString(text) {
		t.Fatalf("book_gaps: %v %s", isErr, text)
	}
	if text, isErr := call(t, cs, "book_gaps", map[string]any{"book_id": v.ID, "topic": "<b>"}); !isErr {
		t.Fatalf("a bad topic was accepted: %s", text)
	}
}

// A book with no chapter list has no matrix and says why, in TOC terms; another owner's book is a 404.
func TestBookGapsNoTOCAndOwnerIsolation(t *testing.T) {
	rg, _ := newBookRigP3(t, defaultBookJobCap)
	rg.svc.client.plainSRU = true
	g := loadGold(t)
	var cialdini goldBook
	for _, b := range g.Books {
		if b.ID == "cialdini-1993" {
			cialdini = b
		}
	}
	v := rg.add(t, testUser, string(cialdini.Add))
	if v.TOC == "ok" {
		t.Fatalf("Cialdini has a TOC now (%s): pick another no-TOC book", v.TOC)
	}
	code, gg, raw := rg.gapsOf(t, testUser, v.ID, "")
	if code != 200 || len(gg.Gaps) != 0 || gg.Note != noTOCWording || forbiddenAbsence.MatchString(raw) {
		t.Fatalf("no-TOC gaps: %d %s", code, raw)
	}
	if len(v.Candidates) != 0 {
		t.Fatalf("a book without chapters has candidates: %+v", v.Candidates)
	}
	if code, _, _ := rg.gapsOf(t, testUserB, v.ID, ""); code != 404 {
		t.Fatalf("another owner's book: %d, want 404", code)
	}
	for _, q := range []string{"?kind=other", "?topic=" + "%3Cb%3E"} {
		if code, _, raw := rg.gapsOf(t, testUser, v.ID, q); code != 400 {
			t.Errorf("%s: %d %s, want 400", q, code, raw)
		}
	}
}

// ---------------------------------------------------------------- pure

func TestEmbedHelpers(t *testing.T) {
	long := strings.Repeat("é", maxEmbedTextBytes) // 2 bytes each: the cut must land on a rune boundary
	if c := embedText(long); len(c) > maxEmbedTextBytes || !strings.HasPrefix(long, c) || len(c)%2 != 0 {
		t.Fatalf("cut to %d bytes", len(c))
	}
	type d = struct {
		Index     int       `json:"index"`
		Embedding []float64 `json:"embedding"`
	}
	if _, err := vectorsOf(2, []d{{0, []float64{1}}}); err == nil {
		t.Fatal("one vector for two texts accepted")
	}
	if _, err := vectorsOf(2, []d{{0, []float64{1, 2}}, {0, []float64{1, 2}}}); err == nil {
		t.Fatal("a repeated index accepted")
	}
	if _, err := vectorsOf(2, []d{{0, []float64{1, 2}}, {1, []float64{1}}}); err == nil {
		t.Fatal("vectors of different lengths accepted")
	}
	v, err := vectorsOf(2, []d{{1, []float64{0, 1}}, {0, []float64{1, 0}}})
	if err != nil || v[0][0] != 1 || v[1][1] != 1 {
		t.Fatalf("by index: %v %v", v, err)
	}
	if c, ok := cosine([]float32{1, 0}, []float32{1, 0}); !ok || c != 1 {
		t.Fatal(c)
	}
	if _, ok := cosine([]float32{1}, []float32{1, 0}); ok {
		t.Fatal("cosine of different lengths")
	}
	// The verdict rule: only the core lexical score makes covers; a low cosine vetoes it; a high one
	// lifts none to ambiguous, never to covers.
	for _, c := range []struct {
		lex, core, cos float64
		has            bool
		want           string
	}{
		{0.9, 0.9, 0, false, "covers"},
		{0.9, 0.9, 0.2, true, "ambiguous"},
		{0.9, 0.9, 0.9, true, "covers"},
		{0.9, 0.0, 0.0, false, "ambiguous"},
		{0.0, 0.0, 0.99, true, "ambiguous"},
		{0.0, 0.0, 0.1, true, "none"},
		{0.1, 0.0, 0, false, "none"},
	} {
		if v, _ := cellVerdict(c.lex, c.core, c.cos, c.has); v != c.want {
			t.Errorf("cellVerdict(%v, %v, %v, %v) = %s, want %s", c.lex, c.core, c.cos, c.has, v, c.want)
		}
	}
}
