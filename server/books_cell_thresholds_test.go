package main

// cellAmbiguousLexical, pinned literally (claudedocs/book-mapping-design.md §9.2, §14.4, §17). The gold
// regression bars (TestGoldThresholdsRegression) still pass with it at 0.45, so it was only weakly
// pinned: these tests fix its value and its edge, at a boundary and in the middle, and the §9.2 case it
// exists for.

import (
	"fmt"
	"testing"
)

// The judge band's lexical edge: L or K at exactly 0.15 is unclear (inclusive), 0.1499 is none; K
// counts as much as L; a cosine below the ambiguous cosine (0.62) cannot lift a cell; and a covers
// that the embedding vetoes (K >= 0.50, cosine < 0.45) falls back to the judge band through this same
// threshold, never to none.
func TestCellAmbiguousLexicalBoundary(t *testing.T) {
	if cellAmbiguousLexical != 0.15 {
		t.Fatalf("cellAmbiguousLexical = %v; it is 0.15 (checked on real vectors 2026-12-26, §14.4): a change needs the retune report", cellAmbiguousLexical)
	}
	cases := []struct {
		lex, core, cos float64
		hasCos         bool
		want           string
	}{
		{0.15, 0, 0, false, "ambiguous"},     // the boundary, L
		{0.1499, 0, 0, false, "none"},        // just under it
		{0, 0.15, 0, false, "ambiguous"},     // the boundary, K
		{0, 0.1499, 0, false, "none"},        //
		{0.30, 0.10, 0, false, "ambiguous"},  // the middle of the band
		{0.1499, 0.1499, 0.61, true, "none"}, // a cosine under 0.62 lifts nothing
		{0.1499, 0.1499, 0.62, true, "ambiguous"},
		{0.15, 0.60, 0.44, true, "ambiguous"}, // covers vetoed by the embedding: the judge band, not none
		{0.10, 0.50, 0.45, true, "covers"},    // the veto's own edge: 0.45 is not vetoed
	}
	for _, c := range cases {
		if got, _ := cellVerdict(c.lex, c.core, c.cos, c.hasCos); got != c.want {
			t.Errorf("L %.4f K %.4f cos %.2f (%v): %s, want %s", c.lex, c.core, c.cos, c.hasCos, got, c.want)
		}
	}
}

// 🔴 Design §9.2's lexical false positive, on the real crosswalk: Doidge's chapter "Acquiring tastes and
// loves : what neuroplasticity teaches about sexual attraction and love" shares "tastes" with
// how-taste-develops. Its two concepts that share words score L = K = 0.2149 (td-people) and 0.2724
// (td-status), inside the judge band (0.15 <= x < 0.50) and nowhere near covers: they land UNCLEAR,
// never covers, and with a vetoing cosine still unclear. The other two concepts share nothing (none).
// Raising cellAmbiguousLexical above 0.2149 drops td-people out of the judge band; above 0.2724 both.
func TestDoidgeAcquiringTastesLandsInTheJudgeBand(t *testing.T) {
	xw := realCrosswalk(t)
	title := "Acquiring tastes and loves : what neuroplasticity teaches about sexual attraction and love"
	sec := cellSection{ID: "s", Title: title, tokens: stemSet(title)}
	xt := xw.bySlug["how-taste-develops"]
	want := map[string]string{
		"td-familiarity": "L 0.0000 K 0.0000 none",
		"td-people":      "L 0.2149 K 0.2149 ambiguous",
		"td-status":      "L 0.2724 K 0.2724 ambiguous",
		"td-agency":      "L 0.0000 K 0.0000 none",
	}
	for _, c := range conceptsOf(xt) {
		r := xw.cellRawOf(sec, c)
		v, _ := cellVerdict(r.lex, r.core, 0, false)
		if got := fmt.Sprintf("L %.4f K %.4f %s", r.lex, r.core, v); got != want[c.ID] {
			t.Errorf("%s: %s, want %s", c.ID, got, want[c.ID])
		}
		if v == "ambiguous" {
			if vv, _ := cellVerdict(r.lex, r.core, 0.40, true); vv != "ambiguous" {
				t.Errorf("%s with a cosine of 0.40: %s, want ambiguous (the judge band, never covers)", c.ID, vv)
			}
		}
	}
}
