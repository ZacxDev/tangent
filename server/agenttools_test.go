package main

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"

	"github.com/ZacxDev/tangent/server/ground"
	"github.com/modelcontextprotocol/go-sdk/mcp"
)

const agentTestToken = "agent-tools-token-0123456789"

var agentToolNames = []string{"book_seed", "fetch_source", "module_check_sources", "module_register", "module_review", "module_scaffold", "module_validate"}

// repoRoot is the checkout (server/..): lib/validate-module.mjs, app.js and lesson-engine.js live
// there, exactly as they do in the image's MODULE_VALIDATOR_DIR.
func repoRoot(t *testing.T) string {
	t.Helper()
	wd, err := os.Getwd()
	if err != nil {
		t.Fatal(err)
	}
	return filepath.Dir(wd)
}

func nodeBin(t *testing.T) string {
	t.Helper()
	p, err := exec.LookPath("node")
	if err != nil {
		t.Fatalf("node is not on PATH: the validator tests need it (the web image ships it)")
	}
	return p
}

// testValidator runs the REAL validator from the checkout, with a static-slugs file generated the
// way the image generates it (lesson-validator.mjs loadBuiltinSlugs).
func testValidator(t *testing.T) *moduleValidator {
	t.Helper()
	root := repoRoot(t)
	node := nodeBin(t)
	out, err := exec.Command(node, "--input-type=module", "-e",
		`import { loadBuiltinSlugs } from `+fmt.Sprintf("%q", filepath.Join(root, "lib", "lesson-validator.mjs"))+`; console.log(loadBuiltinSlugs(`+fmt.Sprintf("%q", root)+`).join('\n'))`).Output()
	if err != nil {
		t.Fatalf("static slugs: %v", err)
	}
	v := newModuleValidator(node, root)
	v.slugsFile = filepath.Join(t.TempDir(), "static-slugs.txt")
	if err := os.WriteFile(v.slugsFile, out, 0o644); err != nil {
		t.Fatal(err)
	}
	return v
}

// fakeFetcher serves canned pages; counts fetches.
type fakeFetcher struct {
	mu    sync.Mutex
	pages map[string]string // url -> text (status 200 text/html)
	codes map[string]int
	n     atomic.Int64
}

func (f *fakeFetcher) Fetch(_ context.Context, raw string) (*fetchResult, error) {
	u, err := normalizeSourceURL(raw)
	if err != nil {
		return nil, err
	}
	f.n.Add(1)
	f.mu.Lock()
	defer f.mu.Unlock()
	if code, ok := f.codes[u]; ok {
		return &fetchResult{URL: u, FinalURL: u, Status: code}, nil
	}
	text, ok := f.pages[u]
	if !ok {
		return nil, fetchErrorf("fetch of %s failed: no such host (fake)", u)
	}
	return &fetchResult{URL: u, FinalURL: u, Status: 200, ContentType: "text/html", SHA256: strings.Repeat("ab", 32), Title: "Page", Text: text, TextAvailable: true}, nil
}

type toolsRig struct {
	*billingRig
	tools   *agentTools
	fetcher *fakeFetcher
	srv     *httptest.Server
	cs      *mcp.ClientSession
	review  atomic.Value // string: the reviewer's message content
	reviews atomic.Int64 // upstream reviewer calls
}

func newToolsRig(t *testing.T) *toolsRig {
	t.Helper()
	return newToolsRigOn(t, newBillingRig(t))
}

// newToolsRigOn: the agent tools on an existing billing rig (its upstream becomes the reviewer).
func newToolsRigOn(t *testing.T, br *billingRig) *toolsRig {
	t.Helper()
	v := testValidator(t)
	slugs, err := v.staticSlugs()
	if err != nil {
		t.Fatal(err)
	}
	ff := &fakeFetcher{pages: map[string]string{}, codes: map[string]int{}}
	rg := &toolsRig{billingRig: br, fetcher: ff}
	rg.review.Store(`{"pass":true,"scores":` + goodScores + `,"issues":[]}`)
	br.up.setHandler(func(w http.ResponseWriter, r *http.Request) {
		rg.reviews.Add(1)
		content, _ := json.Marshal(rg.review.Load().(string))
		w.Header().Set("Content-Type", "application/json")
		fmt.Fprintf(w, `{"choices":[{"message":{"role":"assistant","content":%s}}],"usage":{"cost":0.0123}}`, content)
	})
	rg.tools = &agentTools{pool: br.store.pool, ledger: br.ledger, store: newModuleStore(br.store.pool), llm: br.proxy,
		fetcher: ff, validator: v, staticSlugs: slugs}
	rg.srv = httptest.NewServer(agentToolsMux(rg.tools))
	t.Cleanup(rg.srv.Close)
	rg.cs = agentClient(t, rg.srv.URL, agentTestToken)
	return rg
}

// agentToolsMux mounts the endpoint the way main.go does (on its own path of the LLM listener).
func agentToolsMux(tools *agentTools) http.Handler {
	m := http.NewServeMux()
	m.Handle("/agent/mcp", agentToolsHandler(agentTestToken, tools))
	return m
}

func agentClient(t *testing.T, base, token string) *mcp.ClientSession {
	t.Helper()
	c := mcp.NewClient(&mcp.Implementation{Name: "agent-test", Version: "1"}, nil)
	cs, err := c.Connect(context.Background(), &mcp.StreamableClientTransport{Endpoint: base + "/agent/mcp", HTTPClient: &http.Client{Transport: bearerRT{token}}, DisableStandaloneSSE: true}, nil)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { cs.Close() })
	return cs
}

func (rg *toolsRig) startBuild(t *testing.T, capUSD float64) string {
	t.Helper()
	// "" like a studio build (studio.go): the first module_scaffold fixes the slug.
	id, err := rg.ledger.StartBuild(context.Background(), tbOwner, "", capUSD)
	if err != nil {
		t.Fatal(err)
	}
	return id
}

// scaffold fixes the build's slug the way the agent does: its first module_scaffold.
func (rg *toolsRig) scaffold(t *testing.T, id, slug string) {
	t.Helper()
	mustTool(t, rg.cs, "module_scaffold", map[string]any{"build_id": id, "slug": slug, "title": "T"}, nil)
}

func (rg *toolsRig) endBuild(t *testing.T, id string) {
	t.Helper()
	if err := rg.ledger.EndBuild(context.Background(), id, "cancelled", ""); err != nil {
		t.Fatal(err)
	}
}

// fixtureModule is tests/fixtures/module-lesson.json (passes the validator) as a module document
// whose every required path has a claim quoting a page the fake fetcher serves.
func (rg *toolsRig) fixtureModule(t *testing.T, slug string) map[string]any {
	t.Helper()
	raw, err := os.ReadFile(filepath.Join(repoRoot(t), "tests", "fixtures", "module-lesson.json"))
	if err != nil {
		t.Fatal(err)
	}
	var lesson map[string]any
	if err := json.Unmarshal(raw, &lesson); err != nil {
		t.Fatal(err)
	}
	var claims []any
	var texts []string
	for _, p := range requiredClaimPaths(lesson) {
		text, ok := lessonText(map[string]any{"lesson": lesson}, p)
		if !ok || len(ground.NormQuote(text)) < minQuoteChars {
			t.Fatalf("fixture path %s: %q", p, text)
		}
		texts = append(texts, text)
		claims = append(claims, map[string]any{"path": p, "url": "https://example.org/tide-pools/1", "quote": text})
	}
	page := "Intro. " + strings.Join(texts, " ") + " Outro."
	rg.fetcher.mu.Lock()
	for _, u := range lessonURLs(lesson) {
		rg.fetcher.pages[u] = page
	}
	rg.fetcher.mu.Unlock()
	return map[string]any{"slug": slug, "title": "Tide pools (P4 test)", "lesson": lesson,
		"report_md": "# Tide pools\n\nFrom the [guide](https://example.org/tide-pools/2).\n", "claims": claims}
}

// regArgs: module_register's arguments for mod — its content_sha256, the only form register takes.
func regArgs(id string, mod map[string]any) map[string]any {
	d, err := parseModuleDoc(mod)
	if err != nil {
		panic(err)
	}
	return map[string]any{"build_id": id, "content_sha256": d.Hash}
}

func callTool(t *testing.T, cs *mcp.ClientSession, name string, args map[string]any) (string, bool) {
	t.Helper()
	return call(t, cs, name, args)
}

func mustTool(t *testing.T, cs *mcp.ClientSession, name string, args map[string]any, out any) {
	t.Helper()
	text, isErr := call(t, cs, name, args)
	if isErr {
		t.Fatalf("%s: tool error: %s", name, text)
	}
	if out != nil {
		if err := json.Unmarshal([]byte(text), out); err != nil {
			t.Fatalf("%s: %v\n%s", name, err, text)
		}
	}
}

func wantToolErr(t *testing.T, cs *mcp.ClientSession, name string, args map[string]any, want string) string {
	t.Helper()
	text, isErr := call(t, cs, name, args)
	if !isErr || !strings.Contains(text, want) {
		t.Fatalf("%s: got (isErr=%v) %s\nwant a tool error containing %q", name, isErr, truncateUTF8(text, 1500), want)
	}
	return text
}

func (rg *toolsRig) build(t *testing.T, id string) *moduleBuild {
	t.Helper()
	b, err := rg.ledger.Build(context.Background(), id)
	if err != nil {
		t.Fatal(err)
	}
	return b
}

// ---------------------------------------------------------------- auth + config (no database)

func TestAgentToolsBearer(t *testing.T) {
	srv := httptest.NewServer(agentToolsMux(&agentTools{}))
	t.Cleanup(srv.Close)
	init := `{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"x","version":"1"}}}`
	for name, auth := range map[string]string{"no header": "", "wrong token": "Bearer " + agentTestToken + "x",
		"LLM proxy token": "Bearer proxy-token", "token without Bearer": agentTestToken, "empty bearer": "Bearer "} {
		resp, body := rawPost(t, srv.URL+"/agent/mcp", auth, init)
		if resp.StatusCode != http.StatusUnauthorized {
			t.Errorf("%s: HTTP %d %s, want 401", name, resp.StatusCode, body)
		}
	}
	// Positive control: the right token gets through, and the tool list is exactly the six tools.
	resp, body := rawPost(t, srv.URL+"/agent/mcp", "Bearer "+agentTestToken, init)
	if resp.StatusCode != http.StatusOK {
		t.Fatalf("right token: HTTP %d %s", resp.StatusCode, body)
	}
	cs := agentClient(t, srv.URL, agentTestToken)
	res, err := cs.ListTools(context.Background(), nil)
	if err != nil {
		t.Fatal(err)
	}
	var names []string
	for _, tl := range res.Tools {
		names = append(names, tl.Name)
	}
	sort.Strings(names)
	if strings.Join(names, ",") != strings.Join(agentToolNames, ",") {
		t.Fatalf("tools %v, want %v", names, agentToolNames)
	}
}

func TestAgentToolsConfig(t *testing.T) {
	base := config{AgentToolsToken: agentTestToken, LLMProxyToken: "proxy-token-xxxxxxxx", MCPToken: "mcp-token-xxxxxxxxxx", LLMListen: ":8090", DatabaseURL: "postgres://x"}
	if err := agentToolsConfigError(base); err != nil {
		t.Fatalf("positive control: %v", err)
	}
	off := base
	off.AgentToolsToken = ""
	if err := agentToolsConfigError(off); err != nil {
		t.Fatalf("unset = off, not an error: %v", err)
	}
	for name, mut := range map[string]func(*config){
		"15-char token":           func(c *config) { c.AgentToolsToken = "123456789012345" },
		"same as LLM_PROXY_TOKEN": func(c *config) { c.AgentToolsToken = c.LLMProxyToken },
		"same as MCP_TOKEN":       func(c *config) { c.AgentToolsToken = c.MCPToken },
		"no LLM listener":         func(c *config) { c.LLMListen = "" },
		"no database":             func(c *config) { c.DatabaseURL = "" },
	} {
		c := base
		mut(&c)
		if err := agentToolsConfigError(c); err == nil {
			t.Errorf("%s: accepted", name)
		}
	}
	// The boundary: exactly 16 characters is enough.
	c := base
	c.AgentToolsToken = "1234567890123456"
	if err := agentToolsConfigError(c); err != nil {
		t.Errorf("16-char token refused: %v", err)
	}
}

// Seam guard: Go's reserved slugs cover the validator's (scaffold refuses them early, and Put after
// the validator must never accept a slug the validator calls reserved).
func TestReservedSlugsCoverValidator(t *testing.T) {
	src, err := os.ReadFile(filepath.Join(repoRoot(t), "lib", "validate-module.mjs"))
	if err != nil {
		t.Fatal(err)
	}
	m := regexp.MustCompile(`RESERVED_SLUGS = \[([^\]]*)\]`).FindSubmatch(src)
	if m == nil {
		t.Fatal("RESERVED_SLUGS not found in lib/validate-module.mjs")
	}
	words := regexp.MustCompile(`'([^']+)'`).FindAllSubmatch(m[1], -1)
	if len(words) < 3 {
		t.Fatalf("parsed only %d reserved slugs", len(words))
	}
	for _, w := range words {
		if !reservedModuleSlugs[string(w[1])] {
			t.Errorf("validator reserves %q but modules.go reservedModuleSlugs does not", w[1])
		}
	}
}

// ---------------------------------------------------------------- the validator subprocess

func TestModuleValidatorFailures(t *testing.T) {
	v := testValidator(t)
	ctx := context.Background()
	// Positive control: it runs and refuses {} with a verdict.
	if res, err := v.Validate(ctx, []byte(`{}`)); err != nil || res.OK || len(res.Errors) == 0 {
		t.Fatalf("positive control: %+v %v", res, err)
	}
	missing := *v
	missing.node = filepath.Join(t.TempDir(), "no-node-here")
	if _, err := missing.Validate(ctx, []byte(`{}`)); err == nil || !strings.Contains(err.Error(), "cannot run on this server") {
		t.Errorf("missing node: %v", err)
	}
	slow := *v
	script := filepath.Join(t.TempDir(), "slow-node")
	sleep, err := exec.LookPath("sleep")
	if err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(script, []byte("#!/bin/sh\nexec "+sleep+" 30\n"), 0o755); err != nil {
		t.Fatal(err)
	}
	slow.node, slow.timeout = script, 300*time.Millisecond
	start := time.Now()
	if _, err := slow.Validate(ctx, []byte(`{}`)); err == nil || !strings.Contains(err.Error(), "timed out after 300ms") {
		t.Errorf("slow validator: %v", err)
	}
	if d := time.Since(start); d > 5*time.Second {
		t.Errorf("timeout took %s", d)
	}
	garbage := *v
	g := filepath.Join(t.TempDir(), "garbage-node")
	if err := os.WriteFile(g, []byte("#!/bin/sh\necho 'not json'\nexit 0\n"), 0o755); err != nil {
		t.Fatal(err)
	}
	garbage.node = g
	if res, err := garbage.Validate(ctx, []byte(`{}`)); err == nil || res.OK {
		t.Errorf("garbage output accepted: %+v %v", res, err)
	}
	lying := *v
	l := filepath.Join(t.TempDir(), "lying-node")
	if err := os.WriteFile(l, []byte("#!/bin/sh\necho '{\"ok\":true,\"errors\":[]}'\nexit 1\n"), 0o755); err != nil {
		t.Fatal(err)
	}
	lying.node = l
	if res, err := lying.Validate(ctx, []byte(`{}`)); err == nil || res.OK {
		t.Errorf("ok output with exit 1 accepted: %+v %v", res, err)
	}
}

// ---------------------------------------------------------------- database-backed tools

func TestAgentToolsBuildBinding(t *testing.T) {
	rg := newToolsRig(t)
	mod := rg.fixtureModule(t, "tide-pools-p4")
	argsFor := func(name, id string) map[string]any {
		switch name {
		case "fetch_source":
			return map[string]any{"build_id": id, "url": "https://example.org/tide-pools/1"}
		case "module_scaffold":
			return map[string]any{"build_id": id, "slug": "tide-pools-p4", "title": "T"}
		case "book_seed":
			return map[string]any{"build_id": id}
		case "module_register":
			return regArgs(id, mod)
		}
		return map[string]any{"build_id": id, "module_json": mod}
	}
	check := func(id, want string) {
		t.Helper()
		for _, name := range agentToolNames {
			wantToolErr(t, rg.cs, name, argsFor(name, id), want)
		}
	}
	check("", "build_id is required")
	check("not-a-uuid", "build_id is required")
	check("22222222-2222-4222-8222-222222222222", "no module build is running")
	old := rg.startBuild(t, 5)
	rg.endBuild(t, old)
	check(old, "no module build is running") // an ended build
	cur := rg.startBuild(t, 5)
	check(old, "is not the running build")
	check("22222222-2222-4222-8222-222222222222", "is not the running build")
	if n := rg.fetcher.n.Load(); n != 0 {
		t.Errorf("a refused call fetched %d times", n)
	}
	if n := rg.reviews.Load(); n != 0 {
		t.Errorf("a refused call reached the reviewer %d times", n)
	}
	// Positive control: the running build's id works.
	var src map[string]any
	mustTool(t, rg.cs, "fetch_source", argsFor("fetch_source", cur), &src)
	if src["status"] != float64(200) || !strings.Contains(src["text"].(string), "Intro.") {
		t.Fatalf("fetch_source with the running build: %v", src)
	}
}

func TestAgentToolsScaffold(t *testing.T) {
	rg := newToolsRig(t)
	id := rg.startBuild(t, 5)
	var out struct {
		Module map[string]any `json:"module_json"`
		Rules  string         `json:"rules"`
	}
	mustTool(t, rg.cs, "module_scaffold", map[string]any{"build_id": id, "slug": "my-new-topic", "title": `Tide "pools" & <rocks>`}, &out)
	if out.Module["slug"] != "my-new-topic" || out.Module["title"] != `Tide "pools" & <rocks>` || !strings.Contains(out.Rules, "VERBATIM") {
		t.Fatalf("scaffold: %v", out)
	}
	// The skeleton passes the REAL validator as-is.
	d, err := parseModuleDoc(out.Module)
	if err != nil {
		t.Fatal(err)
	}
	res, err := rg.tools.validator.Validate(context.Background(), d.Canonical)
	if err != nil || !res.OK {
		t.Fatalf("skeleton does not validate: %+v %v", res, err)
	}
	// Refusals: static topic, reserved word (Go's list and the validator's), an existing module, bad slug.
	wantToolErr(t, rg.cs, "module_scaffold", map[string]any{"build_id": id, "slug": "game-theory", "title": "T"}, "already a built-in Tangent topic")
	wantToolErr(t, rg.cs, "module_scaffold", map[string]any{"build_id": id, "slug": "studio", "title": "T"}, "reserved")
	wantToolErr(t, rg.cs, "module_scaffold", map[string]any{"build_id": id, "slug": "assets", "title": "T"}, "reserved")
	wantToolErr(t, rg.cs, "module_scaffold", map[string]any{"build_id": id, "slug": "Bad_Slug", "title": "T"}, "lowercase")
	if err := rg.tools.store.Put(context.Background(), tbOwner, Module{Slug: "mine-already", Title: "X", Status: "draft", Lesson: json.RawMessage(`{}`)}); err != nil {
		t.Fatal(err)
	}
	wantToolErr(t, rg.cs, "module_scaffold", map[string]any{"build_id": id, "slug": "mine-already", "title": "T"}, "already has a module")
}

func TestAgentToolsValidateVerbatim(t *testing.T) {
	rg := newToolsRig(t)
	id := rg.startBuild(t, 5)
	mod := rg.fixtureModule(t, "tide-pools-p4")
	var ok validationResult
	mustTool(t, rg.cs, "module_validate", map[string]any{"build_id": id, "module_json": mod}, &ok)
	if !ok.OK || len(ok.Errors) != 0 {
		t.Fatalf("fixture module: %+v", ok)
	}
	lesson := mod["lesson"].(map[string]any)
	lesson["concepts"].([]any)[0].(map[string]any)["extra"] = "x"
	mod["slug"] = "studio"
	var bad validationResult
	mustTool(t, rg.cs, "module_validate", map[string]any{"build_id": id, "module_json": mod}, &bad)
	// Exactly what the CLI says for the same document.
	d, _ := parseModuleDoc(mod)
	cmd := exec.Command(nodeBin(t), filepath.Join(repoRoot(t), "lib", "validate-module.mjs"), "--static-slugs", rg.tools.validator.slugsFile)
	cmd.Stdin = strings.NewReader(string(d.Canonical))
	direct, _ := cmd.Output()
	var want validationResult
	if err := json.Unmarshal(direct, &want); err != nil {
		t.Fatal(err)
	}
	if bad.OK || len(bad.Errors) < 2 || fmt.Sprint(bad) != fmt.Sprint(want) {
		t.Fatalf("tool %+v\ncli  %+v", bad, want)
	}
	// A string holding the JSON works the same.
	var viaString validationResult
	mustTool(t, rg.cs, "module_validate", map[string]any{"build_id": id, "module_json": string(d.Canonical)}, &viaString)
	if fmt.Sprint(viaString) != fmt.Sprint(want) {
		t.Fatalf("string form: %+v", viaString)
	}
}

func TestAgentToolsPipeline(t *testing.T) {
	rg := newToolsRig(t)
	ctx := context.Background()
	id := rg.startBuild(t, 5)
	rg.scaffold(t, id, "tide-pools-p4")
	mod := rg.fixtureModule(t, "tide-pools-p4")
	args := map[string]any{"build_id": id, "module_json": mod}

	// Review before the sources are fetched: refused, nothing billed.
	wantToolErr(t, rg.cs, "module_review", args, "not reviewed (no budget spent): module_check_sources fails")
	// Register with no review, and with forged verdicts in the arguments: refused all the same.
	wantToolErr(t, rg.cs, "module_register", regArgs(id, mod), "not registered")
	forged := map[string]any{"build_id": id, "content_sha256": regArgs(id, mod)["content_sha256"], "quality": map[string]any{"review": "pass"}, "verdict": "pass", "review_passed": true}
	// The input schema is closed: a verdict cannot even be sent alongside the module.
	wantToolErr(t, rg.cs, "module_register", forged, "unexpected additional properties")
	if rg.reviews.Load() != 0 {
		t.Fatal("reviewer called before the gates passed")
	}

	// Sources: fetched now; then everything passes.
	var rep sourcesReport
	mustTool(t, rg.cs, "module_check_sources", args, &rep)
	if !rep.OK || len(rep.URLs) != 4 || len(rep.Missing) != 0 {
		t.Fatalf("check_sources: %+v", rep)
	}
	// Register still refused: no review for this content (so no stored content to publish).
	wantToolErr(t, rg.cs, "module_register", regArgs(id, mod), "no stored review content")

	// Review: billed to the build.
	before := rg.build(t, id).SpentUnits
	var rv struct {
		Review storedReview `json:"review"`
	}
	mustTool(t, rg.cs, "module_review", args, &rv)
	if !rv.Review.Passed || rv.Review.Outcome != "pass" || rg.reviews.Load() != 1 {
		t.Fatalf("review: %+v (calls %d)", rv.Review, rg.reviews.Load())
	}
	after := rg.build(t, id)
	if after.SpentUnits-before != usdToUnitsCeil(0.0123) || after.ReservedUnits != 0 {
		t.Fatalf("review not billed: spent %d -> %d (reserved %d)", before, after.SpentUnits, after.ReservedUnits)
	}
	if m, _ := rg.up.seen()["model"].(string); m != tbModel {
		t.Fatalf("reviewer model %q", m)
	}
	// The reviewer is a reasoning model: at the provider's default effort it spent all of
	// max_tokens 4000 (and of 16000) reasoning and returned no content, so every live review was
	// malformed. The request that reaches upstream bounds the effort and leaves output headroom.
	if got, _ := json.Marshal(rg.up.seen()["reasoning"]); string(got) != `{"effort":"medium"}` {
		t.Fatalf("reviewer reasoning = %s, want {\"effort\":\"medium\"}", got)
	}
	if mt, _ := rg.up.seen()["max_tokens"].(float64); mt != 16000 {
		t.Fatalf("reviewer max_tokens = %v, want 16000", rg.up.seen()["max_tokens"])
	}

	// An edit after the review: register refused until a new review.
	edited := rg.fixtureModule(t, "tide-pools-p4")
	edited["lesson"].(map[string]any)["recap"] = edited["lesson"].(map[string]any)["recap"].(string) + " Really."
	wantToolErr(t, rg.cs, "module_register", regArgs(id, edited), "no stored review content")

	// A forged quality INSIDE the module is refused by the validator.
	withQuality := rg.fixtureModule(t, "tide-pools-p4")
	withQuality["quality"] = map[string]any{"review": map[string]any{"pass": true}}
	wantToolErr(t, rg.cs, "module_review", map[string]any{"build_id": id, "module_json": withQuality}, `unknown key \"quality\"`)

	// The reviewed content registers.
	var reg map[string]any
	mustTool(t, rg.cs, "module_register", regArgs(id, mod), &reg)
	if reg["registered"] != true || reg["slug"] != "tide-pools-p4" {
		t.Fatalf("register: %v", reg)
	}
	b := rg.build(t, id)
	if b.Status != "published" {
		t.Fatalf("build status %s", b.Status)
	}
	var status, quality, sources, claims string
	var cost float64
	var buildID string
	if err := rg.store.pool.QueryRow(ctx, `SELECT status, quality::text, sources::text, claims::text, cost_usd::float8, build_id::text FROM rh.modules WHERE owner_id = $1 AND slug = 'tide-pools-p4'`, tbOwner).
		Scan(&status, &quality, &sources, &claims, &cost, &buildID); err != nil {
		t.Fatal(err)
	}
	if status != "published" || buildID != id || cost != unitsToUSD(b.SpentUnits) || cost == 0 {
		t.Fatalf("stored: status %s build %s cost %v (ledger %v)", status, buildID, cost, unitsToUSD(b.SpentUnits))
	}
	d, _ := parseModuleDoc(mod)
	if !strings.Contains(quality, d.Hash) || !strings.Contains(quality, `"accuracy": 5`) || strings.Contains(quality, "review_passed") {
		t.Fatalf("quality is not the server's: %s", quality)
	}
	if !strings.Contains(sources, "https://example.org/tide-pools/3") || !strings.Contains(claims, "lesson.glossary.barnacle.def") {
		t.Fatalf("sources %s / claims %s", sources, claims)
	}
	// The build is over: every tool now refuses.
	wantToolErr(t, rg.cs, "module_register", regArgs(id, mod), "no module build is running")
}

func TestAgentToolsReviewOutcomes(t *testing.T) {
	rg := newToolsRig(t)
	id := rg.startBuild(t, 5)
	rg.scaffold(t, id, "tide-pools-rv")
	mod := rg.fixtureModule(t, "tide-pools-rv")
	args := map[string]any{"build_id": id, "module_json": mod}
	mustTool(t, rg.cs, "module_check_sources", args, nil)

	// Malformed reviewer output: stored as malformed, not passed; register refused; a retry is allowed.
	rg.review.Store("Sure! ```json\n{\"pass\":true}\n```")
	var rv struct {
		Review storedReview `json:"review"`
	}
	mustTool(t, rg.cs, "module_review", args, &rv)
	if rv.Review.Passed || rv.Review.Outcome != "malformed" {
		t.Fatalf("malformed review: %+v", rv.Review)
	}
	wantToolErr(t, rg.cs, "module_register", regArgs(id, mod), "did not pass")

	// A failing verdict is final for this content: reviewing again does not call the model.
	rg.review.Store(`{"pass":false,"scores":` + goodScores + `,"issues":[{"severity":"blocking","path":"lesson.concepts[0].hook","message":"the hook gives the answer"}]}`)
	mustTool(t, rg.cs, "module_review", args, &rv)
	if rv.Review.Outcome != "fail" || rv.Review.Blocking != 1 || rg.reviews.Load() != 2 {
		t.Fatalf("fail review: %+v (calls %d)", rv.Review, rg.reviews.Load())
	}
	rg.review.Store(`{"pass":true,"scores":` + goodScores + `,"issues":[]}`)
	text, _ := callTool(t, rg.cs, "module_review", args)
	if !strings.Contains(text, "already reviewed") || rg.reviews.Load() != 2 {
		t.Fatalf("re-review of unchanged content: %s (calls %d)", text, rg.reviews.Load())
	}
	wantToolErr(t, rg.cs, "module_register", regArgs(id, mod), "did not pass")

	// "pass" with a blocking issue is not a pass.
	mod2 := rg.fixtureModule(t, "tide-pools-rv")
	mod2["title"] = "Tide pools, take two"
	args2 := map[string]any{"build_id": id, "module_json": mod2}
	rg.review.Store(`{"pass":true,"scores":` + goodScores + `,"issues":[{"severity":"blocking","path":"","message":"wrong fact"}]}`)
	mustTool(t, rg.cs, "module_review", args2, &rv)
	if rv.Review.Passed {
		t.Fatalf("pass+blocking accepted: %+v", rv.Review)
	}
	wantToolErr(t, rg.cs, "module_register", regArgs(id, mod2), "did not pass")
}

func TestAgentToolsRegisterStaticSlug(t *testing.T) {
	rg := newToolsRig(t)
	// Bound to the static slug directly in the ledger (module_scaffold would refuse it): register's
	// own slug gate must still refuse it, behind the build binding.
	id, err := rg.ledger.StartBuild(context.Background(), tbOwner, "game-theory", 5)
	if err != nil {
		t.Fatal(err)
	}
	mod := rg.fixtureModule(t, "game-theory")
	// A stored PASS with its content, as if a review had passed (module_review's own gate refuses the
	// slug first): register re-runs the gates on the stored content and refuses it.
	d, _ := parseModuleDoc(mod)
	if _, err := rg.store.pool.Exec(context.Background(), `INSERT INTO rh.module_reviews (build_id, content_sha256, outcome, model, review, content)
		VALUES ($1::uuid, $2, 'pass', 'm', '{"outcome":"pass","passed":true,"blocking_issues":0}'::jsonb, $3)`, id, d.Hash, string(d.Canonical)); err != nil {
		t.Fatal(err)
	}
	// The Go gate's own message (the validator would say "already a built-in topic" without "Tangent").
	wantToolErr(t, rg.cs, "module_register", regArgs(id, mod), "already a built-in Tangent topic")
	if rg.reviews.Load() != 0 {
		t.Fatal("reviewer called")
	}
}

func TestAgentToolsReviewAtCap(t *testing.T) {
	rg := newToolsRig(t)
	t.Cleanup(rg.proxy.ClearBudgetLatch)
	id := rg.startBuild(t, 0.0001) // one unit: not even a minimal reviewer call fits
	rg.scaffold(t, id, "tide-pools-cap")
	mod := rg.fixtureModule(t, "tide-pools-cap")
	args := map[string]any{"build_id": id, "module_json": mod}
	mustTool(t, rg.cs, "module_check_sources", args, nil)
	wantToolErr(t, rg.cs, "module_review", args, "Build budget of $0.00 reached")
	if rg.reviews.Load() != 0 {
		t.Fatalf("over-cap review reached upstream %d times", rg.reviews.Load())
	}
	b := rg.build(t, id)
	if b.Status != "over_budget" || b.SpentUnits != 0 || b.ReservedUnits != 0 {
		t.Fatalf("build after refusal: %+v", b)
	}
	// The build is over: register refuses too.
	wantToolErr(t, rg.cs, "module_register", regArgs(id, mod), "no module build is running")
}

func TestAgentToolsFetchSourceStoresAndPages(t *testing.T) {
	rg := newToolsRig(t)
	id := rg.startBuild(t, 5)
	long := strings.Repeat("word ", 10000) // 50 KB: three chunks
	rg.fetcher.pages["https://example.org/long"] = long
	rg.fetcher.codes["https://example.org/gone"] = 404
	var first map[string]any
	mustTool(t, rg.cs, "fetch_source", map[string]any{"build_id": id, "url": "https://example.org/long#part"}, &first)
	if first["url"] != "https://example.org/long" || len(first["text"].(string)) != agentTextChunk || first["text_total_bytes"] != float64(len(long)) || !strings.Contains(first["more"].(string), "offset=20480") {
		t.Fatalf("first chunk: %v", first["more"])
	}
	n := rg.fetcher.n.Load()
	var second map[string]any
	mustTool(t, rg.cs, "fetch_source", map[string]any{"build_id": id, "url": "https://example.org/long", "offset": 20480}, &second)
	if second["text_offset"] != float64(20480) || rg.fetcher.n.Load() != n {
		t.Fatalf("offset read refetched or wrong: %v", second["text_offset"])
	}
	var gone map[string]any
	mustTool(t, rg.cs, "fetch_source", map[string]any{"build_id": id, "url": "https://example.org/gone"}, &gone)
	if gone["status"] != float64(404) || !strings.Contains(gone["note"].(string), "cannot be cited") {
		t.Fatalf("404: %v", gone)
	}
	wantToolErr(t, rg.cs, "fetch_source", map[string]any{"build_id": id, "url": "http://example.org/x"}, "only https://")
	var stored int
	if err := rg.store.pool.QueryRow(context.Background(), `SELECT count(*) FROM rh.module_sources WHERE build_id = $1::uuid`, id).Scan(&stored); err != nil || stored != 2 {
		t.Fatalf("stored sources %d %v", stored, err)
	}
}
