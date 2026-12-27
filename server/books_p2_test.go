package main

// Books P2 (claudedocs/book-mapping-design.md §7 P2) against a real Postgres and the recorded
// responses in testdata/books (no network): topic links, the shelf by topic, discovery, the MCP
// tools, and the migration's guards.

import (
	"context"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"net/url"
	"strings"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"
)

// newBookRigP2 is newBookRig with the REAL crosswalk (the exporter's index over this checkout) and
// the module store (discovery of a user module).
func newBookRigP2(t *testing.T) *bookRig {
	t.Helper()
	rg := newBookRig(t)
	rg.svc.xw = realCrosswalk(t)
	rg.svc.mods = newModuleStore(rg.svc.pool)
	return rg
}

func linkFor(v BookView, slug string) (BookLinkView, int) {
	for i, l := range v.Links {
		if l.Topic == slug {
			return l, i
		}
	}
	return BookLinkView{}, -1
}

type linkMethodView struct {
	Anchor struct {
		Score float64     `json:"score"`
		Hits  []anchorHit `json:"hits"`
	} `json:"anchor"`
	Lexical struct {
		Score float64      `json:"score"`
		Top   []lexicalHit `json:"top"`
	} `json:"lexical"`
}

func methodOf(t *testing.T, l BookLinkView) linkMethodView {
	t.Helper()
	var m linkMethodView
	if err := json.Unmarshal(l.Method, &m); err != nil {
		t.Fatalf("method %s: %v", l.Method, err)
	}
	return m
}

func hitIDs(m linkMethodView) string {
	var ids []string
	for _, h := range m.Anchor.Hits {
		ids = append(ids, h.ID)
	}
	return strings.Join(ids, ",")
}

// §9.1 / §9.2 on the recorded responses: Axelrod links to game-theory and evolution-of-cooperation
// through their LISTED anchors (Prisoner's dilemma game is listed for both: its broader terms are
// not Game theory), and Doidge to neuroplasticity through sh85091160. Each link names its hits.
func TestBookTopicLinksAxelrodAndDoidge(t *testing.T) {
	rg := newBookRigP2(t)
	ax := rg.add(t, testUser, `{"isbn":"9780465005642"}`)
	gt, gi := linkFor(ax, "game-theory")
	eoc, ei := linkFor(ax, "evolution-of-cooperation")
	if gi < 0 || ei < 0 || gi > 2 || ei > 2 {
		t.Fatalf("Axelrod links: %+v", ax.Links)
	}
	if h := hitIDs(methodOf(t, gt)); !strings.Contains(h, "sh85106969") || !strings.Contains(h, "sh85052971") {
		t.Errorf("game-theory hits %q, want Prisoner's dilemma game and Games of strategy", h)
	}
	// Prisoner's dilemma game is a RELATED anchor of game-theory (Muse Ember, 2026-12-26): it counts at
	// half weight. Its IDF weight is ln(1+44/2)/ln(1+44) = 0.8237 (two of the 44 anchored topics list
	// it), so the hit weighs 0.4118.
	for _, h := range methodOf(t, gt).Anchor.Hits {
		if h.ID == "sh85106969" && (h.Role != "related" || h.Weight != 0.4118) {
			t.Errorf("game-theory's Prisoner's dilemma hit: role %q weight %v, want related 0.4118", h.Role, h.Weight)
		}
	}
	if h := hitIDs(methodOf(t, eoc)); !strings.Contains(h, "sh85032227") || !strings.Contains(h, "sh85106969") {
		t.Errorf("evolution-of-cooperation hits %q, want Cooperativeness and Prisoner's dilemma game", h)
	}
	if gt.Title != "Game theory" || gt.Kind != "builtin" || gt.State != "live" {
		t.Errorf("link view %+v", gt)
	}
	d := rg.add(t, testUser, `{"isbn":"9780670038305"}`)
	np, ni := linkFor(d, "neuroplasticity")
	if ni != 0 || np.Band != "strong" || hitIDs(methodOf(t, np)) != "sh85091160" {
		t.Fatalf("Doidge -> neuroplasticity: rank %d %+v (links %+v)", ni, np, d.Links)
	}
}

// A topic edited since the link was scored (its stamp differs) is re-scored when the book is read;
// a current one is not touched.
func TestBookLinksRemapWhenTopicChanged(t *testing.T) {
	rg := newBookRigP2(t)
	ax := rg.add(t, testUser, `{"isbn":"9780465005642"}`)
	ctx := context.Background()
	var before time.Time
	if err := rg.svc.pool.QueryRow(ctx, `SELECT mapped_at FROM rh.book_topic_links WHERE owner_id = $1 AND record_id = $2 AND topic_slug = 'game-theory'`, testUser, ax.ID).Scan(&before); err != nil {
		t.Fatal(err)
	}
	code, _ := rg.req(t, http.MethodGet, testUser, "/api/books/"+ax.ID, "")
	var same time.Time
	_ = rg.svc.pool.QueryRow(ctx, `SELECT mapped_at FROM rh.book_topic_links WHERE owner_id = $1 AND record_id = $2 AND topic_slug = 'game-theory'`, testUser, ax.ID).Scan(&same)
	if code != 200 || !same.Equal(before) {
		t.Fatalf("a current link was re-mapped on read (%d, %v -> %v)", code, before, same)
	}
	if _, err := rg.svc.pool.Exec(ctx, `UPDATE rh.book_topic_links SET topic_stamp = repeat('0', 64), band = 'weak' WHERE owner_id = $1 AND record_id = $2 AND topic_slug = 'game-theory'`, testUser, ax.ID); err != nil {
		t.Fatal(err)
	}
	code, raw := rg.req(t, http.MethodGet, testUser, "/api/books/"+ax.ID, "")
	var v BookView
	_ = json.Unmarshal([]byte(raw), &v)
	var stamp string
	_ = rg.svc.pool.QueryRow(ctx, `SELECT topic_stamp FROM rh.book_topic_links WHERE owner_id = $1 AND record_id = $2 AND topic_slug = 'game-theory'`, testUser, ax.ID).Scan(&stamp)
	gt, _ := linkFor(v, "game-theory")
	if code != 200 || stamp != rg.svc.xw.bySlug["game-theory"].stamp || gt.Band == "weak" {
		t.Fatalf("stale link not re-mapped: %d stamp %s band %s", code, stamp, gt.Band)
	}
}

// GET /api/books?topic=: only the owner's books with a strong or ambiguous link to that topic.
func TestBooksListByTopic(t *testing.T) {
	rg := newBookRigP2(t)
	ax := rg.add(t, testUser, `{"isbn":"9780465005642"}`)
	list := func(user, q string) (int, []BookShelfItem) {
		code, raw := rg.req(t, http.MethodGet, user, "/api/books"+q, "")
		var body struct {
			Books []BookShelfItem `json:"books"`
		}
		_ = json.Unmarshal([]byte(raw), &body)
		return code, body.Books
	}
	if code, b := list(testUser, "?topic=game-theory"); code != 200 || len(b) != 1 || b[0].ID != ax.ID || len(b[0].Links) == 0 || b[0].Links[0].Title == "" {
		t.Fatalf("game-theory shelf: %d %+v", code, b)
	}
	if code, b := list(testUser, ""); code != 200 || len(b) != 1 {
		t.Fatalf("whole shelf: %d %+v", code, b)
	}
	if code, b := list(testUser, "?topic=science-of-sleep"); code != 200 || len(b) != 0 {
		t.Fatalf("an unlinked topic lists %+v", b)
	}
	if code, b := list(testUserB, "?topic=game-theory"); code != 200 || len(b) != 0 {
		t.Fatalf("another owner sees %+v", b)
	}
	if code, _ := list(testUser, "?topic=Not%20A%20Slug"); code != 400 {
		t.Fatalf("bad topic: %d, want 400", code)
	}
}

func discover(t *testing.T, rg *bookRig, user, q string) (int, BookDiscovery, string) {
	t.Helper()
	code, raw := rg.req(t, http.MethodGet, user, "/api/books/discover?"+q, "")
	var d BookDiscovery
	_ = json.Unmarshal([]byte(raw), &d)
	return code, d, raw
}

// 🔴 P2 closing check: find_books(game-theory) on the recorded responses returns The Evolution of
// Cooperation with its anchor hits named. Two Open Library subject searches (one per CORE anchor:
// Prisoner's dilemma game is a related anchor of game-theory and is not searched), no other
// request; and a book already on the shelf is marked so.
func TestBooksDiscoverGameTheory(t *testing.T) {
	rg := newBookRigP2(t)
	code, d, raw := discover(t, rg, testUser, "topic=game-theory")
	if code != 200 || d.Method != "anchors" || len(d.Candidates) == 0 {
		t.Fatalf("discover: %d %s", code, raw)
	}
	var eoc *BookFind
	for i := range d.Candidates {
		if d.Candidates[i].OLWork == "OL2620286W" {
			eoc = &d.Candidates[i]
		}
	}
	if eoc == nil {
		t.Fatalf("The Evolution of Cooperation is not among %d candidates: %s", len(d.Candidates), raw)
	}
	ids := map[string]bool{}
	for _, a := range eoc.AnchorHits {
		ids[a.ID] = true
	}
	if !ids["sh85052941"] || !ids["sh85052971"] || ids["sh85106969"] || !strings.Contains(eoc.Reason, `subject heading "Game theory" (sh85052941)`) || eoc.OnShelf {
		t.Fatalf("EoC candidate %+v", *eoc)
	}
	t.Logf("find_books(game-theory): EoC rank %d of %d, hits %v", indexOfWork(d, "OL2620286W")+1, len(d.Candidates), eoc.AnchorHits)
	for _, c := range d.Candidates {
		if len(c.AnchorHits) == 0 || c.Reason == "" {
			t.Errorf("candidate %s %q has no anchor hit named", c.OLWork, c.Title)
		}
	}
	if n, all := rg.net.count("https://openlibrary.org/search.json"), len(rg.net.calls); n != 2 || all != 2 {
		t.Fatalf("%d searches, %d requests in all; want 2 and 2", n, all)
	}
	// On the shelf: the same discovery marks it.
	rg.add(t, testUser, `{"isbn":"9780465005642"}`)
	_, d, _ = discover(t, rg, testUser, "topic=game-theory")
	if i := indexOfWork(d, "OL2620286W"); i < 0 || !d.Candidates[i].OnShelf {
		t.Fatalf("after adding it, EoC on_shelf is not set: %+v", d.Candidates)
	}
	// ...for that owner only.
	_, d, _ = discover(t, rg, testUserB, "topic=game-theory")
	if i := indexOfWork(d, "OL2620286W"); i < 0 || d.Candidates[i].OnShelf {
		t.Fatal("another owner's shelf leaks into on_shelf")
	}
}

func indexOfWork(d BookDiscovery, w string) int {
	for i, c := range d.Candidates {
		if c.OLWork == w {
			return i
		}
	}
	return -1
}

// A topic marked none in the crosswalk searches by its title (recorded response) and keeps only
// candidates that share a word with the topic's title or glossary.
func TestBooksDiscoverTitleMethodForATopicWithoutAnchors(t *testing.T) {
	rg := newBookRigP2(t)
	code, d, raw := discover(t, rg, testUser, "topic=regression-to-the-mean&limit=5")
	if code != 200 || d.Method != "title" || len(d.Candidates) != 5 {
		t.Fatalf("discover: %d %s", code, raw)
	}
	if d.Candidates[0].Title != "Regression to the Mean" || !strings.Contains(strings.Join(d.Candidates[0].Matched, ","), "regression") {
		t.Fatalf("first candidate %+v", d.Candidates[0])
	}
	for _, c := range d.Candidates {
		if len(c.Matched) == 0 || len(c.AnchorHits) != 0 {
			t.Errorf("candidate %+v", c)
		}
	}
}

// A user module (no anchors) is discovered by its title and glossary; another owner cannot name it.
// The Open Library answer here is SYNTHETIC (served inline), not recorded: it tests the filter and
// the ranking, not the catalogue.
func TestBooksDiscoverUserModule(t *testing.T) {
	rg := newBookRigP2(t)
	if err := rg.svc.mods.Put(context.Background(), testUser, tideModule(t, "tide-pools", "Tide pools", "published", "# r")); err != nil {
		t.Fatal(err)
	}
	rg.net.serve(olSearchURL("Tide pools", false), 200, "application/json", `{"docs":[
		{"key":"/works/OL1W","title":"Car repair","subject":["Automobiles"],"edition_count":9},
		{"key":"/works/OL2W","title":"Swimming pools","subject":["Swimming"],"edition_count":3},
		{"key":"/works/OL3W","title":"Life in a tide pool","subject":["Intertidal ecology","Barnacles"],"edition_count":1,"lccn":["  2001012345"]},
		{"key":"/books/OL4M","title":"Not a work","subject":["Tide pools"]}]}`)
	code, d, raw := discover(t, rg, testUser, "topic=tide-pools")
	if code != 200 || d.Kind != "module" || d.Method != "title" || len(d.Candidates) != 2 {
		t.Fatalf("module discover: %d %s", code, raw)
	}
	if d.Candidates[0].OLWork != "OL3W" || d.Candidates[1].OLWork != "OL2W" || !d.Candidates[0].ChapterLevel {
		t.Fatalf("ranking %+v", d.Candidates)
	}
	before := len(rg.net.calls)
	if code, _, _ := discover(t, rg, testUserB, "topic=tide-pools"); code != 400 {
		t.Fatalf("another owner's module: %d, want 400", code)
	}
	for _, q := range []string{"topic=no-such-topic", "topic=", "topic=" + url.QueryEscape("<b>")} {
		if code, _, raw := discover(t, rg, testUser, q); code != 400 {
			t.Errorf("%s: %d %s, want 400", q, code, raw)
		}
	}
	if len(rg.net.calls) != before {
		t.Fatal("a refused discovery made a request")
	}
}

// Every search failing is a 502, not an empty list that reads as "no books exist".
func TestBooksDiscoverAllSearchesFailing(t *testing.T) {
	rg := newBookRigP2(t)
	for _, l := range rg.svc.xw.bySlug["game-theory"].anchors {
		u := olSearchURL(`subject:"`+l.Label+`"`, true)
		delete(rg.net.handlers, u)
		rg.net.serve(u, 500, "text/html", "oops")
	}
	if code, _, raw := discover(t, rg, testUser, "topic=game-theory"); code != 502 || !strings.Contains(raw, "every query") {
		t.Fatalf("%d %s, want 502", code, raw)
	}
}

// The P2 tools in the operator MCP, bound to one owner: find_books names the anchor hit, add_book
// returns links, get_book reads only that owner's books.
func TestBooksMCPTools(t *testing.T) {
	rg := newBookRigP2(t)
	idx := realStudyIndex(t)
	mods := &ownerModules{store: rg.svc.mods, owner: testUser}
	srv := newMCPServer(idx, mods, nil, nil, nil)
	registerBookTools(srv, library{idx: idx, mods: mods}, rg.svc, testUser)
	hs := httptest.NewServer(mcpHandler(mcpTestToken, srv))
	t.Cleanup(hs.Close)
	cs := mcpClient(t, hs.URL)
	var d BookDiscovery
	callJSON(t, cs, "find_books", map[string]any{"topic": "Game theory"}, &d)
	if indexOfWork(d, "OL2620286W") < 0 || d.Topic != "game-theory" {
		t.Fatalf("find_books: %+v", d)
	}
	var v BookView
	callJSON(t, cs, "add_book", map[string]any{"isbn": "9780465005642"}, &v)
	if _, i := linkFor(v, "game-theory"); i < 0 || v.Title != "The Evolution of Cooperation" {
		t.Fatalf("add_book: %+v", v.Links)
	}
	var got BookView
	callJSON(t, cs, "get_book", map[string]any{"book_id": v.ID}, &got)
	if got.ID != v.ID || len(got.Links) == 0 {
		t.Fatalf("get_book: %+v", got)
	}
	// testUserB's book is not the bound owner's.
	other := rg.add(t, testUserB, `{"isbn":"9780670038305"}`)
	if text, isErr := call(t, cs, "get_book", map[string]any{"book_id": other.ID}); !isErr || !strings.Contains(text, "no such book") {
		t.Fatalf("get_book of another owner's book: %v %s", isErr, text)
	}
}

// The migration's guards on rh.book_topic_links, with SQL that bypasses the store.
func TestBookTopicLinksMigrationChecks(t *testing.T) {
	rg := newBookRigP2(t)
	ax := rg.add(t, testUser, `{"isbn":"9780465005642"}`)
	ctx := context.Background()
	db, err := pgx.Connect(ctx, rg.db)
	if err != nil {
		t.Fatal(err)
	}
	defer db.Close(ctx)
	stamp := strings.Repeat("a", 64)
	ins := func(owner, slug, st string, score float64, band, method string) error {
		_, err := db.Exec(ctx, `INSERT INTO rh.book_topic_links (owner_id, record_id, topic_kind, topic_slug, topic_stamp, score, band, method)
			VALUES ($1, $2, 'builtin', $3, $4, $5, $6, $7::jsonb)`, owner, ax.ID, slug, st, score, band, method)
		return err
	}
	if err := ins(testUser, "probability", stamp, 0.1, "weak", `{}`); err != nil {
		t.Fatalf("a valid row: %v", err)
	}
	for name, err := range map[string]error{
		"score above 1":        ins(testUser, "power-laws", stamp, 1.5, "weak", `{}`),
		"unknown band":         ins(testUser, "power-laws", stamp, 0.1, "great", `{}`),
		"stamp not a sha256":   ins(testUser, "power-laws", "x", 0.1, "weak", `{}`),
		"method not an object": ins(testUser, "power-laws", stamp, 0.1, "weak", `[]`),
		"bad slug":             ins(testUser, "Power Laws", stamp, 0.1, "weak", `{}`),
		"not on that shelf":    ins(testUserB, "power-laws", stamp, 0.1, "weak", `{}`),
	} {
		if err == nil {
			t.Errorf("%s: accepted", name)
		}
	}
	// Removing the book from the shelf removes its links (FK cascade).
	if _, err := db.Exec(ctx, `DELETE FROM rh.user_books WHERE owner_id = $1 AND record_id = $2`, testUser, ax.ID); err != nil {
		t.Fatal(err)
	}
	var n int
	_ = db.QueryRow(ctx, `SELECT count(*) FROM rh.book_topic_links WHERE record_id = $1`, ax.ID).Scan(&n)
	if n != 0 {
		t.Fatalf("%d links outlived the shelf row", n)
	}
}

// Open Library's subject search is fuzzy: a book whose own subjects carry no anchor heading (here
// "Games of chance (Mathematics)" for subject:"Games of strategy (Mathematics)") is dropped, never
// listed as a game-theory book. SYNTHETIC answers (served inline) for the three anchor searches.
func TestBooksDiscoverDropsCandidatesWithoutAnAnchorHit(t *testing.T) {
	rg := newBookRigP2(t)
	bodies := []string{
		`{"docs":[{"key":"/works/OL10W","title":"Games of chance","subject":["Games of chance (Mathematics)","Probabilities"],"edition_count":40}]}`,
		`{"docs":[{"key":"/works/OL11W","title":"Strategy","subject":["Games of strategy (Mathematics) -- Problems, exercises, etc."],"edition_count":2}]}`,
		`{"docs":[]}`,
	}
	for i, a := range rg.svc.xw.bySlug["game-theory"].anchors {
		u := olSearchURL(`subject:"`+a.Label+`"`, true)
		delete(rg.net.handlers, u)
		rg.net.serve(u, 200, "application/json", bodies[i])
	}
	code, d, raw := discover(t, rg, testUser, "topic=game-theory")
	if code != 200 || len(d.Candidates) != 1 || d.Candidates[0].OLWork != "OL11W" || d.Candidates[0].AnchorHits[0].ID != "sh85052971" {
		t.Fatalf("want only OL11W (a subdivision of an anchor): %d %s", code, raw)
	}
}

// 🔴 Discovery searches and keeps candidates by CORE anchors only. For game-theory, the related
// anchor "Prisoner's dilemma game" is never searched (its URL is served here, so a request would be
// seen), and a candidate whose only anchor heading is that related one is dropped. mimetic-desire,
// whose anchors are all related, searches by its title instead. SYNTHETIC answers, served inline.
func TestBooksDiscoverIgnoresRelatedAnchors(t *testing.T) {
	rg := newBookRigP2(t)
	related := 0
	for _, a := range rg.svc.xw.bySlug["game-theory"].anchors {
		u := olSearchURL(`subject:"`+a.Label+`"`, true)
		delete(rg.net.handlers, u)
		if a.Role == anchorRelated {
			related++
		}
		rg.net.serve(u, 200, "application/json", `{"docs":[
			{"key":"/works/OL20W","title":"Dilemmas","subject":["Prisoner's dilemma game"],"edition_count":9},
			{"key":"/works/OL21W","title":"Games","subject":["Game theory"],"edition_count":1}]}`)
	}
	if related == 0 {
		t.Fatal("the fixture premise is gone: game-theory has no related anchor")
	}
	code, d, raw := discover(t, rg, testUser, "topic=game-theory")
	if code != 200 || len(d.Candidates) != 1 || d.Candidates[0].OLWork != "OL21W" {
		t.Fatalf("want only OL21W (a core heading): %d %s", code, raw)
	}
	for _, c := range rg.net.calls {
		if strings.Contains(c.URL.String(), "dilemma") {
			t.Fatalf("searched by a related anchor: %s", c.URL)
		}
	}
	rg.net.serve(olSearchURL("Mimetic desire", false), 200, "application/json", `{"docs":[{"key":"/works/OL22W","title":"Mimetic desire and rivalry","subject":["Imitation"],"edition_count":1}]}`)
	before := len(rg.net.calls)
	code, d, raw = discover(t, rg, testUser, "topic=mimetic-desire")
	if code != 200 || d.Method != "title" || len(d.Candidates) != 1 || len(d.Candidates[0].AnchorHits) != 0 {
		t.Fatalf("a topic with only related anchors: %d %s", code, raw)
	}
	for _, c := range rg.net.calls[before:] {
		if strings.Contains(c.URL.RawQuery, "q=subject") {
			t.Fatalf("searched a related anchor: %s", c.URL)
		}
	}
}
