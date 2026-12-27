package main

// Grounds into the app's BUILT-IN topics (ground_store.go resolveTopic): the REAL exporter's study
// index (realStudyIndex: tools/export-study.mjs over this checkout) behind the real MCP tools and a
// real Postgres. The texts and sources below are psychology-of-influence's as committed; if the
// lesson is rewritten, these literals must be updated with it.

import (
	"context"
	"encoding/json"
	"os"
	"os/exec"
	"path/filepath"
	"slices"
	"strings"
	"testing"

	"github.com/ZacxDev/tangent/server/ground"
)

const (
	inTopic = "psychology-of-influence"
	// concept 2 (in-not-a-lever) cites TWO distinct sources.
	inTwoSrcPath  = "lesson.concepts[2].explain[2]"
	inTwoSrcQuote = "group pressure is real, but far from universal"
	// concept 0 (in-two-motives) cites ONE source.
	inOneSrcPath  = "lesson.concepts[0].explain[1]"
	inOneSrcQuote = "It can change public behaviour without changing private belief."
	// a glossary definition (its own source: dictionary.apa.org).
	inGlossPath  = "lesson.glossary.social-proof.def"
	inGlossQuote = "Treating other people’s choices as evidence about what is correct"
)

func topicGround(path, quote string) string {
	return `{"module":"` + inTopic + `","path":"` + path + `","quote":"` + quote + `"}`
}

func TestTopicGroundsResolve(t *testing.T) {
	r := newGroundRig(t, realStudyIndex(t))
	for _, c := range []struct{ name, claim, want string }{
		{"edited quote", `{"id":"a","kind":"fact","statement":"S","verdict":"single-source",
		  "grounds":[` + topicGround(inTwoSrcPath, "group pressure is real, and nearly universal") + `]}`,
			"refused: grounds[0]: quote is not verbatim in topic " + inTopic + " at " + inTwoSrcPath},
		{"nonexistent path", `{"id":"a","kind":"fact","statement":"S","verdict":"single-source",
		  "grounds":[` + topicGround("lesson.concepts[2].explain[9]", inTwoSrcQuote) + `]}`,
			`refused: grounds[0]: path "lesson.concepts[2].explain[9]" is not a text field of topic ` + inTopic + `'s lesson`},
		{"the report is not a lesson path", `{"id":"a","kind":"fact","statement":"S","verdict":"single-source",
		  "grounds":[` + topicGround("lesson.report", "Influence") + `]}`,
			`refused: grounds[0]: path "lesson.report" is not a text field`},
		{"unknown slug names modules and topics", `{"id":"a","kind":"fact","statement":"S","verdict":"single-source",
		  "grounds":[{"module":"no-such-lesson","path":"` + inTwoSrcPath + `","quote":"x"}]}`,
			`refused: grounds[0]: module "no-such-lesson" is not one of the operator's published modules, nor a built-in topic`},
		{"one concept source is not supported", `{"id":"a","kind":"fact","statement":"S","verdict":"supported",
		  "grounds":[` + topicGround(inOneSrcPath, inOneSrcQuote) + `]}`,
			"refused: verdict supported needs evidence from at least 2 distinct source URLs (cites plus the module claims the grounds resolve to); found 1"},
	} {
		out := r.put(t, "influence", c.claim)
		if len(out.Results) != 1 || !strings.Contains(out.Results[0].Result, c.want) {
			t.Errorf("%s: %+v, want %q", c.name, out.Results, c.want)
		}
	}
	var n int
	if err := r.ms.pool.QueryRow(context.Background(), `SELECT count(*) FROM rh.ground_claims`).Scan(&n); err != nil || n != 0 {
		t.Fatalf("refused claims were written: %d rows (%v)", n, err)
	}

	out := r.put(t, "influence",
		// two distinct concept sources: supported on the topic alone
		`{"id":"pressure","kind":"fact","statement":"Group pressure is real but not universal.","verdict":"supported",
		  "grounds":[`+topicGround(inTwoSrcPath, inTwoSrcQuote)+`]}`,
		// one concept source plus a cite at a different url: two
		`{"id":"normative","kind":"fact","statement":"Normative influence can change behaviour, not belief.","verdict":"supported",
		  "grounds":[`+topicGround(inOneSrcPath, inOneSrcQuote)+`],"cites":[{"title":"C","url":"https://c.example/p","quote":"q"}]}`,
		// a glossary definition
		`{"id":"social-proof","kind":"fact","statement":"Social proof treats choices as evidence.","verdict":"single-source",
		  "grounds":[`+topicGround(inGlossPath, inGlossQuote)+`]}`,
		// one concept source plus a cite of THAT url (fragment differs): still one
		`{"id":"same-url","kind":"fact","statement":"S","verdict":"supported",
		  "grounds":[`+topicGround(inOneSrcPath, inOneSrcQuote)+`],"cites":[{"title":"D","url":"https://doi.org/10.1146/annurev.psych.55.090902.142015#s2","quote":"q"}]}`)
	for i, want := range []string{"ok", "ok", "ok", "refused: verdict supported needs evidence from at least 2 distinct source URLs (cites plus the module claims the grounds resolve to); found 1"} {
		if !strings.HasPrefix(out.Results[i].Result, want) {
			t.Errorf("result %d = %+v, want %q", i, out.Results[i], want)
		}
	}
	for _, id := range []string{"influence/pressure", "influence/normative", "influence/social-proof"} {
		if c := r.get(t, id); len(c.Grounds) != 1 || c.Grounds[0].Status != "ok" {
			t.Errorf("%s grounds = %+v", id, c.Grounds)
		}
	}
}

// A module ground still resolves (and wins) beside topic grounds in the same rig.
func TestTopicGroundsBesideModuleGrounds(t *testing.T) {
	r := newGroundRig(t, realStudyIndex(t))
	out := r.put(t, "influence", supportedHeat, `{"id":"mixed","kind":"fact","statement":"S","verdict":"supported",
	  "grounds":[`+topicGround(inOneSrcPath, inOneSrcQuote)+`,{"module":"tide-pools","path":"`+tidePath+`","quote":"`+tideSourceQ+`"}]}`)
	if out.Results[0].Result != "ok" || out.Results[1].Result != "ok" {
		t.Fatalf("results = %+v", out.Results)
	}
}

// A topic ground whose text is gone after a content update reads "missing": the same claim against an
// index where that lesson no longer holds the quote, or no longer exists.
func TestTopicGroundStatusMissingAfterContentChange(t *testing.T) {
	idx := realStudyIndex(t)
	r := newGroundRig(t, idx)
	if out := r.put(t, "influence", `{"id":"pressure","kind":"fact","statement":"S","verdict":"supported",
	  "grounds":[`+topicGround(inTwoSrcPath, inTwoSrcQuote)+`]}`); out.Results[0].Result != "ok" {
		t.Fatalf("put: %+v", out.Results)
	}
	status := func() string { return r.get(t, "influence/pressure").Grounds[0].Status }
	if s := status(); s != "ok" {
		t.Fatalf("status before = %q", s)
	}
	top := idx.bySlug[inTopic]
	saved := top.Concepts[2].Explain[2]
	top.Concepts[2].Explain[2] = "Classic lab evidence was rewritten."
	if s := status(); s != "missing" {
		t.Errorf("status after the text changed = %q", s)
	}
	top.Concepts[2].Explain[2] = saved
	// The topic leaves the index (a new image without it): out of Topics, and of bySlug.
	delete(idx.bySlug, inTopic)
	idx.Topics = slices.DeleteFunc(idx.Topics, func(x *studyTopic) bool { return x.Slug == inTopic })
	if s := status(); s != "missing" {
		t.Errorf("status after the topic is gone = %q", s)
	}
}

// export_claims of topic grounds -> the real CLI's pull writes a lock that verifies, and its check
// reads it with every ground ok.
func TestTopicGroundsLockRoundTripsThroughTheCLI(t *testing.T) {
	r := newGroundRig(t, realStudyIndex(t))
	if out := r.put(t, "influence", `{"id":"pressure","kind":"fact","statement":"S","verdict":"supported",
	  "grounds":[`+topicGround(inTwoSrcPath, inTwoSrcQuote)+`]}`); out.Results[0].Result != "ok" {
		t.Fatalf("put: %+v", out.Results)
	}
	text, isErr := call(t, r.cs, "export_claims", map[string]any{"domains": []any{"influence"}})
	if isErr {
		t.Fatal(text)
	}
	l, err := ground.ParseLock([]byte(text))
	if err != nil || len(l.Claims) != 1 || l.Claims[0].Grounds[0].Status != "ok" || l.Claims[0].Grounds[0].Module != inTopic {
		t.Fatalf("lock = %+v (%v)", l, err)
	}
	bin := filepath.Join(t.TempDir(), "tangent-ground")
	if out, err := exec.Command("go", "build", "-o", bin, "./cmd/tangent-ground").CombinedOutput(); err != nil {
		t.Fatalf("go build: %v\n%s", err, out)
	}
	dir := t.TempDir()
	tokenFile := filepath.Join(dir, "token")
	_ = os.WriteFile(tokenFile, []byte(mcpTestToken+"\n"), 0o600)
	lockPath := filepath.Join(dir, "claims.lock.json")
	cmd := exec.Command(bin, "pull", "--domain", "influence", "--out", lockPath)
	cmd.Env = append(os.Environ(), "TANGENT_MCP_URL="+r.srv.URL+"/mcp", "TANGENT_MCP_TOKEN_FILE="+tokenFile)
	if out, err := cmd.CombinedOutput(); err != nil || string(out) != "wrote "+lockPath+": 1 claims in influence, sha256 "+l.SHA256+"\n" {
		t.Fatalf("pull: %v %q", err, out)
	}
	facts := `{"schema":1,"project":"p","facts":[],"items":[{"key":"Banner","where":"x.py:1"}],"graph":{"start":[],"recipes":[]},"texts":[]}`
	bindings := `{"schema":1,"domains":["influence"],"bind":{"Banner":["influence/pressure"]}}`
	fp, bp := filepath.Join(dir, "facts.json"), filepath.Join(dir, "bindings.json")
	_ = os.WriteFile(fp, []byte(facts), 0o644)
	_ = os.WriteFile(bp, []byte(bindings), 0o644)
	cliOut, _ := exec.Command(bin, "check", "--lock", lockPath, "--facts", fp, "--bindings", bp, "--json").Output()
	var rep ground.Report
	if err := json.Unmarshal(cliOut, &rep); err != nil {
		t.Fatalf("CLI check output: %v\n%s", err, cliOut)
	}
	var codes []string
	for _, f := range rep.Findings {
		codes = append(codes, f.Severity+" "+f.Code+" "+f.Claim)
	}
	// Every ground ok: no ground-missing / ground-stale, only what any unreviewed prose claim gets.
	if got, want := strings.Join(codes, "|"), "warn unreviewed influence/pressure|info prose-only influence/pressure"; got != want {
		t.Fatalf("CLI check findings: %s, want %s", got, want)
	}
}

// §3 rule 1: an abstraction with no verdict is written (Go rule AND the table's CHECKs), reads back
// with verdict null, and exports into a lock that verifies; an abstraction that states supported still
// needs two distinct URLs; fact and fiction keep their rules.
func TestPutAbstractionWithoutVerdict(t *testing.T) {
	r := newGroundRig(t, nil)
	out := r.put(t, "influence",
		`{"id":"abs","kind":"abstraction","statement":"A shop is a list of prices."}`,
		`{"id":"abs-sup","kind":"abstraction","statement":"S","verdict":"supported","cites":[{"title":"A","url":"https://a.example/p","quote":"q"}]}`,
		`{"id":"fact-nov","kind":"fact","statement":"S","cites":[{"title":"A","url":"https://a.example/p","quote":"q"}]}`,
		`{"id":"tale","kind":"fiction","statement":"S","verdict":"single-source"}`)
	for i, want := range []string{"ok", "refused: verdict supported needs evidence from at least 2 distinct source URLs", "refused: verdict: is required for a fact claim", "refused: verdict: a fiction claim has no verdict"} {
		if !strings.HasPrefix(out.Results[i].Result, want) {
			t.Errorf("result %d = %+v, want %q", i, out.Results[i], want)
		}
	}
	if c := r.get(t, "influence/abs"); c.Verdict != nil || c.Kind != "abstraction" || c.Version != 1 {
		t.Fatalf("abs = %+v", c)
	}
	text, isErr := call(t, r.cs, "export_claims", map[string]any{"domains": []any{"influence"}})
	if isErr {
		t.Fatal(text)
	}
	if l, err := ground.ParseLock([]byte(text)); err != nil || len(l.Claims) != 1 || l.Claims[0].Verdict != nil {
		t.Fatalf("lock: %v %s", err, text)
	}
	// The table's own backstop: fiction with a verdict, and fact without one, are still refused by SQL.
	for _, q := range []string{
		`INSERT INTO rh.ground_claims (owner_id, domain, id, kind, statement, verdict) VALUES ($1, 'x', 'f', 'fiction', 'S', 'supported')`,
		`INSERT INTO rh.ground_claims (owner_id, domain, id, kind, statement) VALUES ($1, 'x', 'g', 'fact', 'S')`,
	} {
		if _, err := r.ms.pool.Exec(context.Background(), q, testUser); err == nil || !strings.Contains(err.Error(), "23514") {
			t.Errorf("%s: err = %v, want a CHECK violation", q, err)
		}
	}
}

// Audit fix 1: a ground names only an EVIDENCE-BEARING text path (the claims gate's requiredClaimPaths:
// explain paragraphs, glossary definitions, trail answers), for topics AND modules, and its quote is at
// least minQuoteChars normalised characters. The escapes below were measured on the PR before the fix:
// each resolved, and every path under lesson.concepts[2] lent that concept's two sources, making any
// statement "supported".
func TestGroundPathsAreEvidenceOnly(t *testing.T) {
	r := newGroundRig(t, realStudyIndex(t))
	sup := func(g string) string {
		return `{"id":"a","kind":"fact","statement":"Anything at all.","verdict":"supported","grounds":[` + g + `]}`
	}
	for _, c := range []struct{ name, claim, want string }{
		{"topic concept id", sup(topicGround("lesson.concepts[2].id", "in")),
			`refused: grounds[0]: path "lesson.concepts[2].id" is not a text field of topic ` + inTopic + `'s lesson that carries evidence`},
		{"topic misconception (a WRONG answer)", sup(topicGround("lesson.concepts[2].checks[0].misconceptions[0].misconception", "Norm messages have no effect")),
			`refused: grounds[0]: path "lesson.concepts[2].checks[0].misconceptions[0].misconception" is not a text field of topic ` + inTopic + `'s lesson that carries evidence`},
		{"topic source label", sup(topicGround("lesson.concepts[2].sources[0].label", "Bond & Smith (1996), Asch meta-analysis")),
			`refused: grounds[0]: path "lesson.concepts[2].sources[0].label" is not a text field of topic ` + inTopic + `'s lesson that carries evidence`},
		{"topic concept title", sup(topicGround("lesson.concepts[2].title", "Influence is real, but not a universal lever")),
			`refused: grounds[0]: path "lesson.concepts[2].title" is not a text field of topic ` + inTopic + `'s lesson that carries evidence`},
		{"module recap", `{"id":"a","kind":"fact","statement":"S","verdict":"single-source","grounds":[{"module":"tide-pools","path":"lesson.recap","quote":"Tide pools sort life by how long it can stay dry"}]}`,
			`refused: grounds[0]: path "lesson.recap" is not a text field of module tide-pools's lesson that carries evidence`},
		{"short topic quote", sup(topicGround(inTwoSrcPath, "group pressure")),
			"refused: grounds[0]: quote is too short to identify the passage (at least 20 characters after normalising)"},
		{"short module quote", `{"id":"a","kind":"fact","statement":"S","verdict":"single-source","grounds":[{"module":"tide-pools","path":"` + tidePath + `","quote":"The higher band"}]}`,
			"refused: grounds[0]: quote is too short to identify the passage (at least 20 characters after normalising)"},
	} {
		out := r.put(t, "influence", c.claim)
		if len(out.Results) != 1 || out.Results[0].Result[:min(len(out.Results[0].Result), len(c.want))] != c.want {
			t.Errorf("%s: %+v, want prefix %q", c.name, out.Results, c.want)
		}
	}
	// The good paths still resolve: an explain paragraph, a glossary definition, a trail answer, and
	// a module explain paragraph.
	out := r.put(t, "influence",
		`{"id":"e","kind":"fact","statement":"S","verdict":"supported","grounds":[`+topicGround(inTwoSrcPath, inTwoSrcQuote)+`]}`,
		`{"id":"g","kind":"fact","statement":"S","verdict":"single-source","grounds":[`+topicGround(inGlossPath, inGlossQuote)+`]}`,
		`{"id":"tr","kind":"fact","statement":"S","verdict":"single-source","grounds":[`+topicGround("lesson.concepts[0].trails[0].a", "They were contrasted in a 1955 study by Morton Deutsch and Harold Gerard")+`]}`,
		supportedHeat)
	for i, res := range out.Results {
		if res.Result != "ok" {
			t.Errorf("good path %d: %+v", i, res)
		}
	}
}

// Audit fix 2: side-section lessons (the Amberstory section's everything-but-the-metal) are not
// built-in topics: a ground into one is refused (claims about Amberstory must not rest on Amberstory).
func TestGroundRefusesSectionLessons(t *testing.T) {
	r := newGroundRig(t, realStudyIndex(t))
	out := r.put(t, "influence", `{"id":"a","kind":"fact","statement":"S","verdict":"single-source","grounds":[{"module":"everything-but-the-metal","path":"lesson.concepts[0].explain[0]","quote":"People solved the holding problem in several ways."}]}`)
	want := `refused: grounds[0]: module "everything-but-the-metal" is not one of the operator's published modules, nor a built-in topic`
	if !strings.HasPrefix(out.Results[0].Result, want) {
		t.Fatalf("section lesson: %+v, want prefix %q", out.Results, want)
	}
}

// Audit fix 3: on a slug shared by a built-in topic and a published module, the built-in topic wins,
// as in every other tool (mcp_modules.go).
func TestGroundSharedSlugTopicWins(t *testing.T) {
	r := newGroundRig(t, realStudyIndex(t))
	m := tideModule(t, inTopic, "Shadow", "published", "# S")
	m.Claims = json.RawMessage(`[{"path":"` + tidePath + `","url":"https://example.org/a","quote":"x"},{"path":"` + tidePath + `","url":"https://example.org/b","quote":"y"}]`)
	mustPut(t, r.ms, testUser, m)
	out := r.put(t, "influence",
		`{"id":"topic-text","kind":"fact","statement":"S","verdict":"supported","grounds":[`+topicGround(inTwoSrcPath, inTwoSrcQuote)+`]}`,
		`{"id":"module-text","kind":"fact","statement":"S","verdict":"single-source","grounds":[{"module":"`+inTopic+`","path":"`+tidePath+`","quote":"`+tideLessonQ+`"}]}`)
	if out.Results[0].Result != "ok" {
		t.Errorf("topic text under the shared slug: %+v", out.Results[0])
	}
	if want := "refused: grounds[0]: quote is not verbatim in topic " + inTopic; !strings.HasPrefix(out.Results[1].Result, want) {
		t.Errorf("module text under the shared slug: %+v, want prefix %q", out.Results[1], want)
	}
}
