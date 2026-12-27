package main

// build_module / get_build / cancel_build: the operator's other agents drive the module studio
// (studio.go) ON THE OPERATOR'S BEHALF.
//
// build_module posts its request as a turn in the operator's OWN studio thread — hub.StartTurn(
// owner, {slug: studio}), the same path as the app's studio panel — marked via=agent (like
// ask_tutor). So the studio's admission decides everything, nothing here re-implements it: the
// owner's running build continues or a new one starts (ledger.StartBuild), the build lock, the
// per-module cap (BUILD_CAP_USD, the LLM proxy's reserve-and-clamp), BUILD_DEADLINE, the build /
// module events and the idle reaper all apply unchanged. Refusals are tool errors, never queued.
//
// get_build reads the ledger, the studio's stage and the studio thread; cancel_build is the
// studio's own cancel (studio.cancelBuild, shared with POST /api/studio/cancel).

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"regexp"
	"strings"
	"time"
	"unicode/utf8"

	"github.com/jackc/pgx/v5"
	"github.com/modelcontextprotocol/go-sdk/mcp"
)

const (
	buildMaxRequest   = 4000 // characters
	buildMaxWait      = askMaxWait
	buildStartTimeout = 30 * time.Second
	// buildSettle: after a studio turn's done event, how long to wait for the studio to record
	// how the build stands (studio.ended runs just after the done event goes out).
	buildSettle      = 5 * time.Second
	buildReadTimeout = 15 * time.Second
	buildRecentTurns = 3
	// buildRecoverTimeout bounds recover_build's gates (the validator subprocess, the stores).
	buildRecoverTimeout = 60 * time.Second
)

var (
	errStudioTurnBusy = errors.New("build_module refused: a studio turn is already running for the operator's build (build_module does not queue). Wait for it to end — get_build shows turn_running:true until then — and send your message again")
	errOtherUserBuild = errors.New("build_module refused: another module build (not the operator's) is running on this Tangent instance, and only one build runs at a time. Try again when it has ended")
	reBuildID         = regexp.MustCompile(`^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$`)
)

// builder drives the operator's module studio.
type builder interface {
	Start(ctx context.Context, in buildStart, wait time.Duration) (buildState, error)
	Status(ctx context.Context, buildID string) (buildState, error)
	Cancel(ctx context.Context) (buildState, error)
	// Recover publishes an ended, unpublished build's reviewed module (no model call; recover_build).
	Recover(ctx context.Context, buildID string, moduleJSON any) (buildState, error)
	// Limits: the per-module cap, the studio turn deadline and the idle timeout (0: none), as
	// configured — the tool description quotes them.
	Limits() (capUSD float64, deadline, idle time.Duration)
}

// buildStart is one build_module call: the message, and optionally the book seed to start from (a
// candidate, or a shelf book and some of its chapters; bookcandidates.go).
type buildStart struct {
	Request string
	Seed    seedRequest
}

type studioMessage struct {
	Question string `json:"q"`
	Via      string `json:"via,omitempty"` // "agent": sent through build_module
	Reply    string `json:"a,omitempty"`
	Error    string `json:"error,omitempty"`
	turnID   string
}

type builtModule struct {
	Slug  string `json:"slug"`
	Title string `json:"title"`
}

// buildState is what build_module (when it waited), get_build and cancel_build return.
type buildState struct {
	// Status: running (a studio turn is working on it) | awaiting_reply (open, no turn running:
	// the builder stopped, usually to ask something) | published | failed | over_budget |
	// cancelled | idle | none (no build yet).
	Status            string          `json:"status"`
	BuildID           string          `json:"build_id,omitempty"`
	TurnID            string          `json:"turn_id,omitempty"`
	TurnRunning       bool            `json:"turn_running"`
	Stage             string          `json:"stage,omitempty"`
	SpentUSD          *float64        `json:"spent_usd,omitempty"`
	CapUSD            *float64        `json:"cap_usd,omitempty"`
	Slug              string          `json:"slug,omitempty"`
	StartedAt         string          `json:"started_at,omitempty"`
	EndedAt           string          `json:"ended_at,omitempty"`
	Reason            string          `json:"reason,omitempty"` // why it ended (rh.module_builds.end_reason), once it has
	Module            *builtModule    `json:"module,omitempty"`
	Reply             string          `json:"reply,omitempty"`    // build_module with wait: the builder's text in this turn
	Messages          []studioMessage `json:"messages,omitempty"` // the studio thread's latest turns, most recent last
	Pending           string          `json:"pending,omitempty"`  // the message of the studio turn in progress
	MessagesError     string          `json:"messages_error,omitempty"`
	OtherBuildRunning bool            `json:"other_build_running,omitempty"`
	BookSeed          json.RawMessage `json:"book_seed,omitempty"` // the book seed the build started from (rh.module_builds.seed)
	Next              string          `json:"next,omitempty"`
}

type ownerBuilder struct {
	h      *hub
	st     *studio
	owner  string
	guards tutorGuards
	books  *bookService // resolves a book seed from the owner's shelf; nil: seeded builds refused
}

func (o ownerBuilder) key() topicKey { return topicKey{User: o.owner, Slug: studioSlug} }

func (o ownerBuilder) Limits() (float64, time.Duration, time.Duration) {
	return o.st.capUSD, o.h.buildDeadline, o.st.idleTimeout
}

// refusedBuild words a studio turn the hub refused.
func refusedBuild(err error) error {
	var ref *refusal
	switch {
	case errors.Is(err, errBusy): // the app's studio turn, an agent's, or one adopted after a restart
		return errStudioTurnBusy
	case errors.Is(err, errBuildLock): // a studio turn is refused it only for another user's build
		return errOtherUserBuild
	case errors.As(err, &ref): // another chat turn, the budget latch, no studio, prices, ledger
		return fmt.Errorf("build_module refused: %s", ref.msg)
	default:
		log.Printf("mcp build_module: %v", err)
		return errors.New("the chat agent could not take the message right now; try again in a moment")
	}
}

func (o ownerBuilder) Start(ctx context.Context, in buildStart, wait time.Duration) (buildState, error) {
	if err := o.guards.chatReady(o.h, o.owner); err != nil {
		return buildState{}, err
	}
	k := o.key()
	req := ChatRequest{Slug: studioSlug, Question: in.Request, Via: viaAgent}
	if !in.Seed.empty() {
		// The seed comes from the OPERATOR's shelf (the MCP acts as LEGACY_THREADS_USER): a book or a
		// candidate of anyone else is "no such book" / "no such candidate".
		if o.books == nil {
			return buildState{}, errors.New("build_module refused: books are not available on this server, so book_id / section_ids / candidate_id cannot be used")
		}
		sctx, cancel := context.WithTimeout(ctx, buildReadTimeout)
		sd, err := o.books.Seed(sctx, o.owner, in.Seed)
		cancel()
		if errors.Is(err, errCandidateNotFound) {
			return buildState{}, fmt.Errorf("build_module refused: candidate_id %q is not one of the operator's candidates", in.Seed.CandidateID)
		}
		if err != nil {
			return buildState{}, fmt.Errorf("build_module refused: %w", bookToolError(err))
		}
		req.Seed = sd
	}
	if err := req.Validate(); err != nil {
		return buildState{}, err
	}
	// Subscribe BEFORE the turn starts so none of its events is missed.
	ch, _, _, _, unsubscribe := o.h.Subscribe(k)
	defer unsubscribe()
	sink := collectEvents(ch)

	sctx, cancel := context.WithTimeout(ctx, buildStartTimeout)
	id, err := o.h.StartTurn(sctx, o.owner, req)
	cancel()
	if err != nil {
		return buildState{}, refusedBuild(err)
	}
	buildID := o.h.buildOf(k, id)
	if buildID == "" { // the turn already ended: it was the owner's latest build's
		rctx, cancel := context.WithTimeout(ctx, buildReadTimeout)
		b, err := o.st.ledger.LatestBuild(rctx, o.owner)
		cancel()
		if err == nil && b != nil {
			buildID = b.ID
		}
	}
	running := buildState{Status: "running", BuildID: buildID, TurnID: id, TurnRunning: true, Next: nextFor("running")}
	if wait <= 0 {
		return running, nil
	}

	timer := time.NewTimer(wait)
	defer timer.Stop()
	doneAt := -1
	var settle <-chan time.Time
	// Every ledger read after the done event shares ONE window, buildSettle long, so the call's
	// worst case is buildStartTimeout + wait + buildSettle + buildReadTimeout (the final Status),
	// inside mcpWriteTimeout however many events wake the loop.
	settleCtx := ctx
	for {
		events, gone := sink.snapshot()
		var reply strings.Builder
		settled := false
		for i, ev := range events {
			switch {
			case ev.Type == "delta" && ev.Turn == id:
				reply.WriteString(ev.Text)
			case ev.Type == "done" && ev.Turn == id && doneAt < 0:
				doneAt = i
				st := time.NewTimer(buildSettle)
				defer st.Stop()
				settle = st.C
				var cancel context.CancelFunc
				settleCtx, cancel = context.WithTimeout(ctx, buildSettle)
				defer cancel()
			case ev.Type == "build" && doneAt >= 0 && i > doneAt:
				settled = true // studio.ended has refreshed the build after the turn
			}
		}
		if doneAt >= 0 && !settled {
			if b, err := o.st.ledger.Build(settleCtx, buildID); err == nil && b.Status != "running" {
				settled = true
			}
		}
		if settled {
			return o.stateAfterTurn(ctx, buildID, id, reply.String())
		}
		if gone && doneAt < 0 {
			return running, nil // dropped by the hub: the turn goes on; get_build follows it
		}
		select {
		case <-sink.notify:
		case <-settle:
			return o.stateAfterTurn(ctx, buildID, id, reply.String())
		case <-timer.C:
			if doneAt >= 0 {
				return o.stateAfterTurn(ctx, buildID, id, reply.String())
			}
			return running, nil
		case <-ctx.Done():
			return buildState{}, ctx.Err()
		}
	}
}

// stateAfterTurn: the build's state once build_module's turn has ended, with the builder's reply
// in that turn (from the stream; else from the stored thread).
func (o ownerBuilder) stateAfterTurn(ctx context.Context, buildID, turnID, reply string) (buildState, error) {
	st, err := o.Status(ctx, buildID)
	if err != nil {
		return buildState{}, err
	}
	st.TurnID = turnID
	st.Reply = reply
	if strings.TrimSpace(reply) == "" {
		for _, m := range st.Messages {
			if m.turnID == turnID {
				st.Reply = m.Reply
			}
		}
	}
	return st, nil
}

func (o ownerBuilder) Status(ctx context.Context, buildID string) (buildState, error) {
	if o.st.ledger == nil {
		return buildState{}, errors.New(errNoStudio.msg)
	}
	rctx, cancel := context.WithTimeout(ctx, buildReadTimeout)
	defer cancel()
	var b *moduleBuild
	other := false
	if buildID = strings.TrimSpace(buildID); buildID != "" {
		if !reBuildID.MatchString(buildID) {
			return buildState{}, fmt.Errorf("build_id %q is not a build id (a UUID, as build_module returns it)", buildID)
		}
		got, err := o.st.ledger.Build(rctx, buildID)
		switch {
		case errors.Is(err, pgx.ErrNoRows) || (err == nil && got.OwnerID != o.owner):
			return buildState{}, fmt.Errorf("unknown build_id %q: no build of the operator's has it (get_build without build_id shows the current or last one)", buildID)
		case err != nil:
			log.Printf("mcp get_build %s: %v", buildID, err)
			return buildState{}, errors.New(errLedgerDown.msg)
		}
		b = got
	} else {
		active, err := o.st.ledger.ActiveBuild(rctx)
		if err != nil {
			log.Printf("mcp get_build: %v", err)
			return buildState{}, errors.New(errLedgerDown.msg)
		}
		if active != nil && active.OwnerID == o.owner {
			b = active
		} else {
			other = active != nil
			if b, err = o.st.ledger.LatestBuild(rctx, o.owner); err != nil {
				log.Printf("mcp get_build: %v", err)
				return buildState{}, errors.New(errLedgerDown.msg)
			}
		}
	}
	if b == nil {
		return buildState{Status: "none", OtherBuildRunning: other, Next: nextFor("none")}, nil
	}
	st := o.describe(rctx, b)
	st.OtherBuildRunning = other
	return st, nil
}

// describe: one build as the tools report it.
func (o ownerBuilder) describe(ctx context.Context, b *moduleBuild) buildState {
	spent, capUSD := unitsToUSD(b.SpentUnits), unitsToUSD(b.CapUnits)
	st := buildState{Status: b.Status, BuildID: b.ID, SpentUSD: &spent, CapUSD: &capUSD, Slug: b.Slug,
		StartedAt: b.StartedAt.UTC().Format(time.RFC3339)}
	if b.EndedAt != nil {
		st.EndedAt = b.EndedAt.UTC().Format(time.RFC3339)
	}
	if b.Status != "running" {
		st.Reason = b.EndReason
	}
	k := o.key()
	st.TurnRunning, st.TurnID = o.h.Running(k)
	switch b.Status {
	case "running":
		st.Stage = o.st.stageOf(b.ID)
		if !st.TurnRunning {
			st.Status = "awaiting_reply"
		}
	case "published":
		st.Stage = "done" // as the studio's build event names it
		title := b.Slug
		if o.st.modules != nil && b.Slug != "" {
			if m, err := o.st.modules.Get(ctx, b.OwnerID, b.Slug); err == nil && m.Title != "" {
				title = m.Title
			}
		}
		st.Module = &builtModule{Slug: b.Slug, Title: title}
	default:
		st.Stage = b.Status
	}
	// The studio thread spans every build; its latest turns are this build's when it is the
	// running or last one.
	th, err := o.h.LoadThread(ctx, k)
	if err != nil {
		log.Printf("mcp get_build: studio thread: %v", err)
		st.MessagesError = "could not read the studio thread right now (the chat agent is unreachable)"
	} else {
		turns := th.Turns
		if len(turns) > buildRecentTurns {
			turns = turns[len(turns)-buildRecentTurns:]
		}
		for _, t := range turns {
			st.Messages = append(st.Messages, studioMessage{Question: t.Question, Via: t.Via, Reply: t.Answer, Error: t.Error, turnID: t.ID})
		}
		if th.Pending != nil {
			st.Pending = th.Pending.Question
		}
	}
	if seed, err := o.st.ledger.Seed(ctx, b.ID); err != nil {
		log.Printf("mcp get_build: seed of %s: %v", b.ID, err)
	} else if seed != nil {
		st.BookSeed = seed
	}
	st.Next = nextFor(st.Status)
	return st
}

func nextFor(status string) string {
	switch status {
	case "running":
		return "the builder is working (builds take minutes); follow it with get_build(build_id). Its messages appear in messages once its turn ends"
	case "awaiting_reply":
		return "the builder's turn ended with the build still open: read its last reply (messages, or reply). If it asks something, answer with build_module(request: <answer>); to stop, cancel_build. An open build blocks ask_tutor and the study chat until it publishes, is cancelled, or is closed as idle"
	case "published":
		return "published: pass module.slug as the topic of get_concept, get_report or ask_tutor"
	case "none":
		return "no build yet; build_module starts one (only when the operator asked for a module)"
	default:
		return "the build ended without publishing a module (reason says why); build_module would start a NEW build with a new budget. If its module had already passed the review, recover_build publishes it without spending (only when the operator asks)"
	}
}

func (o ownerBuilder) Cancel(ctx context.Context) (buildState, error) {
	cctx, cancel := context.WithTimeout(ctx, buildReadTimeout)
	b, err := o.st.cancelBuild(cctx, o.owner)
	cancel()
	if err != nil {
		var ref *refusal
		if errors.As(err, &ref) {
			return buildState{}, fmt.Errorf("cancel_build refused: %s", ref.msg)
		}
		return buildState{}, err
	}
	return o.Status(ctx, b.ID)
}

// Recover is recover_build: publish the module of the operator's build that ended without
// publishing (failed, idle, over_budget), through the SAME gates module_register runs (agentTools
// publish: slug, validator, stored sources + claims, a stored reviewer PASS for this exact content).
// No model call, no fetch, no spend. The content is moduleJSON when given (it must be exactly a
// passing review's content: it is hashed and the pass looked up), else the content stored with the
// build's latest passing review (reviews stored since migration 014 keep it).
func (o ownerBuilder) Recover(ctx context.Context, buildID string, moduleJSON any) (buildState, error) {
	t := o.st.tools
	if o.st.ledger == nil || t == nil {
		return buildState{}, errors.New("recover_build is unavailable: this server runs without the module-builder tools (AGENT_TOOLS_TOKEN)")
	}
	buildID = strings.TrimSpace(buildID)
	if !reBuildID.MatchString(buildID) {
		return buildState{}, fmt.Errorf("build_id %q is not a build id (a UUID, as build_module returns it)", buildID)
	}
	rctx, cancel := context.WithTimeout(ctx, buildRecoverTimeout)
	defer cancel()
	b, err := o.st.ledger.Build(rctx, buildID)
	switch {
	case errors.Is(err, pgx.ErrNoRows) || (err == nil && b.OwnerID != o.owner):
		return buildState{}, fmt.Errorf("unknown build_id %q: no build of the operator's has it", buildID)
	case err != nil:
		log.Printf("mcp recover_build %s: %v", buildID, err)
		return buildState{}, errors.New(errLedgerDown.msg)
	}
	switch {
	case b.Status == "running":
		return buildState{}, errors.New("recover_build refused: the build is still running (its builder can still publish it); follow it with get_build")
	case b.Status == "published":
		return buildState{}, errors.New("recover_build refused: the build already published its module")
	case !recoverableStatuses[b.Status]:
		return buildState{}, fmt.Errorf("recover_build refused: a %s build is not recovered (it was stopped on purpose)", b.Status)
	}
	var d *moduleDoc
	if moduleJSON != nil {
		if d, err = parseModuleDoc(moduleJSON); err != nil {
			return buildState{}, err
		}
	} else {
		hash, err := t.latestPassingContent(rctx, b.ID)
		if err != nil {
			log.Printf("mcp recover_build %s: %v", buildID, err)
			return buildState{}, errors.New("the review store is unavailable; try again in a moment")
		}
		if hash == "" {
			return buildState{}, errors.New("recover_build refused: this build has no stored content of a PASSING review (reviews stored before content was kept have none). Pass module_json: exactly the content a passing review of this build judged")
		}
		if d, err = t.reviewedDoc(rctx, b.ID, hash); err != nil {
			return buildState{}, err
		}
	}
	t.regMu.Lock()
	// A RUNNING build of the owner bound to the same slug would publish the same module: refuse, and
	// say which (checked under regMu, so no register of that build interleaves).
	active, err := o.st.ledger.ActiveBuild(rctx)
	switch {
	case err != nil:
		t.regMu.Unlock()
		log.Printf("mcp recover_build %s: %v", buildID, err)
		return buildState{}, errors.New(errLedgerDown.msg)
	case active != nil && active.ID != b.ID && active.OwnerID == b.OwnerID && active.Slug != "" && active.Slug == d.Slug:
		t.regMu.Unlock()
		return buildState{}, fmt.Errorf("recover_build refused: build %s is running and bound to the slug %q; recover once it has ended (or cancel it)", active.ID, d.Slug)
	}
	_, err = t.publish(rctx, b, d)
	if err == nil {
		reason := fmt.Sprintf("Recovered by recover_build: published the content (sha256 %s) that passed this build's review, after the build had ended %s: %s", d.Hash, b.Status, firstNonEmpty(b.EndReason, "no reason recorded"))
		if err := o.st.ledger.MarkRecovered(context.WithoutCancel(rctx), b.ID, b.Status, reason); err != nil {
			// The module is stored; only the build row still says how it ended. Logged, not fatal.
			log.Printf("mcp recover_build %s: module %s published, build row not updated: %v", b.ID, d.Slug, err)
		}
	}
	t.regMu.Unlock()
	if err != nil {
		return buildState{}, fmt.Errorf("recover_build: %w", err)
	}
	log.Printf("mcp recover_build: build %s's module %s published (was %s)", b.ID, d.Slug, b.Status)
	if pub := o.st.publishedHook(); pub != nil && b.HasSeed {
		owner, id := b.OwnerID, b.ID
		go func() {
			ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
			defer cancel()
			if err := pub(ctx, owner, id); err != nil {
				log.Printf("mcp recover_build: after seeded build %s published: %v", id, err)
			}
		}()
	}
	return o.Status(ctx, b.ID)
}

// ── The tools ───────────────────────────────────────────────────────────────────────────────────

type buildModuleIn struct {
	Request     string   `json:"request" jsonschema:"the message to the module builder: what the module should cover (e.g. 'Build me a module about tide-pool ecology for a beginner'), or your answer to a question the builder asked; at most 4000 characters"`
	WaitSeconds int      `json:"wait_seconds,omitempty" jsonschema:"0 (default): return at once with status running; otherwise wait up to this many seconds (at most 600) for the builder's turn to end and return the build's state with its reply"`
	CandidateID string   `json:"candidate_id,omitempty" jsonschema:"optional: start a NEW build seeded from one of the operator's missing-module candidates (an id from list_book_candidates): its books and chapters become the build's syllabus"`
	BookID      string   `json:"book_id,omitempty" jsonschema:"optional, with section_ids: start a NEW build seeded from chapters of a book on the operator's shelf (an id from get_book)"`
	SectionIDs  []string `json:"section_ids,omitempty" jsonschema:"with book_id: the chapters (section ids from get_book or book_gaps) the module should cover, at most 30"`
}

type getBuildIn struct {
	BuildID string `json:"build_id,omitempty" jsonschema:"a build id from build_module; omit for the operator's current build, else their last one"`
}

type cancelBuildIn struct{}

type recoverBuildIn struct {
	BuildID    string `json:"build_id" jsonschema:"the build to recover: one of the operator's builds that ended failed, idle or over_budget"`
	ModuleJSON any    `json:"module_json,omitempty" jsonschema:"optional: the exact module document a PASSING review of this build judged; omit to use the content stored with the build's latest passing review"`
}

// buildModuleDescription quotes the configured cap, studio turn deadline and idle timeout.
func buildModuleDescription(capUSD float64, deadline, idle time.Duration) string {
	idleText := "until it publishes or is cancelled (cancel_build)"
	if idle > 0 {
		idleText = fmt.Sprintf("until it publishes, is cancelled (cancel_build), or sits idle for %s", humanDuration(idle))
	}
	return fmt.Sprintf(`Build a new learning MODULE in the operator's Tangent app — or continue the build in progress — ON THE OPERATOR'S BEHALF, through the app's module studio. request is your message to the module builder: what the module should cover, or your answer to a question it asked. It runs as a turn in the operator's own studio thread (shown in the app, marked as sent by an agent).
It SPENDS THE OPERATOR'S LLM BUDGET: up to $%.2f per module (the hard cap across all of that build's turns), and a build runs for minutes (each studio turn up to %s). While a build is open, ask_tutor and the operator's study chat are REFUSED, %s. One build at a time. Call it only when the operator asked for a module.
Returns at once by default: {status:"running", build_id, turn_id}; follow it with get_build. With wait_seconds (at most 600) it waits for the turn to end and returns the build's state with the builder's reply: status "awaiting_reply" = the turn ended with the build still open (usually the builder asked something: answer with build_module again); "published" carries module {slug, title}; failed, over_budget, cancelled or idle = ended, nothing published.
From a book: candidate_id (list_book_candidates), or book_id with section_ids (get_book / book_gaps), starts a NEW build whose syllabus is that book's chapters (the builder re-reads it with its book_seed tool; get_build shows it as book_seed). The book must be on the operator's shelf; a seed never joins an open build.
Refused with an error, never queued: a studio turn already running, another chat turn running, another user's build running, the LLM budget latch set, model prices not loaded, or the chat unavailable.`, capUSD, humanDuration(deadline), idleText)
}

const getBuildDescription = `Read the operator's module build (read-only, spends nothing): status (running, awaiting_reply, published, failed, over_budget, cancelled, idle, or none) and, once it has ended, reason (why), stage (researching, drafting, validating, checking_sources, reviewing, registering, done, …), spent_usd and cap_usd, the module slug the build is bound to, whether a studio turn is running, the studio thread's latest messages (the builder's replies — answer a question it asks with build_module), and the published module's slug and title once it is done. Without build_id: the current build, else the last one.`

const recoverBuildDescription = `Recover the operator's module build that ended WITHOUT publishing (failed, idle or over_budget) when its module had already passed every gate: publishes it to My modules through the same gates module_register runs — the slug, the validator, its sources and claims (as fetched during the build), and a stored PASS of the independent review for this exact content. No model call, no fetching, NO SPEND; nothing is re-reviewed, so content that never passed the review is refused. Refused for a running, published or cancelled build. Use it only when the operator asks to recover that build. Returns the build's state (status published, with module).`

const cancelBuildDescription = `Cancel the operator's running module build: interrupts the builder's turn and ends the build as cancelled; nothing is published and the spend so far stays spent. It releases the build lock, so ask_tutor and the study chat work again. The same cancel as the app's studio panel. Returns the build's final state.`

func registerBuildTools(s *mcp.Server, bld builder) {
	openWorld, closedWorld, notDestructive, destructive := true, false, false, true
	capUSD, deadline, idle := bld.Limits()
	mcp.AddTool(s, &mcp.Tool{Name: "build_module", Description: buildModuleDescription(capUSD, deadline, idle),
		Annotations: &mcp.ToolAnnotations{Title: "Build a learning module (on the operator's behalf; spends their budget)", ReadOnlyHint: false, DestructiveHint: &notDestructive, IdempotentHint: false, OpenWorldHint: &openWorld}},
		func(ctx context.Context, _ *mcp.CallToolRequest, in buildModuleIn) (*mcp.CallToolResult, any, error) {
			r := strings.TrimSpace(in.Request)
			if r == "" {
				return nil, nil, errors.New("request is empty")
			}
			if n := utf8.RuneCountInString(r); n > buildMaxRequest {
				return nil, nil, fmt.Errorf("request is %d characters; the limit is %d", n, buildMaxRequest)
			}
			if in.WaitSeconds < 0 {
				return nil, nil, errors.New("wait_seconds must be 0 or more")
			}
			wait := min(time.Duration(in.WaitSeconds)*time.Second, buildMaxWait)
			res, err := bld.Start(ctx, buildStart{Request: r, Seed: seedRequest{CandidateID: in.CandidateID, BookID: in.BookID, SectionIDs: in.SectionIDs}}, wait)
			if err != nil {
				return nil, nil, err
			}
			return compact(res), nil, nil
		})
	mcp.AddTool(s, &mcp.Tool{Name: "get_build", Description: getBuildDescription,
		Annotations: &mcp.ToolAnnotations{Title: "Read the operator's module build", ReadOnlyHint: true, IdempotentHint: true, OpenWorldHint: &closedWorld}},
		func(ctx context.Context, _ *mcp.CallToolRequest, in getBuildIn) (*mcp.CallToolResult, any, error) {
			res, err := bld.Status(ctx, in.BuildID)
			if err != nil {
				return nil, nil, err
			}
			return compact(res), nil, nil
		})
	mcp.AddTool(s, &mcp.Tool{Name: "recover_build", Description: recoverBuildDescription,
		Annotations: &mcp.ToolAnnotations{Title: "Publish a failed build's reviewed module (no spend)", ReadOnlyHint: false, DestructiveHint: &notDestructive, IdempotentHint: false, OpenWorldHint: &closedWorld}},
		func(ctx context.Context, _ *mcp.CallToolRequest, in recoverBuildIn) (*mcp.CallToolResult, any, error) {
			res, err := bld.Recover(ctx, in.BuildID, in.ModuleJSON)
			if err != nil {
				return nil, nil, err
			}
			return compact(res), nil, nil
		})
	mcp.AddTool(s, &mcp.Tool{Name: "cancel_build", Description: cancelBuildDescription,
		Annotations: &mcp.ToolAnnotations{Title: "Cancel the operator's module build", ReadOnlyHint: false, DestructiveHint: &destructive, IdempotentHint: false, OpenWorldHint: &closedWorld}},
		func(ctx context.Context, _ *mcp.CallToolRequest, _ cancelBuildIn) (*mcp.CallToolResult, any, error) {
			res, err := bld.Cancel(ctx)
			if err != nil {
				return nil, nil, err
			}
			return compact(res), nil, nil
		})
}
