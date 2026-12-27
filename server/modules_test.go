package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/jackc/pgx/v5"
)

// A user the chat gate does NOT allow (openTestGate allows testUser, testUserB, testUserC).
const testUserOutsider = "55555555-5555-4555-8555-555555555555"

func moduleApp(t *testing.T) (*moduleStore, *httptest.Server, string) {
	t.Helper()
	url := testDatabase(t)
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	ps, err := openProgressStore(ctx, url)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(ps.Close)
	ms := newModuleStore(ps.pool)
	a := &app{cfg: config{StaticDir: t.TempDir()}, stt: newSTTProxy("", ""), auth: testVerifier(), progressStore: ps, moduleStore: ms, gate: openTestGate(t)}
	srv := httptest.NewServer(a.routes())
	t.Cleanup(srv.Close)
	return ms, srv, url
}

func moduleReq(t *testing.T, srv *httptest.Server, method, user, path string) (int, string, http.Header) {
	t.Helper()
	req, _ := http.NewRequest(method, srv.URL+path, nil)
	req.Header.Set("Authorization", "Bearer "+tokenFor(t, user))
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	raw, _ := io.ReadAll(resp.Body)
	return resp.StatusCode, string(raw), resp.Header
}

func sampleModule(slug string) Module {
	return Module{
		Slug:     slug,
		Title:    "Module " + slug,
		Status:   "published",
		Lesson:   json.RawMessage(`{"title":"L ` + slug + `","concepts":[]}`),
		ReportMD: "# Report " + slug + "\n\nBody.",
		CostUSD:  1.2345,
	}
}

func mustPut(t *testing.T, s *moduleStore, owner string, m Module) {
	t.Helper()
	if err := s.Put(context.Background(), owner, m); err != nil {
		t.Fatalf("Put %s/%s: %v", owner, m.Slug, err)
	}
}

func TestModulesReadAPI(t *testing.T) {
	s, srv, _ := moduleApp(t)
	mustPut(t, s, testUser, sampleModule("alpha"))
	draft := sampleModule("beta-draft")
	draft.Status = "draft"
	mustPut(t, s, testUser, draft)

	code, body, _ := moduleReq(t, srv, http.MethodGet, testUser, "/api/modules")
	if code != 200 {
		t.Fatalf("list = %d %s", code, body)
	}
	var list struct {
		Modules []map[string]json.RawMessage `json:"modules"`
	}
	if err := json.Unmarshal([]byte(body), &list); err != nil {
		t.Fatal(err)
	}
	if len(list.Modules) != 1 {
		t.Fatalf("list has %d modules, want 1 (drafts are not listed): %s", len(list.Modules), body)
	}
	got := list.Modules[0]
	for _, k := range []string{"slug", "title", "status", "lesson", "cost_usd", "published_at"} {
		if _, ok := got[k]; !ok {
			t.Errorf("list entry has no %q: %s", k, body)
		}
	}
	if string(got["slug"]) != `"alpha"` || string(got["title"]) != `"Module alpha"` || string(got["status"]) != `"published"` || string(got["cost_usd"]) != `1.2345` {
		t.Errorf("list entry = %s", body)
	}
	var lesson map[string]any
	if json.Unmarshal(got["lesson"], &lesson) != nil || lesson["title"] != "L alpha" {
		t.Errorf("lesson not returned as JSON: %s", got["lesson"])
	}
	if string(got["published_at"]) == "null" {
		t.Errorf("published module has no published_at")
	}

	// One module, any status.
	code, body, _ = moduleReq(t, srv, http.MethodGet, testUser, "/api/modules/beta-draft")
	if code != 200 || !strings.Contains(body, `"status":"draft"`) || !strings.Contains(body, `"published_at":null`) {
		t.Fatalf("get draft = %d %s", code, body)
	}

	// The report, as markdown.
	code, body, hdr := moduleReq(t, srv, http.MethodGet, testUser, "/api/modules/alpha/report")
	if code != 200 || body != "# Report alpha\n\nBody." || !strings.HasPrefix(hdr.Get("Content-Type"), "text/markdown") {
		t.Fatalf("report = %d %q (%s)", code, body, hdr.Get("Content-Type"))
	}

	// Unknown slug, bad slug, unknown sub-path: 404.
	for _, p := range []string{"/api/modules/nope", "/api/modules/nope/report", "/api/modules/Bad_Slug", "/api/modules/alpha/other", "/api/modules/alpha/report/x"} {
		if code, body, _ := moduleReq(t, srv, http.MethodGet, testUser, p); code != 404 {
			t.Errorf("GET %s = %d %s, want 404", p, code, body)
		}
	}
	// No write route over HTTP.
	for _, c := range []struct{ m, p string }{{http.MethodPost, "/api/modules"}, {http.MethodPut, "/api/modules/alpha"}, {http.MethodPost, "/api/modules/alpha"}, {http.MethodDelete, "/api/modules/alpha/report"}} {
		if code, body, _ := moduleReq(t, srv, c.m, testUser, c.p); code != http.StatusMethodNotAllowed {
			t.Errorf("%s %s = %d %s, want 405", c.m, c.p, code, body)
		}
	}

	// Delete: 204, then gone everywhere.
	if code, body, _ := moduleReq(t, srv, http.MethodDelete, testUser, "/api/modules/alpha"); code != http.StatusNoContent {
		t.Fatalf("delete = %d %s", code, body)
	}
	if code, _, _ := moduleReq(t, srv, http.MethodGet, testUser, "/api/modules/alpha"); code != 404 {
		t.Errorf("deleted module still served: %d", code)
	}
	if code, _, _ := moduleReq(t, srv, http.MethodDelete, testUser, "/api/modules/alpha"); code != 404 {
		t.Errorf("second delete = %d, want 404", code)
	}
	if _, body, _ := moduleReq(t, srv, http.MethodGet, testUser, "/api/modules"); body != "{\"modules\":[]}\n" {
		t.Errorf("list after delete = %q", body)
	}
}

func TestModulesOwnerIsolation(t *testing.T) {
	s, srv, _ := moduleApp(t)
	mustPut(t, s, testUser, sampleModule("shared-name"))
	mustPut(t, s, testUser, sampleModule("only-a"))
	b := sampleModule("shared-name")
	b.Title = "B's own"
	mustPut(t, s, testUserB, b)

	// B sees its own module under the shared slug, never A's.
	code, body, _ := moduleReq(t, srv, http.MethodGet, testUserB, "/api/modules/shared-name")
	if code != 200 || !strings.Contains(body, `"title":"B's own"`) {
		t.Fatalf("B get shared-name = %d %s", code, body)
	}
	// A's other slug: 404 for B on every route, and B's DELETE does not touch it.
	for _, c := range []struct{ m, p string }{{http.MethodGet, "/api/modules/only-a"}, {http.MethodGet, "/api/modules/only-a/report"}, {http.MethodDelete, "/api/modules/only-a"}} {
		if code, body, _ := moduleReq(t, srv, c.m, testUserB, c.p); code != 404 || strings.Contains(body, "Module only-a") {
			t.Errorf("B %s %s = %d %s, want 404", c.m, c.p, code, body)
		}
	}
	if code, _, _ := moduleReq(t, srv, http.MethodGet, testUser, "/api/modules/only-a"); code != 200 {
		t.Errorf("A's module gone after B's DELETE: %d", code)
	}
	_, body, _ = moduleReq(t, srv, http.MethodGet, testUserB, "/api/modules")
	if strings.Contains(body, "only-a") || !strings.Contains(body, "B's own") {
		t.Errorf("B's list = %s", body)
	}
	// B deleting the shared slug deletes B's row only.
	if code, _, _ := moduleReq(t, srv, http.MethodDelete, testUserB, "/api/modules/shared-name"); code != 204 {
		t.Fatalf("B delete own = %d", code)
	}
	if code, body, _ := moduleReq(t, srv, http.MethodGet, testUser, "/api/modules/shared-name"); code != 200 || !strings.Contains(body, "Module shared-name") {
		t.Errorf("A's shared-name after B's delete = %d %s", code, body)
	}

	// A user the chat gate refuses gets no modules at all (503), even its own.
	mustPut(t, s, testUserOutsider, sampleModule("outsider"))
	for _, p := range []string{"/api/modules", "/api/modules/outsider", "/api/modules/outsider/report"} {
		if code, body, _ := moduleReq(t, srv, http.MethodGet, testUserOutsider, p); code != http.StatusServiceUnavailable {
			t.Errorf("outsider GET %s = %d %s, want 503 (chat gate)", p, code, body)
		}
	}
}

func TestModulesPutRefusals(t *testing.T) {
	s, _, _ := moduleApp(t)
	ctx := context.Background()
	big := func(n int) string { return strings.Repeat("a", n) }
	lessonOf := func(n int) json.RawMessage { // compact JSON of exactly n bytes: {"x":"aaa..."}
		return json.RawMessage(`{"x":"` + big(n-8) + `"}`)
	}
	if got := len(lessonOf(maxModuleLesson - 1)); got != maxModuleLesson-1 {
		t.Fatalf("fixture lesson is %d bytes", got)
	}
	cases := []struct {
		name string
		mod  func(*Module)
		want string // substring of the refusal; "" = accepted
	}{
		{"ok", func(m *Module) {}, ""},
		{"slug uppercase", func(m *Module) { m.Slug = "Bad" }, "slug must match"},
		{"slug leading dash", func(m *Module) { m.Slug = "-x" }, "slug must match"},
		{"slug 65 chars", func(m *Module) { m.Slug = big(65) }, "slug must match"},
		{"slug 64 chars", func(m *Module) { m.Slug = big(64) }, ""},
		{"slug path", func(m *Module) { m.Slug = "a/b" }, "slug must match"},
		{"slug reserved", func(m *Module) { m.Slug = "home" }, "slug is reserved"},
		{"title empty", func(m *Module) { m.Title = "  " }, "title must be"},
		{"title 201", func(m *Module) { m.Title = big(201) }, "title must be"},
		{"title control", func(m *Module) { m.Title = "a\nb" }, "control character"},
		{"status", func(m *Module) { m.Status = "live" }, "status must be"},
		{"lesson missing", func(m *Module) { m.Lesson = nil }, "lesson is missing"},
		{"lesson array", func(m *Module) { m.Lesson = json.RawMessage(`[1]`) }, "lesson is not an object"},
		{"lesson not json", func(m *Module) { m.Lesson = json.RawMessage(`{`) }, "lesson is not an object"},
		{"lesson at limit", func(m *Module) { m.Lesson = lessonOf(maxModuleLesson) }, "lesson is 262144 bytes"},
		// jsonb's text form of {"x":"…"} is ONE byte longer ({"x": "…"}): 262142 compact = 262143 stored, the largest the CHECK allows.
		{"lesson under limit", func(m *Module) { m.Lesson = lessonOf(maxModuleLesson - 2) }, ""},
		{"lesson under Go limit, at CHECK", func(m *Module) { m.Lesson = lessonOf(maxModuleLesson - 1) }, "modules_lesson_check"},
		{"report over", func(m *Module) { m.ReportMD = big(maxModuleReport + 1) }, "report is 204801 bytes"},
		{"report at limit", func(m *Module) { m.ReportMD = big(maxModuleReport) }, ""},
		{"report NUL", func(m *Module) { m.ReportMD = "a\x00b" }, "not valid UTF-8 text"},
		{"sources object", func(m *Module) { m.Sources = json.RawMessage(`{}`) }, "sources is not an array"},
		{"claims object", func(m *Module) { m.Claims = json.RawMessage(`{}`) }, "claims is not an array"},
		{"quality array", func(m *Module) { m.Quality = json.RawMessage(`[]`) }, "quality is not an object"},
		{"build id", func(m *Module) { m.BuildID = "nope" }, "build_id is not a UUID"},
		{"build id ok", func(m *Module) { m.BuildID = testUserC }, ""},
		{"cost negative", func(m *Module) { m.CostUSD = -0.01 }, "cost_usd is out of range"},
	}
	for i, c := range cases {
		m := sampleModule(fmt.Sprintf("case-%d", i))
		c.mod(&m)
		err := s.Put(ctx, testUser, m)
		switch {
		case c.want == "" && err != nil:
			t.Errorf("%s: refused: %v", c.name, err)
		case c.want != "" && err == nil:
			t.Errorf("%s: accepted, want refusal %q", c.name, c.want)
		case c.want != "" && !strings.Contains(err.Error(), c.want):
			t.Errorf("%s: refused for %q, want %q", c.name, err, c.want)
		case c.want != "" && !errors.As(err, new(errModuleInvalid)):
			t.Errorf("%s: %T is not errModuleInvalid", c.name, err)
		}
	}
	if err := s.Put(ctx, "not-a-uuid", sampleModule("x")); err == nil {
		t.Error("Put with a non-UUID owner accepted")
	}

	// jsonb's text form is LONGER than compact JSON (", " and ": "): a lesson under the Go limit can
	// be over the column CHECK. The store maps that check_violation to errModuleInvalid, not a 500.
	var sb strings.Builder
	sb.WriteString("{")
	for i := 0; sb.Len() < maxModuleLesson-40; i++ {
		if i > 0 {
			sb.WriteString(",")
		}
		fmt.Fprintf(&sb, `"k%06d":1`, i)
	}
	sb.WriteString("}")
	m := sampleModule("jsonb-text-form")
	m.Lesson = json.RawMessage(sb.String())
	err := s.Put(ctx, testUser, m)
	if !errors.As(err, new(errModuleInvalid)) || !strings.Contains(err.Error(), "modules_lesson_check") {
		t.Errorf("jsonb text over the CHECK: err=%v, want errModuleInvalid naming modules_lesson_check", err)
	}
}

func TestModulesPerOwnerCap(t *testing.T) {
	s, _, _ := moduleApp(t)
	ctx := context.Background()
	for i := 0; i < maxModulesPerOwner; i++ {
		m := sampleModule(fmt.Sprintf("m-%02d", i))
		if i%2 == 1 {
			m.Status = "draft" // drafts count toward the cap too
		}
		mustPut(t, s, testUser, m)
	}
	if err := s.Put(ctx, testUser, sampleModule("one-too-many")); !errors.Is(err, errModuleCap) {
		t.Fatalf("51st module: err=%v, want errModuleCap", err)
	}
	// Replacing an existing slug at the cap is fine.
	re := sampleModule("m-07")
	re.Title = "Replaced"
	mustPut(t, s, testUser, re)
	// The cap is per owner.
	mustPut(t, s, testUserB, sampleModule("one-too-many"))
	// Deleting one frees a place.
	if err := s.Delete(ctx, testUser, "m-00"); err != nil {
		t.Fatal(err)
	}
	mustPut(t, s, testUser, sampleModule("one-too-many"))
	var n int
	if err := s.pool.QueryRow(ctx, `SELECT count(*) FROM rh.modules WHERE owner_id = $1`, testUser).Scan(&n); err != nil || n != maxModulesPerOwner {
		t.Fatalf("A has %d modules (%v), want %d", n, err, maxModulesPerOwner)
	}

	// Racing new slugs at cap-1: exactly one wins.
	if err := s.Delete(ctx, testUser, "m-01"); err != nil {
		t.Fatal(err)
	}
	s.afterCount = func() { time.Sleep(100 * time.Millisecond) } // every racer has counted before any writes, unless the lock serialises them
	defer func() { s.afterCount = nil }()
	errs := make(chan error, 8)
	for i := 0; i < 8; i++ {
		go func(i int) { errs <- s.Put(ctx, testUser, sampleModule(fmt.Sprintf("race-%d", i))) }(i)
	}
	ok := 0
	for i := 0; i < 8; i++ {
		err := <-errs
		switch {
		case err == nil:
			ok++
		case !errors.Is(err, errModuleCap):
			t.Errorf("racing Put: %v", err)
		}
	}
	if ok != 1 {
		t.Errorf("%d racing new slugs accepted at cap-1, want exactly 1", ok)
	}
}

func TestModulesPublishedAt(t *testing.T) {
	s, _, _ := moduleApp(t)
	ctx := context.Background()
	at := func() *time.Time {
		var p *time.Time
		if err := s.pool.QueryRow(ctx, `SELECT published_at FROM rh.modules WHERE owner_id = $1 AND slug = 'p'`, testUser).Scan(&p); err != nil {
			t.Fatal(err)
		}
		return p
	}
	m := sampleModule("p")
	m.Status = "draft"
	mustPut(t, s, testUser, m)
	if at() != nil {
		t.Fatal("draft has a published_at")
	}
	m.Status = "published"
	mustPut(t, s, testUser, m)
	first := at()
	if first == nil {
		t.Fatal("published module has no published_at")
	}
	time.Sleep(20 * time.Millisecond)
	m.Title = "Re-published"
	mustPut(t, s, testUser, m)
	if again := at(); again == nil || !again.Equal(*first) {
		t.Errorf("re-publish moved published_at: %v -> %v", first, again)
	}
	m.Status = "draft"
	mustPut(t, s, testUser, m)
	if at() != nil {
		t.Error("back to draft kept published_at")
	}
}

// The migration's own CHECKs, hit with SQL that bypasses the store (as rh_app, the backend's role).
func TestModulesMigrationChecks(t *testing.T) {
	_, _, url := moduleApp(t)
	ctx := context.Background()
	conn, err := pgx.Connect(ctx, url)
	if err != nil {
		t.Fatal(err)
	}
	defer conn.Close(ctx)
	insert := `INSERT INTO rh.modules (owner_id, slug, title, status, lesson, report_md, published_at) VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7)`
	now := time.Now()
	cases := []struct {
		name string
		args []any
		ok   bool
	}{
		{"valid", []any{testUser, "ok", "T", "published", `{}`, "", now}, true},
		{"bad slug", []any{testUser, "Bad", "T", "draft", `{}`, "", nil}, false},
		{"bad status", []any{testUser, "s1", "T", "live", `{}`, "", nil}, false},
		{"published without published_at", []any{testUser, "s2", "T", "published", `{}`, "", nil}, false},
		{"draft with published_at", []any{testUser, "s3", "T", "draft", `{}`, "", now}, false},
		{"lesson array", []any{testUser, "s4", "T", "draft", `[]`, "", nil}, false},
		{"report over 200 KB", []any{testUser, "s5", "T", "draft", `{}`, strings.Repeat("a", maxModuleReport+1), nil}, false},
		{"empty title", []any{testUser, "s6", "", "draft", `{}`, "", nil}, false},
		{"duplicate PK", []any{testUser, "ok", "T", "draft", `{}`, "", nil}, false},
	}
	for _, c := range cases {
		_, err := conn.Exec(ctx, insert, c.args...)
		if (err == nil) != c.ok {
			t.Errorf("%s: err=%v, want ok=%v", c.name, err, c.ok)
		}
	}
	src := `INSERT INTO rh.module_sources (build_id, url, text, sha256, http_status) VALUES ($1, $2, $3, $4, $5)`
	sha := strings.Repeat("ab", 32)
	for _, c := range []struct {
		name string
		args []any
		ok   bool
	}{
		{"300 KB text", []any{testUserC, "https://a.example/1", strings.Repeat("a", 307200), sha, 200}, true},
		{"text over 300 KB", []any{testUserC, "https://a.example/2", strings.Repeat("a", 307201), sha, 200}, false},
		{"bad sha", []any{testUserC, "https://a.example/3", "x", "XYZ", 200}, false},
		{"bad status", []any{testUserC, "https://a.example/4", "x", sha, 42}, false},
		{"empty url", []any{testUserC, "", "x", sha, 200}, false},
		{"duplicate (build, url)", []any{testUserC, "https://a.example/1", "x", sha, 200}, false},
	} {
		_, err := conn.Exec(ctx, src, c.args...)
		if (err == nil) != c.ok {
			t.Errorf("module_sources %s: err=%v, want ok=%v", c.name, err, c.ok)
		}
	}
}
