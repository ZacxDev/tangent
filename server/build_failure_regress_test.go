package main

// Regressions from build 74a16373 (chile-pepper-heat, 2026-12-27): it passed its review at 03:31:59,
// was refused by module_register ("this exact module content has no review") because the builder
// re-typed the 35 KB module with one feedback line re-worded, re-reviewed the drifted copy (fail),
// and was interrupted at BUILD_DEADLINE (45m) mid model call — which was then settled at its whole
// $1.2210 reservation (no usage.cost in a cut-off stream), and get_build said only "failed".
//
// Every test here compiles against the pre-fix code and fails there on its assertion.

import (
	"context"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

// get_build says why a build failed. The seam: a studio turn interrupted at BUILD_DEADLINE →
// studio.ended fails the build → the MCP get_build of that build. Before the fix the reason went
// out once as a live studio event and get_build had no field for it.
func TestGetBuildSaysWhyTheBuildFailedAtItsDeadline(t *testing.T) {
	const turnDL, buildDL = 200 * time.Millisecond, 900 * time.Millisecond
	r := newStudioRig(t, turnDL, buildDL)
	srv := httptest.NewServer(mcpHandler(mcpTestToken, newMCPServer(fixtureStudy(t), nil, ownerThreads{h: r.h, owner: testUser},
		ownerTutor{h: r.h, owner: testUser, guards: r.a.tutorGuards()}, ownerBuilder{h: r.h, st: r.a.studio, owner: testUser, guards: r.a.tutorGuards()})))
	t.Cleanup(srv.Close)
	cs := mcpClient(t, srv.URL)

	r.mustAsk(t, studioSlug, "Build me a module")
	b := r.active(t)
	waitFor(t, "the build failed at its deadline", func() bool {
		got, err := r.br.ledger.Build(context.Background(), b.ID)
		return err == nil && got.Status == "failed"
	})
	text, isErr := call(t, cs, "get_build", map[string]any{"build_id": b.ID})
	if isErr {
		t.Fatalf("get_build: %s", text)
	}
	var st map[string]any
	if err := json.Unmarshal([]byte(text), &st); err != nil {
		t.Fatal(err)
	}
	reason, _ := st["reason"].(string)
	want := "Stopped at the 900ms build time limit (BUILD_DEADLINE): the builder's studio turn was interrupted while researching. Nothing was published."
	if st["status"] != "failed" || reason != want {
		t.Fatalf("get_build of the failed build: status %v reason %q\nwant reason %q\n%s", st["status"], reason, want, text)
	}
	// And without build_id (the operator's last build): the same reason.
	text, _ = call(t, cs, "get_build", nil)
	if !strings.Contains(text, want) {
		t.Fatalf("get_build (last build) lacks the reason: %s", text)
	}
}

// module_register publishes a reviewed module by the content_sha256 its passing review returned, so
// the builder never re-types the document. Before the fix module_register took only module_json and
// a re-typed copy that differed by one word had "no review".
func TestModuleRegisterPublishesTheReviewedContentByItsHash(t *testing.T) {
	rg := newToolsRig(t)
	ctx := context.Background()
	id := rg.startBuild(t, 5)
	rg.scaffold(t, id, "tide-pools-hash")
	mod := rg.fixtureModule(t, "tide-pools-hash")
	args := map[string]any{"build_id": id, "module_json": mod}
	mustTool(t, rg.cs, "module_check_sources", args, nil)
	var rv struct {
		Review storedReview `json:"review"`
		Next   string       `json:"next"`
	}
	mustTool(t, rg.cs, "module_review", args, &rv)
	d, _ := parseModuleDoc(mod)
	if !rv.Review.Passed || rv.Review.Hash != d.Hash {
		t.Fatalf("review: %+v", rv.Review)
	}
	// The pass tells the builder to register by hash, naming it.
	if !strings.Contains(rv.Next, fmt.Sprintf("module_register(build_id, content_sha256: %q)", d.Hash)) {
		t.Fatalf("review next = %q", rv.Next)
	}

	// The incident's drift: the module re-typed with one line re-worded has no review, so no stored
	// content to register.
	drifted := rg.fixtureModule(t, "tide-pools-hash")
	drifted["lesson"].(map[string]any)["recap"] = drifted["lesson"].(map[string]any)["recap"].(string) + " Really."
	wantToolErr(t, rg.cs, "module_register", regArgs(id, drifted), "no stored review content")
	// Malformed and unknown hashes, and the re-typed document itself, are refused before anything is stored.
	wantToolErr(t, rg.cs, "module_register", map[string]any{"build_id": id, "content_sha256": "abc"}, "is not a sha256")
	unknown := strings.Repeat("0", 64)
	wantToolErr(t, rg.cs, "module_register", map[string]any{"build_id": id, "content_sha256": unknown}, "no stored review content with content_sha256 "+unknown)
	wantToolErr(t, rg.cs, "module_register", map[string]any{"build_id": id, "content_sha256": d.Hash, "module_json": mod}, "unexpected additional properties")

	// By hash: published, exactly the reviewed content.
	var reg map[string]any
	mustTool(t, rg.cs, "module_register", map[string]any{"build_id": id, "content_sha256": d.Hash}, &reg)
	if reg["registered"] != true || reg["slug"] != "tide-pools-hash" {
		t.Fatalf("register: %v", reg)
	}
	if b := rg.build(t, id); b.Status != "published" {
		t.Fatalf("build status %s", b.Status)
	}
	var quality, report string
	if err := rg.store.pool.QueryRow(ctx, `SELECT quality->>'content_sha256', report_md FROM rh.modules WHERE owner_id = $1 AND slug = 'tide-pools-hash'`, tbOwner).
		Scan(&quality, &report); err != nil {
		t.Fatal(err)
	}
	if quality != d.Hash || report != mod["report_md"] {
		t.Fatalf("stored module: content_sha256 %s (want %s), report %q", quality, d.Hash, report)
	}
}

// A billed call cut off mid-stream (the turn's deadline interrupt, as in the incident) carries no
// usage.cost; it is booked at the reservation and then corrected to what OpenRouter billed for its
// generation id, looked up with the proxy's key. The lookup retries while the stats are not there
// yet (a 404 first). The answer here is NOT cancelled (a provider that could not be aborted); a
// cancelled one keeps the reservation (TestBuildProxyKeepsTheReservationForACancelledGeneration).
func TestBuildProxyCutOffStreamSettlesAtTheGenerationsBilledCost(t *testing.T) {
	rg := newBillingRig(t)
	id := rg.start(t)
	var lookups atomic.Int64
	var badLookup atomic.Value
	badLookup.Store("")
	rg.up.setHandler(func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodGet && r.URL.Path == "/generation" {
			if got := r.Header.Get("Authorization"); got != "Bearer sk-test" || r.URL.Query().Get("id") != "gen-1798342558-AbC_d-9" {
				badLookup.Store(fmt.Sprintf("auth %q id %q", got, r.URL.Query().Get("id")))
			}
			w.Header().Set("Content-Type", "application/json")
			if lookups.Add(1) == 1 {
				w.WriteHeader(http.StatusNotFound)
				io.WriteString(w, `{"error":{"code":404,"message":"Generation not found"}}`)
				return
			}
			io.WriteString(w, `{"data":{"id":"gen-1798342558-AbC_d-9","cancelled":false,"total_cost":0.0021,"tokens_completion":120}}`)
			return
		}
		w.Header().Set("Content-Type", "text/event-stream")
		io.WriteString(w, "data: {\"id\":\"gen-1798342558-AbC_d-9\",\"choices\":[{\"delta\":{\"content\":\"x\"}}]}\n\n")
		w.(http.Flusher).Flush()
		select { // the model is still generating when the client goes away
		case <-r.Context().Done():
		case <-time.After(20 * time.Second):
		}
	})
	ctx, cancel := context.WithCancel(context.Background())
	req, _ := http.NewRequestWithContext(ctx, http.MethodPost, rg.srv.URL+"/llm/v1/chat/completions",
		strings.NewReader(msgBody(370, `"stream":true,"max_tokens":1000,`)))
	req.Header.Set("Authorization", "Bearer proxy-token")
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	first := make([]byte, 64)
	if n, err := resp.Body.Read(first); n == 0 {
		t.Fatalf("no first chunk: %v", err)
	}
	if b := rg.build(t, id); b.ReservedUnits != 85 {
		t.Fatalf("while streaming: reserved %d, want 85 ($0.0085)", b.ReservedUnits)
	}
	cancel() // the turn is interrupted: opencode drops the connection
	resp.Body.Close()

	deadline := time.Now().Add(15 * time.Second)
	for rg.build(t, id).SpentUnits != 21 && time.Now().Before(deadline) {
		time.Sleep(20 * time.Millisecond)
	}
	b := rg.build(t, id)
	if b.ReservedUnits != 0 || b.SpentUnits != 21 {
		t.Fatalf("spent=%d reserved=%d, want 21 ($0.0021: what the generation was billed) and 0; 85 would be the whole reservation", b.SpentUnits, b.ReservedUnits)
	}
	if n := lookups.Load(); n != 2 {
		t.Fatalf("%d generation lookups, want 2 (a 404, then the stats)", n)
	}
	if s := badLookup.Load().(string); s != "" {
		t.Fatalf("generation lookup sent %s", s)
	}
}
