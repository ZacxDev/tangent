package main

// Books, phase P3 (claudedocs/book-mapping-design.md §4 steps 3-6, F3, §7 P3): the chapter x concept
// gap matrix for every strong or ambiguous link, links to the owner's own modules, and the sections
// no live link covers (the candidates P5 will merge and build from).
//
//	cell(section, concept)
//	  lexical  L = crosswalk.sectionScore (booklinks.go: the IDF share of the chapter's words the
//	           concept's whole text also uses, damped; 0 unless they share 2 words)
//	  core     K = the same against the concept's title and takeaway only: what the concept IS. A
//	           chapter is "mainly about" a concept when its title meets these words, not when it meets
//	           a word the concept's explanation uses in passing ("Prospect Theory" meets cb-framing's
//	           explanation, but it is la-reference's takeaway).
//	  cosine   C = cos(embedding(chapter title), embedding(concept text)) when both vectors exist
//	           (bookembed.go; EMBED_MODEL), else absent
//	  verdict  covers     K >= cellCoversCore, unless C exists and C < cellEmbedVeto
//	           ambiguous  otherwise, when L >= cellAmbiguousLexical or C >= cellAmbiguousCosine
//	           none       otherwise
//	  score    L alone, or (L + max(C, 0)) / 2 with a cosine (display and ordering only)
//
// 🔴 Only the LEXICAL core score can make a cell `covers`: an embedding can veto a covers (the
// "Acquiring tastes" false positive of design §9.2 then lands in the judge band) or raise a none to
// ambiguous, never more. So the auto-covers precision measured on the gold set (lexical, below) is not
// undone by an embedding model whose cosine scale was never calibrated here.
//
// 🔴 Thresholds: CHECKED on real bge-m3 vectors on 2026-12-26, in-sample, and NOT changed. The gold
// set (tests/fixtures/book-gold/gold.json, with the operator's 2026-12-26 decisions) was embedded for
// real (tools/record-gold-vectors.mjs, testdata/books/vectors) and all four thresholds were swept in
// three bands (none / touched / covers, one grade apart = agreement): the live set scores lenient
// macro-F1 0.588, auto-covers precision 1/1, and 0 of 1920 negative-control pairs reach the ambiguous
// cosine. The best of 19968 swept sets scored 0.594 (+0.006, only cellAmbiguousLexical 0.15 -> 0.20):
// noise. TestGoldThresholdsRegression (normal suite) pins those three numbers; `go test -tags
// goldvectors -run TestGoldRetune -v .` prints the sweeps. What remains open: there is NO held-out set
// (chosen and checked on the same cells), and covers recall is 1/9 — from titles alone the cosines of
// mentions/partial/covers overlap (medians 0.505/0.515/0.584, none 0.44), so recall is the judge's
// job (bookjudge.go, design §14).
//
// 🔴 What TOC-only evidence can say (design §4): a concept no chapter covers is "not visible in the
// table of contents" — the words of tocAbsentWording, everywhere (API, MCP, UI). Never "not covered"
// and never "the book does not cover": a chapter list cannot show an absence. P3 has no other
// evidence (key ideas from a description or the operator's notes are P4).

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"sort"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
)

const (
	// Checked on real vectors (file comment). Lexical history (2026-12-26, before the vectors):
	//  cellCoversCore: every K from 0.35 to 0.65 gives ONE auto-covers cell, and it is right ("Prospect
	//    Theory" x la-reference, gold covers): precision 1/1, recall of gold covers 1/9. 0.30 adds a
	//    partial (Duhigg's "Starbucks…" x hb-form, K 0.333); above 0.682 there are none. 0.50 sits in
	//    the middle of the plateau. n = 1: one cell is not a measured precision.
	//  cellAmbiguousLexical: 0.15 puts 37 cells in the judge band (0.30: 18; 0.10: 50). The gold
	//    regression bars still pass at 0.45 (measured), so it is pinned by its own tests
	//    (books_cell_thresholds_test.go): its value and inclusive edge, and design §9.2's case — Doidge's
	//    "Acquiring tastes and loves…" x how-taste-develops scores L = K = 0.2149 / 0.2724, unclear (the
	//    judge band), never covers. A change here needs the retune report.
	cellCoversCore       = 0.50
	cellAmbiguousLexical = 0.15
	// Set by hand, then checked on real bge-m3 cosines (2026-12-26): gold none median 0.44, mentions
	// 0.505, partial 0.515, covers 0.584 (min 0.514); negative-control pairs median 0.385, max 0.525. So
	// 0.62 lifts only cells above every unrelated pair, and the 0.45 veto keeps every gold covers.
	cellAmbiguousCosine = 0.62
	cellEmbedVeto       = 0.45

	// tocAbsentWording: what a concept no chapter covers is called. The only allowed wording.
	tocAbsentWording   = "not visible in the table of contents"
	tocUnclearWording  = "unclear from the table of contents"
	noTOCWording       = "not visible: no table of contents was found for this book"
	moduleGoneWording  = "this module was deleted, or its name now belongs to a different module; the old coverage is kept for reference"
	maxModuleLinksKept = maxStoredLinks
)

var verdictRank = map[string]int{"none": 0, "ambiguous": 1, "mentions": 2, "partial": 3, "covers": 4}

// ---------------------------------------------------------------- cells (pure)

type cellSection struct {
	ID, Title, Quote, DocID, Origin string
	Ord                             int
	tokens                          map[string]bool
	vec                             []float32
}

type cellConcept struct {
	ID, Title string
	Ord       int
	doc       conceptDoc
	vec       []float32
}

type cellEvidence struct {
	SectionQuote string   `json:"section_quote"`
	DocID        string   `json:"doc_id,omitempty"`
	ConceptQuote string   `json:"concept_quote"` // the concept's title, verbatim
	ConceptOrd   int      `json:"concept_ord"`
	Lexical      float64  `json:"lexical"`      // L: against the concept's whole text
	LexicalCore  float64  `json:"lexical_core"` // K: against its title and takeaway
	Cosine       *float64 `json:"cosine"`       // null: no vector for one side (lexical only)
	EmbedModel   string   `json:"embed_model,omitempty"`
	// Judge: set when the cell's verdict came from the judge (basis "judge"): the similarity verdict it
	// replaced, and the two quotes it gave, both checked verbatim (bookjudge.go).
	Judge *cellJudge `json:"judge,omitempty"`
}

type cellJudge struct {
	Model        string `json:"model"`
	Input        string `json:"input_sha256"`
	Was          string `json:"was"` // the similarity verdict it replaced: ambiguous | covers, or none (a review cell)
	SectionQuote string `json:"section_quote"`
	ConceptQuote string `json:"concept_quote"`
}

type gapCell struct {
	SectionID string       `json:"section_id"`
	ConceptID string       `json:"concept_id"`
	Verdict   string       `json:"verdict"`
	Basis     string       `json:"basis"`
	Score     float64      `json:"score"`
	Evidence  cellEvidence `json:"evidence"`
}

// cellThresholds are the four thresholds of the verdict rule (file comment). The live ones are
// liveCellThresholds; the gold retune harness (books_gold_retune_test.go, tag goldvectors) sweeps others
// through the same verdict function.
type cellThresholds struct {
	CoversCore, AmbiguousLexical, AmbiguousCosine, EmbedVeto float64
}

var liveCellThresholds = cellThresholds{CoversCore: cellCoversCore, AmbiguousLexical: cellAmbiguousLexical, AmbiguousCosine: cellAmbiguousCosine, EmbedVeto: cellEmbedVeto}

// verdict applies the rule in the file comment at these thresholds.
func (th cellThresholds) verdict(lex, core float64, cos float64, hasCos bool) (string, float64) {
	score := lex
	if hasCos {
		score = (lex + max(cos, 0)) / 2
	}
	switch {
	case core >= th.CoversCore && (!hasCos || cos >= th.EmbedVeto):
		return "covers", round4(score)
	case lex >= th.AmbiguousLexical || core >= th.AmbiguousLexical || (hasCos && cos >= th.AmbiguousCosine):
		return "ambiguous", round4(score)
	}
	return "none", round4(score)
}

// cellVerdict applies the rule at the live thresholds.
func cellVerdict(lex, core float64, cos float64, hasCos bool) (string, float64) {
	return liveCellThresholds.verdict(lex, core, cos, hasCos)
}

// cellRaw is one cell's unrounded inputs to the verdict: L, K and the cosine (when both vectors exist).
type cellRaw struct {
	lex, core, cos float64
	hasCos         bool
}

func (xw *crosswalk) cellRawOf(s cellSection, c cellConcept) cellRaw {
	cos, ok := cosine(s.vec, c.vec)
	return cellRaw{lex: xw.sectionScore(s.tokens, c.doc), core: xw.overlapScore(s.tokens, c.doc.core), cos: cos, hasCos: ok}
}

// scoreCells is the matrix for one topic: every chapter x every concept, in chapter then concept order.
func (xw *crosswalk) scoreCells(secs []cellSection, concepts []cellConcept, model string) []gapCell {
	out := make([]gapCell, 0, len(secs)*len(concepts))
	for _, s := range secs {
		for _, c := range concepts {
			r := xw.cellRawOf(s, c)
			lex, core, cos, ok := r.lex, r.core, r.cos, r.hasCos
			v, score := cellVerdict(lex, core, cos, ok)
			ev := cellEvidence{SectionQuote: s.Quote, DocID: s.DocID, ConceptQuote: c.Title, ConceptOrd: c.Ord, Lexical: round4(lex), LexicalCore: round4(core)}
			if ok {
				r := round4(cos)
				ev.Cosine, ev.EmbedModel = &r, model
			}
			out = append(out, gapCell{SectionID: s.ID, ConceptID: c.ID, Verdict: v, Basis: "similarity", Score: score, Evidence: ev})
		}
	}
	return out
}

// cellSections: the chapters a matrix has rows for (parts and front/back matter never), in order, at
// most maxSectionsUsed.
func cellSections(secs []linkSection) []cellSection {
	var out []cellSection
	for _, s := range secs {
		if s.Kind != "chapter" || s.ID == "" {
			continue
		}
		if len(out) == maxSectionsUsed {
			break
		}
		out = append(out, cellSection{ID: s.ID, Title: s.Title, Quote: s.Quote, DocID: s.DocID, Origin: s.Origin, Ord: s.Ord, tokens: stemSet(s.Title)})
	}
	return out
}

func conceptsOf(xt *xwTopic) []cellConcept {
	out := make([]cellConcept, 0, len(xt.docs))
	for i, d := range xt.docs {
		out = append(out, cellConcept{ID: d.id, Title: xt.t.Concepts[i].Title, Ord: i, doc: d})
	}
	return out
}

// topicEmbedText: what a topic vector is computed from (its title and lede, or recap for a module).
func topicEmbedText(t *studyTopic) string {
	if strings.TrimSpace(t.Lede) != "" {
		return t.Title + "\n" + t.Lede
	}
	return t.Title + "\n" + t.Recap
}

// ---------------------------------------------------------------- module topics

type moduleLinkTopic struct {
	xt    *xwTopic
	stamp string
	// The build that published the module and the shelf books its seed named (rh.module_builds.seed
	// books[].book_id): a book that seeded the module links to it as strong (§18, seedLink).
	buildID   string
	seedBooks map[string]bool
}

// moduleStamp: a module's IDENTITY, not its version. A slug taken by a new module (or a module
// deleted and built again) has a different created_at and published_at, so its stamp differs and the
// old link can never be read as a link to the new one (design §2).
func moduleStamp(slug string, created time.Time, published *time.Time, buildID *string) string {
	h := sha256.New()
	fmt.Fprintf(h, "module\x00%s\x00%s\x00", slug, created.UTC().Format(time.RFC3339Nano))
	if published != nil {
		fmt.Fprintf(h, "%s", published.UTC().Format(time.RFC3339Nano))
	}
	h.Write([]byte{0})
	if buildID != nil {
		fmt.Fprintf(h, "%s", *buildID)
	}
	return hex.EncodeToString(h.Sum(nil))
}

// adHocTopic: a topic outside the crosswalk (a module), scored with the crosswalk's word IDF. No anchors.
func (xw *crosswalk) adHocTopic(t *studyTopic, stamp string) *xwTopic {
	xt := &xwTopic{t: t, stamp: stamp}
	for _, c := range t.Concepts {
		xt.docs = append(xt.docs, newConceptDoc(t, c))
	}
	return xt
}

// moduleTopics: the owner's published modules as topics, by slug, and the stamp of the whole set (a
// book is re-mapped against modules when it changes). A module whose lesson cannot be read is skipped.
func (s *bookService) moduleTopics(ctx context.Context, q pgxQuerier, owner string) ([]moduleLinkTopic, string, error) {
	h := sha256.New()
	fmt.Fprintf(h, "%s\x00", bookScorerVersion)
	// The seed is read from the module's OWN build row (same owner): its books[].book_id are shelf ids.
	rows, err := q.Query(ctx, `SELECT m.slug, m.title, m.lesson, m.created_at, m.published_at, m.build_id::text,
			COALESCE((SELECT array_agg(e->>'book_id' ORDER BY e->>'book_id') FROM rh.module_builds b
				CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(b.seed->'books') = 'array' THEN b.seed->'books' ELSE '[]'::jsonb END) e
				WHERE b.id = m.build_id AND b.owner_id = m.owner_id AND e->>'book_id' IS NOT NULL), '{}'::text[])
		FROM rh.modules m WHERE m.owner_id = $1 AND m.status = 'published' ORDER BY m.slug`, owner)
	if err != nil {
		return nil, "", err
	}
	defer rows.Close()
	var out []moduleLinkTopic
	for rows.Next() {
		var v ModuleView
		var lesson []byte
		var created time.Time
		var buildID *string
		var seedBooks []string
		if err := rows.Scan(&v.Slug, &v.Title, &lesson, &created, &v.PublishedAt, &buildID, &seedBooks); err != nil {
			return nil, "", err
		}
		v.Lesson = lesson
		stamp := moduleStamp(v.Slug, created, v.PublishedAt, buildID)
		fmt.Fprintf(h, "%s=%s\x00", v.Slug, stamp)
		t, err := moduleTopic(v, "")
		if err != nil {
			continue
		}
		mt := moduleLinkTopic{xt: s.xw.adHocTopic(t, stamp), stamp: stamp, seedBooks: map[string]bool{}}
		if buildID != nil {
			mt.buildID = *buildID
		}
		for _, b := range seedBooks {
			mt.seedBooks[b] = true
		}
		out = append(out, mt)
	}
	if err := rows.Err(); err != nil {
		return nil, "", err
	}
	return out, hex.EncodeToString(h.Sum(nil)), nil
}

// keepModuleLinks: the best maxModuleLinksKept module links with a score above zero, and every seed
// link whatever its score or rank (the module was built from this book: never dropped).
func keepModuleLinks(all []topicLink) []topicLink {
	var out []topicLink
	kept := 0
	for _, l := range all {
		switch {
		case l.Method.Seed != nil:
			out = append(out, l)
		case l.Score > 0 && kept < maxModuleLinksKept:
			out = append(out, l)
			kept++
		}
	}
	return out
}

// seedLink: 🔴 a book that seeded the published module (its build's seed named this shelf book) links
// to it at band strong, whatever the score: the operator built the module FROM this book. Deterministic,
// no model; method.seed names the build. The score stays what words and vectors made it.
func seedLink(l topicLink, mt moduleLinkTopic, recordID string) topicLink {
	if !mt.seedBooks[recordID] || mt.buildID == "" {
		return l
	}
	l.Band = "strong"
	l.Method.Seed = &linkSeed{BuildID: mt.buildID}
	return l
}

// sortLinks: score descending, then slug (scoreTopics' order).
func sortLinks(ls []topicLink) {
	sort.SliceStable(ls, func(i, j int) bool {
		if ls[i].Score != ls[j].Score {
			return ls[i].Score > ls[j].Score
		}
		return ls[i].Slug < ls[j].Slug
	})
}

// ---------------------------------------------------------------- mapping (writes)

type linkEmbed struct {
	Model       string   `json:"model"`
	Vectors     string   `json:"vectors,omitempty"` // a matrix's: all | some | none, whether every chapter and concept had one (absent: no matrix)
	Job         string   `json:"job"`               // this mapping's book job: ok | partial | over_budget | failed | unavailable | cache (a read: no job, cached vectors only)
	TopicCosine *float64 `json:"topic_cosine"`
	// Signal: a MODULE link's embedding signal E = moduleEmbedScale.signal(topic_cosine), which is in its
	// score (§18). Absent on a built-in link (its cosine is recorded, not scored).
	Signal *float64 `json:"signal,omitempty"`
}

// linkSeed: the link is a seed link (seedLink): the build whose seed named this book.
type linkSeed struct {
	BuildID string `json:"build_id"`
}

type mappedLink struct {
	kind     string
	link     topicLink
	xt       *xwTopic
	concepts []cellConcept // with their vectors (strong or ambiguous links only)
	cells    []gapCell
}

// bookMapping is one book's scored state before it is written: links, chapters and cells.
type bookMapping struct {
	all       []mappedLink
	chapters  []cellSection
	mods      []moduleLinkTopic
	modsStamp string
	missing   []string // textKeys wanted and not found (user_books.vectors_missing)
}

// mapBook (re)scores one owner's book against every built-in topic and every one of the owner's
// published modules, and rebuilds the matrix of each strong or ambiguous link. spend: a write path
// (adding the book) may embed what is not cached, billed to a new book job; a read only uses cached
// vectors and never spends. No-op (nil) when the server has no crosswalk.
//
// 🔴 The judge never runs here: mapping only OVERLAYS judgements already stored (rh.book_judgements,
// by input hash) on the cells. A judge call is made only by Judge, on an explicit request
// (POST /api/books/{id}/judge or the judge_book tool; design §8 Q1).
func (s *bookService) mapBook(ctx context.Context, owner, recordID string, spend bool) error {
	if s.xw == nil {
		return nil
	}
	bm, err := s.prepareMap(ctx, owner, recordID, spend)
	if err != nil {
		return err
	}
	if err := s.applyJudgements(ctx, bm); err != nil {
		return err
	}
	return s.writeMap(ctx, owner, recordID, bm)
}

// prepareMap scores the book: links, then the similarity matrix of every strong or ambiguous link
// (embedding what is missing only when spend). Nothing is written.
func (s *bookService) prepareMap(ctx context.Context, owner, recordID string, spend bool) (*bookMapping, error) {
	title, secs, headings, err := bookLinkInputs(ctx, s.pool, owner, recordID)
	if err != nil {
		return nil, err
	}
	mods, modsStamp, err := s.moduleTopics(ctx, s.pool, owner)
	if err != nil {
		return nil, err
	}
	var all []mappedLink
	for _, l := range keepLinks(s.xw.score(title, secs, headings)) {
		all = append(all, mappedLink{kind: "builtin", link: l, xt: s.xw.bySlug[l.Slug]})
	}
	modXT := map[string]*xwTopic{}
	modBySlug := map[string]moduleLinkTopic{}
	var modTopics []*xwTopic
	for _, m := range mods {
		modXT[m.xt.t.Slug] = m.xt
		modBySlug[m.xt.t.Slug] = m
		modTopics = append(modTopics, m.xt)
	}
	// Module links are banded AFTER the vectors (§18): a module has no anchors, so its embedding signal
	// takes the anchor prior's place in its score.
	modLinks := s.xw.scoreTopics(modTopics, title, secs, headings)

	// What is embedded, in this order (a job cut short by its cap keeps what came first): the chapters
	// (the book's own vector, which every cosine needs); every strong or ambiguous built-in link's topic and
	// concept texts; and EVERY published module's topic and concept texts (a module's band needs its topic
	// cosine before it is known, and its matrix needs its concepts). Nothing when the book has no chapter
	// list: it has no book vector, so no text would serve it (another book's add or a publish caches a
	// module's texts, and vectors_missing then re-maps this owner's other books on their next view).
	chapters := cellSections(secs)
	var rest []string
	if len(chapters) > 0 {
		for _, m := range all {
			if m.link.Band == "weak" {
				continue
			}
			rest = append(rest, topicEmbedText(m.xt.t))
			for _, c := range m.xt.t.Concepts {
				rest = append(rest, linkConceptText(m.xt.t, c))
			}
		}
		for _, xt := range modTopics {
			rest = append(rest, topicEmbedText(xt.t))
			for _, c := range xt.t.Concepts {
				rest = append(rest, linkConceptText(xt.t, c))
			}
		}
	}
	var texts []string
	if len(rest) > 0 {
		for _, c := range chapters {
			texts = append(texts, c.Title)
		}
		texts = append(texts, rest...)
	}
	vecs, jobStatus, model := map[string][]float32{}, "", ""
	if s.embed != nil && len(texts) > 0 {
		model = s.embed.model
		switch {
		case spend:
			if job, err := s.embed.startJob(ctx, owner, recordID); err != nil {
				jobStatus = "unavailable"
				vecs, _ = cachedVectors(ctx, s.pool, model, texts)
			} else {
				r := s.embed.embedAll(ctx, job, texts)
				vecs, jobStatus = r.vecs, r.status
				final := "done"
				if r.status == "failed" {
					final = "failed"
				}
				s.embed.endJob(context.WithoutCancel(ctx), job, final) // over_budget already ended itself
			}
		default:
			jobStatus = "cache"
			if vecs, err = cachedVectors(ctx, s.pool, model, texts); err != nil {
				return nil, err
			}
		}
	}
	// vectors_missing: what this mapping wanted and the cache (or the job) did not give. Only with an
	// embedding model: without one no vector will ever appear.
	missing := []string{}
	if s.embed != nil {
		seen := map[string]bool{}
		for _, t := range texts {
			if k := textKey(t); vecs[k] == nil && !seen[k] && embedText(t) != "" {
				seen[k] = true
				missing = append(missing, k)
			}
		}
		sort.Strings(missing)
	}
	for i := range chapters {
		chapters[i].vec = vecs[textKey(chapters[i].Title)]
	}
	var chapterVecs [][]float32
	for _, c := range chapters {
		if c.vec != nil {
			chapterVecs = append(chapterVecs, c.vec)
		}
	}
	bookVec := meanVector(chapterVecs)
	for i, l := range modLinks {
		mt := modBySlug[l.Slug]
		if c, ok := cosine(bookVec, vecs[textKey(topicEmbedText(mt.xt.t))]); ok {
			l = liveModuleEmbed.apply(l, c)
			rc, e := round4(c), round4(liveModuleEmbed.signal(c))
			l.Method.Embed = &linkEmbed{Model: model, Job: jobStatus, TopicCosine: &rc, Signal: &e}
		}
		modLinks[i] = seedLink(l, mt, recordID)
	}
	sortLinks(modLinks)
	for _, l := range keepModuleLinks(modLinks) {
		l.Method.TopicTitle = modXT[l.Slug].t.Title
		all = append(all, mappedLink{kind: "module", link: l, xt: modXT[l.Slug]})
	}
	for i := range all {
		m := &all[i]
		if m.link.Band == "weak" || len(chapters) == 0 {
			continue
		}
		concepts := conceptsOf(m.xt)
		have, want := 0, len(chapters)+len(concepts)
		for j := range concepts {
			concepts[j].vec = vecs[textKey(linkConceptText(m.xt.t, m.xt.t.Concepts[j]))]
			if concepts[j].vec != nil {
				have++
			}
		}
		have += len(chapterVecs)
		m.concepts = concepts
		m.cells = s.xw.scoreCells(chapters, concepts, model)
		if s.embed != nil {
			e := m.link.Method.Embed // a module link's, set above with its signal
			if e == nil {
				e = &linkEmbed{Model: model, Job: jobStatus}
				if c, ok := cosine(bookVec, vecs[textKey(topicEmbedText(m.xt.t))]); ok {
					r := round4(c)
					e.TopicCosine = &r // a built-in link's: recorded, not scored (its anchors carry the prior)
				}
			}
			e.Vectors = "some"
			switch have {
			case 0:
				e.Vectors = "none"
			case want:
				e.Vectors = "all"
			}
			m.link.Method.Embed = e
		}
	}
	return &bookMapping{all: all, chapters: chapters, mods: mods, modsStamp: modsStamp, missing: missing}, nil
}

// writeMap replaces the book's links and cells with bm, in one transaction.
func (s *bookService) writeMap(ctx context.Context, owner, recordID string, bm *bookMapping) error {
	all, mods, modsStamp := bm.all, bm.mods, bm.modsStamp
	return pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		if _, err := tx.Exec(ctx, `DELETE FROM rh.book_topic_links WHERE owner_id = $1 AND record_id = $2 AND topic_kind = 'builtin'`, owner, recordID); err != nil {
			return err
		}
		// A live module link whose module is gone, or whose slug now names a different module, turns
		// topic_gone and is kept with its cells. The other live module links are re-scored below.
		var slugs, stamps []string
		for _, m := range mods {
			slugs, stamps = append(slugs, m.xt.t.Slug), append(stamps, m.stamp)
		}
		if _, err := tx.Exec(ctx, `UPDATE rh.book_topic_links l SET state = 'topic_gone'
			WHERE l.owner_id = $1 AND l.record_id = $2 AND l.topic_kind = 'module' AND l.state = 'live'
			  AND NOT EXISTS (SELECT 1 FROM unnest($3::text[], $4::text[]) AS m(slug, stamp) WHERE m.slug = l.topic_slug AND m.stamp = l.topic_stamp)`,
			owner, recordID, slugs, stamps); err != nil {
			return err
		}
		if _, err := tx.Exec(ctx, `DELETE FROM rh.book_topic_links WHERE owner_id = $1 AND record_id = $2 AND topic_kind = 'module' AND state = 'live'`, owner, recordID); err != nil {
			return err
		}
		for _, m := range all {
			meth, _ := json.Marshal(m.link.Method)
			// A gone row under the SAME stamp is the same module, published again: it is live again.
			if _, err := tx.Exec(ctx, `DELETE FROM rh.book_gap_cells WHERE owner_id = $1 AND record_id = $2 AND topic_kind = $3 AND topic_slug = $4 AND topic_stamp = $5`,
				owner, recordID, m.kind, m.link.Slug, m.link.Stamp); err != nil {
				return err
			}
			if _, err := tx.Exec(ctx, `INSERT INTO rh.book_topic_links (owner_id, record_id, topic_kind, topic_slug, topic_stamp, score, band, method)
				VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb)
				ON CONFLICT (owner_id, record_id, topic_kind, topic_slug, topic_stamp) DO UPDATE SET score = EXCLUDED.score, band = EXCLUDED.band,
				  method = EXCLUDED.method, state = 'live', mapped_at = now()`,
				owner, recordID, m.kind, m.link.Slug, m.link.Stamp, m.link.Score, m.link.Band, string(meth)); err != nil {
				return err
			}
			if err := insertCells(ctx, tx, owner, recordID, m.kind, m.link.Slug, m.link.Stamp, m.cells); err != nil {
				return err
			}
		}
		if _, err := tx.Exec(ctx, `UPDATE rh.user_books SET modules_stamp = $3, vectors_missing = $4 WHERE owner_id = $1 AND record_id = $2`, owner, recordID, modsStamp, bm.missing); err != nil {
			return err
		}
		// P5: this book's part of the owner's missing-module candidates, from the cells just written.
		return s.writeCandidates(ctx, tx, owner, recordID, bm)
	})
}

func insertCells(ctx context.Context, tx pgx.Tx, owner, recordID, kind, slug, stamp string, cells []gapCell) error {
	if len(cells) == 0 {
		return nil
	}
	n := len(cells)
	secs, concepts, verdicts, bases, evs := make([]string, n), make([]string, n), make([]string, n), make([]string, n), make([]string, n)
	scores := make([]float64, n)
	for i, c := range cells {
		ev, _ := json.Marshal(c.Evidence)
		secs[i], concepts[i], verdicts[i], bases[i], scores[i], evs[i] = c.SectionID, c.ConceptID, c.Verdict, c.Basis, c.Score, string(ev)
	}
	_, err := tx.Exec(ctx, `INSERT INTO rh.book_gap_cells (owner_id, record_id, topic_kind, topic_slug, topic_stamp, section_id, concept_id, verdict, basis, score, evidence)
		SELECT $1, $2, $3, $4, $5, u.section_id::uuid, u.concept_id, u.verdict, u.basis, u.score, u.evidence::jsonb
		FROM unnest($6::text[], $7::text[], $8::text[], $9::text[], $10::float8[], $11::text[]) AS u(section_id, concept_id, verdict, basis, score, evidence)`,
		owner, recordID, kind, slug, stamp, secs, concepts, verdicts, bases, scores, evs)
	return err
}

// markModuleGone: a deleted module's links turn topic_gone, in the delete's own transaction (modules.go).
func markModuleGone(ctx context.Context, tx pgx.Tx, owner, slug string) error {
	_, err := tx.Exec(ctx, `UPDATE rh.book_topic_links SET state = 'topic_gone'
		WHERE owner_id = $1 AND topic_kind = 'module' AND topic_slug = $2 AND state = 'live'`, owner, slug)
	return err
}

// ---------------------------------------------------------------- the matrix (reads)

type gapSectionView struct {
	ID       string `json:"id"`
	Ord      int    `json:"ord"`
	Title    string `json:"title"`
	Origin   string `json:"origin"`   // source | operator (the owner's pasted TOC)
	Coverage string `json:"coverage"` // the strongest verdict along the row
}

type gapConceptView struct {
	ID       string `json:"id"`
	Title    string `json:"title"`
	Coverage string `json:"coverage"` // the strongest verdict down the column
	Status   string `json:"status"`   // visible | mentioned | the TOC wording
}

// BookGapView is one link's F3 matrix (design §1 F3, §4 step 6).
type BookGapView struct {
	Kind              string           `json:"kind"`
	Topic             string           `json:"topic"`
	Title             string           `json:"title"`
	State             string           `json:"state"`
	Note              string           `json:"note,omitempty"` // why a gone link is gone
	Band              string           `json:"band"`
	Score             float64          `json:"score"`
	Evidence          string           `json:"evidence"` // "table of contents" | "pasted table of contents" | "none"
	AbsentWording     string           `json:"absent_wording"`
	Sections          []gapSectionView `json:"sections"`
	Concepts          []gapConceptView `json:"concepts"`
	Cells             []gapCell        `json:"cells"`
	SectionsCovered   int              `json:"sections_covered"`   // rows with covers or partial
	ConceptsVisible   int              `json:"concepts_visible"`   // columns with covers or partial
	SectionsUncovered []string         `json:"sections_uncovered"` // section ids: beyond this topic (gaps within the match)
	ConceptsUnvisited []gapConceptView `json:"concepts_unvisited"` // never "not covered": see tocAbsentWording
}

// BookGapSummary is one link's matrix in a line (BookView.gaps).
type BookGapSummary struct {
	Kind              string   `json:"kind"`
	Topic             string   `json:"topic"`
	Title             string   `json:"title"`
	State             string   `json:"state"`
	Sections          int      `json:"sections"`
	SectionsCovered   int      `json:"sections_covered"`
	Concepts          int      `json:"concepts"`
	ConceptsVisible   int      `json:"concepts_visible"`
	ConceptsUnvisited []string `json:"concepts_unvisited"` // "<title>: <wording>"
}

// conceptStatus: what a column's strongest verdict lets us say.
func conceptStatus(coverage string) string {
	switch coverage {
	case "covers", "partial":
		return "visible"
	case "mentions":
		return "mentioned"
	case "ambiguous":
		return tocUnclearWording
	}
	return tocAbsentWording
}

// gaps reads the matrices of one owner's book: every link that has cells (kind/topic "" = all), live
// links first. A book with no chapter list has none.
func (s *bookService) gaps(ctx context.Context, owner, recordID, kind, topic string) ([]BookGapView, error) {
	lrows, err := s.pool.Query(ctx, `SELECT topic_kind, topic_slug, topic_stamp, state, band, score::float8, method FROM rh.book_topic_links
		WHERE owner_id = $1 AND record_id = $2 AND ($3 = '' OR topic_kind = $3) AND ($4 = '' OR topic_slug = $4)
		ORDER BY (state <> 'live'), score DESC, topic_kind, topic_slug, mapped_at DESC`, owner, recordID, kind, topic)
	if err != nil {
		return nil, err
	}
	type key struct{ kind, slug, stamp string }
	var views []BookGapView
	var keys []key
	for lrows.Next() {
		var v BookGapView
		var k key
		var method []byte
		if err := lrows.Scan(&k.kind, &k.slug, &k.stamp, &v.State, &v.Band, &v.Score, &method); err != nil {
			lrows.Close()
			return nil, err
		}
		v.Kind, v.Topic = k.kind, k.slug
		var m linkMethod
		_ = json.Unmarshal(method, &m)
		v.Title = m.TopicTitle
		if xt := s.xwTopic(BookLinkView{Kind: k.kind, Topic: k.slug}); xt != nil {
			v.Title = xt.t.Title
		}
		if v.State == "topic_gone" {
			v.Note = moduleGoneWording
		}
		views, keys = append(views, v), append(keys, k)
	}
	lrows.Close()
	if err := lrows.Err(); err != nil {
		return nil, err
	}
	out := []BookGapView{}
	for i, k := range keys {
		v := views[i]
		rows, err := s.pool.Query(ctx, `SELECT c.section_id::text, c.concept_id, c.verdict, c.basis, COALESCE(c.score, 0)::float8, c.evidence,
				s.ord, s.title, s.owner_id IS NOT NULL
			FROM rh.book_gap_cells c JOIN rh.book_sections s ON s.id = c.section_id
			WHERE c.owner_id = $1 AND c.record_id = $2 AND c.topic_kind = $3 AND c.topic_slug = $4 AND c.topic_stamp = $5
			ORDER BY s.owner_id IS NOT NULL, s.ord, (c.evidence->>'concept_ord')::int, c.concept_id`, owner, recordID, k.kind, k.slug, k.stamp)
		if err != nil {
			return nil, err
		}
		secIdx, conIdx := map[string]int{}, map[string]int{}
		operator := false
		for rows.Next() {
			var c gapCell
			var ev []byte
			var sec gapSectionView
			var op bool
			if err := rows.Scan(&c.SectionID, &c.ConceptID, &c.Verdict, &c.Basis, &c.Score, &ev, &sec.Ord, &sec.Title, &op); err != nil {
				rows.Close()
				return nil, err
			}
			_ = json.Unmarshal(ev, &c.Evidence)
			sec.ID, sec.Origin, sec.Coverage = c.SectionID, "source", "none"
			if op {
				sec.Origin, operator = "operator", true
			}
			if _, ok := secIdx[c.SectionID]; !ok {
				secIdx[c.SectionID] = len(v.Sections)
				v.Sections = append(v.Sections, sec)
			}
			if _, ok := conIdx[c.ConceptID]; !ok {
				conIdx[c.ConceptID] = len(v.Concepts)
				v.Concepts = append(v.Concepts, gapConceptView{ID: c.ConceptID, Title: c.Evidence.ConceptQuote, Coverage: "none"})
			}
			if r := &v.Sections[secIdx[c.SectionID]]; verdictRank[c.Verdict] > verdictRank[r.Coverage] {
				r.Coverage = c.Verdict
			}
			if r := &v.Concepts[conIdx[c.ConceptID]]; verdictRank[c.Verdict] > verdictRank[r.Coverage] {
				r.Coverage = c.Verdict
			}
			v.Cells = append(v.Cells, c)
		}
		rows.Close()
		if err := rows.Err(); err != nil {
			return nil, err
		}
		if len(v.Cells) == 0 {
			continue // a weak link, or a book without chapters: no matrix
		}
		v.Evidence, v.AbsentWording = "table of contents", tocAbsentWording
		if operator {
			v.Evidence = "pasted table of contents"
		}
		v.SectionsUncovered, v.ConceptsUnvisited = []string{}, []gapConceptView{}
		for _, sec := range v.Sections {
			if verdictRank[sec.Coverage] >= verdictRank["partial"] {
				v.SectionsCovered++
			} else {
				v.SectionsUncovered = append(v.SectionsUncovered, sec.ID)
			}
		}
		for j := range v.Concepts {
			c := &v.Concepts[j]
			c.Status = conceptStatus(c.Coverage)
			if verdictRank[c.Coverage] >= verdictRank["partial"] {
				v.ConceptsVisible++
			} else {
				v.ConceptsUnvisited = append(v.ConceptsUnvisited, *c)
			}
		}
		out = append(out, v)
	}
	return out, nil
}

func gapSummaries(gs []BookGapView) []BookGapSummary {
	out := []BookGapSummary{}
	for _, g := range gs {
		s := BookGapSummary{Kind: g.Kind, Topic: g.Topic, Title: g.Title, State: g.State, Sections: len(g.Sections), SectionsCovered: g.SectionsCovered,
			Concepts: len(g.Concepts), ConceptsVisible: g.ConceptsVisible, ConceptsUnvisited: []string{}}
		for _, c := range g.ConceptsUnvisited {
			s.ConceptsUnvisited = append(s.ConceptsUnvisited, c.Title+": "+c.Status)
		}
		out = append(out, s)
	}
	return out
}

// BookCandidateSection: a chapter no LIVE link covers (no covers or partial cell): a missing-module
// candidate (design §4 step 7). P3 lists them per book; merging across books and building is P5.
type BookCandidateSection struct {
	SectionID string `json:"section_id"`
	Ord       int    `json:"ord"`
	Title     string `json:"title"`
	Origin    string `json:"origin"`
	Unclear   bool   `json:"unclear"` // some live link's cell is ambiguous: the judge (P4) may still cover it
}

// candidates: the book's scored chapters (the first maxSectionsUsed) that no live link covers. Gone
// links never count, so a deleted module's chapters come back here.
func (s *bookService) candidates(ctx context.Context, owner, recordID string) ([]BookCandidateSection, error) {
	_, secs, _, err := bookLinkInputs(ctx, s.pool, owner, recordID)
	if err != nil {
		return nil, err
	}
	rows, err := s.pool.Query(ctx, `SELECT c.section_id::text, max(CASE c.verdict WHEN 'covers' THEN 4 WHEN 'partial' THEN 3 WHEN 'mentions' THEN 2 WHEN 'ambiguous' THEN 1 ELSE 0 END)
		FROM rh.book_gap_cells c JOIN rh.book_topic_links l USING (owner_id, record_id, topic_kind, topic_slug, topic_stamp)
		WHERE c.owner_id = $1 AND c.record_id = $2 AND l.state = 'live' GROUP BY c.section_id`, owner, recordID)
	if err != nil {
		return nil, err
	}
	best := map[string]int{}
	for rows.Next() {
		var id string
		var r int
		if err := rows.Scan(&id, &r); err != nil {
			rows.Close()
			return nil, err
		}
		best[id] = r
	}
	rows.Close()
	if err := rows.Err(); err != nil {
		return nil, err
	}
	out := []BookCandidateSection{}
	for _, c := range cellSections(secs) {
		if best[c.ID] >= verdictRank["partial"] {
			continue
		}
		out = append(out, BookCandidateSection{SectionID: c.ID, Ord: c.Ord, Title: c.Title, Origin: c.Origin, Unclear: best[c.ID] == verdictRank["ambiguous"]})
	}
	sort.SliceStable(out, func(i, j int) bool { return out[i].Ord < out[j].Ord })
	return out, nil
}

// ---------------------------------------------------------------- handler

func (a *app) bookGaps(w http.ResponseWriter, r *http.Request) {
	if !a.booksAvailable(w) {
		return
	}
	kind := r.URL.Query().Get("kind")
	topic := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("topic")))
	if kind != "" && kind != "builtin" && kind != "module" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "kind must be builtin or module"})
		return
	}
	if topic != "" && !slugRE.MatchString(topic) {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "topic must be a slug"})
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 15*time.Second)
	defer cancel()
	g, err := a.books.Gaps(ctx, userFrom(r).ID, r.PathValue("id"), kind, topic)
	if err != nil {
		bookError(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, g)
}

// BookGaps is GET /api/books/{id}/gaps and the book_gaps tool.
type BookGaps struct {
	BookID string        `json:"book_id"`
	TOC    string        `json:"toc"`
	Note   string        `json:"note,omitempty"`
	Gaps   []BookGapView `json:"gaps"`
}

// Gaps reads one owner's book's matrices, re-mapping stale links first (as Get does).
func (s *bookService) Gaps(ctx context.Context, owner, id, kind, topic string) (BookGaps, error) {
	out := BookGaps{BookID: id, Gaps: []BookGapView{}}
	if !uuidRE.MatchString(id) {
		return out, errBookNotFound
	}
	if err := s.pool.QueryRow(ctx, `SELECT r.toc FROM rh.user_books u JOIN rh.book_records r ON r.id = u.record_id
		WHERE u.owner_id = $1 AND u.record_id = $2`, owner, id).Scan(&out.TOC); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return out, errBookNotFound
		}
		return out, err
	}
	if _, err := s.links(ctx, owner, id); err != nil {
		return out, err
	}
	g, err := s.gaps(ctx, owner, id, kind, topic)
	if err != nil {
		return out, err
	}
	out.Gaps = g
	if len(g) == 0 {
		_, secs, _, err := bookLinkInputs(ctx, s.pool, owner, id)
		if err != nil {
			return out, err
		}
		if len(cellSections(secs)) == 0 {
			out.Note = noTOCWording
		}
	}
	return out, nil
}
