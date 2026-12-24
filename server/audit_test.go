package main

// Regression tests for the PR #3 audit findings. Each was shown RED on b9370509
// (the merged study chat) and GREEN after its fix; the commit message records
// the matrix.

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"mime/multipart"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"strings"
	"sync"
	"sync/atomic"
	"testing"
	"time"
)

// 🟡1: the web container has a read-only root filesystem and no /tmp, so an upload
// that spills to disk fails. Pinned with TMPDIR pointing at a directory that does
// not exist: any temp-file spill errors exactly as it does in the pod.
func TestSTTAcceptsALargeUploadWithNoWritableTmp(t *testing.T) {
	t.Setenv("TMPDIR", filepath.Join(t.TempDir(), "absent"))
	audio := bytes.Repeat([]byte("opus-frame-"), 300_000) // 3.3 MB, well over the old 1 MiB memory cap
	var got []byte
	stt := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		mr, err := r.MultipartReader()
		if err != nil {
			w.WriteHeader(400)
			return
		}
		for {
			part, err := mr.NextPart()
			if err != nil {
				break
			}
			if part.FormName() == "file" {
				got, _ = io.ReadAll(part)
			}
		}
		io.WriteString(w, `{"text":"long dictation"}`)
	}))
	defer stt.Close()
	a := &app{cfg: config{StaticDir: t.TempDir()}, stt: newSTTProxy(stt.URL, "tok"), auth: testVerifier(), gate: openTestGate(t)}
	srv := httptest.NewServer(a.routes())
	defer srv.Close()
	var body bytes.Buffer
	mw := multipart.NewWriter(&body)
	fw, _ := mw.CreateFormFile("audio", "long.webm")
	fw.Write(audio)
	mw.WriteField("language", "en")
	mw.Close()
	req, _ := http.NewRequest(http.MethodPost, srv.URL+"/api/stt", &body)
	req.Header.Set("Content-Type", mw.FormDataContentType())
	req.Header.Set("X-RH-Chat", "1")
	req.Header.Set("Authorization", "Bearer "+tokenFor(t, testUser))
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	data, _ := io.ReadAll(resp.Body)
	resp.Body.Close()
	if resp.StatusCode != 200 || !strings.Contains(string(data), "long dictation") {
		t.Fatalf("a %d-byte upload = %d %s", len(audio), resp.StatusCode, data)
	}
	if !bytes.Equal(got, audio) {
		t.Fatalf("upstream got %d bytes, want the %d sent", len(got), len(audio))
	}
}

// INVARIANT GUARD (green on b9370509 too): the streaming rewrite must keep the size cap.
func TestSTTStillRefusesAnOversizedUpload(t *testing.T) {
	a := &app{cfg: config{StaticDir: t.TempDir()}, stt: newSTTProxy("http://127.0.0.1:1", "tok"), auth: testVerifier(), gate: openTestGate(t)}
	srv := httptest.NewServer(a.routes())
	defer srv.Close()
	var body bytes.Buffer
	mw := multipart.NewWriter(&body)
	fw, _ := mw.CreateFormFile("audio", "huge.webm")
	fw.Write(bytes.Repeat([]byte("x"), maxAudioBytes+(2<<20)))
	mw.Close()
	req, _ := http.NewRequest(http.MethodPost, srv.URL+"/api/stt", &body)
	req.Header.Set("Content-Type", mw.FormDataContentType())
	req.Header.Set("X-RH-Chat", "1")
	req.Header.Set("Authorization", "Bearer "+tokenFor(t, testUser))
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	resp.Body.Close()
	if resp.StatusCode != http.StatusRequestEntityTooLarge && resp.StatusCode != http.StatusBadRequest {
		t.Fatalf("oversized upload = %d, want a refusal", resp.StatusCode)
	}
}

// 🟡2: an adopted run that ends while we were not looking must not keep the topic busy.
func TestReconcileClearsAnOrphanWhoseRunEnded(t *testing.T) {
	f := newFakeOpencode(t)
	sid := sessionIDFor("neuroplasticity")
	f.active[sid] = true
	_, srv := testApp(t, f, time.Minute)
	h := hubs[srv.URL]
	waitFor(t, "the running session adopted", func() bool {
		h.mu.Lock()
		defer h.mu.Unlock()
		return h.orphans[sid] != nil
	})
	s := openStream(t, srv.URL, "neuroplasticity")
	if ev := s.next(t); ev.Type != "hello" || !ev.Running {
		t.Fatalf("hello = %+v, want running", ev)
	}
	f.mu.Lock()
	delete(f.active, sid) // it finished; we missed its execution.* event
	f.mu.Unlock()
	h.reconcile(context.Background())
	if ev := s.next(t); ev.Type != "done" || ev.Outcome != "ended" {
		t.Fatalf("after reconcile: %+v, want done/ended", ev)
	}
	if r, body := postJSON(t, srv.URL+"/api/chat", richRequest("neuroplasticity")); r.StatusCode != http.StatusAccepted {
		t.Fatalf("topic still busy after its orphan ended: %d %s", r.StatusCode, body)
	}
}

// 🟡3a: opencode accepts the prompt but answers after the request context expired.
func TestAPromptAcceptedLateKeepsItsDeadline(t *testing.T) {
	f := newFakeOpencode(t)
	f.promptDelay = 250 * time.Millisecond
	_, srv := testApp(t, f, 400*time.Millisecond)
	h := hubs[srv.URL]
	ctx, cancel := context.WithTimeout(context.Background(), 60*time.Millisecond)
	_, _ = h.StartTurn(ctx, testUser, richRequest("game-theory"))
	cancel()
	f.mu.Lock()
	f.promptDelay = 0
	f.mu.Unlock()
	if _, err := h.StartTurn(context.Background(), testUser, richRequest("game-theory")); err != errBusy {
		t.Fatalf("second question while the accepted run goes on: err=%v, want errBusy", err)
	}
	waitFor(t, "the late-accepted run interrupted at its deadline", func() bool { return len(f.Interrupts()) > 0 })
	if got := f.Interrupts()[0]; got != sessionIDFor("game-theory") {
		t.Fatalf("interrupted %q", got)
	}
}

// 🟡3b: an interrupt that fails must not drop the turn; it is retried.
func TestAFailedDeadlineInterruptKeepsTheTopicBusyAndRetries(t *testing.T) {
	f := newFakeOpencode(t)
	f.interruptFails = 1
	_, srv := testApp(t, f, 150*time.Millisecond)
	postJSON(t, srv.URL+"/api/chat", richRequest("game-theory"))
	waitFor(t, "the first (failing) interrupt", func() bool { return len(f.Interrupts()) >= 1 })
	time.Sleep(60 * time.Millisecond)
	if r, _ := postJSON(t, srv.URL+"/api/chat", richRequest("game-theory")); r.StatusCode != http.StatusConflict {
		t.Fatalf("after a FAILED interrupt the topic accepted a new question (%d): the run may still be going", r.StatusCode)
	}
	waitFor(t, "the interrupt retried", func() bool { return len(f.Interrupts()) >= 2 })
	waitFor(t, "the topic free once the interrupt succeeded", func() bool {
		r, _ := postJSON(t, srv.URL+"/api/chat", richRequest("game-theory"))
		return r.StatusCode == http.StatusAccepted
	})
}

// 🟢: the browser never sees upstream error text (it can carry provider detail).
func TestDoneEventsCarryNoUpstreamDetail(t *testing.T) {
	f := newFakeOpencode(t)
	f.promptStatus, f.promptBody = 500, `{"error":"SECRET-DETAIL-from-opencode"}`
	_, srv := testApp(t, f, time.Minute)
	s := openStream(t, srv.URL, "game-theory")
	s.next(t) // hello
	postJSON(t, srv.URL+"/api/chat", richRequest("game-theory"))
	for {
		ev := s.next(t)
		if ev.Type == "done" {
			if strings.Contains(ev.Message, "SECRET-DETAIL") || ev.Message == "" {
				t.Fatalf("refused-prompt done message = %q (want generic, non-empty)", ev.Message)
			}
			break
		}
	}
	f.mu.Lock()
	f.promptStatus = 0
	f.mu.Unlock()
	postJSON(t, srv.URL+"/api/chat", richRequest("game-theory"))
	f.push("session.execution.failed", map[string]any{"sessionID": sessionIDFor("game-theory"), "error": map[string]any{"message": "provider said sk-or-LEAKED-KEY"}})
	for {
		ev := s.next(t)
		if ev.Type == "done" {
			if strings.Contains(ev.Message, "sk-or-LEAKED") || ev.Message == "" {
				t.Fatalf("failed-run done message = %q (want generic, non-empty)", ev.Message)
			}
			return
		}
	}
}

// 🟢: per-topic bookkeeping does not grow with every slug ever touched.
func TestIdleTopicsArePruned(t *testing.T) {
	f := newFakeOpencode(t)
	_, srv := testApp(t, f, time.Minute)
	h := hubs[srv.URL]
	for i := 0; i < 30; i++ {
		slug := "topic-" + string(rune('a'+i%26)) + string(rune('a'+i/26))
		_, _, _, _, cancel := h.Subscribe(topicKey{testUser, slug})
		cancel()
		resp, err := authGet(t, srv.URL+"/api/threads?slug="+slug)
		if err == nil {
			resp.Body.Close()
		}
		_, _ = h.Running(topicKey{testUser, slug})
	}
	h.mu.Lock()
	defer h.mu.Unlock()
	if len(h.subs) != 0 || len(h.bySession) != 0 {
		t.Fatalf("after 30 idle topics: %d subs entries, %d bySession entries (want 0, 0)", len(h.subs), len(h.bySession))
	}
}

// 🟢: the LLM proxy caps concurrent upstream calls.
func TestLLMProxyLimitsConcurrency(t *testing.T) {
	release := make(chan struct{})
	var inflight int32
	up := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		atomic.AddInt32(&inflight, 1)
		<-release
		io.WriteString(w, `{}`)
	}))
	defer up.Close()
	srv := httptest.NewServer(newLLMProxy(up.URL, "k", "tok", "m", ""))
	defer srv.Close()
	defer close(release) // LIFO: unblock the upstream BEFORE srv.Close waits on its handlers
	const n = 20
	var refused int32
	var wg sync.WaitGroup
	for i := 0; i < n; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			req, _ := http.NewRequest(http.MethodPost, srv.URL+"/llm/v1/chat/completions", strings.NewReader(`{"model":"x"}`))
			req.Header.Set("Authorization", "Bearer tok")
			resp, err := http.DefaultClient.Do(req)
			if err == nil {
				if resp.StatusCode == http.StatusTooManyRequests {
					atomic.AddInt32(&refused, 1)
				}
				resp.Body.Close()
			}
		}()
	}
	waitFor(t, "requests to settle", func() bool { return atomic.LoadInt32(&inflight)+atomic.LoadInt32(&refused) == n })
	if r := atomic.LoadInt32(&refused); r == 0 || atomic.LoadInt32(&inflight) > 8 {
		t.Fatalf("%d concurrent calls: %d reached upstream at once, %d refused (want a cap <= 8 and the rest 429)", n, atomic.LoadInt32(&inflight), r)
	}
	_ = json.Valid
}
