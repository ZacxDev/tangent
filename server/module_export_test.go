package main

import (
	"archive/zip"
	"bytes"
	"encoding/json"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"reflect"
	"sort"
	"strings"
	"testing"
)

// The golden export of the fixture module: tests/import-module-unit.mjs imports exactly these bytes,
// so the Node importer is tested against what this server really produces.
//
//	RH_UPDATE_GOLDEN=1 go test -run TestModuleExportGolden ./...   rewrites it
const goldenExportPath = "tests/fixtures/module-export.zip"

const (
	exportFixtureSlug  = "tide-pools"
	exportFixtureTitle = "Tide pools, briefly"
	exportFixtureBuild = "99999999-9999-4999-8999-999999999999"
	exportFixtureCost  = 1.2345
)

// exportFixture is tests/fixtures/module-lesson.json as a published module with the evidence the
// register gate stores: a claim (quoting the lesson text itself) on every required path, a sources
// record per cited URL (one of them redirected), and a quality record.
func exportFixture(t *testing.T) Module {
	t.Helper()
	raw, err := os.ReadFile(filepath.Join(repoRoot(t), "tests", "fixtures", "module-lesson.json"))
	if err != nil {
		t.Fatal(err)
	}
	var lesson map[string]any
	if err := json.Unmarshal(raw, &lesson); err != nil {
		t.Fatal(err)
	}
	var claims []claim
	for _, p := range requiredClaimPaths(lesson) {
		text, _ := lessonText(map[string]any{"lesson": lesson}, p)
		claims = append(claims, claim{Path: p, URL: "https://example.org/tide-pools/1", Quote: text})
	}
	var sources []exportSource
	for i, u := range lessonURLs(lesson) {
		s := exportSource{URL: u, FinalURL: u, Status: 200, ContentType: "text/html; charset=utf-8",
			SHA256: strings.Repeat("ab", 32), FetchedAt: "2026-12-24T10:00:00Z"}
		if i == 0 {
			s.FinalURL = "https://www.example.org/guides/tide-pools/part-1"
		}
		sources = append(sources, s)
	}
	cj, _ := json.Marshal(claims)
	sj, _ := json.Marshal(sources)
	q := `{"content_sha256":"` + strings.Repeat("cd", 32) + `","gates":["slug","validator","sources","claims","review"],` +
		`"review":{"model":"test/reviewer","scores":{"accuracy":5,"socratic_order":4},"issues":[]}}`
	return Module{Slug: exportFixtureSlug, Title: exportFixtureTitle, Status: "published", Lesson: raw,
		ReportMD: "# Tide pools\n\nRock pools between the tides, from the [guide](https://example.org/tide-pools/2).\n",
		Sources:  sj, Claims: cj, Quality: json.RawMessage(q), BuildID: exportFixtureBuild, CostUSD: exportFixtureCost}
}

func exportDataOf(m Module) moduleExportData {
	return moduleExportData{Slug: m.Slug, Title: m.Title, Status: m.Status, Lesson: m.Lesson, ReportMD: m.ReportMD,
		Sources: m.Sources, Claims: m.Claims, Quality: m.Quality}
}

// unzipAll returns the entries in archive order and their contents.
func unzipAll(t *testing.T, b []byte) ([]string, map[string]string) {
	t.Helper()
	zr, err := zip.NewReader(bytes.NewReader(b), int64(len(b)))
	if err != nil {
		t.Fatalf("not a zip: %v", err)
	}
	var names []string
	files := map[string]string{}
	for _, f := range zr.File {
		rc, err := f.Open()
		if err != nil {
			t.Fatal(err)
		}
		c, _ := io.ReadAll(rc)
		rc.Close()
		names = append(names, f.Name)
		files[f.Name] = string(c)
	}
	return names, files
}

// lessonFromJS parses lessons/<slug>.js back to a value: the file must be exactly the two header
// comments, `window.lessonData['<slug>'] = `, JSON, `;\n`.
func lessonFromJS(t *testing.T, slug, js string) any {
	t.Helper()
	prefix := "window.lessonData['" + slug + "'] = "
	i := strings.Index(js, prefix)
	if i < 0 || !strings.HasSuffix(js, ";\n") {
		t.Fatalf("lesson file shape:\n%s", truncateUTF8(js, 400))
	}
	for _, line := range strings.Split(strings.TrimRight(js[:i], "\n"), "\n") {
		if !strings.HasPrefix(line, "// ") {
			t.Fatalf("non-comment line before the assignment: %q", line)
		}
	}
	return decodeJSON(t, js[i+len(prefix):len(js)-2])
}

func decodeJSON(t *testing.T, s string) any {
	t.Helper()
	v, err := decodeOrdered(json.RawMessage(s))
	if err != nil {
		t.Fatalf("not JSON: %v\n%s", err, truncateUTF8(s, 400))
	}
	return v
}

func TestModuleExportHTTP(t *testing.T) {
	s, srv, _ := moduleApp(t)
	m := exportFixture(t)
	mustPut(t, s, testUser, m)

	code, body, hdr := moduleReq(t, srv, http.MethodGet, testUser, "/api/modules/"+m.Slug+"/export")
	if code != 200 {
		t.Fatalf("export = %d %s", code, truncateUTF8(body, 300))
	}
	if ct := hdr.Get("Content-Type"); ct != "application/zip" {
		t.Errorf("Content-Type %q", ct)
	}
	if cd := hdr.Get("Content-Disposition"); cd != `attachment; filename="tangent-module-tide-pools.zip"` {
		t.Errorf("Content-Disposition %q", cd)
	}
	names, files := unzipAll(t, []byte(body))
	want := []string{"EXPORT.md", "lessons/tide-pools.js", "reports/tide-pools.md", "research_notes/modules/tide-pools.md",
		"snippets/app.js.txt", "snippets/index.html.txt", "snippets/infographic-data.js.txt"}
	if !reflect.DeepEqual(names, want) {
		t.Fatalf("entries %v\nwant    %v", names, want)
	}

	// Round trip: the lesson in the .js is the STORED lesson (as the read API returns it), value for value.
	v, err := s.Get(t.Context(), testUser, m.Slug)
	if err != nil {
		t.Fatal(err)
	}
	stored := decodeJSON(t, string(v.Lesson))
	if got := lessonFromJS(t, m.Slug, files["lessons/tide-pools.js"]); !reflect.DeepEqual(got, stored) {
		t.Errorf("lesson in the export differs from the stored lesson")
	}
	if files["reports/tide-pools.md"] != m.ReportMD {
		t.Errorf("report %q", files["reports/tide-pools.md"])
	}

	// The evidence log: the redirected final URL, and every claim with its quote.
	note := files["research_notes/modules/tide-pools.md"]
	if !strings.Contains(note, "final URL after redirects: <https://www.example.org/guides/tide-pools/part-1>") {
		t.Errorf("note lacks the final URL:\n%s", note)
	}
	var claims []claim
	_ = json.Unmarshal(m.Claims, &claims)
	if len(claims) < 5 {
		t.Fatalf("fixture has %d claims", len(claims))
	}
	for _, c := range claims {
		if !strings.Contains(note, "`"+c.Path+"`") || !strings.Contains(note, "> "+oneLine(c.Quote)+"\n") {
			t.Errorf("note lacks claim %s", c.Path)
		}
	}
	if !strings.Contains(files["snippets/app.js.txt"], "{ slug: 'tide-pools', title: 'Tide pools, briefly', category: 'TODO-category', collections: ['TODO-collection'], related: [] },") {
		t.Errorf("app.js snippet:\n%s", files["snippets/app.js.txt"])
	}
	if !strings.Contains(files["snippets/index.html.txt"], `<script src="lessons/tide-pools.js" defer></script>`) {
		t.Errorf("index.html snippet:\n%s", files["snippets/index.html.txt"])
	}

	// Never in an export: the owner, the build, the cost.
	for name, c := range files {
		for _, secret := range []string{testUser, exportFixtureBuild, "1.2345", "cost"} {
			if strings.Contains(strings.ToLower(c), secret) {
				t.Errorf("%s contains %q", name, secret)
			}
		}
	}
}

func TestModuleExportOwnerIsolation(t *testing.T) {
	s, srv, _ := moduleApp(t)
	mustPut(t, s, testUser, exportFixture(t))
	// Another owner: 404, exactly as for a slug nobody has, and nothing of A's module in the body.
	for _, slug := range []string{"tide-pools", "nobody-has-this"} {
		code, body, hdr := moduleReq(t, srv, http.MethodGet, testUserB, "/api/modules/"+slug+"/export")
		if code != 404 || hdr.Get("Content-Type") == "application/zip" || strings.Contains(body, "Tide") {
			t.Errorf("B export %s = %d %s %s, want a JSON 404", slug, code, hdr.Get("Content-Type"), truncateUTF8(body, 200))
		}
	}
	// A user the chat gate refuses: 503 even for its own published module.
	m := exportFixture(t)
	mustPut(t, s, testUserOutsider, m)
	if code, body, _ := moduleReq(t, srv, http.MethodGet, testUserOutsider, "/api/modules/tide-pools/export"); code != http.StatusServiceUnavailable {
		t.Errorf("outsider export = %d %s, want 503 (chat gate)", code, truncateUTF8(body, 200))
	}
	// Positive control: the owner gets it.
	if code, _, _ := moduleReq(t, srv, http.MethodGet, testUser, "/api/modules/tide-pools/export"); code != 200 {
		t.Errorf("owner export = %d", code)
	}
}

// Only a published module is exportable: a draft never passed the register gates (P4).
func TestModuleExportDraftRefused(t *testing.T) {
	s, srv, _ := moduleApp(t)
	m := exportFixture(t)
	m.Status = "draft"
	mustPut(t, s, testUser, m)
	code, body, hdr := moduleReq(t, srv, http.MethodGet, testUser, "/api/modules/tide-pools/export")
	if code != http.StatusConflict || hdr.Get("Content-Type") == "application/zip" || !strings.Contains(body, "only a published module") {
		t.Fatalf("draft export = %d %s, want 409", code, truncateUTF8(body, 200))
	}
	// Publishing it makes it exportable (the refusal is the status, not the content).
	m.Status = "published"
	mustPut(t, s, testUser, m)
	if code, body, _ := moduleReq(t, srv, http.MethodGet, testUser, "/api/modules/tide-pools/export"); code != 200 {
		t.Fatalf("published export = %d %s", code, truncateUTF8(body, 200))
	}
}

// Pure (no database): the lesson file's layout is deterministic, in the repo's key order, 2-space
// indented, and HTML characters are not escaped.
func TestModuleExportLessonFile(t *testing.T) {
	lesson := `{"recap":"a < b & c","concepts":[{"zeta":1,"id":"c1","title":"T"}],"title":"X","minutes":6.50,"glossary":{}}`
	v, err := decodeOrdered(json.RawMessage(lesson))
	if err != nil {
		t.Fatal(err)
	}
	got := exportLessonJS("x-y", v)
	want := "// Lesson: x-y. Schema: lesson-data.js. Registers into window.lessonData (initialised there).\n" +
		"// Exported from a Tangent user module (module builder P6); the evidence log is research_notes/modules/x-y.md.\n" +
		"window.lessonData['x-y'] = {\n" +
		"  \"title\": \"X\",\n" +
		"  \"minutes\": 6.50,\n" +
		"  \"concepts\": [\n" +
		"    {\n" +
		"      \"id\": \"c1\",\n" +
		"      \"title\": \"T\",\n" +
		"      \"zeta\": 1\n" +
		"    }\n" +
		"  ],\n" +
		"  \"recap\": \"a < b & c\",\n" +
		"  \"glossary\": {}\n" +
		"};\n"
	if got != want {
		t.Fatalf("lesson file:\n%s\nwant:\n%s", got, want)
	}
}

func TestModuleExportGolden(t *testing.T) {
	m := exportFixture(t)
	b, err := buildModuleExport(exportDataOf(m))
	if err != nil {
		t.Fatal(err)
	}
	again, _ := buildModuleExport(exportDataOf(m))
	if !bytes.Equal(b, again) {
		t.Fatal("two exports of the same module differ")
	}
	path := filepath.Join(repoRoot(t), goldenExportPath)
	if os.Getenv("RH_UPDATE_GOLDEN") == "1" {
		if err := os.WriteFile(path, b, 0o644); err != nil {
			t.Fatal(err)
		}
	}
	golden, err := os.ReadFile(path)
	if err != nil {
		t.Fatalf("%v (RH_UPDATE_GOLDEN=1 go test -run TestModuleExportGolden ./... writes it)", err)
	}
	if !bytes.Equal(b, golden) {
		gn, gf := unzipAll(t, golden)
		bn, bf := unzipAll(t, b)
		var diff []string
		for _, n := range bn {
			if gf[n] != bf[n] {
				diff = append(diff, n)
			}
		}
		sort.Strings(diff)
		t.Fatalf("%s is stale (entries %v vs %v; changed %v). Regenerate: RH_UPDATE_GOLDEN=1 go test -run TestModuleExportGolden ./...",
			goldenExportPath, gn, bn, diff)
	}
}
