package main

import (
	"context"
	"encoding/json"
	"errors"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/modelcontextprotocol/go-sdk/mcp"
)

// tutorRig: the MCP server over real HTTP with ask_tutor wired to a real hub on the fake opencode,
// for the legacy owner testUser (whose thread on a topic is sessionIDFor(slug)).
type tutorRig struct {
	f   *fakeOpencode
	h   *hub
	idx *studyIndex
	cs  *mcp.ClientSession
	url string
}

func newTutorRig(t *testing.T, guards tutorGuards, connect bool) *tutorRig {
	t.Helper()
	f := newFakeOpencode(t)
	h := newHub(newOpencodeClient(f.srv.URL, fakePassword), time.Minute, "/w", testUser)
	if connect {
		ctx, cancel := contextWithCancel()
		t.Cleanup(cancel)
		go h.Run(ctx)
		waitFor(t, "event stream connected", func() bool { return h.connected.Load() })
	}
	idx := fixtureStudy(t)
	// Lesson fields the shared fixture does not carry, all distinct: a scenario, and markdown-lite
	// in the explanation the screen text must reduce to plain words.
	metal := idx.bySlug["history-of-metallurgy"]
	metal.LessonTitle = "LESSON-METAL The fire and the ore"
	metal.Scenario = &struct {
		Name  string `json:"name"`
		Setup string `json:"setup"`
	}{Name: "SCN-NAME Ada's forge", Setup: "SCN-SETUP a **hot** village [smithy](https://example.org/smithy)"}
	metal.Concepts[1].Explain = []string{"EXPLAIN-SCALE a *bloom* became `steel` in bulk.", "EXPLAIN-SCALE-2 [Bessemer](https://example.org/b) blew air."}
	srv := httptest.NewServer(mcpHandler(mcpTestToken, newMCPServer(idx, nil, ownerThreads{h: h, owner: testUser}, ownerTutor{h: h, owner: testUser, guards: guards}, nil)))
	t.Cleanup(srv.Close)
	return &tutorRig{f: f, h: h, idx: idx, cs: mcpClient(t, srv.URL), url: srv.URL}
}

func openGuards(t *testing.T) tutorGuards { return tutorGuards{gate: openTestGate(t)} }

type askOut struct {
	text  string
	isErr bool
}

// askAsync calls ask_tutor in the background (it blocks until the turn ends or wait_seconds).
func (r *tutorRig) askAsync(t *testing.T, args map[string]any) chan askOut {
	t.Helper()
	out := make(chan askOut, 1)
	go func() {
		res, err := r.cs.CallTool(context.Background(), &mcp.CallToolParams{Name: "ask_tutor", Arguments: args})
		if err != nil {
			out <- askOut{"protocol error: " + err.Error(), true}
			return
		}
		out <- askOut{res.Content[0].(*mcp.TextContent).Text, res.IsError}
	}()
	return out
}

func (r *tutorRig) waitPrompt(t *testing.T, n int) fakePrompt {
	t.Helper()
	waitFor(t, "the prompt reached opencode", func() bool { return len(r.f.Prompts()) >= n })
	return r.f.Prompts()[n-1]
}

// store records the turn the way opencode does: the user message with the metadata it was sent
// with, then the assistant message.
func (r *tutorRig) store(p fakePrompt, answer string, url string) { storeTurn(r.f, p, answer, url) }

func storeTurn(f *fakeOpencode, p fakePrompt, answer string, url string) {
	content := []map[string]any{{"type": "text", "text": answer}}
	if url != "" {
		content = append([]map[string]any{{"type": "tool", "name": "webfetch", "state": map[string]any{"status": "completed", "input": map[string]any{"url": url}}}}, content...)
	}
	f.mu.Lock()
	f.messages[p.Session] = append(f.messages[p.Session],
		map[string]any{"id": p.ID, "type": "user", "text": p.Text, "metadata": p.Metadata, "time": map[string]any{"created": 1766000000000.0}},
		map[string]any{"id": p.ID + "-a", "type": "assistant", "content": content, "finish": "stop", "time": map[string]any{"created": 1766000001000.0}})
	f.mu.Unlock()
}

func recv(t *testing.T, ch chan askOut) askOut {
	t.Helper()
	select {
	case o := <-ch:
		return o
	case <-time.After(10 * time.Second):
		t.Fatal("ask_tutor did not return")
		return askOut{}
	}
}

// The tool is listed with its write annotations, and only the topic and question are required.
func TestMCPAskTutorListed(t *testing.T) {
	r := newTutorRig(t, openGuards(t), false)
	if !strings.Contains(r.cs.InitializeResult().Instructions, "ask_tutor") {
		t.Fatalf("instructions do not mention ask_tutor: %s", r.cs.InitializeResult().Instructions)
	}
	if got := toolNames(t, r.cs); got != "ask_tutor,get_concept,get_conversation,get_report,list_conversations,list_topics,search" {
		t.Fatalf("tools = %s", got)
	}
	res, err := r.cs.ListTools(context.Background(), nil)
	if err != nil {
		t.Fatal(err)
	}
	var tool *mcp.Tool
	for _, tl := range res.Tools {
		if tl.Name == "ask_tutor" {
			tool = tl
		}
	}
	if tool == nil {
		t.Fatal("ask_tutor not listed")
	}
	a := tool.Annotations
	if a == nil || a.ReadOnlyHint || a.IdempotentHint || a.DestructiveHint == nil || *a.DestructiveHint || a.OpenWorldHint == nil || !*a.OpenWorldHint {
		t.Fatalf("annotations = %s, want not read-only, not destructive, not idempotent, open-world", mustJSON(a))
	}
	for _, want := range []string{"ON THE OPERATOR'S BEHALF", "SPENDS THE OPERATOR'S LLM BUDGET", `status:"running"`, "get_conversation"} {
		if !strings.Contains(tool.Description, want) {
			t.Errorf("description lacks %q", want)
		}
	}
	var schema struct {
		Required   []string                   `json:"required"`
		Properties map[string]json.RawMessage `json:"properties"`
	}
	if err := json.Unmarshal(mustJSON(tool.InputSchema), &schema); err != nil {
		t.Fatal(err)
	}
	if strings.Join(schema.Required, ",") != "topic,question" || len(schema.Properties) != 4 || schema.Properties["concept_id"] == nil || schema.Properties["wait_seconds"] == nil {
		t.Fatalf("input schema = %s", mustJSON(tool.InputSchema))
	}
	if strings.Contains(strings.ToLower(string(mustJSON(tool.InputSchema))), "user") {
		t.Fatalf("ask_tutor takes a user argument: %s", mustJSON(tool.InputSchema))
	}
}

// The answer streams back, and the turn is the OWNER's thread turn: get_conversation shows the
// question and answer, marked as asked by an agent.
func TestMCPAskTutorAnswersInTheOwnersThread(t *testing.T) {
	r := newTutorRig(t, openGuards(t), true)
	done := r.askAsync(t, map[string]any{"topic": "game-theory", "question": "  Q-AGENT why is a Nash equilibrium stable?  "})
	p := r.waitPrompt(t, 1)
	sid := sessionIDFor("game-theory")
	if p.Session != sid {
		t.Fatalf("prompt went to session %s, want the owner's %s", p.Session, sid)
	}
	rh, _ := p.Metadata["rh"].(map[string]any)
	if rh["question"] != "Q-AGENT why is a Nash equilibrium stable?" || rh["via"] != "agent" {
		t.Fatalf("stored metadata = %v", p.Metadata)
	}
	r.store(p, "A-STREAMED one two", "https://example.org/nash-src")
	r.f.push("session.tool.input.started", map[string]any{"sessionID": sid, "id": "w1", "name": "webfetch"})
	r.f.push("session.tool.called", map[string]any{"sessionID": sid, "id": "w1", "input": map[string]any{"url": "https://example.org/nash-src"}})
	r.f.push("session.tool.success", map[string]any{"sessionID": sid, "id": "w1"})
	r.f.push("session.text.delta", map[string]any{"sessionID": sid, "delta": "A-STREAMED "})
	r.f.push("session.text.delta", map[string]any{"sessionID": sid, "delta": "one two"})
	r.f.push("session.execution.succeeded", map[string]any{"sessionID": sid})

	o := recv(t, done)
	if o.isErr {
		t.Fatalf("ask_tutor: %s", o.text)
	}
	var res askResult
	if err := json.Unmarshal([]byte(o.text), &res); err != nil {
		t.Fatal(err)
	}
	if res.Status != "done" || res.Topic != "game-theory" || res.TurnID != p.ID || res.Answer != "A-STREAMED one two" || res.Next != "" ||
		strings.Join(res.Sources, ",") != "https://example.org/nash-src" {
		t.Fatalf("result = %+v", res)
	}

	var conv struct {
		Total int        `json:"total"`
		Turns []convTurn `json:"turns"`
	}
	callJSON(t, r.cs, "get_conversation", map[string]any{"topic": "game-theory"}, &conv)
	if conv.Total != 1 || conv.Turns[0].Question != "Q-AGENT why is a Nash equilibrium stable?" || conv.Turns[0].Answer != "A-STREAMED one two" || conv.Turns[0].Via != "agent" {
		t.Fatalf("owner's thread = %+v", conv)
	}
	// The sidebar's own read (/api/threads → LoadThread) carries the same mark.
	th, err := r.h.LoadThread(context.Background(), topicKey{User: testUser, Slug: "game-theory"})
	if err != nil || len(th.Turns) != 1 || th.Turns[0].Via != "agent" || th.Turns[0].StepLabel != "Lesson" {
		t.Fatalf("LoadThread = %+v %v", th, err)
	}
	// The tutor is told an agent is asking.
	if !strings.Contains(p.Text, "sent by one of the learner's own AI agents on their behalf") {
		t.Fatalf("prompt does not say an agent asked:\n%s", p.Text)
	}
}

// concept_id: the prompt carries that concept's lesson screen as the app sends it (study-context.js
// lessonContext on the "How it works" screen). Without it: the topic, and no concept.
func TestMCPAskTutorConceptContext(t *testing.T) {
	r := newTutorRig(t, openGuards(t), true)
	done := r.askAsync(t, map[string]any{"topic": "history-of-metallurgy", "question": "Q-CONCEPT how hot?", "concept_id": "hm-scale", "wait_seconds": 1})
	p := r.waitPrompt(t, 1)
	recv(t, done)
	want := "<study_context>\n" +
		"Topic: How humans mastered metal (slug: history-of-metallurgy)\n" +
		"Topic report (read it first for grounding): /study/reports/history-of-metallurgy.md\n" +
		"Research notes: /study/research_notes/*/history-of-metallurgy.md\n" +
		"Lesson: LESSON-METAL The fire and the ore\n" +
		"Running scenario: SCN-NAME Ada's forge: SCN-SETUP a hot village smithy\n" +
		"Current step: Idea 2 · How it works\n" +
		"Screen kind: explain\n" +
		"Concept: #2 From batch to blast\n" +
		"Text on the learner's screen:\n\"\"\"\n" +
		"EXPLAIN-SCALE a bloom became steel in bulk.\nEXPLAIN-SCALE-2 Bessemer blew air.\nAnalogy: ANALOGY-SCALE\n\"\"\"\n" +
		"</study_context>\n\n"
	if !strings.HasPrefix(p.Text, want) {
		t.Fatalf("prompt =\n%s\nwant prefix\n%s", p.Text, want)
	}
	if rh, _ := p.Metadata["rh"].(map[string]any); rh["stepLabel"] != "Idea 2 · How it works" {
		t.Fatalf("metadata = %v", p.Metadata)
	}
	// Finish it so the thread is free, then ask without a concept.
	r.f.push("session.execution.succeeded", map[string]any{"sessionID": p.Session})
	waitFor(t, "turn finished", func() bool { b, _ := r.h.Running(topicKey{testUser, "history-of-metallurgy"}); return !b })
	done = r.askAsync(t, map[string]any{"topic": "history-of-metallurgy", "question": "Q-NOCONCEPT", "wait_seconds": 1})
	p2 := r.waitPrompt(t, 2)
	recv(t, done)
	if strings.Contains(p2.Text, "Concept:") || strings.Contains(p2.Text, "EXPLAIN-SCALE") || !strings.Contains(p2.Text, "Current step: Lesson\n") {
		t.Fatalf("no-concept prompt:\n%s", p2.Text)
	}
}

// Every bad argument is refused with its own message, and nothing reaches opencode.
func TestMCPAskTutorRefusesBadArguments(t *testing.T) {
	r := newTutorRig(t, openGuards(t), true)
	long := strings.Repeat("x", askMaxQuestion+1)
	for _, c := range []struct {
		name string
		args map[string]any
		want string
	}{
		{"unknown topic", map[string]any{"topic": "alchemy", "question": "q"}, `unknown topic "alchemy"`},
		{"title, not slug", map[string]any{"topic": "Game theory", "question": "q"}, `unknown topic "Game theory": ask_tutor takes an exact topic or module slug`},
		{"unknown concept", map[string]any{"topic": "history-of-metallurgy", "question": "q", "concept_id": "gt-nash"}, `unknown concept_id "gt-nash" in topic history-of-metallurgy. Its concept ids: hm-ore, hm-scale`},
		{"empty question", map[string]any{"topic": "game-theory", "question": ""}, "question is empty"},
		{"blank question", map[string]any{"topic": "game-theory", "question": " \n\t "}, "question is empty"},
		{"oversize question", map[string]any{"topic": "game-theory", "question": long}, "question is 2001 characters; the limit is 2000"},
		{"negative wait", map[string]any{"topic": "game-theory", "question": "q", "wait_seconds": -1}, "wait_seconds must be 0 or more"},
	} {
		text, isErr := call(t, r.cs, "ask_tutor", c.args)
		if !isErr || !strings.Contains(text, c.want) {
			t.Errorf("%s: %v %q, want an error containing %q", c.name, isErr, text, c.want)
		}
	}
	if n := len(r.f.Prompts()); n != 0 {
		t.Fatalf("%d prompts reached opencode", n)
	}
}

// The 2000 limit counts characters, not bytes: 2000 two-byte runes pass validation (and then
// meet the next guard — here a running build — proving validation let them through).
func TestMCPAskTutorLimitCountsCharacters(t *testing.T) {
	g := openGuards(t)
	g.building = func(context.Context) (bool, error) { return true, nil }
	r := newTutorRig(t, g, true)
	text, isErr := call(t, r.cs, "ask_tutor", map[string]any{"topic": "game-theory", "question": strings.Repeat("é", askMaxQuestion)})
	if !isErr || !strings.Contains(text, "a module build is running") {
		t.Fatalf("2000 runes: %v %q", isErr, text)
	}
}

// A turn already running in the thread: a busy error, no second prompt, no queue.
func TestMCPAskTutorBusyThread(t *testing.T) {
	r := newTutorRig(t, openGuards(t), true)
	if _, err := r.h.StartTurn(context.Background(), testUser, ChatRequest{Slug: "game-theory", Question: "Q-FROM-THE-APP"}); err != nil {
		t.Fatal(err)
	}
	text, isErr := call(t, r.cs, "ask_tutor", map[string]any{"topic": "game-theory", "question": "Q-AGENT"})
	if !isErr || !strings.Contains(text, "already has a turn running") || !strings.Contains(text, "does not queue") {
		t.Fatalf("busy: %v %q", isErr, text)
	}
	if n := len(r.f.Prompts()); n != 1 {
		t.Fatalf("%d prompts, want only the app's 1", n)
	}
	// Another topic's thread is not busy.
	done := r.askAsync(t, map[string]any{"topic": "history-of-metallurgy", "question": "Q-OTHER-TOPIC", "wait_seconds": 1})
	r.waitPrompt(t, 2)
	if o := recv(t, done); o.isErr {
		t.Fatalf("other topic: %s", o.text)
	}
}

// Not done within wait_seconds: status running with the turn id; the turn goes on and its answer
// is in get_conversation afterwards.
func TestMCPAskTutorTimeoutReturnsRunning(t *testing.T) {
	r := newTutorRig(t, openGuards(t), true)
	start := time.Now()
	done := r.askAsync(t, map[string]any{"topic": "game-theory", "question": "Q-SLOW", "wait_seconds": 1})
	p := r.waitPrompt(t, 1)
	o := recv(t, done)
	if el := time.Since(start); el < time.Second || el > 5*time.Second {
		t.Fatalf("returned after %s, want ~1s", el)
	}
	var res askResult
	if o.isErr || json.Unmarshal([]byte(o.text), &res) != nil || res.Status != "running" || res.TurnID != p.ID || res.Topic != "game-theory" || res.Answer != "" || !strings.Contains(res.Next, "get_conversation") {
		t.Fatalf("timeout result = %v %s", o.isErr, o.text)
	}
	if running, id := r.h.Running(topicKey{testUser, "game-theory"}); !running || id != p.ID {
		t.Fatalf("the turn did not keep running: %v %s", running, id)
	}
	var conv struct {
		Pending string     `json:"pending"`
		Turns   []convTurn `json:"turns"`
	}
	r.store(p, "A-LATER", "")
	callJSON(t, r.cs, "get_conversation", map[string]any{"topic": "game-theory"}, &conv)
	if conv.Pending != "Q-SLOW" || len(conv.Turns) != 0 {
		t.Fatalf("while running: %+v", conv)
	}
	r.f.push("session.execution.succeeded", map[string]any{"sessionID": p.Session})
	waitFor(t, "turn finished", func() bool { b, _ := r.h.Running(topicKey{testUser, "game-theory"}); return !b })
	callJSON(t, r.cs, "get_conversation", map[string]any{"topic": "game-theory"}, &conv)
	if len(conv.Turns) != 1 || conv.Turns[0].Answer != "A-LATER" || conv.Turns[0].Via != "agent" {
		t.Fatalf("after: %+v", conv)
	}
}

// A turn whose stream carried no text (opencode sent only the outcome): the answer is read from
// the stored thread, by turn id.
func TestMCPAskTutorAnswerFromStoredThread(t *testing.T) {
	r := newTutorRig(t, openGuards(t), true)
	done := r.askAsync(t, map[string]any{"topic": "game-theory", "question": "Q-QUIET"})
	p := r.waitPrompt(t, 1)
	r.store(p, "A-STORED-ONLY", "https://example.org/stored-src")
	r.f.push("session.execution.succeeded", map[string]any{"sessionID": p.Session})
	o := recv(t, done)
	var res askResult
	if o.isErr || json.Unmarshal([]byte(o.text), &res) != nil || res.Status != "done" || res.TurnID != p.ID || res.Answer != "A-STORED-ONLY" || strings.Join(res.Sources, ",") != "https://example.org/stored-src" {
		t.Fatalf("result = %v %s", o.isErr, o.text)
	}
}

// A turn that fails is a tool error naming the outcome, not a "done" with an empty answer.
func TestMCPAskTutorFailedTurn(t *testing.T) {
	r := newTutorRig(t, openGuards(t), true)
	done := r.askAsync(t, map[string]any{"topic": "game-theory", "question": "Q-FAILS"})
	p := r.waitPrompt(t, 1)
	r.f.push("session.execution.failed", map[string]any{"sessionID": p.Session, "error": "provider 500"})
	o := recv(t, done)
	if !o.isErr || !strings.Contains(o.text, "ended without an answer (failed)") || !strings.Contains(o.text, p.ID) || strings.Contains(o.text, "provider 500") {
		t.Fatalf("failed turn: %v %q", o.isErr, o.text)
	}
}

// Every instance-wide reason the chat cannot run is its own error, and no prompt is posted.
func TestMCPAskTutorUnavailable(t *testing.T) {
	closed := newChatGate(parseAllowedUsers(testUser), func(context.Context) ([]string, error) { return []string{testUser, testUserB}, nil })
	closed.Check(context.Background())
	notOwner := newChatGate(parseAllowedUsers(testUserB), func(context.Context) ([]string, error) { return []string{testUserB}, nil })
	notOwner.Check(context.Background())
	for _, c := range []struct {
		name    string
		guards  func(*testing.T) tutorGuards
		connect bool
		want    string
	}{
		{"no gate", func(*testing.T) tutorGuards { return tutorGuards{} }, true, "the study chat is unavailable: chat user check not configured"},
		{"gate closed", func(*testing.T) tutorGuards { return tutorGuards{gate: closed} }, true, "the study chat is unavailable: "},
		{"owner not allowed", func(*testing.T) tutorGuards { return tutorGuards{gate: notOwner} }, true, "not in CHAT_ALLOWED_USERS"},
		{"agent disconnected", openGuards, false, "the chat agent (opencode) is not connected"},
		{"build running", func(t *testing.T) tutorGuards {
			g := openGuards(t)
			g.building = func(context.Context) (bool, error) { return true, nil }
			return g
		}, true, "a module build is running"},
		{"ledger unreadable", func(t *testing.T) tutorGuards {
			g := openGuards(t)
			g.building = func(context.Context) (bool, error) { return false, errors.New("db down") }
			return g
		}, true, "could not check whether a module build is running"},
		{"budget latch", func(t *testing.T) tutorGuards {
			g := openGuards(t)
			g.latched = func() error { return &budgetExceededError{CapUnits: 50000, SpentUnits: 50000} }
			return g
		}, true, "the LLM budget latch is set (Build budget of $5.00 reached"},
	} {
		t.Run(c.name, func(t *testing.T) {
			r := newTutorRig(t, c.guards(t), c.connect)
			text, isErr := call(t, r.cs, "ask_tutor", map[string]any{"topic": "game-theory", "question": "Q"})
			if !isErr || !strings.Contains(text, c.want) {
				t.Fatalf("%v %q, want an error containing %q", isErr, text, c.want)
			}
			if n := len(r.f.Prompts()); n != 0 {
				t.Fatalf("%d prompts reached opencode", n)
			}
		})
	}
	// The guards as the app wires them: no ledger and no proxy means no build or latch check.
	if g := (&app{gate: closed}).tutorGuards(); g.gate != closed || g.building != nil || g.latched != nil {
		t.Fatalf("tutorGuards without ledger/proxy = %+v", g)
	}
	p := &llmProxy{}
	if err := (&app{llm: p}).tutorGuards().latched(); err != nil {
		t.Fatalf("unlatched proxy reports %v", err)
	}
	p.latch.err = &budgetExceededError{CapUnits: 1, SpentUnits: 1}
	if err := (&app{llm: p}).tutorGuards().latched(); err == nil {
		t.Fatal("latched proxy reports no error")
	}
}

// No or wrong bearer: 401 before the tool runs, so no turn starts.
func TestMCPAskTutorNeedsTheBearer(t *testing.T) {
	r := newTutorRig(t, openGuards(t), true)
	body := `{"jsonrpc":"2.0","id":2,"method":"tools/call","params":{"name":"ask_tutor","arguments":{"topic":"game-theory","question":"Q"}}}`
	for _, auth := range []string{"", "Bearer wrong-token-0123456789abcdef"} {
		if resp, _ := rawPost(t, r.url+"/mcp", auth, body); resp.StatusCode != 401 {
			t.Fatalf("auth %q: %d, want 401", auth, resp.StatusCode)
		}
	}
	if n := len(r.f.Prompts()); n != 0 {
		t.Fatalf("%d prompts reached opencode", n)
	}
}

// Via is the server's to set: a browser body cannot claim a question came from an agent.
func TestChatRequestViaIsNotFromTheBody(t *testing.T) {
	var req ChatRequest
	if err := json.Unmarshal([]byte(`{"slug":"game-theory","question":"q","Via":"agent","via":"agent"}`), &req); err != nil {
		t.Fatal(err)
	}
	if req.Via != "" {
		t.Fatalf("Via decoded from the body: %q", req.Via)
	}
	if strings.Contains(BuildPrompt(req), "AI agents") {
		t.Fatal("a browser question is described as an agent's")
	}
	if _, ok := promptMetadata(req)["rh"].(map[string]any)["via"]; ok {
		t.Fatal("a browser question is stored with via")
	}
}

// The MCP listener's write timeout covers ask_tutor's longest wait.
func TestMCPWriteTimeoutCoversTheLongestWait(t *testing.T) {
	if mcpWriteTimeout < askMaxWait+45*time.Second {
		t.Fatalf("write timeout %s < max wait %s + turn start + stored read", mcpWriteTimeout, askMaxWait)
	}
}
