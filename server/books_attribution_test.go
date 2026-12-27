package main

// P6: the attribution line (claudedocs/book-mapping-design.md §3 "Display", §7 P6): every view of a
// book names the catalogues its shown data came from, and only those.

import (
	"context"
	"encoding/json"
	"net/http"
	"reflect"
	"strings"
	"testing"
)

// The rule (pure): fixed order, one name per catalogue whatever the number of its documents; the
// operator's paste is never credited; nothing used, no line.
func TestAttributionOf(t *testing.T) {
	cases := []struct {
		used map[string]bool
		line string
	}{
		{map[string]bool{"openlibrary": true}, "Data: Open Library"},
		{map[string]bool{"loc_toc": true, "openlibrary": true, "loc_marc": true}, "Data: Open Library, Library of Congress"},
		{map[string]bool{"wikidata": true, "crossref": true, "openlibrary": true, "loc_desc": true}, "Data: Open Library, Library of Congress, Crossref, Wikidata"},
		{map[string]bool{"operator": true}, ""},
		{map[string]bool{}, ""},
	}
	for _, c := range cases {
		a := attributionOf(c.used)
		if a.Line != c.line || (c.line == "" && len(a.Sources) != 0) || (c.line != "" && "Data: "+strings.Join(a.Sources, ", ") != c.line) {
			t.Errorf("%v: %+v, want %q", c.used, a, c.line)
		}
	}
}

// 🔴 On the recorded books: Axelrod's data comes from Open Library (identity) and the Library of
// Congress (subjects from the MARC record, chapters from the catdir page); Crossref was asked but
// answered no chapters, so it is NOT credited. Doidge's chapters come from LoC's 505 note. The line is
// in GET /api/books/{id}, in each shelf item of GET /api/books, and in the get_book MCP tool.
func TestBookAttributionAsUsed(t *testing.T) {
	rg, _ := newBookRigP3(t, defaultBookJobCap)
	a := rg.add(t, testUser, axelrodAdd)
	d := rg.add(t, testUser, doidgeAdd)
	var crossref int
	_ = rg.svc.pool.QueryRow(context.Background(), `SELECT count(*) FROM rh.book_source_docs WHERE record_id = $1 AND source = 'crossref'`, a.ID).Scan(&crossref)
	if crossref != 1 {
		t.Fatalf("Axelrod has %d Crossref document(s); the test needs the stored empty answer (asked, not used)", crossref)
	}
	want := BookAttribution{Sources: []string{"Open Library", "Library of Congress"}, Line: "Data: Open Library, Library of Congress"}
	for _, v := range []BookView{a, d} {
		if !reflect.DeepEqual(v.Attribution, want) {
			t.Errorf("%s: attribution %+v, want %+v", v.Title, v.Attribution, want)
		}
	}
	code, raw := rg.req(t, http.MethodGet, testUser, "/api/books", "")
	var shelf struct {
		Books []BookShelfItem `json:"books"`
	}
	if code != 200 || json.Unmarshal([]byte(raw), &shelf) != nil || len(shelf.Books) != 2 {
		t.Fatalf("shelf %d %s", code, raw)
	}
	for _, b := range shelf.Books {
		if !reflect.DeepEqual(b.Attribution, want) {
			t.Errorf("shelf item %s: attribution %+v", b.Title, b.Attribution)
		}
	}
	cs := bookMCP(t, rg)
	text, isErr := call(t, cs, "get_book", map[string]any{"book_id": a.ID})
	if isErr || !strings.Contains(text, `"line":"Data: Open Library, Library of Congress"`) {
		t.Fatalf("get_book has no attribution line: %.300s", text)
	}
}
