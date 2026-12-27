package main

// P6: 90-day refresh on view (bookrefresh.go; claudedocs/book-mapping-design.md §3, §7 P6, §17), on a
// real Postgres and the recorded catalogue responses (no network).

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"strings"
	"testing"
	"time"
)

const doidgeAdd = `{"isbn":"9780670038305"}`

// ageRecord makes a record and its public documents look fetched `days` days ago.
func ageRecord(t *testing.T, rg *bookRig, id string, days int) {
	t.Helper()
	ctx := context.Background()
	for _, q := range []string{
		`UPDATE rh.book_records SET refreshed_at = now() - make_interval(days => $2) WHERE id = $1`,
		`UPDATE rh.book_source_docs SET fetched_at = now() - make_interval(days => $2) WHERE record_id = $1 AND owner_id IS NULL`,
	} {
		if _, err := rg.svc.pool.Exec(ctx, q, id, days); err != nil {
			t.Fatal(err)
		}
	}
}

func refreshedAge(t *testing.T, rg *bookRig, id string) time.Duration {
	t.Helper()
	var secs float64
	if err := rg.svc.pool.QueryRow(context.Background(), `SELECT extract(epoch FROM now() - refreshed_at) FROM rh.book_records WHERE id = $1`, id).Scan(&secs); err != nil {
		t.Fatal(err)
	}
	return time.Duration(secs * float64(time.Second))
}

func netCalls(rg *bookRig) int {
	rg.net.mu.Lock()
	defer rg.net.mu.Unlock()
	return len(rg.net.calls)
}

func refreshesStarted(rg *bookRig) int {
	rg.svc.refresh.mu.Lock()
	defer rg.svc.refresh.mu.Unlock()
	return rg.svc.refresh.started
}

// hold makes the fake internet's answer for u wait until the returned func is called.
func hold(rg *bookRig, u string) (release func()) {
	gate := make(chan struct{})
	rg.net.mu.Lock()
	h := rg.net.handlers[u]
	rg.net.handlers[u] = func(r *http.Request) *http.Response { <-gate; return h(r) }
	rg.net.mu.Unlock()
	return func() { close(gate) }
}

// 🔴 A view of a record older than 90 days answers AT ONCE with what is stored, while the refetch runs
// in the background (its first catalogue answer is held: the view still returns); a second view while
// it runs starts nothing more. When it ends the record is stamped refreshed; the same documents came
// back, so the sections and the matrix are byte-identical and nothing was embedded (no spend). A
// fresh record's view refetches nothing.
func TestBookRefreshOnViewInTheBackground(t *testing.T) {
	rg, fe := newBookRigP3(t, defaultBookJobCap)
	rg.svc.refresh.now = rg.clock.Now
	v := rg.add(t, testUser, axelrodAdd)
	cells := cellsDump(t, rg, testUser, v.ID, "")
	posts := fe.posts.Load()
	if code, _ := rg.req(t, http.MethodGet, testUser, "/api/books/"+v.ID, ""); code != 200 || refreshesStarted(rg) != 0 {
		t.Fatalf("a fresh record: %d, %d refresh(es) started", code, refreshesStarted(rg))
	}
	ageRecord(t, rg, v.ID, 91)
	before := netCalls(rg)
	release := hold(rg, "https://openlibrary.org/books/OL7593051M.json")
	t0 := time.Now()
	code, raw := rg.req(t, http.MethodGet, testUser, "/api/books/"+v.ID, "")
	took := time.Since(t0)
	if code != 200 || !strings.Contains(raw, "The Robustness of Reciprocity") || took > 3*time.Second || refreshesStarted(rg) != 1 {
		t.Fatalf("the view of a stale record: %d after %v (it must not wait for the refetch), %d refresh(es) started (want 1)", code, took, refreshesStarted(rg))
	}
	if c, _ := rg.req(t, http.MethodGet, testUser, "/api/books?topic=game-theory", ""); c != 200 || refreshesStarted(rg) != 1 {
		t.Fatalf("a second view while the refresh runs: %d, %d refresh(es) started; want exactly 1", c, refreshesStarted(rg))
	}
	if age := refreshedAge(t, rg, v.ID); age < 90*24*time.Hour {
		t.Fatalf("the record was stamped refreshed before its refetch finished (age %v)", age)
	}
	release()
	rg.svc.refresh.wait()
	if age := refreshedAge(t, rg, v.ID); age > time.Minute {
		t.Fatalf("after the refresh the record is %v old", age)
	}
	// 6 calls, each source once more: the edition, its work, its author, Crossref, LoC MARC, the catdir page
	// (the add reached the edition through the ISBN redirect, so it counts 2 now).
	if n := netCalls(rg) - before; n != 6 || rg.net.count("https://openlibrary.org/books/OL7593051M.json") != 2 || rg.net.count("https://lccn.loc.gov/2008297795/marcxml") != 2 {
		t.Fatalf("the refresh made %d catalogue call(s) (edition %d, MARC %d): want the edition, LoC MARC and the rest again", n, rg.net.count("https://openlibrary.org/books/OL7593051M.json"), rg.net.count("https://lccn.loc.gov/2008297795/marcxml"))
	}
	if after := cellsDump(t, rg, testUser, v.ID, ""); after != cells || fe.posts.Load() != posts {
		t.Fatalf("an unchanged refresh changed the matrix (%v) or embedded (%d -> %d calls)", after != cells, posts, fe.posts.Load())
	}
	// Fresh again: a later view (past the spacing) starts nothing.
	rg.clock.Advance(2 * bookRefreshMinGap)
	n := netCalls(rg)
	rg.req(t, http.MethodGet, testUser, "/api/books/"+v.ID, "")
	if refreshesStarted(rg) != 1 || netCalls(rg) != n {
		t.Fatalf("a refreshed record was refetched again: %d refreshes, %d new calls", refreshesStarted(rg), netCalls(rg)-n)
	}
}

// 🔴 Rate limit: two stale books on one shelf view start ONE refresh; another view within
// bookRefreshMinGap starts none; past it, the other book is refreshed.
func TestBookRefreshIsRateLimited(t *testing.T) {
	rg := newBookRig(t)
	rg.svc.refresh.now = rg.clock.Now
	a := rg.add(t, testUser, axelrodAdd)
	d := rg.add(t, testUser, doidgeAdd)
	ageRecord(t, rg, a.ID, 100)
	ageRecord(t, rg, d.ID, 100)
	if code, _ := rg.req(t, http.MethodGet, testUser, "/api/books", ""); code != 200 {
		t.Fatalf("shelf %d", code)
	}
	rg.svc.refresh.wait()
	first := refreshesStarted(rg)
	fresh := 0
	for _, id := range []string{a.ID, d.ID} {
		if refreshedAge(t, rg, id) < time.Minute {
			fresh++
		}
	}
	if first != 1 || fresh != 1 {
		t.Fatalf("one shelf view of two stale books: %d refresh(es), %d record(s) refreshed; want 1 and 1", first, fresh)
	}
	rg.clock.Advance(bookRefreshMinGap / 2)
	rg.req(t, http.MethodGet, testUser, "/api/books", "")
	rg.svc.refresh.wait()
	if refreshesStarted(rg) != 1 {
		t.Fatalf("a view %v after the last start began another refresh (%d)", bookRefreshMinGap/2, refreshesStarted(rg))
	}
	rg.clock.Advance(bookRefreshMinGap)
	rg.req(t, http.MethodGet, testUser, "/api/books", "")
	rg.svc.refresh.wait()
	if refreshesStarted(rg) != 2 || refreshedAge(t, rg, a.ID) > time.Minute || refreshedAge(t, rg, d.ID) > time.Minute {
		t.Fatalf("past the spacing: %d refreshes; ages %v / %v", refreshesStarted(rg), refreshedAge(t, rg, a.ID), refreshedAge(t, rg, d.ID))
	}
}

// 🔴 The LoC breaker is respected: while it is open a stale view starts no refresh and makes no call.
// A refresh during which LoC fails (its MARC record answers 503: the breaker trips) KEEPS the stored
// chapter list and does not stamp the record refreshed; no further LoC call is made, and the next view
// (breaker open) starts nothing.
func TestBookRefreshRespectsTheLoCBreaker(t *testing.T) {
	rg := newBookRig(t)
	rg.svc.refresh.now = rg.clock.Now
	v := rg.add(t, testUser, axelrodAdd)
	ageRecord(t, rg, v.ID, 91)
	rg.svc.client.tripLoC("test: open")
	n := netCalls(rg)
	if code, _ := rg.req(t, http.MethodGet, testUser, "/api/books/"+v.ID, ""); code != 200 {
		t.Fatalf("view %d", code)
	}
	rg.svc.refresh.wait()
	if refreshesStarted(rg) != 0 || netCalls(rg) != n {
		t.Fatalf("breaker open: %d refresh(es), %d call(s)", refreshesStarted(rg), netCalls(rg)-n)
	}
	rg.clock.Advance(locBreakerCooldown + time.Minute) // the breaker closes
	marc := "https://lccn.loc.gov/2008297795/marcxml"
	rg.net.mu.Lock()
	rg.net.handlers[marc] = func(*http.Request) *http.Response { return fakeResp(503, "text/html", "busy") }
	rg.net.mu.Unlock()
	rg.req(t, http.MethodGet, testUser, "/api/books/"+v.ID, "")
	rg.svc.refresh.wait()
	var toc string
	var chapters int
	_ = rg.svc.pool.QueryRow(context.Background(), `SELECT r.toc, (SELECT count(*) FROM rh.book_sections s WHERE s.record_id = r.id AND s.kind = 'chapter') FROM rh.book_records r WHERE r.id = $1`, v.ID).Scan(&toc, &chapters)
	if refreshesStarted(rg) != 1 || toc != "ok" || chapters != 9 || refreshedAge(t, rg, v.ID) < 90*24*time.Hour {
		t.Fatalf("a refresh that lost LoC: %d refresh(es), toc %s, %d chapters, age %v; want the stored record kept and not stamped", refreshesStarted(rg), toc, chapters, refreshedAge(t, rg, v.ID))
	}
	if open, _, _ := rg.svc.client.LoCBreaker(); !open || rg.net.count(marc) != 2 || rg.net.count("https://catdir.loc.gov/") != 1 {
		t.Fatalf("breaker open %v; MARC calls %d (want 2: the add and the one failure), catdir %d (want 1: the add)", open, rg.net.count(marc), rg.net.count("https://catdir.loc.gov/"))
	}
	rg.clock.Advance(2 * bookRefreshMinGap)
	rg.req(t, http.MethodGet, testUser, "/api/books/"+v.ID, "")
	rg.svc.refresh.wait()
	if refreshesStarted(rg) != 1 {
		t.Fatalf("a refresh started while the breaker was open (%d)", refreshesStarted(rg))
	}
}

// A refresh whose sources CHANGED rebuilds the record and re-maps every owner who has it, for $0 (no
// embedding call), keeping their links.
func TestBookRefreshRebuildsAndRemapsWhenSourcesChange(t *testing.T) {
	rg, fe := newBookRigP3(t, defaultBookJobCap)
	rg.svc.refresh.now = rg.clock.Now
	v := rg.add(t, testUser, axelrodAdd)
	rg.add(t, testUserB, axelrodAdd)
	posts := fe.posts.Load()
	ageRecord(t, rg, v.ID, 91)
	// The work record changed upstream (a new subject): a different document, same chapter list.
	work := "https://openlibrary.org/works/OL2620286W.json"
	rg.net.mu.Lock()
	h := rg.net.handlers[work]
	rg.net.handlers[work] = func(r *http.Request) *http.Response {
		raw, _ := io.ReadAll(h(r).Body)
		var doc map[string]any
		if err := json.Unmarshal(raw, &doc); err != nil {
			t.Errorf("work fixture: %v", err)
		}
		subjects, _ := doc["subjects"].([]any)
		doc["subjects"] = append([]any{"Refreshed subject"}, subjects...)
		out, _ := json.Marshal(doc)
		return fakeResp(200, "application/json", string(out))
	}
	rg.net.mu.Unlock()
	rg.req(t, http.MethodGet, testUser, "/api/books/"+v.ID, "")
	rg.svc.refresh.wait()
	var hasNew bool
	_ = rg.svc.pool.QueryRow(context.Background(), `SELECT subjects::text LIKE '%Refreshed subject%' FROM rh.book_records WHERE id = $1`, v.ID).Scan(&hasNew)
	if !hasNew || refreshedAge(t, rg, v.ID) > time.Minute {
		t.Fatalf("the changed source was not stored (subject %v, age %v)", hasNew, refreshedAge(t, rg, v.ID))
	}
	for _, owner := range []string{testUser, testUserB} {
		var cells int
		_ = rg.svc.pool.QueryRow(context.Background(), `SELECT count(*) FROM rh.book_gap_cells c JOIN rh.book_topic_links l USING (owner_id, record_id, topic_kind, topic_slug, topic_stamp)
			WHERE c.owner_id = $1 AND c.record_id = $2 AND l.state = 'live'`, owner, v.ID).Scan(&cells)
		if cells == 0 {
			t.Fatalf("owner %s has no matrix after the rebuild (the sections were replaced; the re-map did not run)", owner)
		}
	}
	if fe.posts.Load() != posts {
		t.Fatalf("the refresh embedded (%d -> %d calls): a refresh never spends", posts, fe.posts.Load())
	}
}

// axelrodCrossrefTOC: Crossref answering with Axelrod's nine chapters (synthetic: the recorded answer
// is empty). Crossref comes first in the precedence, so the record's chapter list is Crossref's while
// its subject headings come from the LoC MARC record.
func axelrodCrossrefTOC(rg *bookRig) {
	chapters := []string{"The Problem of Cooperation", "The Success of TIT FOR TAT in Computer Tournaments", "The Chronology of Cooperation",
		"The Live-and-Let-Live System in Trench Warfare in World War I", "The Evolution of Cooperation in Biological Systems",
		"How to Choose Effectively", "How to Promote Cooperation", "The Social Structure of Cooperation", "The Robustness of Reciprocity"}
	var items []map[string]any
	for i, c := range chapters {
		items = append(items, map[string]any{"DOI": fmt.Sprintf("10.9999/eoc.%d", i+1), "type": "book-chapter", "title": []string{c},
			"page": fmt.Sprintf("%d-%d", 10+20*i, 29+20*i), "container-title": []string{"The Evolution of Cooperation"}})
	}
	body, _ := json.Marshal(map[string]any{"status": "ok", "message": map[string]any{"items": items}})
	rg.net.mu.Lock()
	rg.net.handlers[crossrefURL("9780465005642")] = func(*http.Request) *http.Response { return fakeResp(200, "application/json", string(body)) }
	rg.net.mu.Unlock()
}

type recordState struct{ docs, subjects, sections, cells string }

func readRecordState(t *testing.T, rg *bookRig, id string) recordState {
	t.Helper()
	var st recordState
	q := func(sql string, out *string) {
		if err := rg.svc.pool.QueryRow(context.Background(), sql, id).Scan(out); err != nil {
			t.Fatal(err)
		}
	}
	q(`SELECT COALESCE(string_agg(source || ':' || sha256 || ':' || id::text, ',' ORDER BY source, sha256), '') FROM rh.book_source_docs WHERE record_id = $1 AND owner_id IS NULL`, &st.docs)
	q(`SELECT subjects::text FROM rh.book_records WHERE id = $1`, &st.subjects)
	q(`SELECT COALESCE(string_agg(id::text || ':' || title, '|' ORDER BY ord), '') FROM rh.book_sections WHERE record_id = $1`, &st.sections)
	st.cells = cellsDump(t, rg, testUser, id, "")
	return st
}

// 🔴 A refresh during which ANY source fails keeps the stored record: here LoC's MARC record answers 503
// (the breaker trips) while Crossref still gives the chapter list, so the new fetch has a TOC but no
// LoC subject headings. Rebuilding from it would drop loc_marc (the LCSH behind the topic links),
// re-create the sections and cascade every owner's cells away, and stamp it for 90 days. Instead the
// documents, subjects, sections and cells are untouched and the record is NOT stamped (a later view
// retries).
func TestBookRefreshKeepsTheRecordWhenAnySourceFails(t *testing.T) {
	rg, _ := newBookRigP3(t, defaultBookJobCap)
	rg.svc.refresh.now = rg.clock.Now
	axelrodCrossrefTOC(rg)
	v := rg.add(t, testUser, axelrodAdd)
	before := readRecordState(t, rg, v.ID)
	if !strings.Contains(before.docs, "crossref:") || !strings.Contains(before.docs, "loc_marc:") || !strings.Contains(before.subjects, `"lcsh"`) || before.cells == "" {
		t.Fatalf("the stored record needs a Crossref TOC, loc_marc subjects and cells: %+v", before)
	}
	var src string
	_ = rg.svc.pool.QueryRow(context.Background(), `SELECT d.source FROM rh.book_sections s JOIN rh.book_source_docs d ON d.id = s.doc_id WHERE s.record_id = $1 LIMIT 1`, v.ID).Scan(&src)
	if src != "crossref" {
		t.Fatalf("sections come from %s, want crossref", src)
	}
	ageRecord(t, rg, v.ID, 91)
	marc := "https://lccn.loc.gov/2008297795/marcxml"
	rg.net.mu.Lock()
	rg.net.handlers[marc] = func(*http.Request) *http.Response { return fakeResp(503, "text/html", "busy") }
	rg.net.mu.Unlock()
	rg.req(t, http.MethodGet, testUser, "/api/books/"+v.ID, "")
	rg.svc.refresh.wait()
	if refreshesStarted(rg) != 1 || rg.net.count(marc) != 2 {
		t.Fatalf("%d refresh(es), %d MARC call(s): the refresh did not reach LoC", refreshesStarted(rg), rg.net.count(marc))
	}
	after := readRecordState(t, rg, v.ID)
	if after != before {
		t.Errorf("a refresh that lost LoC changed the record:\n docs     %v\n subjects %v\n sections %v\n cells    %v",
			after.docs != before.docs, after.subjects != before.subjects, after.sections != before.sections, after.cells != before.cells)
	}
	if age := refreshedAge(t, rg, v.ID); age < 90*24*time.Hour {
		t.Errorf("the record was stamped refreshed (age %v) although LoC failed: it would not be retried for 90 days", age)
	}
}

// 🔴 After a rebuild, one owner's re-map failing does not leave the OTHERS without a matrix (each is
// re-mapped on its own context, and the loop goes on); the failed owner's matrix heals on its next
// view: a live link with no cells is re-mapped by links().
func TestBookRefreshRemapFailureIsContainedAndHeals(t *testing.T) {
	rg, fe := newBookRigP3(t, defaultBookJobCap)
	rg.svc.refresh.now = rg.clock.Now
	v := rg.add(t, testUser, axelrodAdd)
	rg.add(t, testUserB, axelrodAdd)
	posts := fe.posts.Load()
	ageRecord(t, rg, v.ID, 91)
	work := "https://openlibrary.org/works/OL2620286W.json"
	rg.net.mu.Lock()
	h := rg.net.handlers[work]
	rg.net.handlers[work] = func(r *http.Request) *http.Response {
		raw, _ := io.ReadAll(h(r).Body)
		return fakeResp(200, "application/json", strings.Replace(string(raw), `"title"`, `"subtitle": "changed upstream", "title"`, 1))
	}
	rg.net.mu.Unlock()
	bookRemapHook = func(owner string) error {
		if owner == testUser { // the first owner in id order
			return fmt.Errorf("test: this owner's re-map fails")
		}
		return nil
	}
	t.Cleanup(func() { bookRemapHook = nil })
	rg.req(t, http.MethodGet, testUserB, "/api/books/"+v.ID, "") // the view that starts the refresh
	rg.svc.refresh.wait()
	bookRemapHook = nil
	liveCells := func(owner string) int {
		var n int
		_ = rg.svc.pool.QueryRow(context.Background(), `SELECT count(*) FROM rh.book_gap_cells c JOIN rh.book_topic_links l USING (owner_id, record_id, topic_kind, topic_slug, topic_stamp)
			WHERE c.owner_id = $1 AND c.record_id = $2 AND l.state = 'live'`, owner, v.ID).Scan(&n)
		return n
	}
	if refreshedAge(t, rg, v.ID) > time.Minute {
		t.Fatal("the record was not rebuilt: the test needs a changed source")
	}
	if a, b := liveCells(testUser), liveCells(testUserB); a != 0 || b == 0 {
		t.Fatalf("after the rebuild: the failed owner has %d cells (want 0, the failure), the next owner %d (want its matrix back)", a, b)
	}
	if code, _ := rg.req(t, http.MethodGet, testUser, "/api/books/"+v.ID, ""); code != 200 || liveCells(testUser) == 0 {
		t.Fatalf("the failed owner's view did not heal its matrix: %d, %d cells", code, liveCells(testUser))
	}
	if liveCells(testUser) != liveCells(testUserB) || fe.posts.Load() != posts {
		t.Fatalf("healed %d cells vs %d; embedding calls %d -> %d (a heal never spends)", liveCells(testUser), liveCells(testUserB), posts, fe.posts.Load())
	}
}
