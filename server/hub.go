package main

// The hub owns the ONE subscription to opencode's event stream, turns it into the
// small event vocabulary the browser renders, and fans it out per topic. It also owns
// the turn deadline: opencode retries a provider 503 for ever (measured on
// v2.0.32), so every turn this server starts — and every run it finds already going
// after a restart — is interrupted once it outlives TURN_DEADLINE (a studio build turn:
// BUILD_DEADLINE, studio.go).

import (
	"context"
	"encoding/json"
	"errors"
	"log"
	"net/url"
	"strings"
	"sync"
	"sync/atomic"
	"time"
)

// browserEvent is one SSE event sent to the chat panel.
//
//	hello  {running, turn}         first event of every stream
//	status {turn, text:"running"}  the agent picked the turn up
//	delta  {turn, text}            answer text, in order
//	tool   {turn, id, name, phase:started|running|done|failed, label}
//	source {turn, url}             a page the agent read
//	done   {turn, outcome:succeeded|failed|interrupted|deadline|ended, message?}
//	build  {turn?, stage, spent_usd, cap_usd, message?}   studio thread only (studio.go)
//	module {turn?, slug, title}                           studio thread only: a module was published
type browserEvent struct {
	Type    string `json:"type"`
	Turn    string `json:"turn,omitempty"`
	Text    string `json:"text,omitempty"`
	ID      string `json:"id,omitempty"`
	Name    string `json:"name,omitempty"`
	Phase   string `json:"phase,omitempty"`
	Label   string `json:"label,omitempty"`
	URL     string `json:"url,omitempty"`
	Outcome string `json:"outcome,omitempty"`
	Message string `json:"message,omitempty"`
	Running bool   `json:"running,omitempty"`
	// build / module events (studio.go)
	Stage    string   `json:"stage,omitempty"`
	SpentUSD *float64 `json:"spent_usd,omitempty"`
	CapUSD   *float64 `json:"cap_usd,omitempty"`
	Slug     string   `json:"slug,omitempty"`
	Title    string   `json:"title,omitempty"`
}

type turn struct {
	id        string
	key       topicKey
	started   time.Time
	events    []browserEvent
	toolNames map[string]string
	timer     *time.Timer
	deadline  time.Duration
	buildID   string // a studio build turn: the module build it works on (studio.go); "" otherwise
}

// turnPlan is what admission decides for one turn: a build turn names its build and brings its
// own prompt (the studio prompt) and the events that open it.
type turnPlan struct {
	BuildID string
	Prompt  string         // "" = BuildPrompt(req)
	Events  []browserEvent // emitted right after the turn's status event
}

// buildHooks connect the hub to the module studio (studio.go). nil = no studio on this server.
type buildHooks struct {
	// admit runs for EVERY turn before it is registered, serialised with every other start
	// (startMu), so a check it makes cannot race another turn's start. An error refuses the turn.
	admit func(ctx context.Context, k topicKey, req ChatRequest) (turnPlan, error)
	// tool sees each tool event of a build turn; ended runs once a build turn is over (after
	// its done event went out).
	tool  func(k topicKey, buildID, name, phase string, input json.RawMessage)
	ended func(k topicKey, buildID, outcome string)
}

const reconcileEvery = 30 * time.Second

var errBusy = errors.New("the agent is still working on this topic's previous question")

type hub struct {
	oc            *opencodeClient
	deadline      time.Duration
	buildDeadline time.Duration // studio build turns (BUILD_DEADLINE)
	workspace     string
	build         *buildHooks
	claims        *claimBook // claim chats (claim_chat.go); nil = no study index: they are refused
	startMu       sync.Mutex // serialises turn admission + registration (StartTurn)

	// legacyOwner is the user who owns the threads created before accounts existed (one opencode
	// session per TOPIC, sessionIDFor(slug)); every other user's thread is userSessionID(user, slug).
	legacyOwner string

	mu        sync.Mutex
	bySession map[string]topicKey // opencode session id -> (user, topic)
	turns     map[topicKey]*turn  // (user, topic) -> running turn
	orphans   map[string]*time.Timer
	subs      map[topicKey]map[chan browserEvent]struct{}

	connected atomic.Bool
}

func newHub(oc *opencodeClient, deadline time.Duration, workspace, legacyOwner string) *hub {
	return &hub{
		oc: oc, deadline: deadline, buildDeadline: deadline, workspace: workspace, legacyOwner: legacyOwner,
		bySession: map[string]topicKey{},
		turns:     map[topicKey]*turn{},
		orphans:   map[string]*time.Timer{},
		subs:      map[topicKey]map[chan browserEvent]struct{}{},
	}
}

// sid is the opencode session of one user's thread on one topic.
func (h *hub) sid(k topicKey) string {
	if h.legacyOwner != "" && k.User == h.legacyOwner {
		return sessionIDFor(k.Slug)
	}
	return userSessionID(k.User, k.Slug)
}

func (h *hub) trackLocked(k topicKey) string {
	sid := h.sid(k)
	h.bySession[sid] = k
	return sid
}

// StartTurn posts one question to the user's thread on the topic. The turn is registered before
// the prompt is posted so no event of it can arrive unclaimed. Admission (busy thread, then the
// build hooks' admit) and registration run under startMu, so no two starts interleave.
//
// A claim's thread gets its prompt from the study index (claim_chat.go), whatever study context the
// request carries; without the claim there is no turn.
func (h *hub) StartTurn(ctx context.Context, user string, req ChatRequest) (string, error) {
	prompt := ""
	if isClaimThread(req.Slug) {
		p, err := h.claims.claimPrompt(req)
		if err != nil {
			return "", err
		}
		prompt, req.Context = p, StudyContext{}
	}
	k := topicKey{User: user, Slug: req.Slug}
	msgID := newMessageID()
	h.startMu.Lock()
	h.mu.Lock()
	sid := h.trackLocked(k)
	busy := h.turns[k] != nil || h.orphans[sid] != nil
	h.mu.Unlock()
	if busy {
		h.startMu.Unlock()
		return "", errBusy
	}
	var plan turnPlan
	if h.build != nil && h.build.admit != nil {
		p, err := h.build.admit(ctx, k, req)
		if err != nil {
			h.mu.Lock()
			h.forgetLocked(k)
			h.mu.Unlock()
			h.startMu.Unlock()
			return "", err
		}
		plan = p
	}
	t := &turn{id: msgID, key: k, started: time.Now(), toolNames: map[string]string{}, deadline: h.deadline, buildID: plan.BuildID}
	if plan.BuildID != "" {
		t.deadline = h.buildDeadline
	}
	h.mu.Lock()
	h.turns[k] = t
	h.mu.Unlock()
	h.startMu.Unlock()
	// Announced before the prompt is posted, so it precedes every event of the run.
	h.emit(k, browserEvent{Type: "status", Turn: msgID, Text: "running"})
	for _, ev := range plan.Events {
		h.emit(k, ev)
	}
	if plan.Prompt != "" {
		prompt = plan.Prompt
	} else if prompt == "" {
		prompt = BuildPrompt(req)
	}

	fail := func(err error) (string, error) {
		log.Printf("chat %s: the prompt was not accepted: %v", k, err)
		h.finish(k, msgID, browserEvent{Type: "done", Outcome: "failed", Message: msgNotTaken})
		return "", err
	}
	if err := h.oc.EnsureSession(ctx, sid, req.Slug, h.workspace); err != nil {
		return fail(err)
	}
	// The deadline is armed BEFORE the prompt is posted: from here on opencode may
	// hold the run, so it must never be left untimed.
	h.mu.Lock()
	t.timer = time.AfterFunc(t.deadline, func() { h.expire(k, msgID) })
	h.mu.Unlock()
	if err := h.oc.Prompt(ctx, sid, msgID, prompt, promptMetadata(req)); err != nil {
		var se *statusError
		if errors.As(err, &se) {
			return fail(err) // opencode answered and refused: there is no run
		}
		// No answer (the request context expired, the connection broke): opencode may
		// well have the prompt and be running it. Keep the turn — busy, under its
		// deadline — until an execution.* event or reconcile says the run ended.
		log.Printf("chat %s: prompt outcome unknown (%v); keeping the turn under its deadline", k, err)
	}
	return msgID, nil
}

// expire enforces the deadline: interrupt the run, and end the turn ourselves even if
// opencode never reports the interruption.
func (h *hub) expire(k topicKey, turnID string) {
	h.mu.Lock()
	t := h.turns[k]
	if t == nil || t.id != turnID {
		h.mu.Unlock()
		return
	}
	limit := t.deadline
	h.mu.Unlock()
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	err := h.oc.Interrupt(ctx, h.sid(k))
	cancel()
	if err != nil {
		// NOT finished: the run may still be going. Stay busy and try again.
		log.Printf("deadline interrupt %s failed (retrying in %s): %v", k, h.retryEvery(), err)
		h.mu.Lock()
		if cur := h.turns[k]; cur != nil && cur.id == turnID {
			cur.timer = time.AfterFunc(h.retryEvery(), func() { h.expire(k, turnID) })
		}
		h.mu.Unlock()
		return
	}
	h.finish(k, turnID, browserEvent{Type: "done", Outcome: "deadline", Message: "Stopped: the agent hit the " + limit.String() + " turn limit and was interrupted."})
}

// retryEvery is how soon a failed deadline interrupt is tried again.
func (h *hub) retryEvery() time.Duration {
	if h.deadline < 30*time.Second {
		return h.deadline
	}
	return 30 * time.Second
}

// Generic texts for the browser; the detail (which can carry provider or opencode
// error text) goes to the server log only.
const (
	msgNotTaken  = "The agent could not take the question right now. Try again in a moment."
	msgRunFailed = "The agent ran into an error and stopped."
)

// forgetLocked drops a thread's bookkeeping once nothing refers to it: no subscriber,
// no turn, no adopted run.
func (h *hub) forgetLocked(k topicKey) {
	sid := h.sid(k)
	if len(h.subs[k]) == 0 && h.turns[k] == nil && h.orphans[sid] == nil {
		delete(h.subs, k)
		delete(h.bySession, sid)
	}
}

func (h *hub) finish(k topicKey, turnID string, ev browserEvent) {
	h.mu.Lock()
	t := h.turns[k]
	if t == nil || (turnID != "" && t.id != turnID) {
		h.mu.Unlock()
		return
	}
	if t.timer != nil {
		t.timer.Stop()
	}
	delete(h.turns, k)
	ev.Turn = t.id
	h.broadcastLocked(k, ev)
	h.forgetLocked(k)
	h.mu.Unlock()
	if t.buildID != "" && h.build != nil && h.build.ended != nil {
		h.build.ended(k, t.buildID, ev.Outcome)
	}
}

// busyBesides reports whether any turn or adopted run other than k's is in progress.
func (h *hub) busyBesides(k topicKey) bool {
	h.mu.Lock()
	defer h.mu.Unlock()
	for other := range h.turns {
		if other != k {
			return true
		}
	}
	sid := h.sid(k)
	for o := range h.orphans {
		if o != sid {
			return true
		}
	}
	return false
}

// keyForBuild finds the running turn that works on the build.
func (h *hub) keyForBuild(buildID string) (topicKey, bool) {
	h.mu.Lock()
	defer h.mu.Unlock()
	for k, t := range h.turns {
		if t.buildID == buildID {
			return k, true
		}
	}
	return topicKey{}, false
}

// buildOf is the build the running turn turnID on k works on ("" when that turn is not running or
// is not a build turn).
func (h *hub) buildOf(k topicKey, turnID string) string {
	h.mu.Lock()
	defer h.mu.Unlock()
	if t := h.turns[k]; t != nil && t.id == turnID {
		return t.buildID
	}
	return ""
}

// emitTo sends an event on k's thread (stored with its running turn, if any, for replay).
func (h *hub) emitTo(k topicKey, ev browserEvent) { h.emit(k, ev) }

// Stop interrupts the user's run on the topic, whichever of their tabs started it.
func (h *hub) Stop(ctx context.Context, k topicKey) error {
	return h.oc.Interrupt(ctx, h.sid(k))
}

func (h *hub) emit(k topicKey, ev browserEvent) {
	h.mu.Lock()
	defer h.mu.Unlock()
	if t := h.turns[k]; t != nil {
		if ev.Turn == "" {
			ev.Turn = t.id
		}
		t.events = append(t.events, ev)
	}
	h.broadcastLocked(k, ev)
}

func (h *hub) broadcastLocked(k topicKey, ev browserEvent) {
	for ch := range h.subs[k] {
		select {
		case ch <- ev:
		default:
			// A subscriber that cannot keep up is dropped; its browser reconnects and
			// gets the running turn replayed from t.events.
			delete(h.subs[k], ch)
			close(ch)
		}
	}
	if len(h.subs[k]) == 0 {
		delete(h.subs, k)
	}
}

// Subscribe returns a channel of the thread's events, plus the running turn's events so
// far (so a reopened tab catches up), and whether a run is in progress.
func (h *hub) Subscribe(k topicKey) (ch chan browserEvent, replay []browserEvent, running bool, turnID string, cancel func()) {
	ch = make(chan browserEvent, 512)
	h.mu.Lock()
	sid := h.trackLocked(k)
	if h.subs[k] == nil {
		h.subs[k] = map[chan browserEvent]struct{}{}
	}
	h.subs[k][ch] = struct{}{}
	if t := h.turns[k]; t != nil {
		replay = append(replay, t.events...)
		running, turnID = true, t.id
	} else if h.orphans[sid] != nil {
		running = true
	}
	h.mu.Unlock()
	cancel = func() {
		h.mu.Lock()
		if _, ok := h.subs[k][ch]; ok {
			delete(h.subs[k], ch)
			close(ch)
		}
		h.forgetLocked(k)
		h.mu.Unlock()
	}
	return ch, replay, running, turnID, cancel
}

func (h *hub) Running(k topicKey) (bool, string) {
	h.mu.Lock()
	defer h.mu.Unlock()
	if t := h.turns[k]; t != nil {
		return true, t.id
	}
	return h.orphans[h.sid(k)] != nil, ""
}

// Run keeps the event subscription alive until ctx ends.
func (h *hub) Run(ctx context.Context) {
	// Reconcile on a timer too, not only on (re)connect: a missed execution.* event
	// (or a prompt whose outcome was unknown) is then settled within a minute.
	go func() {
		tick := time.NewTicker(reconcileEvery)
		defer tick.Stop()
		for {
			select {
			case <-ctx.Done():
				return
			case <-tick.C:
				if h.connected.Load() {
					h.reconcile(ctx)
				}
			}
		}
	}()
	backoff := time.Second
	for ctx.Err() == nil {
		err := h.oc.Events(ctx, func() {
			h.connected.Store(true)
			backoff = time.Second
			go h.reconcile(ctx)
		}, h.handle)
		h.connected.Store(false)
		if ctx.Err() != nil {
			return
		}
		log.Printf("opencode event stream: %v (reconnecting in %s)", err, backoff)
		select {
		case <-ctx.Done():
			return
		case <-time.After(backoff):
		}
		if backoff < 10*time.Second {
			backoff *= 2
		}
	}
}

// reconcile runs on every (re)connect: a turn we think is running but opencode does not
// ended while we could not see it; a run opencode has that we do not know (we
// restarted) is adopted with a fresh deadline so it cannot run for ever.
func (h *hub) reconcile(ctx context.Context) {
	cctx, cancel := context.WithTimeout(ctx, 10*time.Second)
	active, err := h.oc.Active(cctx)
	cancel()
	if err != nil {
		log.Printf("reconcile: %v", err)
		return
	}
	h.mu.Lock()
	var ended []*turn
	for k, t := range h.turns {
		if !active[h.sid(k)] && time.Since(t.started) > 5*time.Second {
			ended = append(ended, t)
		}
	}
	for sid := range active {
		k, known := h.bySession[sid]
		if (known && h.turns[k] != nil) || h.orphans[sid] != nil {
			continue
		}
		id := sid
		h.orphans[id] = time.AfterFunc(h.deadline, func() { h.expireOrphan(id) })
	}
	// An adopted run opencode no longer has ended unseen: free its thread now rather
	// than leaving it busy (409) until its deadline.
	for sid, timer := range h.orphans {
		if active[sid] {
			continue
		}
		timer.Stop()
		delete(h.orphans, sid)
		if k, known := h.bySession[sid]; known {
			h.broadcastLocked(k, browserEvent{Type: "done", Outcome: "ended"})
			h.forgetLocked(k)
		}
	}
	h.mu.Unlock()
	for _, t := range ended {
		h.finish(t.key, t.id, browserEvent{Type: "done", Outcome: "ended"})
	}
}

func (h *hub) expireOrphan(sid string) {
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err := h.oc.Interrupt(ctx, sid); err != nil {
		log.Printf("deadline interrupt (adopted run %s) failed (retrying in %s): %v", sid, h.retryEvery(), err)
		h.mu.Lock()
		if h.orphans[sid] != nil {
			h.orphans[sid] = time.AfterFunc(h.retryEvery(), func() { h.expireOrphan(sid) })
		}
		h.mu.Unlock()
		return
	}
	h.mu.Lock()
	delete(h.orphans, sid)
	if k, known := h.bySession[sid]; known {
		h.broadcastLocked(k, browserEvent{Type: "done", Outcome: "deadline", Message: "Stopped: the run outlived the turn limit."})
		h.forgetLocked(k)
	}
	h.mu.Unlock()
}

// handle translates one opencode event. Events of sessions this server never mapped to
// a thread are ignored.
func (h *hub) handle(e ocEvent) {
	sid := e.sessionID()
	if sid == "" {
		return
	}
	h.mu.Lock()
	k, known := h.bySession[sid]
	t := h.turns[k]
	orphan := h.orphans[sid]
	h.mu.Unlock()
	switch e.Type {
	case "session.execution.succeeded", "session.execution.failed", "session.execution.interrupted":
		outcome := strings.TrimPrefix(e.Type, "session.execution.")
		if orphan != nil {
			orphan.Stop()
			h.mu.Lock()
			delete(h.orphans, sid)
			if known {
				h.broadcastLocked(k, browserEvent{Type: "done", Outcome: outcome})
				h.forgetLocked(k)
			}
			h.mu.Unlock()
		}
		if known && t != nil {
			msg := ""
			if outcome == "failed" {
				msg = msgRunFailed
				log.Printf("run %s failed: %s", k, errorText(e.Data))
			}
			h.finish(k, t.id, browserEvent{Type: "done", Outcome: outcome, Message: msg})
		}
		return
	}
	if !known {
		return
	}
	var d struct {
		ID    string          `json:"id"`
		Name  string          `json:"name"`
		Delta string          `json:"delta"`
		Input json.RawMessage `json:"input"`
	}
	_ = json.Unmarshal(e.Data, &d)
	switch e.Type {
	case "session.text.delta":
		if d.Delta != "" {
			h.emit(k, browserEvent{Type: "delta", Text: d.Delta})
		}
	case "session.tool.input.started":
		h.mu.Lock()
		if t != nil {
			t.toolNames[d.ID] = d.Name
		}
		h.mu.Unlock()
		h.emit(k, browserEvent{Type: "tool", ID: d.ID, Name: d.Name, Phase: "started", Label: toolLabel(d.Name, nil)})
		h.buildTool(k, t, d.Name, "started", nil)
	case "session.tool.called":
		name := h.toolName(t, d.ID, d.Name)
		h.emit(k, browserEvent{Type: "tool", ID: d.ID, Name: name, Phase: "running", Label: toolLabel(name, d.Input)})
		h.buildTool(k, t, name, "running", d.Input)
		if u := fetchedURL(name, d.Input); u != "" {
			h.mu.Lock()
			if t != nil {
				t.toolNames["url:"+d.ID] = u
			}
			h.mu.Unlock()
		}
	case "session.tool.success", "session.tool.failed":
		name := h.toolName(t, d.ID, d.Name)
		phase := "done"
		if e.Type == "session.tool.failed" {
			phase = "failed"
		}
		h.emit(k, browserEvent{Type: "tool", ID: d.ID, Name: name, Phase: phase})
		h.buildTool(k, t, name, phase, nil)
		// A page is a source only once it was actually read.
		if phase == "done" {
			if u := h.toolName(t, "url:"+d.ID, ""); u != "" {
				h.emit(k, browserEvent{Type: "source", URL: u})
			}
		}
	}
}

// buildTool hands a build turn's tool event to the studio (studio.go).
func (h *hub) buildTool(k topicKey, t *turn, name, phase string, input json.RawMessage) {
	if t == nil || t.buildID == "" || h.build == nil || h.build.tool == nil {
		return
	}
	h.build.tool(k, t.buildID, name, phase, input)
}

func (h *hub) toolName(t *turn, id, fallback string) string {
	if fallback != "" {
		return fallback
	}
	h.mu.Lock()
	defer h.mu.Unlock()
	if t != nil {
		return t.toolNames[id]
	}
	return ""
}

func errorText(raw json.RawMessage) string {
	var d struct {
		Error json.RawMessage `json:"error"`
	}
	if json.Unmarshal(raw, &d) != nil || len(d.Error) == 0 || string(d.Error) == "null" {
		return ""
	}
	var s string
	if json.Unmarshal(d.Error, &s) == nil {
		return trimTo(s, 300)
	}
	var m struct {
		Message string `json:"message"`
		Data    struct {
			Message string `json:"message"`
		} `json:"data"`
	}
	_ = json.Unmarshal(d.Error, &m)
	if m.Message != "" {
		return trimTo(m.Message, 300)
	}
	return trimTo(m.Data.Message, 300)
}

func trimTo(s string, n int) string {
	s = strings.Join(strings.Fields(s), " ")
	if len(s) > n {
		return s[:n] + "…"
	}
	return s
}

func inputField(raw json.RawMessage, keys ...string) string {
	var m map[string]any
	if json.Unmarshal(raw, &m) != nil {
		return ""
	}
	for _, k := range keys {
		if s, ok := m[k].(string); ok && s != "" {
			return s
		}
	}
	return ""
}

func fetchedURL(name string, input json.RawMessage) string {
	if name != "webfetch" {
		return ""
	}
	u := inputField(input, "url")
	p, err := url.Parse(u)
	if err != nil || (p.Scheme != "http" && p.Scheme != "https") {
		return ""
	}
	return u
}

// toolLabel is the compact, human activity line for one tool step.
func toolLabel(name string, input json.RawMessage) string {
	switch name {
	case "websearch":
		if q := inputField(input, "query"); q != "" {
			return "Searching the web: " + trimTo(q, 120)
		}
		return "Searching the web…"
	case "webfetch":
		if u := inputField(input, "url"); u != "" {
			return "Reading " + trimTo(u, 120)
		}
		return "Reading a web page…"
	case "shell", "bash":
		c := inputField(input, "command")
		if c == "" {
			return "Running code…"
		}
		if strings.Contains(c, "python") {
			return "Running Python: " + trimTo(c, 100)
		}
		return "Running: " + trimTo(c, 100)
	case "read":
		if p := inputField(input, "filePath", "path", "file"); p != "" {
			return "Reading " + trimTo(p, 120)
		}
		return "Reading a file…"
	case "grep", "glob", "list":
		if p := inputField(input, "pattern", "path"); p != "" {
			return "Searching files: " + trimTo(p, 100)
		}
		return "Searching files…"
	case "write", "edit", "patch":
		if p := inputField(input, "filePath", "path"); p != "" {
			return "Writing " + trimTo(p, 120)
		}
		return "Writing a file…"
	case "task", "agent":
		return "Delegating to a sub-agent…"
	case "":
		return "Working…"
	}
	if tool, ok := builderTool(name); ok {
		switch tool {
		case "fetch_source":
			if u := inputField(input, "url"); u != "" {
				return "Fetching a source: " + trimTo(u, 120)
			}
			return "Fetching a source…"
		case "module_scaffold":
			if s := inputField(input, "slug"); s != "" {
				return "Starting the module: " + trimTo(s, 64)
			}
			return "Starting the module…"
		case "module_validate":
			return "Checking the module against the rules…"
		case "module_check_sources":
			return "Checking every source and quote…"
		case "module_review":
			return "Independent review of the module…"
		case "module_register":
			return "Publishing the module…"
		case "module_export_base":
			return "Exporting the module…"
		}
	}
	return "Using " + name + "…"
}
