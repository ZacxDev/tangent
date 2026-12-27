package main

// ask_tutor: the MCP server's ONE write tool. The operator's other agents ask the study-chat tutor
// a follow-up question on the operator's behalf. The turn runs in the operator's OWN thread for the
// topic — hub.StartTurn(owner, …), the same (user, slug) session the sidebar shows — so the
// exchange appears there and in get_conversation, marked via=agent (ChatRequest.Via).
//
// It spends the operator's LLM budget like any chat turn, so it refuses rather than queues:
// a busy thread, a closed chat gate or a disconnected agent, a running module build (whose proxy
// calls would be billed to the build), and a tripped budget latch are each their own tool error.
//
// With concept_id, the question carries the StudyContext the app sends when the learner asks from
// that concept's "How it works" screen (study-context.js lessonContext), built here from the study
// index; BuildPrompt itself is shared with the web chat, not forked.

import (
	"context"
	"errors"
	"fmt"
	"log"
	"regexp"
	"strings"
	"sync"
	"time"
	"unicode/utf8"

	"github.com/modelcontextprotocol/go-sdk/mcp"
)

const (
	askMaxQuestion = 2000 // characters
	askDefaultWait = 120 * time.Second
	askMaxWait     = 600 * time.Second
)

var (
	errTutorBusy     = errors.New("the operator's thread on this topic already has a turn running (ask_tutor does not queue). Wait for it to finish — get_conversation shows it as `pending` — then ask again")
	errTutorBuilding = errors.New("a module build is running on this Tangent instance, and the study chat is paused until it ends (its model calls would be billed to the build). Try again later")
)

// tutorGuards are the instance-wide conditions a turn needs, read at call time.
type tutorGuards struct {
	gate     *chatGate                               // nil: chat closed
	building func(ctx context.Context) (bool, error) // nil: no build ledger on this instance
	latched  func() error                            // nil: no LLM proxy; non-nil error: the budget latch is set
}

// tutorGuards wires the app's chat gate, build ledger and LLM proxy latch into ask_tutor.
func (a *app) tutorGuards() tutorGuards {
	g := tutorGuards{gate: a.gate}
	if l := a.ledger; l != nil {
		g.building = func(ctx context.Context) (bool, error) {
			b, err := l.ActiveBuild(ctx)
			return b != nil, err
		}
	}
	if p := a.llm; p != nil {
		g.latched = func() error {
			if be := p.budgetLatched(); be != nil {
				return be
			}
			return nil
		}
	}
	return g
}

// tutor asks one question in the operator's thread and waits up to wait for the answer.
type tutor interface {
	Ask(ctx context.Context, req ChatRequest, wait time.Duration) (askResult, error)
}

type askResult struct {
	Status  string   `json:"status"` // done | running
	Topic   string   `json:"topic"`
	TurnID  string   `json:"turn_id"`
	Answer  string   `json:"answer,omitempty"`
	Sources []string `json:"sources,omitempty"`
	Next    string   `json:"next,omitempty"`
}

type ownerTutor struct {
	h      *hub
	owner  string
	guards tutorGuards
}

// chatReady: the instance-wide reasons no turn of the owner's can run now (ask_tutor and
// build_module alike), each with its own message.
func (g tutorGuards) chatReady(h *hub, owner string) error {
	if ok, why := g.gate.Permits(owner); !ok {
		return fmt.Errorf("the study chat is unavailable: %s", why)
	}
	if !h.connected.Load() {
		return errors.New("the study chat is unavailable: the chat agent (opencode) is not connected")
	}
	if g.latched != nil {
		if err := g.latched(); err != nil {
			return fmt.Errorf("the study chat is refused: the LLM budget latch is set (%v). The operator must clear it in the app first", err)
		}
	}
	return nil
}

// ready: every reason a turn cannot run now, each with its own message.
func (o ownerTutor) ready(ctx context.Context) error {
	if err := o.guards.chatReady(o.h, o.owner); err != nil {
		return err
	}
	if o.guards.building != nil {
		cctx, cancel := context.WithTimeout(ctx, 10*time.Second)
		building, err := o.guards.building(cctx)
		cancel()
		if err != nil {
			log.Printf("mcp ask_tutor: build ledger unreadable: %v", err)
			return errors.New("the study chat is unavailable: could not check whether a module build is running")
		}
		if building {
			return errTutorBuilding
		}
	}
	return nil
}

func (o ownerTutor) Ask(ctx context.Context, req ChatRequest, wait time.Duration) (askResult, error) {
	if err := o.ready(ctx); err != nil {
		return askResult{}, err
	}
	k := topicKey{User: o.owner, Slug: req.Slug}
	// Subscribe BEFORE the turn starts so none of its events is missed.
	ch, _, _, _, unsubscribe := o.h.Subscribe(k)
	defer unsubscribe()
	sink := collectEvents(ch)

	sctx, cancel := context.WithTimeout(ctx, 30*time.Second)
	id, err := o.h.StartTurn(sctx, o.owner, req)
	cancel()
	switch {
	case errors.Is(err, errBusy): // a turn (the app's, an agent's, or one adopted after a restart) is running
		return askResult{}, errTutorBusy
	case errors.Is(err, errBuildLock): // a build started after ready() looked (the hub's admission is the lock)
		return askResult{}, errTutorBuilding
	case errors.Is(err, errBudgetStop):
		return askResult{}, fmt.Errorf("the study chat is refused: %v", err)
	case errors.Is(err, errNoClaims):
		return askResult{}, err
	case err != nil:
		log.Printf("mcp ask_tutor %s: %v", req.Slug, err)
		return askResult{}, errors.New("the chat agent could not take the question right now; try again in a moment")
	}
	running := askResult{Status: "running", Topic: req.Slug, TurnID: id,
		Next: fmt.Sprintf("the tutor is still answering; call get_conversation(%q) later — the turn is `pending` until it finishes, then its answer is the last turn", req.Slug)}

	timer := time.NewTimer(wait)
	defer timer.Stop()
	for {
		events, gone := sink.snapshot()
		var done *browserEvent
		var answer strings.Builder
		var sources []string
		for i := range events {
			ev := events[i]
			if ev.Turn != id {
				continue
			}
			switch ev.Type {
			case "delta":
				answer.WriteString(ev.Text)
			case "source":
				sources = appendUnique(sources, ev.URL)
			case "done":
				done = &ev
			}
		}
		if done != nil {
			return o.finished(ctx, k, id, *done, answer.String(), sources)
		}
		if gone {
			return running, nil // dropped by the hub: the turn goes on; get_conversation has it
		}
		select {
		case <-sink.notify:
		case <-timer.C:
			return running, nil
		case <-ctx.Done():
			return askResult{}, ctx.Err()
		}
	}
}

// eventSink drains one hub subscription continuously (so the hub never drops it as a slow
// subscriber) and keeps every event for a waiter: ask_tutor and build_module.
type eventSink struct {
	mu     sync.Mutex
	events []browserEvent
	closed bool
	notify chan struct{} // a buffered wake-up after each event and when the subscription closes
}

func collectEvents(ch chan browserEvent) *eventSink {
	s := &eventSink{notify: make(chan struct{}, 1)}
	wake := func() {
		select {
		case s.notify <- struct{}{}:
		default:
		}
	}
	go func() {
		for ev := range ch {
			s.mu.Lock()
			s.events = append(s.events, ev)
			s.mu.Unlock()
			wake()
		}
		s.mu.Lock()
		s.closed = true
		s.mu.Unlock()
		wake()
	}()
	return s
}

// snapshot: the events so far (append-only, so the prefix is safe to read) and whether the hub
// closed the subscription.
func (s *eventSink) snapshot() ([]browserEvent, bool) {
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.events[:len(s.events):len(s.events)], s.closed
}

// finished shapes a turn that ended. Succeeded (or ended unseen, after a reconnect): the answer,
// from the stream — or, when the stream carried none, from the stored thread.
func (o ownerTutor) finished(ctx context.Context, k topicKey, id string, done browserEvent, answer string, sources []string) (askResult, error) {
	switch done.Outcome {
	case "succeeded", "ended":
	default:
		msg := done.Message
		if msg == "" {
			msg = "the run stopped"
		}
		return askResult{}, fmt.Errorf("the tutor's turn %s ended without an answer (%s): %s", id, done.Outcome, msg)
	}
	res := askResult{Status: "done", Topic: k.Slug, TurnID: id, Answer: answer, Sources: sources}
	if strings.TrimSpace(answer) == "" {
		cctx, cancel := context.WithTimeout(ctx, 15*time.Second)
		th, err := o.h.LoadThread(cctx, k)
		cancel()
		if err == nil {
			for _, t := range th.Turns {
				if t.ID == id {
					res.Answer, res.Sources = t.Answer, t.Sources
				}
			}
		}
	}
	return res, nil
}

// ── The study context of one concept, as the app sends it ───────────────────────────────────────

// lessonInline mirrors study-context.js plain(): the lesson's markdown-lite reduced to its words.
// (Glossary [[markers]] are already stripped by the exporter.)
var lessonInline = []struct {
	re  *regexp.Regexp
	rep string
}{
	{regexp.MustCompile(`\*\*(.+?)\*\*`), "$1"},
	{regexp.MustCompile(`\*(.+?)\*`), "$1"},
	{regexp.MustCompile("`([^`]+)`"), "$1"},
	{regexp.MustCompile(`\[([^\]]+)\]\([^)]+\)`), "$1"},
}

func lessonPlain(s string) string {
	for _, r := range lessonInline {
		s = r.re.ReplaceAllString(s, r.rep)
	}
	return s
}

var (
	reHSpace    = regexp.MustCompile(`[ \t]+`)
	reBlankRuns = regexp.MustCompile(`\n\s*\n+`)
)

// lessonClean mirrors study-context.js clean(): collapse runs of spaces and blank lines, trim, cap
// at max characters (JS slices UTF-16 units; the cap only bites past 6000).
func lessonClean(s string, max int) string {
	s = strings.TrimSpace(reBlankRuns.ReplaceAllString(reHSpace.ReplaceAllString(s, " "), "\n"))
	if utf8.RuneCountInString(s) > max {
		s = string([]rune(s)[:max])
	}
	return s
}

// conceptStudyContext is the StudyContext study-context.js reports on the concept's "How it works"
// (explain) screen: the concept's explanation and analogy as the screen text. The operator's
// check answers are not known here, so none are sent. With c == nil: the context the app sends
// when the topic is open but no lesson screen is (stepLabel "Lesson").
func conceptStudyContext(t *studyTopic, c *studyConcept) StudyContext {
	sc := StudyContext{Slug: t.Slug, TopicTitle: t.Title, LessonTitle: t.LessonTitle, ScreenKind: "intro", StepLabel: "Lesson"}
	if c == nil {
		return sc
	}
	ci := -1
	for i := range t.Concepts {
		if t.Concepts[i].ID == c.ID {
			ci = i
		}
	}
	if t.Scenario != nil {
		var parts []string
		for _, p := range []string{t.Scenario.Name, lessonPlain(t.Scenario.Setup)} {
			if p != "" {
				parts = append(parts, p)
			}
		}
		sc.Scenario = lessonClean(strings.Join(parts, ": "), 600)
	}
	var lines []string
	for _, e := range c.Explain {
		lines = append(lines, lessonPlain(e))
	}
	if c.Analogy != "" {
		lines = append(lines, "Analogy: "+lessonPlain(c.Analogy))
	}
	var kept []string
	for _, l := range lines {
		if l != "" {
			kept = append(kept, l)
		}
	}
	sc.ConceptIndex = &ci
	sc.ConceptTitle = c.Title
	sc.ScreenKind = "explain"
	sc.ScreenText = lessonClean(strings.Join(kept, "\n"), maxScreenText)
	sc.StepLabel = fmt.Sprintf("Idea %d · How it works", ci+1)
	return sc
}

// ── The tool ────────────────────────────────────────────────────────────────────────────────────

type askTutorIn struct {
	Topic       string `json:"topic" jsonschema:"exact topic or module slug, e.g. history-of-metallurgy (list_topics has them all), or a claim id from list_claims, e.g. bronze-alloy"`
	Question    string `json:"question" jsonschema:"the follow-up question, at most 2000 characters"`
	ConceptID   string `json:"concept_id,omitempty" jsonschema:"optional concept id in that topic's (or module's) lesson, e.g. hm-scale: the tutor then sees that concept's lesson screen, as when the operator asks from it in the app"`
	WaitSeconds int    `json:"wait_seconds,omitempty" jsonschema:"how long to wait for the answer, default 120, at most 600; on timeout the turn keeps running and get_conversation has the answer later"`
}

const askTutorDescription = `Ask the operator's study-chat tutor a follow-up question about a lesson, ON THE OPERATOR'S BEHALF. Use it when the operator (or your task) needs a concept explained further, applied, or checked — beyond what get_concept/get_report already say. The question runs as a turn in the operator's own "Ask About It" thread for the topic (shown in the app's sidebar and in get_conversation, marked as asked by an agent), and it SPENDS THE OPERATOR'S LLM BUDGET (the tutor may research the web): ask one focused question, not a batch.
topic: exact slug of a built-in topic OR one of the operator's published modules (the same thread the app's sidebar uses on that module's page). A claim id from list_claims (or its thread slug, claim--<id>) asks in that claim's own thread: the tutor gets the claim with its evidence and checks it, but cannot change it. concept_id (optional, not for claims): ground the question in that concept's lesson screen. Waits up to wait_seconds (default 120, max 600) and returns {status:"done", answer, sources, turn_id}; if the tutor is still working it returns {status:"running", turn_id} — the turn continues, and get_conversation(topic) shows the answer once it finishes (pending until then).
Refused with an error, never queued: a turn already running in that thread, the chat unavailable, a module build in progress, or the LLM budget latch set.`

// The topic may be a module: the app's sidebar chats on a module page in the (owner, module slug)
// thread (chat-panel.js takes the slug from study-context.js, i.e. the open topic, and POST
// /api/chat accepts any slug), so ask_tutor posts into that same thread.
func registerAskTutor(s *mcp.Server, lib library, tut tutor) {
	openWorld, notDestructive := true, false
	mcp.AddTool(s, &mcp.Tool{Name: "ask_tutor", Description: askTutorDescription,
		Annotations: &mcp.ToolAnnotations{Title: "Ask the study tutor (on the operator's behalf)", ReadOnlyHint: false, DestructiveHint: &notDestructive, IdempotentHint: false, OpenWorldHint: &openWorld}},
		func(ctx context.Context, _ *mcp.CallToolRequest, in askTutorIn) (*mcp.CallToolResult, any, error) {
			slug := strings.TrimSpace(in.Topic)
			t, err := lib.exact(ctx, slug)
			if err != nil {
				return nil, nil, err
			}
			var c *studyClaim
			if t == nil {
				_, c = lib.idx.claim(slug)
			}
			if t == nil && c == nil {
				return nil, nil, fmt.Errorf("unknown topic %q: ask_tutor takes an exact topic or module slug, or a claim id from list_claims. Close matches: %s", slug, closestIn(lib.all(lib.modulesOrLog(ctx, "ask_tutor", false)), slug, nil))
			}
			q := strings.TrimSpace(in.Question)
			if q == "" {
				return nil, nil, errors.New("question is empty")
			}
			if n := utf8.RuneCountInString(q); n > askMaxQuestion {
				return nil, nil, fmt.Errorf("question is %d characters; the limit is %d", n, askMaxQuestion)
			}
			var con *studyConcept
			if id := strings.TrimSpace(in.ConceptID); id != "" {
				if c != nil {
					return nil, nil, errors.New("concept_id does not apply to a claim: leave it out")
				}
				for i := range t.Concepts {
					if t.Concepts[i].ID == id {
						con = &t.Concepts[i]
					}
				}
				if con == nil {
					var have []string
					for _, x := range t.Concepts {
						have = append(have, x.ID)
					}
					return nil, nil, fmt.Errorf("unknown concept_id %q in topic %s. Its concept ids: %s", id, t.Slug, strings.Join(have, ", "))
				}
			}
			if in.WaitSeconds < 0 {
				return nil, nil, errors.New("wait_seconds must be 0 or more")
			}
			wait := time.Duration(in.WaitSeconds) * time.Second
			if wait == 0 {
				wait = askDefaultWait
			}
			if wait > askMaxWait {
				wait = askMaxWait
			}
			req := ChatRequest{Question: q, Via: viaAgent}
			if c != nil {
				req.Slug = claimThread(c.ID) // hub.StartTurn adds the claim
			} else {
				req.Slug, req.Context = t.Slug, conceptStudyContext(t, con)
			}
			if err := req.Validate(); err != nil {
				return nil, nil, err
			}
			res, err := tut.Ask(ctx, req, wait)
			if err != nil {
				return nil, nil, err
			}
			return compact(res), nil, nil
		})
}
