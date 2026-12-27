package main

// build_module / get_build / cancel_build (mcp_build.go): the MCP server over real HTTP, wired to
// the studio rig — real hub on the fake opencode, real Postgres ledger, real LLM proxy — so the
// studio's own admission, lock, cap and events are what the tools exercise.

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"testing"
	"time"

	"github.com/modelcontextprotocol/go-sdk/mcp"
)

type buildRig struct {
	*studioRig
	cs *mcp.ClientSession
}

// newBuildRig: the studio rig (BUILD_DEADLINE 45m, idle timeout 20m — no reaper runs) behind the
// MCP server, ask_tutor and the build tools both wired with guards (default: the app's).
func newBuildRig(t *testing.T, guards func(*studioRig) tutorGuards) *buildRig {
	t.Helper()
	r := newStudioRig(t, time.Minute, 45*time.Minute)
	r.a.studio.idleTimeout = 20 * time.Minute
	g := r.a.tutorGuards()
	if guards != nil {
		g = guards(r)
	}
	srv := httptest.NewServer(mcpHandler(mcpTestToken, newMCPServer(fixtureStudy(t), nil, ownerThreads{h: r.h, owner: testUser},
		ownerTutor{h: r.h, owner: testUser, guards: g}, ownerBuilder{h: r.h, st: r.a.studio, owner: testUser, guards: g})))
	t.Cleanup(srv.Close)
	return &buildRig{studioRig: r, cs: mcpClient(t, srv.URL)}
}

func (r *buildRig) buildAsync(t *testing.T, args map[string]any) chan askOut {
	t.Helper()
	out := make(chan askOut, 1)
	go func() {
		res, err := r.cs.CallTool(context.Background(), &mcp.CallToolParams{Name: "build_module", Arguments: args})
		if err != nil {
			out <- askOut{"protocol error: " + err.Error(), true}
			return
		}
		out <- askOut{res.Content[0].(*mcp.TextContent).Text, res.IsError}
	}()
	return out
}

func decodeBuild(t *testing.T, o askOut) buildState {
	t.Helper()
	var st buildState
	if o.isErr || json.Unmarshal([]byte(o.text), &st) != nil {
		t.Fatalf("not a build state: %v %s", o.isErr, o.text)
	}
	return st
}

func (r *buildRig) getBuild(t *testing.T, args map[string]any) buildState {
	t.Helper()
	text, isErr := call(t, r.cs, "get_build", args)
	return decodeBuild(t, askOut{text, isErr})
}

// The three tools are listed with their annotations and schemas; the description says plainly
// what build_module spends and blocks, with the configured cap and limits.
func TestMCPBuildToolsListed(t *testing.T) {
	r := newBuildRig(t, nil)
	if ins := r.cs.InitializeResult().Instructions; !strings.Contains(ins, "build_module (when offered)") || !strings.Contains(ins, "except ask_tutor, build_module and cancel_build") {
		t.Fatalf("instructions do not describe build_module: %s", ins)
	}
	if got := toolNames(t, r.cs); got != "ask_tutor,build_module,cancel_build,get_build,get_concept,get_conversation,get_report,list_conversations,list_topics,recover_build,search" {
		t.Fatalf("tools = %s", got)
	}
	res, err := r.cs.ListTools(context.Background(), nil)
	if err != nil {
		t.Fatal(err)
	}
	tools := map[string]*mcp.Tool{}
	for _, tl := range res.Tools {
		tools[tl.Name] = tl
	}
	type schema struct {
		Properties map[string]any `json:"properties"`
		Required   []string       `json:"required"`
	}
	props := func(tl *mcp.Tool) (string, string) {
		var s schema
		if err := json.Unmarshal([]byte(mustJSON(tl.InputSchema)), &s); err != nil {
			t.Fatal(err)
		}
		var keys []string
		for k := range s.Properties {
			keys = append(keys, k)
		}
		sort.Strings(keys)
		return strings.Join(keys, ","), strings.Join(s.Required, ",")
	}
	for _, c := range []struct {
		name, props, required string
		readOnly, destructive bool
	}{
		{"build_module", "book_id,candidate_id,request,section_ids,wait_seconds", "request", false, false},
		{"get_build", "build_id", "", true, false},
		{"cancel_build", "", "", false, true},
		{"recover_build", "build_id,module_json", "build_id", false, false},
	} {
		tl := tools[c.name]
		if tl == nil {
			t.Fatalf("%s not listed", c.name)
		}
		if p, req := props(tl); p != c.props || req != c.required {
			t.Errorf("%s schema: properties %q required %q, want %q %q", c.name, p, req, c.props, c.required)
		}
		a := tl.Annotations
		if a == nil || a.ReadOnlyHint != c.readOnly || (!c.readOnly && (a.DestructiveHint == nil || *a.DestructiveHint != c.destructive)) {
			t.Errorf("%s annotations %+v", c.name, a)
		}
	}
	d := tools["build_module"].Description
	for _, want := range []string{
		"ON THE OPERATOR'S BEHALF",
		"It SPENDS THE OPERATOR'S LLM BUDGET: up to $5.00 per module",
		"each studio turn up to 45 minutes",
		"ask_tutor and the operator's study chat are REFUSED, until it publishes, is cancelled (cancel_build), or sits idle for 20 minutes",
		`Returns at once by default: {status:"running", build_id, turn_id}`,
		"Refused with an error, never queued",
	} {
		if !strings.Contains(d, want) {
			t.Errorf("build_module description lacks %q:\n%s", want, d)
		}
	}
}

// build_module starts the operator's build through the studio: the prompt is the studio prompt
// naming the new build, marked as sent by an agent; it returns at once with the build and turn;
// ask_tutor is then refused (the build lock) and get_build shows the build running.
func TestMCPBuildModuleStartsTheOperatorsBuild(t *testing.T) {
	r := newBuildRig(t, nil)
	start := time.Now()
	st := decodeBuild(t, recv(t, r.buildAsync(t, map[string]any{"request": "Build me a module about Q-TIDE-7 pools"})))
	if el := time.Since(start); el > 5*time.Second {
		t.Fatalf("build_module without wait_seconds returned after %s", el)
	}
	b := r.active(t)
	if b == nil || b.OwnerID != testUser || b.CapUnits != usdToUnitsCeil(5) {
		t.Fatalf("running build: %+v", b)
	}
	p := r.f.Prompts()[0]
	if st.Status != "running" || st.BuildID != b.ID || st.TurnID != p.ID || !st.TurnRunning {
		t.Fatalf("build_module = %+v, want running build %s turn %s", st, b.ID, p.ID)
	}
	if p.Session != r.sid(studioKey) {
		t.Fatalf("prompt went to %s, want the studio thread %s", p.Session, r.sid(studioKey))
	}
	for _, want := range []string{"build_id: " + b.ID + "\n", "State: a NEW build started with this message.",
		"<studio_instructions>", "sent by one of the learner's own AI agents on their behalf (through Tangent's MCP server, build_module)",
		"<learner_request>\nBuild me a module about Q-TIDE-7 pools\n</learner_request>"} {
		if !strings.Contains(p.Text, want) {
			t.Fatalf("studio prompt lacks %q:\n%s", want, p.Text)
		}
	}
	rh := p.Metadata["rh"].(map[string]any)
	if rh["via"] != viaAgent || rh["question"] != "Build me a module about Q-TIDE-7 pools" {
		t.Fatalf("stored metadata %v", rh)
	}
	// The build lock holds for ask_tutor.
	if text, isErr := call(t, r.cs, "ask_tutor", map[string]any{"topic": "game-theory", "question": "Q"}); !isErr || !strings.Contains(text, "a module build is running") {
		t.Fatalf("ask_tutor during the build: %v %q", isErr, text)
	}
	storeTurn(r.f, p, "", "") // opencode has the user message of the run in progress
	g := r.getBuild(t, nil)
	if g.Status != "running" || g.BuildID != b.ID || !g.TurnRunning || g.TurnID != p.ID || g.Stage != "researching" ||
		*g.SpentUSD != 0 || *g.CapUSD != 5 || g.Pending != "Build me a module about Q-TIDE-7 pools" || !strings.Contains(g.Next, "get_build") {
		t.Fatalf("get_build = %+v", g)
	}
	if n := len(r.f.Prompts()); n != 1 {
		t.Fatalf("%d prompts, want 1", n)
	}
}

// With wait_seconds: the turn ends with the build open and the builder asking something —
// awaiting_reply with its reply; the next build_module answers it in the SAME build.
func TestMCPBuildModuleWaitRelaysTheBuildersQuestion(t *testing.T) {
	r := newBuildRig(t, nil)
	done := r.buildAsync(t, map[string]any{"request": "Build me a module about tide pools", "wait_seconds": 20})
	waitFor(t, "the prompt", func() bool { return len(r.f.Prompts()) == 1 })
	p := r.f.Prompts()[0]
	b := r.active(t)
	r.f.push("session.text.delta", map[string]any{"sessionID": p.Session, "delta": "Q-ZONE: which "})
	r.f.push("session.text.delta", map[string]any{"sessionID": p.Session, "delta": "zone?"})
	storeTurn(r.f, p, "Q-ZONE: which zone?", "")
	r.br.setSpent(t, b.ID, "0.3100")
	ended := time.Now()
	r.f.push("session.execution.succeeded", map[string]any{"sessionID": p.Session})
	st := decodeBuild(t, recv(t, done))
	// The studio's post-turn build event settles it at once, not the buildSettle fallback.
	if el := time.Since(ended); el >= buildSettle/2 {
		t.Fatalf("returned %s after the turn ended (buildSettle %s)", el, buildSettle)
	}
	if st.Status != "awaiting_reply" || st.BuildID != b.ID || st.TurnID != p.ID || st.TurnRunning || st.Reply != "Q-ZONE: which zone?" ||
		*st.SpentUSD != 0.31 || !strings.Contains(st.Next, "build_module(request: <answer>)") {
		t.Fatalf("after the turn = %+v", st)
	}
	if len(st.Messages) != 1 || st.Messages[0].Question != "Build me a module about tide pools" || st.Messages[0].Via != viaAgent || st.Messages[0].Reply != "Q-ZONE: which zone?" {
		t.Fatalf("messages %+v", st.Messages)
	}
	// The answer continues the same build.
	st2 := decodeBuild(t, recv(t, r.buildAsync(t, map[string]any{"request": "The high zone"})))
	p2 := r.f.Prompts()[1]
	if st2.BuildID != b.ID || st2.TurnID != p2.ID || r.buildCount(t) != 1 || !strings.Contains(p2.Text, "continues with this message.") || !strings.Contains(p2.Text, "$0.31 spent so far") {
		t.Fatalf("second message: %+v build rows %d\n%s", st2, r.buildCount(t), p2.Text)
	}
}

// With wait_seconds: a build that publishes in the turn reports published with the module.
func TestMCPBuildModuleWaitReportsThePublishedModule(t *testing.T) {
	r := newBuildRig(t, nil)
	done := r.buildAsync(t, map[string]any{"request": "Build me a module about tide pools", "wait_seconds": 20})
	waitFor(t, "the prompt", func() bool { return len(r.f.Prompts()) == 1 })
	p := r.f.Prompts()[0]
	b := r.active(t)
	ctx := context.Background()
	if err := r.br.ledger.BindSlug(ctx, b.ID, "tide-pools"); err != nil {
		t.Fatal(err)
	}
	if err := r.a.moduleStore.Put(ctx, testUser, Module{Slug: "tide-pools", Title: "Tide Pools T-9", Status: "published", Lesson: json.RawMessage(`{"concepts":[]}`), BuildID: b.ID}); err != nil {
		t.Fatal(err)
	}
	if err := r.br.ledger.EndBuild(ctx, b.ID, "published", ""); err != nil {
		t.Fatal(err)
	}
	r.f.push("session.tool.input.started", map[string]any{"sessionID": p.Session, "id": "c1", "name": "tangent_builder_module_register"})
	r.f.push("session.tool.success", map[string]any{"sessionID": p.Session, "id": "c1"})
	storeTurn(r.f, p, "Published.", "")
	r.f.push("session.execution.succeeded", map[string]any{"sessionID": p.Session})
	st := decodeBuild(t, recv(t, done))
	if st.Status != "published" || st.Stage != "done" || st.Module == nil || st.Module.Slug != "tide-pools" || st.Module.Title != "Tide Pools T-9" || st.Slug != "tide-pools" || st.EndedAt == "" {
		t.Fatalf("published build = %+v", st)
	}
	for _, args := range []map[string]any{nil, {"build_id": b.ID}} {
		if g := r.getBuild(t, args); g.Status != "published" || g.Module == nil || g.Module.Title != "Tide Pools T-9" || g.TurnRunning {
			t.Fatalf("get_build(%v) = %+v", args, g)
		}
	}
	// No lock any more: ask_tutor's turn is admitted.
	if text, isErr := call(t, r.cs, "ask_tutor", map[string]any{"topic": "game-theory", "question": "Q", "wait_seconds": 1}); isErr {
		t.Fatalf("ask_tutor after the build published: %s", text)
	}
}

// With wait_seconds: a turn still running at the timeout is reported running; it keeps running.
func TestMCPBuildModuleWaitTimesOut(t *testing.T) {
	r := newBuildRig(t, nil)
	start := time.Now()
	st := decodeBuild(t, recv(t, r.buildAsync(t, map[string]any{"request": "Build me a module", "wait_seconds": 1})))
	if el := time.Since(start); el < time.Second || el > 5*time.Second {
		t.Fatalf("returned after %s, want ~1s", el)
	}
	if running, id := r.h.Running(studioKey); st.Status != "running" || !running || id != st.TurnID {
		t.Fatalf("timeout result %+v; turn running %v %s", st, running, id)
	}
}

// Every refusal is its own tool error, nothing reaches the agent and no build starts.
func TestMCPBuildModuleRefusals(t *testing.T) {
	closed := newChatGate(parseAllowedUsers(testUserB), func(context.Context) ([]string, error) { return []string{testUserB}, nil })
	closed.Check(context.Background())
	for _, c := range []struct {
		name   string
		guards func(*studioRig) tutorGuards
		setup  func(*testing.T, *buildRig)
		args   map[string]any
		want   string
		builds int // build rows afterwards
	}{
		{"studio turn already running", nil, func(t *testing.T, r *buildRig) { r.mustAsk(t, studioSlug, "Build me a module") },
			nil, "build_module refused: a studio turn is already running for the operator's build (build_module does not queue)", 1},
		{"another chat turn running", nil, func(t *testing.T, r *buildRig) { r.mustAsk(t, "game-theory", "Q") },
			nil, "build_module refused: the agent is still answering in another chat", 0},
		{"another user's build", nil, func(t *testing.T, r *buildRig) {
			resp, body := postJSONAs(t, testUserB, r.srv.URL+"/api/chat", map[string]any{"slug": studioSlug, "question": "mine", "context": map[string]any{}})
			if resp.StatusCode != http.StatusAccepted {
				t.Fatalf("user B's build: %d %s", resp.StatusCode, body)
			}
			// B's turn ended, B's build stays open (the lock); while B's turn runs the refusal is
			// "another chat".
			r.endTurn(t, topicKey{User: testUserB, Slug: studioSlug}, "succeeded")
		}, nil, "build_module refused: another module build (not the operator's) is running", 1},
		{"budget latch (guard)", nil, func(t *testing.T, r *buildRig) {
			r.br.proxy.latch.err = &budgetExceededError{CapUnits: 50000, SpentUnits: 50000}
		}, nil, "the LLM budget latch is set (Build budget of $5.00 reached", 0},
		{"budget latch (admission, stale guard)", func(r *studioRig) tutorGuards { return tutorGuards{gate: r.a.gate} }, func(t *testing.T, r *buildRig) {
			r.br.proxy.latch.err = &budgetExceededError{CapUnits: 50000, SpentUnits: 50000}
		}, nil, "build_module refused: a module build just reached its budget", 0},
		{"chat unavailable", func(*studioRig) tutorGuards { return tutorGuards{gate: closed} }, nil,
			nil, "the study chat is unavailable", 0},
		{"empty request", nil, nil, map[string]any{"request": "  "}, "request is empty", 0},
		{"request too long", nil, nil, map[string]any{"request": strings.Repeat("é", buildMaxRequest+1)}, fmt.Sprintf("request is %d characters; the limit is %d", buildMaxRequest+1, buildMaxRequest), 0},
		{"negative wait", nil, nil, map[string]any{"request": "x", "wait_seconds": -1}, "wait_seconds must be 0 or more", 0},
	} {
		t.Run(c.name, func(t *testing.T) {
			r := newBuildRig(t, c.guards)
			if c.setup != nil {
				c.setup(t, r)
			}
			n := len(r.f.Prompts())
			args := c.args
			if args == nil {
				args = map[string]any{"request": "Build me a module about tide pools"}
			}
			text, isErr := call(t, r.cs, "build_module", args)
			if !isErr || !strings.Contains(text, c.want) {
				t.Fatalf("%v %q, want an error containing %q", isErr, text, c.want)
			}
			if got := len(r.f.Prompts()); got != n {
				t.Fatalf("%d refused prompts reached opencode", got-n)
			}
			if got := r.buildCount(t); got != c.builds {
				t.Fatalf("%d build rows, want %d", got, c.builds)
			}
		})
	}
	// A request at the limit is accepted (the boundary).
	r := newBuildRig(t, nil)
	if text, isErr := call(t, r.cs, "build_module", map[string]any{"request": strings.Repeat("é", buildMaxRequest)}); isErr {
		t.Fatalf("request at the limit: %s", text)
	}
}

// Each studio refusal maps to its own message; an unknown error is not echoed.
func TestRefusedBuildWording(t *testing.T) {
	for _, c := range []struct {
		err  error
		want string
	}{
		{errBusy, errStudioTurnBusy.Error()},
		{errBuildLock, errOtherUserBuild.Error()},
		{errOtherTurns, "build_module refused: " + errOtherTurns.msg},
		{errBudgetStop, "build_module refused: " + errBudgetStop.msg},
		{errNoStudio, "build_module refused: " + errNoStudio.msg},
		{errNoPrices, "build_module refused: " + errNoPrices.msg},
		{errLedgerDown, "build_module refused: " + errLedgerDown.msg},
		{errors.New("dial tcp: SECRET-DETAIL"), "the chat agent could not take the message right now; try again in a moment"},
	} {
		if got := refusedBuild(c.err).Error(); got != c.want {
			t.Errorf("refusedBuild(%v) = %q, want %q", c.err, got, c.want)
		}
	}
}

// cancel_build is the studio's cancel: the turn is interrupted, the build ends cancelled, and the
// lock is released; with no build of the operator's running it is refused.
func TestMCPCancelBuild(t *testing.T) {
	r := newBuildRig(t, nil)
	if text, isErr := call(t, r.cs, "cancel_build", nil); !isErr || text != "cancel_build refused: no module build is running" {
		t.Fatalf("cancel with no build: %v %q", isErr, text)
	}
	st := decodeBuild(t, recv(t, r.buildAsync(t, map[string]any{"request": "Build me a module"})))
	text, isErr := call(t, r.cs, "cancel_build", nil)
	c := decodeBuild(t, askOut{text, isErr})
	if c.Status != "cancelled" || c.Stage != "cancelled" || c.BuildID != st.BuildID || c.Module != nil {
		t.Fatalf("cancel_build = %+v", c)
	}
	if ints := r.f.Interrupts(); len(ints) != 1 || ints[0] != r.sid(studioKey) {
		t.Fatalf("interrupts %v, want the studio thread's run", ints)
	}
	if got, _ := r.br.ledger.Build(context.Background(), st.BuildID); got.Status != "cancelled" {
		t.Fatalf("ledger status %s", got.Status)
	}
	r.endTurn(t, studioKey, "interrupted")
	if text, isErr := call(t, r.cs, "cancel_build", nil); !isErr || text != "cancel_build refused: no module build is running" {
		t.Fatalf("second cancel: %v %q", isErr, text)
	}
	// Another user's build is not the operator's to cancel.
	resp, body := postJSONAs(t, testUserB, r.srv.URL+"/api/chat", map[string]any{"slug": studioSlug, "question": "mine", "context": map[string]any{}})
	if resp.StatusCode != http.StatusAccepted {
		t.Fatalf("user B's build: %d %s", resp.StatusCode, body)
	}
	if text, isErr := call(t, r.cs, "cancel_build", nil); !isErr || text != "cancel_build refused: the running build is not yours" {
		t.Fatalf("cancel of another user's build: %v %q", isErr, text)
	}
}

// get_build: none before any build; a malformed or foreign build_id is refused; another user's
// running build shows as other_build_running, never as the operator's.
func TestMCPGetBuild(t *testing.T) {
	r := newBuildRig(t, nil)
	if g := r.getBuild(t, nil); g.Status != "none" || g.BuildID != "" || g.OtherBuildRunning {
		t.Fatalf("no build: %+v", g)
	}
	for _, c := range []struct{ id, want string }{
		{"not-a-uuid", `build_id "not-a-uuid" is not a build id`},
		{"00000000-0000-4000-8000-000000000000", `unknown build_id "00000000-0000-4000-8000-000000000000"`},
	} {
		if text, isErr := call(t, r.cs, "get_build", map[string]any{"build_id": c.id}); !isErr || !strings.Contains(text, c.want) {
			t.Fatalf("get_build(%s): %v %q", c.id, isErr, text)
		}
	}
	resp, body := postJSONAs(t, testUserB, r.srv.URL+"/api/chat", map[string]any{"slug": studioSlug, "question": "mine", "context": map[string]any{}})
	if resp.StatusCode != http.StatusAccepted {
		t.Fatalf("user B's build: %d %s", resp.StatusCode, body)
	}
	if g := r.getBuild(t, nil); g.Status != "none" || !g.OtherBuildRunning {
		t.Fatalf("with another user's build: %+v", g)
	}
	other := r.active(t)
	if text, isErr := call(t, r.cs, "get_build", map[string]any{"build_id": other.ID}); !isErr || !strings.Contains(text, "unknown build_id") {
		t.Fatalf("get_build(another user's build): %v %q", isErr, text)
	}
	// get_build spends nothing: no prompt reached the agent from these calls.
	if n := len(r.f.Prompts()); n != 1 {
		t.Fatalf("%d prompts, want only user B's", n)
	}
}

// The build tools need the studio with its ledger, on top of what ask_tutor needs.
func TestMCPBuildToolsNeedTheStudio(t *testing.T) {
	r := newStudioRig(t, time.Minute, time.Minute)
	path := filepath.Join(t.TempDir(), "study-index.json")
	if err := os.WriteFile(path, []byte(fixtureIndex), 0o644); err != nil {
		t.Fatal(err)
	}
	cfg := config{Listen: ":8080", LLMListen: ":8090", MCPListen: ":8092", StudyIndex: path, MCPToken: mcpTestToken, LegacyThreadsUser: testUser}
	noLedger := &studio{h: r.h}
	for _, c := range []struct {
		name  string
		st    *studio
		owner string
		want  bool
	}{{"no studio", nil, testUser, false}, {"studio without ledger", noLedger, testUser, false}, {"no owner", r.a.studio, "", false}, {"studio", r.a.studio, testUser, true}} {
		cfg := cfg
		cfg.LegacyThreadsUser = c.owner
		s, err := mcpServerFor(cfg, r.h, r.a.tutorGuards(), nil, c.st, nil)
		if err != nil {
			t.Fatal(err)
		}
		hs := httptest.NewServer(s.Handler)
		names := toolNames(t, mcpClient(t, hs.URL))
		hs.Close()
		for _, tool := range []string{"build_module", "get_build", "cancel_build", "recover_build"} {
			if got := strings.Contains(names, tool); got != c.want {
				t.Errorf("%s: %s listed %v, want %v (%s)", c.name, tool, got, c.want, names)
			}
		}
	}
}

// The MCP listener's write timeout covers build_module's longest call.
func TestMCPWriteTimeoutCoversBuildModule(t *testing.T) {
	if longest := buildStartTimeout + buildMaxWait + buildSettle + buildReadTimeout; mcpWriteTimeout <= longest {
		t.Fatalf("write timeout %s <= build_module's longest call %s", mcpWriteTimeout, longest)
	}
}
