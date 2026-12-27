package main

// The gold set (tests/fixtures/book-gold/gold.json; design §4 "Gold set", §7 P2 closing check):
// 10 real books whose catalogue responses are recorded in testdata/books, each hand-labelled with
// the topics it is about (and, for P3, its chapter x concept cells). This test runs every book
// through the real pipeline OFFLINE and reports how the topic links compare with the labels.

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"testing"
)

type goldCell struct {
	Section string `json:"section"`
	Concept string `json:"concept"`
	Verdict string `json:"verdict"`
}

type goldBook struct {
	ID             string                `json:"id"`
	Add            json.RawMessage       `json:"add"`
	Title          string                `json:"title"`
	Kind           string                `json:"kind"` // positive | negative
	Metaphorical   bool                  `json:"metaphorical_titles"`
	Chapters       []string              `json:"chapters"`
	LCSH           []string              `json:"lcsh"`
	ExpectedTopics []string              `json:"expected_topics"`
	Cells          map[string][]goldCell `json:"cells"`
}

type goldSet struct {
	Schema int        `json:"schema"`
	Books  []goldBook `json:"books"`
}

func loadGold(t *testing.T) goldSet {
	t.Helper()
	raw, err := os.ReadFile(filepath.Join(repoRoot(t), "tests", "fixtures", "book-gold", "gold.json"))
	if err != nil {
		t.Fatal(err)
	}
	var g goldSet
	dec := json.NewDecoder(strings.NewReader(string(raw)))
	if err := dec.Decode(&g); err != nil {
		t.Fatal(err)
	}
	return g
}

// The gold file's own shape (design §4): 10 books, >= 2 negative controls with no topic, >= 2 with
// metaphorical chapter titles, 1-3 real topics per positive, cells only for expected topics, naming
// real chapters and concepts.
func TestBookGoldSetShape(t *testing.T) {
	g := loadGold(t)
	idx := realStudyIndex(t)
	neg, meta := 0, 0
	ids := map[string]bool{}
	cells := 0
	for _, b := range g.Books {
		if ids[b.ID] || b.ID == "" {
			t.Errorf("book id %q empty or repeated", b.ID)
		}
		ids[b.ID] = true
		if b.Metaphorical {
			meta++
		}
		switch b.Kind {
		case "negative":
			neg++
			if len(b.ExpectedTopics) != 0 || len(b.Cells) != 0 {
				t.Errorf("%s: a negative control has topics or cells", b.ID)
			}
		case "positive":
			if n := len(b.ExpectedTopics); n < 1 || n > 3 {
				t.Errorf("%s: %d expected topics, want 1-3", b.ID, n)
			}
		default:
			t.Errorf("%s: kind %q", b.ID, b.Kind)
		}
		chapters := map[string]bool{}
		for _, c := range b.Chapters {
			chapters[c] = true
		}
		for _, s := range b.ExpectedTopics {
			if idx.bySlug[s] == nil {
				t.Errorf("%s: %q is not a topic", b.ID, s)
			}
		}
		for slug, cs := range b.Cells {
			tp := idx.bySlug[slug]
			if tp == nil || !containsStr(b.ExpectedTopics, slug) {
				t.Errorf("%s: cells for %q, which is not an expected topic", b.ID, slug)
				continue
			}
			concepts := map[string]bool{}
			for _, c := range tp.Concepts {
				concepts[c.ID] = true
			}
			for _, c := range cs {
				cells++
				if !chapters[c.Section] || !concepts[c.Concept] || !containsStr([]string{"covers", "partial", "mentions"}, c.Verdict) {
					t.Errorf("%s/%s: bad cell %+v", b.ID, slug, c)
				}
			}
		}
	}
	if len(g.Books) != 10 || neg < 2 || meta < 2 {
		t.Fatalf("%d books, %d negative controls, %d with metaphorical titles; want 10, >= 2, >= 2", len(g.Books), neg, meta)
	}
	t.Logf("gold set: %d books (%d negative controls, %d metaphorical), %d labelled cells", len(g.Books), neg, meta, cells)
}

// 🔴 P2 closing check (design §7): on the gold set, the expected topic is in the top 3 for >= 8 of
// 10 books, and both negative controls have no strong link. A positive book counts when its FIRST
// expected topic (the primary label) is in its top 3; a negative control counts when it has no
// strong link. Also checked: the pipeline still derives exactly the chapters and LCSH headings the
// labels were written against (the fixtures and the labels cannot drift apart).
func TestBookGoldSetTopicLinks(t *testing.T) {
	g := loadGold(t)
	rg := newBookRigP2(t)
	// The gold fixtures reach LoC through the SRU gateway (BOOK_LOC_SRU_HTTP's path): when they were
	// recorded, lccn.loc.gov answered "No Connections Available" (bookrecord_test.go). The MARC is the
	// same either way (TestBookMARCBareAndSRUWrappedAgree).
	rg.svc.client.plainSRU = true
	hits, negStrong := 0, 0
	strongAll, strongRight := 0, 0
	expectedAll, expectedTop3 := 0, 0
	var table []string
	for _, b := range g.Books {
		v := rg.add(t, testUser, string(b.Add))
		var chapters, lcsh []string
		for _, s := range v.Sections {
			if s.Kind == "chapter" {
				chapters = append(chapters, s.Title)
			}
		}
		var subj []bookSubject
		_ = json.Unmarshal(v.Subjects, &subj)
		for _, s := range subj {
			if s.Scheme == "lcsh" {
				lcsh = append(lcsh, s.Label)
			}
		}
		if strings.Join(chapters, "\n") != strings.Join(b.Chapters, "\n") || strings.Join(lcsh, "\n") != strings.Join(b.LCSH, "\n") {
			t.Errorf("%s: the pipeline's chapters/LCSH differ from the gold file's\n chapters %q\n lcsh %q", b.ID, chapters, lcsh)
		}
		var top []string
		strong := 0
		for i, l := range v.Links {
			if i < 3 {
				top = append(top, fmt.Sprintf("%s(%.3f %s)", l.Topic, l.Score, l.Band))
			}
			if l.Band == "strong" {
				strong++
				strongAll++
				if containsStr(b.ExpectedTopics, l.Topic) {
					strongRight++
				}
			}
		}
		rank := func(slug string) int {
			for i, l := range v.Links {
				if l.Topic == slug {
					return i + 1
				}
			}
			return 0
		}
		ok := false
		if b.Kind == "negative" {
			ok = strong == 0
			if !ok {
				negStrong++
			}
		} else {
			r := rank(b.ExpectedTopics[0])
			ok = r >= 1 && r <= 3
			for _, s := range b.ExpectedTopics {
				expectedAll++
				if r := rank(s); r >= 1 && r <= 3 {
					expectedTop3++
				}
			}
		}
		if ok {
			hits++
		}
		table = append(table, fmt.Sprintf("%-22s %-8s ok=%-5v expected=%v top3=%v", b.ID, b.Kind, ok, b.ExpectedTopics, top))
	}
	sort.Strings(table)
	for _, row := range table {
		t.Log(row)
	}
	precision := 0.0
	if strongAll > 0 {
		precision = float64(strongRight) / float64(strongAll)
	}
	t.Logf("closing check: %d/10 books pass (positives: primary topic in top 3; negatives: no strong link); negative controls with a strong link: %d", hits, negStrong)
	t.Logf("also: every expected topic in its book's top 3: %d/%d; strong links that are expected topics: %d/%d (precision %.2f)", expectedTop3, expectedAll, strongRight, strongAll, precision)
	if hits < 8 || negStrong != 0 {
		t.Fatalf("P2 closing check fails: %d/10 (want >= 8), %d negative controls with a strong link (want 0)", hits, negStrong)
	}
}
