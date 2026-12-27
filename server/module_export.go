package main

// Base export (claudedocs/module-builder-design.md, phase P6): a PUBLISHED user module as a kit of
// repo files, so it can become a base-installation topic through an ordinary PR.
//
//	GET /api/modules/{slug}/export -> application/zip   (owner only; behind requireUser + requireChatUser)
//
// Another owner's slug is a 404 (indistinguishable from a slug nobody has, as in modules.go); the
// owner's own DRAFT is a 409: only a module that passed every register gate is exportable.
//
// The zip holds exactly moduleExportEntries(slug):
//
//	EXPORT.md                              how to add it to the base repo (tools/import-module.mjs)
//	lessons/<slug>.js                      window.lessonData['<slug>'] = <the stored lesson, 2-space JSON>;
//	reports/<slug>.md                      the module's report, verbatim
//	research_notes/modules/<slug>.md       evidence log: every source (final URL, status, sha256) and
//	                                       every claim (lesson path, the lesson text, url, quote)
//	snippets/app.js.txt                    the topics-array line (category + collection are TODO markers)
//	snippets/index.html.txt                the <script> tag
//	snippets/infographic-data.js.txt       an infographic entry derived from the lesson (image: manual)
//
// What it never carries: the owner id, the build id, the cost, the fetched source text. The zip's
// bytes are a pure function of (slug, title, lesson, report, sources, claims, quality): every entry
// has a fixed timestamp, so the same module always exports byte-identically (the golden fixture
// tests/fixtures/module-export.zip, which tests/import-module-unit.mjs imports, relies on that).

import (
	"archive/zip"
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"net/http"
	"regexp"
	"sort"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
)

// Snippet markers the operator (or tools/import-module.mjs --category/--collection) replaces.
const (
	exportTodoCategory   = "TODO-category"
	exportTodoCollection = "TODO-collection"
)

// exportModTime is every zip entry's timestamp (deterministic output; the content is what matters).
var exportModTime = time.Date(2026, 1, 1, 0, 0, 0, 0, time.UTC)

var errModuleNotPublished = errors.New("module is not published")

// moduleExportData is everything an export is made from (and nothing more: no owner, build or cost).
type moduleExportData struct {
	Slug     string
	Title    string
	Status   string
	Lesson   json.RawMessage
	ReportMD string
	Sources  json.RawMessage // [{url, final_url, status, content_type, sha256, fetched_at}]
	Claims   json.RawMessage // [{path, url, quote}]
	Quality  json.RawMessage // {content_sha256, gates, review: {model, scores, ...}, ...}
}

func moduleExportEntries(slug string) []string {
	return []string{
		"EXPORT.md",
		"lessons/" + slug + ".js",
		"reports/" + slug + ".md",
		"research_notes/modules/" + slug + ".md",
		"snippets/app.js.txt",
		"snippets/index.html.txt",
		"snippets/infographic-data.js.txt",
	}
}

// ExportData reads the owner's module for export (any status; the handler decides).
func (s *moduleStore) ExportData(ctx context.Context, owner, slug string) (moduleExportData, error) {
	var d moduleExportData
	var lesson, sources, claims, quality []byte
	err := s.pool.QueryRow(ctx, `SELECT slug, title, status, lesson, report_md, sources, claims, quality
		FROM rh.modules WHERE owner_id = $1 AND slug = $2`, owner, slug).
		Scan(&d.Slug, &d.Title, &d.Status, &lesson, &d.ReportMD, &sources, &claims, &quality)
	if errors.Is(err, pgx.ErrNoRows) {
		return d, errModuleNotFound
	}
	d.Lesson, d.Sources, d.Claims, d.Quality = lesson, sources, claims, quality
	return d, err
}

// moduleExport serves GET /api/modules/{slug}/export.
func (a *app) moduleExport(w http.ResponseWriter, r *http.Request) {
	if a.moduleStore == nil {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "modules are not configured on this server"})
		return
	}
	u := userFrom(r)
	slug := r.PathValue("slug")
	if !slugRE.MatchString(slug) {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "no such module"})
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 10*time.Second)
	defer cancel()
	d, err := a.moduleStore.ExportData(ctx, u.ID, slug)
	if errors.Is(err, errModuleNotFound) {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "no such module"})
		return
	}
	if err != nil {
		log.Printf("modules export %s/%s: %v", u.ID, slug, err)
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "could not read the module"})
		return
	}
	zipBytes, err := buildModuleExport(d)
	if errors.Is(err, errModuleNotPublished) {
		writeJSON(w, http.StatusConflict, map[string]string{"error": "only a published module can be exported (this one is a draft)"})
		return
	}
	if err != nil {
		log.Printf("modules export %s/%s: build: %v", u.ID, slug, err)
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "could not build the export"})
		return
	}
	h := w.Header()
	h.Set("Content-Type", "application/zip")
	h.Set("Content-Disposition", `attachment; filename="tangent-module-`+slug+`.zip"`)
	h.Set("Cache-Control", "no-store")
	h.Set("X-Content-Type-Options", "nosniff")
	_, _ = w.Write(zipBytes)
}

// buildModuleExport renders d as the export zip. Pure.
func buildModuleExport(d moduleExportData) ([]byte, error) {
	if d.Status != "published" {
		return nil, errModuleNotPublished
	}
	if !slugRE.MatchString(d.Slug) {
		return nil, fmt.Errorf("slug %q is not a valid slug", d.Slug)
	}
	lesson, err := decodeOrdered(d.Lesson)
	if err != nil {
		return nil, fmt.Errorf("lesson: %w", err)
	}
	lm, ok := lesson.(map[string]any)
	if !ok {
		return nil, errors.New("lesson is not an object")
	}
	var sources []exportSource
	if len(d.Sources) > 0 {
		if err := json.Unmarshal(d.Sources, &sources); err != nil {
			return nil, fmt.Errorf("sources: %w", err)
		}
	}
	var claims []claim
	if len(d.Claims) > 0 {
		if err := json.Unmarshal(d.Claims, &claims); err != nil {
			return nil, fmt.Errorf("claims: %w", err)
		}
	}
	var quality exportQuality
	if len(d.Quality) > 0 {
		_ = json.Unmarshal(d.Quality, &quality) // informational only: an unreadable quality is omitted
	}

	files := map[string]string{
		"EXPORT.md":                                exportReadme(d.Slug, d.Title),
		"lessons/" + d.Slug + ".js":                exportLessonJS(d.Slug, lesson),
		"reports/" + d.Slug + ".md":                d.ReportMD,
		"research_notes/modules/" + d.Slug + ".md": exportResearchNote(d.Slug, d.Title, lm, sources, claims, quality),
		"snippets/app.js.txt":                      exportAppSnippet(d.Slug, d.Title),
		"snippets/index.html.txt":                  exportIndexSnippet(d.Slug),
		"snippets/infographic-data.js.txt":         exportInfographicSnippet(d.Slug, d.Title, lm),
	}
	var buf bytes.Buffer
	zw := zip.NewWriter(&buf)
	for _, name := range moduleExportEntries(d.Slug) {
		f, err := zw.CreateHeader(&zip.FileHeader{Name: name, Method: zip.Deflate, Modified: exportModTime})
		if err != nil {
			return nil, err
		}
		if _, err := f.Write([]byte(files[name])); err != nil {
			return nil, err
		}
	}
	if err := zw.Close(); err != nil {
		return nil, err
	}
	return buf.Bytes(), nil
}

type exportSource struct {
	URL         string `json:"url"`
	FinalURL    string `json:"final_url"`
	Status      int    `json:"status"`
	ContentType string `json:"content_type"`
	SHA256      string `json:"sha256"`
	FetchedAt   string `json:"fetched_at"`
}

type exportQuality struct {
	ContentSHA256 string   `json:"content_sha256"`
	Gates         []string `json:"gates"`
	Review        struct {
		Model  string         `json:"model"`
		Scores map[string]any `json:"scores"`
	} `json:"review"`
	// BookSeed: the PUBLIC part of the book seed the build started from (bookcandidates.go exportSeed).
	BookSeed *struct {
		Label string `json:"label"`
		Books []struct {
			Title    string   `json:"title"`
			Authors  []string `json:"authors"`
			Year     int      `json:"year"`
			Sections []struct {
				Title  string `json:"title"`
				Quote  string `json:"quote"`
				Source string `json:"source"`
				URL    string `json:"url"`
			} `json:"sections"`
			OperatorSectionsOmitted int `json:"operator_sections_omitted"`
		} `json:"books"`
	} `json:"book_seed"`
}

// ---------------------------------------------------------------- the lesson file

// decodeOrdered decodes JSON keeping numbers exact (json.Number); objects become map[string]any.
func decodeOrdered(raw json.RawMessage) (any, error) {
	dec := json.NewDecoder(bytes.NewReader(raw))
	dec.UseNumber()
	var v any
	if err := dec.Decode(&v); err != nil {
		return nil, err
	}
	return v, nil
}

// lessonKeyRank is the authoring order the repo's lessons use (lessons/*.js), so an exported file
// reads like a hand-written one. Keys not listed follow, alphabetically. Any order is stable.
var lessonKeyRank = func() map[string]int {
	order := []string{
		// identity first (concepts, interactives, items), then the lesson's own order
		"id", "type", "title", "minutes", "scenario", "interactives", "concepts", "transfer", "recap", "glossary",
		"name", "term", "label", "setup", "intro",
		// concept
		"takeaway", "hook", "predict", "activity", "explain", "analogy", "example", "check", "retry", "trails",
		// prompts, options, items
		"prompt", "q", "a", "text", "options", "correct", "misconception", "feedback", "reveal",
		"buckets", "items", "bucket", "why", "steps", "def", "source", "sources", "url",
		"observe", "note",
	}
	m := make(map[string]int, len(order))
	for i, k := range order {
		if _, dup := m[k]; !dup {
			m[k] = i
		}
	}
	return m
}()

func sortedLessonKeys(m map[string]any) []string {
	keys := make([]string, 0, len(m))
	for k := range m {
		keys = append(keys, k)
	}
	sort.Slice(keys, func(i, j int) bool {
		ri, iok := lessonKeyRank[keys[i]]
		rj, jok := lessonKeyRank[keys[j]]
		switch {
		case iok && jok && ri != rj:
			return ri < rj
		case iok != jok:
			return iok
		}
		return keys[i] < keys[j]
	})
	return keys
}

// jsonString is s as a JSON (and so JavaScript) string literal, without HTML escaping.
func jsonString(s string) string {
	var b bytes.Buffer
	enc := json.NewEncoder(&b)
	enc.SetEscapeHTML(false)
	_ = enc.Encode(s)
	out := strings.TrimSuffix(b.String(), "\n")
	// U+2028/2029 are legal in JSON strings and (since ES2019) in JS ones; escape them anyway so no
	// older tool reading the file as a script trips over a raw line separator.
	return strings.NewReplacer("\u2028", `\u2028`, "\u2029", `\u2029`).Replace(out)
}

// writeOrderedJSON writes v as 2-space-indented JSON with lessonKeyRank key order.
func writeOrderedJSON(b *strings.Builder, v any, indent string) {
	switch x := v.(type) {
	case map[string]any:
		if len(x) == 0 {
			b.WriteString("{}")
			return
		}
		b.WriteString("{\n")
		keys := sortedLessonKeys(x)
		for i, k := range keys {
			b.WriteString(indent + "  " + jsonString(k) + ": ")
			writeOrderedJSON(b, x[k], indent+"  ")
			if i < len(keys)-1 {
				b.WriteString(",")
			}
			b.WriteString("\n")
		}
		b.WriteString(indent + "}")
	case []any:
		if len(x) == 0 {
			b.WriteString("[]")
			return
		}
		b.WriteString("[\n")
		for i, e := range x {
			b.WriteString(indent + "  ")
			writeOrderedJSON(b, e, indent+"  ")
			if i < len(x)-1 {
				b.WriteString(",")
			}
			b.WriteString("\n")
		}
		b.WriteString(indent + "]")
	case string:
		b.WriteString(jsonString(x))
	case json.Number:
		b.WriteString(x.String())
	case bool:
		if x {
			b.WriteString("true")
		} else {
			b.WriteString("false")
		}
	case nil:
		b.WriteString("null")
	default: // not produced by decodeOrdered
		raw, _ := json.Marshal(x)
		b.Write(raw)
	}
}

func exportLessonJS(slug string, lesson any) string {
	var b strings.Builder
	b.WriteString("// Lesson: " + slug + ". Schema: lesson-data.js. Registers into window.lessonData (initialised there).\n")
	b.WriteString("// Exported from a Tangent user module (module builder P6); the evidence log is research_notes/modules/" + slug + ".md.\n")
	b.WriteString("window.lessonData['" + slug + "'] = ")
	writeOrderedJSON(&b, lesson, "")
	b.WriteString(";\n")
	return b.String()
}

// ---------------------------------------------------------------- the evidence log

// oneLine folds every whitespace run (line breaks included) to one space: a quote or field stays on
// its markdown line.
func oneLine(s string) string { return strings.Join(strings.Fields(s), " ") }

func exportResearchNote(slug, title string, lesson map[string]any, sources []exportSource, claims []claim, q exportQuality) string {
	var b strings.Builder
	fmt.Fprintf(&b, "# %s — evidence log\n\n", oneLine(title))
	fmt.Fprintf(&b, "Exported from a Tangent user module (`%s`). Every source below was fetched by the module's build with "+
		"an HTTP 2xx answer, and every claim's quote was found verbatim (ignoring case, whitespace and quote marks) "+
		"in that source's fetched text before the module was published.\n\n", slug)
	if q.ContentSHA256 != "" || len(q.Gates) > 0 {
		b.WriteString("## Quality gates\n\n")
		if len(q.Gates) > 0 {
			fmt.Fprintf(&b, "- Passed: %s\n", strings.Join(q.Gates, ", "))
		}
		if q.ContentSHA256 != "" {
			fmt.Fprintf(&b, "- Reviewed content sha256: `%s`\n", q.ContentSHA256)
		}
		if q.Review.Model != "" {
			fmt.Fprintf(&b, "- Reviewer model: %s\n", oneLine(q.Review.Model))
		}
		if len(q.Review.Scores) > 0 {
			keys := make([]string, 0, len(q.Review.Scores))
			for k := range q.Review.Scores {
				keys = append(keys, k)
			}
			sort.Strings(keys)
			parts := make([]string, 0, len(keys))
			for _, k := range keys {
				parts = append(parts, fmt.Sprintf("%s %v", k, q.Review.Scores[k]))
			}
			fmt.Fprintf(&b, "- Review scores: %s\n", strings.Join(parts, ", "))
		}
		b.WriteString("\n")
	}
	if bs := q.BookSeed; bs != nil && len(bs.Books) > 0 {
		b.WriteString("## Book seed (a syllabus, not a source)\n\n")
		b.WriteString("The build was started from a book on the learner's shelf: the chapters below said what to cover. " +
			"They are catalogue records, not evidence; every claim below is backed by a fetched source.\n\n")
		if bs.Label != "" {
			fmt.Fprintf(&b, "- Missing module: %s\n", oneLine(bs.Label))
		}
		for _, bk := range bs.Books {
			fmt.Fprintf(&b, "- *%s*", oneLine(bk.Title))
			if len(bk.Authors) > 0 {
				fmt.Fprintf(&b, " — %s", oneLine(strings.Join(bk.Authors, ", ")))
			}
			if bk.Year > 0 {
				fmt.Fprintf(&b, " (%d)", bk.Year)
			}
			b.WriteString("\n")
			for _, sec := range bk.Sections {
				fmt.Fprintf(&b, "  - %s — <%s>\n", oneLine(sec.Title), oneLine(sec.URL))
				if sec.Quote != "" {
					fmt.Fprintf(&b, "    > %s\n", oneLine(sec.Quote))
				}
			}
			if bk.OperatorSectionsOmitted > 0 {
				fmt.Fprintf(&b, "  - (%d chapter(s) from the learner's own pasted list are not exported)\n", bk.OperatorSectionsOmitted)
			}
		}
		b.WriteString("\n")
	}
	b.WriteString("## Sources\n\n")
	if len(sources) == 0 {
		b.WriteString("(none recorded)\n")
	}
	for i, s := range sources {
		final := s.FinalURL
		if final == "" {
			final = s.URL
		}
		fmt.Fprintf(&b, "%d. <%s>\n", i+1, s.URL)
		if final != s.URL {
			fmt.Fprintf(&b, "   - final URL after redirects: <%s>\n", final)
		}
		fmt.Fprintf(&b, "   - HTTP %d", s.Status)
		if s.ContentType != "" {
			fmt.Fprintf(&b, ", %s", oneLine(s.ContentType))
		}
		if s.FetchedAt != "" {
			fmt.Fprintf(&b, ", fetched %s", oneLine(s.FetchedAt))
		}
		b.WriteString("\n")
		if s.SHA256 != "" {
			fmt.Fprintf(&b, "   - sha256 of the fetched body: `%s`\n", s.SHA256)
		}
	}
	b.WriteString("\n## Claims\n\nEach lesson field below is backed by the quoted passage of the cited source.\n")
	doc := map[string]any{"lesson": lesson}
	for i, c := range claims {
		fmt.Fprintf(&b, "\n### %d. `%s`\n\n", i+1, c.Path)
		if text, ok := lessonText(doc, c.Path); ok {
			fmt.Fprintf(&b, "Lesson: %s\n\n", plainText(text))
		}
		fmt.Fprintf(&b, "Source: <%s>\n\n", c.URL)
		fmt.Fprintf(&b, "> %s\n", oneLine(c.Quote))
	}
	return b.String()
}

// ---------------------------------------------------------------- snippets + EXPORT.md

// jsSingle is s as a single-quoted JavaScript string literal (app.js style).
func jsSingle(s string) string {
	r := strings.NewReplacer(`\`, `\\`, `'`, `\'`, "\n", `\n`, "\r", `\r`, "\u2028", `\u2028`, "\u2029", `\u2029`)
	return "'" + r.Replace(s) + "'"
}

func exportAppSnippet(slug, title string) string {
	return "// Add this line inside `const topics = [ ... ];` in app.js (its position is the card order).\n" +
		"// TODO: replace " + exportTodoCategory + " (e.g. Systems, Mind, People, History, Health, Learning) and " +
		exportTodoCollection + " (an existing collection such as 'Origins' or 'Life Changing', or a new one),\n" +
		"// and fill related: [] with 2-4 existing topic slugs. tools/import-module.mjs --category/--collection does the first two.\n" +
		"  { slug: '" + slug + "', title: " + jsSingle(oneLine(title)) + ", category: '" + exportTodoCategory +
		"', collections: ['" + exportTodoCollection + "'], related: [] },\n"
}

func exportIndexSnippet(slug string) string {
	return "<!-- Add this line to index.html after the last lessons/*.js script tag (before lesson-kit.js). -->\n" +
		`    <script src="lessons/` + slug + `.js" defer></script>` + "\n"
}

var termMarkerRE = regexp.MustCompile(`\[\[([^\]|]+)(?:\|[^\]]*)?\]\]`)

// plainText strips the lesson's inline markup (glossary [[term]] markers, ** / * emphasis).
func plainText(s string) string {
	s = termMarkerRE.ReplaceAllString(s, "$1")
	s = strings.ReplaceAll(s, "**", "")
	s = strings.ReplaceAll(s, "*", "")
	return oneLine(s)
}

func str(m map[string]any, k string) string {
	s, _ := m[k].(string)
	return s
}

func exportInfographicSnippet(slug, title string, lesson map[string]any) string {
	type point struct{ title, text string }
	var points []point
	concepts, _ := lesson["concepts"].([]any)
	for _, c := range concepts {
		cm, _ := c.(map[string]any)
		if cm == nil || len(points) == 3 {
			continue
		}
		points = append(points, point{plainText(str(cm, "title")), plainText(str(cm, "takeaway"))})
	}
	for len(points) < 3 { // the validator caps concepts at 3-4, so this only pads a malformed lesson
		points = append(points, point{"TODO", "TODO"})
	}
	names := []string{points[0].title, points[1].title, points[2].title}
	t := plainText(title)
	prompt := fmt.Sprintf("A clean three-panel conceptual illustration about %s, one panel each for: %s. No text, labels or logos in the image.",
		t, strings.Join(names, "; "))
	alt := fmt.Sprintf("Three stacked conceptual panels about %s: %s.", t, strings.Join(names, ", "))
	lede := plainText(str(lesson, "recap"))
	if lede == "" {
		lede = t
	}
	var b strings.Builder
	b.WriteString("// Add this entry inside `window.infographicData = { ... };` in infographic-data.js.\n")
	b.WriteString("// TODO(infographic): derived from the lesson and NOT yet illustrated. Review prompt/alt/lede/points, then\n")
	b.WriteString("// generate assets/infographics/" + slug + "-1.jpg from the prompt (optional: a lesson without `visual` never shows it).\n")
	b.WriteString("  " + jsSingle(slug) + ": {\n")
	b.WriteString("    file: " + jsSingle(slug+"-1.jpg") + ",\n")
	b.WriteString("    prompt: " + jsSingle(prompt) + ",\n")
	b.WriteString("    alt: " + jsSingle(alt) + ",\n")
	b.WriteString("    lede: " + jsSingle(lede) + ",\n")
	b.WriteString("    points: [\n")
	for _, p := range points {
		b.WriteString("      { title: " + jsSingle(p.title) + ", text: " + jsSingle(p.text) + " },\n")
	}
	b.WriteString("    ],\n  },\n")
	return b.String()
}

func exportReadme(slug, title string) string {
	return "# Base-topic kit: " + oneLine(title) + " (`" + slug + "`)\n\n" +
		"This zip turns a published Tangent user module into a base-installation topic. Every file is at the\n" +
		"path it takes in the repo; `snippets/` holds the lines to paste into shared files.\n\n" +
		"## Fast path\n\n" +
		"```sh\n" +
		"node tools/import-module.mjs tangent-module-" + slug + ".zip --category <Category> --collection <Collection>\n" +
		"```\n\n" +
		"It refuses if `" + slug + "` already exists (a static topic or an earlier import), writes the files, inserts\n" +
		"the three snippets, then runs `node tests/validate-lessons.mjs` and prints the result and the TODOs below.\n\n" +
		"## By hand\n\n" +
		"1. Copy `lessons/" + slug + ".js`, `reports/" + slug + ".md` and `research_notes/modules/" + slug + ".md` into the repo.\n" +
		"2. `snippets/app.js.txt`: add the line to `const topics = [` in `app.js`; set the category and collection\n" +
		"   (replace `" + exportTodoCategory + "` / `" + exportTodoCollection + "`) and fill `related` with existing slugs.\n" +
		"3. `snippets/index.html.txt`: add the script tag after the last `lessons/*.js` tag in `index.html`.\n" +
		"4. `snippets/infographic-data.js.txt`: add the entry to `infographic-data.js` (every topic needs one).\n" +
		"5. Run `node tests/validate-lessons.mjs` — it must pass.\n\n" +
		"## Still manual (TODO)\n\n" +
		"- Infographic: the entry is derived from the lesson; review it and, optionally, generate\n" +
		"  `assets/infographics/" + slug + "-1.jpg` from its prompt. The lesson uses no `visual`, so nothing shows it yet.\n" +
		"- Narration: not baked. Add the topic to the narration bake when wanted (`tests/validate-narration.mjs`).\n" +
		"- Review the report and the evidence log (`research_notes/modules/" + slug + ".md`) as for any topic PR.\n"
}
