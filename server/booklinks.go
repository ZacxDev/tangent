package main

// Books, phase P2 (claudedocs/book-mapping-design.md §4 steps 2-4, §7 P2): link a book on the
// owner's shelf to the built-in topics, deterministically and for $0.
//
//	A(book, topic)  anchor prior: the book's LCSH headings (rh.book_records.subjects, scheme lcsh)
//	                that are one of the topic's anchors in the crosswalk (lib/topic-anchors.json,
//	                exported into the study index as each topic's `anchors`). Each anchor is
//	                weighted by IDF across the crosswalk, so a heading several topics share counts
//	                for less; A = 1 - Π(1 - anchorHitWeight·w) over the hits.
//	L(book, topic)  lexical: for every chapter (plus the book's title), the best concept match
//	                S = idf mass of the section's words found in the concept / (its idf mass + k);
//	                L = the mean of the 3 best sections.
//	T = 0.4·A + 0.6·L; band strong (T ≥ linkStrong), ambiguous (T ≥ linkAmbiguous), else weak.
//
// The weights and thresholds are pinned below with the gold-set numbers that chose them
// (tests/fixtures/book-gold/, TestBookGoldSetTopicLinks). Embeddings (P3) and the LLM judge (P4)
// are later phases and are not called here.
//
// 🔴 The crosswalk is curated data: an anchor counts only when it is LISTED for the topic. LCSH
// broader terms are never walked (design §8: "Prisoner's dilemma game" is not under "Game theory").

import (
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"math"
	"net/http"
	"regexp"
	"sort"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
)

const (
	// p3-1: module links and the gap matrix (bookgaps.go); p3-2: module links' embedding signal and seed
	// links (§18). A new version re-maps every book on its next read ($0, cached vectors only).
	bookScorerVersion = "p3-2"
	anchorHitWeight   = 0.75 // one anchor unique to the topic gives A = 0.75; two give 0.94
	anchorCore        = "core"
	anchorRelated     = "related"
	// relatedAnchorFactor scales a RELATED anchor's weight (a heading Muse Ember judged broader or
	// narrower than the topic, lib/topic-anchors.json). Swept on the gold set (2026-12-26; same 10
	// books, no held-out set): every factor from 0.25 to 1.0 gives 10/10 top-3, 11/13 labels in the
	// top 3 and 4 strong links (all expected; the strong cap in linkBand removes Kahneman's two,
	// which hit only the related "Decision making"); 0.0 drops Kahneman to 9/10. 0.5 is the
	// smallest swept factor that keeps both margins: Kahneman's expected topics stay above its best
	// unexpected link (cognitive-biases 0.450 vs hedonic-treadmill 0.398; at 0.25 it is 0.395, below),
	// and Diamond, whose anchors are all related, stays ambiguous (0.269; 0.194 = weak at 0.25).
	relatedAnchorFactor = 0.5
	linkWeightAnchor    = 0.4 // design §4 step 4
	linkWeightLexical   = 0.6
	lexicalDamping      = 3.0 // k: a one-word section title cannot reach S = 1 on its own
	lexicalTopN         = 3
	minSharedWords      = 2 // a section and a concept must share at least this many words
	// Checked on the gold set (tests/fixtures/book-gold, 10 books, 2026-12-26; the same books, no
	// held-out set): strong at 0.45 gives 6 strong links, all expected topics (precision 1.00); the
	// highest unexpected link is 0.398 (Kahneman -> hedonic-treadmill), the negative controls peak at
	// 0.149, under the ambiguous floor. TestBookGoldSetTopicLinks prints the table.
	linkStrong      = 0.45
	linkAmbiguous   = 0.20
	maxStoredLinks  = 5
	maxSectionsUsed = 60 // a 600-row TOC is scored on its first 60 chapters

	// moduleEmbedLo / moduleEmbedHi: the module link's embedding scale (moduleEmbedScale). Calibrated
	// 2026-12-27 on the gold set with every one of the 46 built-in topics scored AS A MODULE (anchors
	// removed) against the 10 gold books, on the recorded bge-m3 vectors (books_gold_modulelinks_test.go;
	// design §18): 460 pairs, 13 expected; 184 have no cosine (4 books with no chapter list, words only).
	// Linked = band ambiguous or strong:
	//   words only (before):               P 0.455 R 0.385 F1 0.417 (tp 5 fp 6 fn 8)
	//   words + embedding at (0.60, 0.70): P 0.500 R 0.462 F1 0.480 (tp 6 fp 6 fn 7), in-sample
	//   leave-one-book-out (pooled):       P 0.462 R 0.462 F1 0.462 (tp 6 fp 7 fn 7)
	// (0.60, 0.70) lies inside the 31-set plateau of best in-sample F1 (Lo 0.58-0.62): unrelated pairs reach
	// 0.614 (Duhigg × cognitive-biases), so below 0.60 the cosine says nothing. The one gain is Diamond ×
	// why-civilizations-collapse (L 0.198, C 0.631); all 6 false positives are links the WORDS already made
	// ambiguous (Kahneman ×5, Doidge × how-exercise-changes-your-brain): the embedding adds no false
	// positive here, and cannot remove one. Strong is unchanged by design.
	moduleEmbedLo = 0.60
	moduleEmbedHi = 0.70
)

var lcshIDRE = regexp.MustCompile(`^sh[0-9]{8,10}$`)

// ---------------------------------------------------------------- the crosswalk

type lcshAnchor struct {
	ID    string `json:"id"`
	Label string `json:"label"`
	Role  string `json:"role,omitempty"` // core | related (lib/topic-anchors.mjs ROLES); "" outside the crosswalk
}

// topicAnchors is a topic's crosswalk entry as the exporter writes it: anchors, or an explicit
// "none" with the reason no LCSH heading fits.
type topicAnchors struct {
	LCSH []lcshAnchor `json:"lcsh,omitempty"`
	None string       `json:"none,omitempty"`
}

type xwTopic struct {
	t       *studyTopic
	anchors []lcshAnchor
	stamp   string
	docs    []conceptDoc
}

type conceptDoc struct {
	id     string
	tokens map[string]bool // the whole concept text (linkConceptText)
	core   map[string]bool // its title and takeaway only: what the concept IS (the gap matrix's covers test, bookgaps.go)
}

func newConceptDoc(t *studyTopic, c studyConcept) conceptDoc {
	return conceptDoc{id: c.ID, tokens: stemSet(linkConceptText(t, c)), core: stemSet(c.Title + " " + c.Takeaway)}
}

type crosswalk struct {
	topics []*xwTopic
	bySlug map[string]*xwTopic
	weight map[string]float64 // LCSH id -> IDF weight in (0, 1]
	idf    map[string]float64 // stemmed word -> IDF over every concept of every topic
	nDocs  int
}

// newCrosswalk reads every built-in topic's anchors from the study index and refuses an index
// whose crosswalk is incomplete or malformed: a topic with no entry, an entry with both anchors
// and "none" (or neither), an id that is not an LCSH subject id, an empty label, a duplicate id.
// Side-section lessons (idx.Sections) are not library topics and carry no anchors.
func newCrosswalk(idx *studyIndex) (*crosswalk, error) {
	if idx == nil || len(idx.Topics) == 0 {
		return nil, errors.New("crosswalk: no study index")
	}
	xw := &crosswalk{bySlug: map[string]*xwTopic{}, weight: map[string]float64{}, idf: map[string]float64{}}
	var problems []string
	df := map[string]int{}
	anchored := 0
	for _, t := range idx.Topics {
		a := t.Anchors
		switch {
		case a == nil:
			problems = append(problems, t.Slug+": no crosswalk entry (give lcsh anchors or none)")
			continue
		case len(a.LCSH) > 0 && strings.TrimSpace(a.None) != "":
			problems = append(problems, t.Slug+": both anchors and none")
			continue
		case len(a.LCSH) == 0 && strings.TrimSpace(a.None) == "":
			problems = append(problems, t.Slug+": neither anchors nor a reason for none")
			continue
		}
		seen := map[string]bool{}
		for _, an := range a.LCSH {
			switch {
			case !lcshIDRE.MatchString(an.ID):
				problems = append(problems, fmt.Sprintf("%s: %q is not an LCSH subject id", t.Slug, an.ID))
			case strings.TrimSpace(an.Label) == "" || len(an.Label) > 200:
				problems = append(problems, fmt.Sprintf("%s: %s has no usable label", t.Slug, an.ID))
			case seen[an.ID]:
				problems = append(problems, fmt.Sprintf("%s: %s listed twice", t.Slug, an.ID))
			case an.Role != anchorCore && an.Role != anchorRelated:
				problems = append(problems, fmt.Sprintf("%s: %s has role %q (want core or related)", t.Slug, an.ID, an.Role))
			}
			if !seen[an.ID] {
				df[an.ID]++
			}
			seen[an.ID] = true
		}
		if len(a.LCSH) > 0 {
			anchored++
		}
		xt := &xwTopic{t: t, anchors: a.LCSH}
		xw.topics = append(xw.topics, xt)
		xw.bySlug[t.Slug] = xt
	}
	if len(problems) > 0 {
		return nil, fmt.Errorf("crosswalk: %s", strings.Join(problems, "; "))
	}
	// Anchor IDF: an id one topic lists weighs 1; one that k topics list weighs ln(1+N/k)/ln(1+N).
	n := float64(anchored)
	for id, k := range df {
		xw.weight[id] = math.Log(1+n/float64(k)) / math.Log(1+n)
	}
	// Word IDF over the concept corpus (every concept of every built-in topic).
	wordDF := map[string]int{}
	for _, xt := range xw.topics {
		for _, c := range xt.t.Concepts {
			d := newConceptDoc(xt.t, c)
			for w := range d.tokens {
				wordDF[w]++
			}
			xt.docs = append(xt.docs, d)
			xw.nDocs++
		}
		xt.stamp = topicStamp(xt)
	}
	for w, k := range wordDF {
		xw.idf[w] = math.Log(1 + float64(xw.nDocs)/float64(k))
	}
	return xw, nil
}

// linkConceptText: what a concept is about (design §4 step 3): the topic title, the concept's title,
// takeaway and explanation, and the glossary terms it uses.
func linkConceptText(t *studyTopic, c studyConcept) string {
	parts := []string{t.Title, c.Title, c.Takeaway}
	parts = append(parts, c.Explain...)
	for _, g := range termsByKey(t.terms, c.Terms) {
		parts = append(parts, g.Term)
	}
	return strings.Join(parts, " ")
}

// topicStamp: the version of the topic a link was scored against (design §2 topic_stamp).
func topicStamp(xt *xwTopic) string {
	h := sha256.New()
	fmt.Fprintf(h, "%s\x00%s\x00", bookScorerVersion, xt.t.Slug)
	for _, a := range xt.anchors {
		fmt.Fprintf(h, "%s=%s=%s\x00", a.ID, a.Label, a.Role)
	}
	for _, c := range xt.t.Concepts {
		fmt.Fprintf(h, "%s\x00%s\x00", c.ID, linkConceptText(xt.t, c))
	}
	return hex.EncodeToString(h.Sum(nil))
}

// ---------------------------------------------------------------- words

var linkStopwords = map[string]bool{
	"book": true, "chapter": true, "part": true, "introduction": true, "conclusion": true, "conclusions": true,
	"new": true, "one": true, "two": true, "your": true, "our": true, "you": true, "we": true, "they": true,
	"their": true, "from": true, "into": true, "can": true, "not": true, "but": true, "more": true, "than": true,
	"this": true, "that": true, "when": true, "who": true, "all": true, "has": true, "have": true, "was": true,
	"were": true, "will": true, "would": true, "there": true, "which": true, "his": true, "her": true, "she": true,
	"him": true, "them": true, "out": true, "up": true, "us": true, "so": true, "if": true, "no": true, "its": true,
	"other": true, "some": true, "such": true, "only": true, "also": true, "just": true, "most": true, "very": true,
}

// linkStem is a deliberately crude, deterministic stemmer: "memories" = "memory", "habits" = "habit",
// "persuasion" = "persuade" (both "persua"). Its only job is to make section and concept words meet.
// Not claim_chat.go's stem, which by design never joins different words: this one joins on a
// 6-letter prefix, because a chapter title and a lesson rarely use the same word form.
func linkStem(w string) string {
	switch {
	case len(w) > 4 && strings.HasSuffix(w, "ies"):
		w = w[:len(w)-3] + "y"
	case len(w) > 3 && strings.HasSuffix(w, "s") && !strings.HasSuffix(w, "ss"):
		w = w[:len(w)-1]
	}
	if r := []rune(w); len(r) > 6 {
		w = string(r[:6])
	}
	return w
}

func stemSet(s string) map[string]bool {
	out := map[string]bool{}
	for _, w := range words(s) {
		if len(w) < 3 || stopwords[w] || linkStopwords[w] {
			continue
		}
		out[linkStem(w)] = true
	}
	return out
}

// normHeading compares subject headings: case, spacing, trailing ISBD full stop and the
// subdivision separator ("--", " -- ", "—") are not significant.
func normHeading(s string) string {
	s = strings.ToLower(strings.TrimSpace(s))
	s = strings.ReplaceAll(s, "—", "--")
	parts := strings.Split(s, "--")
	for i, p := range parts {
		parts[i] = strings.Join(strings.Fields(strings.TrimRight(strings.TrimSpace(p), ".")), " ")
	}
	return strings.Join(parts, " -- ")
}

// headingHits: a book heading counts for an anchor when it IS the anchor's heading or one of its
// subdivisions ("Advertising -- Psychological aspects" for anchor "Advertising").
func headingHits(heading, anchorLabel string) bool {
	h, a := normHeading(heading), normHeading(anchorLabel)
	return a != "" && (h == a || strings.HasPrefix(h, a+" -- "))
}

// ---------------------------------------------------------------- scoring

type linkSection struct {
	Title string
	Kind  string // chapter | title | subject
	// A stored section (bookLinkInputs) also carries its row: the gap matrix (bookgaps.go) cites it.
	ID, Quote, DocID, Origin string
	Ord                      int
}

type anchorHit struct {
	ID      string  `json:"id"`
	Label   string  `json:"label"`
	Role    string  `json:"role"`
	Heading string  `json:"heading"` // the book's own heading that matched
	Weight  float64 `json:"weight"`
}

type lexicalHit struct {
	Section string  `json:"section"`
	Concept string  `json:"concept"`
	Score   float64 `json:"score"`
}

type linkMethod struct {
	Version    string     `json:"version"`
	TopicTitle string     `json:"topic_title,omitempty"` // a module's title when it was mapped (kept for a gone link)
	Embed      *linkEmbed `json:"embed,omitempty"`       // P3 (bookgaps.go): the vectors behind this link's matrix; §18: a module link's embedding signal
	Seed       *linkSeed  `json:"seed,omitempty"`        // §18: a seed link (bookgaps.go seedLink): this book seeded the module's build
	Anchor     struct {
		Score float64     `json:"score"`
		Hits  []anchorHit `json:"hits"`
	} `json:"anchor"`
	Lexical struct {
		Score float64      `json:"score"`
		Top   []lexicalHit `json:"top"`
	} `json:"lexical"`
}

type topicLink struct {
	Slug   string
	Stamp  string
	Score  float64
	Band   string
	Method linkMethod
}

func round4(x float64) float64 { return math.Round(x*1e4) / 1e4 }

// linkBand: bandFor, except that 🔴 related anchor hits can never make a link strong on their own.
// A strong link needs a core anchor hit, or a lexical signal that is strong without any anchor
// (0.6·L ≥ linkStrong); otherwise a score over the line is capped at ambiguous.
func linkBand(score float64, coreHit bool, lexical float64) string {
	b := bandFor(score)
	if b == "strong" && !coreHit && linkWeightLexical*lexical < linkStrong {
		return "ambiguous"
	}
	return b
}

// ---------------------------------------------------------------- module links: the embedding signal

// moduleEmbedScale turns a MODULE link's embedding cosine into the signal E in [0, 1] that takes the
// anchor prior's place in its score (a module has no anchors): E = clamp((C - Lo) / (Hi - Lo), 0, 1),
// T = linkWeightLexical·L + linkWeightAnchor·E. C = cos(the book's mean chapter vector, the module's
// topic text: topicEmbedText) — the same quantity every link records as method.embed.topic_cosine.
// The band is linkBand's with no core hit: an embedding alone can lift a module link to ambiguous (it
// gets a gap matrix, and so the judge band) but never to strong, as a related anchor cannot (§12.1).
// Strong comes from the chapters' words (0.6·L ≥ linkStrong) or from the seed (seedLink).
// Lo and Hi: see moduleEmbedLo.
type moduleEmbedScale struct{ Lo, Hi float64 }

var liveModuleEmbed = moduleEmbedScale{Lo: moduleEmbedLo, Hi: moduleEmbedHi}

func (sc moduleEmbedScale) signal(cos float64) float64 {
	if sc.Hi <= sc.Lo {
		return 0
	}
	return min(max((cos-sc.Lo)/(sc.Hi-sc.Lo), 0), 1)
}

// apply re-scores a module link (scoreTopics' lexical link) with its topic cosine. Without a cosine
// (no vectors: no key, a book with no chapters, a cache miss on a read) the link is left as words made
// it. Deterministic: the same L and cosine give the same score and band.
func (sc moduleEmbedScale) apply(l topicLink, cos float64) topicLink {
	E := round4(sc.signal(cos))
	L := l.Method.Lexical.Score
	l.Score = round4(linkWeightLexical*L + linkWeightAnchor*E)
	l.Band = linkBand(l.Score, false, L)
	return l
}

func bandFor(score float64) string {
	switch {
	case score >= linkStrong:
		return "strong"
	case score >= linkAmbiguous:
		return "ambiguous"
	}
	return "weak"
}

// linkSections: what the lexical score reads. The book's title always; its chapters when it has
// any (parts and front/back matter never); its LCSH headings only when it has no chapter list, so
// a subject-level book still has text to match (design §3: "mapped at the subject level").
func linkSections(title string, secs []linkSection, headings []string) []linkSection {
	out := []linkSection{{Title: title, Kind: "title"}}
	n := 0
	seen := map[string]bool{}
	for _, s := range secs {
		if s.Kind != "chapter" || seen[s.Title] { // a title listed twice counts once
			continue
		}
		seen[s.Title] = true
		if n == maxSectionsUsed {
			break
		}
		out = append(out, s)
		n++
	}
	if n == 0 {
		for _, h := range headings {
			out = append(out, linkSection{Title: h, Kind: "subject"})
		}
	}
	return out
}

// sectionScore is S(section, concept): the share of the section's informative words (IDF mass)
// that the concept text also uses, damped by lexicalDamping.
func (xw *crosswalk) sectionScore(sec map[string]bool, d conceptDoc) float64 {
	return xw.overlapScore(sec, d.tokens)
}

// overlapScore: sectionScore against any token set (bookgaps.go also scores a concept's core).
func (xw *crosswalk) overlapScore(sec map[string]bool, tokens map[string]bool) float64 {
	var hit, total float64
	shared := 0
	for w := range sec {
		idf, ok := xw.idf[w]
		if !ok {
			idf = math.Log(1 + float64(xw.nDocs)) // a word no concept uses: maximally informative
		}
		total += idf
		if tokens[w] {
			hit += idf
			shared++
		}
	}
	// One shared word is a coincidence, not a match: "Continue", "Basics" and "Switch" (chapters of
	// a C manual) each met some lesson's prose and lifted unrelated topics (gold set, 2026-12-26).
	if total == 0 || shared < minSharedWords {
		return 0
	}
	return hit / (total + lexicalDamping)
}

// score links one book to every built-in topic. Deterministic: the same inputs give the same
// links, in the same order (score descending, then slug).
func (xw *crosswalk) score(title string, secs []linkSection, headings []string) []topicLink {
	return xw.scoreTopics(xw.topics, title, secs, headings)
}

// scoreTopics scores the book against topics: the crosswalk's (score) or the owner's modules (which
// have no anchors, so A = 0 and a strong link needs the chapters alone: linkBand).
func (xw *crosswalk) scoreTopics(topics []*xwTopic, title string, secs []linkSection, headings []string) []topicLink {
	scored := linkSections(title, secs, headings)
	tokens := make([]map[string]bool, len(scored))
	for i, s := range scored {
		tokens[i] = stemSet(s.Title)
	}
	var out []topicLink
	for _, xt := range topics {
		var m linkMethod
		m.Version = bookScorerVersion
		m.Anchor.Hits = []anchorHit{}
		m.Lexical.Top = []lexicalHit{}
		miss := 1.0
		coreHit := false
		for _, a := range xt.anchors {
			for _, h := range headings {
				if headingHits(h, a.Label) {
					w := xw.weight[a.ID]
					if a.Role == anchorRelated {
						w *= relatedAnchorFactor
					} else {
						coreHit = true
					}
					m.Anchor.Hits = append(m.Anchor.Hits, anchorHit{ID: a.ID, Label: a.Label, Role: a.Role, Heading: h, Weight: round4(w)})
					miss *= 1 - anchorHitWeight*w
					break
				}
			}
		}
		A := 1 - miss
		var best []lexicalHit
		for i, s := range scored {
			var bh lexicalHit
			for _, d := range xt.docs {
				if v := xw.sectionScore(tokens[i], d); v > bh.Score {
					bh = lexicalHit{Section: s.Title, Concept: d.id, Score: v}
				}
			}
			if bh.Score > 0 {
				best = append(best, bh)
			}
		}
		sort.SliceStable(best, func(i, j int) bool { return best[i].Score > best[j].Score })
		var L float64
		for i := 0; i < lexicalTopN && i < len(best); i++ {
			L += best[i].Score
			best[i].Score = round4(best[i].Score)
			m.Lexical.Top = append(m.Lexical.Top, best[i])
		}
		L /= lexicalTopN
		m.Anchor.Score, m.Lexical.Score = round4(A), round4(L)
		T := round4(linkWeightAnchor*A + linkWeightLexical*L)
		out = append(out, topicLink{Slug: xt.t.Slug, Stamp: xt.stamp, Score: T, Band: linkBand(T, coreHit, L), Method: m})
	}
	sort.SliceStable(out, func(i, j int) bool {
		if out[i].Score != out[j].Score {
			return out[i].Score > out[j].Score
		}
		return out[i].Slug < out[j].Slug
	})
	return out
}

// keepLinks: what is stored — the top maxStoredLinks with a score above zero, plus every topic an
// anchor hit (an anchored subject is never dropped from the record, however weak its chapters).
func keepLinks(all []topicLink) []topicLink {
	var out []topicLink
	for i, l := range all {
		if l.Score <= 0 {
			continue
		}
		if i < maxStoredLinks || len(l.Method.Anchor.Hits) > 0 {
			out = append(out, l)
		}
	}
	return out
}

// ---------------------------------------------------------------- store

// bookLinkInputs reads what the scorer needs for one owner's book: title, chapters (the public
// ones, or the owner's paste when there are none), and LCSH headings.
func bookLinkInputs(ctx context.Context, q pgxQuerier, owner, recordID string) (string, []linkSection, []string, error) {
	var title string
	var subjects []byte
	if err := q.QueryRow(ctx, `SELECT r.title, r.subjects FROM rh.user_books u JOIN rh.book_records r ON r.id = u.record_id
		WHERE u.owner_id = $1 AND u.record_id = $2`, owner, recordID).Scan(&title, &subjects); err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return "", nil, nil, errBookNotFound
		}
		return "", nil, nil, err
	}
	var subj []bookSubject
	_ = json.Unmarshal(subjects, &subj)
	var headings []string
	for _, s := range subj {
		if s.Scheme == "lcsh" {
			headings = append(headings, s.Label)
		}
	}
	rows, err := q.Query(ctx, `SELECT id::text, ord, title, kind, quote, doc_id::text, owner_id IS NOT NULL FROM rh.book_sections
		WHERE record_id = $1 AND (owner_id IS NULL OR owner_id = $2) ORDER BY (owner_id IS NOT NULL), ord`, recordID, owner)
	if err != nil {
		return "", nil, nil, err
	}
	defer rows.Close()
	var public, pasted []linkSection
	for rows.Next() {
		var s linkSection
		var op bool
		if err := rows.Scan(&s.ID, &s.Ord, &s.Title, &s.Kind, &s.Quote, &s.DocID, &op); err != nil {
			return "", nil, nil, err
		}
		s.Origin = "source"
		if op {
			s.Origin = "operator"
			pasted = append(pasted, s)
		} else {
			public = append(public, s)
		}
	}
	if err := rows.Err(); err != nil {
		return "", nil, nil, err
	}
	if len(public) == 0 {
		public = pasted
	}
	return title, public, headings, nil
}

type pgxQuerier interface {
	QueryRow(ctx context.Context, sql string, args ...any) pgx.Row
	Query(ctx context.Context, sql string, args ...any) (pgx.Rows, error)
}

// BookLinkView is one stored link as the API shows it.
type BookLinkView struct {
	Kind   string          `json:"kind"`
	Topic  string          `json:"topic"`
	Title  string          `json:"title,omitempty"`
	Score  float64         `json:"score"`
	Band   string          `json:"band"`
	State  string          `json:"state"`
	Method json.RawMessage `json:"method"`
}

// links reads one owner's book's links, re-mapping first when they are stale: none stored yet, one
// scored against a different version of its built-in topic (design §2: a built-in topic was edited),
// or the owner's published modules changed since the book was mapped (a module published, deleted,
// or its slug reused), or a live strong/ambiguous link lost its cells (a refresh's failed re-map).
// The re-map of a READ never spends: it uses cached vectors only.
func (s *bookService) links(ctx context.Context, owner, recordID string) ([]BookLinkView, error) {
	read := func() ([]BookLinkView, bool, error) {
		rows, err := s.pool.Query(ctx, `SELECT topic_kind, topic_slug, topic_stamp, score::float8, band, state, method FROM rh.book_topic_links
			WHERE owner_id = $1 AND record_id = $2 ORDER BY (state <> 'live'), score DESC, topic_slug, mapped_at DESC`, owner, recordID)
		if err != nil {
			return nil, false, err
		}
		defer rows.Close()
		out := []BookLinkView{}
		stale := false
		for rows.Next() {
			var v BookLinkView
			var stamp string
			if err := rows.Scan(&v.Kind, &v.Topic, &stamp, &v.Score, &v.Band, &v.State, &v.Method); err != nil {
				return nil, false, err
			}
			v.Title = linkTitle(v)
			if v.Kind == "builtin" && s.xw != nil {
				xt := s.xw.bySlug[v.Topic]
				if xt == nil || xt.stamp != stamp {
					stale = true
				} else {
					v.Title = xt.t.Title
				}
			}
			out = append(out, v)
		}
		return out, stale, rows.Err()
	}
	out, stale, err := read()
	if err != nil || s.xw == nil {
		return out, err
	}
	if !stale && len(out) > 0 {
		var mapped, cands *string
		if err := s.pool.QueryRow(ctx, `SELECT modules_stamp, candidates_version FROM rh.user_books WHERE owner_id = $1 AND record_id = $2`, owner, recordID).Scan(&mapped, &cands); err != nil {
			return nil, err
		}
		_, now, err := s.moduleTopics(ctx, s.pool, owner)
		if err != nil {
			return nil, err
		}
		// P5: a book whose candidates were never written under the current rules (mapped before
		// migration 010) is stale too, so its candidates appear on its next read.
		stale = mapped == nil || *mapped != now || cands == nil || *cands != candidatesVersion
	}
	if !stale && len(out) > 0 {
		// Self-heal: a LIVE strong or ambiguous link with no cells while the book has chapters is a
		// matrix that was lost (a record rebuilt by a refresh whose re-map of this owner failed: its
		// sections, and so the cells, cascaded away). Re-map it now, for $0.
		if err := s.pool.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM rh.book_topic_links l
				WHERE l.owner_id = $1 AND l.record_id = $2 AND l.state = 'live' AND l.band IN ('strong', 'ambiguous')
				  AND NOT EXISTS (SELECT 1 FROM rh.book_gap_cells c WHERE c.owner_id = l.owner_id AND c.record_id = l.record_id
				    AND c.topic_kind = l.topic_kind AND c.topic_slug = l.topic_slug AND c.topic_stamp = l.topic_stamp))
			AND EXISTS (SELECT 1 FROM rh.book_sections s WHERE s.record_id = $2 AND s.kind = 'chapter' AND (s.owner_id IS NULL OR s.owner_id = $1))`,
			owner, recordID).Scan(&stale); err != nil {
			return nil, err
		}
	}
	if !stale && len(out) > 0 && s.embed != nil {
		// §18: a vector this book's last mapping lacked now exists (another book's add, or a publish,
		// embedded it; or a words-only re-map committed after an embedded one): re-map, cache-only.
		if err := s.pool.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM rh.user_books u JOIN rh.text_embeddings e
				ON e.model = $3 AND e.text_sha256 = ANY(u.vectors_missing) WHERE u.owner_id = $1 AND u.record_id = $2)`,
			owner, recordID, s.embed.model).Scan(&stale); err != nil {
			return nil, err
		}
	}
	if len(out) == 0 || stale {
		if err := s.mapBook(ctx, owner, recordID, false); err != nil {
			return nil, err
		}
		out, _, err = read()
	}
	return out, err
}

// linkTitle: a module link's title as it was when mapped (method.topic_title), so a gone module still
// has a name.
func linkTitle(v BookLinkView) string {
	var m struct {
		TopicTitle string `json:"topic_title"`
	}
	_ = json.Unmarshal(v.Method, &m)
	return m.TopicTitle
}

// ---------------------------------------------------------------- the shelf, by topic

// BookShelfItem is one book in GET /api/books: enough for a list, with its stored links.
type BookShelfItem struct {
	ID        string          `json:"id"`
	OLEdition string          `json:"ol_edition"`
	Title     string          `json:"title"`
	Authors   json.RawMessage `json:"authors"`
	Year      *int            `json:"year"`
	TOC       string          `json:"toc"`
	Status    string          `json:"status"`
	Links     []BookLinkView  `json:"links"`
	// Attribution: the catalogues the shown data came from (P6, books.go bookAttribution).
	Attribution BookAttribution `json:"attribution"`
	Hint        string          `json:"hint,omitempty"` // books.go lccnHint (§18)
}

// List is the owner's shelf, newest first. topic != "": only books with a strong or ambiguous
// link to that topic (the lesson's Books panel). Links are read as stored (GET /api/books/{id}
// re-maps stale ones).
func (s *bookService) List(ctx context.Context, owner, topic string) ([]BookShelfItem, error) {
	rows, err := s.pool.Query(ctx, `SELECT r.id::text, r.ol_edition, r.title, r.authors, r.year, r.toc, u.status, r.refreshed_at, r.ol_work, r.lccn_edition,
			EXISTS (SELECT 1 FROM rh.book_sections s WHERE s.record_id = r.id AND s.owner_id = u.owner_id)
		FROM rh.user_books u JOIN rh.book_records r ON r.id = u.record_id
		WHERE u.owner_id = $1 AND ($2 = '' OR EXISTS (SELECT 1 FROM rh.book_topic_links l WHERE l.owner_id = u.owner_id
		  AND l.record_id = u.record_id AND l.topic_slug = $2 AND l.band IN ('strong', 'ambiguous') AND l.state = 'live'))
		ORDER BY u.added_at DESC, r.id`, owner, topic)
	if err != nil {
		return nil, err
	}
	out := []BookShelfItem{}
	var refreshed []time.Time
	for rows.Next() {
		var b BookShelfItem
		var at time.Time
		var work, lccnEdition *string
		var pasted bool
		if err := rows.Scan(&b.ID, &b.OLEdition, &b.Title, &b.Authors, &b.Year, &b.TOC, &b.Status, &at, &work, &lccnEdition, &pasted); err != nil {
			rows.Close()
			return nil, err
		}
		b.Hint = lccnHint(b.TOC, work, lccnEdition, pasted)
		b.Links = []BookLinkView{}
		out = append(out, b)
		refreshed = append(refreshed, at)
	}
	rows.Close()
	if err := rows.Err(); err != nil {
		return nil, err
	}
	for i := range out {
		s.refreshIfStale(out[i].ID, refreshed[i]) // P6: background, at most one at a time
	}
	for i := range out {
		if out[i].Attribution, err = bookAttribution(ctx, s.pool, out[i].ID); err != nil {
			return nil, err
		}
		lr, err := s.pool.Query(ctx, `SELECT topic_kind, topic_slug, score::float8, band, state, method FROM rh.book_topic_links
			WHERE owner_id = $1 AND record_id = $2 ORDER BY score DESC, topic_slug`, owner, out[i].ID)
		if err != nil {
			return nil, err
		}
		for lr.Next() {
			var v BookLinkView
			if err := lr.Scan(&v.Kind, &v.Topic, &v.Score, &v.Band, &v.State, &v.Method); err != nil {
				lr.Close()
				return nil, err
			}
			v.Title = linkTitle(v)
			if xt := s.xwTopic(v); xt != nil {
				v.Title = xt.t.Title
			}
			out[i].Links = append(out[i].Links, v)
		}
		lr.Close()
		if err := lr.Err(); err != nil {
			return nil, err
		}
	}
	return out, nil
}

func (s *bookService) xwTopic(v BookLinkView) *xwTopic {
	if s.xw == nil || v.Kind != "builtin" {
		return nil
	}
	return s.xw.bySlug[v.Topic]
}

func (a *app) booksList(w http.ResponseWriter, r *http.Request) {
	if !a.booksAvailable(w) {
		return
	}
	topic := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("topic")))
	if topic != "" && !slugRE.MatchString(topic) {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "topic must be a slug"})
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 10*time.Second)
	defer cancel()
	list, err := a.books.List(ctx, userFrom(r).ID, topic)
	if err != nil {
		bookError(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"books": list})
}
