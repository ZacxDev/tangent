package main

// The module studio (claudedocs/module-builder-design.md, phase P5): "build me a module about X"
// from the app's chat.
//
// The studio is a reserved chat thread, slug `studio` (never a topic: reservedModuleSlugs and the
// validator's RESERVED_SLUGS both hold it). Every turn in it is a BUILD turn:
//
//   - Admission (hub.StartTurn → buildHooks.admit, serialised with every other turn start): the
//     owner's running build continues; with none running, one is started (ledger.StartBuild,
//     slug "" until the agent's first module_scaffold binds it, cap BUILD_CAP_USD). Refused while
//     any other chat turn runs (its proxy calls would be billed to the new build) or while another
//     user's build runs.
//   - The prompt (BuildStudioPrompt) carries the build context — build_id, cap, spent, remaining,
//     bound slug — and the studio instructions (studio-instructions.md, embedded). Studio
//     guidance is therefore in studio turns ONLY: the agent's opencode config loads
//     tutor-instructions.md alone, so tutor turns never carry it.
//   - The turn deadline is BUILD_DEADLINE (default 45m), not TURN_DEADLINE.
//   - Events on the studio thread: `build {stage, spent_usd, cap_usd, message?}` — the stage from
//     the agent's tool activity (researching, drafting, validating, checking_sources, reviewing,
//     registering) or how the build ended (done, failed, over_budget, cancelled) — and
//     `module {slug, title}` once the build published its module.
//
// The instance-wide build lock: while a build runs, every OTHER turn (the app's chat on any topic,
// MCP ask_tutor) is refused with errBuildLock — the LLM proxy bills every call made during a build
// to it.
//
// How a build ends: module_register publishes it; POST /api/studio/cancel cancels it; a studio turn
// that fails or hits BUILD_DEADLINE fails it; the LLM proxy ends it over_budget at the cap and
// latches every model call refused (llmproxy.go budgetLatch). A tripped budget interrupts the
// studio turn at once (nothing it does can be paid for any more); when that turn has ended and the
// learner has been told (the done event, then `build {stage: over_budget}`), the latch is cleared
// — the ONE place it is cleared (studio.ended), so the next build can start.
//
// A studio turn that ends with the build still running (the agent stopped to ask something) leaves
// the build open: the next studio message continues it, or the learner cancels it. A build left open
// holds the instance build lock, so one nobody comes back to is closed: with no studio turn running
// and no activity for BUILD_IDLE_TIMEOUT (default 20m) — activity being a studio turn ending, an
// agent tool call or a model call through the proxy (buildLedger.Touch) — the idle reaper (reapIdle,
// a ticker in this process) ends it as `idle` and the studio thread says so, live and on the panel's
// next open (GET /api/studio `last`). It never ends a build while a studio turn is running. One
// reaper per instance: the web Deployment is replicas: 1, strategy Recreate (the assumption
// FailStaleBuilds already makes).

import (
	"context"
	_ "embed"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"net/http"
	"strings"
	"sync"
	"time"
)

//go:embed studio-instructions.md
var studioInstructions string

const studioSlug = "studio"

// refusal is a turn admission refused for a reason the learner should read, with its HTTP status.
type refusal struct {
	code int
	msg  string
}

func (r *refusal) Error() string { return r.msg }

var (
	errBuildLock  = &refusal{http.StatusConflict, "a module build is running on this Tangent instance, so the study chat is paused until it ends (its model calls are billed to the build). Open the module studio to follow or cancel it"}
	errBudgetStop = &refusal{http.StatusConflict, "a module build just reached its budget and is stopping; the study chat is back in a moment"}
	errOtherTurns = &refusal{http.StatusConflict, "the agent is still answering in another chat; a module build can start once that answer has finished"}
	errNoStudio   = &refusal{http.StatusServiceUnavailable, "module builds are not available on this server (they need the database and the LLM proxy)"}
	errNoPrices   = &refusal{http.StatusServiceUnavailable, "module builds are unavailable right now: the model prices that cap a build's spend have not loaded"}
	errLedgerDown = &refusal{http.StatusServiceUnavailable, "the module-build ledger cannot be read right now; try again in a moment"}
	// errSeedOpenBuild: a book seed only starts a new build (bookcandidates.go).
	errSeedOpenBuild = &refusal{http.StatusConflict, "a module build is already open: building from a book starts a NEW build. Finish or cancel the open build first"}
)

type studio struct {
	h       *hub
	ledger  *buildLedger // nil: no database, no builds
	modules *moduleStore // the published module's title; nil: the slug stands in
	books   *bookService // a seeded build's publish marks its candidate built and re-maps its books; nil: no books
	// published runs after a seeded build published (books.BuildPublished by default; a test stub).
	published func(ctx context.Context, owner, buildID string) error
	llm       *llmProxy // the budget latch; nil: no LLM proxy on this server
	// tools: the module-builder tools (agenttools.go), whose gates recover_build publishes through;
	// nil: no AGENT_TOOLS_TOKEN, recover_build unavailable.
	tools  *agentTools
	capUSD float64
	// idleTimeout: BUILD_IDLE_TIMEOUT (runIdleReaper); 0 = never close an idle build.
	idleTimeout time.Duration

	mu        sync.Mutex
	stage     map[string]string // build id -> the stage last shown
	announced map[string]bool   // build id -> how it ended has been told
}

// newStudio wires the studio into the hub (admission, tool events, turn end) and into the LLM
// proxy (budget trips). The hub's build turns get BUILD_DEADLINE.
func newStudio(h *hub, ledger *buildLedger, modules *moduleStore, llm *llmProxy, capUSD float64, buildDeadline time.Duration) *studio {
	s := &studio{h: h, ledger: ledger, modules: modules, llm: llm, capUSD: capUSD,
		stage: map[string]string{}, announced: map[string]bool{}}
	h.buildDeadline = buildDeadline
	h.build = &buildHooks{admit: s.admit, tool: s.tool, ended: s.ended}
	if llm != nil {
		llm.onBudgetTrip = s.budgetTripped
	}
	return s
}

func (s *studio) latched() bool { return s.llm != nil && s.llm.budgetLatched() != nil }

// ---------------------------------------------------------------- admission

func (s *studio) admit(ctx context.Context, k topicKey, req ChatRequest) (turnPlan, error) {
	if k.Slug != studioSlug {
		// The instance build lock, for every non-studio turn.
		if s.latched() {
			return turnPlan{}, errBudgetStop
		}
		if s.ledger == nil {
			return turnPlan{}, nil
		}
		b, err := s.ledger.ActiveBuild(ctx)
		if err != nil {
			log.Printf("chat %s: build ledger unreadable: %v", k, err)
			return turnPlan{}, errLedgerDown
		}
		if b != nil {
			return turnPlan{}, errBuildLock
		}
		return turnPlan{}, nil
	}
	if s.ledger == nil {
		return turnPlan{}, errNoStudio
	}
	if s.h.busyBesides(k) {
		return turnPlan{}, errOtherTurns
	}
	if s.latched() {
		return turnPlan{}, errBudgetStop
	}
	b, err := s.ledger.ActiveBuild(ctx)
	if err != nil {
		log.Printf("studio %s: build ledger unreadable: %v", k, err)
		return turnPlan{}, errLedgerDown
	}
	started := false
	switch {
	case b != nil && b.OwnerID != k.User:
		return turnPlan{}, errBuildLock
	case b != nil && req.Seed != nil:
		// A book seed starts a NEW build; it never re-aims an open one (whose slug, sources and spend
		// are about something else).
		return turnPlan{}, errSeedOpenBuild
	case b == nil:
		id, err := s.ledger.StartBuild(ctx, k.User, "", s.capUSD)
		switch {
		case errors.Is(err, errBuildRunning):
			return turnPlan{}, errBuildLock
		case errors.Is(err, errPricesUnavailable):
			log.Printf("studio %s: %v", k, err)
			return turnPlan{}, errNoPrices
		case err != nil:
			log.Printf("studio %s: start build: %v", k, err)
			return turnPlan{}, errLedgerDown
		}
		if req.Seed != nil {
			raw, err := json.Marshal(req.Seed)
			if err == nil {
				err = s.ledger.SetSeed(ctx, id, raw)
			}
			if err != nil {
				log.Printf("studio %s: store the book seed of build %s: %v", k, id, err)
				_ = s.ledger.EndBuild(context.WithoutCancel(ctx), id, "failed", "The server could not store the build's book seed, so the build never started. Nothing was published.")
				return turnPlan{}, errLedgerDown
			}
		}
		if b, err = s.ledger.Build(ctx, id); err != nil {
			log.Printf("studio %s: read new build %s: %v", k, id, err)
			_ = s.ledger.EndBuild(context.WithoutCancel(ctx), id, "failed", "The server could not read the new build back, so the build never started. Nothing was published.")
			return turnPlan{}, errLedgerDown
		}
		started = true
		log.Printf("studio %s: build %s started (cap $%.2f)", k, id, unitsToUSD(b.CapUnits))
	}
	stage := s.setStage(b.ID, "")
	return turnPlan{BuildID: b.ID, Prompt: BuildStudioPrompt(req, b, started), Events: []browserEvent{buildEvent(b, stage, "")}}, nil
}

// BuildStudioPrompt is the text a studio turn sends the agent: the build's context, the studio
// instructions, then the learner's message. No study context: the studio is not a lesson.
func BuildStudioPrompt(r ChatRequest, b *moduleBuild, started bool) string {
	var sb strings.Builder
	sb.WriteString("<studio_build>\n")
	sb.WriteString("This message comes from Tangent's module studio, not from a lesson: the learner wants a learning module built. Follow the module-builder instructions below; for this message they replace the study-companion workflow (there is no study context).\n")
	fmt.Fprintf(&sb, "build_id: %s\n", b.ID)
	if started {
		sb.WriteString("State: a NEW build started with this message.\n")
	} else {
		fmt.Fprintf(&sb, "State: the build started %s continues with this message.\n", b.StartedAt.UTC().Format(time.RFC3339))
	}
	left := b.CapUnits - b.SpentUnits - b.ReservedUnits
	if left < 0 {
		left = 0
	}
	fmt.Fprintf(&sb, "Budget: $%.2f cap; $%.2f spent so far; $%.2f left. Every model call (yours, your sub-agents' and the reviewer's) is billed to this build; at the cap every call is refused and the build ends.\n",
		unitsToUSD(b.CapUnits), unitsToUSD(b.SpentUnits), unitsToUSD(left))
	if b.Slug == "" {
		sb.WriteString("Module slug: not fixed yet; your first module_scaffold fixes it for this build.\n")
	} else {
		fmt.Fprintf(&sb, "Module slug: %q (fixed by module_scaffold; this build can only register that slug).\n", b.Slug)
	}
	if b.HasSeed && r.Seed == nil {
		sb.WriteString("Book seed: this build was started from a book on the learner's shelf. Re-read its seed (the syllabus) with book_seed(build_id) before you go on.\n")
	}
	sb.WriteString("</studio_build>\n\n")
	if r.Seed != nil {
		writeBookSeed(&sb, r.Seed)
	}
	sb.WriteString("<studio_instructions>\n")
	sb.WriteString(strings.TrimSpace(studioInstructions))
	sb.WriteString("\n</studio_instructions>\n\n")
	if r.Via == viaAgent {
		sb.WriteString("This message was sent by one of the learner's own AI agents on their behalf (through Tangent's MCP server, build_module), not typed in the studio. Build as usual; if you need to ask the learner something, end your reply with the question: the agent reads it and answers with the next studio message.\n\n")
	}
	q, cut := clip(r.Question, maxQuestion)
	sb.WriteString("<learner_request>\n")
	sb.WriteString(q)
	if cut {
		fmt.Fprintf(&sb, "\n[… request truncated at %d bytes]", maxQuestion)
	}
	sb.WriteString("\n</learner_request>\n")
	return sb.String()
}

// ---------------------------------------------------------------- stages and events

// builderTool reports whether an opencode tool name is one of the tangent_builder MCP server's
// tools, and which. opencode names an MCP tool `<server>_<tool>` (non [A-Za-z0-9_-] → `_`).
func builderTool(name string) (string, bool) {
	t, ok := strings.CutPrefix(name, "tangent_builder_")
	if !ok {
		return "", false
	}
	switch t {
	case "fetch_source", "module_scaffold", "module_validate", "module_check_sources", "module_review", "module_register", "module_export_base":
		return t, true
	}
	return "", false
}

// builderStages: each builder tool's stage, in pipeline order (an `execute` code block naming
// several tools shows the furthest one).
var builderStages = []struct{ tool, stage string }{
	{"fetch_source", "researching"},
	{"module_scaffold", "drafting"},
	{"module_validate", "validating"},
	{"module_check_sources", "checking_sources"},
	{"module_review", "reviewing"},
	{"module_register", "registering"},
}

// builderStage is the build stage one tool event shows, or "" for none. Web research counts as
// researching. opencode's Code Mode reaches MCP tools through `execute` (its JavaScript names
// them), so an execute input is scanned for the builder tools it calls.
func builderStage(name string, input json.RawMessage) string {
	switch name {
	case "websearch", "webfetch":
		return "researching"
	case "execute":
		code := string(input)
		for i := len(builderStages) - 1; i >= 0; i-- {
			if strings.Contains(code, builderStages[i].tool) {
				return builderStages[i].stage
			}
		}
		return ""
	}
	if t, ok := builderTool(name); ok {
		for _, bs := range builderStages {
			if bs.tool == t {
				return bs.stage
			}
		}
	}
	return ""
}

func buildEvent(b *moduleBuild, stage, msg string) browserEvent {
	spent, capUSD := unitsToUSD(b.SpentUnits), unitsToUSD(b.CapUnits)
	return browserEvent{Type: "build", Stage: stage, SpentUSD: &spent, CapUSD: &capUSD, Message: msg}
}

// setStage records stage for the build ("" keeps the current one; a new build starts at
// researching) and returns the stage now shown.
func (s *studio) setStage(buildID, stage string) string {
	s.mu.Lock()
	defer s.mu.Unlock()
	if stage != "" {
		s.stage[buildID] = stage
	} else if s.stage[buildID] == "" {
		s.stage[buildID] = "researching"
	}
	return s.stage[buildID]
}

func (s *studio) stageOf(buildID string) string {
	s.mu.Lock()
	defer s.mu.Unlock()
	if st := s.stage[buildID]; st != "" {
		return st
	}
	return "researching"
}

// tool: a tool event of a build turn. A new stage is shown with the current spend; every finished
// tool refreshes the spend and notices a build that has ended (published, cancelled, …).
func (s *studio) tool(k topicKey, buildID, name, phase string, input json.RawMessage) {
	if s.ledger == nil {
		return
	}
	if phase == "started" || phase == "running" {
		st := builderStage(name, input)
		if st == "" {
			return
		}
		s.mu.Lock()
		changed := s.stage[buildID] != st
		s.mu.Unlock()
		if !changed {
			return
		}
		s.setStage(buildID, st)
	}
	s.refresh(k, buildID, "")
}

// refresh reads the build and shows its state: its stage and spend while it runs, how it ended once
// it has.
func (s *studio) refresh(k topicKey, buildID, endReason string) {
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	b, err := s.ledger.Build(ctx, buildID)
	if err != nil {
		log.Printf("studio %s: read build %s: %v", k, buildID, err)
		return
	}
	if b.Status != "running" {
		s.announce(k, b, endReason)
		return
	}
	s.h.emitTo(k, buildEvent(b, s.stageOf(buildID), ""))
}

// publishedHook: what runs after a seeded build published (nil: nothing).
func (s *studio) publishedHook() func(ctx context.Context, owner, buildID string) error {
	if s.published != nil {
		return s.published
	}
	if s.books != nil {
		return s.books.BuildPublished
	}
	return nil
}

// announce tells the studio thread, once per build, how the build ended.
func (s *studio) announce(k topicKey, b *moduleBuild, reason string) {
	s.mu.Lock()
	if s.announced[b.ID] {
		s.mu.Unlock()
		return
	}
	s.announced[b.ID] = true
	delete(s.stage, b.ID)
	s.mu.Unlock()
	switch b.Status {
	case "published":
		if pub := s.publishedHook(); pub != nil && b.HasSeed {
			// A seeded build: its candidate is built and its books re-map against the new module (embedding
			// spend only, on a book job per book; never the judge, never this build — design §18). The 30 s
			// bound covers the reads; each book's re-map has its own publishRemapTimeout. 🔴 Off this goroutine: announce runs on the hub's one
			// opencode event loop, and re-mapping up to 10 books there would stall every user's stream.
			// Its errors are logged only: the module is published either way, and the candidate list
			// reconciles "built" itself (also after a restart that loses this goroutine).
			owner, id := b.OwnerID, b.ID
			go func() {
				ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
				defer cancel()
				if err := pub(ctx, owner, id); err != nil {
					log.Printf("studio %s: after seeded build %s published: %v", k, id, err)
				}
			}()
		}
		title := b.Slug
		if s.modules != nil && b.Slug != "" {
			ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
			if m, err := s.modules.Get(ctx, b.OwnerID, b.Slug); err == nil && m.Title != "" {
				title = m.Title
			}
			cancel()
		}
		s.h.emitTo(k, browserEvent{Type: "module", Slug: b.Slug, Title: title})
		s.h.emitTo(k, buildEvent(b, "done", fmt.Sprintf("Published “%s” to My modules.", title)))
	case "over_budget":
		s.h.emitTo(k, buildEvent(b, "over_budget", fmt.Sprintf("Stopped: this build reached its $%.2f budget ($%.2f spent). Nothing was published.",
			unitsToUSD(b.CapUnits), unitsToUSD(b.SpentUnits))))
	case "cancelled":
		s.h.emitTo(k, buildEvent(b, "cancelled", "Build cancelled. Nothing was published."))
	case "idle":
		s.h.emitTo(k, buildEvent(b, "idle", s.idleMessage()))
	default: // failed
		if reason == "" {
			reason = b.EndReason
		}
		if reason == "" {
			reason = "The build stopped without publishing a module."
		}
		s.h.emitTo(k, buildEvent(b, "failed", reason))
	}
}

// ended: a build turn is over (its done event has gone out). A turn that failed or ran out of time
// fails its build, recording why (get_build shows it); otherwise a running build stays open for the
// learner's next message. Then, with the learner told how the build stands, a tripped budget latch
// is cleared.
func (s *studio) ended(k topicKey, buildID, outcome string) {
	if s.ledger != nil {
		s.ledger.Touch(buildID) // a studio turn ending is activity: the idle clock starts here
		reason := ""
		if outcome == "failed" || outcome == "deadline" {
			why := s.failReason(buildID, outcome)
			ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
			err := s.ledger.EndBuild(ctx, buildID, "failed", why)
			cancel()
			switch {
			case err == nil:
				reason = why
			case !errors.Is(err, errBuildNotRunning):
				log.Printf("studio %s: EndBuild(%s, failed): %v", k, buildID, err)
			}
		}
		s.refresh(k, buildID, reason)
	}
	if s.latched() {
		s.llm.ClearBudgetLatch()
		log.Printf("studio %s: build %s's turn has ended and the learner was told: budget latch cleared", k, buildID)
	}
}

// failReason is why a build whose studio turn ended `failed` or `deadline` failed: what the learner
// reads (the build event) and what get_build reports (rh.module_builds.end_reason). It names the
// stage the build had reached, so "it timed out while reviewing" is not lost.
func (s *studio) failReason(buildID, outcome string) string {
	stage := s.stageOf(buildID)
	if outcome == "deadline" {
		return fmt.Sprintf("Stopped at the %s build time limit (BUILD_DEADLINE): the builder's studio turn was interrupted while %s. Nothing was published.", s.h.buildDeadline, stage)
	}
	return fmt.Sprintf("The agent ran into an error while %s, so the build stopped. Nothing was published.", stage)
}

// budgetTripped (llmproxy.go tripBudget, after the build was ended over_budget): tell the studio
// thread and stop the turn — every model call it makes is refused from now on.
func (s *studio) budgetTripped(buildID string) {
	k, ok := s.h.keyForBuild(buildID)
	if !ok {
		return
	}
	s.refresh(k, buildID, "")
	ctx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err := s.h.Stop(ctx, k); err != nil {
		log.Printf("studio %s: interrupting the over-budget build turn: %v", k, err)
	}
}

// ---------------------------------------------------------------- idle builds

// idleMessage is what the learner reads about a build the idle reaper closed.
func (s *studio) idleMessage() string {
	return fmt.Sprintf("Your build was closed after %s idle; nothing was published.", humanDuration(s.idleTimeout))
}

// humanDuration: "20 minutes", "1 minute", "90 seconds", else Go's form ("1.5s").
func humanDuration(d time.Duration) string {
	plural := func(n int64, unit string) string {
		if n == 1 {
			return "1 " + unit
		}
		return fmt.Sprintf("%d %ss", n, unit)
	}
	switch {
	case d >= time.Minute && d%time.Minute == 0:
		return plural(int64(d/time.Minute), "minute")
	case d >= time.Second && d%time.Second == 0:
		return plural(int64(d/time.Second), "second")
	}
	return d.String()
}

// runIdleReaper closes idle builds until ctx ends (reapIdle every tick: a quarter of idleTimeout,
// at most a minute, so a build is closed within idleTimeout + 1m of its last activity). Set
// idleTimeout before starting it.
func (s *studio) runIdleReaper(ctx context.Context) {
	if s.ledger == nil || s.idleTimeout <= 0 {
		return
	}
	every := min(s.idleTimeout/4, time.Minute)
	if every <= 0 {
		every = s.idleTimeout
	}
	tick := time.NewTicker(every)
	defer tick.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-tick.C:
			rctx, cancel := context.WithTimeout(ctx, 15*time.Second)
			if _, err := s.reapIdle(rctx); err != nil {
				log.Printf("studio: idle reaper: %v", err)
			}
			cancel()
		}
	}
}

// reapIdle ends the running build as `idle` when no studio turn is running and nothing has
// worked on it (buildLedger.Touch; else its start) for idleTimeout. It reports whether it ended
// one. It holds the hub's startMu, so no studio turn can be admitted to the build between the
// check and EndBuild; a turn that is running — or ends and Touches — keeps the build.
func (s *studio) reapIdle(ctx context.Context) (bool, error) {
	if s.ledger == nil || s.idleTimeout <= 0 {
		return false, nil
	}
	s.h.startMu.Lock()
	b, err := s.ledger.ActiveBuild(ctx)
	if err != nil {
		s.h.startMu.Unlock()
		return false, err
	}
	if b == nil {
		s.ledger.pruneActivity("")
		s.h.startMu.Unlock()
		return false, nil
	}
	s.ledger.pruneActivity(b.ID)
	k := topicKey{User: b.OwnerID, Slug: studioSlug}
	// The owner's studio thread is the only one a build turn runs on (admit); Running also counts a
	// run adopted after a restart.
	if running, _ := s.h.Running(k); running {
		s.h.startMu.Unlock()
		return false, nil
	}
	last := b.StartedAt
	if t, ok := s.ledger.LastActivity(b.ID); ok && t.After(last) {
		last = t
	}
	idle := s.ledger.now().Sub(last)
	if idle < s.idleTimeout {
		s.h.startMu.Unlock()
		return false, nil
	}
	err = s.ledger.EndBuild(ctx, b.ID, "idle", s.idleMessage())
	s.h.startMu.Unlock()
	switch {
	case errors.Is(err, errBuildNotRunning):
		return false, nil // it ended some other way meanwhile
	case err != nil:
		return false, err
	}
	s.ledger.pruneActivity("")
	log.Printf("studio %s: build %s closed after %s idle (BUILD_IDLE_TIMEOUT %s)", k, b.ID, idle.Round(time.Second), s.idleTimeout)
	s.refresh(k, b.ID, "")
	return true, nil
}

// ---------------------------------------------------------------- HTTP

// studioStatus: GET /api/studio — what the studio panel shows on open.
func (a *app) studioStatus(w http.ResponseWriter, r *http.Request) {
	if r.Method != http.MethodGet {
		writeJSON(w, http.StatusMethodNotAllowed, map[string]string{"error": "GET only"})
		return
	}
	s := a.studio
	out := map[string]any{"available": s != nil && s.ledger != nil, "cap_usd": a.cfg.BuildCapUSD, "build": nil}
	if s == nil || s.ledger == nil {
		writeJSON(w, http.StatusOK, out)
		return
	}
	user := userFrom(r).ID
	running, _ := s.h.Running(topicKey{User: user, Slug: studioSlug})
	out["running"] = running
	b, err := s.ledger.ActiveBuild(r.Context())
	if err != nil {
		log.Printf("studio status: %v", err)
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": errLedgerDown.msg})
		return
	}
	if b != nil {
		if b.OwnerID != user {
			out["build"] = map[string]any{"status": "running", "mine": false}
		} else {
			out["build"] = map[string]any{"status": b.Status, "mine": true, "stage": s.stageOf(b.ID), "slug": b.Slug,
				"spent_usd": unitsToUSD(b.SpentUnits), "cap_usd": unitsToUSD(b.CapUnits)}
		}
	}
	// The learner's own last build, when the idle reaper closed it: the panel shows why (until
	// their next build starts). Only idle: every other ending was told in the turn that caused it.
	if b == nil || b.OwnerID != user {
		last, err := s.ledger.LatestBuild(r.Context(), user)
		if err != nil {
			log.Printf("studio status: %v", err)
		} else if last != nil && last.Status == "idle" {
			out["last"] = map[string]any{"status": last.Status, "stage": "idle", "message": s.idleMessage(),
				"spent_usd": unitsToUSD(last.SpentUnits), "cap_usd": unitsToUSD(last.CapUnits)}
		}
	}
	writeJSON(w, http.StatusOK, out)
}

// studioCancel: POST /api/studio/cancel — end the learner's running build (cancelled), stopping
// its turn first.
func (a *app) studioCancel(w http.ResponseWriter, r *http.Request) {
	s := a.studio
	if s == nil {
		writeJSON(w, errNoStudio.code, map[string]string{"error": errNoStudio.msg})
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 15*time.Second)
	defer cancel()
	if _, err := s.cancelBuild(ctx, userFrom(r).ID); err != nil {
		var ref *refusal
		if errors.As(err, &ref) {
			writeJSON(w, ref.code, map[string]string{"error": ref.msg})
			return
		}
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": errLedgerDown.msg})
		return
	}
	writeJSON(w, http.StatusOK, map[string]bool{"cancelled": true})
}

var (
	errNoBuildRunning = &refusal{http.StatusConflict, "no module build is running"}
	errNotYourBuild   = &refusal{http.StatusConflict, "the running build is not yours"}
	errBuildEnded     = &refusal{http.StatusConflict, "the build has already ended"}
)

// cancelBuild ends user's running build (cancelled), interrupting its studio turn first so the
// agent makes no further (billed) calls. The one cancel path: POST /api/studio/cancel and the MCP
// cancel_build tool both call it. Every refusal is a *refusal.
func (s *studio) cancelBuild(ctx context.Context, user string) (*moduleBuild, error) {
	if s.ledger == nil {
		return nil, errNoStudio
	}
	b, err := s.ledger.ActiveBuild(ctx)
	switch {
	case err != nil:
		log.Printf("studio cancel: %v", err)
		return nil, errLedgerDown
	case b == nil:
		return nil, errNoBuildRunning
	case b.OwnerID != user:
		return nil, errNotYourBuild
	}
	k := topicKey{User: user, Slug: studioSlug}
	// Interrupt first, so the agent makes no further (billed) calls; end the build either way.
	if running, _ := s.h.Running(k); running {
		if err := s.h.Stop(ctx, k); err != nil {
			log.Printf("studio cancel %s: interrupt: %v", k, err)
		}
	}
	if err := s.ledger.EndBuild(ctx, b.ID, "cancelled", "Cancelled (the studio's cancel, or the MCP cancel_build). Nothing was published."); err != nil {
		if errors.Is(err, errBuildNotRunning) {
			return nil, errBuildEnded
		}
		log.Printf("studio cancel %s: %v", k, err)
		return nil, errLedgerDown
	}
	log.Printf("studio %s: build %s cancelled", k, b.ID)
	s.refresh(k, b.ID, "")
	return b, nil
}
