package main

import (
	"encoding/json"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"sync"
	"testing"
)

var (
	realIndexOnce sync.Once
	realIndexPath string
	realIndexErr  error
)

// realStudyIndex is the REAL exporter's output over this checkout (tools/export-study.mjs, which
// validates and exports lib/topic-anchors.json), built once per test binary. Needs node: a missing
// node FAILS (as TestStudyIndexFromExporter), it never skips.
func realStudyIndex(t *testing.T) *studyIndex {
	t.Helper()
	realIndexOnce.Do(func() {
		node, err := exec.LookPath("node")
		if err != nil {
			realIndexErr = err
			return
		}
		dir, err := os.MkdirTemp("", "rh-study-index-")
		if err != nil {
			realIndexErr = err
			return
		}
		realIndexPath = filepath.Join(dir, "study-index.json")
		if b, err := exec.Command(node, filepath.Join("..", "tools", "export-study.mjs"), "--out", realIndexPath).CombinedOutput(); err != nil {
			realIndexErr = &exportError{err, string(b)}
		}
	})
	if realIndexErr != nil {
		t.Fatalf("the real study index (node tools/export-study.mjs): %v", realIndexErr)
	}
	idx, err := loadStudyIndex(realIndexPath)
	if err != nil {
		t.Fatal(err)
	}
	return idx
}

type exportError struct {
	err error
	out string
}

func (e *exportError) Error() string { return e.err.Error() + "\n" + e.out }

func realCrosswalk(t *testing.T) *crosswalk {
	t.Helper()
	xw, err := newCrosswalk(realStudyIndex(t))
	if err != nil {
		t.Fatal(err)
	}
	return xw
}

func xwFixtureIndex(anchors ...*topicAnchors) *studyIndex {
	idx := &studyIndex{Schema: 1, bySlug: map[string]*studyTopic{}}
	for i, a := range anchors {
		slug := []string{"alpha", "beta", "gamma"}[i]
		t := &studyTopic{Slug: slug, Title: slug, Concepts: []studyConcept{{ID: slug + "-1", Title: "Concept " + slug}}, Anchors: a}
		idx.Topics = append(idx.Topics, t)
		idx.bySlug[slug] = t
	}
	return idx
}

// The Go side of the crosswalk check: a study index whose topics are not ALL covered (anchors or an
// explicit none), or whose anchors are malformed, is refused — books are then not linked at all
// rather than linked against a partial crosswalk.
func TestCrosswalkRefusesIncompleteOrMalformedIndex(t *testing.T) {
	ok := &topicAnchors{LCSH: []lcshAnchor{{ID: "sh85052941", Label: "Game theory", Role: "core"}}}
	none := &topicAnchors{None: "no heading fits"}
	if _, err := newCrosswalk(xwFixtureIndex(ok, none)); err != nil {
		t.Fatalf("a covered index: %v", err)
	}
	for name, c := range map[string]struct {
		idx  *studyIndex
		want string
	}{
		"a topic with no entry":   {xwFixtureIndex(ok, nil), "beta: no crosswalk entry"},
		"an anchor with no role":  {xwFixtureIndex(ok, &topicAnchors{LCSH: []lcshAnchor{{ID: "sh85106969", Label: "Prisoner's dilemma game"}}}), `sh85106969 has role "" (want core or related)`},
		"an unknown role":         {xwFixtureIndex(ok, &topicAnchors{LCSH: []lcshAnchor{{ID: "sh85106969", Label: "Prisoner's dilemma game", Role: "primary"}}}), `has role "primary"`},
		"both anchors and none":   {xwFixtureIndex(ok, &topicAnchors{LCSH: ok.LCSH, None: "x"}), "beta: both anchors and none"},
		"neither":                 {xwFixtureIndex(ok, &topicAnchors{}), "beta: neither anchors nor a reason"},
		"a blank none reason":     {xwFixtureIndex(ok, &topicAnchors{None: "  "}), "beta: neither anchors nor a reason"},
		"a name-authority id":     {xwFixtureIndex(ok, &topicAnchors{LCSH: []lcshAnchor{{ID: "n79021164", Label: "x"}}}), `"n79021164" is not an LCSH subject id`},
		"an id with a URI":        {xwFixtureIndex(ok, &topicAnchors{LCSH: []lcshAnchor{{ID: "http://id.loc.gov/authorities/subjects/sh85052941", Label: "x"}}}), "is not an LCSH subject id"},
		"an empty label":          {xwFixtureIndex(ok, &topicAnchors{LCSH: []lcshAnchor{{ID: "sh85052941", Label: " "}}}), "sh85052941 has no usable label"},
		"one id listed twice":     {xwFixtureIndex(ok, &topicAnchors{LCSH: []lcshAnchor{ok.LCSH[0], ok.LCSH[0]}}), "sh85052941 listed twice"},
		"two problems, both told": {xwFixtureIndex(nil, &topicAnchors{}), "alpha: no crosswalk entry (give lcsh anchors or none); beta: neither"},
	} {
		if _, err := newCrosswalk(c.idx); err == nil || !strings.Contains(err.Error(), c.want) {
			t.Errorf("%s: err = %v, want %q", name, err, c.want)
		}
	}
}

// The real exporter's index (lib/topic-anchors.json over the 46 topics) builds a crosswalk, and
// the anchor weights follow IDF: an id one topic lists weighs 1; a shared one weighs less.
func TestCrosswalkFromTheRealIndex(t *testing.T) {
	idx := realStudyIndex(t)
	xw := realCrosswalk(t)
	if len(xw.topics) != len(idx.Topics) || len(xw.topics) < 46 {
		t.Fatalf("%d crosswalk topics for %d index topics", len(xw.topics), len(idx.Topics))
	}
	anchored, none := 0, 0
	for _, xt := range xw.topics {
		if len(xt.anchors) > 0 {
			anchored++
		} else {
			none++
		}
		if len(xt.stamp) != 64 {
			t.Errorf("%s: stamp %q", xt.t.Slug, xt.stamp)
		}
	}
	t.Logf("crosswalk: %d anchored, %d none, %d distinct ids", anchored, none, len(xw.weight))
	if w := xw.weight["sh85091160"]; w != 1 { // Neuroplasticity: one topic
		t.Errorf("unique id weight = %v, want 1", w)
	}
	if w := xw.weight["sh85106969"]; !(w > 0 && w < 1) { // Prisoner's dilemma game: game-theory AND evolution-of-cooperation
		t.Errorf("shared id weight = %v, want in (0, 1)", w)
	}
}

// Heading matching: the exact heading or one of its subdivisions; never a broader or a
// look-alike heading. 🔴 Design §8: "Prisoner's dilemma game" has broader terms Choice
// (Psychology) and Social interaction, NOT Game theory — the crosswalk does not walk them, so a
// book carrying only "Choice (Psychology)" gets no game-theory anchor hit.
func TestBookAnchorHeadingMatch(t *testing.T) {
	for _, c := range []struct {
		heading, anchor string
		want            bool
	}{
		{"Prisoner's dilemma game", "Prisoner's dilemma game", true},
		{"Prisoner's dilemma game.", "Prisoner's dilemma game", true},
		{"Advertising -- Psychological aspects", "Advertising", true},
		{"Economics -- Psychological aspects", "Economics--Psychological aspects", true},
		{"Economics--Psychological aspects -- Case studies", "Economics--Psychological aspects", true},
		{"Advertising agencies", "Advertising", false},
		{"Economics", "Economics--Psychological aspects", false},
		{"Choice (Psychology)", "Game theory", false},
		{"Games of strategy (Mathematics)", "Game theory", false},
	} {
		if got := headingHits(c.heading, c.anchor); got != c.want {
			t.Errorf("headingHits(%q, %q) = %v, want %v", c.heading, c.anchor, got, c.want)
		}
	}
	xw := realCrosswalk(t)
	links := xw.score("A book", nil, []string{"Choice (Psychology)", "Social interaction"})
	for _, l := range links {
		if l.Slug == "game-theory" && len(l.Method.Anchor.Hits) > 0 {
			t.Fatalf("game-theory got anchor hits %v from broader terms only", l.Method.Anchor.Hits)
		}
	}
	links = xw.score("A book", nil, []string{"Prisoner's dilemma game"})
	var gt topicLink
	for _, l := range links {
		if l.Slug == "game-theory" {
			gt = l
		}
	}
	if len(gt.Method.Anchor.Hits) != 1 || gt.Method.Anchor.Hits[0].ID != "sh85106969" || gt.Method.Anchor.Score <= 0 {
		t.Fatalf("game-theory from \"Prisoner's dilemma game\": %+v", gt.Method.Anchor)
	}
}

// Scoring is deterministic: the same book scored twice gives byte-identical links.
func TestBookScoringDeterministic(t *testing.T) {
	xw := realCrosswalk(t)
	secs := []linkSection{{Title: "The Problem of Cooperation", Kind: "chapter"}, {Title: "The Success of TIT FOR TAT in Computer Tournaments", Kind: "chapter"}, {Title: "Preface", Kind: "matter"}}
	a, _ := json.Marshal(xw.score("The Evolution of Cooperation", secs, []string{"Cooperativeness", "Prisoner's dilemma game"}))
	b, _ := json.Marshal(xw.score("The Evolution of Cooperation", secs, []string{"Cooperativeness", "Prisoner's dilemma game"}))
	if string(a) != string(b) {
		t.Fatal("two scorings of the same book differ")
	}
}

// keepLinks: the top 5 with a score, plus any anchored topic however low it ranks.
func TestBookKeepLinks(t *testing.T) {
	var all []topicLink
	for i := 0; i < 8; i++ {
		all = append(all, topicLink{Slug: string(rune('a' + i)), Score: 0.5 - float64(i)*0.05})
	}
	all[7].Method.Anchor.Hits = []anchorHit{{ID: "sh85052941"}}
	all = append(all, topicLink{Slug: "zero", Score: 0})
	got := keepLinks(all)
	var slugs []string
	for _, l := range got {
		slugs = append(slugs, l.Slug)
	}
	if strings.Join(slugs, ",") != "a,b,c,d,e,h" {
		t.Fatalf("kept %v, want a..e plus the anchored h", slugs)
	}
}

// The anchor prior reads LCSH headings only: a MARC 650 with second indicator 0. Axelrod's record
// also carries 7 Spanish headings under ind2 4 ("Cooperación (Psicología)"); they are not LCSH.
func TestMARCSubjectsAreLCSHOnly(t *testing.T) {
	rec, ok := parseMARC(bookFixture(t, "loc_marcxml_2008297795.xml"))
	want := "Cooperativeness|Social groups|Social psychology|Prisoner's dilemma game|Games of strategy (Mathematics)|Conflict management|Egoism|Consensus (Social sciences)|Social interaction"
	if !ok || strings.Join(rec.Subjects, "|") != want {
		t.Fatalf("650 subjects = %q", rec.Subjects)
	}
}

// A single shared word is a coincidence: one-word chapter titles from a C manual ("Continue",
// "Basics", "Switch") met lesson prose and lifted unrelated topics to 0.37 on the gold set before
// the two-word floor. Positive control: a real habit chapter still scores for science-of-habits.
func TestBookLexicalNeedsTwoSharedWords(t *testing.T) {
	xw := realCrosswalk(t)
	lex := func(title string, chapters ...string) map[string]float64 {
		var secs []linkSection
		for _, c := range chapters {
			secs = append(secs, linkSection{Title: c, Kind: "chapter"})
		}
		out := map[string]float64{}
		for _, l := range xw.score(title, secs, nil) {
			out[l.Slug] = l.Method.Lexical.Score
		}
		return out
	}
	for slug, v := range lex("The C Programming Language", "Basics", "Continue", "Switch", "Break", "Functions", "Basics") {
		if v != 0 {
			t.Errorf("%s: lexical %v from one-word chapter titles, want 0", slug, v)
		}
	}
	if v := lex("The Power of Habit", "The Habit Loop: How Habits Work", "The Craving Brain: How to Create New Habits")["science-of-habits"]; v <= 0 {
		t.Fatalf("science-of-habits lexical = %v for habit chapters, want > 0", v)
	}
	// A chapter listed twice (Open Library TOCs repeat rows) counts once in the top 3.
	once := lex("A book", "The Habit Loop: How Habits Work")["science-of-habits"]
	thrice := lex("A book", "The Habit Loop: How Habits Work", "The Habit Loop: How Habits Work", "The Habit Loop: How Habits Work")["science-of-habits"]
	if once <= 0 || once != thrice {
		t.Fatalf("one chapter %v, the same chapter three times %v: want equal and > 0", once, thrice)
	}
}

// 🔴 Related anchors alone never make a link strong. A fixture topic whose concept text the
// chapters match well, plus two related anchor hits, scores over the strong line; with no core hit
// and 0.6·L under it, the band is capped at ambiguous. The same book with ONE of the anchors core is
// strong: the cap, not the score, is what held it back.
func TestBookRelatedAnchorsAloneNeverStrong(t *testing.T) {
	build := func(role string) *crosswalk {
		concept := studyConcept{ID: "tp-1", Title: "Tide pool barnacles and anemones", Takeaway: "Barnacles anemones intertidal zone tide pool creatures survive drying."}
		topics := []*studyTopic{
			{Slug: "tide-pools", Title: "Tide pools", Concepts: []studyConcept{concept}, Anchors: &topicAnchors{LCSH: []lcshAnchor{
				{ID: "sh85135393", Label: "Tide pools", Role: role}, {ID: "sh85068108", Label: "Intertidal ecology", Role: anchorRelated}}}},
			{Slug: "other", Title: "Other", Concepts: []studyConcept{{ID: "o-1", Title: "Metal smelting", Takeaway: "Ore furnace charcoal."}}, Anchors: &topicAnchors{None: "fixture"}},
		}
		idx := &studyIndex{Schema: 1, Topics: topics, bySlug: map[string]*studyTopic{}}
		for _, tp := range topics {
			idx.bySlug[tp.Slug] = tp
		}
		xw, err := newCrosswalk(idx)
		if err != nil {
			t.Fatal(err)
		}
		return xw
	}
	secs := []linkSection{{Title: "Tide pool barnacles", Kind: "chapter"}, {Title: "Anemones of the intertidal zone", Kind: "chapter"}, {Title: "Barnacles in tide pools", Kind: "chapter"}}
	heads := []string{"Tide pools", "Intertidal ecology"}
	get := func(xw *crosswalk) topicLink {
		for _, l := range xw.score("Tide pool life", secs, heads) {
			if l.Slug == "tide-pools" {
				return l
			}
		}
		t.Fatal("no tide-pools link")
		return topicLink{}
	}
	rel := get(build(anchorRelated))
	t.Logf("related only: T=%.4f A=%.4f L=%.4f band=%s", rel.Score, rel.Method.Anchor.Score, rel.Method.Lexical.Score, rel.Band)
	if rel.Score < linkStrong || linkWeightLexical*rel.Method.Lexical.Score >= linkStrong {
		t.Fatalf("fixture premise: want T >= %.2f with 0.6*L < %.2f, got T=%.4f L=%.4f", linkStrong, linkStrong, rel.Score, rel.Method.Lexical.Score)
	}
	if rel.Band != "ambiguous" {
		t.Fatalf("related-only hits gave band %s, want ambiguous", rel.Band)
	}
	if core := get(build(anchorCore)); core.Band != "strong" {
		t.Fatalf("with a core hit: band %s (T=%.4f), want strong", core.Band, core.Score)
	}
	// linkBand itself: lexical alone strong enough still counts.
	if linkBand(0.9, false, 0.8) != "strong" || linkBand(0.5, false, 0.5) != "ambiguous" || linkBand(0.5, true, 0) != "strong" {
		t.Fatal("linkBand table")
	}
}
