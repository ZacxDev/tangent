package main

// Book structure parsers (claudedocs/book-mapping-design.md §4 step 1). Each takes ONE stored source
// document and returns its sections; none of them invents text. Every section carries a `quote`
// copied from the document, and the store refuses a section whose quote is not in its document
// (books.go insertSections, the same ground.QuoteIn the claims gate uses). There is no LLM anywhere here.
//
// Sources, in order of precedence (the first that yields >= minBookChapters chapters wins):
//   Crossref book-chapter records -> MARC 505 contents note -> LoC catdir TOC page ->
//   Open Library edition table_of_contents -> operator paste.

import (
	"bytes"
	"encoding/json"
	"encoding/xml"
	"io"
	"regexp"
	"sort"
	"strconv"
	"strings"
	"unicode"

	"golang.org/x/net/html"
)

const minBookChapters = 3 // a source with fewer chapter rows is rejected (design §4 step 1)

type bookSection struct {
	Level int    `json:"level"`
	Label string `json:"label"`
	Title string `json:"title"`
	Pages string `json:"pages"`
	Kind  string `json:"kind"` // part | chapter | matter
	Quote string `json:"-"`    // verbatim from the source document
}

func countChapters(ss []bookSection) int {
	n := 0
	for _, s := range ss {
		if s.Kind == "chapter" {
			n++
		}
	}
	return n
}

// matterRE: front and back matter (design: "a fixed stoplist: Preface, Notes, Bibliography, Index,
// Appendix…"). Matched against the start of a normalised title.
var matterRE = regexp.MustCompile(`^(preface|foreword|prologue to the .* edition|acknowledg(e)?ments?|notes|endnotes|bibliography|references|works cited|sources|further reading|suggested reading|index|appendix|appendices|glossary|contents|table of contents|about the authors?|copyright|dedication|epigraph|front matter|back matter|list of (figures|tables|illustrations)|credits|permissions)\b`)

func isMatter(title string) bool {
	t := strings.ToLower(strings.TrimSpace(title))
	t = strings.TrimLeft(t, "0123456789.:- ")
	return matterRE.MatchString(t)
}

// ---------------------------------------------------------------- document text

// docSearchText is the text a section's quote is checked against: the document's own content with
// its format's escaping undone (JSON string values, XML character data, HTML text), so a quote is
// the words as the source wrote them. Deterministic, and the ONLY view of a document quotes use.
func docSearchText(contentType string, body []byte) string {
	switch {
	case strings.Contains(contentType, "json"):
		return jsonStrings(body)
	case strings.Contains(contentType, "xml"):
		return xmlCharData(body)
	case strings.Contains(contentType, "html"):
		return htmlTextTokens(body)
	default:
		return string(body)
	}
}

func jsonStrings(body []byte) string {
	dec := json.NewDecoder(bytes.NewReader(body))
	var b strings.Builder
	for {
		tok, err := dec.Token()
		if err != nil {
			break
		}
		if s, ok := tok.(string); ok {
			b.WriteString(s)
			b.WriteByte('\n')
		}
	}
	return b.String()
}

func xmlCharData(body []byte) string {
	dec := xml.NewDecoder(bytes.NewReader(body))
	dec.Strict = false
	var b strings.Builder
	for {
		tok, err := dec.Token()
		if err != nil {
			break
		}
		if cd, ok := tok.(xml.CharData); ok {
			b.Write(cd)
			b.WriteByte('\n')
		}
	}
	return b.String()
}

func htmlTextTokens(body []byte) string {
	z := html.NewTokenizer(bytes.NewReader(body))
	var b strings.Builder
	for {
		switch z.Next() {
		case html.ErrorToken:
			return b.String()
		case html.TextToken:
			b.Write(z.Text()) // Text() unescapes entities
			b.WriteByte('\n')
		}
	}
}

// ---------------------------------------------------------------- MARC (LoC MARCXML, bare or SRU-wrapped)

type marcLink struct{ Label, URL string }

type marcRecord struct {
	LCCN     string
	Title    string // 245 $a, trailing ISBD punctuation removed
	Author   string // 100 $a
	Subjects []string
	LCC      string // 050 $a $b
	DDC      string // 082 $a
	Contents []marcContents
	Links    []marcLink
}

// marcContents: one 505 field's subfields in order (code, value).
type marcContents [][2]string

type marcField struct {
	tag  string
	ind2 string
	subs [][2]string
}

// parseMARC reads the FIRST MARC record in body (namespace-agnostic: LoC serves it bare from
// lccn.loc.gov and wrapped in an SRU response from lx2.loc.gov). ok=false: no record.
func parseMARC(body []byte) (marcRecord, bool) {
	dec := xml.NewDecoder(bytes.NewReader(body))
	dec.Strict = false
	var rec marcRecord
	var fields []marcField
	var cur *marcField
	var subCode string
	var text strings.Builder
	inRecord, done, seen := false, false, false
	for !done {
		tok, err := dec.Token()
		if err == io.EOF || err != nil {
			break
		}
		switch t := tok.(type) {
		case xml.StartElement:
			switch t.Name.Local {
			case "record":
				// The SRU wrapper's <zs:record> is also "record": the MARC one has a <leader>/<datafield>
				// inside; tracking depth is unnecessary because fields are only collected under any record.
				inRecord = true
			case "datafield":
				if inRecord {
					f := marcField{}
					for _, a := range t.Attr {
						switch a.Name.Local {
						case "tag":
							f.tag = a.Value
						case "ind2":
							f.ind2 = a.Value
						}
					}
					cur = &f
				}
			case "controlfield":
				if inRecord {
					cur = &marcField{}
					for _, a := range t.Attr {
						if a.Name.Local == "tag" {
							cur.tag = a.Value
						}
					}
					subCode = "_"
					text.Reset()
				}
			case "subfield":
				for _, a := range t.Attr {
					if a.Name.Local == "code" {
						subCode = a.Value
					}
				}
				text.Reset()
			}
		case xml.CharData:
			text.Write(t)
		case xml.EndElement:
			switch t.Name.Local {
			case "subfield":
				if cur != nil {
					cur.subs = append(cur.subs, [2]string{subCode, text.String()})
				}
			case "controlfield":
				if cur != nil {
					cur.subs = append(cur.subs, [2]string{"_", text.String()})
					fields = append(fields, *cur)
					cur = nil
				}
			case "datafield":
				if cur != nil {
					fields = append(fields, *cur)
					cur = nil
					seen = true
				}
			case "record":
				if seen {
					done = true
				}
			}
		}
	}
	if !seen {
		return rec, false
	}
	first := func(f marcField, code string) string {
		for _, s := range f.subs {
			if s[0] == code {
				return strings.TrimSpace(s[1])
			}
		}
		return ""
	}
	for _, f := range fields {
		switch f.tag {
		case "010":
			if rec.LCCN == "" {
				rec.LCCN = strings.TrimSpace(first(f, "a"))
			}
		case "245":
			rec.Title = strings.TrimRight(strings.TrimSpace(first(f, "a")), " /:;,.=")
		case "100":
			rec.Author = strings.TrimRight(first(f, "a"), " ,.")
		case "050":
			if rec.LCC == "" {
				rec.LCC = strings.TrimSpace(first(f, "a") + " " + first(f, "b"))
			}
		case "082":
			if rec.DDC == "" {
				rec.DDC = first(f, "a")
			}
		case "650":
			// LCSH only: second indicator 0. Other thesauri share the tag (ind2 7 names its source
			// in $2; ind2 4 is unspecified — Axelrod's record carries Spanish headings that way).
			if f.ind2 != "0" {
				continue
			}
			var parts []string
			for _, s := range f.subs {
				if s[0] == "a" || s[0] == "x" || s[0] == "y" || s[0] == "z" || s[0] == "v" {
					parts = append(parts, strings.TrimRight(strings.TrimSpace(s[1]), "."))
				}
			}
			if len(parts) > 0 {
				rec.Subjects = append(rec.Subjects, strings.Join(parts, " -- "))
			}
		case "505":
			rec.Contents = append(rec.Contents, marcContents(f.subs))
		case "856":
			if u := first(f, "u"); u != "" {
				rec.Links = append(rec.Links, marcLink{Label: first(f, "3"), URL: u})
			}
		}
	}
	return rec, true
}

// parse505 turns the record's 505 contents notes into sections. A basic note ($a) lists entries
// separated by " -- "; an enhanced note has one $t per title (with $r/$g beside it). Title and
// subtitle stay together as one section ("Midnight resurrections : stroke victims learn to move and
// speak again"): the subtitle is where a metaphorical title's meaning is (design §9.3).
func parse505(rec marcRecord) []bookSection {
	var out []bookSection
	add := func(entry string) {
		entry = strings.TrimSpace(entry)
		entry = strings.TrimSpace(strings.TrimSuffix(entry, "--"))
		entry = strings.TrimRight(entry, " .")
		if entry == "" {
			return
		}
		kind := "chapter"
		if isMatter(entry) {
			kind = "matter"
		}
		out = append(out, bookSection{Level: 1, Title: entry, Kind: kind, Quote: entry})
	}
	for _, f := range rec.Contents {
		hasT := false
		for _, s := range f {
			if s[0] == "t" {
				hasT = true
			}
		}
		for _, s := range f {
			switch {
			case hasT && s[0] == "t":
				add(strings.TrimRight(strings.TrimSpace(s[1]), " /"))
			case !hasT && s[0] == "a":
				for _, e := range strings.Split(s[1], " -- ") {
					add(e)
				}
			}
		}
	}
	return out
}

// ---------------------------------------------------------------- LoC catdir TOC page

var (
	catdirPartRE    = regexp.MustCompile(`^(?i)(PART|BOOK|SECTION)\s+([IVXLC]+|\d+|ONE|TWO|THREE|FOUR|FIVE|SIX|SEVEN|EIGHT|NINE|TEN|[A-Z])\b[.:]?\s*(.*)$`)
	catdirChapterRE = regexp.MustCompile(`^(\d{1,3})\.?\s+(.*)$`)
	catdirAppendRE  = regexp.MustCompile(`^(?i)(APPENDIX)\s+([A-Z0-9]{1,3})\b\.?\s*(.*)$`)
	catdirPageRE    = regexp.MustCompile(`^(.*?)\s+([0-9]{1,4}|x{0,3}(?:ix|iv|v?i{1,3}|v)|x{1,3})$`)
)

// catdirLines is the text of the page's <pre> block(s), one line each, whitespace collapsed.
func catdirLines(body []byte) []string {
	z := html.NewTokenizer(bytes.NewReader(body))
	var b strings.Builder
	inPre := 0
	for {
		tt := z.Next()
		if tt == html.ErrorToken {
			break
		}
		name, _ := z.TagName()
		switch tt {
		case html.StartTagToken:
			if string(name) == "pre" {
				inPre++
			}
		case html.EndTagToken:
			if string(name) == "pre" && inPre > 0 {
				inPre--
				b.WriteByte('\n')
			}
		case html.TextToken:
			if inPre > 0 {
				b.Write(z.Text())
			}
		}
	}
	var out []string
	for _, l := range strings.Split(b.String(), "\n") {
		if l = collapseSpaces(l); l != "" {
			out = append(out, l)
		}
	}
	return out
}

// parseCatdirTOC parses a LoC "Table of contents" page (loc.gov/catdir/toc/…, machine generated):
// "PART I" + a title line, "N. Title … page" chapters that may wrap over several lines, "APPENDIX A"
// + a title line, and unnumbered "NOTES 216"-style matter. A section's quote is its lines joined by a
// space: verbatim once whitespace is normalised, which is how ground.QuoteIn compares.
func parseCatdirTOC(body []byte) []bookSection {
	lines := catdirLines(body)
	var out []bookSection
	// open: a section still collecting lines (a part waiting for its title, a chapter waiting for its
	// page number).
	var open *bookSection
	var openLines []string
	flush := func() {
		if open == nil {
			return
		}
		raw := strings.Join(openLines, " ")
		open.Quote = raw
		body := raw
		if open.Label != "" {
			body = strings.TrimSpace(strings.TrimPrefix(body, open.Label))
			body = strings.TrimLeft(body, ". ")
		}
		if m := catdirPageRE.FindStringSubmatch(body); m != nil && open.Kind != "part" {
			body, open.Pages = m[1], m[2]
		}
		open.Title = strings.TrimSpace(body)
		if open.Title == "" {
			open.Title = open.Label
		}
		if open.Kind == "chapter" && open.Label == "" && isMatter(open.Title) {
			open.Kind = "matter"
		}
		out = append(out, *open)
		open, openLines = nil, nil
	}
	hasPage := func(l string) bool { return catdirPageRE.MatchString(l) }
	for _, l := range lines {
		switch {
		case catdirPartRE.MatchString(l):
			flush()
			m := catdirPartRE.FindStringSubmatch(l)
			open = &bookSection{Level: 0, Kind: "part", Label: strings.TrimSpace(m[1] + " " + m[2])}
			openLines = []string{l}
			if strings.TrimSpace(m[3]) != "" {
				flush()
			}
		case catdirAppendRE.MatchString(l):
			flush()
			m := catdirAppendRE.FindStringSubmatch(l)
			open = &bookSection{Level: 1, Kind: "matter", Label: strings.TrimSpace(m[1] + " " + m[2])}
			openLines = []string{l}
			if hasPage(l) && strings.TrimSpace(m[3]) != "" {
				flush()
			}
		case catdirChapterRE.MatchString(l):
			flush()
			m := catdirChapterRE.FindStringSubmatch(l)
			open = &bookSection{Level: 1, Kind: "chapter", Label: m[1] + "."}
			openLines = []string{l}
			if hasPage(l) {
				flush()
			}
		case open != nil && open.Kind == "part" && len(openLines) == 1:
			openLines = append(openLines, l) // the part's title line
			flush()
		case open != nil && (open.Kind == "chapter" || open.Kind == "matter"):
			openLines = append(openLines, l) // a wrapped title
			if hasPage(l) {
				flush()
			}
		default:
			flush()
			open = &bookSection{Level: 1, Kind: "chapter"}
			openLines = []string{l}
			if hasPage(l) {
				flush()
			}
		}
	}
	flush()
	return out
}

// ---------------------------------------------------------------- Crossref book-chapter records

type crossrefItem struct {
	DOI            string   `json:"DOI"`
	Type           string   `json:"type"`
	Title          []string `json:"title"`
	Page           string   `json:"page"`
	ContainerTitle []string `json:"container-title"`
}

func crossrefItems(body []byte) ([]crossrefItem, bool) {
	var d struct {
		Status  string `json:"status"`
		Message struct {
			Items []crossrefItem `json:"items"`
		} `json:"message"`
	}
	if err := json.Unmarshal(body, &d); err != nil || d.Status != "ok" {
		return nil, false
	}
	return d.Message.Items, true
}

func firstPage(p string) (int, bool) {
	p = strings.TrimSpace(p)
	if i := strings.IndexAny(p, "-–"); i >= 0 {
		p = p[:i]
	}
	n, err := strconv.Atoi(strings.TrimSpace(p))
	return n, err == nil
}

// parseCrossrefChapters: the book's book-chapter records, ordered by first page (Crossref returns
// them unordered); records without a numeric page follow, by DOI.
func parseCrossrefChapters(body []byte) []bookSection {
	items, ok := crossrefItems(body)
	if !ok {
		return nil
	}
	var kept []crossrefItem
	for _, it := range items {
		if it.Type == "book-chapter" && len(it.Title) > 0 && strings.TrimSpace(it.Title[0]) != "" {
			kept = append(kept, it)
		}
	}
	sort.SliceStable(kept, func(i, j int) bool {
		pi, oki := firstPage(kept[i].Page)
		pj, okj := firstPage(kept[j].Page)
		if oki != okj {
			return oki
		}
		if oki && pi != pj {
			return pi < pj
		}
		return kept[i].DOI < kept[j].DOI
	})
	out := make([]bookSection, 0, len(kept))
	for _, it := range kept {
		t := strings.TrimSpace(it.Title[0])
		kind := "chapter"
		if isMatter(t) {
			kind = "matter"
		}
		out = append(out, bookSection{Level: 1, Title: t, Pages: strings.TrimSpace(it.Page), Kind: kind, Quote: t})
	}
	return out
}

// ---------------------------------------------------------------- Open Library table_of_contents

type olTOCEntry struct {
	Level   int    `json:"level"`
	Label   string `json:"label"`
	Title   string `json:"title"`
	Pagenum string `json:"pagenum"`
}

// parseOLTOC: an edition's table_of_contents. An entry followed by deeper entries is a part; matter
// is the stoplist, and everything under a matter part is matter too.
func parseOLTOC(body []byte) []bookSection {
	var ed struct {
		TOC []json.RawMessage `json:"table_of_contents"`
	}
	if err := json.Unmarshal(body, &ed); err != nil {
		return nil
	}
	var es []olTOCEntry
	for _, raw := range ed.TOC {
		var e olTOCEntry
		if json.Unmarshal(raw, &e) == nil && strings.TrimSpace(e.Title) != "" {
			es = append(es, e)
		}
	}
	out := make([]bookSection, 0, len(es))
	matterLevel := -1 // inside a matter part at this level
	for i, e := range es {
		if matterLevel >= 0 && e.Level <= matterLevel {
			matterLevel = -1
		}
		t := strings.TrimSpace(e.Title)
		kind := "chapter"
		switch {
		case matterLevel >= 0 || isMatter(t):
			kind = "matter"
			if i+1 < len(es) && es[i+1].Level > e.Level && matterLevel < 0 {
				matterLevel = e.Level
			}
		case i+1 < len(es) && es[i+1].Level > e.Level:
			kind = "part"
		}
		out = append(out, bookSection{Level: e.Level, Label: strings.TrimSpace(e.Label), Title: t, Pages: strings.TrimSpace(e.Pagenum), Kind: kind, Quote: t})
	}
	return out
}

// ---------------------------------------------------------------- operator paste

var (
	pastePartRE = regexp.MustCompile(`^(?i)(part|book)\s+([ivxlc]+|\d+|one|two|three|four|five|six|seven|eight|nine|ten|[a-z])\b[.:]?\s*(.*)$`)
	pasteNumRE  = regexp.MustCompile(`^(?i)(chapter\s+)?(\d{1,3})[.:)]?\s+(.*)$`)
	pastePageRE = regexp.MustCompile(`^(.*?)(?:\s*\.{2,}\s*|\s+)([0-9]{1,4})$`)
)

// parseOperatorTOC: one section per non-empty line of a pasted table of contents. Indentation (a tab
// or two spaces per level) sets the level; "Part …" lines are parts; a trailing page number is kept
// apart. These rows are labelled `operator` everywhere and are never shown as the book's own text.
func parseOperatorTOC(text string) []bookSection {
	var out []bookSection
	for _, raw := range strings.Split(strings.ReplaceAll(text, "\r\n", "\n"), "\n") {
		if strings.TrimSpace(raw) == "" {
			continue
		}
		indent := 0
		for _, r := range raw {
			if r == '\t' {
				indent += 2
			} else if r == ' ' {
				indent++
			} else {
				break
			}
		}
		line := collapseSpaces(raw)
		s := bookSection{Level: 1 + indent/2, Kind: "chapter", Quote: line}
		body := line
		if m := pastePartRE.FindStringSubmatch(line); m != nil {
			s.Kind, s.Level, s.Label = "part", 0, strings.TrimSpace(m[1]+" "+m[2])
			body = m[3]
		} else if m := pasteNumRE.FindStringSubmatch(line); m != nil {
			s.Label, body = m[2], m[3]
		}
		if m := pastePageRE.FindStringSubmatch(body); m != nil && s.Kind != "part" {
			body, s.Pages = m[1], m[2]
		}
		s.Title = strings.TrimSpace(body)
		if s.Title == "" {
			s.Title = line
		}
		if s.Kind == "chapter" && isMatter(s.Title) {
			s.Kind = "matter"
		}
		out = append(out, s)
	}
	return out
}

// ---------------------------------------------------------------- identity (design §4 step 0)

func titleTokens(s string) map[string]bool {
	out := map[string]bool{}
	for _, w := range strings.FieldsFunc(strings.ToLower(s), func(r rune) bool { return !unicode.IsLetter(r) && !unicode.IsDigit(r) }) {
		out[w] = true
	}
	return out
}

// titleJaccard: token Jaccard of two titles (lower-cased, letters and digits only).
func titleJaccard(a, b string) float64 {
	ta, tb := titleTokens(a), titleTokens(b)
	if len(ta) == 0 || len(tb) == 0 {
		return 0
	}
	inter := 0
	for w := range ta {
		if tb[w] {
			inter++
		}
	}
	return float64(inter) / float64(len(ta)+len(tb)-inter)
}

// surname: "Axelrod, Robert." -> "axelrod"; "Robert M. Axelrod" -> "axelrod".
func surname(name string) string {
	name = strings.TrimSpace(name)
	if i := strings.Index(name, ","); i > 0 {
		name = name[:i]
	} else if f := strings.Fields(name); len(f) > 0 {
		name = f[len(f)-1]
	}
	return strings.Map(func(r rune) rune {
		if unicode.IsLetter(r) {
			return unicode.ToLower(r)
		}
		return -1
	}, name)
}

const identityMinJaccard = 0.6

// sameBook: another source's title (and first author, when both have one) agrees with Open Library's.
func sameBook(olTitle, olAuthor, title, author string) bool {
	if titleJaccard(olTitle, title) < identityMinJaccard {
		return false
	}
	if olAuthor != "" && author != "" && surname(olAuthor) != surname(author) {
		return false
	}
	return true
}

// ---------------------------------------------------------------- identifiers

// normISBN returns the ISBN-13 for a valid ISBN-10 or ISBN-13 (hyphens and spaces allowed), or "".
func normISBN(s string) string {
	s = strings.Map(func(r rune) rune {
		if r == '-' || r == ' ' {
			return -1
		}
		return unicode.ToUpper(r)
	}, strings.TrimSpace(s))
	switch len(s) {
	case 13:
		sum := 0
		for i, r := range s {
			if r < '0' || r > '9' {
				return ""
			}
			d := int(r - '0')
			if i%2 == 1 {
				d *= 3
			}
			sum += d
		}
		if sum%10 != 0 {
			return ""
		}
		return s
	case 10:
		sum := 0
		for i, r := range s {
			var d int
			switch {
			case r >= '0' && r <= '9':
				d = int(r - '0')
			case r == 'X' && i == 9:
				d = 10
			default:
				return ""
			}
			sum += d * (10 - i)
		}
		if sum%11 != 0 {
			return ""
		}
		core := "978" + s[:9]
		t := 0
		for i, r := range core {
			d := int(r - '0')
			if i%2 == 1 {
				d *= 3
			}
			t += d
		}
		return core + strconv.Itoa((10-t%10)%10)
	}
	return ""
}

var (
	olEditionRE = regexp.MustCompile(`^OL[0-9]{1,12}M$`)
	olWorkRE    = regexp.MustCompile(`^OL[0-9]{1,12}W$`)
	olIDInURLRE = regexp.MustCompile(`/(?:books|works)/(OL[0-9]{1,12}[MW])\b`)
	lccnRE      = regexp.MustCompile(`^[a-z]{0,3}[0-9]{8,10}$`)
)

// olID accepts "OL123M", "OL123W" or an openlibrary.org URL naming one.
func olID(s string) string {
	s = strings.TrimSpace(s)
	if olEditionRE.MatchString(s) || olWorkRE.MatchString(s) {
		return s
	}
	if strings.Contains(s, "openlibrary.org/") {
		if m := olIDInURLRE.FindStringSubmatch(s); m != nil {
			return m[1]
		}
	}
	return ""
}

// normLCCN: "2008297795", " 2008297795 ", "83045255" -> digits (with any alpha prefix), or "".
func normLCCN(s string) string {
	s = strings.ToLower(strings.ReplaceAll(strings.TrimSpace(s), " ", ""))
	if i := strings.Index(s, "/"); i >= 0 {
		s = s[:i]
	}
	if lccnRE.MatchString(s) {
		return s
	}
	return ""
}

// catdirTOCURL maps a MARC 856 "Table of contents" link to the https catdir host (www.loc.gov/catdir/…
// 301s to plain-http catdir.loc.gov; https://catdir.loc.gov serves the same page). Only /catdir/toc/
// paths on a loc.gov host qualify.
func catdirTOCURL(link marcLink) string {
	if !strings.Contains(strings.ToLower(link.Label), "table of contents") {
		return ""
	}
	u := strings.TrimSpace(link.URL)
	for _, p := range []string{"http://www.loc.gov", "https://www.loc.gov", "http://catdir.loc.gov", "https://catdir.loc.gov"} {
		if strings.HasPrefix(u, p+"/catdir/toc/") {
			rest := strings.TrimPrefix(u, p)
			if strings.ContainsAny(rest, "?#@\\ ") || strings.Contains(rest, "..") {
				return ""
			}
			return "https://catdir.loc.gov" + rest
		}
	}
	return ""
}
