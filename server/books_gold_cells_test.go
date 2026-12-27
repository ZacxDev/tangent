package main

// 🔴 P3 closing check, part 1 (claudedocs/book-mapping-design.md §7 P3): on the gold set's CELL labels
// (tests/fixtures/book-gold/gold.json, re-labelled 2026-12-26, NOT yet reviewed by the operator), the
// auto-`covers` band has precision >= 0.9. Measured LEXICAL ONLY: no real embedding was ever fetched
// for the gold books (the tests stub the upstream), and by construction (bookgaps.go cellVerdict) an
// embedding can only veto a covers, never add one.

import (
	"fmt"
	"strconv"
	"testing"
)

type goldCellStats struct {
	covers, coversRight, coversLenient int // predicted covers; of them gold covers; gold covers|partial
	goldCovers, goldSubstantial        int // gold covers; gold covers|partial
	coversFound, substantialFound      int // gold covers predicted covers; gold covers|partial predicted covers
	ambiguous, ambiguousLabelled       int // predicted ambiguous; of them gold not none
	labelledNone                       int // gold not none, predicted none
	cells                              int
}

func (s goldCellStats) precision() float64 {
	if s.covers == 0 {
		return 0
	}
	return float64(s.coversRight) / float64(s.covers)
}

// goldCells runs the cell scorer over every gold book x expected topic that has chapters, against the
// gold labels. sweepAt < 0: the verdicts scoreCells gives (the pinned thresholds, the real code path);
// else a sweep: covers when the core score is >= sweepAt, ambiguous when either score is >= ambAt.
func goldCells(t *testing.T, xw *crosswalk, g goldSet, sweepAt, ambAt float64) (goldCellStats, []string) {
	t.Helper()
	var st goldCellStats
	var rows []string
	for _, b := range g.Books {
		if len(b.Chapters) == 0 {
			continue
		}
		var secs []linkSection
		for i, c := range b.Chapters {
			secs = append(secs, linkSection{Title: c, Kind: "chapter", ID: strconv.Itoa(i), Ord: i, Quote: c})
		}
		chapters := cellSections(secs)
		for _, slug := range b.ExpectedTopics {
			xt := xw.bySlug[slug]
			if xt == nil {
				t.Fatalf("%s: %s is not a topic", b.ID, slug)
			}
			gold := map[string]string{}
			for _, c := range b.Cells[slug] {
				gold[c.Section+"\x00"+c.Concept] = c.Verdict
			}
			for _, c := range xw.scoreCells(chapters, conceptsOf(xt), "") {
				title := b.Chapters[mustAtoi(t, c.SectionID)]
				gv := gold[title+"\x00"+c.ConceptID]
				if gv == "" {
					gv = "none"
				}
				v := c.Verdict
				if sweepAt >= 0 {
					switch {
					case c.Evidence.LexicalCore >= sweepAt:
						v = "covers"
					case c.Evidence.Lexical >= ambAt || c.Evidence.LexicalCore >= ambAt:
						v = "ambiguous"
					default:
						v = "none"
					}
				}
				st.cells++
				switch gv {
				case "covers":
					st.goldCovers++
					st.goldSubstantial++
				case "partial":
					st.goldSubstantial++
				}
				switch v {
				case "covers":
					st.covers++
					if gv == "covers" {
						st.coversRight++
						st.coversFound++
					}
					if gv == "covers" || gv == "partial" {
						st.coversLenient++
						st.substantialFound++
					}
					rows = append(rows, fmt.Sprintf("covers  K=%.3f gold=%-8s %s/%s %q x %s", c.Evidence.LexicalCore, gv, b.ID, slug, title, c.ConceptID))
				case "ambiguous":
					st.ambiguous++
					if gv != "none" {
						st.ambiguousLabelled++
					}
				default:
					if gv != "none" {
						st.labelledNone++
					}
				}
			}
		}
	}
	return st, rows
}

func mustAtoi(t *testing.T, s string) int {
	t.Helper()
	n, err := strconv.Atoi(s)
	if err != nil {
		t.Fatal(err)
	}
	return n
}

func TestBookGoldSetCells(t *testing.T) {
	g := loadGold(t)
	xw := realCrosswalk(t)
	// The lexical sweeps cellCoversCore and cellAmbiguousLexical were first read from (lexical
	// only, these labels).
	for _, at := range []float64{0.30, 0.35, 0.40, 0.45, 0.50, 0.55, 0.60, 0.65, 0.70} {
		st, _ := goldCells(t, xw, g, at, cellAmbiguousLexical)
		t.Logf("sweep covers at K >= %.2f: %d covers, precision %d/%d = %.2f (covers|partial %d/%d), recall of gold covers %d/%d",
			at, st.covers, st.coversRight, st.covers, st.precision(), st.coversLenient, st.covers, st.coversFound, st.goldCovers)
	}
	for _, at := range []float64{0.10, 0.15, 0.20, 0.25, 0.30, 0.35} {
		st, _ := goldCells(t, xw, g, cellCoversCore, at)
		t.Logf("sweep ambiguous at L or K >= %.2f: judge band %d cells, of them labelled %d; labelled cells left none %d",
			at, st.ambiguous, st.ambiguousLabelled, st.labelledNone)
	}
	st, rows := goldCells(t, xw, g, -1, -1)
	for _, r := range rows {
		t.Log(r)
	}
	recallSub := 0.0
	if st.goldSubstantial > 0 {
		recallSub = float64(st.substantialFound) / float64(st.goldSubstantial)
	}
	t.Logf("closing check (lexical, cellCoversCore %.2f, cellAmbiguousLexical %.2f): %d cells; auto-covers %d, precision %d/%d = %.2f "+
		"(counting gold partial as right: %d/%d); recall of gold covers %d/%d, of gold covers|partial %d/%d = %.2f; "+
		"ambiguous (judge band) %d, of them labelled covers/partial/mentions %d; labelled cells scored none %d",
		cellCoversCore, cellAmbiguousLexical, st.cells, st.covers, st.coversRight, st.covers, st.precision(), st.coversLenient, st.covers,
		st.coversFound, st.goldCovers, st.substantialFound, st.goldSubstantial, recallSub, st.ambiguous, st.ambiguousLabelled, st.labelledNone)
	if st.covers == 0 || st.precision() < 0.9 {
		t.Fatalf("P3 closing check fails: auto-covers precision %.2f over %d cells (want >= 0.9 over at least one)", st.precision(), st.covers)
	}
}
