//go:build goldvectors

package main

// P4 step 1 (claudedocs/book-mapping-design.md §7 P4, §13.1): retune the gap-matrix thresholds on REAL
// bge-m3 vectors recorded for the gold books, scored in three bands.
//
//	go test -tags goldvectors -run TestGoldEmbedTexts -count=1 .          # texts.json is current?
//	GOLD_TEXTS_WRITE=1 go test -tags goldvectors -run TestGoldEmbedTexts -count=1 .   # rewrite it
//	go test -tags goldvectors -run TestGoldRetune -count=1 -v .           # the retune report
//
// 🔴 With no vectors recorded (or any gold text without a vector) TestGoldRetune FAILS, with a banner
// naming the recording command: a missing input is never a skip and never a pass.
//
// Bands (operator decision 2026-12-26): none / touched (mentions + partial) / covers. The scorer's
// verdicts map none -> none, ambiguous (the judge band) -> touched, covers -> covers. "A one-grade
// difference counts as agreement" is scored on the gold's four grades (none 0, mentions 1, partial 2,
// covers 3) against the band's centre (none 0, touched 1.5, covers 3), agreeing when they are at most
// one grade apart: predicted none agrees with gold none|mentions, touched with mentions|partial,
// covers with partial|covers. Strict (exact band) numbers are printed beside the lenient ones.

import (
	"bytes"
	"encoding/json"
	"fmt"
	"math"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"testing"
)

// retuneVectorsDir: where TestGoldRetune reads vectors. GOLD_VECTORS_DIR overrides it (a smoke run on
// synthetic vectors); the numbers it prints are then NOT the gold retune, and the log says so.
func retuneVectorsDir(t *testing.T) string {
	if d := os.Getenv("GOLD_VECTORS_DIR"); d != "" {
		t.Logf("!!! GOLD_VECTORS_DIR=%s: NOT the recorded gold vectors; these numbers are not a retune", d)
		return d
	}
	return goldVectorsDir
}

func marshalGoldTexts(gt goldTexts) []byte {
	var buf bytes.Buffer
	enc := json.NewEncoder(&buf)
	enc.SetEscapeHTML(false)
	enc.SetIndent("", " ")
	if err := enc.Encode(gt); err != nil {
		panic(err)
	}
	return buf.Bytes()
}

func TestGoldEmbedTexts(t *testing.T) {
	xw := realCrosswalk(t)
	gt := withGoldLinkTexts(xw, goldEmbedTexts(t, xw, loadGold(t))) // + every topic text (module-link calibration, design §18)
	want := marshalGoldTexts(gt)
	path := filepath.Join(goldVectorsDir, "texts.json")
	if os.Getenv("GOLD_TEXTS_WRITE") == "1" {
		if err := os.MkdirAll(goldVectorsDir, 0o755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(path, want, 0o644); err != nil {
			t.Fatal(err)
		}
		t.Logf("wrote %s: %d texts", path, len(gt.Texts))
		return
	}
	got, err := os.ReadFile(path)
	if err != nil || !bytes.Equal(got, want) {
		t.Fatalf("%s is not what the current code and lessons would embed (%v): regenerate it with GOLD_TEXTS_WRITE=1 go test -tags goldvectors -run TestGoldEmbedTexts -count=1 . and re-record the missing vectors", path, err)
	}
	t.Logf("%s is current: %d texts", path, len(gt.Texts))
}

func TestGoldRetune(t *testing.T) {
	gs := scoreGoldVectors(t, retuneVectorsDir(t))
	cells, negCos := gs.cells, gs.negCos
	labelled := 0
	for _, c := range cells {
		if c.gold > 0 {
			labelled++
		}
	}
	t.Logf("gold cells: %d (labelled not-none %d); negative-control pairs: %d", len(cells), labelled, len(negCos))

	// Cosine scale, per gold grade and on the negative controls.
	var byGrade [4][]float64
	for _, c := range cells {
		byGrade[c.gold] = append(byGrade[c.gold], c.raw.cos)
	}
	for gr, name := range []string{"none", "mentions", "partial", "covers"} {
		t.Logf("cosine, gold %-8s %s", name, quantiles(byGrade[gr]))
	}
	t.Logf("cosine, negative controls %s", quantiles(negCos))

	report := func(name string, th cellThresholds) {
		s := scoreAt(cells, th)
		neg := 0
		for _, c := range negCos {
			if c >= th.AmbiguousCosine {
				neg++
			}
		}
		t.Logf("== %s: covers K>=%.2f, ambiguous L|K>=%.2f or C>=%.2f, veto C<%.2f", name, th.CoversCore, th.AmbiguousLexical, th.AmbiguousCosine, th.EmbedVeto)
		for _, lenient := range []bool{false, true} {
			p, r, f := s.prf(lenient)
			mode := "strict "
			if lenient {
				mode = "lenient"
			}
			t.Logf("   %s  none P %.2f R %.2f | touched P %.2f R %.2f | covers P %.2f R %.2f | macro-F1 %.3f", mode, p[0], r[0], p[1], r[1], p[2], r[2], f)
		}
		conf := s.strict()
		t.Logf("   bands (rows gold, cols predicted none/touched/covers): none %v  touched %v  covers %v", conf[0], conf[1], conf[2])
		t.Logf("   grades (rows gold): none %v  mentions %v  partial %v  covers %v", s.grade[0], s.grade[1], s.grade[2], s.grade[3])
		t.Logf("   negative-control pairs at or above the ambiguous cosine: %d/%d", neg, len(negCos))
	}

	report("LIVE", liveCellThresholds)

	// One threshold at a time, the others live.
	oneD := func(name string, vals []float64, set func(*cellThresholds, float64)) {
		var parts []string
		for _, v := range vals {
			th := liveCellThresholds
			set(&th, v)
			s := scoreAt(cells, th)
			p, _, f := s.prf(true)
			parts = append(parts, fmt.Sprintf("%.2f: F1 %.3f covP %.2f (n=%d) tch %d", v, f, p[bandCovers], s.predicted(bandCovers), s.predicted(bandTouched)))
		}
		t.Logf("sweep %s (lenient):\n    %s", name, strings.Join(parts, "\n    "))
	}
	oneD("CoversCore", steps(0.30, 0.70, 0.05), func(th *cellThresholds, v float64) { th.CoversCore = v })
	oneD("AmbiguousLexical", steps(0.10, 0.35, 0.05), func(th *cellThresholds, v float64) { th.AmbiguousLexical = v })
	oneD("AmbiguousCosine", steps(0.30, 0.90, 0.02), func(th *cellThresholds, v float64) { th.AmbiguousCosine = v })
	oneD("EmbedVeto", steps(0.00, 0.80, 0.05), func(th *cellThresholds, v float64) { th.EmbedVeto = v })

	// The grid. Best = highest lenient macro F1 with covers precision (lenient) >= 0.9 over at least
	// one predicted covers (the P3 bar); ties: strict macro F1, then nearest the live thresholds.
	type cand struct {
		th               cellThresholds
		f, strictF, dist float64
	}
	var cands []cand
	for _, cc := range steps(0.30, 0.70, 0.05) {
		for _, al := range steps(0.10, 0.35, 0.05) {
			for _, ac := range append(steps(0.30, 0.90, 0.02), 2) { // 2 = the cosine never lifts
				for _, ve := range steps(0.00, 0.80, 0.05) {
					th := cellThresholds{CoversCore: cc, AmbiguousLexical: al, AmbiguousCosine: ac, EmbedVeto: ve}
					s := scoreAt(cells, th)
					p, _, f := s.prf(true)
					if s.predicted(bandCovers) == 0 || p[bandCovers] < 0.9 {
						continue
					}
					_, _, sf := s.prf(false)
					l := liveCellThresholds
					d := math.Abs(cc-l.CoversCore) + math.Abs(al-l.AmbiguousLexical) + math.Abs(math.Min(ac, 1)-l.AmbiguousCosine) + math.Abs(ve-l.EmbedVeto)
					cands = append(cands, cand{th, f, sf, d})
				}
			}
		}
	}
	if len(cands) == 0 {
		t.Logf("NO swept thresholds reach covers precision >= 0.9 (lenient) with at least one covers")
		return
	}
	sort.SliceStable(cands, func(i, j int) bool {
		a, b := cands[i], cands[j]
		if math.Abs(a.f-b.f) > 1e-12 {
			return a.f > b.f
		}
		if math.Abs(a.strictF-b.strictF) > 1e-12 {
			return a.strictF > b.strictF
		}
		return a.dist < b.dist
	})
	t.Logf("grid: %d threshold sets meet the covers bar; the top 5 (lenient macro F1, strict macro F1):", len(cands))
	for i, c := range cands[:min(5, len(cands))] {
		t.Logf("  %d. covers K>=%.2f ambL>=%.2f ambC>=%.2f veto<%.2f  F1 %.3f strict %.3f", i+1, c.th.CoversCore, c.th.AmbiguousLexical, c.th.AmbiguousCosine, c.th.EmbedVeto, c.f, c.strictF)
	}
	report("BEST SWEPT (in-sample: the same gold cells it was chosen on; no held-out set)", cands[0].th)
}

func steps(from, to, by float64) []float64 {
	var out []float64
	for i := 0; ; i++ {
		v := math.Round((from+float64(i)*by)*1000) / 1000
		if v > to+1e-9 {
			return out
		}
		out = append(out, v)
	}
}

func quantiles(xs []float64) string {
	if len(xs) == 0 {
		return "n=0"
	}
	s := append([]float64(nil), xs...)
	sort.Float64s(s)
	q := func(p float64) float64 { return s[int(math.Round(p*float64(len(s)-1)))] }
	return fmt.Sprintf("n=%d min %.3f p25 %.3f median %.3f p75 %.3f max %.3f", len(s), s[0], q(0.25), q(0.5), q(0.75), s[len(s)-1])
}
