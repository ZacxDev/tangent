package main

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"
)

// manifestNet: a fake internet serving the recorded responses in testdata/books (manifest.json).
func manifestNet(t *testing.T, clock *bookFakeClock) *fakeBookNet {
	t.Helper()
	net := newFakeBookNet(t, clock)
	var m map[string]json.RawMessage
	if err := json.Unmarshal(bookFixture(t, "manifest.json"), &m); err != nil {
		t.Fatal(err)
	}
	for u, raw := range m {
		if strings.HasPrefix(u, "_") {
			continue
		}
		var v [2]string
		if err := json.Unmarshal(raw, &v); err != nil {
			t.Fatalf("manifest %s: %v", u, err)
		}
		if v[0] == "redirect" {
			net.serve(u, http.StatusFound, "text/html", "", "Location", v[1])
			continue
		}
		body, err := os.ReadFile(filepath.Join("testdata", "books", v[0]))
		if err != nil {
			t.Fatal(err)
		}
		net.serve(u, 200, v[1], string(body))
	}
	return net
}

type bookRig struct {
	svc   *bookService
	net   *fakeBookNet
	clock *bookFakeClock
	srv   *httptest.Server
	db    string
}

func newBookRig(t *testing.T) *bookRig {
	t.Helper()
	url := testDatabase(t)
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	ps, err := openProgressStore(ctx, url)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(ps.Close)
	clock := newBookFakeClock()
	net := manifestNet(t, clock)
	c := newBookClientWith(net, false)
	c.now = clock.Now
	c.sleep = func(_ context.Context, d time.Duration) error { clock.Advance(d); return nil }
	svc := newBookService(ps.pool, c)
	a := &app{cfg: config{StaticDir: t.TempDir()}, stt: newSTTProxy("", ""), auth: testVerifier(), progressStore: ps, moduleStore: newModuleStore(ps.pool), books: svc, gate: openTestGate(t)}
	srv := httptest.NewServer(a.routes())
	t.Cleanup(srv.Close)
	return &bookRig{svc: svc, net: net, clock: clock, srv: srv, db: url}
}

func (rg *bookRig) req(t *testing.T, method, user, path, body string) (int, string) {
	t.Helper()
	req, _ := http.NewRequest(method, rg.srv.URL+path, strings.NewReader(body))
	req.Header.Set("Authorization", "Bearer "+tokenFor(t, user))
	if method == http.MethodPost {
		req.Header.Set("X-RH-Chat", "1")
		req.Header.Set("Content-Type", "application/json")
	}
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	raw, _ := io.ReadAll(resp.Body)
	return resp.StatusCode, string(raw)
}

func (rg *bookRig) add(t *testing.T, user, body string) BookView {
	t.Helper()
	code, raw := rg.req(t, http.MethodPost, user, "/api/books", body)
	if code != 200 {
		t.Fatalf("POST /api/books %s: %d %s", body, code, raw)
	}
	var v BookView
	if err := json.Unmarshal([]byte(raw), &v); err != nil {
		t.Fatal(err)
	}
	return v
}

func sectionTitles(v BookView, origin, kind string) []string {
	var out []string
	for _, s := range v.Sections {
		if s.Origin == origin && (kind == "" || s.Kind == kind) {
			out = append(out, s.Title)
		}
	}
	return out
}

// F2 end to end on the recorded responses: ISBN -> Open Library -> LoC MARC -> catdir TOC page.
func TestBooksAddAxelrodFromCatdir(t *testing.T) {
	rg := newBookRig(t)
	v := rg.add(t, testUser, `{"isbn":"978-0-465-00564-2","notes":"read ch. 2 first"}`)
	if v.OLEdition != "OL7593051M" || v.OLWork != "OL2620286W" || v.Title != "The Evolution of Cooperation" || v.TOC != "ok" || v.Identity != "ok" {
		t.Fatalf("record = %s %s %q toc=%s identity=%s log=%s", v.OLEdition, v.OLWork, v.Title, v.TOC, v.Identity, v.EnrichLog)
	}
	if string(v.Authors) != `["Robert M. Axelrod"]` || v.Year == nil || *v.Year != 2006 || v.Notes != "read ch. 2 first" {
		t.Fatalf("authors %s year %v notes %q", v.Authors, v.Year, v.Notes)
	}
	var ids map[string]any
	_ = json.Unmarshal(v.IDs, &ids)
	if ids["wikidata"] != "Q125973763" || ids["lccn"].([]any)[0] != "2008297795" {
		t.Fatalf("ids = %s", v.IDs)
	}
	ch := sectionTitles(v, "source", "chapter")
	if len(ch) != 9 || ch[0] != "The Problem of Cooperation" || ch[8] != "The Robustness of Reciprocity" ||
		len(sectionTitles(v, "source", "part")) != 5 || len(sectionTitles(v, "source", "matter")) != 4 {
		t.Fatalf("sections: chapters %q, parts %d, matter %d", ch, len(sectionTitles(v, "source", "part")), len(sectionTitles(v, "source", "matter")))
	}
	for _, s := range v.Sections {
		if s.Source != "loc_toc" || s.URL != "https://catdir.loc.gov/catdir/toc/fy0804/2008297795.html" {
			t.Fatalf("section %q came from %s %s, want the catdir page", s.Title, s.Source, s.URL)
		}
	}
	// Subjects: the LoC record's own headings, each pointing at the stored MARC document.
	var subj []bookSubject
	_ = json.Unmarshal(v.Subjects, &subj)
	found := false
	for _, s := range subj {
		if s.Scheme == "lcsh" && s.Label == "Prisoner's dilemma game" && s.DocID != "" {
			found = true
		}
	}
	if !found {
		t.Fatalf("no LCSH 'Prisoner's dilemma game' with a doc id in %s", v.Subjects)
	}
	// Crossref was asked (no chapters: a trade book) before LoC; LoC calls were spaced >= 6 s.
	if rg.net.count("https://api.crossref.org") != 1 || rg.net.count("https://lccn.loc.gov") != 1 || rg.net.count("https://catdir.loc.gov") != 1 {
		t.Fatalf("calls: crossref %d, lccn %d, catdir %d", rg.net.count("https://api.crossref.org"), rg.net.count("https://lccn.loc.gov"), rg.net.count("https://catdir.loc.gov"))
	}
}

// Doidge: the ISBN's edition has no LCCN; a sibling edition with the same ISBN does, and its 505
// note gives the 13 chapters.
func TestBooksAddDoidgeFrom505(t *testing.T) {
	rg := newBookRig(t)
	v := rg.add(t, testUser, `{"isbn":"9780670038305"}`)
	if v.OLEdition != "OL7641445M" || v.TOC != "ok" || v.Identity != "ok" {
		t.Fatalf("record %s toc=%s identity=%s log=%s", v.OLEdition, v.TOC, v.Identity, v.EnrichLog)
	}
	ch := sectionTitles(v, "source", "chapter")
	if len(ch) != 13 || ch[4] != "Midnight resurrections : stroke victims learn to move and speak again" || ch[12] != "Plasticity and the idea of progress" {
		t.Fatalf("chapters = %q", ch)
	}
	if v.Sections[0].Source != "loc_marc" || v.Sections[0].URL != "https://lccn.loc.gov/2006049224/marcxml" {
		t.Fatalf("source %s %s", v.Sections[0].Source, v.Sections[0].URL)
	}
	if rg.net.count("https://catdir.loc.gov") != 0 {
		t.Fatal("the catdir page was fetched although the 505 note already gave the chapters")
	}
}

// The shared cache: a second owner adding the same book costs no request at all, and sees no trace of
// the first owner's notes or paste; a third owner without the book gets a 404.
func TestBooksSharedCacheAndOwnerIsolation(t *testing.T) {
	rg := newBookRig(t)
	paste := "1. Cooperation basics 1\n2. Tournaments 20\n3. Trenches 40\n"
	a := rg.add(t, testUser, `{"isbn":"9780465005642","notes":"private note","toc":`+bookJSONString(paste)+`}`)
	if got := sectionTitles(a, "operator", ""); strings.Join(got, "|") != "Cooperation basics|Tournaments|Trenches" {
		t.Fatalf("operator sections = %q", got)
	}
	before := len(rg.net.calls)
	b := rg.add(t, testUserB, `{"isbn":"9780465005642"}`)
	// The /isbn/ lookup itself is cached too (stored under the /isbn/ URL).
	if n := len(rg.net.calls) - before; n != 0 {
		var urls []string
		for _, c := range rg.net.calls[before:] {
			urls = append(urls, c.URL.String())
		}
		t.Fatalf("second owner caused %d requests: %v", n, urls)
	}
	if b.ID != a.ID || b.Notes != "" || len(sectionTitles(b, "operator", "")) != 0 || len(sectionTitles(b, "source", "chapter")) != 9 {
		t.Fatalf("owner B sees notes %q, operator sections %q", b.Notes, sectionTitles(b, "operator", ""))
	}
	for _, s := range b.Sources {
		if s.Source == "operator" {
			t.Fatal("owner B sees owner A's pasted document")
		}
	}
	if code, _ := rg.req(t, http.MethodGet, testUserC, "/api/books/"+a.ID, ""); code != 404 {
		t.Fatalf("an owner without the book: %d, want 404", code)
	}
	if code, _ := rg.req(t, http.MethodGet, testUser, "/api/books/not-a-uuid", ""); code != 404 {
		t.Fatalf("bad id: %d", code)
	}
	code, raw := rg.req(t, http.MethodGet, testUser, "/api/books/"+a.ID, "")
	if code != 200 || !strings.Contains(raw, `"private note"`) {
		t.Fatalf("owner A GET: %d %s", code, raw)
	}
}

func bookJSONString(s string) string {
	b, _ := json.Marshal(s)
	return string(b)
}

// 🔴 Closing check: a section whose quote is not in its document is refused at insert — whatever
// parser produced it. (Seen red with the ground.QuoteIn check removed from insertSections.)
func TestBookSectionQuoteGateRefusesAtInsert(t *testing.T) {
	rg := newBookRig(t)
	ctx := context.Background()
	body := bookFixture(t, "loc_marcxml_2006049224.xml")
	rec, _ := parseMARC(body)
	good := parse505(rec)
	err := pgx.BeginFunc(ctx, rg.svc.pool, func(tx pgx.Tx) error {
		var id string
		if err := tx.QueryRow(ctx, `INSERT INTO rh.book_records (ol_edition, title) VALUES ('OL1M', 'T') RETURNING id::text`).Scan(&id); err != nil {
			return err
		}
		d := &bookDoc{Source: "loc_marc", URL: "https://lccn.loc.gov/2006049224/marcxml", Status: 200, ContentType: "application/xml", SHA256: strings.Repeat("a", 64), Body: body}
		if err := insertDoc(ctx, tx, id, "", d); err != nil {
			return err
		}
		for _, bad := range []bookSection{
			{Level: 1, Kind: "chapter", Title: "Stroke rehabilitation", Quote: "Stroke rehabilitation"}, // invented
			{Level: 1, Kind: "chapter", Title: "Pain", Quote: "Pain : the bright side of plasticity"},   // altered
			{Level: 1, Kind: "chapter", Title: "x", Quote: ""},                                          // empty
			{Level: 1, Kind: "chapter", Title: "datafield", Quote: `subfield code="a"`},                 // markup, not text
		} {
			secs := append(append([]bookSection{}, good...), bad)
			if err := insertSections(ctx, tx, id, "", d, secs); !errors.As(err, new(errSectionQuote)) {
				t.Errorf("quote %q: err = %v, want refused", bad.Quote, err)
			}
		}
		var n int
		if err := tx.QueryRow(ctx, `SELECT count(*) FROM rh.book_sections`).Scan(&n); err != nil || n != 0 {
			t.Errorf("%d sections stored (%v), want 0: one bad quote refuses the whole source", n, err)
		}
		if err := insertSections(ctx, tx, id, "", d, good); err != nil {
			t.Errorf("the real 505 sections: %v", err)
		}
		return errors.New("rollback")
	})
	if err == nil || err.Error() != "rollback" {
		t.Fatal(err)
	}
}

// Closing check, through the whole pipeline: LoC answers with the "No Connections Available" page;
// the breaker trips, the book is kept with toc 'pending', and the NEXT book's LoC lookup within the
// hour makes no LoC call at all.
func TestBooksLoCBreakerAcrossBooks(t *testing.T) {
	rg := newBookRig(t)
	rg.net.serve("https://lccn.loc.gov/2008297795/marcxml", 200, "text/html", `<html><body><h1>No Connections Available</h1></body></html>`)
	a := rg.add(t, testUser, `{"isbn":"9780465005642"}`)
	if a.TOC != "pending" || len(a.Sections) != 0 || !strings.Contains(string(a.EnrichLog), "No Connections Available") {
		t.Fatalf("toc=%s sections=%d log=%s", a.TOC, len(a.Sections), a.EnrichLog)
	}
	rg.clock.Advance(30 * time.Minute)
	d := rg.add(t, testUser, `{"isbn":"9780670038305"}`)
	if d.TOC != "pending" || !strings.Contains(string(d.EnrichLog), "paused") {
		t.Fatalf("second book: toc=%s log=%s", d.TOC, d.EnrichLog)
	}
	if n := rg.net.count("https://lccn.loc.gov") + rg.net.count("https://catdir.loc.gov"); n != 1 {
		t.Fatalf("%d LoC requests within the hour, want 1", n)
	}
	// After the hour, re-adding the pending book asks LoC again (and the fixture now answers).
	rg.clock.Advance(31 * time.Minute)
	delete(rg.net.handlers, "https://lccn.loc.gov/2008297795/marcxml")
	rg.net.serve("https://lccn.loc.gov/2008297795/marcxml", 200, "application/xml", string(bookFixture(t, "loc_marcxml_2008297795.xml")))
	a = rg.add(t, testUser, `{"isbn":"9780465005642"}`)
	if a.TOC != "ok" || len(sectionTitles(a, "source", "chapter")) != 9 {
		t.Fatalf("after the cooldown: toc=%s chapters=%d log=%s", a.TOC, len(sectionTitles(a, "source", "chapter")), a.EnrichLog)
	}
}

// A source with fewer than 3 chapter rows is rejected (design §4 step 1): Crossref, first in
// precedence, knows only 2 chapters of the book, so the catdir page's 9 win.
func TestBooksSourceWithFewerThan3ChaptersRejected(t *testing.T) {
	rg := newBookRig(t)
	u := crossrefURL("9780465005642")
	delete(rg.net.handlers, u)
	rg.net.serve(u, 200, "application/json", `{"status":"ok","message":{"items":[`+
		`{"DOI":"10.1/a","type":"book-chapter","title":["The Problem of Cooperation"],"page":"3-24","container-title":["The Evolution of Cooperation"]},`+
		`{"DOI":"10.1/b","type":"book-chapter","title":["How to Choose Effectively"],"page":"109-123","container-title":["The Evolution of Cooperation"]}]}}`)
	v := rg.add(t, testUser, `{"isbn":"9780465005642"}`)
	if len(sectionTitles(v, "source", "chapter")) != 9 || v.Sections[0].Source != "loc_toc" {
		t.Fatalf("chapters %q from %s; want the catdir page's 9", sectionTitles(v, "source", "chapter"), v.Sections[0].Source)
	}
	if !strings.Contains(string(v.EnrichLog), "crossref: 2 chapter rows (fewer than 3); not used") {
		t.Fatalf("log = %s", v.EnrichLog)
	}
}

// Identity (design §4 step 0): a LoC record for a different book is excluded, never merged.
func TestBooksIdentityConflictExcludesSource(t *testing.T) {
	rg := newBookRig(t)
	delete(rg.net.handlers, "https://lccn.loc.gov/2008297795/marcxml")
	rg.net.serve("https://lccn.loc.gov/2008297795/marcxml", 200, "application/xml", string(bookFixture(t, "loc_marcxml_2006049224.xml")))
	v := rg.add(t, testUser, `{"isbn":"9780465005642"}`)
	if v.Identity != "conflict" || len(v.Sections) != 0 || v.TOC != "unavailable" {
		t.Fatalf("identity=%s sections=%d toc=%s log=%s", v.Identity, len(v.Sections), v.TOC, v.EnrichLog)
	}
	if strings.Contains(string(v.Subjects), "Neuroplasticity") {
		t.Fatal("the other book's subjects were stored")
	}
	if rg.net.count("https://catdir.loc.gov") != 0 {
		t.Fatal("followed a TOC link from a record that failed identity")
	}
}

// Resolve: a title gives candidates and never auto-picks; bad input is a 400 before any request.
func TestBooksResolve(t *testing.T) {
	rg := newBookRig(t)
	code, raw := rg.req(t, http.MethodPost, testUser, "/api/books/resolve", `{"title":"the evolution of cooperation","author":"axelrod"}`)
	if code != 200 || !strings.Contains(raw, `"ol_work":"OL2620286W"`) || strings.Contains(raw, "ol_edition") {
		t.Fatalf("title resolve: %d %s", code, raw)
	}
	code, raw = rg.req(t, http.MethodPost, testUser, "/api/books/resolve", `{"isbn":"0465005640"}`)
	if code != 200 || !strings.Contains(raw, `"ol_edition":"OL7593051M"`) || !strings.Contains(raw, `"Robert M. Axelrod"`) {
		t.Fatalf("isbn resolve: %d %s", code, raw)
	}
	before := len(rg.net.calls)
	for _, body := range []string{`{"isbn":"9780465005643"}`, `{}`, `{"isbn":"9780465005642","title":"x"}`, `{"ol":"OL1A"}`, `{"title":"x","extra":1}`} {
		if code, raw := rg.req(t, http.MethodPost, testUser, "/api/books/resolve", body); code != 400 {
			t.Errorf("%s: %d %s, want 400", body, code, raw)
		}
	}
	for _, body := range []string{`{"isbn":"9780465005643"}`, `{"title":"The evolution of cooperation"}`, `{"isbn":"9780465005642","toc":"1 a\n2 b\n"}`} {
		if code, raw := rg.req(t, http.MethodPost, testUser, "/api/books", body); code != 400 {
			t.Errorf("add %s: %d %s, want 400", body, code, raw)
		}
	}
	if n := len(rg.net.calls) - before; n != 0 {
		t.Fatalf("refused requests made %d fetches", n)
	}
	// Adding by work id picks the edition with an LCCN deterministically.
	// Doidge's work lists five editions; only OL20946310M has an LCCN (and an ISBN).
	v := rg.add(t, testUser, `{"ol":"https://openlibrary.org/works/OL8254843W"}`)
	if v.OLEdition != "OL20946310M" || len(sectionTitles(v, "source", "chapter")) != 13 {
		t.Fatalf("work -> edition %s (%d chapters), want OL20946310M with the 505's 13", v.OLEdition, len(sectionTitles(v, "source", "chapter")))
	}
}

// The migration's own guards, as rh_app with SQL that bypasses the store.
func TestBooksMigrationChecks(t *testing.T) {
	rg := newBookRig(t)
	ctx := context.Background()
	db, err := pgx.Connect(ctx, rg.db)
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close(ctx)
	var rec string
	if err := db.QueryRow(ctx, `INSERT INTO rh.book_records (ol_edition, title) VALUES ('OL5M', 'T') RETURNING id::text`).Scan(&rec); err != nil {
		t.Fatal(err)
	}
	sha := strings.Repeat("b", 64)
	for name, q := range map[string]string{
		"edition id shape":         `INSERT INTO rh.book_records (ol_edition, title) VALUES ('OL5W', 'T')`,
		"duplicate edition":        `INSERT INTO rh.book_records (ol_edition, title) VALUES ('OL5M', 'T')`,
		"public operator doc":      `INSERT INTO rh.book_source_docs (record_id, source, url, sha256, body) VALUES ('` + rec + `', 'operator', 'u', '` + sha + `', 'b')`,
		"owned public doc":         `INSERT INTO rh.book_source_docs (record_id, source, url, sha256, body, owner_id) VALUES ('` + rec + `', 'crossref', 'u', '` + sha + `', 'b', '` + testUser + `')`,
		"unknown source":           `INSERT INTO rh.book_source_docs (record_id, source, url, sha256, body) VALUES ('` + rec + `', 'llm', 'u', '` + sha + `', 'b')`,
		"oversized body":           `INSERT INTO rh.book_source_docs (record_id, source, url, sha256, body) VALUES ('` + rec + `', 'crossref', 'u', '` + sha + `', repeat('x', 307201))`,
		"shelf status":             `INSERT INTO rh.user_books (owner_id, record_id, status) VALUES ('` + testUser + `', '` + rec + `', 'stolen')`,
		"shelf without record":     `INSERT INTO rh.user_books (owner_id, record_id) VALUES ('` + testUser + `', '00000000-0000-4000-8000-000000000000')`,
		"section without document": `INSERT INTO rh.book_sections (record_id, ord, title, doc_id, quote) VALUES ('` + rec + `', 0, 't', '00000000-0000-4000-8000-000000000000', 'q')`,
	} {
		if _, err := db.Exec(ctx, q); err == nil {
			t.Errorf("%s: accepted", name)
		}
	}
}
