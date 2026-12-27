package main

// Books, phase P5 (claudedocs/book-mapping-design.md §4 step 7, §5.1, §7 P5, §16): missing-module
// candidates merged across the owner's books, and the book SEED a studio build starts from.
//
// Candidates (rh.book_module_candidates, migration 010), rebuilt for a book every time it is mapped
// (writeMap → writeCandidates, same transaction, $0, no model):
//
//	uncovered chapter  a chapter whose every cell, in every live link (built-in topics and the owner's
//	                   modules), is `none` (an `ambiguous` cell is not uncovered: the judge may cover it)
//	unanchored heading one of the record's own LCSH headings that is no crosswalk anchor (core or
//	                   related) of any topic
//
//	key / label        an unanchored heading → 'lcsh:<normalised heading>', the heading verbatim. An
//	                   uncovered chapter joins the unanchored heading it shares the most words with, at
//	                   least minSharedWords (the first such heading on a tie); with none, it is its own
//	                   'label:<normalised title>',
//	                   the chapter title verbatim. 🔴 Never a model's words: every label is a string the
//	                   catalogue record or the chapter list holds.
//	support            [{record_id, section_ids}], one entry per book: two books carrying the same
//	                   heading are ONE candidate with support 2.
//
// Statuses: open | dismissed (POST /api/books/candidates/{id}/dismiss) | built (a build seeded from the
// candidate published built_slug: reconciled from rh.module_builds on every list, and by the studio when
// it announces the publish).
//
// The seed (bookSeed) is what "Build a module from these chapters" starts a studio build with: the
// book(s) — title, authors, ids — the chosen chapters with their source quote and URL, and the gap rows
// of the topics the book already matches (so the module does not duplicate them). 🔴 It is set by the
// SERVER only (ChatRequest.Seed is json:"-"), from the caller's own shelf, and stored on the build row
// (rh.module_builds.seed). It is a syllabus, never a source: the claims gate still needs verbatim
// quotes from fetched public pages (studio-instructions.md "Building from a book").

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"net/http"
	"regexp"
	"sort"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/jackc/pgx/v5"
)

const (
	maxSeedSections   = 30  // chapters one seed carries
	maxSeedBooks      = 10  // books one seed carries (a candidate's support)
	maxSeedQuote      = 600 // characters of a chapter's source quote in a seed
	maxSeedTopics     = 3   // related topics per book whose gap rows the seed carries
	maxSeedConcepts   = 8   // concepts per related topic
	maxBuildNote      = 1000
	seedVersion       = 1
	candidateKeyLCSH  = "lcsh:"
	candidateKeyLabel = "label:"
)

var errCandidateNotFound = errors.New("no such candidate")

// candidatesVersion: the candidate rules a book's contribution was written under (user_books.
// candidates_version). A book with another value — NULL for every book mapped before migration 010 —
// is stale: links() re-maps it on its next read, and Candidates re-maps it before listing.
const candidatesVersion = "p5-2"

// genericTitleWords: words a front/back-matter chapter title is made of. A title that is nothing but
// these (after its numbering) names no subject, and "label:introduction" would merge across every book.
var genericTitleWords = map[string]bool{
	"introduction": true, "introductions": true, "intro": true, "conclusion": true, "conclusions": true, "concluding": true,
	"preface": true, "foreword": true, "forward": true, "prologue": true, "epilogue": true, "afterword": true, "postscript": true,
	"notes": true, "note": true, "endnotes": true, "acknowledgments": true, "acknowledgements": true, "acknowledgment": true,
	"acknowledgement": true, "index": true, "indexes": true, "bibliography": true, "references": true, "sources": true,
	"appendix": true, "appendixes": true, "appendices": true, "glossary": true, "contents": true, "summary": true, "overview": true,
	"chapter": true, "part": true, "section": true, "further": true, "reading": true, "readings": true, "suggested": true,
	"selected": true, "about": true, "author": true, "authors": true, "credits": true, "permissions": true, "dedication": true,
	"the": true, "a": true, "an": true, "and": true, "of": true, "to": true, "for": true, "on": true, "in": true, "final": true,
	"thoughts": true, "remarks": true, "list": true, "illustrations": true, "figures": true, "tables": true, "abbreviations": true,
}

var romanNumeralRE = regexp.MustCompile(`^m{0,3}(cm|cd|d?c{0,3})(xc|xl|l?x{0,3})(ix|iv|v?i{0,3})$`)

// usableCandidateText: a chapter title or heading that can name a candidate. Not one with no letter or
// digit ("...", "—": its key would be empty), and not a chapter title made only of numbering and
// front/back-matter words ("1. Introduction", "IV. Conclusions", "Appendix A", "Further reading").
func usableCandidateText(s string, chapter bool) bool {
	ws := words(s)
	if len(ws) == 0 {
		return false
	}
	if !chapter {
		return true
	}
	for i, w := range ws {
		switch {
		case strings.Trim(w, "0123456789") == "":
		case romanNumeralRE.MatchString(w) && (i == 0 || genericTitleWords[ws[i-1]]):
		case len([]rune(w)) == 1: // "Appendix A"
		case genericTitleWords[w]:
		default:
			return true // a word that names something
		}
	}
	return false // numbering and front/back-matter words only
}

// ---------------------------------------------------------------- candidates (writes)

// bookContribution is one book's part of one candidate.
type bookContribution struct {
	key, label  string
	labelSource map[string]any
	sectionIDs  []string
}

// candidateKey: the merge key of a heading or a chapter title (case and spacing are not significant).
func candidateKey(prefix, s string) string {
	return prefix + strings.Join(strings.Fields(strings.ToLower(normHeading(s))), " ")
}

// anchoredHeading: the heading hits an anchor (core or related) of some topic in the crosswalk.
func (xw *crosswalk) anchoredHeading(h string) bool {
	if xw == nil {
		return false
	}
	for _, t := range xw.topics {
		for _, a := range t.anchors {
			if headingHits(h, a.Label) {
				return true
			}
		}
	}
	return false
}

type candHeading struct {
	label, docID string
	tokens       map[string]bool
}

// bookContributions computes one book's candidates from its mapping (pure but for the crosswalk).
// chapters: the scored chapters in order; best: each chapter's strongest verdict rank over every live
// link (absent = none).
func bookContributions(xw *crosswalk, recordID string, chapters []cellSection, best map[string]int, subjects []bookSubject) []bookContribution {
	var heads []candHeading
	seen := map[string]bool{}
	for _, s := range subjects {
		if s.Scheme != "lcsh" || !usableCandidateText(s.Label, false) || xw.anchoredHeading(s.Label) {
			continue
		}
		k := candidateKey(candidateKeyLCSH, s.Label)
		if seen[k] {
			continue
		}
		seen[k] = true
		heads = append(heads, candHeading{label: strings.TrimSpace(s.Label), docID: s.DocID, tokens: stemSet(s.Label)})
	}
	byHead := make([][]string, len(heads))
	var out []bookContribution
	labelSeen := map[string]int{}
	for _, c := range chapters {
		if best[c.ID] != verdictRank["none"] {
			continue // covered, mentioned or unclear in some live link
		}
		if !usableCandidateText(c.Title, true) {
			continue // no letters, or only front/back matter ("1. Introduction"): names no subject
		}
		bestH, bestN := -1, 0
		for i, h := range heads {
			n := 0
			for w := range c.tokens {
				if h.tokens[w] {
					n++
				}
			}
			// As everywhere in the mapper, one shared word is a coincidence ("brain"), not a match.
			if n >= minSharedWords && n > bestN {
				bestH, bestN = i, n
			}
		}
		if bestH >= 0 {
			byHead[bestH] = append(byHead[bestH], c.ID)
			continue
		}
		k := candidateKey(candidateKeyLabel, c.Title)
		if i, ok := labelSeen[k]; ok { // the same title twice in one book: one candidate
			out[i].sectionIDs = append(out[i].sectionIDs, c.ID)
			continue
		}
		labelSeen[k] = len(out)
		out = append(out, bookContribution{key: k, label: strings.TrimSpace(c.Title), sectionIDs: []string{c.ID},
			labelSource: map[string]any{"kind": "section_title", "origin": labelOrigin(c.Origin), "record_id": recordID, "section_id": c.ID, "doc_id": c.DocID, "quote": c.Quote}})
	}
	heads2 := make([]bookContribution, 0, len(heads))
	for i, h := range heads {
		ids := byHead[i]
		if ids == nil {
			ids = []string{}
		}
		heads2 = append(heads2, bookContribution{key: candidateKey(candidateKeyLCSH, h.label), label: h.label, sectionIDs: ids,
			labelSource: map[string]any{"kind": "lcsh", "origin": "source", "record_id": recordID, "doc_id": h.docID, "heading": h.label}})
	}
	return append(heads2, out...)
}

// labelOrigin: "operator" for a section from the learner's pasted list, else "source".
func labelOrigin(sectionOrigin string) string {
	if sectionOrigin == "operator" {
		return "operator"
	}
	return "source"
}

// writeCandidates replaces one book's contributions to the owner's candidates, inside writeMap's
// transaction. Statuses (dismissed, built) stay on their rows; only support changes.
func (s *bookService) writeCandidates(ctx context.Context, tx pgx.Tx, owner, recordID string, bm *bookMapping) error {
	var raw []byte
	if err := tx.QueryRow(ctx, `SELECT subjects FROM rh.book_records WHERE id = $1`, recordID).Scan(&raw); err != nil {
		return err
	}
	var subjects []bookSubject
	_ = json.Unmarshal(raw, &subjects)
	best := map[string]int{}
	for _, m := range bm.all {
		for _, c := range m.cells {
			if r := verdictRank[c.Verdict]; r > best[c.SectionID] {
				best[c.SectionID] = r
			}
		}
	}
	contribs := bookContributions(s.xw, recordID, bm.chapters, best, subjects)
	if _, err := tx.Exec(ctx, `SELECT pg_advisory_xact_lock(hashtext('rh-book-candidates:' || $1))`, owner); err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, `UPDATE rh.user_books SET candidates_version = $3 WHERE owner_id = $1 AND record_id = $2`, owner, recordID, candidatesVersion); err != nil {
		return err
	}
	if _, err := tx.Exec(ctx, `UPDATE rh.book_module_candidates SET support = COALESCE((SELECT jsonb_agg(e ORDER BY e->>'record_id')
			FROM jsonb_array_elements(support) e WHERE e->>'record_id' <> $2), '[]'::jsonb), updated_at = now()
		WHERE owner_id = $1 AND EXISTS (SELECT 1 FROM jsonb_array_elements(support) e WHERE e->>'record_id' = $2)`, owner, recordID); err != nil {
		return err
	}
	for _, c := range contribs {
		src, _ := json.Marshal(c.labelSource)
		entry, _ := json.Marshal(map[string]any{"record_id": recordID, "section_ids": c.sectionIDs})
		label := c.label
		if utf8.RuneCountInString(label) > 1000 {
			label = string([]rune(label)[:1000])
		}
		key := c.key
		if utf8.RuneCountInString(key) > 1100 {
			key = string([]rune(key)[:1100])
		}
		if _, err := tx.Exec(ctx, `INSERT INTO rh.book_module_candidates (owner_id, key, label, label_source, support)
			VALUES ($1, $2, $3, $4::jsonb, jsonb_build_array($5::jsonb))
			ON CONFLICT (owner_id, key) DO UPDATE SET support = (SELECT jsonb_agg(e ORDER BY e->>'record_id')
				FROM jsonb_array_elements(rh.book_module_candidates.support || EXCLUDED.support) e), updated_at = now()`,
			owner, key, label, string(src), string(entry)); err != nil {
			return err
		}
	}
	return nil
}

// ---------------------------------------------------------------- candidates (reads)

type candidateSupport struct {
	RecordID   string   `json:"record_id"`
	SectionIDs []string `json:"section_ids"`
}

type candidateSectionView struct {
	ID    string `json:"id"`
	Ord   int    `json:"ord"`
	Title string `json:"title"`
}

type candidateBookView struct {
	BookID   string                 `json:"book_id"`
	Title    string                 `json:"title"`
	Sections []candidateSectionView `json:"sections"`
}

// BookCandidateView is one merged missing-module candidate (GET /api/books/candidates).
type BookCandidateView struct {
	ID          string              `json:"id"`
	Key         string              `json:"key"`
	Label       string              `json:"label"`
	LabelSource json.RawMessage     `json:"label_source"`
	Status      string              `json:"status"` // open | dismissed | built
	BuiltSlug   string              `json:"built_slug,omitempty"`
	Building    bool                `json:"building"` // a running build was started from it
	Support     int                 `json:"support"`  // books on the shelf that carry it
	Books       []candidateBookView `json:"books"`
}

// reconcileBuiltSQL marks built every candidate a PUBLISHED seeded build was started from (the studio
// runs it when it announces the publish; every list runs it too, which catches a publish the studio
// never announced, e.g. across a restart).
const reconcileBuiltSQL = `UPDATE rh.book_module_candidates c SET status = 'built', updated_at = now(),
		built_slug = (SELECT b.slug FROM rh.module_builds b WHERE b.owner_id = c.owner_id AND b.status = 'published' AND b.slug <> ''
			AND b.seed->>'candidate_id' = c.id::text ORDER BY b.ended_at DESC NULLS LAST LIMIT 1)
	WHERE c.owner_id = $1 AND c.status <> 'built' AND EXISTS (SELECT 1 FROM rh.module_builds b WHERE b.owner_id = c.owner_id
		AND b.status = 'published' AND b.slug <> '' AND b.seed->>'candidate_id' = c.id::text)`

// Candidates lists the owner's candidates: those some shelf book still supports, plus built ones.
// bookID != "": only the ones that book supports. all: dismissed ones too.
func (s *bookService) Candidates(ctx context.Context, owner, bookID string, all bool) ([]BookCandidateView, error) {
	if bookID != "" && !uuidRE.MatchString(bookID) {
		return nil, errBookNotFound
	}
	// Books whose candidates were never written under the current rules (mapped before migration 010,
	// or under an older candidatesVersion): re-map them once ($0, cached vectors, no judge).
	if s.xw != nil {
		var stale []string
		rows, err := s.pool.Query(ctx, `SELECT record_id::text FROM rh.user_books WHERE owner_id = $1 AND candidates_version IS DISTINCT FROM $2`, owner, candidatesVersion)
		if err != nil {
			return nil, err
		}
		for rows.Next() {
			var id string
			if err := rows.Scan(&id); err != nil {
				rows.Close()
				return nil, err
			}
			stale = append(stale, id)
		}
		rows.Close()
		if err := rows.Err(); err != nil {
			return nil, err
		}
		for _, id := range stale {
			if err := s.mapBook(ctx, owner, id, false); err != nil && !errors.Is(err, errBookNotFound) {
				return nil, err
			}
		}
	}
	if _, err := s.pool.Exec(ctx, reconcileBuiltSQL, owner); err != nil {
		return nil, err
	}
	shelf := map[string]string{}
	rows, err := s.pool.Query(ctx, `SELECT r.id::text, r.title FROM rh.user_books u JOIN rh.book_records r ON r.id = u.record_id WHERE u.owner_id = $1`, owner)
	if err != nil {
		return nil, err
	}
	for rows.Next() {
		var id, title string
		if err := rows.Scan(&id, &title); err != nil {
			rows.Close()
			return nil, err
		}
		shelf[id] = title
	}
	rows.Close()
	if err := rows.Err(); err != nil {
		return nil, err
	}
	if bookID != "" && shelf[bookID] == "" {
		return nil, errBookNotFound
	}
	building := map[string]bool{}
	var running *string
	if err := s.pool.QueryRow(ctx, `SELECT seed->>'candidate_id' FROM rh.module_builds WHERE owner_id = $1 AND status = 'running' AND seed IS NOT NULL`, owner).Scan(&running); err != nil && !errors.Is(err, pgx.ErrNoRows) {
		return nil, err
	}
	if running != nil {
		building[*running] = true
	}
	rows, err = s.pool.Query(ctx, `SELECT id::text, key, label, label_source, status, COALESCE(built_slug, ''), support
		FROM rh.book_module_candidates WHERE owner_id = $1 AND ($2 OR status <> 'dismissed') ORDER BY key`, owner, all)
	if err != nil {
		return nil, err
	}
	var out []BookCandidateView
	var sectionIDs []string
	for rows.Next() {
		var v BookCandidateView
		var src, sup []byte
		if err := rows.Scan(&v.ID, &v.Key, &v.Label, &src, &v.Status, &v.BuiltSlug, &sup); err != nil {
			rows.Close()
			return nil, err
		}
		v.LabelSource = src
		var support []candidateSupport
		_ = json.Unmarshal(sup, &support)
		v.Books = []candidateBookView{}
		mine := bookID == ""
		for _, e := range support {
			title, ok := shelf[e.RecordID]
			if !ok {
				continue // no longer on the shelf
			}
			mine = mine || e.RecordID == bookID
			b := candidateBookView{BookID: e.RecordID, Title: title, Sections: []candidateSectionView{}}
			for _, id := range e.SectionIDs {
				b.Sections = append(b.Sections, candidateSectionView{ID: id})
				sectionIDs = append(sectionIDs, id)
			}
			v.Books = append(v.Books, b)
		}
		v.Support = len(v.Books)
		v.Building = building[v.ID]
		if !mine || (v.Support == 0 && v.Status != "built") {
			continue
		}
		out = append(out, v)
	}
	rows.Close()
	if err := rows.Err(); err != nil {
		return nil, err
	}
	// Chapter titles, read once.
	titles := map[string]candidateSectionView{}
	if len(sectionIDs) > 0 {
		srows, err := s.pool.Query(ctx, `SELECT id::text, ord, title FROM rh.book_sections WHERE id = ANY($1::uuid[]) AND (owner_id IS NULL OR owner_id = $2)`, sectionIDs, owner)
		if err != nil {
			return nil, err
		}
		for srows.Next() {
			var c candidateSectionView
			if err := srows.Scan(&c.ID, &c.Ord, &c.Title); err != nil {
				srows.Close()
				return nil, err
			}
			titles[c.ID] = c
		}
		srows.Close()
		if err := srows.Err(); err != nil {
			return nil, err
		}
	}
	for i := range out {
		for j := range out[i].Books {
			secs := out[i].Books[j].Sections[:0]
			for _, sec := range out[i].Books[j].Sections {
				if t, ok := titles[sec.ID]; ok {
					secs = append(secs, t)
				}
			}
			sort.SliceStable(secs, func(a, b int) bool { return secs[a].Ord < secs[b].Ord })
			out[i].Books[j].Sections = secs
		}
	}
	// Most-supported first, then by label (merged candidates lead: "2 books on your shelf cover X").
	sort.SliceStable(out, func(i, j int) bool {
		if out[i].Support != out[j].Support {
			return out[i].Support > out[j].Support
		}
		return out[i].Label < out[j].Label
	})
	if out == nil {
		out = []BookCandidateView{}
	}
	return out, nil
}

// DismissCandidate sets one of the owner's open candidates to dismissed (a built one stays built).
func (s *bookService) DismissCandidate(ctx context.Context, owner, id string) error {
	if !uuidRE.MatchString(id) {
		return errCandidateNotFound
	}
	tag, err := s.pool.Exec(ctx, `UPDATE rh.book_module_candidates SET status = 'dismissed', updated_at = now()
		WHERE owner_id = $1 AND id = $2 AND status <> 'built'`, owner, id)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 1 {
		return nil
	}
	var status string
	err = s.pool.QueryRow(ctx, `SELECT status FROM rh.book_module_candidates WHERE owner_id = $1 AND id = $2`, owner, id).Scan(&status)
	switch {
	case errors.Is(err, pgx.ErrNoRows):
		return errCandidateNotFound
	case err != nil:
		return err
	}
	return errBookInput{"this candidate was already built; it cannot be dismissed"}
}

// ---------------------------------------------------------------- the seed

type seedSection struct {
	SectionID string `json:"section_id"`
	Ord       int    `json:"ord"`
	Title     string `json:"title"`
	Quote     string `json:"quote"`
	Origin    string `json:"origin"` // source | operator (the owner's pasted list: never exported)
	Source    string `json:"source"`
	URL       string `json:"url,omitempty"`
}

type seedConcept struct {
	ID     string `json:"id"`
	Title  string `json:"title"`
	Status string `json:"status"`
}

type seedTopic struct {
	Kind     string        `json:"kind"`
	Topic    string        `json:"topic"`
	Title    string        `json:"title"`
	Band     string        `json:"band"`
	Concepts []seedConcept `json:"concepts"`
}

type seedBook struct {
	BookID        string          `json:"book_id"`
	Title         string          `json:"title"`
	Authors       []string        `json:"authors"`
	Year          *int            `json:"year,omitempty"`
	IDs           json.RawMessage `json:"ids"`
	Sections      []seedSection   `json:"sections"`
	RelatedTopics []seedTopic     `json:"related_topics"`
}

// bookSeed is a studio build's syllabus (design §5.1). Stored as rh.module_builds.seed.
type bookSeed struct {
	Version      int    `json:"version"`
	CandidateID  string `json:"candidate_id,omitempty"`
	CandidateKey string `json:"candidate_key,omitempty"`
	Label        string `json:"label,omitempty"`
	// LabelOrigin: where Label came from — "source" (a public catalogue record or chapter list) or
	// "operator" (the learner's own pasted chapter list: private, never exported).
	LabelOrigin string     `json:"label_origin,omitempty"`
	Books       []seedBook `json:"books"`
}

func (sd *bookSeed) summary() map[string]any {
	titles := []string{}
	n := 0
	for _, b := range sd.Books {
		titles = append(titles, b.Title)
		n += len(b.Sections)
	}
	out := map[string]any{"books": titles, "sections": n}
	if sd.Label != "" {
		out["label"] = sd.Label
	}
	return out
}

func clipRunes(s string, n int) string {
	s = strings.TrimSpace(s)
	if utf8.RuneCountInString(s) <= n {
		return s
	}
	return string([]rune(s)[:n]) + "…"
}

// seedBookEntry reads one shelf book for a seed: its record, the chosen chapters (in order) and the gap
// rows of its live links. Every section id must be one of this book's chapters the owner can see.
func (s *bookService) seedBookEntry(ctx context.Context, owner, recordID string, sectionIDs []string) (seedBook, error) {
	b := seedBook{BookID: recordID, Authors: []string{}, Sections: []seedSection{}, RelatedTopics: []seedTopic{}}
	var authors, ids []byte
	err := s.pool.QueryRow(ctx, `SELECT r.title, r.authors, r.year, r.ids FROM rh.user_books u JOIN rh.book_records r ON r.id = u.record_id
		WHERE u.owner_id = $1 AND u.record_id = $2`, owner, recordID).Scan(&b.Title, &authors, &b.Year, &ids)
	if errors.Is(err, pgx.ErrNoRows) {
		return b, errBookNotFound
	}
	if err != nil {
		return b, err
	}
	_ = json.Unmarshal(authors, &b.Authors)
	if b.Authors == nil {
		b.Authors = []string{}
	}
	b.IDs = ids
	if len(sectionIDs) > 0 {
		rows, err := s.pool.Query(ctx, `SELECT s.id::text, s.ord, s.title, s.quote, s.kind, s.owner_id IS NOT NULL, d.source, d.url
			FROM rh.book_sections s JOIN rh.book_source_docs d ON d.id = s.doc_id
			WHERE s.record_id = $1 AND s.id = ANY($2::uuid[]) AND (s.owner_id IS NULL OR s.owner_id = $3)
			ORDER BY (s.owner_id IS NOT NULL), s.ord`, recordID, sectionIDs, owner)
		if err != nil {
			return b, err
		}
		found := map[string]bool{}
		for rows.Next() {
			var sec seedSection
			var kind string
			var op bool
			if err := rows.Scan(&sec.SectionID, &sec.Ord, &sec.Title, &sec.Quote, &kind, &op, &sec.Source, &sec.URL); err != nil {
				rows.Close()
				return b, err
			}
			if kind != "chapter" {
				continue
			}
			found[sec.SectionID] = true
			sec.Origin = "source"
			if op {
				sec.Origin, sec.URL = "operator", ""
			}
			sec.Quote = clipRunes(sec.Quote, maxSeedQuote)
			b.Sections = append(b.Sections, sec)
		}
		rows.Close()
		if err := rows.Err(); err != nil {
			return b, err
		}
		for _, id := range sectionIDs {
			if !found[id] {
				return b, errBookInput{fmt.Sprintf("section %s is not a chapter of this book", id)}
			}
		}
	}
	g, err := s.gaps(ctx, owner, recordID, "", "")
	if err != nil {
		return b, err
	}
	for _, gv := range g {
		if gv.State != "live" || len(b.RelatedTopics) == maxSeedTopics {
			continue
		}
		t := seedTopic{Kind: gv.Kind, Topic: gv.Topic, Title: gv.Title, Band: gv.Band, Concepts: []seedConcept{}}
		for i, c := range gv.Concepts {
			if i == maxSeedConcepts {
				break
			}
			t.Concepts = append(t.Concepts, seedConcept{ID: c.ID, Title: c.Title, Status: c.Status})
		}
		b.RelatedTopics = append(b.RelatedTopics, t)
	}
	return b, nil
}

// SeedFromSections: a seed from chosen chapters of one shelf book.
func (s *bookService) SeedFromSections(ctx context.Context, owner, bookID string, sectionIDs []string) (*bookSeed, error) {
	if !uuidRE.MatchString(bookID) {
		return nil, errBookNotFound
	}
	switch {
	case len(sectionIDs) == 0:
		return nil, errBookInput{"section_ids: choose at least one chapter"}
	case len(sectionIDs) > maxSeedSections:
		return nil, errBookInput{fmt.Sprintf("section_ids: at most %d chapters", maxSeedSections)}
	}
	seen := map[string]bool{}
	for _, id := range sectionIDs {
		if !uuidRE.MatchString(id) || seen[id] {
			return nil, errBookInput{"section_ids: each must be a distinct section id of this book"}
		}
		seen[id] = true
	}
	b, err := s.seedBookEntry(ctx, owner, bookID, sectionIDs)
	if err != nil {
		return nil, err
	}
	return &bookSeed{Version: seedVersion, Books: []seedBook{b}}, nil
}

// SeedFromCandidate: a seed from one of the owner's candidates — every shelf book that supports it,
// with its chapters.
func (s *bookService) SeedFromCandidate(ctx context.Context, owner, id string) (*bookSeed, error) {
	if !uuidRE.MatchString(id) {
		return nil, errCandidateNotFound
	}
	if _, err := s.pool.Exec(ctx, reconcileBuiltSQL, owner); err != nil {
		return nil, err
	}
	var key, label, status, built, origin string
	var sup []byte
	err := s.pool.QueryRow(ctx, `SELECT key, label, status, COALESCE(built_slug, ''), support, COALESCE(label_source->>'origin', 'source') FROM rh.book_module_candidates
		WHERE owner_id = $1 AND id = $2`, owner, id).Scan(&key, &label, &status, &built, &sup, &origin)
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, errCandidateNotFound
	}
	if err != nil {
		return nil, err
	}
	if status == "built" {
		return nil, errBookInput{fmt.Sprintf("this candidate was already built as the module %q", built)}
	}
	var support []candidateSupport
	_ = json.Unmarshal(sup, &support)
	sd := &bookSeed{Version: seedVersion, CandidateID: id, CandidateKey: key, Label: label, LabelOrigin: labelOrigin(origin), Books: []seedBook{}}
	total := 0
	for _, e := range support {
		if len(sd.Books) == maxSeedBooks {
			break
		}
		ids := e.SectionIDs
		if total+len(ids) > maxSeedSections {
			ids = ids[:max(0, maxSeedSections-total)]
		}
		b, err := s.seedBookEntry(ctx, owner, e.RecordID, ids)
		if errors.Is(err, errBookNotFound) {
			continue // no longer on the shelf
		}
		var in errBookInput
		if errors.As(err, &in) {
			continue // a chapter re-parsed away since: the book is stale, skip it
		}
		if err != nil {
			return nil, err
		}
		total += len(b.Sections)
		sd.Books = append(sd.Books, b)
	}
	if len(sd.Books) == 0 {
		return nil, errBookInput{"no book on your shelf supports this candidate any more"}
	}
	return sd, nil
}

// seedRequest is a build_module / REST seed choice: a candidate, OR a book and its chapters.
type seedRequest struct {
	CandidateID string
	BookID      string
	SectionIDs  []string
}

func (r seedRequest) empty() bool {
	return strings.TrimSpace(r.CandidateID) == "" && strings.TrimSpace(r.BookID) == "" && len(r.SectionIDs) == 0
}

// Seed resolves a seed request for owner (nil, nil when it is empty).
func (s *bookService) Seed(ctx context.Context, owner string, r seedRequest) (*bookSeed, error) {
	switch {
	case r.empty():
		return nil, nil
	case strings.TrimSpace(r.CandidateID) != "" && (strings.TrimSpace(r.BookID) != "" || len(r.SectionIDs) > 0):
		return nil, errBookInput{"give either candidate_id, or book_id with section_ids, not both"}
	case strings.TrimSpace(r.CandidateID) != "":
		return s.SeedFromCandidate(ctx, owner, strings.TrimSpace(r.CandidateID))
	case strings.TrimSpace(r.BookID) == "":
		return nil, errBookInput{"section_ids need the book_id they belong to"}
	}
	return s.SeedFromSections(ctx, owner, strings.TrimSpace(r.BookID), r.SectionIDs)
}

// seedQuestion: the studio message a seeded build starts with (what the thread shows as asked).
func seedQuestion(sd *bookSeed, note string) string {
	var titles []string
	n := 0
	for _, b := range sd.Books {
		titles = append(titles, "“"+short(b.Title)+"”")
		n += len(b.Sections)
	}
	q := fmt.Sprintf("Build a module from %d chapter(s) of %s (book seed attached).", n, strings.Join(titles, ", "))
	if sd.Label != "" {
		q = fmt.Sprintf("Build the missing module “%s” from my books: %d chapter(s) of %s (book seed attached).", short(sd.Label), n, strings.Join(titles, ", "))
	}
	if note = strings.TrimSpace(note); note != "" {
		q += "\n\n" + note
	}
	return q
}

// seedText makes catalogue text safe inside the prompt's <book_seed> block: one line, no angle
// brackets (a title cannot close the block or open another).
var seedText = strings.NewReplacer("<", "‹", ">", "›")

func seedLine(s string) string { return seedText.Replace(short(s)) }

// writeBookSeed renders the seed into a studio prompt (BuildStudioPrompt): the build's first turn.
func writeBookSeed(sb *strings.Builder, sd *bookSeed) {
	sb.WriteString("<book_seed>\n")
	sb.WriteString("The learner started this build from a book on their shelf. This seed is a SYLLABUS — what the module should cover — and NOT a source: follow \"Building from a book\" in the instructions below. Re-read it any time with book_seed(build_id).\n")
	if sd.Label != "" {
		fmt.Fprintf(sb, "Missing module: %s (from the catalogue: %s)\n", seedLine(sd.Label), seedLine(sd.CandidateKey))
	}
	for i, b := range sd.Books {
		fmt.Fprintf(sb, "Book %d: “%s”", i+1, seedLine(b.Title))
		if len(b.Authors) > 0 {
			fmt.Fprintf(sb, " by %s", seedLine(strings.Join(b.Authors, ", ")))
		}
		if b.Year != nil {
			fmt.Fprintf(sb, " (%d)", *b.Year)
		}
		sb.WriteString("\n")
		if ids := seedIDs(b.IDs); ids != "" {
			fmt.Fprintf(sb, "  Ids: %s\n", seedLine(ids))
		}
		if len(b.Sections) == 0 {
			sb.WriteString("  Chapters to cover: none listed (the book carries the subject heading above; research the subject itself).\n")
		} else {
			sb.WriteString("  Chapters to cover:\n")
		}
		for _, sec := range b.Sections {
			fmt.Fprintf(sb, "  - “%s”", seedLine(sec.Title))
			if sec.Origin == "operator" {
				sb.WriteString(" (from the learner's pasted chapter list)")
			} else {
				fmt.Fprintf(sb, " (catalogue source: %s %s)", seedLine(sec.Source), seedLine(sec.URL))
			}
			fmt.Fprintf(sb, "\n    quote: \"\"\"%s\"\"\"\n", seedText.Replace(quoteBlock(strings.Join(strings.Fields(sec.Quote), " "))))
		}
		if len(b.RelatedTopics) > 0 {
			sb.WriteString("  Topics the learner already has that this book matches (build a COMPANION module: do not re-teach these concepts):\n")
		}
		for _, t := range b.RelatedTopics {
			fmt.Fprintf(sb, "  - %s (%s `%s`, %s match):", seedLine(t.Title), t.Kind, t.Topic, t.Band)
			for j, c := range t.Concepts {
				sep := " "
				if j > 0 {
					sep = "; "
				}
				fmt.Fprintf(sb, "%s%s [%s]", sep, seedLine(c.Title), seedLine(c.Status))
			}
			sb.WriteString("\n")
		}
	}
	sb.WriteString("</book_seed>\n\n")
}

// seedIDs: a record's ids in one line, keys sorted.
func seedIDs(raw json.RawMessage) string {
	var m map[string]any
	if json.Unmarshal(raw, &m) != nil {
		return ""
	}
	keys := make([]string, 0, len(m))
	for k := range m {
		keys = append(keys, k)
	}
	sort.Strings(keys)
	var parts []string
	for _, k := range keys {
		switch v := m[k].(type) {
		case string:
			if v != "" {
				parts = append(parts, k+" "+v)
			}
		case []any:
			var vs []string
			for _, x := range v {
				if s, ok := x.(string); ok && s != "" {
					vs = append(vs, s)
				}
			}
			if len(vs) > 0 {
				parts = append(parts, k+" "+strings.Join(vs, ", "))
			}
		}
	}
	return strings.Join(parts, "; ")
}

// exportSeed: the PUBLIC part of a seed, for the module's quality record and its export's evidence log:
// the books' catalogue facts and the chapters from public sources. Never the owner's pasted chapters,
// their shelf ids, or their other topics.
func exportSeed(raw json.RawMessage) map[string]any {
	var sd bookSeed
	if len(raw) == 0 || json.Unmarshal(raw, &sd) != nil {
		return nil
	}
	books := []map[string]any{}
	for _, b := range sd.Books {
		secs := []map[string]any{}
		private := 0
		for _, s := range b.Sections {
			if s.Origin != "source" {
				private++
				continue
			}
			secs = append(secs, map[string]any{"title": s.Title, "quote": s.Quote, "source": s.Source, "url": s.URL})
		}
		e := map[string]any{"title": b.Title, "authors": b.Authors, "ids": b.IDs, "sections": secs}
		if b.Year != nil {
			e["year"] = *b.Year
		}
		if private > 0 {
			e["operator_sections_omitted"] = private
		}
		books = append(books, e)
	}
	out := map[string]any{"books": books}
	// 🔴 A label made from the learner's pasted chapter list is their private text: never exported.
	if sd.Label != "" && sd.LabelOrigin != "operator" {
		out["label"] = sd.Label
	}
	return out
}

// BuildPublished: a seeded build published its module. Its candidate is built (reconcileBuiltSQL) and each
// of its books still on the shelf re-maps against the owner's modules, the new one included. 🔴 The
// re-map may SPEND ON EMBEDDINGS ONLY (§18: the new module's topic and concept texts were never embedded,
// and its link's band needs them): billed to a new book job of that book under BOOK_JOB_CAP_USD
// (bookembed.go startJob, rh.book_jobs), never to rh.module_builds — the build has ended, and a book job
// is not a build. The judge never runs (mapBook never calls it). The book's seed link makes it strong.
func (s *bookService) BuildPublished(ctx context.Context, owner, buildID string) error {
	var raw []byte
	if err := s.pool.QueryRow(ctx, `SELECT seed FROM rh.module_builds WHERE id = $1 AND owner_id = $2 AND status = 'published'`, buildID, owner).Scan(&raw); err != nil {
		return err
	}
	if raw == nil {
		return nil
	}
	if _, err := s.pool.Exec(ctx, reconcileBuiltSQL, owner); err != nil {
		return err
	}
	var sd bookSeed
	if err := json.Unmarshal(raw, &sd); err != nil {
		return err
	}
	// Each book on its own context (detached from the caller's, which bounds the reads above), long enough
	// for an embedding call (embedRequestTimeout) plus the mapping; a book that fails or times out is
	// logged in the result and the next book is still re-mapped.
	var errs []error
	for _, b := range sd.Books {
		err := s.publishRemap(ctx, owner, b.BookID)
		if err != nil && !errors.Is(err, errBookNotFound) {
			errs = append(errs, fmt.Errorf("re-map %s: %w", b.BookID, err))
		}
	}
	return errors.Join(errs...)
}

// publishRemapTimeout: one seed book's re-map after a publish (BuildPublished).
const publishRemapTimeout = embedRequestTimeout + 30*time.Second

// bookPublishRemapHook: tests only (runs before a seed book's re-map; an error fails that book). nil in
// production.
var bookPublishRemapHook func(bookID string) error

func (s *bookService) publishRemap(ctx context.Context, owner, bookID string) error {
	if bookPublishRemapHook != nil {
		if err := bookPublishRemapHook(bookID); err != nil {
			return err
		}
	}
	bctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), publishRemapTimeout)
	defer cancel()
	return s.mapBook(bctx, owner, bookID, true)
}

// ---------------------------------------------------------------- handlers

func candidateError(w http.ResponseWriter, r *http.Request, err error) {
	if errors.Is(err, errCandidateNotFound) {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "no such candidate"})
		return
	}
	bookError(w, r, err)
}

// bookCandidates: GET /api/books/candidates[?book=<id>][&all=1].
func (a *app) bookCandidates(w http.ResponseWriter, r *http.Request) {
	if !a.booksAvailable(w) {
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 15*time.Second)
	defer cancel()
	q := r.URL.Query()
	list, err := a.books.Candidates(ctx, userFrom(r).ID, strings.TrimSpace(q.Get("book")), q.Get("all") == "1")
	if err != nil {
		candidateError(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"candidates": list})
}

// bookCandidateDismiss: POST /api/books/candidates/{id}/dismiss.
func (a *app) bookCandidateDismiss(w http.ResponseWriter, r *http.Request) {
	if !a.booksAvailable(w) {
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 10*time.Second)
	defer cancel()
	if err := a.books.DismissCandidate(ctx, userFrom(r).ID, r.PathValue("id")); err != nil {
		candidateError(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"dismissed": true})
}

type bookBuildBody struct {
	SectionIDs []string `json:"section_ids"`
	Request    string   `json:"request"`
}

// bookCandidateBuild: POST /api/books/candidates/{id}/build {request?} — "Build a module from these
// chapters" on a candidate.
func (a *app) bookCandidateBuild(w http.ResponseWriter, r *http.Request) {
	if !a.booksAvailable(w) {
		return
	}
	var body bookBuildBody
	if !decodeBookBody(w, r, &body) {
		return
	}
	if len(body.SectionIDs) > 0 {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "a candidate's chapters are its own: send no section_ids"})
		return
	}
	a.startSeededBuild(w, r, seedRequest{CandidateID: r.PathValue("id")}, body.Request)
}

// bookBuild: POST /api/books/{id}/build {section_ids, request?} — "Build a module from these chapters"
// on chapters of the gap view.
func (a *app) bookBuild(w http.ResponseWriter, r *http.Request) {
	if !a.booksAvailable(w) {
		return
	}
	var body bookBuildBody
	if !decodeBookBody(w, r, &body) {
		return
	}
	a.startSeededBuild(w, r, seedRequest{BookID: r.PathValue("id"), SectionIDs: body.SectionIDs}, body.Request)
}

// startSeededBuild resolves the seed from the caller's own shelf and starts a studio turn with it — the
// same path as a studio message (hub.StartTurn → studio admit), so the build lock, the cap and every
// gate apply unchanged.
func (a *app) startSeededBuild(w http.ResponseWriter, r *http.Request, sr seedRequest, note string) {
	if utf8.RuneCountInString(note) > maxBuildNote {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": fmt.Sprintf("request: at most %d characters", maxBuildNote)})
		return
	}
	u := userFrom(r)
	ctx, cancel := context.WithTimeout(r.Context(), 30*time.Second)
	defer cancel()
	// The seed first: another owner's book or candidate is a 404 whatever the studio's state.
	sd, err := a.books.Seed(ctx, u.ID, sr)
	if err != nil {
		candidateError(w, r, err)
		return
	}
	if sd == nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "choose a candidate, or chapters of a book"})
		return
	}
	if a.hub == nil || a.studio == nil {
		writeJSON(w, errNoStudio.code, map[string]string{"error": errNoStudio.msg})
		return
	}
	req := ChatRequest{Slug: studioSlug, Question: seedQuestion(sd, note), Seed: sd}
	id, err := a.hub.StartTurn(ctx, u.ID, req)
	var ref *refusal
	switch {
	case errors.Is(err, errBusy):
		writeJSON(w, http.StatusConflict, map[string]string{"error": "the module studio is still answering; wait for it to finish"})
	case errors.As(err, &ref):
		writeJSON(w, ref.code, map[string]string{"error": ref.msg})
	case err != nil:
		log.Printf("books build: %v", err)
		writeJSON(w, http.StatusBadGateway, map[string]string{"error": "the agent could not take the build right now"})
	default:
		writeJSON(w, http.StatusAccepted, map[string]string{"turn": id, "build_id": a.hub.buildOf(topicKey{User: u.ID, Slug: studioSlug}, id)})
	}
}
