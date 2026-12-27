package main

// Audit follow-ups to the build-74a16373 fixes. Each test compiles against f20c169 (the first round
// of fixes) and fails there on its assertion.

import (
	"context"
	"fmt"
	"io"
	"net/http"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

// D1: module_register takes ONLY the passing review's content_sha256. A re-typed document is no
// longer accepted at all (the schema is closed), so the incident's drift cannot even be attempted.
func TestModuleRegisterTakesOnlyTheReviewHash(t *testing.T) {
	rg := newToolsRig(t)
	id := rg.startBuild(t, 5)
	rg.scaffold(t, id, "tide-pools-only")
	mod := rg.fixtureModule(t, "tide-pools-only")
	args := map[string]any{"build_id": id, "module_json": mod}
	mustTool(t, rg.cs, "module_check_sources", args, nil)
	mustTool(t, rg.cs, "module_review", args, nil)
	// Even the exact reviewed document, sent as module_json, is refused by the schema.
	wantToolErr(t, rg.cs, "module_register", args, "unexpected additional properties")
	if b := rg.build(t, id); b.Status != "running" {
		t.Fatalf("build after the refused register: %s", b.Status)
	}
	// Positive control: by hash it publishes.
	d, _ := parseModuleDoc(mod)
	var reg map[string]any
	mustTool(t, rg.cs, "module_register", map[string]any{"build_id": id, "content_sha256": d.Hash}, &reg)
	if reg["registered"] != true {
		t.Fatalf("register by hash: %v", reg)
	}
}

// D2: "register at once; minor issues do not block publishing" lives in ONE place — the `next` of a
// passing review — not in the server instructions, any tool description or studio-instructions.md.
func TestRegisterGuidanceLivesOnlyInThePassingReviewsNext(t *testing.T) {
	rg := newToolsRig(t)
	const marker = "minor issues"
	surfaces := map[string]string{
		"agent tools server instructions": rg.cs.InitializeResult().Instructions,
		"studio-instructions.md":          studioInstructions,
	}
	res, err := rg.cs.ListTools(context.Background(), nil)
	if err != nil {
		t.Fatal(err)
	}
	for _, tl := range res.Tools {
		surfaces["tool "+tl.Name] = tl.Description + " " + string(mustJSON(tl.InputSchema))
	}
	if len(res.Tools) < 7 || surfaces["agent tools server instructions"] == "" {
		t.Fatalf("positive control: %d tools, instructions %q", len(res.Tools), surfaces["agent tools server instructions"])
	}
	for name, text := range surfaces {
		if strings.Contains(strings.ToLower(text), marker) {
			t.Errorf("%s repeats the register guidance (%q): it belongs only in the passing review's next", name, marker)
		}
	}
	// The one place: a passing review's next.
	id := rg.startBuild(t, 5)
	rg.scaffold(t, id, "tide-pools-guide")
	args := map[string]any{"build_id": id, "module_json": rg.fixtureModule(t, "tide-pools-guide")}
	mustTool(t, rg.cs, "module_check_sources", args, nil)
	var rv struct {
		Next string `json:"next"`
	}
	mustTool(t, rg.cs, "module_review", args, &rv)
	if !strings.Contains(rv.Next, "minor issues do not block publishing") {
		t.Fatalf("the passing review's next lacks the guidance: %q", rv.Next)
	}
}

// genStream answers a build call with one SSE chunk carrying a generation id and then ends the stream
// WITHOUT usage.cost (a broken stream); /generation answers with answer after wait.
func genStream(rg *billingRig, genID string, wait time.Duration, answer string, lookups *atomic.Int64) {
	rg.up.setHandler(func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodGet && r.URL.Path == "/generation" {
			lookups.Add(1)
			select {
			case <-time.After(wait):
			case <-r.Context().Done():
				return
			}
			w.Header().Set("Content-Type", "application/json")
			io.WriteString(w, answer)
			return
		}
		w.Header().Set("Content-Type", "text/event-stream")
		io.WriteString(w, `data: {"id":"`+genID+`","choices":[{"delta":{"content":"x"}}]}`+"\n\n")
	})
}

func postStream(t *testing.T, rg *billingRig) time.Duration {
	t.Helper()
	req, _ := http.NewRequest(http.MethodPost, rg.srv.URL+"/llm/v1/chat/completions",
		strings.NewReader(msgBody(370, `"stream":true,"max_tokens":1000,`)))
	req.Header.Set("Authorization", "Bearer proxy-token")
	start := time.Now()
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := io.ReadAll(resp.Body); err != nil {
		t.Fatal(err)
	}
	resp.Body.Close()
	return time.Since(start)
}

// Settle never holds the response on the /generation lookup: the client sees the end of the stream
// at once, booked at the reservation; the lookup corrects the spend afterwards.
func TestBuildProxyEndsTheStreamBeforeTheCostLookup(t *testing.T) {
	rg := newBillingRig(t)
	rg.proxy.genLookupDelays = []time.Duration{10 * time.Millisecond}
	id := rg.start(t)
	var lookups atomic.Int64
	genStream(rg, "gen-slow-1", 1500*time.Millisecond, `{"data":{"id":"gen-slow-1","cancelled":false,"total_cost":0.0021}}`, &lookups)
	if el := postStream(t, rg); el > 500*time.Millisecond {
		t.Fatalf("the client saw the end of the stream after %s: settle waited for the /generation lookup", el)
	}
	if b := rg.build(t, id); b.SpentUnits != 85 || b.ReservedUnits != 0 {
		t.Fatalf("at end of stream: spent=%d reserved=%d, want 85 (the reservation, booked at once) and 0", b.SpentUnits, b.ReservedUnits)
	}
	waitFor(t, "the spend corrected to the billed cost", func() bool { return rg.build(t, id).SpentUnits == 21 })
	time.Sleep(100 * time.Millisecond)
	if b := rg.build(t, id); b.SpentUnits != 21 || lookups.Load() != 1 {
		t.Fatalf("after the correction: spent=%d (want 21, corrected once), %d lookups", b.SpentUnits, lookups.Load())
	}
}

// A cancelled generation's reported partial cost is not taken on trust: the reservation stays booked.
func TestBuildProxyKeepsTheReservationForACancelledGeneration(t *testing.T) {
	rg := newBillingRig(t)
	rg.proxy.genLookupDelays = []time.Duration{10 * time.Millisecond}
	id := rg.start(t)
	var lookups atomic.Int64
	genStream(rg, "gen-cxl-1", 0, `{"data":{"id":"gen-cxl-1","cancelled":true,"total_cost":0.0021}}`, &lookups)
	postStream(t, rg)
	waitFor(t, "the lookup", func() bool { return lookups.Load() >= 1 })
	time.Sleep(300 * time.Millisecond)
	if b := rg.build(t, id); b.SpentUnits != 85 || b.ReservedUnits != 0 {
		t.Fatalf("spent=%d reserved=%d, want 85 (the reservation kept for a cancelled generation) and 0", b.SpentUnits, b.ReservedUnits)
	}
}

// recover_build refuses while another RUNNING build of the owner is bound to the same slug (both
// would publish the same module), and says which build.
func TestRecoverBuildRefusesWhileARunningBuildHoldsTheSlug(t *testing.T) {
	r := newRecoverRig(t)
	failed, _ := r.reviewedBuild(t, "tide-pools-twin")
	r.endTurn(t, studioKey, "failed")
	r.mustAsk(t, studioSlug, "Build me a module about tide pools again")
	running := r.active(t).ID
	r.tools.scaffold(t, running, "tide-pools-twin")
	text, isErr := r.recover(t, map[string]any{"build_id": failed})
	if !isErr || !strings.Contains(text, fmt.Sprintf("build %s is running and bound to the slug \"tide-pools-twin\"", running)) {
		t.Fatalf("recover with a running build on the same slug: %v %s", isErr, text)
	}
	if b := r.tools.build(t, failed); b.Status != "failed" {
		t.Fatalf("the failed build after the refusal: %s", b.Status)
	}
}
