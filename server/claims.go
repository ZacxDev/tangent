package main

// The claims gate (claudedocs/module-builder-design.md): a module's evidence, checked against what
// the server itself fetched.
//
// Where claims live: the module document the agent sends is
//
//	{ "slug", "title", "lesson", "report_md", "claims": [ { "path", "url", "quote" } ] }
//
// (lib/validate-module.mjs checks the claims' SHAPE; this file checks their substance). The store
// keeps them in rh.modules.claims.
//
// The rules (sourcesGate):
//  1. Every https URL the module cites — every "url" value anywhere in the lesson (concept sources,
//     trail sources, glossary sources) and every markdown link in report_md — has been fetched by
//     THIS build with a 2xx answer (rh.module_sources).
//  2. Every explain paragraph (lesson.concepts[i].explain[j]), glossary definition
//     (lesson.glossary.<key>.def) and trail answer (lesson.concepts[i].trails[k].a) has at least
//     one claim, and every claim passes: its path names a text field of the lesson; its url is cited
//     by the lesson and was fetched with 2xx and has text; its quote is at least minQuoteChars long
//     and appears VERBATIM in that source's stored text after normalisation (ground.NormQuote: case,
//     whitespace and quote characters).
//
// The agent's own verdicts are never read: only the stored sources and the module itself.

import (
	"encoding/json"
	"fmt"
	"regexp"
	"sort"
	"strconv"
	"strings"

	"github.com/ZacxDev/tangent/server/ground"
)

const minQuoteChars = 20 // normalised characters: shorter quotes ("the") prove nothing

type claim struct {
	Path  string `json:"path"`
	URL   string `json:"url"`
	Quote string `json:"quote"`
}

// The verbatim check's normalisation (case, whitespace and quote characters) is ground.NormQuote /
// ground.QuoteIn: ONE rule shared with the grounding store and checker (server/ground/norm.go).

// requiredClaimPaths lists every lesson field that must carry a claim, in lesson order.
func requiredClaimPaths(lesson map[string]any) []string {
	var out []string
	concepts, _ := lesson["concepts"].([]any)
	for ci, c := range concepts {
		cm, _ := c.(map[string]any)
		if ex, ok := cm["explain"].([]any); ok {
			for j := range ex {
				out = append(out, fmt.Sprintf("lesson.concepts[%d].explain[%d]", ci, j))
			}
		}
		if trails, ok := cm["trails"].([]any); ok {
			for k := range trails {
				out = append(out, fmt.Sprintf("lesson.concepts[%d].trails[%d].a", ci, k))
			}
		}
	}
	if g, ok := lesson["glossary"].(map[string]any); ok {
		keys := make([]string, 0, len(g))
		for k := range g {
			keys = append(keys, k)
		}
		sort.Strings(keys)
		for _, k := range keys {
			out = append(out, "lesson.glossary."+k+".def")
		}
	}
	return out
}

var pathTokenRE = regexp.MustCompile(`^([A-Za-z0-9_-]+)((?:\[\d+\])*)$`)
var pathIndexRE = regexp.MustCompile(`\[(\d+)\]`)

// lessonText resolves a claim path ("lesson.concepts[0].explain[1]") to the string at it.
func lessonText(doc map[string]any, path string) (string, bool) {
	var cur any = doc
	for _, part := range strings.Split(path, ".") {
		m := pathTokenRE.FindStringSubmatch(part)
		if m == nil {
			return "", false
		}
		obj, ok := cur.(map[string]any)
		if !ok {
			return "", false
		}
		if cur, ok = obj[m[1]]; !ok {
			return "", false
		}
		for _, idx := range pathIndexRE.FindAllStringSubmatch(m[2], -1) {
			arr, ok := cur.([]any)
			n, err := strconv.Atoi(idx[1])
			if !ok || err != nil || n < 0 || n >= len(arr) {
				return "", false
			}
			cur = arr[n]
		}
	}
	s, ok := cur.(string)
	return s, ok
}

// lessonURLs is every "url" string anywhere in the lesson, fragment-stripped, deduplicated, in
// document order (sorted map keys).
func lessonURLs(v any) []string {
	seen := map[string]bool{}
	var out []string
	var walk func(any)
	walk = func(v any) {
		switch t := v.(type) {
		case map[string]any:
			keys := make([]string, 0, len(t))
			for k := range t {
				keys = append(keys, k)
			}
			sort.Strings(keys)
			for _, k := range keys {
				if s, ok := t[k].(string); ok && k == "url" {
					add(&out, seen, s)
					continue
				}
				walk(t[k])
			}
		case []any:
			for _, e := range t {
				walk(e)
			}
		}
	}
	walk(v)
	return out
}

func add(out *[]string, seen map[string]bool, raw string) {
	u := stripFragment(raw)
	if !seen[u] {
		seen[u] = true
		*out = append(*out, u)
	}
}

func stripFragment(raw string) string {
	raw = strings.TrimSpace(raw)
	if n, err := normalizeSourceURL(raw); err == nil {
		return n
	}
	if i := strings.IndexByte(raw, '#'); i >= 0 {
		return raw[:i]
	}
	return raw
}

// Markdown links and autolinks in the report: [text](https://…) and <https://…>.
var mdLinkRE = regexp.MustCompile(`\]\(\s*(https?://[^\s)]+)\s*(?:"[^"]*")?\)|<(https?://[^\s>]+)>`)

func reportURLs(md string) []string {
	seen := map[string]bool{}
	var out []string
	for _, m := range mdLinkRE.FindAllStringSubmatch(md, -1) {
		u := m[1]
		if u == "" {
			u = m[2]
		}
		add(&out, seen, u)
	}
	return out
}

// moduleDoc is a parsed module document. Canonical is the bytes every gate sees and Hash names
// them: a review is bound to exactly this content.
type moduleDoc struct {
	Canonical []byte
	Hash      string
	Tree      map[string]any // the whole document (numbers as json.Number)
	Slug      string
	Title     string
	Lesson    map[string]any
	ReportMD  string
	Claims    []claim
}

// sourceRow is one stored rh.module_sources row.
type sourceRow struct {
	URL, FinalURL, ContentType, SHA256, Text string
	Status                                   int
	FetchedAt                                string
}

func (s *sourceRow) ok() bool { return s != nil && s.Status >= 200 && s.Status < 300 }

type urlCheck struct {
	URL     string `json:"url"`
	OK      bool   `json:"ok"`
	Status  int    `json:"status,omitempty"`
	Message string `json:"message,omitempty"`
}

type claimCheck struct {
	Index   int    `json:"index"`
	Path    string `json:"path"`
	URL     string `json:"url"`
	OK      bool   `json:"ok"`
	Message string `json:"message,omitempty"`
}

type sourcesReport struct {
	OK      bool         `json:"ok"`
	URLs    []urlCheck   `json:"urls"`
	Claims  []claimCheck `json:"claims"`
	Missing []string     `json:"missing_claims"` // required paths with no passing claim
}

// moduleCitedURLs: every URL the module cites (lesson first, then the report), deduplicated.
func moduleCitedURLs(d *moduleDoc) []string {
	seen := map[string]bool{}
	var out []string
	for _, u := range append(lessonURLs(d.Lesson), reportURLs(d.ReportMD)...) {
		if !seen[u] {
			seen[u] = true
			out = append(out, u)
		}
	}
	return out
}

// sourcesGate applies the rules in the file comment to d, given this build's stored sources
// (keyed by fragment-stripped URL). Pure: fetching missing sources is the caller's job.
func sourcesGate(d *moduleDoc, stored map[string]*sourceRow) sourcesReport {
	rep := sourcesReport{URLs: []urlCheck{}, Claims: []claimCheck{}, Missing: []string{}}
	cited := map[string]bool{}
	for _, u := range lessonURLs(d.Lesson) {
		cited[u] = true
	}
	for _, u := range moduleCitedURLs(d) {
		c := urlCheck{URL: u}
		s := stored[u]
		switch {
		case !strings.HasPrefix(u, "https://"):
			c.Message = "only https:// sources are accepted; cite the https version of the page"
		case s == nil:
			c.Message = "not fetched by this build: call fetch_source with this exact URL (or module_check_sources fetches it)"
		case !s.ok():
			c.Status = s.Status
			c.Message = fmt.Sprintf("fetched with HTTP %d, not 2xx: fix the URL or replace the source with one that loads", s.Status)
		default:
			c.OK, c.Status = true, s.Status
		}
		rep.URLs = append(rep.URLs, c)
	}
	passed := map[string]bool{}
	for i, cl := range d.Claims {
		c := claimCheck{Index: i, Path: cl.Path, URL: cl.URL}
		u := stripFragment(cl.URL)
		target, ok := lessonText(map[string]any{"lesson": d.Lesson}, cl.Path)
		s := stored[u]
		switch {
		case !ok:
			c.Message = fmt.Sprintf("path %q is not a text field of the lesson (use e.g. lesson.concepts[0].explain[1], lesson.glossary.<key>.def, lesson.concepts[0].trails[1].a)", cl.Path)
		case strings.TrimSpace(target) == "":
			c.Message = "the field at this path is empty"
		case !cited[u]:
			c.Message = "url is not cited in the lesson: add it to the concept's sources, the trail's sources or the glossary entry's source so the learner can see it"
		case s == nil:
			c.Message = "url was not fetched by this build: fetch_source it first"
		case !s.ok():
			c.Message = fmt.Sprintf("url was fetched with HTTP %d, not 2xx", s.Status)
		case s.Text == "":
			c.Message = fmt.Sprintf("no text is stored for this url (%s): quote an HTML or plain-text source instead", firstNonEmpty(s.ContentType, "empty page"))
		case len([]rune(ground.NormQuote(cl.Quote))) < minQuoteChars:
			c.Message = fmt.Sprintf("quote is too short to identify the passage (at least %d characters, copied verbatim from the source)", minQuoteChars)
		case !ground.QuoteIn(cl.Quote, s.Text):
			c.Message = "quote does not appear verbatim in the fetched text of this url (compared ignoring case, whitespace and quote characters). Copy the exact sentence from fetch_source's text; do not paraphrase"
		default:
			c.OK = true
			passed[cl.Path] = true
		}
		rep.Claims = append(rep.Claims, c)
	}
	for _, p := range requiredClaimPaths(d.Lesson) {
		if !passed[p] {
			rep.Missing = append(rep.Missing, p)
		}
	}
	rep.OK = len(rep.Missing) == 0
	for _, c := range rep.URLs {
		rep.OK = rep.OK && c.OK
	}
	for _, c := range rep.Claims {
		rep.OK = rep.OK && c.OK
	}
	return rep
}

// claimsJSON is d's claims as stored (never null).
func (d *moduleDoc) claimsJSON() json.RawMessage {
	if len(d.Claims) == 0 {
		return json.RawMessage("[]")
	}
	b, _ := json.Marshal(d.Claims)
	return b
}
