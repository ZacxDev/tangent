package main

// recover_build (mcp_build.go Recover) and the generation-cost fallbacks (llmproxy.go settle).

import (
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"sync/atomic"
	"testing"
	"time"

	"github.com/modelcontextprotocol/go-sdk/mcp"
)

type recoverRig struct {
	*studioRig
	tools *toolsRig
	cs    *mcp.ClientSession // the operator's MCP
}

func newRecoverRig(t *testing.T) *recoverRig {
	t.Helper()
	r := newStudioRig(t, time.Minute, time.Minute)
	tr := newToolsRigOn(t, r.br)
	r.a.studio.tools = tr.tools
	g := r.a.tutorGuards()
	srv := httptest.NewServer(mcpHandler(mcpTestToken, newMCPServer(fixtureStudy(t), nil, ownerThreads{h: r.h, owner: testUser},
		ownerTutor{h: r.h, owner: testUser, guards: g}, ownerBuilder{h: r.h, st: r.a.studio, owner: testUser, guards: g})))
	t.Cleanup(srv.Close)
	return &recoverRig{studioRig: r, tools: tr, cs: mcpClient(t, srv.URL)}
}

// reviewedBuild starts a studio build, takes its module through every gate to a stored review PASS,
// and returns the build id and the reviewed module.
func (r *recoverRig) reviewedBuild(t *testing.T, slug string) (string, map[string]any) {
	t.Helper()
	r.mustAsk(t, studioSlug, "Build me a module about tide pools")
	id := r.active(t).ID
	r.tools.scaffold(t, id, slug)
	mod := r.tools.fixtureModule(t, slug)
	args := map[string]any{"build_id": id, "module_json": mod}
	mustTool(t, r.tools.cs, "module_check_sources", args, nil)
	var rv struct {
		Review storedReview `json:"review"`
	}
	mustTool(t, r.tools.cs, "module_review", args, &rv)
	if !rv.Review.Passed {
		t.Fatalf("review: %+v", rv.Review)
	}
	return id, mod
}

func (r *recoverRig) recover(t *testing.T, args map[string]any) (string, bool) {
	t.Helper()
	return call(t, r.cs, "recover_build", args)
}

func TestRecoverBuildPublishesAFailedBuildsReviewedModule(t *testing.T) {
	r := newRecoverRig(t)
	id, mod := r.reviewedBuild(t, "tide-pools-rec")
	if text, isErr := r.recover(t, map[string]any{"build_id": id}); !isErr || !strings.Contains(text, "the build is still running") {
		t.Fatalf("recover of a running build: %v %s", isErr, text)
	}
	// The builder errors out (as the incident's build timed out) after its review passed.
	r.endTurn(t, studioKey, "failed")
	if b := r.tools.build(t, id); b.Status != "failed" || !strings.Contains(b.EndReason, "ran into an error") {
		t.Fatalf("after the failed turn: %+v", b)
	}
	reviews, prompts := r.tools.reviews.Load(), len(r.f.Prompts())

	// Content that never passed the review is refused by the review gate (nothing is re-reviewed).
	drifted := r.tools.fixtureModule(t, "tide-pools-rec")
	drifted["title"] = "Tide pools, re-typed"
	if text, isErr := r.recover(t, map[string]any{"build_id": id, "module_json": drifted}); !isErr || !strings.Contains(text, "has no review") {
		t.Fatalf("recover with unreviewed content: %v %s", isErr, text)
	}
	if text, isErr := r.recover(t, map[string]any{"build_id": "00000000-0000-4000-8000-000000000000"}); !isErr || !strings.Contains(text, "unknown build_id") {
		t.Fatalf("recover of an unknown build: %v %s", isErr, text)
	}

	// The stored passing content: published, through every gate, with no model call.
	text, isErr := r.recover(t, map[string]any{"build_id": id})
	if isErr {
		t.Fatalf("recover: %s", text)
	}
	var st buildState
	if err := json.Unmarshal([]byte(text), &st); err != nil {
		t.Fatal(err)
	}
	d, _ := parseModuleDoc(mod)
	if st.Status != "published" || st.Module == nil || st.Module.Slug != "tide-pools-rec" ||
		!strings.Contains(st.Reason, "Recovered by recover_build: published the content (sha256 "+d.Hash+")") ||
		!strings.Contains(st.Reason, "after the build had ended failed: The agent ran into an error") {
		t.Fatalf("recover result: %+v", st)
	}
	if r.tools.reviews.Load() != reviews || len(r.f.Prompts()) != prompts {
		t.Fatalf("recover made model calls: reviews %d -> %d, prompts %d -> %d", reviews, r.tools.reviews.Load(), prompts, len(r.f.Prompts()))
	}
	var hash string
	if err := r.br.store.pool.QueryRow(context.Background(), `SELECT quality->>'content_sha256' FROM rh.modules WHERE owner_id = $1 AND slug = 'tide-pools-rec' AND status = 'published'`, testUser).Scan(&hash); err != nil || hash != d.Hash {
		t.Fatalf("published module: %q %v", hash, err)
	}
	if text, isErr := r.recover(t, map[string]any{"build_id": id}); !isErr || !strings.Contains(text, "already published") {
		t.Fatalf("second recover: %v %s", isErr, text)
	}
}

// A build whose passing review was stored before review content was kept (migration 014): recovered
// only with module_json, exactly the reviewed content. This is build 74a16373's case.
func TestRecoverBuildWithoutStoredContentNeedsTheExactModule(t *testing.T) {
	r := newRecoverRig(t)
	id, mod := r.reviewedBuild(t, "tide-pools-old")
	r.endTurn(t, studioKey, "failed")
	if _, err := r.br.store.pool.Exec(context.Background(), `UPDATE rh.module_reviews SET content = NULL WHERE build_id = $1::uuid`, id); err != nil {
		t.Fatal(err)
	}
	if text, isErr := r.recover(t, map[string]any{"build_id": id}); !isErr || !strings.Contains(text, "has no stored content of a PASSING review") {
		t.Fatalf("recover without content: %v %s", isErr, text)
	}
	// The document as JSON text (how an operator passes a file's content) works the same as an object.
	raw, _ := json.Marshal(mod)
	text, isErr := r.recover(t, map[string]any{"build_id": id, "module_json": string(raw)})
	if isErr || !strings.Contains(text, `"status":"published"`) {
		t.Fatalf("recover with the exact module: %v %s", isErr, text)
	}
}

func TestRecoverBuildRefusesACancelledBuild(t *testing.T) {
	r := newRecoverRig(t)
	id, _ := r.reviewedBuild(t, "tide-pools-cxl")
	if text, isErr := call(t, r.cs, "cancel_build", nil); isErr {
		t.Fatalf("cancel: %s", text)
	}
	if text, isErr := r.recover(t, map[string]any{"build_id": id}); !isErr || !strings.Contains(text, "a cancelled build is not recovered") {
		t.Fatalf("recover of a cancelled build: %v %s", isErr, text)
	}
	if b := r.tools.build(t, id); b.Status != "cancelled" || !strings.Contains(b.EndReason, "Cancelled") {
		t.Fatalf("cancelled build: %+v", b)
	}
}

// Every way a build ends records a reason, and the restart sweep says so too.
func TestEndReasonsAreRecorded(t *testing.T) {
	br := newBillingRig(t)
	ctx := context.Background()
	id := br.start(t)
	if err := br.ledger.FailStaleBuilds(ctx); err != nil {
		t.Fatal(err)
	}
	if b := br.build(t, id); b.Status != "failed" || b.EndReason != reasonServerRestarted {
		t.Fatalf("after FailStaleBuilds: %+v", b)
	}
	id2 := br.start(t)
	long := strings.Repeat("é", 3000)
	if err := br.ledger.EndBuild(ctx, id2, "failed", long); err != nil {
		t.Fatalf("a long reason: %v", err)
	}
	if b := br.build(t, id2); len(b.EndReason) > maxEndReason || !strings.HasPrefix(b.EndReason, "éé") {
		t.Fatalf("long reason stored as %d bytes", len(b.EndReason))
	}
}

// No generation id in the stream, or a lookup that never finds the stats: the whole reservation
// (the conservative fallback, unchanged). Invariant guards for the lookup's edges.
func TestBuildProxyCutOffStreamFallsBackToTheReservation(t *testing.T) {
	for _, c := range []struct {
		name, chunk string
		wantLookups int64
	}{
		{"stats never appear", `{"id":"gen-77","choices":[{"delta":{"content":"x"}}]}`, 3},
		{"no generation id", `{"choices":[{"delta":{"content":"x"}}]}`, 0},
		{"an id unfit for a URL", `{"id":"gen/../../keys","choices":[{"delta":{"content":"x"}}]}`, 0},
	} {
		t.Run(c.name, func(t *testing.T) {
			rg := newBillingRig(t)
			rg.proxy.genLookupDelays = []time.Duration{10 * time.Millisecond, 10 * time.Millisecond}
			id := rg.start(t)
			var lookups atomic.Int64
			rg.up.setHandler(func(w http.ResponseWriter, r *http.Request) {
				if r.Method == http.MethodGet {
					lookups.Add(1)
					http.Error(w, `{"error":{"code":404}}`, http.StatusNotFound)
					return
				}
				w.Header().Set("Content-Type", "text/event-stream")
				io.WriteString(w, "data: "+c.chunk+"\n\n")
				w.(http.Flusher).Flush()
				select {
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
			if n, _ := resp.Body.Read(make([]byte, 64)); n == 0 {
				t.Fatal("no first chunk")
			}
			cancel()
			resp.Body.Close()
			waitFor(t, "the call settled", func() bool { return rg.build(t, id).ReservedUnits == 0 })
			waitFor(t, "the background lookups", func() bool { return lookups.Load() >= c.wantLookups })
			time.Sleep(150 * time.Millisecond) // the lookups' 10 ms retries are long over
			if b := rg.build(t, id); b.SpentUnits != 85 {
				t.Fatalf("spent=%d, want 85 (the whole reservation)", b.SpentUnits)
			}
			if n := lookups.Load(); n != c.wantLookups {
				t.Fatalf("%d lookups, want %d", n, c.wantLookups)
			}
		})
	}
}

func TestCostScannerGenerationID(t *testing.T) {
	for _, c := range []struct {
		name, sse, body, want string
	}{
		{"chat stream: the first chunk's id", "data: {\"id\":\"gen-1\",\"choices\":[]}\n\ndata: {\"id\":\"gen-2\",\"choices\":[]}\n\n", "", "gen-1"},
		{"responses stream: response.id", "data: {\"type\":\"response.created\",\"response\":{\"id\":\"gen-r9\"}}\n\n", "", "gen-r9"},
		{"JSON body", "", `{"id":"gen-j3","choices":[{"message":{"content":"x"}}]}`, "gen-j3"},
		{"a quoted id inside content is not the id", "data: {\"choices\":[{\"delta\":{\"content\":\"\\\"id\\\"\"}}]}\n\n", "", ""},
		{"unsafe id", "data: {\"id\":\"gen 1&x=y\"}\n\n", "", ""},
	} {
		t.Run(c.name, func(t *testing.T) {
			s := &costScanner{sse: c.sse != ""}
			if c.sse != "" {
				s.Write([]byte(c.sse))
			} else {
				s.Write([]byte(c.body))
			}
			s.Cost()
			if got := s.GenerationID(); got != c.want {
				t.Fatalf("GenerationID = %q, want %q", got, c.want)
			}
		})
	}
}

// A /generation lookup that never answers is bounded (genLookupTimeout per attempt) and ends with the
// server (the lifetime context): the reservation stays booked either way, and the response was never
// held.
func TestBuildProxyGenerationLookupThatNeverAnswers(t *testing.T) {
	for _, c := range []struct {
		name     string
		shutdown bool
	}{{"attempts time out", false}, {"the server shuts down", true}} {
		t.Run(c.name, func(t *testing.T) {
			rg := newBillingRig(t)
			life, stop := context.WithCancel(context.Background())
			defer stop()
			rg.proxy.lifetime = life
			rg.proxy.genLookupDelays = []time.Duration{10 * time.Millisecond}
			rg.proxy.genLookupTimeout = 200 * time.Millisecond
			if c.shutdown {
				rg.proxy.genLookupTimeout = time.Minute
			}
			id := rg.start(t)
			var lookups, gone atomic.Int64
			rg.up.setHandler(func(w http.ResponseWriter, r *http.Request) {
				if r.Method == http.MethodGet {
					lookups.Add(1)
					select {
					case <-r.Context().Done():
						gone.Add(1)
					case <-time.After(20 * time.Second):
					}
					return
				}
				w.Header().Set("Content-Type", "text/event-stream")
				io.WriteString(w, `data: {"id":"gen-mute-1","choices":[{"delta":{"content":"x"}}]}`+"\n\n")
			})
			if el := postStream(t, rg); el > 500*time.Millisecond {
				t.Fatalf("end of stream after %s", el)
			}
			want := int64(2) // the first attempt and one retry, each cut off
			if c.shutdown {
				waitFor(t, "the first lookup", func() bool { return lookups.Load() == 1 })
				stop()
				want = 1
			}
			waitFor(t, "the lookups abandoned", func() bool { return gone.Load() == want })
			time.Sleep(100 * time.Millisecond)
			if n := lookups.Load(); n != want {
				t.Fatalf("%d lookups, want %d", n, want)
			}
			if b := rg.build(t, id); b.SpentUnits != 85 || b.ReservedUnits != 0 {
				t.Fatalf("spent=%d reserved=%d, want 85 (the reservation stays booked) and 0", b.SpentUnits, b.ReservedUnits)
			}
		})
	}
}

// Correct gives a call's overcharge back once, never more.
func TestLedgerCorrectIsOncePerCall(t *testing.T) {
	rg := newBillingRig(t)
	ctx := context.Background()
	id := rg.start(t)
	r, err := rg.ledger.Reserve(ctx, id, 0.001, 0.0085)
	if err != nil {
		t.Fatal(err)
	}
	if err := rg.ledger.Settle(ctx, id, r.ID, r.USD()); err != nil {
		t.Fatal(err)
	}
	if err := rg.ledger.Correct(ctx, r, 21); err != nil {
		t.Fatal(err)
	}
	if err := rg.ledger.Correct(ctx, r, 21); err != errAlreadyCorrected {
		t.Fatalf("second Correct = %v, want errAlreadyCorrected", err)
	}
	if err := rg.ledger.Correct(ctx, r, r.Units); err == nil {
		t.Fatal("a correction that is not downward was accepted")
	}
	if b := rg.build(t, id); b.SpentUnits != 21 {
		t.Fatalf("spent=%d, want 21 (85 booked, corrected once to 21)", b.SpentUnits)
	}
}
