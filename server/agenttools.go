package main

// The module-builder tools (claudedocs/module-builder-design.md, phase P4): an MCP endpoint for the
// study-chat agent at /agent/mcp on the LLM listener (LLM_LISTEN, :8090 — the only port the agent's
// NetworkPolicy lets it reach). Same SDK and transport as mcp.go (stateless streamable HTTP).
//
// 🔴 Trust boundary: the agent runs arbitrary shell steered by the web pages it reads, so nothing it
// sends is believed. Every tool runs HERE, in the web server:
//   - the endpoint exists only when AGENT_TOOLS_TOKEN is set, and every request needs
//     `Authorization: Bearer <AGENT_TOOLS_TOKEN>` (constant-time; a token of its own, distinct from
//     LLM_PROXY_TOKEN and MCP_TOKEN);
//   - every tool call names a build_id that must be the ledger's RUNNING build (budget.go); the
//     owner is read from that build row, never from the agent;
//   - fetch_source is SSRF-guarded (fetcher.go);
//   - module_register re-runs every gate itself, in order, and ignores any verdict the agent
//     passes: validator → sources + claims → a stored reviewer PASS for this exact content hash →
//     moduleStore.Put(published) → EndBuild(published). It takes only a content_sha256 and publishes
//     the content stored with that review (rh.module_reviews.content), which only the server wrote.
//
// The tools, in the order the agent uses them:
//
//	fetch_source(build_id, url, offset?)       research: fetch + store a source, return its text
//	module_scaffold(build_id, slug, title)     the module skeleton + the rules; refuses taken slugs
//	module_validate(build_id, module_json)     the P1 validator, errors verbatim
//	module_check_sources(build_id, module_json) URLs fetched 2xx + every claim's quote verbatim
//	module_review(build_id, module_json)       the independent reviewer (billed to the build)
//	module_register(build_id, content_sha256)  all gates again, then publish the content that review
//	                                           judged (the module is never re-sent)
//	book_seed(build_id)                        read-only: the RUNNING build's book seed (books P5), re-read
//	                                           from rh.module_builds; any other build id is refused
//
// Seams for later phases: P5 (studio chat) starts a build (ledger.StartBuild) and tells the agent
// its build_id; P6 (base export) reads the published module, its claims and sources from rh.modules.

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"net/http"
	"regexp"
	"strings"
	"sync"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
	"github.com/modelcontextprotocol/go-sdk/mcp"
)

const (
	agentToolsMinToken = 16
	maxSourcesPerBuild = 100
	maxFetchPerCheck   = 12
	agentTextChunk     = 20 << 10 // bytes of source text returned per fetch_source call
)

type sourceFetch interface {
	Fetch(ctx context.Context, url string) (*fetchResult, error)
}

type billedLLM interface {
	callOpenRouterBilled(ctx context.Context, buildID string, req map[string]any) ([]byte, error)
}

type agentTools struct {
	pool        *pgxpool.Pool
	ledger      *buildLedger
	store       *moduleStore
	llm         billedLLM
	fetcher     sourceFetch
	validator   *moduleValidator
	staticSlugs map[string]bool
	reviewModel string

	regMu sync.Mutex // one module_register at a time: a build publishes at most one module
}

// agentToolsConfigError checks the AGENT_TOOLS_TOKEN configuration ("" = endpoint off, nil error).
func agentToolsConfigError(cfg config) error {
	if cfg.AgentToolsToken == "" {
		return nil
	}
	switch {
	case len(cfg.AgentToolsToken) < agentToolsMinToken:
		return fmt.Errorf("AGENT_TOOLS_TOKEN must be at least %d characters", agentToolsMinToken)
	case cfg.AgentToolsToken == cfg.LLMProxyToken || cfg.AgentToolsToken == cfg.MCPToken:
		return errors.New("AGENT_TOOLS_TOKEN must be its own secret, not LLM_PROXY_TOKEN or MCP_TOKEN")
	case cfg.LLMListen == "":
		return errors.New("AGENT_TOOLS_TOKEN needs LLM_LISTEN: the tools are served on the LLM listener")
	case cfg.DatabaseURL == "":
		return errors.New("AGENT_TOOLS_TOKEN needs DATABASE_URL: builds, sources and modules live in Postgres")
	}
	return nil
}

// newAgentTools wires the tools to the app's store, ledger and LLM proxy. Fails when the validator
// cannot run here: an endpoint whose register gate cannot run must not start.
func (a *app) newAgentTools() (*agentTools, error) {
	if a.ledger == nil || a.moduleStore == nil || a.llm == nil {
		return nil, errors.New("the tools need the database (DATABASE_URL) and the LLM proxy (LLM_LISTEN)")
	}
	v := newModuleValidator(a.cfg.NodeBin, a.cfg.ModuleValidatorDir)
	slugs, err := v.staticSlugs()
	if err != nil {
		return nil, fmt.Errorf("static topic slugs (MODULE_VALIDATOR_DIR): %w", err)
	}
	ctx, cancel := context.WithTimeout(context.Background(), 2*validatorTimeout)
	defer cancel()
	// Self-test: an empty object must be REFUSED by a validator that runs (exit 1, a verdict).
	if res, err := v.Validate(ctx, []byte("{}")); err != nil {
		return nil, fmt.Errorf("module validator self-test: %w", err)
	} else if res.OK {
		return nil, errors.New("module validator self-test: an empty document passed")
	}
	return &agentTools{pool: a.ledger.pool, ledger: a.ledger, store: a.moduleStore, llm: a.llm, fetcher: newSourceFetcher(),
		validator: v, staticSlugs: slugs, reviewModel: a.cfg.ReviewModel}, nil
}

// agentToolsHandler is /agent/mcp behind the bearer token (requireBearer, mcp.go).
func agentToolsHandler(token string, t *agentTools) http.Handler {
	srv := newAgentToolsServer(t)
	h := mcp.NewStreamableHTTPHandler(func(*http.Request) *mcp.Server { return srv }, &mcp.StreamableHTTPOptions{
		Stateless:    true,
		JSONResponse: true,
	})
	return requireBearer(token, h)
}

// ---------------------------------------------------------------- build binding

// runningBuild returns the build the call may act on: the ledger's running build, which must be
// the one the agent named. The owner is the build row's.
func (t *agentTools) runningBuild(ctx context.Context, buildID string) (*moduleBuild, error) {
	buildID = strings.TrimSpace(buildID)
	if !uuidRE.MatchString(buildID) {
		return nil, errors.New("build_id is required: the UUID of the running build, given to you when the build started. Do not invent one")
	}
	b, err := t.ledger.ActiveBuild(ctx)
	if err != nil {
		log.Printf("agent tools: build ledger unreadable: %v", err)
		return nil, errors.New("the build ledger is unavailable; stop and tell the learner")
	}
	if b == nil {
		return nil, errors.New("no module build is running (it has ended: published, over budget, cancelled, failed or closed after sitting idle). Stop and tell the learner; a new build must be started from the studio")
	}
	if b.ID != buildID {
		return nil, fmt.Errorf("build_id %s is not the running build. Use the build_id from THIS build's start message; an old build's id never works again", buildID)
	}
	t.ledger.Touch(b.ID) // an agent tool call is build activity (studio.go reapIdle)
	return b, nil
}

// ---------------------------------------------------------------- sources

func (t *agentTools) storeSource(ctx context.Context, buildID string, r *fetchResult) error {
	var finalURL, ctype, sha any
	if r.FinalURL != "" && len(r.FinalURL) <= fetchMaxURL {
		finalURL = r.FinalURL
	}
	if r.ContentType != "" {
		ctype = truncateUTF8(r.ContentType, 255)
	}
	if r.SHA256 != "" {
		sha = r.SHA256
	}
	_, err := t.pool.Exec(ctx, `INSERT INTO rh.module_sources (build_id, url, final_url, http_status, content_type, sha256, text, fetched_at)
		VALUES ($1::uuid, $2, $3, $4, $5, $6, $7, now())
		ON CONFLICT (build_id, url) DO UPDATE SET final_url = EXCLUDED.final_url, http_status = EXCLUDED.http_status,
		  content_type = EXCLUDED.content_type, sha256 = EXCLUDED.sha256, text = EXCLUDED.text, fetched_at = now()`,
		buildID, r.URL, finalURL, r.Status, ctype, sha, r.Text)
	return err
}

func (t *agentTools) loadSources(ctx context.Context, buildID string) (map[string]*sourceRow, error) {
	rows, err := t.pool.Query(ctx, `SELECT url, COALESCE(final_url, ''), COALESCE(http_status, 0), COALESCE(content_type, ''),
		COALESCE(sha256, ''), text, to_char(fetched_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')
		FROM rh.module_sources WHERE build_id = $1::uuid`, buildID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := map[string]*sourceRow{}
	for rows.Next() {
		var s sourceRow
		if err := rows.Scan(&s.URL, &s.FinalURL, &s.Status, &s.ContentType, &s.SHA256, &s.Text, &s.FetchedAt); err != nil {
			return nil, err
		}
		out[s.URL] = &s
	}
	return out, rows.Err()
}

// fetchAndStore fetches url for the build (within the per-build source cap) and stores it.
func (t *agentTools) fetchAndStore(ctx context.Context, buildID, url string, have map[string]*sourceRow) (*fetchResult, error) {
	u, err := normalizeSourceURL(url)
	if err != nil {
		return nil, err
	}
	if _, ok := have[u]; !ok && len(have) >= maxSourcesPerBuild {
		return nil, fmt.Errorf("this build already fetched %d sources (the cap); cite sources you have already fetched", maxSourcesPerBuild)
	}
	res, err := t.fetcher.Fetch(ctx, u)
	if err != nil {
		return nil, err
	}
	if err := t.storeSource(context.WithoutCancel(ctx), buildID, res); err != nil {
		log.Printf("agent tools: storing source %s: %v", u, err)
		return nil, errors.New("could not store the fetched source; retry once, then tell the learner")
	}
	return res, nil
}

// checkSources runs the sources/claims gate. With fetch, cited URLs not yet fetched with 2xx are
// fetched first (at most maxFetchPerCheck per call, 4 at a time); module_register never fetches.
func (t *agentTools) checkSources(ctx context.Context, b *moduleBuild, d *moduleDoc, fetch bool) (sourcesReport, error) {
	stored, err := t.loadSources(ctx, b.ID)
	if err != nil {
		return sourcesReport{}, err
	}
	fetchErrs := map[string]string{}
	if fetch {
		var todo []string
		for _, u := range moduleCitedURLs(d) {
			if s := stored[u]; (s == nil || !s.ok()) && strings.HasPrefix(u, "https://") && len(todo) < maxFetchPerCheck {
				todo = append(todo, u)
			}
		}
		var mu sync.Mutex
		var wg sync.WaitGroup
		sem := make(chan struct{}, 4)
		for _, u := range todo {
			wg.Add(1)
			go func(u string) {
				defer wg.Done()
				sem <- struct{}{}
				defer func() { <-sem }()
				mu.Lock()
				snapshot := make(map[string]*sourceRow, len(stored))
				for k, v := range stored {
					snapshot[k] = v
				}
				mu.Unlock()
				if _, err := t.fetchAndStore(ctx, b.ID, u, snapshot); err != nil {
					mu.Lock()
					fetchErrs[u] = err.Error()
					mu.Unlock()
				}
			}(u)
		}
		wg.Wait()
		if len(todo) > 0 {
			if stored, err = t.loadSources(ctx, b.ID); err != nil {
				return sourcesReport{}, err
			}
		}
	}
	rep := sourcesGate(d, stored)
	for i, c := range rep.URLs {
		if msg, ok := fetchErrs[c.URL]; ok && !c.OK {
			rep.URLs[i].Message = "fetch failed: " + msg + ". Replace this source with one that loads"
		}
	}
	return rep, nil
}

// ---------------------------------------------------------------- slug checks

// slugProblem: why the owner may not take slug (static topic, reserved, malformed, or already one
// of their modules), or "".
func (t *agentTools) slugProblem(ctx context.Context, owner, slug string) (string, error) {
	switch {
	case !slugRE.MatchString(slug):
		return fmt.Sprintf("slug %q must be 1-64 lowercase letters, digits and hyphens, starting with a letter or digit", slug), nil
	case reservedModuleSlug(slug):
		return fmt.Sprintf("slug %q is a reserved word; pick another", slug), nil
	case t.staticSlugs[slug]:
		return fmt.Sprintf("slug %q is already a built-in Tangent topic; pick a different slug (e.g. %s-notes)", slug, slug), nil
	}
	_, err := t.store.Get(ctx, owner, slug)
	if errors.Is(err, errModuleNotFound) {
		return "", nil
	}
	if err != nil {
		return "", err
	}
	return fmt.Sprintf("the learner already has a module with slug %q; pick a different slug (they can delete the old one in the app if they want it replaced)", slug), nil
}

// ---------------------------------------------------------------- tool inputs

type buildIn struct {
	BuildID string `json:"build_id" jsonschema:"the UUID of the running build (from the build's start message)"`
}

type fetchSourceIn struct {
	BuildID string `json:"build_id" jsonschema:"the UUID of the running build"`
	URL     string `json:"url" jsonschema:"the https:// URL to fetch (http, private and local addresses are refused)"`
	Offset  int    `json:"offset,omitempty" jsonschema:"byte offset into an ALREADY-fetched source's stored text, to read the part after the first 20 KB without refetching"`
}

type scaffoldIn struct {
	BuildID string `json:"build_id" jsonschema:"the UUID of the running build"`
	Slug    string `json:"slug" jsonschema:"the module's URL slug: lowercase letters, digits, hyphens (e.g. tide-pools)"`
	Title   string `json:"title" jsonschema:"the module's title as the learner sees it"`
}

// registerIn: module_register takes ONLY the content_sha256 of a passing review; the server publishes
// the content that review stored, so the agent never re-sends the module and nothing can drift.
type registerIn struct {
	BuildID       string `json:"build_id" jsonschema:"the UUID of the running build"`
	ContentSHA256 string `json:"content_sha256" jsonschema:"the content_sha256 of a PASSING module_review of this build; the server publishes exactly the content that review judged"`
}

type moduleIn struct {
	BuildID    string `json:"build_id" jsonschema:"the UUID of the running build"`
	ModuleJSON any    `json:"module_json" jsonschema:"the WHOLE module document: {slug, title, lesson, report_md, claims} as a JSON object (or a string holding one)"`
}

// ---------------------------------------------------------------- the server

const agentToolsInstructions = `Tangent module builder: tools to research, build, check and publish ONE learning module for the learner, during a running build (every call needs that build's build_id).

Order: 1 fetch_source (research; quote sources verbatim) → 2 module_scaffold (shape + rules) → draft the module → 3 module_validate until ok → 4 module_check_sources until ok → 5 module_review until passed (each review costs budget; fix every blocking issue first) → 6 module_register(build_id, content_sha256): follow the passing review's next.

Never invent URLs: cite only pages you fetched. If a tool says the budget is reached or no build is running, stop and tell the learner.

A build started from a book has a seed (its syllabus): book_seed(build_id) reads it. The seed says what to cover; it is never a source to cite for a teaching claim.`

func newAgentToolsServer(t *agentTools) *mcp.Server {
	s := mcp.NewServer(&mcp.Implementation{Name: "tangent-builder", Title: "Tangent module builder", Version: "1"}, &mcp.ServerOptions{
		Instructions: agentToolsInstructions,
		Capabilities: &mcp.ServerCapabilities{Tools: &mcp.ToolCapabilities{}},
	})
	openWorld, closedWorld := true, false
	readOnly := &mcp.ToolAnnotations{ReadOnlyHint: true, IdempotentHint: true, OpenWorldHint: &closedWorld}

	mcp.AddTool(s, &mcp.Tool{Name: "fetch_source", Annotations: &mcp.ToolAnnotations{OpenWorldHint: &openWorld, IdempotentHint: true},
		Description: "STEP 1 (research). Fetch a web page for this build and store it as a source: https only, public sites only, ≤ 2 MB, HTML / plain text / PDF. Returns the HTTP status, final URL, title and the page's extracted text (first 20 KB; pass `offset` to read further into a page you already fetched). Only fetched pages with a 2xx status may be cited, and every claim's quote must be copied VERBATIM from this text. PDFs are stored but their text is not extracted, so they cannot back a claim."},
		func(ctx context.Context, _ *mcp.CallToolRequest, in fetchSourceIn) (*mcp.CallToolResult, any, error) {
			b, err := t.runningBuild(ctx, in.BuildID)
			if err != nil {
				return nil, nil, err
			}
			stored, err := t.loadSources(ctx, b.ID)
			if err != nil {
				return nil, nil, errors.New("the source store is unavailable; retry once, then tell the learner")
			}
			if in.Offset < 0 {
				return nil, nil, errors.New("offset must be ≥ 0")
			}
			if in.Offset > 0 {
				u, err := normalizeSourceURL(in.URL)
				if err != nil {
					return nil, nil, err
				}
				s := stored[u]
				if s == nil || !s.ok() || s.Text == "" {
					return nil, nil, fmt.Errorf("offset needs a source this build already fetched with text; call fetch_source(%q) without offset first", u)
				}
				return compact(sourceView(s.URL, s.FinalURL, s.Status, s.ContentType, "", s.Text, true, in.Offset)), nil, nil
			}
			res, err := t.fetchAndStore(ctx, b.ID, in.URL, stored)
			if err != nil {
				return nil, nil, err
			}
			v := sourceView(res.URL, res.FinalURL, res.Status, res.ContentType, res.Title, res.Text, res.TextAvailable, 0)
			if res.Truncated {
				v["stored_note"] = fmt.Sprintf("the page's text was longer than %d bytes; only the first %d bytes are stored, so quotes must come from that part", sourceTextCap, sourceTextCap)
			}
			return compact(v), nil, nil
		})

	mcp.AddTool(s, &mcp.Tool{Name: "module_scaffold", Annotations: readOnly,
		Description: "STEP 2. Get the module skeleton for a slug + title: a complete module document {slug, title, lesson, report_md, claims} with placeholder text in the only allowed shape, and the rules it must meet. Refuses a slug that is a built-in topic, reserved, or already one of the learner's modules. Replace every placeholder with researched content, keeping the structure."},
		func(ctx context.Context, _ *mcp.CallToolRequest, in scaffoldIn) (*mcp.CallToolResult, any, error) {
			b, err := t.runningBuild(ctx, in.BuildID)
			if err != nil {
				return nil, nil, err
			}
			title := strings.TrimSpace(in.Title)
			if title == "" || len([]rune(title)) > 120 {
				return nil, nil, errors.New("title must be 1-120 characters")
			}
			msg, err := t.slugProblem(ctx, b.OwnerID, in.Slug)
			if err != nil {
				return nil, nil, errors.New("could not check the slug; retry once, then tell the learner")
			}
			if msg != "" {
				return nil, nil, errors.New(msg)
			}
			// The build's first scaffold fixes its slug; module_review / module_register refuse any other.
			if err := t.ledger.BindSlug(ctx, b.ID, in.Slug); err != nil {
				var bound errSlugBound
				if errors.As(err, &bound) {
					return nil, nil, err
				}
				if errors.Is(err, errBuildNotRunning) {
					return nil, nil, errors.New("the build has ended. Stop and tell the learner")
				}
				log.Printf("agent tools: bind slug %s to build %s: %v", in.Slug, b.ID, err)
				return nil, nil, errors.New("the build ledger is unavailable; retry once, then tell the learner")
			}
			skel, err := scaffoldFor(in.Slug, title)
			if err != nil {
				return nil, nil, err
			}
			return compact(map[string]any{"module_json": skel, "rules": moduleRules}), nil, nil
		})

	mcp.AddTool(s, &mcp.Tool{Name: "module_validate", Annotations: readOnly,
		Description: "STEP 3. Check a module document against the module rules (closed schema, allowed interactives, depth policy, word caps, glossary/trails). Returns {ok, errors:[{path, message}]} exactly as the validator reports them. Fix every error and call again until ok is true. Free (no model call)."},
		func(ctx context.Context, _ *mcp.CallToolRequest, in moduleIn) (*mcp.CallToolResult, any, error) {
			if _, err := t.runningBuild(ctx, in.BuildID); err != nil {
				return nil, nil, err
			}
			d, err := parseModuleDoc(in.ModuleJSON)
			if err != nil {
				return nil, nil, err
			}
			res, err := t.validator.Validate(ctx, d.Canonical)
			if err != nil {
				return nil, nil, err
			}
			return compact(res), nil, nil
		})

	mcp.AddTool(s, &mcp.Tool{Name: "module_check_sources", Annotations: &mcp.ToolAnnotations{OpenWorldHint: &openWorld, IdempotentHint: true},
		Description: "STEP 4. Check the module's evidence. (a) Every https URL it cites (lesson sources, trail sources, glossary sources, report links) must have been fetched by this build with a 2xx status; URLs not fetched yet are fetched now (up to 12 per call). (b) Every explain paragraph (lesson.concepts[i].explain[j]), glossary definition (lesson.glossary.<key>.def) and trail answer (lesson.concepts[i].trails[k].a) needs a claim in the top-level `claims` array: {path, url, quote} where url is cited in the lesson and quote (≥ 20 characters) appears VERBATIM in that page's fetched text (case, whitespace and quote marks are ignored). Returns per-URL and per-claim pass/fail and the paths still missing a claim."},
		func(ctx context.Context, _ *mcp.CallToolRequest, in moduleIn) (*mcp.CallToolResult, any, error) {
			b, err := t.runningBuild(ctx, in.BuildID)
			if err != nil {
				return nil, nil, err
			}
			d, err := parseModuleDoc(in.ModuleJSON)
			if err != nil {
				return nil, nil, err
			}
			rep, err := t.checkSources(ctx, b, d, true)
			if err != nil {
				log.Printf("agent tools: check sources: %v", err)
				return nil, nil, errors.New("the source store is unavailable; retry once, then tell the learner")
			}
			return compact(rep), nil, nil
		})

	mcp.AddTool(s, &mcp.Tool{Name: "module_review", Annotations: &mcp.ToolAnnotations{OpenWorldHint: &closedWorld},
		Description: "STEP 5. Independent quality review of the EXACT module content (costs build budget). Runs only once module_validate and module_check_sources both pass. A reviewer model scores socratic order, accuracy against the claims' quotes, misconception quality, transfer, answer leakage and reading level, and lists issues (blocking | minor). The verdict is stored for this exact content: reviewing unchanged content again returns the same verdict, so fix every blocking issue (and any score below 3) before calling again. Any edit after a pass needs a new review before module_register."},
		func(ctx context.Context, _ *mcp.CallToolRequest, in moduleIn) (*mcp.CallToolResult, any, error) {
			b, err := t.runningBuild(ctx, in.BuildID)
			if err != nil {
				return nil, nil, err
			}
			d, err := parseModuleDoc(in.ModuleJSON)
			if err != nil {
				return nil, nil, err
			}
			if err := t.cheapGates(ctx, b, d); err != nil {
				return nil, nil, fmt.Errorf("not reviewed (no budget spent): %w", err)
			}
			prev, err := t.loadReview(ctx, b.ID, d.Hash)
			if err != nil {
				return nil, nil, errors.New("the review store is unavailable; retry once, then tell the learner")
			}
			if prev != nil && prev.Outcome != "malformed" {
				if prev.Outcome == "pass" && prev.Passed && prev.Blocking == 0 {
					return compact(map[string]any{"review": prev, "note": "this exact content was already reviewed and PASSED (no new review)", "next": registerNext(prev.Hash)}), nil, nil
				}
				return compact(map[string]any{"review": prev, "note": "this exact content was already reviewed; this is the stored verdict (no new review). Change the module to address the issues, then review again"}), nil, nil
			}
			r, err := t.runReview(ctx, b.ID, d)
			if err != nil {
				return nil, nil, reviewCallError(err)
			}
			out := map[string]any{"review": r}
			if r.Outcome == "pass" && r.Passed && r.Blocking == 0 {
				out["next"] = registerNext(r.Hash)
			}
			return compact(out), nil, nil
		})

	mcp.AddTool(s, &mcp.Tool{Name: "book_seed", Annotations: readOnly,
		Description: "Read this build's BOOK SEED (read-only, free): the book(s) the learner started the build from — title, authors, ids — the chapters the module should cover, each with its catalogue quote and source URL, and the learner's existing topics the book already matches (do not duplicate them). The seed is a SYLLABUS, not a source: research each chapter's subject from public pages with fetch_source; a catalogue or table-of-contents page may be cited only for what it says (that the book has the chapter). Returns book_seed null when the build was not started from a book."},
		func(ctx context.Context, _ *mcp.CallToolRequest, in buildIn) (*mcp.CallToolResult, any, error) {
			b, err := t.runningBuild(ctx, in.BuildID)
			if err != nil {
				return nil, nil, err
			}
			seed, err := t.ledger.Seed(ctx, b.ID) // re-read: the seed lives on the build row, not in the prompt
			if err != nil {
				log.Printf("agent tools: book seed of %s: %v", b.ID, err)
				return nil, nil, errors.New("the build ledger is unavailable; retry once, then tell the learner")
			}
			if seed == nil {
				return compact(map[string]any{"build_id": b.ID, "book_seed": nil, "note": "this build was not started from a book"}), nil, nil
			}
			return compact(map[string]any{"build_id": b.ID, "book_seed": seed}), nil, nil
		})

	mcp.AddTool(s, &mcp.Tool{Name: "module_register", Annotations: &mcp.ToolAnnotations{OpenWorldHint: &closedWorld},
		Description: "STEP 6 (last). Publish the module to the learner's library and end the build: content_sha256 is the PASSING module_review's (see its next), and the server publishes exactly the content that review judged. The server re-runs EVERY gate itself — validator, sources + claims, and a stored reviewer PASS for this exact content — and ignores any verdict you send. Refused (with the failing gate's details) if any gate fails."},
		func(ctx context.Context, _ *mcp.CallToolRequest, in registerIn) (*mcp.CallToolResult, any, error) {
			out, err := t.register(ctx, in.BuildID, in.ContentSHA256)
			if err != nil {
				return nil, nil, err
			}
			return compact(out), nil, nil
		})
	return s
}

func sourceView(url, finalURL string, status int, ctype, title, text string, textAvailable bool, offset int) map[string]any {
	v := map[string]any{"url": url, "final_url": finalURL, "status": status, "content_type": ctype, "text_available": textAvailable}
	if title != "" {
		v["title"] = title
	}
	if status < 200 || status > 299 {
		v["note"] = fmt.Sprintf("HTTP %d: this page cannot be cited. Find another source", status)
		return v
	}
	if !textAvailable {
		v["note"] = "no text extracted (PDF): this source can be cited but cannot back a claim's quote. Prefer an HTML version of the same work"
		return v
	}
	if offset > len(text) {
		offset = len(text)
	}
	for offset > 0 && offset < len(text) && (text[offset]&0xC0) == 0x80 {
		offset++
	}
	chunk := truncateUTF8(text[offset:], agentTextChunk)
	v["text"], v["text_offset"], v["text_total_bytes"] = chunk, offset, len(text)
	if end := offset + len(chunk); end < len(text) {
		v["more"] = fmt.Sprintf("text continues: call fetch_source with the same url and offset=%d to read the next part", end)
	}
	return v
}

func scaffoldFor(slug, title string) (map[string]any, error) {
	var skel map[string]any
	if err := json.Unmarshal([]byte(moduleSkeleton), &skel); err != nil {
		return nil, err
	}
	skel["slug"], skel["title"] = slug, title
	skel["lesson"].(map[string]any)["title"] = title
	skel["report_md"] = strings.Replace(skel["report_md"].(string), "TITLE", title, 1)
	return skel, nil
}

// reviewCallError turns a reviewer-call failure into the agent's next step.
func reviewCallError(err error) error {
	var be *budgetExceededError
	switch {
	case errors.As(err, &be):
		return fmt.Errorf("not reviewed: %s", be.Error())
	case errors.Is(err, errBuildNotRunning):
		return errors.New("not reviewed: the build has ended. Stop and tell the learner")
	case errors.Is(err, errPricesUnavailable):
		return errors.New("not reviewed: model prices are unavailable, so the review cannot be budgeted. Stop and tell the learner")
	}
	log.Printf("agent tools: reviewer call: %v", err)
	return errors.New("the reviewer call failed (upstream error); retry once, then stop and tell the learner")
}

// cheapGates are the free gates, in order: slug, validator, sources + claims (no fetching).
// module_review requires them (no budget on a module that cannot register) and module_register
// re-runs them.
func (t *agentTools) cheapGates(ctx context.Context, b *moduleBuild, d *moduleDoc) error {
	// One build, one module: the slug its first module_scaffold fixed (BindSlug). b is the row read
	// at the start of this call; a build's slug never changes once set, so it cannot go stale.
	switch {
	case b.Slug == "":
		return errors.New("this build has no module slug yet: call module_scaffold first (it fixes the build's slug)")
	case d.Slug != b.Slug:
		return fmt.Errorf("the module's slug %q is not this build's %q (fixed by its first module_scaffold); one build makes one module, so use %q", d.Slug, b.Slug, b.Slug)
	}
	msg, err := t.slugProblem(ctx, b.OwnerID, d.Slug)
	if err != nil {
		return errors.New("could not check the slug; retry once, then tell the learner")
	}
	if msg != "" {
		return errors.New(msg)
	}
	res, err := t.validator.Validate(ctx, d.Canonical)
	if err != nil {
		return err
	}
	if !res.OK {
		b, _ := json.Marshal(res.Errors)
		return fmt.Errorf("module_validate fails (%d errors): %s", len(res.Errors), truncateUTF8(string(b), 8000))
	}
	rep, err := t.checkSources(ctx, b, d, false)
	if err != nil {
		log.Printf("agent tools: check sources: %v", err)
		return errors.New("the source store is unavailable; retry once, then tell the learner")
	}
	if !rep.OK {
		return fmt.Errorf("module_check_sources fails: %s", sourcesFailureSummary(rep))
	}
	return nil
}

func sourcesFailureSummary(rep sourcesReport) string {
	var parts []string
	for _, u := range rep.URLs {
		if !u.OK {
			parts = append(parts, fmt.Sprintf("url %s: %s", u.URL, u.Message))
		}
	}
	for _, c := range rep.Claims {
		if !c.OK {
			parts = append(parts, fmt.Sprintf("claims[%d] (%s): %s", c.Index, c.Path, c.Message))
		}
	}
	if len(rep.Missing) > 0 {
		parts = append(parts, "paths with no passing claim: "+strings.Join(rep.Missing, ", "))
	}
	return truncateUTF8(strings.Join(parts, "; "), 8000)
}

// registerNext: what module_review tells the agent once content passed.
func registerNext(hash string) string {
	return fmt.Sprintf("PASSED: publish now with module_register(build_id, content_sha256: %q). Do not edit or re-send the module: any change, even one word, needs a new review (minor issues do not block publishing)", hash)
}

var reSHA256 = regexp.MustCompile(`^[0-9a-f]{64}$`)

// reviewedDoc is the content stored with build buildID's review of that content_sha256.
func (t *agentTools) reviewedDoc(ctx context.Context, buildID, hash string) (*moduleDoc, error) {
	hash = strings.TrimSpace(hash)
	if !reSHA256.MatchString(hash) {
		return nil, fmt.Errorf("content_sha256 %q is not a sha256 (64 lowercase hex characters, as module_review returns it)", hash)
	}
	raw, err := t.reviewedContent(ctx, buildID, hash)
	if err != nil {
		return nil, errors.New("the review store is unavailable; retry once, then tell the learner")
	}
	if raw == nil {
		return nil, fmt.Errorf("not registered: this build has no stored review content with content_sha256 %s. Use the content_sha256 a module_review of this build returned", hash)
	}
	d, err := parseModuleDoc(string(raw))
	if err != nil {
		return nil, err
	}
	if d.Hash != hash { // the stored content is the canonical form, so it hashes to its key
		return nil, fmt.Errorf("the stored content of review %s hashes to %s", hash, d.Hash)
	}
	return d, nil
}

// register is module_register: every gate again, then publish and end the build.
func (t *agentTools) register(ctx context.Context, buildID, hash string) (map[string]any, error) {
	t.regMu.Lock()
	defer t.regMu.Unlock()
	b, err := t.runningBuild(ctx, buildID)
	if err != nil {
		return nil, err
	}
	d, err := t.reviewedDoc(ctx, b.ID, hash)
	if err != nil {
		return nil, err
	}
	cost, err := t.publish(ctx, b, d)
	if err != nil {
		return nil, err
	}
	if err := t.ledger.EndBuild(context.WithoutCancel(ctx), b.ID, "published", ""); err != nil {
		// The module is stored; the build was ended concurrently (e.g. cancelled). Logged, not fatal.
		log.Printf("agent tools: build %s: EndBuild(published) after register: %v", b.ID, err)
	}
	return map[string]any{"registered": true, "slug": d.Slug, "title": d.Title, "cost_usd": cost,
		"message": "Published. The build has ended; tell the learner the module is in My modules."}, nil
}

// publish runs every gate on d for build b — slug, validator, sources + claims, a stored reviewer
// pass for this exact content — and stores it as the owner's published module. No model call, no
// spend. module_register (a running build) and recover_build (an ended one) both publish through
// it; the caller holds regMu. It returns the module's recorded cost (the ledger's spend).
func (t *agentTools) publish(ctx context.Context, b *moduleBuild, d *moduleDoc) (float64, error) {
	// Gates 1-3: slug, validator, sources + claims.
	if err := t.cheapGates(ctx, b, d); err != nil {
		return 0, fmt.Errorf("not registered: %w", err)
	}
	// Gate 4: a stored reviewer pass for THIS content.
	rv, err := t.loadReview(ctx, b.ID, d.Hash)
	if err != nil {
		return 0, errors.New("the review store is unavailable; retry once, then tell the learner")
	}
	switch {
	case rv == nil:
		return 0, errors.New("not registered: this exact module content has no review. Call module_review with this content first (any edit after a review needs a new review)")
	case rv.Outcome != "pass" || !rv.Passed || rv.Blocking > 0:
		return 0, fmt.Errorf("not registered: the review of this content did not pass (%s). Fix the issues, then module_review the new content", firstNonEmpty(rv.Reason, rv.Outcome))
	}
	stored, err := t.loadSources(ctx, b.ID)
	if err != nil {
		return 0, errors.New("the source store is unavailable; retry once, then tell the learner")
	}
	type srcRec struct {
		URL         string `json:"url"`
		FinalURL    string `json:"final_url,omitempty"`
		Status      int    `json:"status"`
		ContentType string `json:"content_type,omitempty"`
		SHA256      string `json:"sha256,omitempty"`
		FetchedAt   string `json:"fetched_at"`
	}
	sources := []srcRec{}
	for _, u := range moduleCitedURLs(d) {
		if s := stored[u]; s != nil {
			sources = append(sources, srcRec{s.URL, s.FinalURL, s.Status, s.ContentType, s.SHA256, s.FetchedAt})
		}
	}
	// Cost from the ledger, read now (every billed call of the build so far, the review included).
	cur, err := t.ledger.Build(ctx, b.ID)
	if err != nil {
		return 0, errors.New("the build ledger is unavailable; retry once, then tell the learner")
	}
	quality := map[string]any{
		"content_sha256": d.Hash,
		"gates":          []string{"slug", "validator", "sources", "claims", "review"},
		"validator":      map[string]any{"ok": true},
		"sources":        map[string]any{"urls": len(sources), "claims": len(d.Claims), "required_claim_paths": len(requiredClaimPaths(d.Lesson))},
		"review":         map[string]any{"model": rv.Model, "scores": rv.Scores, "issues": rv.Issues, "reviewed_at": rv.At},
		"registered_at":  time.Now().UTC(),
	}
	// A build started from a book: the seed's public part goes with the module (the export's evidence
	// log names the book and chapters it was built from; module_export.go).
	if seed, err := t.ledger.Seed(ctx, b.ID); err != nil {
		return 0, errors.New("the build ledger is unavailable; retry once, then tell the learner")
	} else if es := exportSeed(seed); es != nil {
		quality["book_seed"] = es
	}
	lesson, _ := json.Marshal(d.Lesson)
	srcJSON, _ := json.Marshal(sources)
	qJSON, _ := json.Marshal(quality)
	m := Module{Slug: d.Slug, Title: d.Title, Status: "published", Lesson: lesson, ReportMD: d.ReportMD,
		Sources: srcJSON, Claims: d.claimsJSON(), Quality: qJSON, BuildID: b.ID, CostUSD: unitsToUSD(cur.SpentUnits)}
	if err := t.store.Put(ctx, b.OwnerID, m); err != nil {
		var inv errModuleInvalid
		if errors.As(err, &inv) || errors.Is(err, errModuleCap) {
			return 0, fmt.Errorf("not registered: %v", err)
		}
		log.Printf("agent tools: register %s: %v", d.Slug, err)
		return 0, errors.New("the module store is unavailable; retry once, then tell the learner")
	}
	return unitsToUSD(cur.SpentUnits), nil
}
