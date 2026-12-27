package main

// The grounding store and tools (ground_store.go, mcp_ground.go, mcp_claims.go) against a REAL
// Postgres (pgtest_test.go), through a real MCP client over HTTP, and the real tangent-ground binary.

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"

	"github.com/ZacxDev/tangent/server/ground"
	"github.com/modelcontextprotocol/go-sdk/mcp"
)

const (
	groundBuild   = "33333333-3333-4333-8333-333333333333"
	tidePath      = "lesson.concepts[0].explain[0]"
	tideLessonQ   = "The higher band dries out for longer at each low tide."
	tideSourceQ   = "Barnacles close their shells to keep seawater inside"
	tideSourceURL = "https://example.org/tide"
	zoneSourceURL = "https://example.org/zones"
)

type groundRig struct {
	ms  *moduleStore
	srv *httptest.Server // the MCP listener
	web *httptest.Server // the web app's routes (the operator's session)
	cs  *mcp.ClientSession
}

// newGroundRig: the owner's published module tide-pools (two module claims at tidePath, one source
// text holding tideSourceQ), a draft module and another owner's module, and the MCP server bound to
// testUser.
func newGroundRig(t *testing.T, idx *studyIndex) *groundRig {
	t.Helper()
	ms := mcpModuleStore(t)
	m := tideModule(t, "tide-pools", "Tide pools", "published", "# R")
	m.BuildID = groundBuild
	m.Claims = json.RawMessage(`[{"path":"` + tidePath + `","url":"` + tideSourceURL + `#intro","quote":"x"},{"path":"` + tidePath + `","url":"` + zoneSourceURL + `","quote":"y"},
	 {"path":"lesson.concepts[1].explain[0]","url":"https://example.org/other","quote":"z"}]`)
	mustPut(t, ms, testUser, m)
	mustPut(t, ms, testUser, tideModule(t, "draft-pools", "Draft", "draft", "# D"))
	mustPut(t, ms, testUserB, tideModule(t, "their-pools", "Theirs", "published", "# T"))
	for u, text := range map[string]string{
		tideSourceURL: "Field guide. " + tideSourceQ + " until the tide returns.",
		zoneSourceURL: "Zonation of rocky shores.",
	} {
		if _, err := ms.pool.Exec(context.Background(), `INSERT INTO rh.module_sources (build_id, url, http_status, text) VALUES ($1, $2, 200, $3)`, groundBuild, u, text); err != nil {
			t.Fatal(err)
		}
	}
	if idx == nil {
		idx = fixtureStudy(t)
	}
	srv := httptest.NewServer(mcpHandler(mcpTestToken, newMCPServer(idx, &ownerModules{store: ms, owner: testUser}, nil, nil, nil)))
	t.Cleanup(srv.Close)
	a := &app{cfg: config{StaticDir: t.TempDir()}, stt: newSTTProxy("", ""), auth: testVerifier(), moduleStore: ms, gate: openTestGate(t)}
	web := httptest.NewServer(a.routes())
	t.Cleanup(web.Close)
	return &groundRig{ms: ms, srv: srv, web: web, cs: mcpClient(t, srv.URL)}
}

type putOut struct {
	Domain  string            `json:"domain"`
	Results []groundPutResult `json:"results"`
}

func (r *groundRig) put(t *testing.T, domain string, claims ...string) putOut {
	t.Helper()
	var cs []any
	for _, c := range claims {
		var v any
		if err := json.Unmarshal([]byte(c), &v); err != nil {
			t.Fatalf("bad test claim: %v\n%s", err, c)
		}
		cs = append(cs, v)
	}
	var out putOut
	mustTool(t, r.cs, "put_claims", map[string]any{"domain": domain, "claims": cs}, &out)
	return out
}

// review is POST /api/ground/review as user (the web app's session), with X-RH-Chat.
func (r *groundRig) review(t *testing.T, user, body string) (int, map[string]any) {
	t.Helper()
	req, _ := http.NewRequest(http.MethodPost, r.web.URL+"/api/ground/review", strings.NewReader(body))
	req.Header.Set("Authorization", "Bearer "+tokenFor(t, user))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("X-RH-Chat", "1")
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	var out map[string]any
	_ = json.NewDecoder(resp.Body).Decode(&out)
	return resp.StatusCode, out
}

func (r *groundRig) get(t *testing.T, id string) ground.Claim {
	t.Helper()
	var out struct {
		Domain string       `json:"domain"`
		Claim  ground.Claim `json:"claim"`
	}
	mustTool(t, r.cs, "get_claim", map[string]any{"id": id}, &out)
	return out.Claim
}

// supportedHeat resolves its one ground in the lesson text: both module claims at that path count,
// two distinct URLs (tide's fragment stripped).
const supportedHeat = `{"id":"tide-bands","kind":"fact","statement":"The intertidal zone has bands.","verdict":"supported",
 "grounds":[{"module":"tide-pools","path":"` + tidePath + `","quote":"` + tideLessonQ + `"}]}`

func TestPutClaimsRefusals(t *testing.T) {
	r := newGroundRig(t, nil)
	for _, c := range []struct{ name, claim, want string }{
		{"no evidence", `{"id":"a","kind":"fact","statement":"S","verdict":"unsupported"}`,
			"refused: grounds: a fact claim needs at least one ground or cite"},
		{"supported with one distinct url", `{"id":"a","kind":"fact","statement":"S","verdict":"supported",
		  "cites":[{"title":"A","url":"https://a.example/p","quote":"q"},{"title":"A again","url":"https://a.example/p#sec","quote":"q2"}]}`,
			"refused: verdict supported needs evidence from at least 2 distinct source URLs (cites plus the module claims the grounds resolve to); found 1"},
		{"supported via a source quote reaches one url", `{"id":"a","kind":"fact","statement":"S","verdict":"supported",
		  "grounds":[{"module":"tide-pools","path":"` + tidePath + `","quote":"` + tideSourceQ + `"}]}`,
			"found 1"},
		{"ground in a draft module", `{"id":"a","kind":"fact","statement":"S","verdict":"single-source",
		  "grounds":[{"module":"draft-pools","path":"` + tidePath + `","quote":"` + tideLessonQ + `"}]}`,
			`refused: grounds[0]: module "draft-pools" is not one of the operator's published modules`},
		{"ground in another owner's module", `{"id":"a","kind":"fact","statement":"S","verdict":"single-source",
		  "grounds":[{"module":"their-pools","path":"` + tidePath + `","quote":"` + tideLessonQ + `"}]}`,
			`refused: grounds[0]: module "their-pools" is not one of the operator's published modules`},
		{"ground at a path that is no text", `{"id":"a","kind":"fact","statement":"S","verdict":"single-source",
		  "grounds":[{"module":"tide-pools","path":"lesson.concepts[0]","quote":"` + tideLessonQ + `"}]}`,
			`refused: grounds[0]: path "lesson.concepts[0]" is not a text field`},
		{"quote nowhere", `{"id":"a","kind":"fact","statement":"S","verdict":"single-source",
		  "grounds":[{"module":"tide-pools","path":"` + tidePath + `","quote":"Tide pools are on the moon."}]}`,
			"refused: grounds[0]: quote is not verbatim in module tide-pools at " + tidePath},
		{"source quote under another path", `{"id":"a","kind":"fact","statement":"S","verdict":"single-source",
		  "grounds":[{"module":"tide-pools","path":"lesson.concepts[1].explain[0]","quote":"` + tideSourceQ + `"}]}`,
			"refused: grounds[0]: quote is not verbatim in module tide-pools at lesson.concepts[1].explain[0]"},
		{"bad form", `{"id":"a","kind":"fiction","statement":"S","form":{"type":"order","attribute":"heat","subjects":["one"]}}`,
			"refused: form.subjects: needs at least 2 entries"},
		{"unresolved pattern ground", `{"id":"a","kind":"fiction","statement":"S","form":{"type":"pattern","slots":[{"name":"n","kind":"number"}],
		  "guards":[{"id":"g","says":"s","check":{"op":"present","a":"slot.n"},"grounds":[{"module":"tide-pools","path":"` + tidePath + `","quote":"nope nope"}]}]}}`,
			"refused: form ground 0 (tide-pools " + tidePath + "): quote is not verbatim"},
		{"stale if_version on a new claim", `{"id":"a","kind":"fiction","statement":"S","if_version":3}`,
			"refused: stale: if_version is 3 but the stored version is 0"},
	} {
		out := r.put(t, "peppers", c.claim)
		if len(out.Results) != 1 || !strings.HasPrefix(out.Results[0].Result, "refused: ") || !strings.Contains(out.Results[0].Result, c.want) {
			t.Errorf("%s: %+v, want %q", c.name, out.Results, c.want)
		}
	}
	var n int
	if err := r.ms.pool.QueryRow(context.Background(), `SELECT count(*) FROM rh.ground_claims`).Scan(&n); err != nil || n != 0 {
		t.Fatalf("refused claims were written: %d rows (%v)", n, err)
	}

	// Success, and the stale check against a real version; one refusal does not block its neighbour.
	out := r.put(t, "peppers", supportedHeat, `{"id":"bad","kind":"fact","statement":"S","verdict":"unsupported"}`)
	if out.Results[0] != (groundPutResult{ID: "tide-bands", Result: "ok", Version: 1}) || !strings.HasPrefix(out.Results[1].Result, "refused: ") {
		t.Fatalf("mixed put: %+v", out.Results)
	}
	stale := strings.Replace(supportedHeat, `"kind":"fact"`, `"kind":"fact","if_version":2,"note":"n"`, 1)
	if out := r.put(t, "peppers", stale); out.Results[0].Result != "refused: stale: if_version is 2 but the stored version is 1; re-read the claim (get_claim) and retry" {
		t.Fatalf("stale: %+v", out.Results)
	}
	fresh := strings.Replace(supportedHeat, `"kind":"fact"`, `"kind":"fact","if_version":1,"note":"n"`, 1)
	if out := r.put(t, "peppers", fresh); out.Results[0] != (groundPutResult{ID: "tide-bands", Result: "ok", Version: 2}) {
		t.Fatalf("fresh if_version: %+v", out.Results)
	}
	// A source-text ground plus a cite: two URLs.
	viaSource := `{"id":"barnacles","kind":"fact","statement":"Barnacles keep water in.","verdict":"supported",
	 "grounds":[{"module":"tide-pools","path":"` + tidePath + `","quote":"` + tideSourceQ + `"}],"cites":[{"title":"B","url":"https://b.example","quote":"q"}]}`
	if out := r.put(t, "peppers", viaSource); out.Results[0].Result != "ok" {
		t.Fatalf("source-text ground: %+v", out.Results)
	}
	// Bad calls as a whole are tool errors.
	wantToolErr(t, r.cs, "put_claims", map[string]any{"domain": "Peppers", "claims": []any{map[string]any{"id": "a", "kind": "fiction", "statement": "S"}}}, "domain \"Peppers\" must match")
	wantToolErr(t, r.cs, "put_claims", map[string]any{"domain": "peppers", "claims": []any{}}, "claims must hold 1-200 claims")
}

func TestReviewedLifecycle(t *testing.T) {
	r := newGroundRig(t, nil)
	r.put(t, "peppers", supportedHeat)
	if c := r.get(t, "peppers/tide-bands"); c.Reviewed || c.Version != 1 || c.Grounds[0].Status != "ok" {
		t.Fatalf("fresh claim: %+v", c)
	}
	// put_claims never sets reviewed, whatever the input says.
	withReviewed := strings.Replace(supportedHeat, `"kind":"fact"`, `"kind":"fact","reviewed":true,"version":9`, 1)
	if out := r.put(t, "peppers", withReviewed); !out.Results[0].Unchanged || out.Results[0].Version != 1 {
		t.Fatalf("reviewed/version in the input must be ignored (an identical claim): %+v", out.Results)
	}
	if c := r.get(t, "peppers/tide-bands"); c.Reviewed {
		t.Fatal("put_claims set reviewed")
	}
	code, rv := r.review(t, testUser, `{"domain":"peppers","id":"tide-bands","reviewed":true,"note":"checked the guide","if_version":1}`)
	if code != 200 || rv["id"] != "peppers/tide-bands" || rv["reviewed"] != true || rv["version"] != 2.0 {
		t.Fatalf("POST /api/ground/review = %d %v", code, rv)
	}
	c := r.get(t, "peppers/tide-bands")
	if !c.Reviewed || c.Version != 2 || c.Note == nil || *c.Note != "checked the guide" {
		t.Fatalf("after review: %+v", c)
	}
	// An identical put (the note the review set included) keeps the mark; a content change clears it.
	same := strings.Replace(supportedHeat, `"kind":"fact"`, `"kind":"fact","note":"checked the guide"`, 1)
	if out := r.put(t, "peppers", same); !out.Results[0].Unchanged {
		t.Fatalf("identical put: %+v", out.Results)
	}
	if c := r.get(t, "peppers/tide-bands"); !c.Reviewed || c.Version != 2 {
		t.Fatalf("identical put changed the claim: %+v", c)
	}
	changed := strings.Replace(supportedHeat, "has bands.", "has three bands.", 1)
	if out := r.put(t, "peppers", changed); out.Results[0] != (groundPutResult{ID: "tide-bands", Result: "ok", Version: 3}) {
		t.Fatalf("changed put: %+v", out.Results)
	}
	if c := r.get(t, "peppers/tide-bands"); c.Reviewed || c.Version != 3 {
		t.Fatalf("a content change must clear reviewed: %+v", c)
	}
	if code, out := r.review(t, testUser, `{"domain":"peppers","id":"nope","reviewed":true,"if_version":1}`); code != 404 {
		t.Fatalf("review of a missing claim: %d %v", code, out)
	}
}

// The review mark is set only through the web app, under the operator's own session, on the version
// they saw: if_version is required and a stale one is refused; another user cannot reach the claim;
// MCP has no review tool at all.
func TestReviewRoute(t *testing.T) {
	r := newGroundRig(t, nil)
	r.put(t, "peppers", supportedHeat)
	for _, c := range []struct {
		name, user, body string
		code             int
		want             string
	}{
		{"if_version is required", testUser, `{"domain":"peppers","id":"tide-bands","reviewed":true}`, 400, "if_version is required"},
		{"another user's claim is not found", testUserB, `{"domain":"peppers","id":"tide-bands","reviewed":true,"if_version":1}`, 404, "no such claim"},
		{"a stale version is refused", testUser, `{"domain":"peppers","id":"tide-bands","reviewed":true,"if_version":7}`, 409, "stale: the claim is at version 1, you reviewed version 7"},
		{"bad domain", testUser, `{"domain":"pep pers","id":"tide-bands","reviewed":true,"if_version":1}`, 400, "must each match"},
	} {
		code, out := r.review(t, c.user, c.body)
		if code != c.code || !strings.Contains(fmt.Sprint(out["error"]), c.want) {
			t.Errorf("%s: %d %v, want %d %q", c.name, code, out, c.code, c.want)
		}
	}
	if c := r.get(t, "peppers/tide-bands"); c.Reviewed || c.Version != 1 {
		t.Fatalf("a refused review changed the claim: %+v", c)
	}
	if code, out := r.review(t, testUser, `{"domain":"peppers","id":"tide-bands","reviewed":true,"if_version":1}`); code != 200 || out["version"] != 2.0 {
		t.Fatalf("review: %d %v", code, out)
	}
	// The stale case returns the current version, so the page can re-read.
	if code, out := r.review(t, testUser, `{"domain":"peppers","id":"tide-bands","reviewed":false,"if_version":1}`); code != 409 || out["version"] != 2.0 {
		t.Fatalf("second review on the old version: %d %v", code, out)
	}
	// Without X-RH-Chat (a cross-site form cannot set it): refused.
	req, _ := http.NewRequest(http.MethodPost, r.web.URL+"/api/ground/review", strings.NewReader(`{"domain":"peppers","id":"tide-bands","reviewed":false,"if_version":2}`))
	req.Header.Set("Authorization", "Bearer "+tokenFor(t, testUser))
	if resp, err := http.DefaultClient.Do(req); err != nil || resp.StatusCode != 403 {
		t.Fatalf("no X-RH-Chat: %v %v", resp, err)
	}
	// The list the review page reads: the session user's claims with evidence and version.
	req, _ = http.NewRequest(http.MethodGet, r.web.URL+"/api/ground/claims", nil)
	req.Header.Set("Authorization", "Bearer "+tokenFor(t, testUser))
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	var list struct {
		Claims []ground.Claim `json:"claims"`
	}
	_ = json.NewDecoder(resp.Body).Decode(&list)
	resp.Body.Close()
	if resp.StatusCode != 200 || len(list.Claims) != 1 || !list.Claims[0].Reviewed || list.Claims[0].Version != 2 || list.Claims[0].Grounds[0].Status != "ok" {
		t.Fatalf("GET /api/ground/claims: %d %+v", resp.StatusCode, list)
	}
	req, _ = http.NewRequest(http.MethodGet, r.web.URL+"/api/ground/claims", nil)
	req.Header.Set("Authorization", "Bearer "+tokenFor(t, testUserB))
	resp, _ = http.DefaultClient.Do(req)
	_ = json.NewDecoder(resp.Body).Decode(&list)
	resp.Body.Close()
	if len(list.Claims) != 0 {
		t.Fatalf("another user sees the claims: %+v", list)
	}
}

// One bad claim never aborts the call: a NUL (Postgres refuses \u0000) is a per-claim refusal, and
// any unexpected database error on one claim is that claim's refusal; every claim gets a result.
func TestPutClaimsFailuresArePerClaim(t *testing.T) {
	r := newGroundRig(t, nil)
	out := r.put(t, "peppers", `{"id":"good","kind":"fiction","statement":"S"}`, `{"id":"nul","kind":"fiction","statement":"S","options":["a\u0000b"]}`)
	if len(out.Results) != 2 || out.Results[0].Result != "ok" || out.Results[1].Result != "refused: options: contains a NUL character" {
		t.Fatalf("NUL: %+v", out.Results)
	}
	ctx := context.Background()
	for _, q := range []string{
		`CREATE FUNCTION rh.ground_boom() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.id = 'boom' THEN RAISE EXCEPTION 'boom'; END IF; RETURN NEW; END $$`,
		`CREATE TRIGGER ground_boom BEFORE INSERT ON rh.ground_claims FOR EACH ROW EXECUTE FUNCTION rh.ground_boom()`,
	} {
		if _, err := r.ms.pool.Exec(ctx, q); err != nil {
			t.Fatal(err)
		}
	}
	out = r.put(t, "peppers", `{"id":"one","kind":"fiction","statement":"S"}`, `{"id":"boom","kind":"fiction","statement":"S"}`, `{"id":"two","kind":"fiction","statement":"S"}`)
	if len(out.Results) != 3 || out.Results[0].Result != "ok" || out.Results[1].Result != "refused: the store could not write this claim" || out.Results[2].Result != "ok" {
		t.Fatalf("DB error: %+v", out.Results)
	}
}

// The module behind a ground is deleted: the ground reads missing, and the checker says so.
func TestGroundStatusMissingAfterModuleDelete(t *testing.T) {
	r := newGroundRig(t, nil)
	r.put(t, "peppers", supportedHeat)
	if err := r.ms.Delete(context.Background(), testUser, "tide-pools"); err != nil {
		t.Fatal(err)
	}
	if c := r.get(t, "peppers/tide-bands"); c.Grounds[0].Status != "missing" {
		t.Fatalf("status after delete: %+v", c.Grounds)
	}
	text, isErr := call(t, r.cs, "check_grounding", map[string]any{
		"facts":    map[string]any{"schema": 1, "project": "p", "facts": []any{}, "items": []any{}, "graph": map[string]any{"start": []any{}, "recipes": []any{}}, "texts": []any{}},
		"bindings": map[string]any{"schema": 1, "domains": []any{"peppers"}, "check": []any{"peppers/tide-bands"}},
	})
	if isErr || !strings.Contains(text, `"code":"ground-missing"`) || !strings.Contains(text, `"exit":1`) {
		t.Fatalf("check_grounding: %s", text)
	}
}

// export_claims -> the real CLI's pull writes a lock that verifies; check_grounding gives the CLI's
// check --json bytes for the same facts and bindings.
func TestExportPullAndCheckMatchTheCLI(t *testing.T) {
	r := newGroundRig(t, nil)
	r.put(t, "peppers", supportedHeat,
		`{"id":"heat-order","kind":"abstraction","statement":"Ghost > jalapeño.","verdict":"single-source","cites":[{"title":"A","url":"https://a.example","quote":"q <b> & c"}],
		  "form":{"type":"order","attribute":"heat","subjects":["ghost","jalapeno"]},"options":[1.0,"x"]}`)
	r.put(t, "marketing", `{"id":"other","kind":"fiction","statement":"S"}`)

	text, isErr := call(t, r.cs, "export_claims", map[string]any{"domains": []any{"peppers"}})
	if isErr {
		t.Fatal(text)
	}
	if strings.Contains(text, `"extras"`) {
		t.Fatalf("the lock carries extras: %s", text)
	}
	l, err := ground.ParseLock([]byte(text)) // the CLI's own verification
	if err != nil {
		t.Fatalf("exported lock does not verify: %v", err)
	}
	if len(l.Claims) != 2 || l.Claims[0].ID != "heat-order" || l.Claims[1].ID != "tide-bands" || strings.Join(l.Domains, ",") != "peppers" {
		t.Fatalf("lock = %+v", l)
	}

	bin := filepath.Join(t.TempDir(), "tangent-ground")
	if out, err := exec.Command("go", "build", "-o", bin, "./cmd/tangent-ground").CombinedOutput(); err != nil {
		t.Fatalf("go build: %v\n%s", err, out)
	}
	dir := t.TempDir()
	tokenFile := filepath.Join(dir, "token")
	if err := os.WriteFile(tokenFile, []byte(mcpTestToken+"\n"), 0o600); err != nil {
		t.Fatal(err)
	}
	lockPath := filepath.Join(dir, "claims.lock.json")
	cmd := exec.Command(bin, "pull", "--domain", "peppers", "--out", lockPath)
	cmd.Env = append(os.Environ(), "TANGENT_MCP_URL="+r.srv.URL+"/mcp", "TANGENT_MCP_TOKEN_FILE="+tokenFile)
	out, err := cmd.CombinedOutput()
	if err != nil || strings.Contains(string(out), mcpTestToken) {
		t.Fatalf("pull: %v\n%s", err, out)
	}
	if want := "wrote " + lockPath + ": 2 claims in peppers, sha256 " + l.SHA256 + "\n"; string(out) != want {
		t.Fatalf("pull said %q, want %q", out, want)
	}
	pulled, _ := os.ReadFile(lockPath)
	if pl, err := ground.ParseLock(pulled); err != nil || pl.SHA256 != l.SHA256 {
		t.Fatalf("pulled lock: %v", err)
	}

	// A wrong token: refused, exit 2, the token never echoed.
	bad := filepath.Join(dir, "bad")
	_ = os.WriteFile(bad, []byte("not-the-token-0123456789"), 0o600)
	cmd = exec.Command(bin, "pull", "--domain", "peppers", "--out", filepath.Join(dir, "x.json"))
	cmd.Env = append(os.Environ(), "TANGENT_MCP_URL="+r.srv.URL+"/mcp", "TANGENT_MCP_TOKEN_FILE="+bad)
	out, err = cmd.CombinedOutput()
	var ee *exec.ExitError
	if !errors.As(err, &ee) || ee.ExitCode() != 2 || !strings.Contains(string(out), "HTTP 401") || strings.Contains(string(out), "not-the-token") {
		t.Fatalf("pull with a wrong token: %v %s", err, out)
	}

	facts := `{"schema":1,"project":"heat-and-harvest","scales":{"heat":["none","warm","hot","blazing"]},
	 "facts":[{"subject":"HH_Ghost","attribute":"heat","value":"warm","unit":null,"where":"content.py:1"},{"subject":"HH_Jalapeno","attribute":"heat","value":"hot","unit":null,"where":"content.py:2"}],
	 "items":[{"key":"HH_Ghost"},{"key":"HH_Loose","where":"content.py:9"}],"graph":{"start":[],"recipes":[]},"texts":[]}`
	bindings := `{"schema":1,"domains":["peppers"],"subjects":{"peppers/ghost":"HH_Ghost","peppers/jalapeno":"HH_Jalapeno"},
	 "bind":{"HH_Ghost":["peppers/heat-order","peppers/tide-bands"]}}`
	fp, bp := filepath.Join(dir, "facts.json"), filepath.Join(dir, "bindings.json")
	_ = os.WriteFile(fp, []byte(facts), 0o644)
	_ = os.WriteFile(bp, []byte(bindings), 0o644)
	cmd = exec.Command(bin, "check", "--lock", lockPath, "--facts", fp, "--bindings", bp, "--json")
	cliOut, err := cmd.Output()
	if !errors.As(err, &ee) || ee.ExitCode() != 1 {
		t.Fatalf("CLI check: %v\n%s", err, cliOut)
	}
	var fv, bv map[string]any
	_ = json.Unmarshal([]byte(facts), &fv)
	_ = json.Unmarshal([]byte(bindings), &bv)
	mcpOut, isErr := call(t, r.cs, "check_grounding", map[string]any{"facts": fv, "bindings": bv})
	if isErr {
		t.Fatal(mcpOut)
	}
	if !bytes.Equal(append([]byte(mcpOut), '\n'), cliOut) {
		t.Fatalf("check_grounding and the CLI differ:\nmcp %s\ncli %s", mcpOut, cliOut)
	}
	var rep ground.Report
	_ = json.Unmarshal(cliOut, &rep)
	var codes []string
	for _, f := range rep.Findings {
		codes = append(codes, f.Severity+" "+f.Code+" "+f.Claim+" "+f.Subject)
	}
	want := "fail unbound  HH_Loose|fail inversion peppers/heat-order ghost>jalapeno|warn single-source peppers/heat-order |warn unreviewed peppers/heat-order |warn unreviewed peppers/tide-bands |info prose-only peppers/tide-bands "
	if strings.Join(codes, "|") != want {
		t.Fatalf("report:\n%s\nwant\n%s", strings.Join(codes, "|"), want)
	}
	wantToolErr(t, r.cs, "check_grounding", map[string]any{"facts": map[string]any{"schema": 2}, "bindings": bv}, "facts: schema is 2")
	wantToolErr(t, r.cs, "export_claims", map[string]any{"domains": []any{}}, "domains is empty")
}

// list_claims / get_claim: the side sections' answers are byte-identical with and without the
// grounding store; grounded claims answer to the domain filter and to <domain>/<id>.
func TestListAndGetClaimsCoverGroundedClaims(t *testing.T) {
	idx, err := parseStudyIndex([]byte(sectionFixture))
	if err != nil {
		t.Fatal(err)
	}
	plain := mcpClient(t, mcpTestServer(t, idx, nil).URL)
	r := newGroundRig(t, idx)

	// No grounded claims yet: every section answer is byte for byte the old one.
	for _, c := range []struct {
		tool string
		args map[string]any
	}{
		{"list_claims", nil}, {"list_claims", map[string]any{"query": "charcoal smelting"}}, {"list_claims", map[string]any{"verdict": "disputed"}},
		{"list_claims", map[string]any{"limit": 1}}, {"get_claim", map[string]any{"id": " Smelting-Fuel "}}, {"get_claim", map[string]any{"id": "blue-ore"}},
	} {
		a, aErr := call(t, plain, c.tool, c.args)
		b, bErr := call(t, r.cs, c.tool, c.args)
		if a != b || aErr != bErr {
			t.Errorf("%s(%v) differs with the grounding store:\nold %s\nnew %s", c.tool, c.args, a, b)
		}
	}

	r.put(t, "peppers", supportedHeat, `{"id":"ghost-heat","kind":"fiction","statement":"The ghost pepper burns for ten seconds.","departs":"invented burn"}`)
	r.put(t, "marketing", `{"id":"social-proof","kind":"convention","statement":"People copy what others do.","verdict":"disputed","cites":[{"title":"C","url":"https://c.example","quote":"q"}]}`)

	for _, c := range []struct {
		args map[string]any
		want string
	}{
		{nil, "smelting-fuel,iron-mail,blue-ore,marketing/social-proof,peppers/ghost-heat,peppers/tide-bands"},
		{map[string]any{"domain": "peppers"}, "peppers/ghost-heat,peppers/tide-bands"},
		{map[string]any{"domain": "peppers", "query": "burns"}, "peppers/ghost-heat"},
		{map[string]any{"domain": "peppers", "query": "invented"}, "peppers/ghost-heat"},
		{map[string]any{"verdict": "disputed"}, "iron-mail,marketing/social-proof"},
		{map[string]any{"query": "charcoal smelting"}, "smelting-fuel"},
		{map[string]any{"domain": "nowhere"}, ""},
	} {
		var got claimList
		callJSON(t, r.cs, "list_claims", c.args, &got)
		if got.ids() != c.want {
			t.Errorf("list_claims(%v) = %q, want %q", c.args, got.ids(), c.want)
		}
	}
	text, _ := call(t, r.cs, "list_claims", map[string]any{"domain": "marketing"})
	if text != `{"claims":[{"id":"marketing/social-proof","domain":"marketing","kind":"convention","statement":"People copy what others do.","verdict":"disputed","reviewed":false}],"total":1}` {
		t.Fatalf("grounded brief: %s", text)
	}
	// The section claims still answer exactly as before, with grounded claims present.
	for _, args := range []map[string]any{{"query": "charcoal smelting"}, {"id": "iron-mail"}} {
		tool := "list_claims"
		if args["id"] != nil {
			tool = "get_claim"
		}
		a, _ := call(t, plain, tool, args)
		b, _ := call(t, r.cs, tool, args)
		if a != b {
			t.Errorf("%s(%v) changed:\nold %s\nnew %s", tool, args, a, b)
		}
	}
	if c := r.get(t, " Peppers/Tide-Bands "); c.ID != "tide-bands" || c.Domain != "peppers" || c.Verdict == nil || *c.Verdict != "supported" || c.Grounds[0].Status != "ok" {
		t.Fatalf("get_claim grounded: %+v", c)
	}
	wantToolErr(t, r.cs, "get_claim", map[string]any{"id": "peppers/nope"}, `unknown claim "peppers/nope"`)
	wantToolErr(t, r.cs, "list_claims", map[string]any{"domain": "Bad Domain"}, "must match")
}

// The tools are offered only with the database and the owner; the write tools are annotated as such.
func TestGroundToolsListed(t *testing.T) {
	r := newGroundRig(t, nil)
	names := toolNames(t, r.cs)
	if strings.Contains(","+names+",", ",review_claim,") {
		t.Errorf("review_claim is offered over MCP (the shared bearer token is no operator gate): %s", names)
	}
	for _, tool := range []string{"put_claims", "export_claims", "check_grounding", "list_claims", "get_claim"} {
		if !strings.Contains(","+names+",", ","+tool+",") {
			t.Errorf("%s not listed: %s", tool, names)
		}
	}
	if names := toolNames(t, mcpClient(t, mcpTestServer(t, fixtureStudy(t), nil).URL)); strings.Contains(names, "put_claims") || strings.Contains(names, "list_claims") {
		t.Errorf("without a database: %s", names)
	}
	res, err := r.cs.ListTools(context.Background(), nil)
	if err != nil {
		t.Fatal(err)
	}
	for _, tool := range res.Tools {
		switch tool.Name {
		case "put_claims":
			if tool.Annotations == nil || tool.Annotations.ReadOnlyHint || tool.Annotations.DestructiveHint == nil || !*tool.Annotations.DestructiveHint {
				t.Errorf("%s annotations %+v", tool.Name, tool.Annotations)
			}
		}
	}
}
