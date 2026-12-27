package main

// The paperback-ISBN hint (claudedocs/book-mapping-design.md §18), on RECORDED catalogue responses
// (testdata/books: the paperback's Open Library edition and its empty Crossref answer were recorded on
// 2026-12-27 with bookrecord_test.go; the work's editions list is the 2026-12-26 recording).
//
// Doidge's paperback, ISBN 9780143113102 (OL9444179M), has no LCCN and shares no ISBN with OL20946310M,
// the edition with LCCN 2006049224 and the Library of Congress 505 chapter list. The strict rule stays:
// its LCCN is NOT borrowed (toc unavailable, 0 sections). The book says so and how to get chapters.
//
// Read through the JSON (not the server's types), so this file also compiles against the code before
// §18 and shows it red there.

import (
	"context"
	"encoding/json"
	"net/http"
	"strings"
	"testing"
)

const (
	paperbackAdd  = `{"isbn":"9780143113102"}`
	paperbackHint = "This work has an edition with a Library of Congress record; add it with ol=OL8254843W for chapters."
)

func addRaw(t *testing.T, rg *bookRig, body string) map[string]any {
	t.Helper()
	code, raw := rg.req(t, http.MethodPost, testUser, "/api/books", body)
	if code != 200 {
		t.Fatalf("POST /api/books %s: %d %s", body, code, raw)
	}
	var v map[string]any
	if err := json.Unmarshal([]byte(raw), &v); err != nil {
		t.Fatal(err)
	}
	return v
}

func hintOf(v map[string]any) string {
	h, _ := v["hint"].(string)
	return h
}

func shelfHint(t *testing.T, rg *bookRig, id string) (string, bool) {
	t.Helper()
	code, raw := rg.req(t, http.MethodGet, testUser, "/api/books", "")
	if code != 200 {
		t.Fatal(code, raw)
	}
	var body struct {
		Books []map[string]any `json:"books"`
	}
	if err := json.Unmarshal([]byte(raw), &body); err != nil {
		t.Fatal(err)
	}
	for _, b := range body.Books {
		if b["id"] == id {
			return hintOf(b), true
		}
	}
	return "", false
}

// 🔴 The paperback: toc unavailable, no section, no LCCN borrowed, and the hint — in add (POST), get
// (GET /api/books/{id}), the shelf (GET /api/books) and the MCP get_book. Controls: the hardcover ISBN
// (it shares its ISBN with the LCCN edition) has chapters and no hint; following the hint (ol=<work>)
// gives the chapters.
func TestBookPaperbackISBNHint(t *testing.T) {
	rg := newBookRigP2(t)
	v := addRaw(t, rg, paperbackAdd)
	id, _ := v["id"].(string)
	secs, _ := v["sections"].([]any)
	ids, _ := v["ids"].(map[string]any)
	lccn, _ := ids["lccn"].([]any)
	if v["ol_edition"] != "OL9444179M" || v["toc"] != "unavailable" || len(secs) != 0 || len(lccn) != 0 {
		t.Fatalf("paperback: edition %v toc %v, %d sections, lccn %v; want OL9444179M, unavailable, 0, none (the strict rule)", v["ol_edition"], v["toc"], len(secs), lccn)
	}
	if got := hintOf(v); got != paperbackHint {
		t.Fatalf("add_book hint %q, want %q", got, paperbackHint)
	}
	code, raw := rg.req(t, http.MethodGet, testUser, "/api/books/"+id, "")
	var g map[string]any
	if code != 200 || json.Unmarshal([]byte(raw), &g) != nil || hintOf(g) != paperbackHint {
		t.Fatalf("GET /api/books/{id}: %d hint %q", code, hintOf(g))
	}
	if h, ok := shelfHint(t, rg, id); !ok || h != paperbackHint {
		t.Fatalf("shelf item hint %q (listed %v)", h, ok)
	}
	text, isErr := call(t, bookMCP(t, rg), "get_book", map[string]any{"book_id": id})
	if isErr || !strings.Contains(text, `"hint":"`+paperbackHint+`"`) {
		t.Fatalf("get_book: %v %s", isErr, text)
	}

	// Control: the hardcover ISBN borrows the LCCN of the edition sharing it — chapters, no hint.
	hc := addRaw(t, rg, `{"isbn":"9780670038305"}`)
	if hc["toc"] != "ok" || hintOf(hc) != "" {
		t.Fatalf("hardcover: toc %v hint %q, want ok and none", hc["toc"], hintOf(hc))
	}
	// Following the hint: the work, by its ol id, picks the LCCN edition and has the LoC chapter list.
	w := addRaw(t, rg, `{"ol":"OL8254843W"}`)
	wsecs, _ := w["sections"].([]any)
	if w["ol_edition"] != "OL20946310M" || w["toc"] != "ok" || len(wsecs) < 3 || hintOf(w) != "" {
		t.Fatalf("ol=OL8254843W: edition %v toc %v, %d sections, hint %q", w["ol_edition"], w["toc"], len(wsecs), hintOf(w))
	}
}

// A paperback record enriched before migration 012 (lccn_edition NULL: it never looked) is enriched once
// more when added again, so its hint appears.
func TestBookPaperbackHintBackfillsOldRecords(t *testing.T) {
	rg := newBookRigP2(t)
	ctx := context.Background()
	v := addRaw(t, rg, paperbackAdd)
	id, _ := v["id"].(string)
	if _, err := rg.svc.pool.Exec(ctx, `UPDATE rh.book_records SET lccn_edition = NULL WHERE id = $1`, id); err != nil {
		t.Fatal(err)
	}
	if again := addRaw(t, rg, paperbackAdd); hintOf(again) != paperbackHint {
		t.Fatalf("an old record re-added: hint %q, want %q", hintOf(again), paperbackHint)
	}
	var stored *string
	if err := rg.svc.pool.QueryRow(ctx, `SELECT lccn_edition FROM rh.book_records WHERE id = $1`, id).Scan(&stored); err != nil || stored == nil || *stored != "OL20946310M" {
		t.Fatalf("lccn_edition after the re-add: %v (%v), want OL20946310M", stored, err)
	}
}
