package main

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strings"
	"testing"
	"time"

	"github.com/modelcontextprotocol/go-sdk/mcp"
)

const mcpTestToken = "test-token-0123456789abcdef"

// A fixture index whose every field is distinct, with the optional glossary + trails present, so a
// dropped or swapped field cannot pass by accident.
const fixtureIndex = `{"schema":1,"topicCount":2,"topics":[
 {"slug":"history-of-metallurgy","title":"How humans mastered metal","lessonTitle":"How humans mastered metal","category":"History","collections":[],"related":["evolution-of-tools"],
  "lede":"LEDE-METAL","recap":"RECAP-METAL fires pull oxygen out of ore.",
  "glossary":[{"term":"Bloom","def":"DEF-BLOOM spongy iron"},{"term":"Flux","def":"DEF-FLUX lime"}],
  "concepts":[
   {"id":"hm-ore","title":"Freeing metal from ore","takeaway":"TAKE-ORE smelting removes oxygen.","hook":"HOOK-ORE","explain":["EXPLAIN-ORE smelting with charcoal makes carbon monoxide."],"example":{"title":"EX-ORE","steps":["STEP-ORE-1"]},
    "checks":[{"prompt":"Q-ORE","answer":"A-ORE","why":"WHY-ORE","misconceptions":[{"misconception":"MIS-ORE","option":"OPT-ORE","why":"WHYMIS-ORE"}]}],
    "sources":[{"label":"SRC-ORE","url":"https://example.org/ore"}]},
   {"id":"hm-scale","title":"From batch to blast","takeaway":"TAKE-SCALE Bessemer burned carbon out.","hook":"HOOK-SCALE","explain":["EXPLAIN-SCALE a bloom became steel in bulk."],"analogy":"ANALOGY-SCALE",
    "example":{"title":"EX-SCALE","steps":["STEP-SCALE-1","STEP-SCALE-2"]},
    "checks":[{"prompt":"Q-SCALE","answer":"A-SCALE","why":"WHY-SCALE","misconceptions":[{"misconception":"MIS-SCALE-1","option":"OPT-1","why":"WHYMIS-1"},{"misconception":"MIS-SCALE-2","option":"OPT-2","why":"WHYMIS-2"}]},
              {"prompt":"Q-SCALE-RETRY","answer":"A-SCALE-RETRY","why":"WHY-SCALE-RETRY","misconceptions":[{"misconception":"MIS-SCALE-3","option":"OPT-3","why":"WHYMIS-3"}]}],
    "sources":[{"label":"SRC-SCALE","url":"https://example.org/scale"}],
    "trails":[{"id":"hm-t1","q":"TRAILQ why did puddling matter","a":"TRAILA-1","sources":[{"label":"T","url":"https://example.org/trail"}]}]}],
  "transfer":{"intro":"INTRO-TRANSFER","checks":[{"prompt":"Q-TRANSFER","answer":"A-TRANSFER","why":"WHY-TRANSFER","misconceptions":[]}]},
  "report":"# REPORT-METAL\nfull text with [a cite](https://example.org/cite)\n"},
 {"slug":"game-theory","title":"Game theory","lessonTitle":"Game theory","category":"Systems","collections":["Life Changing"],"related":[],"lede":"LEDE-GT","recap":"RECAP-GT strategy",
  "concepts":[{"id":"gt-nash","title":"Nash equilibrium","takeaway":"TAKE-NASH","hook":"HOOK-NASH","explain":["EXPLAIN-NASH"],"checks":[],"sources":[]}],
  "report":"# REPORT-GT\n"}]}`

func fixtureStudy(t *testing.T) *studyIndex {
	t.Helper()
	idx, err := parseStudyIndex([]byte(fixtureIndex))
	if err != nil {
		t.Fatal(err)
	}
	return idx
}

type bearerRT struct{ token string }

func (b bearerRT) RoundTrip(r *http.Request) (*http.Response, error) {
	r = r.Clone(r.Context())
	r.Header.Set("Authorization", "Bearer "+b.token)
	return http.DefaultTransport.RoundTrip(r)
}

// mcpTestServer serves the MCP listener's handler over real HTTP.
func mcpTestServer(t *testing.T, idx *studyIndex, conv conversations) *httptest.Server {
	t.Helper()
	srv := httptest.NewServer(mcpHandler(mcpTestToken, newMCPServer(idx, nil, conv, nil, nil)))
	t.Cleanup(srv.Close)
	return srv
}

// mcpClient is a real MCP client (the official SDK's) connected over Streamable HTTP.
func mcpClient(t *testing.T, base string) *mcp.ClientSession {
	t.Helper()
	c := mcp.NewClient(&mcp.Implementation{Name: "tangent-test", Version: "1"}, nil)
	cs, err := c.Connect(context.Background(), &mcp.StreamableClientTransport{Endpoint: base + "/mcp", HTTPClient: &http.Client{Transport: bearerRT{mcpTestToken}}, DisableStandaloneSSE: true}, nil)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { cs.Close() })
	return cs
}

// call runs a tool and returns its text and whether it was a tool error.
func call(t *testing.T, cs *mcp.ClientSession, name string, args map[string]any) (string, bool) {
	t.Helper()
	res, err := cs.CallTool(context.Background(), &mcp.CallToolParams{Name: name, Arguments: args})
	if err != nil {
		t.Fatalf("%s: protocol error %v", name, err)
	}
	if len(res.Content) != 1 {
		t.Fatalf("%s: %d content blocks, want 1", name, len(res.Content))
	}
	tc, ok := res.Content[0].(*mcp.TextContent)
	if !ok {
		t.Fatalf("%s: content is %T", name, res.Content[0])
	}
	if res.StructuredContent != nil {
		t.Fatalf("%s: structured content duplicates the text (token cost)", name)
	}
	return tc.Text, res.IsError
}

func callJSON(t *testing.T, cs *mcp.ClientSession, name string, args map[string]any, out any) {
	t.Helper()
	text, isErr := call(t, cs, name, args)
	if isErr {
		t.Fatalf("%s(%v): tool error %s", name, args, text)
	}
	if err := json.Unmarshal([]byte(text), out); err != nil {
		t.Fatalf("%s: not JSON: %v\n%s", name, err, text)
	}
}

func rawPost(t *testing.T, url, auth, body string) (*http.Response, string) {
	t.Helper()
	req, _ := http.NewRequest(http.MethodPost, url, strings.NewReader(body))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Accept", "application/json, text/event-stream")
	if auth != "" {
		req.Header.Set("Authorization", auth)
	}
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	b, _ := io.ReadAll(resp.Body)
	resp.Body.Close()
	return resp, string(b)
}

const initBody = `{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-11-25","capabilities":{},"clientInfo":{"name":"curl","version":"1"}}}`

// 🔴 Every request on the MCP listener needs the bearer token — /mcp and any other path.
func TestMCPAuth(t *testing.T) {
	srv := mcpTestServer(t, fixtureStudy(t), nil)
	for _, c := range []struct {
		name, path, auth string
		want             int
	}{
		{"no token", "/mcp", "", 401},
		{"wrong token", "/mcp", "Bearer wrong-token-0123456789abcdef", 401},
		{"token prefix only", "/mcp", "Bearer " + mcpTestToken[:len(mcpTestToken)-1], 401},
		{"token plus suffix", "/mcp", "Bearer " + mcpTestToken + "x", 401},
		{"not a bearer scheme", "/mcp", "Basic " + mcpTestToken, 401},
		{"bare token", "/mcp", mcpTestToken, 401},
		{"empty bearer", "/mcp", "Bearer ", 401},
		{"no token, other path", "/healthz", "", 401},
		{"right token", "/mcp", "Bearer " + mcpTestToken, 200},
	} {
		resp, body := rawPost(t, srv.URL+c.path, c.auth, initBody)
		if resp.StatusCode != c.want {
			t.Errorf("%s: %d, want %d (%s)", c.name, resp.StatusCode, c.want, trimTo(body, 200))
		}
		if c.want == 401 && (strings.Contains(body, "protocolVersion") || resp.Header.Get("WWW-Authenticate") == "") {
			t.Errorf("%s: a 401 leaked MCP content or lacks WWW-Authenticate: %s", c.name, body)
		}
		if c.want == 200 && !strings.Contains(body, `"protocolVersion":"2025-11-25"`) {
			t.Errorf("%s: initialize did not negotiate 2025-11-25: %s", c.name, body)
		}
	}
	// An empty configured token never authenticates (defence in depth; mcpServerFor refuses it too).
	open := httptest.NewServer(requireBearer("", http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { w.WriteHeader(200) })))
	defer open.Close()
	if resp, _ := rawPost(t, open.URL, "Bearer ", "{}"); resp.StatusCode != 401 {
		t.Fatalf("empty token configured: %d, want 401", resp.StatusCode)
	}
}

// MCP_TOKEN unset: no listener at all. Set: its own address, a real token, and a loadable index.
func TestMCPServerConfig(t *testing.T) {
	dir := t.TempDir()
	path := filepath.Join(dir, "study-index.json")
	if err := os.WriteFile(path, []byte(fixtureIndex), 0o644); err != nil {
		t.Fatal(err)
	}
	base := config{Listen: ":8080", LLMListen: ":8090", MCPListen: ":8092", StudyIndex: path}
	if s, err := mcpServerFor(base, nil, tutorGuards{}, nil, nil, nil); s != nil || err != nil {
		t.Fatalf("MCP_TOKEN unset: server %v err %v, want disabled", s, err)
	}
	ok := base
	ok.MCPToken = mcpTestToken
	s, err := mcpServerFor(ok, nil, tutorGuards{}, nil, nil, nil)
	if err != nil || s == nil || s.Addr != ":8092" {
		t.Fatalf("enabled: server %v err %v", s, err)
	}
	for name, mut := range map[string]func(*config){
		"short token":       func(c *config) { c.MCPToken = "short" },
		"same as LISTEN":    func(c *config) { c.MCPListen = ":8080" },
		"same as LLM":       func(c *config) { c.MCPListen = ":8090" },
		"empty MCP_LISTEN":  func(c *config) { c.MCPListen = "" },
		"missing index":     func(c *config) { c.StudyIndex = filepath.Join(dir, "absent.json") },
		"index wrong shape": func(c *config) { c.StudyIndex = writeTemp(t, dir, `{"schema":2,"topics":[]}`) },
	} {
		c := ok
		mut(&c)
		if s, err := mcpServerFor(c, nil, tutorGuards{}, nil, nil, nil); err == nil || s != nil {
			t.Errorf("%s: want an error, got server %v", name, s)
		}
	}
	// The conversation tools need BOTH opencode and the legacy owner.
	h := newHub(newOpencodeClient("http://127.0.0.1:1", "x"), time.Minute, "/w", "")
	for _, c := range []struct {
		h     *hub
		owner string
		want  bool
	}{{nil, testUser, false}, {h, "", false}, {h, testUser, true}} {
		cfg := ok
		cfg.LegacyThreadsUser = c.owner
		s, err := mcpServerFor(cfg, c.h, tutorGuards{}, nil, nil, nil)
		if err != nil {
			t.Fatal(err)
		}
		hs := httptest.NewServer(s.Handler)
		names := toolNames(t, mcpClient(t, hs.URL))
		hs.Close()
		if got := strings.Contains(names, "get_conversation"); got != c.want {
			t.Errorf("hub=%v owner=%q: conversation tools %v, want %v (%s)", c.h != nil, c.owner, got, c.want, names)
		}
	}
}

func writeTemp(t *testing.T, dir, content string) string {
	p := filepath.Join(dir, "x.json")
	if err := os.WriteFile(p, []byte(content), 0o644); err != nil {
		t.Fatal(err)
	}
	return p
}

var mcpWriteTools = map[string]bool{"ask_tutor": true, "build_module": true, "cancel_build": true, "put_claims": true, "recover_build": true}

func toolNames(t *testing.T, cs *mcp.ClientSession) string {
	t.Helper()
	res, err := cs.ListTools(context.Background(), nil)
	if err != nil {
		t.Fatal(err)
	}
	var n []string
	for _, tool := range res.Tools {
		n = append(n, tool.Name)
		// The write tools: ask_tutor, build_module, cancel_build and recover_build (their annotations are pinned in
		// TestMCPAskTutorListed and TestMCPBuildToolsListed).
		if !mcpWriteTools[tool.Name] && (tool.Annotations == nil || !tool.Annotations.ReadOnlyHint) {
			t.Errorf("tool %s is not annotated read-only", tool.Name)
		}
		if len(tool.Description) < 60 {
			t.Errorf("tool %s has no real description", tool.Name)
		}
	}
	return strings.Join(n, ",")
}

// initialize → tools/list → tools/call for every study tool, with a real MCP client over HTTP.
func TestMCPStudyTools(t *testing.T) {
	cs := mcpClient(t, mcpTestServer(t, fixtureStudy(t), nil).URL)
	if init := cs.InitializeResult(); init.ServerInfo.Name != "tangent" || init.Instructions == "" {
		t.Fatalf("initialize result %+v", init)
	}
	if got := toolNames(t, cs); got != "get_concept,get_report,list_topics,search" {
		t.Fatalf("tools = %s", got)
	}

	var topics []topicSummary
	callJSON(t, cs, "list_topics", nil, &topics)
	if len(topics) != 2 || topics[0].Slug != "history-of-metallurgy" || topics[0].Category != "History" || topics[0].Summary != "RECAP-METAL fires pull oxygen out of ore." ||
		strings.Join(topics[0].Concepts, "|") != "hm-ore: Freeing metal from ore|hm-scale: From batch to blast" || topics[1].Collections[0] != "Life Changing" {
		t.Fatalf("list_topics = %+v", topics)
	}

	var b conceptBundle
	callJSON(t, cs, "get_concept", map[string]any{"topic": "history-of-metallurgy", "concept": "hm-scale"}, &b)
	want := conceptBundle{Topic: "history-of-metallurgy", TopicTitle: "How humans mastered metal", ID: "hm-scale", Title: "From batch to blast", Takeaway: "TAKE-SCALE Bessemer burned carbon out.", Analogy: "ANALOGY-SCALE"}
	if b.Topic != want.Topic || b.TopicTitle != want.TopicTitle || b.ID != want.ID || b.Title != want.Title || b.Takeaway != want.Takeaway || b.Analogy != want.Analogy ||
		strings.Join(b.Explanation, "") != "EXPLAIN-SCALE a bloom became steel in bulk." ||
		b.Example == nil || b.Example.Title != "EX-SCALE" || strings.Join(b.Example.Steps, "|") != "STEP-SCALE-1|STEP-SCALE-2" {
		t.Fatalf("get_concept core = %+v", b)
	}
	var mis []string
	for _, m := range b.Misconceptions {
		mis = append(mis, m.Misconception+"/"+m.Option+"/"+m.Why)
	}
	if strings.Join(mis, "|") != "MIS-SCALE-1/OPT-1/WHYMIS-1|MIS-SCALE-2/OPT-2/WHYMIS-2|MIS-SCALE-3/OPT-3/WHYMIS-3" {
		t.Fatalf("misconceptions = %v", mis)
	}
	if len(b.Checks) != 2 || b.Checks[0] != (checkBrief{"Q-SCALE", "A-SCALE", "WHY-SCALE"}) || b.Checks[1].A != "A-SCALE-RETRY" {
		t.Fatalf("checks = %+v", b.Checks)
	}
	// hm-scale is the last concept, so it carries the lesson's transfer question.
	if b.Transfer == nil || *b.Transfer != (transferBrief{"INTRO-TRANSFER", "Q-TRANSFER", "A-TRANSFER", "WHY-TRANSFER"}) {
		t.Fatalf("transfer = %+v", b.Transfer)
	}
	// "bloom" appears in its explanation, "flux" nowhere in it.
	if len(b.Glossary) != 1 || b.Glossary[0].Term != "Bloom" || b.Glossary[0].Def != "DEF-BLOOM spongy iron" {
		t.Fatalf("glossary used = %+v", b.Glossary)
	}
	if len(b.Trails) != 1 || !strings.Contains(string(b.Trails[0]), `"TRAILQ why did puddling matter"`) || !strings.Contains(string(b.Trails[0]), "https://example.org/trail") {
		t.Fatalf("trails = %s", b.Trails)
	}
	if len(b.Sources) != 1 || b.Sources[0] != (studySource{"SRC-SCALE", "https://example.org/scale"}) {
		t.Fatalf("sources = %+v", b.Sources)
	}
	// Not the last concept: no transfer; no trails key.
	var ore conceptBundle
	callJSON(t, cs, "get_concept", map[string]any{"topic": "history-of-metallurgy", "concept": "hm-ore"}, &ore)
	if ore.Transfer != nil || ore.Trails != nil || ore.Takeaway != "TAKE-ORE smelting removes oxygen." {
		t.Fatalf("hm-ore = %+v", ore)
	}

	// Fuzzy: a title for the topic, a title fragment for the concept.
	var fuzzy conceptBundle
	callJSON(t, cs, "get_concept", map[string]any{"topic": "How Humans Mastered Metal", "concept": "batch to blast"}, &fuzzy)
	if fuzzy.ID != "hm-scale" {
		t.Fatalf("fuzzy get_concept = %s", fuzzy.ID)
	}
	var fuzzy2 conceptBundle
	callJSON(t, cs, "get_concept", map[string]any{"topic": "metallurgy", "concept": "FREEING METAL FROM ORE"}, &fuzzy2)
	if fuzzy2.ID != "hm-ore" {
		t.Fatalf("fuzzy get_concept 2 = %s", fuzzy2.ID)
	}

	// No concept: a digest of the whole topic.
	var d topicBundle
	callJSON(t, cs, "get_concept", map[string]any{"topic": "the game theory"}, &d)
	if d.Topic != "game-theory" || len(d.Concepts) != 1 || d.Concepts[0].Takeaway != "TAKE-NASH" || d.Summary != "RECAP-GT strategy" {
		t.Fatalf("digest = %+v", d)
	}
	var dm topicBundle
	callJSON(t, cs, "get_concept", map[string]any{"topic": "history-of-metallurgy"}, &dm)
	if len(dm.Concepts) != 2 || strings.Join(dm.Concepts[1].Misconceptions, "|") != "MIS-SCALE-1|MIS-SCALE-2|MIS-SCALE-3" || dm.Concepts[1].Sources[0] != "https://example.org/scale" || dm.Concepts[1].Trails != 1 || len(dm.Glossary) != 2 {
		t.Fatalf("metallurgy digest = %+v", dm)
	}

	report, isErr := call(t, cs, "get_report", map[string]any{"topic": "history-of-metallurgy"})
	if isErr || report != "# REPORT-METAL\nfull text with [a cite](https://example.org/cite)\n" {
		t.Fatalf("get_report = %q", report)
	}

	var s struct {
		Hits []searchHit `json:"hits"`
	}
	callJSON(t, cs, "search", map[string]any{"query": "smelting"}, &s)
	if len(s.Hits) == 0 || s.Hits[0].Topic != "history-of-metallurgy" || s.Hits[0].Concept != "hm-ore" || !strings.Contains(strings.ToLower(s.Hits[0].Snippet), "smelting") {
		t.Fatalf("search smelting = %+v", s.Hits)
	}
	callJSON(t, cs, "search", map[string]any{"query": "bloom"}, &s)
	if !hasHit(s.Hits, "glossary", "Bloom") {
		t.Fatalf("search bloom: no glossary hit: %+v", s.Hits)
	}
	callJSON(t, cs, "search", map[string]any{"query": "puddling", "limit": 3}, &s)
	if len(s.Hits) != 1 || s.Hits[0].Kind != "trail" || s.Hits[0].Concept != "hm-scale" {
		t.Fatalf("search puddling = %+v", s.Hits)
	}
	callJSON(t, cs, "search", map[string]any{"query": "Nash equilibrium"}, &s)
	if s.Hits[0].Topic != "game-theory" || s.Hits[0].Concept != "gt-nash" {
		t.Fatalf("search nash = %+v", s.Hits)
	}
	callJSON(t, cs, "search", map[string]any{"query": "zzzqqq"}, &s)
	if s.Hits == nil || len(s.Hits) != 0 {
		t.Fatalf("search no match = %+v", s.Hits)
	}
}

func hasHit(hits []searchHit, kind, title string) bool {
	for _, h := range hits {
		if h.Kind == kind && h.Title == title {
			return true
		}
	}
	return false
}

// Unknown topic / concept: a TOOL error (the agent can read and retry), naming close matches.
func TestMCPUnknownTopic(t *testing.T) {
	cs := mcpClient(t, mcpTestServer(t, fixtureStudy(t), nil).URL)
	for _, name := range []string{"get_concept", "get_report"} {
		text, isErr := call(t, cs, name, map[string]any{"topic": "metal history"})
		if !isErr || !strings.Contains(text, `unknown topic "metal history"`) || !strings.Contains(text, "history-of-metallurgy (How humans mastered metal)") || strings.Contains(text, "game-theory") {
			t.Fatalf("%s unknown topic: isError=%v %q", name, isErr, text)
		}
	}
	text, isErr := call(t, cs, "get_concept", map[string]any{"topic": "game-theory", "concept": "hm-scale"})
	if !isErr || !strings.Contains(text, `unknown concept "hm-scale" in topic game-theory`) || !strings.Contains(text, "gt-nash (Nash equilibrium)") {
		t.Fatalf("unknown concept: %v %q", isErr, text)
	}
	text, isErr = call(t, cs, "get_concept", map[string]any{"topic": "qqqq"})
	if !isErr || !strings.Contains(text, "Close matches: none") {
		t.Fatalf("nothing close: %v %q", isErr, text)
	}
}

// 🔴 The conversation tools read the LEGACY OWNER's threads only: another user's session on the
// same topic is never returned, and no tool takes a user.
func TestMCPConversationsAreTheOwnersOnly(t *testing.T) {
	f := newFakeOpencode(t)
	h := newHub(newOpencodeClient(f.srv.URL, fakePassword), time.Minute, "/w", testUser)
	owner := sessionIDFor("history-of-metallurgy")
	other := userSessionID(testUserB, "history-of-metallurgy")
	otherOnly := userSessionID(testUserB, "game-theory")
	at := func(m map[string]any, ms float64) map[string]any { m["time"] = map[string]any{"created": ms}; return m }
	f.mu.Lock()
	f.sessions[owner], f.sessions[other], f.sessions[otherOnly] = true, true, true
	f.messages[owner] = []map[string]any{
		at(userMsg("m1", "raw", "Q-OWNER-1", "HL-OWNER", "STEP-OWNER"), 1766000000000),
		at(agentMsg("m2", map[string]any{"type": "text", "text": "A-OWNER-1"},
			map[string]any{"type": "tool", "name": "webfetch", "state": map[string]any{"status": "completed", "input": map[string]any{"url": "https://example.org/owner-src"}}}), 1766000001000),
		at(userMsg("m3", "raw", "Q-OWNER-2", "", ""), 1766000100000),
		at(agentMsg("m4", map[string]any{"type": "text", "text": "A-OWNER-2"}), 1766000200000),
	}
	f.messages[other] = []map[string]any{at(userMsg("b1", "raw", "Q-OTHER", "", ""), 1766999999000), at(agentMsg("b2", map[string]any{"type": "text", "text": "A-OTHER"}), 1766999999500)}
	f.messages[otherOnly] = []map[string]any{at(userMsg("c1", "raw", "Q-OTHER-GT", "", ""), 1766999999000)}
	f.mu.Unlock()

	cs := mcpClient(t, mcpTestServer(t, fixtureStudy(t), ownerThreads{h: h, owner: testUser}).URL)
	if got := toolNames(t, cs); got != "get_concept,get_conversation,get_report,list_conversations,list_topics,search" {
		t.Fatalf("tools = %s", got)
	}
	for _, tool := range []string{"list_conversations", "get_conversation"} {
		res, _ := cs.ListTools(context.Background(), nil)
		for _, tl := range res.Tools {
			if tl.Name == tool && strings.Contains(strings.ToLower(string(mustJSON(tl.InputSchema))), "user") {
				t.Fatalf("%s takes a user argument: %s", tool, mustJSON(tl.InputSchema))
			}
		}
	}

	var conv struct {
		Topic string     `json:"topic"`
		Total int        `json:"total"`
		Turns []convTurn `json:"turns"`
	}
	callJSON(t, cs, "get_conversation", map[string]any{"topic": "history-of-metallurgy"}, &conv)
	if conv.Total != 2 || len(conv.Turns) != 2 {
		t.Fatalf("owner's thread = %+v", conv)
	}
	first := conv.Turns[0]
	if first.Question != "Q-OWNER-1" || first.Highlight != "HL-OWNER" || first.Step != "STEP-OWNER" || first.Answer != "A-OWNER-1" || strings.Join(first.Sources, ",") != "https://example.org/owner-src" || conv.Turns[1].Question != "Q-OWNER-2" {
		t.Fatalf("owner's turns = %+v", conv.Turns)
	}
	raw, _ := call(t, cs, "get_conversation", map[string]any{"topic": "history-of-metallurgy"})
	if strings.Contains(raw, "OTHER") {
		t.Fatalf("another user's turn leaked: %s", raw)
	}
	// limit keeps the most recent, last.
	callJSON(t, cs, "get_conversation", map[string]any{"topic": "history-of-metallurgy", "limit": 1}, &conv)
	if conv.Total != 2 || len(conv.Turns) != 1 || conv.Turns[0].Question != "Q-OWNER-2" {
		t.Fatalf("limit 1 = %+v", conv)
	}
	// game-theory: only ANOTHER user has a thread there — the owner's is empty.
	callJSON(t, cs, "get_conversation", map[string]any{"topic": "game-theory"}, &conv)
	if conv.Total != 0 || len(conv.Turns) != 0 {
		t.Fatalf("game-theory shows another user's thread: %+v", conv)
	}

	var list []convSummary
	callJSON(t, cs, "list_conversations", nil, &list)
	if len(list) != 1 || list[0] != (convSummary{Topic: "history-of-metallurgy", Title: "How humans mastered metal", Turns: 2, LastActivity: "2025-12-17T19:36:40Z"}) {
		t.Fatalf("list_conversations = %+v", list)
	}

	// opencode down: a tool error, not a protocol error, and no detail.
	f.srv.Close()
	text, isErr := call(t, cs, "get_conversation", map[string]any{"topic": "game-theory"})
	if !isErr || !strings.Contains(text, "unreachable") {
		t.Fatalf("opencode down: %v %q", isErr, text)
	}
	if text, isErr := call(t, cs, "list_conversations", nil); !isErr || !strings.Contains(text, "unreachable") {
		t.Fatalf("opencode down (list): %v %q", isErr, text)
	}
}

func mustJSON(v any) []byte { b, _ := json.Marshal(v); return b }

// The seam: the REAL exporter's output (tools/export-study.mjs over this checkout) loads into the
// Go index and serves the known concept — so a field renamed on one side cannot pass both sides'
// own tests. Needs node (tests/run.sh has it); a missing node FAILS rather than skips.
func TestStudyIndexFromExporter(t *testing.T) {
	node, err := exec.LookPath("node")
	if err != nil {
		t.Fatal("node is not on PATH: the exporter seam test needs it (the Go suite runs from tests/run.sh, which uses node)")
	}
	out := filepath.Join(t.TempDir(), "study-index.json")
	cmd := exec.Command(node, filepath.Join("..", "tools", "export-study.mjs"), "--out", out)
	if b, err := cmd.CombinedOutput(); err != nil {
		t.Fatalf("exporter: %v\n%s", err, b)
	}
	idx, err := loadStudyIndex(out)
	if err != nil {
		t.Fatal(err)
	}
	if len(idx.Topics) < 46 {
		t.Fatalf("%d topics, want at least 46", len(idx.Topics))
	}
	cs := mcpClient(t, mcpTestServer(t, idx, nil).URL)
	var b conceptBundle
	callJSON(t, cs, "get_concept", map[string]any{"topic": "history-of-metallurgy", "concept": "hm-scale"}, &b)
	if b.Title != "From batch to blast" || !strings.HasPrefix(b.Takeaway, "Industrial steel came from removing carbon fast") || len(b.Explanation) == 0 ||
		b.Example == nil || b.Example.Title != "Tara reads a Bessemer blow" || len(b.Example.Steps) != 4 ||
		len(b.Misconceptions) < 3 || b.Misconceptions[0].Misconception != "Bessemer added carbon" || b.Misconceptions[0].Why == "" ||
		b.Checks[0].A != "It took carbon out of tonnes of molten iron in minutes, without fuel." || b.Transfer == nil || b.Transfer.Q == "" ||
		len(b.Sources) != 5 || !strings.HasPrefix(b.Sources[0].URL, "https://") {
		t.Fatalf("hm-scale from the real exporter = %+v", b)
	}
	var s struct {
		Hits []searchHit `json:"hits"`
	}
	callJSON(t, cs, "search", map[string]any{"query": "smelting"}, &s)
	if len(s.Hits) == 0 || s.Hits[0].Topic != "history-of-metallurgy" {
		t.Fatalf("search smelting over the real index = %+v", s.Hits)
	}
	report, isErr := call(t, cs, "get_report", map[string]any{"topic": "How humans mastered metal"})
	if isErr || !strings.HasPrefix(report, "# How Humans Mastered Metal") || !strings.Contains(report, "https://doi.org/") {
		t.Fatalf("real report = %.80q", report)
	}
	// Glossary seam (lesson schema {key: {term, def, source: {label, url}}}): the concept's [[markers]]
	// attach their definitions by KEY, with the display term and the source URL; no raw marker survives.
	raw, err := os.ReadFile(out)
	if err != nil {
		t.Fatal(err)
	}
	// A marker's display text starts with a letter; a plain "[[" also matches nested JSON arrays
	// (payoff matrices like [[3,3],...]), so match the marker shape, not the brackets.
	if m := regexp.MustCompile(`\[\[[^\[\]\d\s,\-"][^\[\]]*\]\]`).Find(raw); m != nil {
		t.Fatalf("the exported index still contains a raw term marker: %s", m)
	}
	var comp conceptBundle
	callJSON(t, cs, "get_concept", map[string]any{"topic": "evolution-of-tools", "concept": "et-composite"}, &comp)
	var sinew *glossTerm
	for i := range comp.Glossary {
		if comp.Glossary[i].Term == "Sinew" {
			sinew = &comp.Glossary[i]
		}
	}
	if sinew == nil || sinew.Def == "" || !strings.HasPrefix(sinew.Source, "https://") {
		t.Fatalf("et-composite glossary = %+v, want Sinew with a definition and an https source", comp.Glossary)
	}
}

func TestParseGlossaryLessonSchema(t *testing.T) {
	got := parseGlossary(json.RawMessage(`{"prisoners-dilemma":{"term":"Prisoner's dilemma","def":"D1","source":{"label":"L","url":"https://example.org/pd"}},"zeta":{"def":"D2"}}`))
	want := []glossTerm{{key: "prisoners-dilemma", Term: "Prisoner's dilemma", Def: "D1", Source: "https://example.org/pd"}, {key: "zeta", Term: "zeta", Def: "D2"}}
	if len(got) != len(want) {
		t.Fatalf("got %+v", got)
	}
	for i := range want {
		if got[i] != want[i] {
			t.Fatalf("entry %d = %+v, want %+v", i, got[i], want[i])
		}
	}
	if k := termsByKey(got, []string{"zeta"}); len(k) != 1 || k[0].Def != "D2" {
		t.Fatalf("termsByKey(zeta) = %+v", k)
	}
}
