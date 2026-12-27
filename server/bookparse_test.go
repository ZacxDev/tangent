package main

import (
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/ZacxDev/tangent/server/ground"
)

func bookFixture(t *testing.T, name string) []byte {
	t.Helper()
	b, err := os.ReadFile(filepath.Join("testdata", "books", name))
	if err != nil {
		t.Fatal(err)
	}
	return b
}

type wantSection struct{ kind, label, title, pages string }

func checkSections(t *testing.T, got []bookSection, want []wantSection, docText string) {
	t.Helper()
	if len(got) != len(want) {
		for i, s := range got {
			t.Logf("got[%d] = %s %q %q %q", i, s.Kind, s.Label, s.Title, s.Pages)
		}
		t.Fatalf("%d sections, want %d", len(got), len(want))
	}
	for i, w := range want {
		g := got[i]
		if g.Kind != w.kind || g.Label != w.label || g.Title != w.title || g.Pages != w.pages {
			t.Errorf("section %d = {%s %q %q %q}, want {%s %q %q %q}", i, g.Kind, g.Label, g.Title, g.Pages, w.kind, w.label, w.title, w.pages)
		}
		if !ground.QuoteIn(g.Quote, docText) {
			t.Errorf("section %d quote %q is not in its document", i, g.Quote)
		}
	}
}

func kinds(ss []bookSection) map[string]int {
	m := map[string]int{}
	for _, s := range ss {
		m[s.Kind]++
	}
	return m
}

// Closing check (design §7 P1): the Doidge 505 gives exactly the 13 chapters in §9.2.
func TestBook505DoidgeGivesThe13Chapters(t *testing.T) {
	body := bookFixture(t, "loc_marcxml_2006049224.xml")
	rec, ok := parseMARC(body)
	if !ok {
		t.Fatal("no MARC record parsed")
	}
	if rec.LCCN != "2006049224" || rec.Title != "The brain that changes itself" || surname(rec.Author) != "doidge" {
		t.Fatalf("record identity = %q %q %q", rec.LCCN, rec.Title, rec.Author)
	}
	want := []string{
		"A woman perpetually falling : rescued by the man who discovered the plasticity of our senses",
		`Building herself a better brain : a woman labeled "retarded" discovers how to heal herself`,
		"Redesigning the brain : a scientist changes brains to sharpen perception and memory, increase speed of thought, and heal learning problems",
		"Acquiring tastes and loves : what neuroplasticity teaches about sexual attraction and love",
		"Midnight resurrections : stroke victims learn to move and speak again",
		"Brain lock unlocked : using plasticity to stop worries, obsessions, compulsions, and bad habits",
		"Pain : the dark side of plasticity",
		"Imagination : how thinking makes it so",
		"Turning our ghosts into ancestors : psychoanalysis as a neuroplastic therapy",
		"Rejuvenation : the discovery of the neuronal stem cell and lessons for preserving our brains",
		"More than the sum of her parts : a woman shows us how radically plastic the brain can be",
		"The culturally modified brain",
		"Plasticity and the idea of progress",
	}
	var ws []wantSection
	for _, w := range want {
		ws = append(ws, wantSection{"chapter", "", w, ""})
	}
	checkSections(t, parse505(rec), ws, docSearchText("application/xml", body))
	// Its subjects are the record's own headings (§9.2).
	if strings.Join(rec.Subjects, " | ") != "Neuroplasticity | Brain damage -- Patients -- Rehabilitation" {
		t.Errorf("650 subjects = %q", rec.Subjects)
	}
}

// Closing check: the Axelrod catdir page gives 9 chapters + 5 parts + matter (§9.1).
func TestBookCatdirAxelrodGives9Chapters5PartsAndMatter(t *testing.T) {
	body := bookFixture(t, "catdir_2008297795_https.html")
	got := parseCatdirTOC(body)
	checkSections(t, got, []wantSection{
		{"part", "PART I", "Introduction", ""},
		{"chapter", "1.", "The Problem of Cooperation", "3"},
		{"part", "PART II", "The Emergence of Cooperation", ""},
		{"chapter", "2.", "The Success of TIT FOR TAT in Computer Tournaments", "27"},
		{"chapter", "3.", "The Chronology of Cooperation", "55"},
		{"part", "PART III", "Cooperation Without Friendship or Foresight", ""},
		{"chapter", "4.", "The Live-and-Let-Live System in Trench Warfare in World War I", "73"},
		{"chapter", "5.", "The Evolution of Cooperation in Biological Systems (with William D. Hamilton)", "88"},
		{"part", "PART IV", "Advice for Participants and Reformers", ""},
		{"chapter", "6.", "How to Choose Effectively", "109"},
		{"chapter", "7.", "How to Promote Cooperation", "124"},
		{"part", "PART V", "Conclusions", ""},
		{"chapter", "8.", "The Social Structure of Cooperation", "145"},
		{"chapter", "9.", "The Robustness of Reciprocity", "169"},
		{"matter", "APPENDIX A", "TOURNAMENT RESULTS", "192"},
		{"matter", "APPENDIX B", "PROOFS OF THE THEORETICAL PROPOSITIONS", "206"},
		{"matter", "", "NOTES", "216"},
		{"matter", "", "BIBLIOGRAPHY", "223"},
	}, docSearchText("text/html", body))
	if k := kinds(got); k["chapter"] != 9 || k["part"] != 5 || k["matter"] != 4 {
		t.Errorf("kinds = %v", k)
	}
}

// Closing check: the Crossref Springer control gives 13 chapters ordered by page (Crossref returns
// them unordered: the fixture's first item is chapter 9).
func TestBookCrossrefSpringerGives13ChaptersByPage(t *testing.T) {
	body := bookFixture(t, "crossref_chapters_9780817683221.json")
	items, _ := crossrefItems(body)
	if len(items) != 13 || items[0].Page == "1-7" {
		t.Fatalf("fixture: %d items, first page %q (want 13, unordered)", len(items), items[0].Page)
	}
	checkSections(t, parseCrossrefChapters(body), []wantSection{
		{"chapter", "", "Introduction", "1-7"},
		{"chapter", "", "Basics of Game Theory", "11-26"},
		{"chapter", "", "Matrix Games", "27-43"},
		{"chapter", "", "Games with Continuous Action Spaces", "45-54"},
		{"chapter", "", "Computational Results for Games with Coupled Constraints", "55-67"},
		{"chapter", "", "Optical Networks: Background and Modeling", "71-95"},
		{"chapter", "", "Games in Point-to-Point Topologies", "97-120"},
		{"chapter", "", "Games in Network Topologies", "121-142"},
		{"chapter", "", "Nash Equilibria Efficiency and Numerical Studies", "143-159"},
		{"chapter", "", "Simulations and Experimental Studies", "161-185"},
		{"chapter", "", "Robustness and Delay Effects on Network Games", "189-209"},
		{"chapter", "", "Games for Routing and Path Coloring", "211-223"},
		{"chapter", "", "Summary and Conclusions", "225-227"},
	}, docSearchText("application/json", body))
}

// Open Library's table_of_contents (Atomic Habits, one of the few editions that has one).
func TestBookOLTOCPartsChaptersMatter(t *testing.T) {
	body := bookFixture(t, "ol_edition_OL27918581M.json")
	got := parseOLTOC(body)
	if k := kinds(got); len(got) != 36 || k["part"] != 6 || k["chapter"] != 22 || k["matter"] != 8 {
		t.Fatalf("%d sections, kinds %v; want 36 = 6 parts + 22 chapters + 8 matter", len(got), k)
	}
	for _, c := range []struct {
		i                         int
		kind, label, title, pages string
	}{
		{0, "chapter", "", "Introduction: My Story", ""},
		{1, "part", "", "The Fundamentals: Why Tiny Changes Make a Big Difference", ""},
		{2, "chapter", "1", "The Surprising Power of Atomic Habits", "13"},
		{27, "chapter", "", "Conclusion: The Secret to Results That Last", "251"},
		{28, "matter", "", "Appendix", ""},
		{29, "matter", "", "What Should You Read Next?", "257"}, // under the Appendix part
		{35, "matter", "", "Index", "299"},
	} {
		g := got[c.i]
		if g.Kind != c.kind || g.Label != c.label || g.Title != c.title || g.Pages != c.pages {
			t.Errorf("section %d = {%s %q %q %q}, want {%s %q %q %q}", c.i, g.Kind, g.Label, g.Title, g.Pages, c.kind, c.label, c.title, c.pages)
		}
	}
	text := docSearchText("application/json", body)
	for i, s := range got {
		if !ground.QuoteIn(s.Quote, text) {
			t.Errorf("section %d quote not in its document", i)
		}
	}
}

func TestBookOperatorPaste(t *testing.T) {
	paste := "Part One: Foundations\n  1. Why habits form ..... 3\n  2. The loop 17\n\tChapter 3: Cue and craving 30\nPreface\nIndex 301\n"
	checkSections(t, parseOperatorTOC(paste), []wantSection{
		{"part", "Part One", "Foundations", ""},
		{"chapter", "1", "Why habits form", "3"},
		{"chapter", "2", "The loop", "17"},
		{"chapter", "3", "Cue and craving", "30"},
		{"matter", "", "Preface", ""},
		{"matter", "", "Index", "301"},
	}, paste)
}

// The SRU gateway wraps the same MARC record: both transports parse to the same book.
func TestBookMARCBareAndSRUWrappedAgree(t *testing.T) {
	bare, ok1 := parseMARC(bookFixture(t, "loc_marcxml_2008297795.xml"))
	sru, ok2 := parseMARC(bookFixture(t, "loc_sru_http210_2008297795.xml"))
	if !ok1 || !ok2 {
		t.Fatalf("parsed: bare %v, sru %v", ok1, ok2)
	}
	if bare.Title != "The evolution of cooperation" || surname(bare.Author) != "axelrod" || bare.LCC != "HM716 .A94 2006" {
		t.Fatalf("bare = %q %q %q", bare.Title, bare.Author, bare.LCC)
	}
	if strings.Join(bare.Subjects, "|") != strings.Join(sru.Subjects, "|") || bare.Title != sru.Title || len(bare.Links) != len(sru.Links) {
		t.Fatalf("bare and SRU records differ:\n %+v\n %+v", bare, sru)
	}
	if len(parse505(bare)) != 0 {
		t.Error("the 2006 Axelrod record has no 505 note")
	}
	var toc string
	for _, l := range bare.Links {
		if u := catdirTOCURL(l); u != "" {
			toc = u
		}
	}
	if toc != "https://catdir.loc.gov/catdir/toc/fy0804/2008297795.html" {
		t.Fatalf("856 TOC link -> %q", toc)
	}
	if !sameBook("The Evolution of Cooperation", "Robert M. Axelrod", bare.Title, bare.Author) {
		t.Error("identity: the LoC record should match Open Library's")
	}
	if sameBook("The Brain That Changes Itself", "Norman Doidge", bare.Title, bare.Author) {
		t.Error("identity: Axelrod's record must not match Doidge's book")
	}
	if sameBook("The Evolution of Cooperation", "Norman Doidge", bare.Title, bare.Author) {
		t.Error("identity: same title, different first author must conflict")
	}
}

func TestBookIdentifiers(t *testing.T) {
	for in, want := range map[string]string{
		"9780465005642": "9780465005642", "978-0-465-00564-2": "9780465005642", "0465005640": "9780465005642",
		// Doidge: OL lists isbn_10 067003830X beside isbn_13 9780670038305 (the X check digit).
		"067003830X": "9780670038305", "067003830x": "9780670038305", "0-670-03830-X": "9780670038305",
		"0670038300": "", "9780465005643": "", "97804650056": "", "abc": "", "0670038306": "", "X670038300": "",
	} {
		if got := normISBN(in); got != want {
			t.Errorf("normISBN(%q) = %q, want %q", in, got, want)
		}
	}
	for in, want := range map[string]string{
		"OL7593051M": "OL7593051M", "OL2620286W": "OL2620286W", "https://openlibrary.org/works/OL2620286W/The_evolution": "OL2620286W",
		"https://openlibrary.org/books/OL7593051M.json": "OL7593051M", "OL123A": "", "https://evil.example/works/OL1W": "", "": "",
	} {
		if got := olID(in); got != want {
			t.Errorf("olID(%q) = %q, want %q", in, got, want)
		}
	}
	for _, c := range []struct{ label, url, want string }{
		{"Table of contents", "http://www.loc.gov/catdir/toc/fy0804/2008297795.html", "https://catdir.loc.gov/catdir/toc/fy0804/2008297795.html"},
		{"Table of contents only", "http://catdir.loc.gov/catdir/toc/ecip0712/2007001234.html", "https://catdir.loc.gov/catdir/toc/ecip0712/2007001234.html"},
		{"Publisher description", "http://www.loc.gov/catdir/enhancements/fy0728/2006049224-d.html", ""},
		{"Table of contents", "http://evil.example/catdir/toc/x.html", ""},
		{"Table of contents", "http://www.loc.gov/catdir/toc/../../x", ""},
	} {
		if got := catdirTOCURL(marcLink{c.label, c.url}); got != c.want {
			t.Errorf("catdirTOCURL(%q, %q) = %q, want %q", c.label, c.url, got, c.want)
		}
	}
}

// docSearchText undoes each format's escaping, so a quote is the source's words.
func TestBookDocSearchText(t *testing.T) {
	if !ground.QuoteIn(`labeled "retarded" discovers`, docSearchText("application/json", []byte(`{"t":"a woman labeled \"retarded\" discovers"}`))) {
		t.Error("JSON escapes not undone")
	}
	if !ground.QuoteIn(`Games & Decisions`, docSearchText("application/xml", []byte(`<r><s>Games &amp; Decisions</s></r>`))) {
		t.Error("XML entities not undone")
	}
	if ground.QuoteIn(`subfield code`, docSearchText("application/xml", []byte(`<r><subfield code="a">x</subfield></r>`))) {
		t.Error("XML markup must not be quotable")
	}
	if ground.QuoteIn(`script`, docSearchText("text/html", []byte(`<pre>a</pre>`))) || !ground.QuoteIn(`Tom & Jerry`, docSearchText("text/html", []byte(`<pre>Tom &amp; Jerry</pre>`))) {
		t.Error("HTML text view wrong")
	}
}
