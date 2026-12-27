package main

// The operator's published modules in the MCP server (mcp_modules.go), against a REAL Postgres
// (pgtest_test.go) and the real module fixture (tests/fixtures/module-lesson.json).

import (
	"context"
	"encoding/json"
	"net/http/httptest"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

// moduleFixtureLesson is tests/fixtures/module-lesson.json (a lesson that passes the validator).
func moduleFixtureLesson(t *testing.T) json.RawMessage {
	t.Helper()
	raw, err := os.ReadFile(filepath.Join(repoRoot(t), "tests", "fixtures", "module-lesson.json"))
	if err != nil {
		t.Fatal(err)
	}
	return raw
}

func mcpModuleStore(t *testing.T) *moduleStore {
	t.Helper()
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	ps, err := openProgressStore(ctx, testDatabase(t))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(ps.Close)
	return newModuleStore(ps.pool)
}

func tideModule(t *testing.T, slug, title, status, report string) Module {
	return Module{Slug: slug, Title: title, Status: status, Lesson: moduleFixtureLesson(t), ReportMD: report}
}

type topicsOut []topicSummary

func (ts topicsOut) find(slug string) []topicSummary {
	var out []topicSummary
	for _, t := range ts {
		if t.Slug == slug {
			out = append(out, t)
		}
	}
	return out
}

type hitsOut struct {
	Hits []searchHit `json:"hits"`
}

// A published module is listed (kind:"module"), searched (lesson AND report text) and read with
// the same shapes as a topic; a draft and another owner's module are invisible to every tool.
func TestMCPModulesPublishedOnlyAndOwnersOnly(t *testing.T) {
	ms := mcpModuleStore(t)
	mustPut(t, ms, testUser, tideModule(t, "tide-pools", "Tide pools MODTITLE", "published", "# Tide report\n\nThe ZQXREPORTWORD finding is cited [here](https://example.org/r)."))
	mustPut(t, ms, testUser, tideModule(t, "draft-pools", "Draft pools DRAFTTITLE", "draft", "# Draft\n\nZQXDRAFTWORD."))
	mustPut(t, ms, testUserB, tideModule(t, "other-pools", "Other pools OTHERTITLE", "published", "# Other\n\nZQXOTHERWORD."))

	cs := mcpClient(t, httptest.NewServer(mcpHandler(mcpTestToken, newMCPServer(fixtureStudy(t), &ownerModules{store: ms, owner: testUser}, nil, nil, nil))).URL)

	var topics topicsOut
	callJSON(t, cs, "list_topics", nil, &topics)
	if len(topics) != 3 || topics[0].Kind != "topic" || topics[1].Kind != "topic" {
		t.Fatalf("list_topics = %+v, want the 2 topics and 1 module", topics)
	}
	mod := topics[2]
	if mod.Slug != "tide-pools" || mod.Kind != "module" || mod.Title != "Tide pools MODTITLE" || mod.Category != "Mine" ||
		strings.Join(mod.Collections, ",") != "My modules" || mod.Summary != "Tide pools sort life by how long it can stay dry, and change through a single day." ||
		strings.Join(mod.Concepts, "|") != "tp-zones: Zones|tp-shells: Shells|tp-change: Change" {
		t.Fatalf("module entry = %+v", mod)
	}

	// Search: lesson text (a glossary term the markers use, and a concept's takeaway) and report text.
	var h hitsOut
	callJSON(t, cs, "search", map[string]any{"query": "barnacle"}, &h)
	var gloss, concept bool
	for _, x := range h.Hits {
		if x.Topic == "tide-pools" && x.Module && x.Kind == "glossary" && x.Title == "barnacle" {
			gloss = true
		}
		if x.Topic == "tide-pools" && x.Module && x.Kind == "concept" && x.Concept == "tp-zones" {
			concept = true
		}
		if x.Topic != "tide-pools" && x.Module {
			t.Fatalf("a topic hit is marked module: %+v", x)
		}
	}
	if !gloss || !concept {
		t.Fatalf("search barnacle = %+v, want the module's glossary term and concept", h.Hits)
	}
	callJSON(t, cs, "search", map[string]any{"query": "ZQXREPORTWORD"}, &h)
	if len(h.Hits) != 1 || h.Hits[0].Topic != "tide-pools" || h.Hits[0].Kind != "report" || !h.Hits[0].Module || h.Hits[0].Title != "Tide pools MODTITLE" ||
		!strings.Contains(h.Hits[0].Snippet, "The ZQXREPORTWORD finding is cited") || h.Hits[0].Score != 1 {
		t.Fatalf("search in the module report = %+v", h.Hits)
	}
	// Ranked alongside topics: a topic's strong hit still outranks a module's weak one.
	callJSON(t, cs, "search", map[string]any{"query": "smelting"}, &h)
	if len(h.Hits) == 0 || h.Hits[0].Topic != "history-of-metallurgy" {
		t.Fatalf("search smelting = %+v", h.Hits)
	}

	// get_concept: digest and one concept, the topic shapes, module:true.
	var dig topicBundle
	callJSON(t, cs, "get_concept", map[string]any{"topic": "tide-pools"}, &dig)
	if dig.Topic != "tide-pools" || !dig.Module || dig.Title != "Tide pools MODTITLE" || dig.Category != "Mine" || len(dig.Concepts) != 3 ||
		dig.Concepts[0].ID != "tp-zones" || dig.Transfer == nil || dig.Transfer.A != "Narrower" || len(dig.Glossary) != 4 ||
		!strings.HasPrefix(dig.Report, `get_report("tide-pools")`) {
		t.Fatalf("module digest = %+v", dig)
	}
	var b conceptBundle
	callJSON(t, cs, "get_concept", map[string]any{"topic": "Tide pools MODTITLE", "concept": "Zones"}, &b) // by title
	if b.Topic != "tide-pools" || !b.Module || b.ID != "tp-zones" || b.Takeaway != "Where a creature lives depends on how long it can stay dry." ||
		len(b.Checks) != 2 || b.Checks[0].A != "They dry out fast" || len(b.Misconceptions) != 4 || b.Misconceptions[0].Misconception != "Sun-seeking" ||
		b.Example == nil || strings.Join(b.Example.Steps, "|") != "Barnacles crowd the top.|Anemones stay near the bottom." ||
		strings.Join(b.Explanation, "") != "The intertidal zone has bands. The higher band dries out for longer at each low tide." {
		t.Fatalf("module concept = %+v", b)
	}
	var keys []string
	for _, g := range b.Glossary {
		keys = append(keys, g.Term)
	}
	if strings.Join(keys, ",") != "barnacle,intertidal zone" {
		t.Fatalf("tp-zones glossary = %v, want the terms its markers name, by key", keys)
	}
	if raw, _ := call(t, cs, "get_concept", map[string]any{"topic": "tide-pools", "concept": "tp-zones"}); strings.Contains(raw, "[[") {
		t.Fatalf("a raw term marker reached the agent: %s", raw)
	}
	if rep, isErr := call(t, cs, "get_report", map[string]any{"topic": "tide-pools"}); isErr || !strings.HasPrefix(rep, "# Tide report") {
		t.Fatalf("get_report module = %v %q", isErr, rep)
	}

	// The draft and the other owner's module: in no tool, by slug or by title.
	raw, _ := call(t, cs, "list_topics", nil)
	for _, w := range []string{"draft-pools", "DRAFTTITLE", "other-pools", "OTHERTITLE"} {
		if strings.Contains(raw, w) {
			t.Fatalf("list_topics shows %s: %s", w, raw)
		}
	}
	for _, q := range []string{"ZQXDRAFTWORD", "DRAFTTITLE", "ZQXOTHERWORD", "OTHERTITLE"} {
		callJSON(t, cs, "search", map[string]any{"query": q}, &h)
		if len(h.Hits) != 0 {
			t.Fatalf("search %s = %+v", q, h.Hits)
		}
	}
	for _, slug := range []string{"draft-pools", "other-pools", "Draft pools DRAFTTITLE"} {
		for _, tool := range []string{"get_concept", "get_report"} {
			if text, isErr := call(t, cs, tool, map[string]any{"topic": slug}); !isErr || !strings.Contains(text, "unknown topic") {
				t.Fatalf("%s(%s) = %v %q", tool, slug, isErr, text)
			}
		}
	}
}

// Modules are read per call: one built while the server runs appears on the next call, and a
// deleted one is gone on the next call — no restart, same session.
func TestMCPModulesReadPerCall(t *testing.T) {
	ms := mcpModuleStore(t)
	cs := mcpClient(t, httptest.NewServer(mcpHandler(mcpTestToken, newMCPServer(fixtureStudy(t), &ownerModules{store: ms, owner: testUser}, nil, nil, nil))).URL)
	var topics topicsOut
	callJSON(t, cs, "list_topics", nil, &topics)
	if len(topics) != 2 {
		t.Fatalf("before: %+v", topics)
	}
	mustPut(t, ms, testUser, tideModule(t, "tide-pools", "Tide pools", "published", "# R\n"))
	callJSON(t, cs, "list_topics", nil, &topics)
	if len(topics.find("tide-pools")) != 1 {
		t.Fatalf("a module published while serving is not listed: %+v", topics)
	}
	if _, isErr := call(t, cs, "get_concept", map[string]any{"topic": "tide-pools"}); isErr {
		t.Fatal("get_concept on the new module failed")
	}
	if err := ms.Delete(context.Background(), testUser, "tide-pools"); err != nil {
		t.Fatal(err)
	}
	callJSON(t, cs, "list_topics", nil, &topics)
	if len(topics) != 2 || len(topics.find("tide-pools")) != 0 {
		t.Fatalf("deleted module still listed: %+v", topics)
	}
	var h hitsOut
	callJSON(t, cs, "search", map[string]any{"query": "barnacle"}, &h)
	if len(h.Hits) != 0 {
		t.Fatalf("deleted module still searched: %+v", h.Hits)
	}
	for _, tool := range []string{"get_concept", "get_report"} {
		if text, isErr := call(t, cs, tool, map[string]any{"topic": "tide-pools"}); !isErr || !strings.Contains(text, "unknown topic") {
			t.Fatalf("%s on a deleted module = %v %q", tool, isErr, text)
		}
	}
	// Back to draft hides it too.
	mustPut(t, ms, testUser, tideModule(t, "tide-pools", "Tide pools", "published", "# R\n"))
	mustPut(t, ms, testUser, tideModule(t, "tide-pools", "Tide pools", "draft", "# R\n"))
	callJSON(t, cs, "list_topics", nil, &topics)
	if len(topics.find("tide-pools")) != 0 {
		t.Fatalf("unpublished module still listed: %+v", topics)
	}
}

// 🔴 A module whose slug is a built-in topic's never shadows it: the built-in topic wins in every
// tool, and the module's own text is not searchable.
func TestMCPModuleSlugCollisionTopicWins(t *testing.T) {
	ms := mcpModuleStore(t)
	clash := tideModule(t, "game-theory", "CLASHTITLE", "published", "# CLASHREPORT\n\nZQXCLASHWORD.")
	mustPut(t, ms, testUser, clash)
	mustPut(t, ms, testUser, tideModule(t, "tide-pools", "Tide pools", "published", "# R\n"))
	cs := mcpClient(t, httptest.NewServer(mcpHandler(mcpTestToken, newMCPServer(fixtureStudy(t), &ownerModules{store: ms, owner: testUser}, nil, nil, nil))).URL)

	var topics topicsOut
	callJSON(t, cs, "list_topics", nil, &topics)
	gt := topics.find("game-theory")
	if len(gt) != 1 || gt[0].Kind != "topic" || gt[0].Title != "Game theory" || len(topics) != 3 {
		t.Fatalf("list_topics = %+v, want game-theory once, the built-in", topics)
	}
	var dig topicBundle
	callJSON(t, cs, "get_concept", map[string]any{"topic": "game-theory"}, &dig)
	if dig.Module || dig.Title != "Game theory" || len(dig.Concepts) != 1 || dig.Concepts[0].ID != "gt-nash" {
		t.Fatalf("get_concept game-theory = %+v, want the built-in", dig)
	}
	if rep, _ := call(t, cs, "get_report", map[string]any{"topic": "game-theory"}); rep != "# REPORT-GT\n" {
		t.Fatalf("get_report game-theory = %q", rep)
	}
	var h hitsOut
	for _, q := range []string{"ZQXCLASHWORD", "CLASHTITLE"} {
		callJSON(t, cs, "search", map[string]any{"query": q}, &h)
		if len(h.Hits) != 0 {
			t.Fatalf("search %s finds the shadowed module: %+v", q, h.Hits)
		}
	}
	if text, isErr := call(t, cs, "get_concept", map[string]any{"topic": "CLASHTITLE"}); !isErr {
		t.Fatalf("the shadowed module is reachable by title: %s", text)
	}
}

// No database or no owner: no modules, and the topics still work (mcpServerFor's wiring).
func TestMCPModulesNeedStoreAndOwner(t *testing.T) {
	ms := mcpModuleStore(t)
	mustPut(t, ms, testUser, tideModule(t, "tide-pools", "Tide pools", "published", "# R\n"))
	path := filepath.Join(t.TempDir(), "study-index.json")
	if err := os.WriteFile(path, []byte(fixtureIndex), 0o644); err != nil {
		t.Fatal(err)
	}
	for _, c := range []struct {
		store *moduleStore
		owner string
		want  int
	}{{nil, testUser, 2}, {ms, "", 2}, {ms, testUser, 3}, {ms, testUserB, 2}} {
		cfg := config{Listen: ":8080", MCPListen: ":8092", StudyIndex: path, MCPToken: mcpTestToken, LegacyThreadsUser: c.owner}
		s, err := mcpServerFor(cfg, nil, tutorGuards{}, c.store, nil, nil)
		if err != nil {
			t.Fatal(err)
		}
		hs := httptest.NewServer(s.Handler)
		var topics topicsOut
		callJSON(t, mcpClient(t, hs.URL), "list_topics", nil, &topics)
		hs.Close()
		if len(topics) != c.want {
			t.Errorf("store=%v owner=%q: %d entries, want %d", c.store != nil, c.owner, len(topics), c.want)
		}
	}
}

// ask_tutor on a module slug runs in the owner's (owner, module slug) thread — the one the app's
// sidebar uses on that module's page — with the module's lesson as the study context. A draft is
// refused before anything reaches opencode.
func TestMCPAskTutorOnModule(t *testing.T) {
	ms := mcpModuleStore(t)
	mustPut(t, ms, testUser, tideModule(t, "tide-pools", "Tide pools MODTITLE", "published", "# R\n"))
	mustPut(t, ms, testUser, tideModule(t, "draft-pools", "Draft", "draft", "# R\n"))
	f := newFakeOpencode(t)
	h := newHub(newOpencodeClient(f.srv.URL, fakePassword), time.Minute, "/w", testUser)
	ctx, cancel := contextWithCancel()
	t.Cleanup(cancel)
	go h.Run(ctx)
	waitFor(t, "event stream connected", func() bool { return h.connected.Load() })
	srv := httptest.NewServer(mcpHandler(mcpTestToken, newMCPServer(fixtureStudy(t), &ownerModules{store: ms, owner: testUser},
		ownerThreads{h: h, owner: testUser}, ownerTutor{h: h, owner: testUser, guards: openGuards(t)}, nil)))
	t.Cleanup(srv.Close)
	r := &tutorRig{f: f, h: h, cs: mcpClient(t, srv.URL), url: srv.URL}

	if text, isErr := call(t, r.cs, "ask_tutor", map[string]any{"topic": "draft-pools", "question": "Q"}); !isErr || !strings.Contains(text, "unknown topic") {
		t.Fatalf("ask_tutor on a draft = %v %q", isErr, text)
	}
	if len(f.Prompts()) != 0 {
		t.Fatal("the refused question reached opencode")
	}

	done := r.askAsync(t, map[string]any{"topic": "tide-pools", "question": "Q-MOD why stay low?", "concept_id": "tp-zones", "wait_seconds": 1})
	p := r.waitPrompt(t, 1)
	recv(t, done)
	if p.Session != sessionIDFor("tide-pools") || p.Session != h.sid(topicKey{User: testUser, Slug: "tide-pools"}) {
		t.Fatalf("prompt went to %s, want the owner's module thread %s", p.Session, sessionIDFor("tide-pools"))
	}
	for _, want := range []string{
		"Topic: Tide pools MODTITLE (slug: tide-pools)\n",
		"Lesson: Tide pools, briefly\n",
		"Running scenario: Low tide: Mara walks the rocks at low tide with a notebook, counting what lives in each pool.\n",
		"Current step: Idea 1 · How it works\n",
		"Concept: #1 Zones\n",
		"The intertidal zone has bands.",
	} {
		if !strings.Contains(p.Text, want) {
			t.Fatalf("prompt lacks %q:\n%s", want, p.Text)
		}
	}
	if strings.Contains(p.Text, "[[") {
		t.Fatalf("a raw term marker reached the tutor:\n%s", p.Text)
	}
	r.store(p, "A-MOD", "")
	r.f.push("session.execution.succeeded", map[string]any{"sessionID": p.Session})
	var conv struct {
		Topic string     `json:"topic"`
		Turns []convTurn `json:"turns"`
	}
	waitFor(t, "turn finished", func() bool { b, _ := h.Running(topicKey{testUser, "tide-pools"}); return !b })
	callJSON(t, r.cs, "get_conversation", map[string]any{"topic": "tide-pools"}, &conv)
	if conv.Topic != "tide-pools" || len(conv.Turns) != 1 || conv.Turns[0].Question != "Q-MOD why stay low?" || conv.Turns[0].Via != "agent" {
		t.Fatalf("get_conversation on the module = %+v", conv)
	}
}

// The seam: Go's moduleTopic and the REAL exporter (tools/export-study.mjs topicRecord) make the
// SAME studyTopic of one lesson — the fixture module, plus a payoff matrix by reference and one
// inline so the matrix path is covered. A field converted on one side only fails here.
func TestModuleTopicMatchesExporter(t *testing.T) {
	node := nodeBin(t)
	var lesson map[string]any
	if err := json.Unmarshal(moduleFixtureLesson(t), &lesson); err != nil {
		t.Fatal(err)
	}
	lesson["interactives"].(map[string]any)["pm"] = map[string]any{"type": "payoff-matrix", "players": []any{"A", "B"}, "moves": []any{"Stay", "Go"}, "payoffs": []any{[]any{[]any{1, 1}, []any{0, 2}}, []any{[]any{2, 0}, []any{0, 0}}}, "unit": "pts"}
	concepts := lesson["concepts"].([]any)
	concepts[0].(map[string]any)["example"].(map[string]any)["matrix"] = map[string]any{"interactive": "pm"}
	concepts[1].(map[string]any)["example"].(map[string]any)["matrix"] = map[string]any{"moves": []any{"X"}, "payoffs": []any{[]any{[]any{3, 4}}}}
	raw, _ := json.Marshal(lesson)
	const report = "# Seam report\n\nText.\n"

	root := t.TempDir()
	for _, d := range []string{"lessons", "reports", "lib"} {
		if err := os.Mkdir(filepath.Join(root, d), 0o755); err != nil {
			t.Fatal(err)
		}
	}
	engine, err := os.ReadFile(filepath.Join(repoRoot(t), "lesson-engine.js"))
	if err != nil {
		t.Fatal(err)
	}
	for name, body := range map[string]string{
		"app.js":                "const topics = [\n  { slug: 'tide-pools', title: 'Tide pools MODTITLE', category: 'Mine', collections: ['My modules'], related: [] },\n];\n",
		"lesson-data.js":        "window.lessonData = window.lessonData || {};\n",
		"lesson-engine.js":      string(engine),
		"lessons/tide-pools.js": "window.lessonData['tide-pools'] = " + string(raw) + ";\n",
		"reports/tide-pools.md": report,
		// The exporter requires the book crosswalk to cover every topic (lib/topic-anchors.mjs).
		"lib/topic-anchors.json": `{"schema": 1, "topics": {"tide-pools": {"none": "fixture topic"}}}`,
	} {
		if err := os.WriteFile(filepath.Join(root, name), []byte(body), 0o644); err != nil {
			t.Fatal(err)
		}
	}
	out := filepath.Join(t.TempDir(), "index.json")
	if b, err := exec.Command(node, filepath.Join(repoRoot(t), "tools", "export-study.mjs"), "--root", root, "--out", out).CombinedOutput(); err != nil {
		t.Fatalf("exporter: %v\n%s", err, b)
	}
	idx, err := loadStudyIndex(out)
	if err != nil {
		t.Fatal(err)
	}
	want := idx.bySlug["tide-pools"]
	got, err := moduleTopic(ModuleView{Slug: "tide-pools", Title: "Tide pools MODTITLE", Lesson: raw}, report)
	if err != nil {
		t.Fatal(err)
	}
	if !got.module || got.Concepts[0].Example.Matrix == nil || got.Concepts[1].Example.Matrix == nil || len(got.Concepts[0].Terms) == 0 {
		t.Fatalf("the seam fixture does not exercise the matrix and term paths: %+v", got.Concepts[0])
	}
	// JSON of both, through the same struct: every serialised field, glossary and trails included.
	// One known difference, dropped from both: the exporter scans JSON.stringify(concept) for
	// markers, so an inline payoff matrix ([[[3,4]]]) yields a bogus term key "3,4". Only keys that
	// name a glossary entry are ever used (termsByKey), so it is harmless and Go does not copy it.
	// Also dropped: `anchors`, the book crosswalk entry (lib/topic-anchors.json) the exporter adds
	// to every built-in topic; a module has none by design (booklinks.go links built-in topics).
	normal := func(v *studyTopic) string {
		c := *v
		c.Anchors = nil
		c.Concepts = append([]studyConcept{}, v.Concepts...)
		for i := range c.Concepts {
			var keep []string
			for _, k := range c.Concepts[i].Terms {
				if len(termsByKey(v.terms, []string{k})) == 1 {
					keep = append(keep, k)
				}
			}
			c.Concepts[i].Terms = keep
		}
		b, _ := json.Marshal(&c)
		var m any
		_ = json.Unmarshal(b, &m)
		b, _ = json.MarshalIndent(m, "", " ")
		return string(b)
	}
	if g, w := normal(got), normal(want); g != w {
		t.Fatalf("moduleTopic differs from the exporter.\nGo:\n%s\nexporter:\n%s", g, w)
	}
	if len(got.terms) != 4 || len(got.terms) != len(want.terms) {
		t.Fatalf("glossary terms: Go %d, exporter %d, want 4", len(got.terms), len(want.terms))
	}
}
