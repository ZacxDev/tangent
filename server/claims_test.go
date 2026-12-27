package main

import (
	"reflect"
	"strings"
	"testing"

	"github.com/ZacxDev/tangent/server/ground"
)

func TestNormQuoteAndQuoteIn(t *testing.T) {
	text := "The \u201Cintertidal zone\u201D has bands.\nThe higher\u00A0band dries out for LONGER at each low tide \u2014 it\u2019s harsh."
	for _, c := range []struct {
		quote string
		want  bool
	}{
		{`the "intertidal zone" has bands.`, true},                        // curly → straight double quotes, case
		{"THE HIGHER BAND DRIES OUT", true},                               // NBSP + case
		{"has bands. the higher band", true},                              // a line break is whitespace
		{"low   tide \u2014 it's harsh", true},                            // runs of spaces, curly apostrophe
		{"low tide - it's harsh", false},                                  // dashes are NOT folded
		{"the intertidal zone has bands", false},                          // dropping the quote marks is not verbatim
		{"The higher band dries out for longer at each high tide", false}, // one word changed
		{"", false},
		{"   ", false},
	} {
		if got := ground.QuoteIn(c.quote, text); got != c.want {
			t.Errorf("ground.QuoteIn(%q) = %v, want %v", c.quote, got, c.want)
		}
	}
	if got := ground.NormQuote("  A\u2018b\u2019  \u201CC\u201D\t\nD  "); got != `a'b' "c" d` {
		t.Errorf("ground.NormQuote = %q", got)
	}
}

func claimsLesson() map[string]any {
	src := func(u string) []any { return []any{map[string]any{"label": "L", "url": u}} }
	return map[string]any{
		"concepts": []any{
			map[string]any{"explain": []any{"Barnacles seal shut at low tide.", "They glue themselves to rock."},
				"sources": src("https://a.example/page#sec"),
				"trails":  []any{map[string]any{"q": "Q?", "a": "Anemones close up too.", "sources": src("https://b.example/x")}}},
		},
		"glossary": map[string]any{"barnacle": map[string]any{"term": "barnacle", "def": "A crustacean fixed to rock.", "source": map[string]any{"label": "L", "url": "https://c.example/g"}}},
	}
}

func TestRequiredClaimPathsAndURLs(t *testing.T) {
	l := claimsLesson()
	want := []string{"lesson.concepts[0].explain[0]", "lesson.concepts[0].explain[1]", "lesson.concepts[0].trails[0].a", "lesson.glossary.barnacle.def"}
	if got := requiredClaimPaths(l); !reflect.DeepEqual(got, want) {
		t.Errorf("required paths %v, want %v", got, want)
	}
	if got := lessonURLs(l); !reflect.DeepEqual(got, []string{"https://a.example/page", "https://b.example/x", "https://c.example/g"}) {
		t.Errorf("lesson urls %v", got)
	}
	if got := reportURLs("See [a](https://a.example/page#x) and <https://d.example/y> and [b](http://e.example/z \"t\"). Plain https://f.example/ ignored."); !reflect.DeepEqual(got, []string{"https://a.example/page", "https://d.example/y", "http://e.example/z"}) {
		t.Errorf("report urls %v", got)
	}
	for path, want := range map[string]string{
		"lesson.concepts[0].explain[1]":  "They glue themselves to rock.",
		"lesson.glossary.barnacle.def":   "A crustacean fixed to rock.",
		"lesson.concepts[0].trails[0].a": "Anemones close up too.",
	} {
		if got, ok := lessonText(map[string]any{"lesson": l}, path); !ok || got != want {
			t.Errorf("lessonText(%s) = %q %v", path, got, ok)
		}
	}
	for _, bad := range []string{"lesson.concepts[1].explain[0]", "lesson.concepts[0].explain", "lesson.glossary.nope.def", "lesson.concepts[0].explain[-1]", "concepts[0]", "lesson..x"} {
		if _, ok := lessonText(map[string]any{"lesson": l}, bad); ok {
			t.Errorf("lessonText(%s) resolved", bad)
		}
	}
}

func TestSourcesGate(t *testing.T) {
	page := &sourceRow{Status: 200, ContentType: "text/html", Text: "Barnacles seal shut at low tide to keep water in. They glue themselves to rock with cement. A crustacean fixed to rock for life."}
	trailPage := &sourceRow{Status: 200, ContentType: "text/plain", Text: "Anemones close up too, folding their tentacles in."}
	stored := func() map[string]*sourceRow {
		return map[string]*sourceRow{"https://a.example/page": page, "https://b.example/x": trailPage, "https://c.example/g": page}
	}
	good := []claim{
		{"lesson.concepts[0].explain[0]", "https://a.example/page", "Barnacles seal shut at low tide"},
		{"lesson.concepts[0].explain[1]", "https://a.example/page#other", "they glue themselves to rock with cement"},
		{"lesson.concepts[0].trails[0].a", "https://b.example/x", "Anemones close up too, folding"},
		{"lesson.glossary.barnacle.def", "https://c.example/g", "A crustacean fixed to rock for life"},
	}
	doc := func(cl []claim) *moduleDoc { return &moduleDoc{Lesson: claimsLesson(), Claims: cl} }

	if rep := sourcesGate(doc(good), stored()); !rep.OK {
		t.Fatalf("positive control failed: %+v", rep)
	}
	type tc struct {
		name    string
		claims  func([]claim) []claim
		stored  func(map[string]*sourceRow)
		report  string
		wantMsg string // in the failing claim / url message
		missing []string
	}
	cases := []tc{
		{name: "paraphrased quote", claims: func(c []claim) []claim { c[0].Quote = "Barnacles close up at low tide"; return c }, wantMsg: "does not appear verbatim", missing: []string{"lesson.concepts[0].explain[0]"}},
		{name: "short quote", claims: func(c []claim) []claim { c[0].Quote = "Barnacles seal"; return c }, wantMsg: "too short", missing: []string{"lesson.concepts[0].explain[0]"}},
		{name: "quote from a different source", claims: func(c []claim) []claim { c[2].Quote = "they glue themselves to rock with cement"; return c }, wantMsg: "does not appear verbatim", missing: []string{"lesson.concepts[0].trails[0].a"}},
		{name: "claim url not cited in the lesson", claims: func(c []claim) []claim { c[0].URL = "https://z.example/"; return c }, stored: func(s map[string]*sourceRow) { s["https://z.example/"] = page }, wantMsg: "not cited in the lesson", missing: []string{"lesson.concepts[0].explain[0]"}},
		{name: "claim path that does not exist", claims: func(c []claim) []claim { c[3].Path = "lesson.glossary.nope.def"; return c }, wantMsg: "not a text field", missing: []string{"lesson.glossary.barnacle.def"}},
		{name: "glossary def with no claim", claims: func(c []claim) []claim { return c[:3] }, missing: []string{"lesson.glossary.barnacle.def"}},
		{name: "source fetched with 404", stored: func(s map[string]*sourceRow) { s["https://b.example/x"] = &sourceRow{Status: 404} }, wantMsg: "HTTP 404", missing: []string{"lesson.concepts[0].trails[0].a"}},
		{name: "cited url never fetched", stored: func(s map[string]*sourceRow) { delete(s, "https://c.example/g") }, wantMsg: "not fetched", missing: []string{"lesson.glossary.barnacle.def"}},
		{name: "pdf source cannot back a quote", stored: func(s map[string]*sourceRow) {
			s["https://c.example/g"] = &sourceRow{Status: 200, ContentType: "application/pdf"}
		}, wantMsg: "no text is stored", missing: []string{"lesson.glossary.barnacle.def"}},
		{name: "report link not fetched", report: "See [x](https://r.example/report-src).", wantMsg: "not fetched"},
	}
	for _, c := range cases {
		cl := append([]claim(nil), good...)
		if c.claims != nil {
			cl = c.claims(cl)
		}
		st := stored()
		if c.stored != nil {
			c.stored(st)
		}
		d := doc(cl)
		d.ReportMD = c.report
		rep := sourcesGate(d, st)
		if rep.OK {
			t.Errorf("%s: gate passed", c.name)
			continue
		}
		var msgs []string
		for _, u := range rep.URLs {
			msgs = append(msgs, u.Message)
		}
		for _, x := range rep.Claims {
			msgs = append(msgs, x.Message)
		}
		if c.wantMsg != "" && !strings.Contains(strings.Join(msgs, "|"), c.wantMsg) {
			t.Errorf("%s: messages %q lack %q", c.name, msgs, c.wantMsg)
		}
		if c.missing != nil && !reflect.DeepEqual(rep.Missing, c.missing) {
			t.Errorf("%s: missing %v, want %v", c.name, rep.Missing, c.missing)
		}
	}
}
