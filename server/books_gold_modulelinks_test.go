package main

// Module links calibrated on the gold set (claudedocs/book-mapping-design.md §18): a MODULE has no
// anchors, so its link is scored from the chapters' words (L) and the embedding signal
// (moduleEmbedScale). To calibrate the signal without real modules, every gold built-in topic is scored
// AS A MODULE: anchors removed (crosswalk.adHocTopic), its title + lede as the topic text (topicEmbedText),
// against every gold book, on the recorded bge-m3 vectors (testdata/books/vectors). A pair is
// "expected" when the topic is one of the book's expected_topics.
//
// Measured: a link is "linked" at band ambiguous or strong (it gets a gap matrix), "strong" at strong.

import (
	"fmt"
	"math"
	"sort"
	"strings"
	"testing"
)

type goldLinkPair struct {
	book, slug string
	expected   bool
	lex        topicLink // anchors removed: words only (what a module link was before §18)
	cos        float64
	hasCos     bool
}

// goldModuleLinkPairs scores every gold book against slugs, each treated as a module. The cosine is the
// production one: the book's mean chapter vector (bookVec in prepareMap) against topicEmbedText; it is
// absent when the book has no chapters or any of its chapters, or the topic text, has no recorded vector.
func goldModuleLinkPairs(xw *crosswalk, g goldSet, vecs map[string][]float32, slugs []string) []goldLinkPair {
	var topics []*xwTopic
	for _, s := range slugs {
		topics = append(topics, xw.adHocTopic(xw.bySlug[s].t, "gold:"+s))
	}
	var out []goldLinkPair
	for _, b := range g.Books {
		var secs []linkSection
		for i, c := range b.Chapters {
			secs = append(secs, linkSection{Title: c, Kind: "chapter", ID: fmt.Sprint(i), Ord: i, Quote: c})
		}
		var cv [][]float32
		complete := true
		for _, c := range cellSections(secs) {
			if v := vecs[textKey(c.Title)]; v != nil {
				cv = append(cv, v)
			} else {
				complete = false
			}
		}
		var bookVec []float32
		if complete {
			bookVec = meanVector(cv)
		}
		links := xw.scoreTopics(topics, b.Title, secs, b.LCSH)
		for _, l := range links {
			p := goldLinkPair{book: b.ID, slug: l.Slug, expected: containsStr(b.ExpectedTopics, l.Slug), lex: l}
			p.cos, p.hasCos = cosine(bookVec, vecs[textKey(topicEmbedText(xw.bySlug[l.Slug].t))])
			out = append(out, p)
		}
	}
	sort.SliceStable(out, func(i, j int) bool {
		if out[i].book != out[j].book {
			return out[i].book < out[j].book
		}
		return out[i].slug < out[j].slug
	})
	return out
}

// predictModuleLink: the band a pair gets as a module link. sc nil: words only (before §18).
func predictModuleLink(p goldLinkPair, sc *moduleEmbedScale) topicLink {
	if sc == nil || !p.hasCos {
		return p.lex
	}
	return sc.apply(p.lex, p.cos)
}

type linkCounts struct{ tp, fp, fn int }

func (c linkCounts) prf() (p, r, f float64) {
	p, r = ratio(c.tp, c.tp+c.fp), ratio(c.tp, c.tp+c.fn)
	if p+r > 0 {
		f = 2 * p * r / (p + r)
	}
	return
}

func (c linkCounts) String() string {
	p, r, f := c.prf()
	return fmt.Sprintf("P %.3f R %.3f F1 %.3f (tp %d fp %d fn %d)", p, r, f, c.tp, c.fp, c.fn)
}

// scoreModuleLinks: linked (band >= ambiguous) and strong counts over pairs.
func scoreModuleLinks(pairs []goldLinkPair, sc *moduleEmbedScale) (linked, strong linkCounts) {
	for _, p := range pairs {
		l := predictModuleLink(p, sc)
		add := func(c *linkCounts, pred bool) {
			switch {
			case pred && p.expected:
				c.tp++
			case pred:
				c.fp++
			case p.expected:
				c.fn++
			}
		}
		add(&linked, l.Band != "weak")
		add(&strong, l.Band == "strong")
	}
	return
}

// moduleScaleGrid: the swept (Lo, Hi) sets.
func moduleScaleGrid() []moduleEmbedScale {
	var out []moduleEmbedScale
	for lo := 0.30; lo <= 0.70+1e-9; lo += 0.01 {
		for hi := lo + 0.02; hi <= 0.95+1e-9; hi += 0.01 {
			out = append(out, moduleEmbedScale{Lo: math.Round(lo*100) / 100, Hi: math.Round(hi*100) / 100})
		}
	}
	return out
}

// moduleScaleSweepRef: the tie-break reference of the sweeps — the hand-set placeholder (0.50, 0.70) that
// stood before any calibration, NOT the live values, so the leave-one-book-out choice cannot lean on the
// in-sample answer.
var moduleScaleSweepRef = moduleEmbedScale{Lo: 0.50, Hi: 0.70}

// bestModuleScale: the swept set with the highest linked F1 on pairs; ties go to the higher linked
// precision, then to the set nearest ref.
func bestModuleScale(pairs []goldLinkPair, ref moduleEmbedScale) (moduleEmbedScale, linkCounts) {
	var best moduleEmbedScale
	var bestC linkCounts
	bf, bp, bd := -1.0, -1.0, math.Inf(1)
	for _, sc := range moduleScaleGrid() {
		c, _ := scoreModuleLinks(pairs, &sc)
		p, _, f := c.prf()
		d := math.Abs(sc.Lo-ref.Lo) + math.Abs(sc.Hi-ref.Hi)
		if f > bf+1e-12 || (math.Abs(f-bf) <= 1e-12 && (p > bp+1e-12 || (math.Abs(p-bp) <= 1e-12 && d < bd-1e-12))) {
			best, bestC, bf, bp, bd = sc, c, f, p, d
		}
	}
	return best, bestC
}

// leaveOneBookOut: for each book, the best set on the OTHER books' pairs, applied to its own; pooled.
func leaveOneBookOut(pairs []goldLinkPair, ref moduleEmbedScale) (linkCounts, []string) {
	books := map[string]bool{}
	for _, p := range pairs {
		books[p.book] = true
	}
	var ids []string
	for b := range books {
		ids = append(ids, b)
	}
	sort.Strings(ids)
	var pooled linkCounts
	var chosen []string
	for _, b := range ids {
		var train, test []goldLinkPair
		for _, p := range pairs {
			if p.book == b {
				test = append(test, p)
			} else {
				train = append(train, p)
			}
		}
		sc, _ := bestModuleScale(train, ref)
		c, _ := scoreModuleLinks(test, &sc)
		pooled.tp, pooled.fp, pooled.fn = pooled.tp+c.tp, pooled.fp+c.fp, pooled.fn+c.fn
		chosen = append(chosen, fmt.Sprintf("%s: Lo %.2f Hi %.2f -> tp %d fp %d fn %d", b, sc.Lo, sc.Hi, c.tp, c.fp, c.fn))
	}
	return pooled, chosen
}

// goldTopicsWithVectors: the gold set's expected topics whose topic text has a recorded vector, and
// every built-in topic (the full universe), sorted.
func goldLinkUniverses(xw *crosswalk, vecs map[string][]float32) (recorded, all []string) {
	for _, xt := range xw.topics {
		all = append(all, xt.t.Slug)
		if vecs[textKey(topicEmbedText(xt.t))] != nil {
			recorded = append(recorded, xt.t.Slug)
		}
	}
	sort.Strings(recorded)
	sort.Strings(all)
	return
}

// 🔴 The module-link calibration, pinned as literal counts (measured 2026-12-27 on all 46 topics, design
// §18). Fails — never skips — when the vectors are missing, and when the instrument changed (another
// number of topics with a recorded topic vector, of pairs, or of pairs with a cosine): then re-run the
// report and re-pin. 184 of the 460 pairs have no cosine: their 4 books have no chapter list.
func TestGoldModuleLinksCalibration(t *testing.T) {
	g := loadGold(t)
	xw := realCrosswalk(t)
	vecs, _, err := loadGoldVectors(goldVectorsDir, defaultEmbedModel)
	if err != nil {
		t.Fatalf("THIS IS NOT A PASS: the recorded vectors: %v", err)
	}
	recorded, all := goldLinkUniverses(xw, vecs)
	if len(recorded) != 46 || len(all) != 46 {
		t.Fatalf("%d of %d topics have a recorded topic vector, want 46 of 46: the instrument changed — re-run TestGoldModuleLinksReport (tag goldvectors) and re-pin", len(recorded), len(all))
	}
	pairs := goldModuleLinkPairs(xw, g, vecs, all)
	withCos := 0
	for _, p := range pairs {
		if p.hasCos {
			withCos++
		}
	}
	if len(pairs) != 460 || withCos != 276 {
		t.Fatalf("%d pairs, %d with a cosine; want 460 and 276", len(pairs), withCos)
	}
	want := func(name string, got linkCounts, tp, fp, fn int) {
		t.Helper()
		if got.tp != tp || got.fp != fp || got.fn != fn {
			t.Errorf("%s: %s, want tp %d fp %d fn %d", name, got, tp, fp, fn)
		}
	}
	before, beforeStrong := scoreModuleLinks(pairs, nil)
	want("before (words only), linked", before, 5, 6, 8)
	want("before (words only), strong", beforeStrong, 0, 0, 13)
	after, afterStrong := scoreModuleLinks(pairs, &liveModuleEmbed)
	want("after (live scale), linked", after, 6, 6, 7)
	want("after (live scale), strong", afterStrong, 0, 0, 13) // an embedding never makes a link strong
	best, bc := bestModuleScale(pairs, moduleScaleSweepRef)
	_, _, bf := bc.prf()
	if _, _, f := after.prf(); math.Abs(f-bf) > 1e-9 {
		t.Errorf("the live scale's F1 %.3f is not the best swept %.3f (Lo %.2f Hi %.2f): re-calibrate", f, bf, best.Lo, best.Hi)
	}
	lobo, _ := leaveOneBookOut(pairs, moduleScaleSweepRef)
	want("leave-one-book-out, linked", lobo, 6, 7, 7)
	t.Logf("all 46 topics: before %s | after %s | LOBO %s", before, after, lobo)
}

// withGoldLinkTexts: texts.json also lists the topic text of EVERY built-in topic, so a recording run
// (tools/record-gold-vectors.mjs, which sends only texts without a vector) gives the module-link
// calibration its full universe (46 topics). These texts are appended after the cells' texts and are not
// required by the cells' harness (scoreGoldVectors checks goldEmbedTexts only).
func withGoldLinkTexts(xw *crosswalk, gt goldTexts) goldTexts {
	at := map[string]int{}
	for i, x := range gt.Texts {
		at[x.Key] = i
	}
	for _, xt := range xw.topics {
		raw, use := topicEmbedText(xt.t), "module-link topic "+xt.t.Slug
		k := textKey(raw)
		if i, ok := at[k]; ok {
			gt.Texts[i].Uses = append(gt.Texts[i].Uses, use)
			continue
		}
		at[k] = len(gt.Texts)
		gt.Texts = append(gt.Texts, goldText{Key: k, Text: embedText(raw), Uses: []string{use}})
	}
	return gt
}

func describePairs(pairs []goldLinkPair) string {
	var b strings.Builder
	for _, p := range pairs {
		if !p.hasCos {
			continue
		}
		mark := " "
		if p.expected {
			mark = "*"
		}
		fmt.Fprintf(&b, "\n   %s %-20s %-28s L %.4f C %.4f lexical %s", mark, p.book, p.slug, p.lex.Method.Lexical.Score, p.cos, p.lex.Band)
	}
	return b.String()
}
