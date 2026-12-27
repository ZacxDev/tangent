//go:build goldvectors

package main

// The module-link calibration report (design §18):
//
//	go test -tags goldvectors -run TestGoldModuleLinksReport -count=1 -v .
//
// Every gold built-in topic is scored as a MODULE (anchors removed) against every gold book: words only
// (before §18) and words + the embedding signal (moduleEmbedScale), on the recorded bge-m3 vectors. The
// universe it can score with a cosine is the topics whose topic text has a recorded vector; the full
// universe (every built-in topic) needs the texts TestGoldEmbedTexts adds for it, recorded.

import (
	"fmt"
	"strings"
	"testing"
)

func bookIndex(g goldSet, id string) int {
	for i, b := range g.Books {
		if b.ID == id {
			return i
		}
	}
	return -1
}

func TestGoldModuleLinksReport(t *testing.T) {
	g := loadGold(t)
	xw := realCrosswalk(t)
	vecs, idx, err := loadGoldVectors(retuneVectorsDir(t), defaultEmbedModel)
	if err != nil {
		t.Fatalf("THIS IS NOT A PASS: no recorded vectors (%v); record them: %s", err, goldRecordCommand)
	}
	recorded, all := goldLinkUniverses(xw, vecs)
	t.Logf("vectors: %d recorded; topics with a recorded topic vector: %d of %d %v", idx.Count, len(recorded), len(all), recorded)

	for _, u := range []struct {
		name  string
		slugs []string
	}{{"ALL built-in topics", all}, {"topics with a recorded topic vector", recorded}} {
		pairs := goldModuleLinkPairs(xw, g, vecs, u.slugs)
		withCos := 0
		for _, p := range pairs {
			if p.hasCos {
				withCos++
			}
		}
		lb, sb := scoreModuleLinks(pairs, nil)
		t.Logf("== universe: %s — %d pairs (%d with a cosine)", u.name, len(pairs), withCos)
		t.Logf("   BEFORE (anchors removed, words only): linked %s | strong %s", lb, sb)
		if withCos == 0 {
			t.Logf("   AFTER: no pair has a cosine in this universe (record the texts TestGoldEmbedTexts lists)")
			continue
		}
		noChapters, missing := 0, 0
		for _, p := range pairs {
			if !p.hasCos {
				if len(g.Books[bookIndex(g, p.book)].Chapters) == 0 {
					noChapters++
				} else {
					missing++
				}
			}
		}
		t.Logf("   pairs with no cosine: %d (books with no chapter list: words only, as in production), %d with a vector NOT recorded", noChapters, missing)
		if missing > 0 {
			t.Logf("   !!! %d pairs lack a recorded vector: the AFTER numbers below are NOT a measurement of the embedding on this universe", missing)
		}
		la, sa := scoreModuleLinks(pairs, &liveModuleEmbed)
		t.Logf("   AFTER, live Lo %.2f Hi %.2f: linked %s | strong %s", liveModuleEmbed.Lo, liveModuleEmbed.Hi, la, sa)
		best, bc := bestModuleScale(pairs, moduleScaleSweepRef)
		t.Logf("   BEST SWEPT (in-sample) Lo %.2f Hi %.2f: linked %s", best.Lo, best.Hi, bc)
		lobo, chosen := leaveOneBookOut(pairs, moduleScaleSweepRef)
		t.Logf("   LEAVE-ONE-BOOK-OUT (pooled): linked %s\n      %s", lobo, strings.Join(chosen, "\n      "))
		t.Logf("   pairs with a cosine (* expected):%s", describePairs(pairs))
		var linked []string
		for _, p := range pairs {
			if l := predictModuleLink(p, &liveModuleEmbed); l.Band != "weak" {
				mark := "fp"
				if p.expected {
					mark = "tp"
				}
				linked = append(linked, fmt.Sprintf("%s %s×%s (L %.3f C %.3f, words alone %s)", mark, p.book, p.slug, p.lex.Method.Lexical.Score, p.cos, p.lex.Band))
			}
		}
		t.Logf("   linked at the live scale:\n      %s", strings.Join(linked, "\n      "))
		// The plateau: every swept set as good as the best, in the two quantities that matter — the
		// cosine a words-free link needs to be linked, mid = (Lo+Hi)/2, and the width Hi-Lo (how much
		// a chapter word can stand in for the cosine).
		_, _, bf := bc.prf()
		var plateau []string
		for _, sc := range moduleScaleGrid() {
			c, _ := scoreModuleLinks(pairs, &sc)
			if _, _, f := c.prf(); f >= bf-1e-9 {
				plateau = append(plateau, fmt.Sprintf("(%.2f,%.2f mid %.3f w %.2f)", sc.Lo, sc.Hi, (sc.Lo+sc.Hi)/2, sc.Hi-sc.Lo))
			}
		}
		t.Logf("   plateau at F1 %.3f: %d sets %s", bf, len(plateau), strings.Join(plateau, " "))
	}
}
