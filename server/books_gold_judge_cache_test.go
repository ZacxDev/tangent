package main

// The judge on the gold set, from the COMMITTED answers only (claudedocs/book-mapping-design.md §14.5,
// §17). No key, no network: the cached Muse Ember answers in testdata/books/judge/ are overlaid on the
// gold matrices the real scorer builds from the recorded bge-m3 vectors. Shared by the normal suite
// (this file) and the live harness (books_gold_judge_test.go, tag goldjudge), which records what is
// not cached.

import (
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"testing"
)

// goldJudgeRecordCommand records the uncached judge calls (OPENROUTER_API_KEY from the environment;
// capped at $0.10 a run; answers appended to the cache file).
const goldJudgeRecordCommand = "cd server && OPENROUTER_API_KEY=… go test -tags goldjudge -run TestGoldJudge -count=1 -v ."

// goldJudgeDryPrice: meta/muse-ember-1.1 on GET /api/v1/models, read 2026-12-26 ($0.07 / $0.35 per M).
// Estimates only; a real run reads the live price.
var goldJudgeDryPrice = modelPrice{Prompt: 0.07e-6, Completion: 0.35e-6}

type goldJudgeCached struct {
	Book     string          `json:"book"`
	Chapter  string          `json:"chapter"`
	Outcome  string          `json:"outcome"`
	Offered  int             `json:"offered"`
	Dropped  int             `json:"dropped"`
	Output   judgeOutput     `json:"output"`
	CostUSD  *float64        `json:"cost_usd"`
	Usage    json.RawMessage `json:"usage"`
	JudgedAt string          `json:"judged_at"`
}

type goldJudgeCache struct {
	Schema     int                        `json:"schema"`
	Model      string                     `json:"model"`
	Prompt     string                     `json:"prompt_version"`
	Judgements map[string]goldJudgeCached `json:"judgements"`
}

func goldJudgeCachePath(dir, model string) string {
	return filepath.Join(dir, goldModelFile(model)+".json")
}

// loadGoldJudgeCache: the cache file, or an empty cache when there is none.
func loadGoldJudgeCache(t *testing.T, path, model string) goldJudgeCache {
	t.Helper()
	cache := goldJudgeCache{Schema: 1, Model: model, Prompt: judgePromptVersion, Judgements: map[string]goldJudgeCached{}}
	raw, err := os.ReadFile(path)
	switch {
	case errors.Is(err, os.ErrNotExist):
		return cache
	case err != nil:
		t.Fatal(err)
	}
	if err := json.Unmarshal(raw, &cache); err != nil || cache.Model != model {
		t.Fatalf("%s is damaged or for another model: %v", path, err)
	}
	return cache
}

type goldJudgeBook struct {
	id     string
	gold   map[string]int // slug \x00 chapter \x00 concept -> grade
	links  []judgeLink
	core   []judgeItem // buildJudgeItems: the unclear / auto-covers cells (P4)
	review []judgeItem // buildReviewItems: each chapter's top cells by cosine left at none (§17)
	chap   map[string]string
}

// items: what a run would send for this book, core first, review items bounded by the cap as
// pickJudgeTodo bounds them (nothing cached: the bound a first run has).
func (gb *goldJudgeBook) items(price modelPrice, model string) (todo, skipped []judgeItem) {
	todo, skipped, _ = pickJudgeTodo(gb.core, gb.review, func(string) bool { return false },
		func(it judgeItem) float64 { return judgeWorstUSD(judgeRequest(model, it), price) }, defaultBookJobCap)
	return todo, skipped
}

// goldJudgeBooks: every positive gold book with a chapter list, its expected topics scored by the real
// code on the recorded vectors (as TestGoldRetune), and its judge items.
func goldJudgeBooks(t *testing.T, model string) []*goldJudgeBook {
	t.Helper()
	g := loadGold(t)
	xw := realCrosswalk(t)
	vecs := scoreGoldVectors(t, goldVectorsDir).vecs // fails loudly without the vectors
	var books []*goldJudgeBook
	for _, b := range g.Books {
		chapters := goldChapters(b)
		if b.Kind != "positive" || len(chapters) == 0 {
			continue
		}
		gb := &goldJudgeBook{id: b.ID, gold: map[string]int{}, chap: map[string]string{}}
		for i := range chapters {
			chapters[i].vec = vecs[textKey(chapters[i].Title)]
			gb.chap[chapters[i].ID] = chapters[i].Title
		}
		for _, slug := range b.ExpectedTopics {
			xt := xw.bySlug[slug]
			concepts := conceptsOf(xt)
			for j := range concepts {
				concepts[j].vec = vecs[textKey(linkConceptText(xt.t, xt.t.Concepts[j]))]
			}
			gb.links = append(gb.links, judgeLink{kind: "builtin", slug: slug, t: xt.t, cells: xw.scoreCells(chapters, concepts, defaultEmbedModel)})
			for _, c := range b.Cells[slug] {
				gb.gold[slug+"\x00"+c.Section+"\x00"+c.Concept] = goldGrade[c.Verdict]
			}
		}
		gb.core = buildJudgeItems(chapters, gb.links, model)
		gb.review = buildReviewItems(chapters, gb.links, model)
		books = append(books, gb)
	}
	return books
}

// goldJudgeScore: the gold cells' bands before (the scorer) and after the cached judgements of the
// given items are overlaid. judged: gold grade x judge verdict, judged cells only.
func goldJudgeScore(books []*goldJudgeBook, cache goldJudgeCache, model string, pick func(*goldJudgeBook) []judgeItem) (before, after bandScore, judged [4][4]int, missing []judgeItem) {
	for _, gb := range books {
		jl := make([]judgeLink, len(gb.links))
		for i, l := range gb.links {
			jl[i] = l
			jl[i].cells = append([]gapCell(nil), l.cells...)
		}
		for _, it := range pick(gb) {
			c, ok := cache.Judgements[it.Hash]
			if !ok {
				missing = append(missing, it)
				continue
			}
			if c.Outcome == "ok" {
				overlayJudgement(jl, it, c.Output, model)
			}
		}
		for li, l := range gb.links {
			for ci, c := range l.cells {
				gold := gb.gold[l.slug+"\x00"+gb.chap[c.SectionID]+"\x00"+c.ConceptID]
				before.add(gold, verdictBand(c.Verdict))
				jc := jl[li].cells[ci]
				after.add(gold, verdictBand(jc.Verdict))
				if jc.Basis == "judge" {
					judged[gold][goldGrade[jc.Verdict]]++
				}
			}
		}
	}
	return before, after, judged, missing
}

// describeJudgeItems: one line per call, "(book) chapter: slug/concept, …", sorted.
func describeJudgeItems(books []*goldJudgeBook, items []judgeItem) []string {
	bookOf := map[string]string{}
	for _, gb := range books {
		for _, it := range append(append([]judgeItem{}, gb.core...), gb.review...) {
			bookOf[it.Hash] = gb.id
		}
	}
	var out []string
	for _, it := range items {
		var ids []string
		for _, o := range it.Offers {
			ids = append(ids, o.ID)
		}
		kind := "unclear"
		if it.Review {
			kind = "review"
		}
		out = append(out, fmt.Sprintf("%s [%s] %q: %s", bookOf[it.Hash], kind, clipQuote(it.SectionTitle, 70), strings.Join(ids, ", ")))
	}
	sort.Strings(out)
	return out
}

// 🔴 The committed judge answers, and what the review cells add (normal suite; no key, no network):
//   - every UNCLEAR (core) judge call on the gold set is still in the cache (24 of 24), so the review
//     cells did not change the question, the hash, or any stored judgement of the first call;
//   - the review calls: literal counts (per chapter, the top judgeReviewTopK cells by cosine left at
//     none), each one listed with its cells when it is not cached yet, with the recording command;
//   - the measured judge, core calls only, is exactly §14.5: gold covers found 5/9, covers precision
//     lenient 1.00, lenient macro-F1 0.813 (before: 1/9, 0.588);
//   - with the recorded review answers (all 92 cached), gold covers found 8/9 and lenient macro-F1
//     >= 0.85 (measured 0.856, §17.2).
func TestGoldJudgeCachedAnswers(t *testing.T) {
	model := defaultBookJudgeModel
	books := goldJudgeBooks(t, model)
	cache := loadGoldJudgeCache(t, goldJudgeCachePath(filepath.Join("testdata", "books", "judge"), model), model)
	var core, review, uncachedReview, skipped []judgeItem
	reviewCells := 0
	var worst, about float64
	for _, gb := range books {
		core = append(core, gb.core...)
		review = append(review, gb.review...)
		_, sk := gb.items(goldJudgeDryPrice, model)
		skipped = append(skipped, sk...)
		for _, it := range gb.review {
			reviewCells += len(it.Offers)
			if _, ok := cache.Judgements[it.Hash]; !ok {
				uncachedReview = append(uncachedReview, it)
				body := judgeRequest(model, it)
				worst += judgeWorstUSD(body, goldJudgeDryPrice)
				about += judgeAboutUSD(body, goldJudgeDryPrice)
			}
		}
	}
	coreCached := 0
	for _, it := range core {
		if _, ok := cache.Judgements[it.Hash]; ok {
			coreCached++
		}
	}
	if len(core) != 24 || coreCached != 24 {
		t.Errorf("core (unclear) judge calls: %d, %d of them cached; want 24 of 24 (the §14.5 run). A changed question would silently drop stored judgements", len(core), coreCached)
	}
	t.Logf("review calls: %d over %d cells (top %d per chapter by cosine, left at none); %d left out by the $%.2f cap per book; %d not cached",
		len(review), reviewCells, judgeReviewTopK, len(skipped), defaultBookJobCap, len(uncachedReview))
	if len(review) != 92 || reviewCells != 172 || len(skipped) != 0 {
		t.Errorf("review calls %d over %d cells, %d left out by the cap; want 92 over 172, 0 left out (measured 2026-12-26)", len(review), reviewCells, len(skipped))
	}
	if len(uncachedReview) > 0 {
		t.Logf("NOT RECORDED YET: %d review call(s), about $%.4f, worst case $%.4f at the 2026-12-26 list price. Record them with:\n  %s\n%s",
			len(uncachedReview), about, worst, goldJudgeRecordCommand, strings.Join(describeJudgeItems(books, uncachedReview), "\n"))
	}

	// The measured judge, core calls only: exactly §14.5.
	before, after, _, missing := goldJudgeScore(books, cache, model, func(gb *goldJudgeBook) []judgeItem { return gb.core })
	_, _, f1Before := before.prf(true)
	p, _, f1 := after.prf(true)
	conf := after.strict()
	found := conf[bandCovers][bandCovers]
	t.Logf("judge (core calls, cached): covers found %d/9, covers precision lenient %.2f, lenient macro-F1 %.3f (before %.3f)", found, p[bandCovers], f1, f1Before)
	if len(missing) != 0 || found != 5 || p[bandCovers] != 1 || fmt.Sprintf("%.3f", f1) != "0.813" || fmt.Sprintf("%.3f", f1Before) != "0.588" {
		t.Errorf("core judge on the cache: %d missing, covers found %d (want 5), precision %.2f (want 1.00), F1 %.3f (want 0.813), before %.3f (want 0.588)", len(missing), found, p[bandCovers], f1, f1Before)
	}
	// With whatever review answers are cached (all of them, once recorded).
	_, all, judged, miss := goldJudgeScore(books, cache, model, func(gb *goldJudgeBook) []judgeItem { return append(append([]judgeItem{}, gb.core...), gb.review...) })
	pa, ra, fa := all.prf(true)
	ca := all.strict()
	t.Logf("judge (core + cached review calls, %d review calls missing): covers found %d/9, covers P %.2f R %.2f, touched P %.2f R %.2f, none P %.2f R %.2f, lenient macro-F1 %.3f; judged cells gold x verdict %v",
		len(miss), ca[bandCovers][bandCovers], pa[bandCovers], ra[bandCovers], pa[bandTouched], ra[bandTouched], pa[bandNone], ra[bandNone], fa, judged)
	// 🔴 The recorded review answers (8563cb4: 92 calls, $0.027, 2026-12-26) are committed: the measured
	// judge with them is pinned, so a lost cache entry or a changed question cannot lower it silently.
	if len(miss) != 0 || ca[bandCovers][bandCovers] != 8 || fa < 0.85 {
		t.Errorf("judge with the review calls: %d call(s) not cached (want 0), gold covers found %d/9 (want 8), lenient macro-F1 %.3f (want >= 0.85; measured 0.856)", len(miss), ca[bandCovers][bandCovers], fa)
	}
}
