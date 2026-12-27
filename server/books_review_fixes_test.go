package main

// Fixes after the independent review of PR #59 (claudedocs/book-mapping-design.md §18.7). Each test reads
// state through the database or the JSON, not new server types, so this file also compiles against the
// commit before the fixes and shows it red there.

import (
	"context"
	"encoding/json"
	"net/http"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

// roundTripFunc adapts a function to http.RoundTripper.
type roundTripFunc func(*http.Request) (*http.Response, error)

func (f roundTripFunc) RoundTrip(r *http.Request) (*http.Response, error) { return f(r) }

func (r *mlRig) linkOf(t *testing.T, record, slug string) mlLink {
	t.Helper()
	l, ok := r.moduleLinkRow(t, record, slug)
	if !ok {
		t.Fatalf("no live link from %s to %s", record, slug)
	}
	return l
}

func (r *mlRig) view(t *testing.T, id string) {
	t.Helper()
	if code, raw := r.req(t, http.MethodGet, testUser, "/api/books/"+id, ""); code != 200 {
		t.Fatal(code, raw)
	}
}

// 🔴 Review 1: a book mapped before its module's vectors existed (a cache-only re-map: an existing shelf
// after p3-2) is re-mapped, cache-only, on its next view once those vectors exist (here another book's
// add embedded them), and gets the embedding signal. Before the fix it stayed words-only forever.
func TestBookExistingShelfGetsTheSignalOnceVectorsExist(t *testing.T) {
	r := newMLRig(t)
	ctx := context.Background()
	if err := r.svc.mods.Put(ctx, testUser, mlStrokeModule()); err != nil {
		t.Fatal(err)
	}
	old := addFixtureBook(t, r.svc, testUser, "OL900201M", "Brain Recovery", nil, mlStrokeChapters) // cache-only map, no vectors
	// Words alone score it 0: no link is stored at all (keepModuleLinks).
	if l, ok := r.moduleLinkRow(t, old, mlStrokeSlug); ok {
		t.Fatalf("the old book has a link before any vector: %s", l.raw)
	}
	r.view(t, old)
	if l, ok := r.moduleLinkRow(t, old, mlStrokeSlug); ok {
		t.Fatalf("a view with nothing new made a link: %s", l.raw)
	}
	// Another book with the same chapters is added (spend): the module's and the chapters' vectors are cached.
	other := addFixtureBook(t, r.svc, testUser, "OL900202M", "Brain Recovery, Again", nil, mlStrokeChapters)
	if err := r.svc.mapBook(ctx, testUser, other, true); err != nil {
		t.Fatal(err)
	}
	posts := r.f.posts.Load()
	r.view(t, old)
	if r.f.posts.Load() != posts {
		t.Fatal("the healing view spent")
	}
	l := r.linkOf(t, old, mlStrokeSlug)
	if l.band != "ambiguous" || l.method.Embed == nil || l.method.Embed.Signal == nil || l.method.Embed.Job != "cache" {
		t.Fatalf("the old book's link after the vectors exist and a view: %s; want ambiguous with the signal, from the cache", l.raw)
	}
}

// 🔴 Review 5: a words-only re-map committed AFTER an embedded one (a cache-only GET racing the publish
// re-map) heals on the next view. Simulated by mapping cache-only under another model name (no vector
// found) after the embedded map.
func TestBookWordsOnlyMapAfterAnEmbeddedOneHeals(t *testing.T) {
	r := newMLRig(t)
	ctx := context.Background()
	if err := r.svc.mods.Put(ctx, testUser, mlStrokeModule()); err != nil {
		t.Fatal(err)
	}
	id := addFixtureBook(t, r.svc, testUser, "OL900203M", "Brain Recovery", nil, mlStrokeChapters)
	if err := r.svc.mapBook(ctx, testUser, id, true); err != nil {
		t.Fatal(err)
	}
	if l := r.linkOf(t, id, mlStrokeSlug); l.band != "ambiguous" {
		t.Fatalf("embedded map: %s", l.raw)
	}
	model := r.svc.embed.model
	r.svc.embed.model = "test/not-cached"
	if err := r.svc.mapBook(ctx, testUser, id, false); err != nil { // the late, words-only writer
		t.Fatal(err)
	}
	r.svc.embed.model = model
	if l, ok := r.moduleLinkRow(t, id, mlStrokeSlug); ok {
		t.Fatalf("the simulated late writer did not write words only (score 0: no link): %s", l.raw)
	}
	r.view(t, id)
	if l := r.linkOf(t, id, mlStrokeSlug); l.band != "ambiguous" || l.method.Embed == nil || l.method.Embed.Signal == nil {
		t.Fatalf("after the next view: %s; want the embedded link back", l.raw)
	}
}

// 🔴 Review 6: a book job cut short keeps the book's own vector: the chapters are sent FIRST. The
// upstream answers the first call and fails every later one; the first call (4 texts) must be the 4
// chapter titles.
func TestBookJobEmbedsChaptersFirst(t *testing.T) {
	r := newMLRig(t)
	ctx := context.Background()
	if err := r.svc.mods.Put(ctx, testUser, mlStrokeModule()); err != nil {
		t.Fatal(err)
	}
	if err := r.svc.mods.Put(ctx, testUser, mlModule()); err != nil {
		t.Fatal(err)
	}
	r.svc.embed.batch = len(mlStrokeChapters)
	inner := r.svc.embed.client.Transport
	var calls atomic.Int64
	r.svc.embed.client.Transport = roundTripFunc(func(req *http.Request) (*http.Response, error) {
		if req.Method == http.MethodPost && strings.HasSuffix(req.URL.Path, "/embeddings") && calls.Add(1) > 1 {
			return fakeResp(502, "application/json", `{"error":"down"}`), nil
		}
		return inner.RoundTrip(req)
	})
	id := addFixtureBook(t, r.svc, testUser, "OL900204M", "Brain Recovery", nil, mlStrokeChapters)
	if err := r.svc.mapBook(ctx, testUser, id, true); err != nil {
		t.Fatal(err)
	}
	if calls.Load() < 2 {
		t.Fatalf("%d embedding call(s): the job was not cut short, the test proves nothing", calls.Load())
	}
	if got := r.cached(t, mlStrokeChapters); got != len(mlStrokeChapters) {
		t.Fatalf("%d of %d chapter titles embedded by the job's one good call: the chapters were not sent first", got, len(mlStrokeChapters))
	}
}

// 🔴 Review 2: the publish re-map gives each seed book its own context: the caller's context ending
// while the first book re-maps (here: cancelled by its first embedding call) does not stop the second.
func TestBookPublishRemapEachBookOnItsOwnContext(t *testing.T) {
	r := newMLRig(t)
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	a := addFixtureBook(t, r.svc, testUser, "OL900205M", "Recovery Stories", nil, mlChapters)
	b := addFixtureBook(t, r.svc, testUser, "OL900206M", "Recovery Stories, Again", nil, []string{"Phantom limbs", "Pain and its keepers", "Imagination's reach"})
	buildID := r.publishSeeded(t, mlModule(), a, b)
	inner := r.svc.embed.client.Transport
	var once sync.Once
	r.svc.embed.client.Transport = roundTripFunc(func(req *http.Request) (*http.Response, error) {
		once.Do(cancel) // the caller's deadline passes during the first book's re-map
		return inner.RoundTrip(req)
	})
	_ = r.svc.BuildPublished(ctx, testUser, buildID)
	for _, id := range []string{a, b} {
		l := r.linkOf(t, id, mlSlug)
		if l.band != "strong" || l.method.Seed == nil || l.method.Embed == nil {
			t.Fatalf("book %s after the publish re-map: %s; want its seed link, embedded", id, l.raw)
		}
	}
}

// 🔴 Review 3a: when the editions list fails, the record stores lccn_edition NULL (not looked), never ”
// (looked, none), so the next add looks again.
func TestBookPaperbackEditionsFailureIsNotLookedNone(t *testing.T) {
	rg := newBookRigP2(t)
	eds := "https://openlibrary.org/works/OL8254843W/editions.json?limit=50"
	rg.net.mu.Lock()
	rg.net.handlers[eds] = func(*http.Request) *http.Response { return fakeResp(503, "text/html", "busy") }
	rg.net.mu.Unlock()
	v := addRaw(t, rg, paperbackAdd)
	id, _ := v["id"].(string)
	var stored *string
	if err := rg.svc.pool.QueryRow(context.Background(), `SELECT lccn_edition FROM rh.book_records WHERE id = $1`, id).Scan(&stored); err != nil {
		t.Fatal(err)
	}
	if stored != nil {
		t.Fatalf("lccn_edition %q after a failed editions fetch, want NULL (not looked)", *stored)
	}
	if hintOf(v) != "" {
		t.Fatalf("hint %q without the editions list", hintOf(v))
	}
}

// 🔴 Review 3b: the add that re-enriches an old record only to look for the hint never replaces it when a
// source fails (the refresh rule): the stored record and its stamp stay as they were. The source that
// fails is the editions list (never cached: the other documents come from the 90-day document cache).
func TestBookPaperbackHintReenrichKeepsTheRecordOnFailure(t *testing.T) {
	rg := newBookRigP2(t)
	ctx := context.Background()
	v := addRaw(t, rg, paperbackAdd)
	id, _ := v["id"].(string)
	if _, err := rg.svc.pool.Exec(ctx, `UPDATE rh.book_records SET lccn_edition = NULL, refreshed_at = refreshed_at - interval '1 day' WHERE id = $1`, id); err != nil {
		t.Fatal(err)
	}
	before := readRecordState(t, rg, id)
	var at0 time.Time
	_ = rg.svc.pool.QueryRow(ctx, `SELECT refreshed_at FROM rh.book_records WHERE id = $1`, id).Scan(&at0)
	eds := "https://openlibrary.org/works/OL8254843W/editions.json?limit=50"
	rg.net.mu.Lock()
	rg.net.handlers[eds] = func(*http.Request) *http.Response { return fakeResp(503, "text/html", "busy") }
	rg.net.mu.Unlock()
	addRaw(t, rg, paperbackAdd)
	var at1 time.Time
	var stored *string
	if err := rg.svc.pool.QueryRow(ctx, `SELECT refreshed_at, lccn_edition FROM rh.book_records WHERE id = $1`, id).Scan(&at1, &stored); err != nil {
		t.Fatal(err)
	}
	if after := readRecordState(t, rg, id); after != before || !at1.Equal(at0) || stored != nil {
		t.Fatalf("a hint re-enrich with the editions list failing replaced the record: docs %v -> %v, refreshed %v -> %v, lccn_edition %v", before.docs, after.docs, at0, at1, stored)
	}
}

// 🔴 Review 4: no hint when the owner pasted their own chapter list (add, view, shelf).
func TestBookPaperbackNoHintWithAPastedTOC(t *testing.T) {
	rg := newBookRigP2(t)
	body, _ := json.Marshal(map[string]string{"isbn": "9780143113102", "toc": "1. Stroke recovery\n2. Phantom limbs\n3. Pain and plasticity"})
	v := addRaw(t, rg, string(body))
	id, _ := v["id"].(string)
	if hintOf(v) != "" {
		t.Fatalf("add_book hint %q with a pasted TOC", hintOf(v))
	}
	if h, ok := shelfHint(t, rg, id); !ok || h != "" {
		t.Fatalf("shelf hint %q (listed %v) with a pasted TOC", h, ok)
	}
	// Control: another owner, no paste, same record: the hint.
	code, raw := rg.req(t, http.MethodPost, testUserB, "/api/books", paperbackAdd)
	var o map[string]any
	if code != 200 || json.Unmarshal([]byte(raw), &o) != nil || hintOf(o) != paperbackHint {
		t.Fatalf("the other owner (no paste): %d hint %q", code, hintOf(o))
	}
}
