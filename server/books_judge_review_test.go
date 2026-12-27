package main

// The judge's REVIEW cells (claudedocs/book-mapping-design.md §14.5, §17): each chapter's top cells by
// cosine that the scorer left at none are offered in a separate call, after the unclear chapters, and
// only while the run's summed worst case stays within the cap.

import (
	"context"
	"net/http"
	"reflect"
	"testing"
)

func cosPtr(v float64) *float64 { return &v }

func reviewCell(sec, concept, verdict string, cos *float64) gapCell {
	return gapCell{SectionID: sec, ConceptID: concept, Verdict: verdict, Basis: "similarity", Evidence: cellEvidence{Cosine: cos}}
}

func offerIDs(it judgeItem) []string {
	var out []string
	for _, o := range it.Offers {
		out = append(out, o.ID)
	}
	return out
}

// Per chapter, the top judgeReviewTopK (2) cells by cosine ACROSS links; of those, only the ones still
// a similarity none are offered (an unclear or covers cell is already in the chapter's first call);
// ties go to link then concept order; a cell without a cosine is never ranked; the review call is a
// separate item (Review), and the chapter's first call is exactly what it was without review.
func TestBuildReviewItems(t *testing.T) {
	a := &studyTopic{Slug: "a", Title: "A", Concepts: []studyConcept{{ID: "a1", Title: "A one"}, {ID: "a2", Title: "A two"}, {ID: "a3", Title: "A three"}}}
	b := &studyTopic{Slug: "b", Title: "B", Concepts: []studyConcept{{ID: "b1", Title: "B one"}, {ID: "b2", Title: "B two"}}}
	chapters := []cellSection{{ID: "s1", Title: "Chapter one"}, {ID: "s2", Title: "Chapter two"}, {ID: "s3", Title: "Chapter three"}}
	links := []judgeLink{
		{kind: "builtin", slug: "a", t: a, cells: []gapCell{
			reviewCell("s1", "a1", "none", cosPtr(0.60)), reviewCell("s1", "a2", "ambiguous", cosPtr(0.70)), reviewCell("s1", "a3", "none", cosPtr(0.50)),
			reviewCell("s2", "a1", "none", cosPtr(0.30)), reviewCell("s2", "a2", "none", cosPtr(0.55)), reviewCell("s2", "a3", "none", cosPtr(0.55)),
			reviewCell("s3", "a1", "none", nil), reviewCell("s3", "a2", "ambiguous", nil), reviewCell("s3", "a3", "none", nil),
		}},
		{kind: "module", slug: "b", t: b, cells: []gapCell{
			reviewCell("s1", "b1", "none", cosPtr(0.65)), reviewCell("s1", "b2", "covers", cosPtr(0.40)),
			reviewCell("s2", "b1", "none", nil), reviewCell("s2", "b2", "none", cosPtr(0.20)),
			reviewCell("s3", "b1", "none", nil), reviewCell("s3", "b2", "none", nil),
		}},
	}
	review := buildReviewItems(chapters, links, "m/1")
	var got [][]string
	for _, it := range review {
		if !it.Review || it.Hash == "" || it.Hash != judgeHash("m/1", it) {
			t.Fatalf("review item %+v: not marked, or its hash is not the judge hash of what it asks", it)
		}
		got = append(got, append([]string{it.SectionID}, offerIDs(it)...))
	}
	// s1: top 2 are a/a2 (0.70, unclear: not again) and module b/b1 (0.65). s2: a2 and a3 tie at 0.55
	// (both in, a2 first); b1 has no cosine. s3: nothing has a cosine, no review call.
	want := [][]string{{"s1", "module:b/b1"}, {"s2", "a/a2", "a/a3"}}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("review offers %q, want %q", got, want)
	}
	core := buildJudgeItems(chapters, links, "m/1")
	var coreGot [][]string
	for _, it := range core {
		if it.Review {
			t.Fatalf("a core item is marked review: %+v", it)
		}
		coreGot = append(coreGot, append([]string{it.SectionID}, offerIDs(it)...))
	}
	if want := [][]string{{"s1", "a/a2", "module:b/b2"}, {"s3", "a/a2"}}; !reflect.DeepEqual(coreGot, want) {
		t.Fatalf("core offers %q, want %q", coreGot, want)
	}
	// The first call's question (and so its hash, the key of every stored judgement) is the P4 one:
	// the chapter title and the unclear / covers concepts, nothing from the review.
	p4 := judgeItem{SectionTitle: "Chapter one", Offers: []judgeOffer{core[0].Offers[0], core[0].Offers[1]}}
	if core[0].Hash != judgeHash("m/1", p4) || core[0].Hash == review[0].Hash {
		t.Fatal("the chapter's first call changed its question, or shares the review call's hash")
	}
	// Without vectors there is nothing to review.
	for i := range links {
		for j := range links[i].cells {
			links[i].cells[j].Evidence.Cosine = nil
		}
	}
	if r := buildReviewItems(chapters, links, "m/1"); len(r) != 0 {
		t.Fatalf("review items without any cosine: %+v", r)
	}
}

// 🔴 The bound (pickJudgeTodo): every core item not stored first (even past the cap: the run's own
// reservations stop those); then review items, each only if the SUMMED worst case stays within the
// cap; a stored item costs nothing and is not sent. Literal worst cases: cap 0.20, core 0.10 (+ one
// stored), review 0.05 / 0.06 / 0.04 -> core, r1 (0.15), not r2 (0.21), r3 (0.19).
func TestPickJudgeTodoBoundsReviewByTheCap(t *testing.T) {
	w := map[string]float64{"c1": 0.10, "c2": 0.08, "r1": 0.05, "r2": 0.06, "r3": 0.04, "r4": 0.01}
	it := func(h string) judgeItem { return judgeItem{Hash: h, Review: h[0] == 'r'} }
	worst := func(x judgeItem) float64 { return w[x.Hash] }
	stored := func(h string) bool { return h == "c2" || h == "r4" }
	todo, skipped, sum := pickJudgeTodo([]judgeItem{it("c1"), it("c2")}, []judgeItem{it("r1"), it("r2"), it("r3"), it("r4")}, stored, worst, 0.20)
	hashes := func(xs []judgeItem) (out []string) {
		for _, x := range xs {
			out = append(out, x.Hash)
		}
		return out
	}
	if !reflect.DeepEqual(hashes(todo), []string{"c1", "r1", "r3"}) || !reflect.DeepEqual(hashes(skipped), []string{"r2"}) || sum > 0.20 || sum < 0.189 {
		t.Fatalf("todo %v skipped %v worst %.3f; want [c1 r1 r3], [r2], 0.19", hashes(todo), hashes(skipped), sum)
	}
	// Core alone over the cap: core is still planned (its calls are capped at run time), every review
	// item is left out.
	todo, skipped, _ = pickJudgeTodo([]judgeItem{it("c1"), it("c2")}, []judgeItem{it("r1"), it("r3")}, func(string) bool { return false }, worst, 0.15)
	if !reflect.DeepEqual(hashes(todo), []string{"c1", "c2"}) || !reflect.DeepEqual(hashes(skipped), []string{"r1", "r3"}) {
		t.Fatalf("core over the cap: todo %v skipped %v", hashes(todo), hashes(skipped))
	}
}

// 🔴 On a real book (Postgres, stubbed judge): with a cap that holds the unclear calls and exactly ONE
// review call, the plan offers that one and leaves the other 8 out (Axelrod has 9 review calls), its
// worst case is within the cap, and the run sends exactly the plan and never meets the cap
// (status done, not over_budget).
func TestBookJudgeReviewCallsStayWithinTheCap(t *testing.T) {
	rg, f := newBookRigP4(t, defaultBookJobCap)
	v := rg.add(t, testUser, axelrodAdd)
	full := rg.judgePlan(t, v.ID)
	mp, _ := rg.svc.judge.prices.priceFor(p4JudgeModel)
	bm, err := rg.svc.prepareMap(context.Background(), testUser, v.ID, false)
	if err != nil {
		t.Fatal(err)
	}
	links := bm.judgeLinks()
	core, review := buildJudgeItems(bm.chapters, links, p4JudgeModel), buildReviewItems(bm.chapters, links, p4JudgeModel)
	if len(core) != 2 || len(review) != 9 || full.Calls != 11 || full.ReviewSkipped != 0 {
		t.Fatalf("Axelrod: %d unclear and %d review calls, plan %+v; want 2 + 9 = 11, none left out at $0.25", len(core), len(review), full)
	}
	var coreWorst float64
	for _, it := range core {
		coreWorst += judgeWorstUSD(judgeRequest(p4JudgeModel, it), mp)
	}
	rg.svc.judge.capUSD = coreWorst + judgeWorstUSD(judgeRequest(p4JudgeModel, review[0]), mp) + 1e-6
	p := rg.judgePlan(t, v.ID)
	if p.Calls != 3 || p.ReviewSkipped != 8 || p.ReviewCells != len(review[0].Offers) || p.WorstUSD > p.CapUSD+0.0001 {
		t.Fatalf("plan at cap $%.4f: %+v; want 3 calls (2 unclear + 1 review), 8 review calls left out, worst within the cap", rg.svc.judge.capUSD, p)
	}
	res := rg.judgeRun(t, v.ID)
	if res.Status != "done" || f.posts.Load() != 3 || res.Judged != 3 {
		t.Fatalf("run %+v with %d upstream call(s): want done, exactly the 3 planned calls", res, f.posts.Load())
	}
	if code, _ := rg.req(t, http.MethodGet, testUser, "/api/books/"+v.ID+"/judge", ""); code != 200 {
		t.Fatalf("plan after the run: %d", code)
	}
}
