package main

// Books, phase P1 (claudedocs/book-mapping-design.md §1 F2 steps 1-2, §2, §7 P1): resolve a book,
// put it on the owner's shelf, and build its record and sections from stored public sources.
//
//	POST /api/books/resolve  {isbn | title [+ author] | ol}   -> {"candidates": [...]}  (no writes)
//	POST /api/books          {isbn | ol, toc?, notes?}        -> BookView                (shelf + record)
//	GET  /api/books/{id}                                      -> BookView                (the owner's book)
//
// All behind requireUser + requireChatUser, as /api/modules; POSTs also need X-RH-Chat. A title is
// NEVER auto-picked: resolve lists up to 5 candidates and the operator adds one by its id.
//
// The shared cache (rh.book_records and the public rh.book_source_docs / rh.book_sections) is never
// read except through the caller's rh.user_books row: another owner's book is a 404, exactly like a
// book nobody has. Operator-pasted sections and documents carry owner_id and are read back only by
// that owner. NO LLM is called anywhere in this phase: every section is parsed from a stored
// document and must quote it (insertSections).

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"net/http"
	"net/url"
	"regexp"
	"strconv"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/ZacxDev/tangent/server/ground"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

const (
	bookCacheTTL        = 90 * 24 * time.Hour // design §3: refresh at most once every 90 days
	maxBooksPerOwner    = 500
	maxBookNotes        = 65536
	maxBookTOCPaste     = 65536
	maxBookDocBody      = 307200 // rh.book_source_docs.body CHECK
	maxBookSectionTitle = 1000
	maxBookCandidates   = 5
)

type bookService struct {
	pool   *pgxpool.Pool
	client *bookClient
	xw     *crosswalk   // booklinks.go; nil: books are kept but not linked to topics
	mods   *moduleStore // bookdiscover.go: the owner's published modules; nil: built-in topics only
	embed  *embedder    // bookembed.go (P3); nil: no embeddings, cells are scored lexically
	judge  *judger      // bookjudge.go (P4); nil: no judge (unclear cells stay unclear)
	// refresh (bookrefresh.go, P6): a view of a record older than bookCacheTTL refetches it in the
	// background, one at a time, spaced; never while the LoC breaker is open.
	refresh *bookRefresher
}

func newBookService(pool *pgxpool.Pool, client *bookClient) *bookService {
	return &bookService{pool: pool, client: client, refresh: newBookRefresher()}
}

// errBookInput: the request itself is wrong (400, message shown as is).
type errBookInput struct{ msg string }

func (e errBookInput) Error() string { return e.msg }

var errBookNotFound = errors.New("no such book")

// errSectionQuote: a parsed section whose quote is not in its document. The whole source is refused.
type errSectionQuote struct{ title string }

func (e errSectionQuote) Error() string {
	return fmt.Sprintf("section %q refused: its quote is not in its source document", e.title)
}

// ---------------------------------------------------------------- documents and the URL cache

type bookDoc struct {
	id          string // set once stored
	Source      string // openlibrary | loc_marc | loc_toc | crossref | operator
	URL         string
	Status      int
	ContentType string
	SHA256      string
	Body        []byte
	FetchedAt   time.Time
	Cached      bool
}

func (d *bookDoc) text() string { return docSearchText(d.ContentType, d.Body) }

// fetch returns url's document: from the shared cache when a 2xx copy younger than bookCacheTTL is
// stored (no network at all), else from the client. Only 2xx answers become documents.
func (s *bookService) fetch(ctx context.Context, source, rawURL, accept string) (*bookDoc, error) {
	d := &bookDoc{Source: source, URL: rawURL}
	err := s.pool.QueryRow(ctx, `SELECT http_status, COALESCE(content_type, ''), sha256, body, fetched_at FROM rh.book_source_docs
		WHERE url = $1 AND owner_id IS NULL AND source = $2 AND fetched_at > now() - $3::interval ORDER BY fetched_at DESC LIMIT 1`,
		rawURL, source, fmt.Sprintf("%d seconds", int(bookCacheTTL.Seconds()))).Scan(&d.Status, &d.ContentType, &d.SHA256, &d.Body, &d.FetchedAt)
	if err == nil {
		d.Cached = true
		return d, nil
	}
	if !errors.Is(err, pgx.ErrNoRows) {
		return nil, err
	}
	r, err := s.client.Get(ctx, rawURL, accept)
	if err != nil {
		return nil, err
	}
	if r.Status/100 != 2 {
		return nil, bookErrorf("%s answered HTTP %d", hostOf(rawURL), r.Status)
	}
	if strings.HasPrefix(source, "loc_") && locBadBody(r.Body) {
		return nil, bookErrorf("%s sent its \"No Connections Available\" page", hostOf(rawURL))
	}
	if len(r.Body) > maxBookDocBody {
		return nil, bookErrorf("%s sent %d bytes, more than the %d a source document may hold", hostOf(rawURL), len(r.Body), maxBookDocBody)
	}
	if !utf8.Valid(r.Body) || strings.ContainsRune(string(r.Body), 0) {
		return nil, bookErrorf("%s sent a body that is not UTF-8 text", hostOf(rawURL))
	}
	d.Status, d.ContentType, d.SHA256, d.Body, d.FetchedAt = r.Status, r.ContentType, r.SHA256, r.Body, r.FetchedAt
	return d, nil
}

func hostOf(raw string) string {
	if u, err := url.Parse(raw); err == nil {
		return u.Host
	}
	return "the source"
}

// ---------------------------------------------------------------- Open Library shapes

type olRef struct {
	Key string `json:"key"`
}

type olEditionDoc struct {
	Key         string              `json:"key"`
	Title       string              `json:"title"`
	Authors     []olRef             `json:"authors"`
	Works       []olRef             `json:"works"`
	ISBN13      []string            `json:"isbn_13"`
	ISBN10      []string            `json:"isbn_10"`
	LCCN        []string            `json:"lccn"`
	PublishDate string              `json:"publish_date"`
	Identifiers map[string][]string `json:"identifiers"`
}

type olWorkDoc struct {
	Key     string `json:"key"`
	Title   string `json:"title"`
	Authors []struct {
		Author olRef `json:"author"`
	} `json:"authors"`
	Subjects []string `json:"subjects"`
}

func olKey(path string) string { // "/books/OL1M" -> "OL1M"
	return path[strings.LastIndex(path, "/")+1:]
}

var (
	yearRE     = regexp.MustCompile(`\b(1[0-9]{3}|20[0-9]{2})\b`)
	olAuthorRE = regexp.MustCompile(`^OL[0-9]{1,12}A$`)
	wikidataRE = regexp.MustCompile(`^Q[0-9]{1,12}$`)
)

func publishYear(s string) int {
	if m := yearRE.FindAllString(s, -1); len(m) > 0 {
		n, _ := strconv.Atoi(m[len(m)-1])
		return n
	}
	return 0
}

func (e olEditionDoc) isbns() []string {
	seen := map[string]bool{}
	var out []string
	for _, s := range append(append([]string{}, e.ISBN13...), e.ISBN10...) {
		if n := normISBN(s); n != "" && !seen[n] {
			seen[n] = true
			out = append(out, n)
		}
	}
	return out
}

func (e olEditionDoc) lccns() []string {
	var out []string
	for _, s := range e.LCCN {
		if n := normLCCN(s); n != "" {
			out = append(out, n)
		}
	}
	return out
}

// ---------------------------------------------------------------- resolve (no writes)

type bookCandidate struct {
	OLEdition    string   `json:"ol_edition,omitempty"`
	OLWork       string   `json:"ol_work,omitempty"`
	Title        string   `json:"title"`
	Authors      []string `json:"authors"`
	Year         int      `json:"year,omitempty"`
	ISBN13       []string `json:"isbn13,omitempty"`
	LCCN         []string `json:"lccn,omitempty"`
	EditionCount int      `json:"edition_count,omitempty"`
}

type bookResolveRequest struct {
	ISBN   string `json:"isbn"`
	Title  string `json:"title"`
	Author string `json:"author"`
	OL     string `json:"ol"`
}

func (s *bookService) Resolve(ctx context.Context, req bookResolveRequest) ([]bookCandidate, error) {
	n := 0
	for _, v := range []string{req.ISBN, req.Title, req.OL} {
		if strings.TrimSpace(v) != "" {
			n++
		}
	}
	if n != 1 {
		return nil, errBookInput{"give exactly one of isbn, title (with an optional author) or ol"}
	}
	switch {
	case strings.TrimSpace(req.ISBN) != "":
		isbn := normISBN(req.ISBN)
		if isbn == "" {
			return nil, errBookInput{"isbn: not a valid ISBN-10 or ISBN-13 (checksum)"}
		}
		ed, _, err := s.editionByISBN(ctx, isbn)
		if err != nil {
			return nil, err
		}
		return []bookCandidate{s.editionCandidate(ctx, ed)}, nil
	case strings.TrimSpace(req.OL) != "":
		id := olID(req.OL)
		if id == "" {
			return nil, errBookInput{"ol: not an Open Library edition or work id (OL…M / OL…W) or URL"}
		}
		if olEditionRE.MatchString(id) {
			ed, _, err := s.edition(ctx, id)
			if err != nil {
				return nil, err
			}
			return []bookCandidate{s.editionCandidate(ctx, ed)}, nil
		}
		ed, _, err := s.pickEdition(ctx, id)
		if err != nil {
			return nil, err
		}
		return []bookCandidate{s.editionCandidate(ctx, ed)}, nil
	default:
		title := strings.TrimSpace(req.Title)
		if utf8.RuneCountInString(title) > 300 || utf8.RuneCountInString(req.Author) > 200 {
			return nil, errBookInput{"title or author is too long"}
		}
		q := url.Values{"title": {title}, "limit": {strconv.Itoa(maxBookCandidates)},
			"fields": {"key,title,author_name,first_publish_year,edition_count,cover_edition_key"}}
		if a := strings.TrimSpace(req.Author); a != "" {
			q.Set("author", a)
		}
		r, err := s.client.Get(ctx, "https://openlibrary.org/search.json?"+q.Encode(), "application/json")
		if err != nil {
			return nil, err
		}
		if r.Status != http.StatusOK {
			return nil, bookErrorf("Open Library search answered HTTP %d", r.Status)
		}
		var res struct {
			Docs []struct {
				Key        string   `json:"key"`
				Title      string   `json:"title"`
				AuthorName []string `json:"author_name"`
				Year       int      `json:"first_publish_year"`
				Editions   int      `json:"edition_count"`
				CoverEd    string   `json:"cover_edition_key"`
			} `json:"docs"`
		}
		if err := json.Unmarshal(r.Body, &res); err != nil {
			return nil, bookErrorf("Open Library search sent unreadable JSON")
		}
		out := []bookCandidate{}
		for _, d := range res.Docs {
			if len(out) == maxBookCandidates {
				break
			}
			if !olWorkRE.MatchString(olKey(d.Key)) {
				continue
			}
			authors := d.AuthorName
			if authors == nil {
				authors = []string{}
			}
			out = append(out, bookCandidate{OLWork: olKey(d.Key), Title: d.Title, Authors: authors, Year: d.Year, EditionCount: d.Editions})
		}
		return out, nil
	}
}

func (s *bookService) editionCandidate(ctx context.Context, ed olEditionDoc) bookCandidate {
	c := bookCandidate{OLEdition: olKey(ed.Key), Title: ed.Title, Year: publishYear(ed.PublishDate), ISBN13: ed.isbns(), LCCN: ed.lccns(), Authors: []string{}}
	if len(ed.Works) > 0 {
		c.OLWork = olKey(ed.Works[0].Key)
	}
	names, _ := s.authorNames(ctx, ed.Authors, nil)
	c.Authors = append(c.Authors, names...)
	return c
}

func (s *bookService) editionByISBN(ctx context.Context, isbn string) (olEditionDoc, *bookDoc, error) {
	return s.editionAt(ctx, "https://openlibrary.org/isbn/"+isbn+".json")
}

func (s *bookService) edition(ctx context.Context, key string) (olEditionDoc, *bookDoc, error) {
	return s.editionAt(ctx, "https://openlibrary.org/books/"+key+".json")
}

func (s *bookService) editionAt(ctx context.Context, u string) (olEditionDoc, *bookDoc, error) {
	var ed olEditionDoc
	d, err := s.fetch(ctx, "openlibrary", u, "application/json")
	if err != nil {
		return ed, nil, err
	}
	if json.Unmarshal(d.Body, &ed) != nil || !olEditionRE.MatchString(olKey(ed.Key)) || strings.TrimSpace(ed.Title) == "" {
		return ed, nil, bookErrorf("Open Library has no usable edition at %s", u)
	}
	return ed, d, nil
}

type olEditionsList struct {
	Entries []olEditionDoc `json:"entries"`
}

func (s *bookService) editions(ctx context.Context, work string) ([]olEditionDoc, *bookDoc, error) {
	d, err := s.fetch(ctx, "openlibrary", "https://openlibrary.org/works/"+work+"/editions.json?limit=50", "application/json")
	if err != nil {
		return nil, nil, err
	}
	var l olEditionsList
	if json.Unmarshal(d.Body, &l) != nil {
		return nil, nil, bookErrorf("Open Library sent an unreadable editions list for %s", work)
	}
	return l.Entries, d, nil
}

// pickEdition chooses a work's edition deterministically: one with an LCCN (it unlocks LoC), then one
// with an ISBN, then the first; ties keep Open Library's order.
func (s *bookService) pickEdition(ctx context.Context, work string) (olEditionDoc, *bookDoc, error) {
	eds, _, err := s.editions(ctx, work)
	if err != nil {
		return olEditionDoc{}, nil, err
	}
	best, bestScore := -1, -1
	for i, e := range eds {
		if !olEditionRE.MatchString(olKey(e.Key)) {
			continue
		}
		score := 0
		if len(e.lccns()) > 0 {
			score += 2
		}
		if len(e.isbns()) > 0 {
			score++
		}
		if score > bestScore {
			best, bestScore = i, score
		}
	}
	if best < 0 {
		return olEditionDoc{}, nil, bookErrorf("Open Library lists no editions for %s", work)
	}
	return s.edition(ctx, olKey(eds[best].Key))
}

// authorNames reads up to 3 authors' names; their documents are appended to docs (when non-nil).
func (s *bookService) authorNames(ctx context.Context, refs []olRef, docs *[]*bookDoc) ([]string, error) {
	var out []string
	for i, a := range refs {
		if i == 3 {
			break
		}
		k := olKey(a.Key)
		if !olAuthorRE.MatchString(k) {
			continue
		}
		d, err := s.fetch(ctx, "openlibrary", "https://openlibrary.org/authors/"+k+".json", "application/json")
		if err != nil {
			return out, err
		}
		var au struct {
			Name string `json:"name"`
		}
		if json.Unmarshal(d.Body, &au) == nil && strings.TrimSpace(au.Name) != "" {
			out = append(out, strings.TrimSpace(au.Name))
			if docs != nil {
				*docs = append(*docs, d)
			}
		}
	}
	return out, nil
}

// ---------------------------------------------------------------- enrichment (design §1 F2 step 2)

type bookSubject struct {
	Scheme string `json:"scheme"` // lcsh | lcc | ddc | ol
	Label  string `json:"label"`
	DocID  string `json:"doc_id,omitempty"`
	doc    *bookDoc
}

type enrichedBook struct {
	edition   olEditionDoc
	work      string
	title     string
	authors   []string
	year      int
	ids       map[string]any
	subjects  []bookSubject
	identity  string
	toc       string
	log       []string
	docs      []*bookDoc
	winner    *bookDoc
	sections  []bookSection
	candidate []sectionSource // every source that parsed, in precedence order (for the log)
	// lccnEdition: another edition of the work that HAS an LCCN but shares no ISBN with this one (so its
	// LCCN was not borrowed): the paperback-ISBN hint (lccnHint, design §18). "" when none was seen.
	// lccnUnknown: the editions list could not be read, so nobody looked: stored as NULL (not '', which
	// means "looked, none"), and the hint is looked for again on the next add.
	lccnEdition string
	lccnUnknown bool
	// failed: every source that was asked and did not answer usably (a fetch error, an open LoC
	// breaker, an unreadable answer). Such a source is simply missing from docs, so a caller that would
	// REPLACE a stored record with this one (bookrefresh.go) must not: the stored copy may hold it.
	failed []string
}

type sectionSource struct {
	doc      *bookDoc
	sections []bookSection
}

// marcURL: where the LoC MARC record is asked for. https lccn.loc.gov by default; the plain-HTTP SRU
// gateway only when BOOK_LOC_SRU_HTTP=1 (one breaker covers both, so there is no fallback between
// them: the first failure pauses every LoC call for an hour).
func (s *bookService) marcURL(lccn string) string {
	if s.client.plainSRU {
		return "http://lx2.loc.gov:210/lcdb?version=1.1&operation=searchRetrieve&query=bath.lccn=" + url.QueryEscape(lccn) + "&maximumRecords=1&recordSchema=marcxml"
	}
	return "https://lccn.loc.gov/" + lccn + "/marcxml"
}

func crossrefURL(isbn string) string {
	return "https://api.crossref.org/works?filter=isbn:" + isbn + ",type:book-chapter&rows=100&select=DOI,title,page,container-title,type"
}

// enrich builds a book from its edition: Open Library identity, LoC subjects and contents, Crossref
// chapters, and picks the sections by precedence. Network only; nothing is written.
func (s *bookService) enrich(ctx context.Context, ed olEditionDoc, edDoc *bookDoc) (*enrichedBook, error) {
	b := &enrichedBook{edition: ed, title: strings.TrimSpace(ed.Title), year: publishYear(ed.PublishDate), identity: "ok", docs: []*bookDoc{edDoc}}
	logf := func(format string, a ...any) { b.log = append(b.log, fmt.Sprintf(format, a...)) }
	fail := func(format string, a ...any) {
		logf(format, a...)
		b.failed = append(b.failed, fmt.Sprintf(format, a...))
	}
	var work olWorkDoc
	var workDoc *bookDoc
	if len(ed.Works) > 0 && olWorkRE.MatchString(olKey(ed.Works[0].Key)) {
		b.work = olKey(ed.Works[0].Key)
		if d, err := s.fetch(ctx, "openlibrary", "https://openlibrary.org/works/"+b.work+".json", "application/json"); err != nil {
			fail("openlibrary work: %v", err)
		} else if json.Unmarshal(d.Body, &work) == nil {
			b.docs, workDoc = append(b.docs, d), d
		}
	}
	refs := ed.Authors
	if len(refs) == 0 {
		for _, a := range work.Authors {
			refs = append(refs, a.Author)
		}
	}
	names, err := s.authorNames(ctx, refs, &b.docs)
	if err != nil {
		fail("openlibrary authors: %v", err)
	}
	b.authors = append([]string{}, names...)
	isbns, lccns := ed.isbns(), ed.lccns()
	olEditions := []string{olKey(ed.Key)}
	// An ISBN often resolves to an edition record without the LCCN that a sibling record for the SAME
	// ISBN carries (Doidge: OL7641445M has none, OL20946310M has 2006049224).
	if len(lccns) == 0 && b.work != "" && len(isbns) > 0 {
		if eds, d, err := s.editions(ctx, b.work); err != nil {
			fail("openlibrary editions: %v", err)
			b.lccnUnknown = true
		} else {
			mine := map[string]bool{}
			for _, i := range isbns {
				mine[i] = true
			}
			other := ""
			for _, e := range eds {
				shared := false
				for _, i := range e.isbns() {
					shared = shared || mine[i]
				}
				if len(e.lccns()) == 0 || olKey(e.Key) == olKey(ed.Key) {
					continue
				}
				if shared {
					lccns = e.lccns()
					olEditions = append(olEditions, olKey(e.Key))
					b.docs = append(b.docs, d)
					other = ""
					break
				}
				// 🔴 An edition sharing NO ISBN is another printing (Doidge's paperback 9780143113102 vs
				// the hardcover OL20946310M): its LCCN is never borrowed — its record may list another
				// TOC. Remember it for the hint only.
				if other == "" && olEditionRE.MatchString(olKey(e.Key)) {
					other = olKey(e.Key)
				}
			}
			if other != "" {
				b.lccnEdition = other
				logf("openlibrary editions: %s (another edition of this work, sharing no ISBN) has a Library of Congress record; its LCCN is not used for this edition", other)
			}
		}
	}
	b.ids = map[string]any{"isbn13": nonNil(isbns), "lccn": nonNil(lccns), "ol_editions": olEditions}
	if w := ed.Identifiers["wikidata"]; len(w) > 0 && wikidataRE.MatchString(w[0]) {
		b.ids["wikidata"] = w[0]
	}
	if b.work != "" {
		b.ids["ol_work"] = b.work
	}
	for i, subj := range work.Subjects {
		if i == 50 {
			break
		}
		if t := strings.TrimSpace(subj); t != "" && utf8.RuneCountInString(t) <= 200 {
			b.subjects = append(b.subjects, bookSubject{Scheme: "ol", Label: t, doc: workDoc})
		}
	}
	firstAuthor := ""
	if len(b.authors) > 0 {
		firstAuthor = b.authors[0]
	}
	locPending := false

	// 1. Crossref book-chapter records.
	if len(isbns) > 0 {
		if d, err := s.fetch(ctx, "crossref", crossrefURL(isbns[0]), "application/json"); err != nil {
			fail("crossref: %v", err)
		} else if items, ok := crossrefItems(d.Body); !ok {
			fail("crossref: unreadable response")
		} else if len(items) > 0 {
			match := true
			for _, it := range items {
				if len(it.ContainerTitle) == 0 || titleJaccard(b.title, it.ContainerTitle[0]) < identityMinJaccard {
					match = false
				}
			}
			b.docs = append(b.docs, d)
			if !match {
				b.identity = "conflict"
				logf("crossref: identity conflict (a chapter's book title does not match %q); source excluded", b.title)
			} else {
				b.candidate = append(b.candidate, sectionSource{d, parseCrossrefChapters(d.Body)})
			}
		} else {
			b.docs = append(b.docs, d) // an empty answer is cached too: no re-ask for 90 days
		}
	}
	// 2-3. LoC: the MARC record (subjects, class, 505 note, 856 TOC link), then the catdir TOC page.
	var tocLink string
	if len(lccns) > 0 {
		d, err := s.fetch(ctx, "loc_marc", s.marcURL(lccns[0]), "application/xml")
		var rec marcRecord
		ok := false
		switch {
		case errors.Is(err, errLoCBreakerOpen):
			locPending = true
			fail("loc: %v", err)
		case err != nil:
			locPending = true
			fail("loc marc: %v", err)
		default:
			rec, ok = parseMARC(d.Body)
			if !ok {
				fail("loc marc: no MARC record in the response")
				ok = false
			}
		}
		if ok {
			b.docs = append(b.docs, d)
			if !sameBook(b.title, firstAuthor, rec.Title, rec.Author) {
				b.identity = "conflict"
				logf("loc marc: identity conflict (%q / %q does not match %q / %q); source excluded", rec.Title, rec.Author, b.title, firstAuthor)
			} else {
				for _, sub := range rec.Subjects {
					b.subjects = append(b.subjects, bookSubject{Scheme: "lcsh", Label: sub, doc: d})
				}
				if rec.LCC != "" {
					b.subjects = append(b.subjects, bookSubject{Scheme: "lcc", Label: rec.LCC, doc: d})
				}
				if rec.DDC != "" {
					b.subjects = append(b.subjects, bookSubject{Scheme: "ddc", Label: rec.DDC, doc: d})
				}
				if secs := parse505(rec); len(secs) > 0 {
					b.candidate = append(b.candidate, sectionSource{d, secs})
				}
				for _, l := range rec.Links {
					if u := catdirTOCURL(l); u != "" {
						tocLink = u
						break
					}
				}
			}
		}
	}
	if tocLink != "" && !b.hasWinner() {
		switch d, err := s.fetch(ctx, "loc_toc", tocLink, "text/html"); {
		case err != nil:
			locPending = true
			fail("loc toc: %v", err)
		default:
			b.docs = append(b.docs, d)
			b.candidate = append(b.candidate, sectionSource{d, parseCatdirTOC(d.Body)})
		}
	}
	// 4. Open Library's own table_of_contents (rarely filled; design §3).
	if secs := parseOLTOC(edDoc.Body); len(secs) > 0 {
		b.candidate = append(b.candidate, sectionSource{edDoc, secs})
	}
	for _, c := range b.candidate {
		if countChapters(c.sections) >= minBookChapters {
			b.winner, b.sections = c.doc, c.sections
			break
		}
		logf("%s: %d chapter rows (fewer than %d); not used", c.doc.Source, countChapters(c.sections), minBookChapters)
	}
	switch {
	case b.winner != nil:
		b.toc = "ok"
	case locPending:
		b.toc = "pending" // LoC was not reached: the next add tries again
	default:
		b.toc = "unavailable"
	}
	return b, nil
}

func (b *enrichedBook) hasWinner() bool {
	for _, c := range b.candidate {
		if countChapters(c.sections) >= minBookChapters {
			return true
		}
	}
	return false
}

func nonNil(s []string) []string {
	if s == nil {
		return []string{}
	}
	return s
}

// ---------------------------------------------------------------- store

// insertDoc stores one document for a record (owner "" = public) and sets d.id.
func insertDoc(ctx context.Context, tx pgx.Tx, recordID, owner string, d *bookDoc) error {
	var ownerArg any
	if owner != "" {
		ownerArg = owner
	}
	fetched := d.FetchedAt
	if fetched.IsZero() {
		fetched = time.Now().UTC()
	}
	return tx.QueryRow(ctx, `INSERT INTO rh.book_source_docs (record_id, source, url, http_status, content_type, sha256, body, owner_id, fetched_at)
		VALUES ($1, $2, $3, NULLIF($4, 0), NULLIF($5, ''), $6, $7, $8, $9) RETURNING id::text`,
		recordID, d.Source, d.URL, d.Status, d.ContentType, d.SHA256, string(d.Body), ownerArg, fetched).Scan(&d.id)
}

// insertSections stores a source's sections. 🔴 The gate: every section's quote must appear in its
// document (ground.QuoteIn, the claims gate's own normalisation, against docSearchText of the STORED body).
// One failing section refuses the whole source. No other code path writes rh.book_sections.
func insertSections(ctx context.Context, tx pgx.Tx, recordID, owner string, d *bookDoc, secs []bookSection) error {
	if d.id == "" {
		return fmt.Errorf("insertSections: document not stored")
	}
	text := d.text()
	for _, s := range secs {
		if !ground.QuoteIn(s.Quote, text) {
			return errSectionQuote{s.Title}
		}
		if utf8.RuneCountInString(s.Title) > maxBookSectionTitle || utf8.RuneCountInString(s.Quote) > 2000 ||
			utf8.RuneCountInString(s.Label) > 64 || utf8.RuneCountInString(s.Pages) > 64 || s.Level < 0 || s.Level > 9 {
			return errSectionQuote{s.Title}
		}
	}
	var ownerArg any
	if owner != "" {
		ownerArg = owner
	}
	for i, s := range secs {
		if _, err := tx.Exec(ctx, `INSERT INTO rh.book_sections (record_id, owner_id, ord, level, label, title, pages, kind, doc_id, quote)
			VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`, recordID, ownerArg, i, s.Level, s.Label, s.Title, s.Pages, s.Kind, d.id, s.Quote); err != nil {
			return err
		}
	}
	return nil
}

// saveRecord writes an enriched book as the public record for its edition: the record row, its
// documents and its sections, replacing what an older enrichment stored. Returns the record id.
func (s *bookService) saveRecord(ctx context.Context, b *enrichedBook) (string, error) {
	var id string
	err := pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		ed := olKey(b.edition.Key)
		if _, err := tx.Exec(ctx, `SELECT pg_advisory_xact_lock(hashtext('rh-book:' || $1))`, ed); err != nil {
			return err
		}
		authors, _ := json.Marshal(nonNil(b.authors))
		ids, _ := json.Marshal(b.ids)
		logJSON, _ := json.Marshal(nonNil(b.log))
		var year any
		if b.year > 0 {
			year = b.year
		}
		var work any
		if b.work != "" {
			work = b.work
		}
		title := b.title
		if utf8.RuneCountInString(title) > 500 {
			title = string([]rune(title)[:500])
		}
		var lccnEdition any = b.lccnEdition // "" = looked, none (migration 012)
		if b.lccnUnknown {
			lccnEdition = nil // not looked: the editions list failed
		}
		if err := tx.QueryRow(ctx, `INSERT INTO rh.book_records (ol_edition, ol_work, title, authors, year, ids, identity, toc, enrich_log, lccn_edition, refreshed_at)
			VALUES ($1, $2, $3, $4::jsonb, $5, $6::jsonb, $7, $8, $9::jsonb, $10, now())
			ON CONFLICT (ol_edition) DO UPDATE SET ol_work = EXCLUDED.ol_work, title = EXCLUDED.title, authors = EXCLUDED.authors,
			  year = EXCLUDED.year, ids = EXCLUDED.ids, identity = EXCLUDED.identity, toc = EXCLUDED.toc,
			  enrich_log = EXCLUDED.enrich_log, lccn_edition = EXCLUDED.lccn_edition, refreshed_at = now()
			RETURNING id::text`, ed, work, title, string(authors), year, string(ids), b.identity, b.toc, string(logJSON), lccnEdition).Scan(&id); err != nil {
			return err
		}
		// Re-enrichment replaces the public evidence (sections cascade with their documents).
		if _, err := tx.Exec(ctx, `DELETE FROM rh.book_source_docs WHERE record_id = $1 AND owner_id IS NULL`, id); err != nil {
			return err
		}
		seen := map[*bookDoc]bool{}
		for _, d := range b.docs {
			if seen[d] {
				continue
			}
			seen[d] = true
			if err := insertDoc(ctx, tx, id, "", d); err != nil {
				return err
			}
		}
		subjects := make([]bookSubject, 0, len(b.subjects))
		for _, sj := range b.subjects {
			if sj.doc != nil {
				sj.DocID = sj.doc.id
			}
			subjects = append(subjects, sj)
		}
		sj, _ := json.Marshal(subjects)
		if _, err := tx.Exec(ctx, `UPDATE rh.book_records SET subjects = $2::jsonb WHERE id = $1`, id, string(sj)); err != nil {
			return err
		}
		if b.winner != nil {
			if err := insertSections(ctx, tx, id, "", b.winner, b.sections); err != nil {
				return err
			}
		}
		return nil
	})
	var sq errSectionQuote
	if errors.As(err, &sq) {
		// A parser produced a quote its document does not hold: store the book without sections
		// rather than any unsourced row (and say so).
		log.Printf("books: %v (edition %s)", err, olKey(b.edition.Key))
		b.winner, b.sections, b.toc = nil, nil, "unavailable"
		b.log = append(b.log, err.Error())
		return s.saveRecord(ctx, b)
	}
	return id, err
}

type bookAddRequest struct {
	ISBN  string `json:"isbn"`
	OL    string `json:"ol"`
	TOC   string `json:"toc"`
	Notes string `json:"notes"`
}

// Add puts a book on owner's shelf, building (or refreshing) its shared record first.
func (s *bookService) Add(ctx context.Context, owner string, req bookAddRequest) (string, error) {
	if !uuidRE.MatchString(owner) {
		return "", errBookInput{"owner is not a user id"}
	}
	if (strings.TrimSpace(req.ISBN) == "") == (strings.TrimSpace(req.OL) == "") {
		return "", errBookInput{"give exactly one of isbn or ol (a title is resolved first, then added by its ol id)"}
	}
	if len(req.Notes) > maxBookNotes || !utf8.ValidString(req.Notes) || strings.ContainsRune(req.Notes, 0) {
		return "", errBookInput{fmt.Sprintf("notes must be UTF-8 text of at most %d bytes", maxBookNotes)}
	}
	if len(req.TOC) > maxBookTOCPaste || !utf8.ValidString(req.TOC) || strings.ContainsRune(req.TOC, 0) {
		return "", errBookInput{fmt.Sprintf("toc must be UTF-8 text of at most %d bytes", maxBookTOCPaste)}
	}
	var pasted []bookSection
	if strings.TrimSpace(req.TOC) != "" {
		pasted = parseOperatorTOC(req.TOC)
		if countChapters(pasted) < minBookChapters {
			return "", errBookInput{fmt.Sprintf("toc: %d chapter lines found; a table of contents needs at least %d", countChapters(pasted), minBookChapters)}
		}
	}
	var n int
	var onShelf bool
	if err := s.pool.QueryRow(ctx, `SELECT count(*) FROM rh.user_books WHERE owner_id = $1`, owner).Scan(&n); err != nil {
		return "", err
	}
	var (
		ed    olEditionDoc
		edDoc *bookDoc
		err   error
	)
	switch {
	case strings.TrimSpace(req.ISBN) != "":
		isbn := normISBN(req.ISBN)
		if isbn == "" {
			return "", errBookInput{"isbn: not a valid ISBN-10 or ISBN-13 (checksum)"}
		}
		ed, edDoc, err = s.editionByISBN(ctx, isbn)
	default:
		id := olID(req.OL)
		switch {
		case olEditionRE.MatchString(id):
			ed, edDoc, err = s.edition(ctx, id)
		case olWorkRE.MatchString(id):
			ed, edDoc, err = s.pickEdition(ctx, id)
		default:
			return "", errBookInput{"ol: not an Open Library edition or work id (OL…M / OL…W) or URL"}
		}
	}
	if err != nil {
		return "", err
	}
	edKey := olKey(ed.Key)
	var recordID, toc string
	var refreshed time.Time
	var lccnLooked bool
	err = s.pool.QueryRow(ctx, `SELECT r.id::text, r.toc, r.refreshed_at, EXISTS (SELECT 1 FROM rh.user_books u WHERE u.owner_id = $2 AND u.record_id = r.id),
			r.lccn_edition IS NOT NULL
		FROM rh.book_records r WHERE r.ol_edition = $1`, edKey, owner).Scan(&recordID, &toc, &refreshed, &onShelf, &lccnLooked)
	if err != nil && !errors.Is(err, pgx.ErrNoRows) {
		return "", err
	}
	if !onShelf && n >= maxBooksPerOwner {
		return "", errBookInput{fmt.Sprintf("a shelf holds at most %d books", maxBooksPerOwner)}
	}
	// A record with no chapter list enriched before migration 012 never looked for another edition with a
	// Library of Congress record (lccn_edition NULL): enrich it once more, so its hint can appear (§18).
	stale := recordID == "" || toc == "pending" || time.Since(refreshed) > bookCacheTTL
	hintOnly := !stale && toc == "unavailable" && !lccnLooked
	if stale || hintOnly {
		b, err := s.enrich(ctx, ed, edDoc)
		if err != nil {
			return "", err
		}
		switch {
		case hintOnly && len(b.failed) > 0:
			// Re-enriched only to look for the hint: as a refresh (bookrefresh.go), a fetch in which any
			// source failed never replaces the stored record; the next add looks again.
			log.Printf("books: record %s kept: %d source(s) failed while looking for the LCCN hint (%s)", recordID, len(b.failed), strings.Join(b.failed, "; "))
		default:
			if recordID, err = s.saveRecord(ctx, b); err != nil {
				return "", err
			}
		}
	}
	err = pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		if _, err := tx.Exec(ctx, `INSERT INTO rh.user_books (owner_id, record_id, notes) VALUES ($1, $2, $3)
			ON CONFLICT (owner_id, record_id) DO UPDATE SET notes = CASE WHEN $3 = '' THEN rh.user_books.notes ELSE EXCLUDED.notes END`,
			owner, recordID, req.Notes); err != nil {
			return err
		}
		if pasted == nil {
			return nil
		}
		// The owner's paste replaces their previous one (its sections cascade with the document).
		if _, err := tx.Exec(ctx, `DELETE FROM rh.book_source_docs WHERE record_id = $1 AND owner_id = $2`, recordID, owner); err != nil {
			return err
		}
		sum := sha256.Sum256([]byte(req.TOC))
		d := &bookDoc{Source: "operator", URL: "operator:paste:" + hex.EncodeToString(sum[:8]), ContentType: "text/plain",
			SHA256: hex.EncodeToString(sum[:]), Body: []byte(req.TOC)}
		if err := insertDoc(ctx, tx, recordID, owner, d); err != nil {
			return err
		}
		return insertSections(ctx, tx, recordID, owner, d, pasted)
	})
	if err != nil {
		return "", err
	}
	// (Re)link the book to the topics and the owner's modules, and rebuild its gap matrices
	// (booklinks.go, bookgaps.go). Adding is a write: what is not cached may be embedded, billed to a
	// book job capped at BOOK_JOB_CAP_USD (bookembed.go). Never to a module build.
	return recordID, s.mapBook(ctx, owner, recordID, true)
}

// ---------------------------------------------------------------- read

type BookSectionView struct {
	Ord    int    `json:"ord"`
	Level  int    `json:"level"`
	Label  string `json:"label"`
	Title  string `json:"title"`
	Pages  string `json:"pages"`
	Kind   string `json:"kind"`
	Origin string `json:"origin"` // "source" (a public document) | "operator" (the owner's paste)
	Source string `json:"source"`
	URL    string `json:"url,omitempty"`
	Quote  string `json:"quote"`
}

type BookSourceView struct {
	Source    string    `json:"source"`
	URL       string    `json:"url,omitempty"`
	Status    int       `json:"http_status"`
	SHA256    string    `json:"sha256"`
	FetchedAt time.Time `json:"fetched_at"`
}

type BookView struct {
	ID          string            `json:"id"`
	OLEdition   string            `json:"ol_edition"`
	OLWork      string            `json:"ol_work,omitempty"`
	Title       string            `json:"title"`
	Authors     json.RawMessage   `json:"authors"`
	Year        *int              `json:"year"`
	IDs         json.RawMessage   `json:"ids"`
	Subjects    json.RawMessage   `json:"subjects"`
	Identity    string            `json:"identity"`
	TOC         string            `json:"toc"`
	EnrichLog   json.RawMessage   `json:"enrich_log"`
	RefreshedAt time.Time         `json:"refreshed_at"`
	Status      string            `json:"status"`
	Notes       string            `json:"notes"`
	AddedAt     time.Time         `json:"added_at"`
	Sections    []BookSectionView `json:"sections"`
	Sources     []BookSourceView  `json:"sources"`
	Links       []BookLinkView    `json:"links"` // P2: topic links, best first (booklinks.go); P3: live first, then gone
	// P3 (bookgaps.go): each matrix in a line, the chapters no live link covers, and the book jobs
	// (embedding spend) behind them.
	Gaps       []BookGapSummary       `json:"gaps"`
	Candidates []BookCandidateSection `json:"candidates"`
	Jobs       []BookJobView          `json:"jobs"`
	// P6: the catalogues the shown data came from, and the line to print (bookAttribution).
	Attribution BookAttribution `json:"attribution"`
	// Hint: what the operator can do for a better record (lccnHint), or absent.
	Hint string `json:"hint,omitempty"`
}

// lccnHint (design §18): a record with no chapter list ("unavailable") whose work has ANOTHER edition
// with a Library of Congress record (lccn_edition: one sharing no ISBN, so its LCCN was not borrowed)
// gets one line telling the operator to add the work instead — pickEdition then prefers the LCCN edition.
//
// None when the owner pasted their own chapter list: they already have chapters to map.
func lccnHint(toc string, work, lccnEdition *string, pasted bool) string {
	if pasted || toc != "unavailable" || work == nil || *work == "" || lccnEdition == nil || *lccnEdition == "" {
		return ""
	}
	return "This work has an edition with a Library of Congress record; add it with ol=" + *work + " for chapters."
}

// Get is one of owner's books. Not on their shelf = errBookNotFound, like a book nobody has.
func (s *bookService) Get(ctx context.Context, owner, id string) (BookView, error) {
	var v BookView
	if !uuidRE.MatchString(id) {
		return v, errBookNotFound
	}
	var work, lccnEdition *string
	var pasted bool
	var authors, ids, subjects, logJSON []byte
	err := s.pool.QueryRow(ctx, `SELECT r.id::text, r.ol_edition, r.ol_work, r.title, r.authors, r.year, r.ids, r.subjects, r.identity, r.toc,
			r.enrich_log, r.refreshed_at, u.status, u.notes, u.added_at, r.lccn_edition,
			EXISTS (SELECT 1 FROM rh.book_sections s WHERE s.record_id = r.id AND s.owner_id = u.owner_id)
		FROM rh.user_books u JOIN rh.book_records r ON r.id = u.record_id
		WHERE u.owner_id = $1 AND u.record_id = $2`, owner, id).
		Scan(&v.ID, &v.OLEdition, &work, &v.Title, &authors, &v.Year, &ids, &subjects, &v.Identity, &v.TOC, &logJSON, &v.RefreshedAt, &v.Status, &v.Notes, &v.AddedAt, &lccnEdition, &pasted)
	if errors.Is(err, pgx.ErrNoRows) {
		return v, errBookNotFound
	}
	if err != nil {
		return v, err
	}
	if work != nil {
		v.OLWork = *work
	}
	v.Hint = lccnHint(v.TOC, work, lccnEdition, pasted)
	v.Authors, v.IDs, v.Subjects, v.EnrichLog = authors, ids, subjects, logJSON
	s.refreshIfStale(v.ID, v.RefreshedAt) // P6: in the background; this view answers with what is stored
	rows, err := s.pool.Query(ctx, `SELECT s.ord, s.level, s.label, s.title, s.pages, s.kind, s.owner_id IS NOT NULL, d.source, d.url, s.quote
		FROM rh.book_sections s JOIN rh.book_source_docs d ON d.id = s.doc_id
		WHERE s.record_id = $1 AND (s.owner_id IS NULL OR s.owner_id = $2)
		ORDER BY (s.owner_id IS NOT NULL), s.ord`, id, owner)
	if err != nil {
		return v, err
	}
	v.Sections = []BookSectionView{}
	for rows.Next() {
		var sv BookSectionView
		var op bool
		if err := rows.Scan(&sv.Ord, &sv.Level, &sv.Label, &sv.Title, &sv.Pages, &sv.Kind, &op, &sv.Source, &sv.URL, &sv.Quote); err != nil {
			rows.Close()
			return v, err
		}
		sv.Origin = "source"
		if op {
			sv.Origin, sv.URL = "operator", ""
		}
		v.Sections = append(v.Sections, sv)
	}
	rows.Close()
	if err := rows.Err(); err != nil {
		return v, err
	}
	rows, err = s.pool.Query(ctx, `SELECT source, url, COALESCE(http_status, 0), sha256, fetched_at FROM rh.book_source_docs
		WHERE record_id = $1 AND (owner_id IS NULL OR owner_id = $2) ORDER BY fetched_at, source, url`, id, owner)
	if err != nil {
		return v, err
	}
	defer rows.Close()
	v.Sources = []BookSourceView{}
	for rows.Next() {
		var sv BookSourceView
		if err := rows.Scan(&sv.Source, &sv.URL, &sv.Status, &sv.SHA256, &sv.FetchedAt); err != nil {
			return v, err
		}
		if sv.Source == "operator" {
			sv.URL = ""
		}
		v.Sources = append(v.Sources, sv)
	}
	if err := rows.Err(); err != nil {
		return v, err
	}
	rows.Close()
	if v.Links, err = s.links(ctx, owner, id); err != nil {
		return v, err
	}
	g, err := s.gaps(ctx, owner, id, "", "")
	if err != nil {
		return v, err
	}
	v.Gaps = gapSummaries(g)
	if v.Candidates, err = s.candidates(ctx, owner, id); err != nil {
		return v, err
	}
	if v.Jobs, err = bookJobs(ctx, s.pool, owner, id); err != nil {
		return v, err
	}
	if v.Jobs == nil {
		v.Jobs = []BookJobView{}
	}
	if v.Attribution, err = bookAttribution(ctx, s.pool, id); err != nil {
		return v, err
	}
	return v, nil
}

// ---------------------------------------------------------------- attribution (P6)

// BookAttribution names the catalogues a book's shown data came from (design §3 "Display", §7 P6), in a
// fixed order, and the line the UI prints: "Data: Open Library, Library of Congress".
type BookAttribution struct {
	Sources []string `json:"sources"`
	Line    string   `json:"line"`
}

// attributionOrder: every catalogue the book client can read, by its rh.book_source_docs.source values.
var attributionOrder = []struct {
	name    string
	sources []string
}{
	{"Open Library", []string{"openlibrary"}},
	{"Library of Congress", []string{"loc_marc", "loc_toc", "loc_desc"}},
	{"Crossref", []string{"crossref"}},
	{"Wikidata", []string{"wikidata"}},
}

// attributionOf: the catalogues USED, from the public documents behind what is shown: Open Library (the
// identity: title, authors, ids) and any source a stored section or subject heading was taken from. A
// source that was asked but gave nothing shown (an empty Crossref answer, a record excluded by the
// identity check) is not credited; neither is the operator's own paste.
func attributionOf(used map[string]bool) BookAttribution {
	a := BookAttribution{Sources: []string{}}
	for _, o := range attributionOrder {
		for _, src := range o.sources {
			if used[src] {
				a.Sources = append(a.Sources, o.name)
				break
			}
		}
	}
	if len(a.Sources) > 0 {
		a.Line = "Data: " + strings.Join(a.Sources, ", ")
	}
	return a
}

// bookAttribution reads which public documents of a record back what is shown.
func bookAttribution(ctx context.Context, q pgxQuerier, recordID string) (BookAttribution, error) {
	rows, err := q.Query(ctx, `SELECT DISTINCT d.source FROM rh.book_source_docs d
		WHERE d.record_id = $1 AND d.owner_id IS NULL AND (d.source = 'openlibrary'
		  OR EXISTS (SELECT 1 FROM rh.book_sections s WHERE s.doc_id = d.id AND s.owner_id IS NULL)
		  OR d.id::text IN (SELECT e->>'doc_id' FROM rh.book_records r, jsonb_array_elements(r.subjects) e WHERE r.id = $1))`, recordID)
	if err != nil {
		return BookAttribution{}, err
	}
	srcs, err := pgx.CollectRows(rows, pgx.RowTo[string])
	if err != nil {
		return BookAttribution{}, err
	}
	used := map[string]bool{}
	for _, s := range srcs {
		used[s] = true
	}
	return attributionOf(used), nil
}

// ---------------------------------------------------------------- handlers

func (a *app) booksAvailable(w http.ResponseWriter) bool {
	if a.books == nil {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "books are not configured on this server"})
		return false
	}
	return true
}

// bookError writes err as the HTTP answer. Fetch failures are a 502 with their (safe) message.
func bookError(w http.ResponseWriter, r *http.Request, err error) {
	var in errBookInput
	var fe *bookFetchError
	switch {
	case errors.As(err, &in):
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": in.msg})
	case errors.Is(err, errBookNotFound):
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "no such book"})
	case errors.Is(err, errLoCBreakerOpen), errors.As(err, &fe):
		writeJSON(w, http.StatusBadGateway, map[string]string{"error": err.Error()})
	case errors.Is(err, context.DeadlineExceeded):
		writeJSON(w, http.StatusGatewayTimeout, map[string]string{"error": "the catalogues did not answer in time; try again"})
	default:
		log.Printf("books %s %s: %v", r.Method, r.URL.Path, err)
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "could not process the book"})
	}
}

func decodeBookBody(w http.ResponseWriter, r *http.Request, v any) bool {
	dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 160<<10))
	dec.DisallowUnknownFields()
	if err := dec.Decode(v); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "body must be a JSON object with the documented fields"})
		return false
	}
	return true
}

func (a *app) booksResolve(w http.ResponseWriter, r *http.Request) {
	if !a.booksAvailable(w) {
		return
	}
	var req bookResolveRequest
	if !decodeBookBody(w, r, &req) {
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 60*time.Second)
	defer cancel()
	c, err := a.books.Resolve(ctx, req)
	if err != nil {
		bookError(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"candidates": c})
}

func (a *app) booksAdd(w http.ResponseWriter, r *http.Request) {
	if !a.booksAvailable(w) {
		return
	}
	var req bookAddRequest
	if !decodeBookBody(w, r, &req) {
		return
	}
	u := userFrom(r)
	// LoC calls are spaced 6 s apart and Crossref answered in 5-12 s when measured.
	ctx, cancel := context.WithTimeout(r.Context(), 120*time.Second)
	defer cancel()
	id, err := a.books.Add(ctx, u.ID, req)
	if err != nil {
		bookError(w, r, err)
		return
	}
	v, err := a.books.Get(ctx, u.ID, id)
	if err != nil {
		bookError(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, v)
}

func (a *app) bookGet(w http.ResponseWriter, r *http.Request) {
	if !a.booksAvailable(w) {
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 10*time.Second)
	defer cancel()
	v, err := a.books.Get(ctx, userFrom(r).ID, r.PathValue("id"))
	if err != nil {
		bookError(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, v)
}
