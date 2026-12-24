package main

import (
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"sync"
	"testing"
	"time"
)

// fakeOpencode is a stub `opencode serve`: the endpoints this server calls, with the
// shapes measured on v2.3.2. Tests push events into its SSE stream and read what the
// backend sent it.
type fakeOpencode struct {
	t          *testing.T
	srv        *httptest.Server
	mu         sync.Mutex
	sessions   map[string]bool
	prompts    []fakePrompt
	interrupts []string
	active     map[string]bool
	messages   map[string][]map[string]any
	events     chan string
	authFails  int
	// knobs for the failure-path tests
	promptDelay    time.Duration // the prompt is RECORDED (accepted) first, then the answer is delayed
	promptStatus   int           // non-zero: refuse the prompt with this status and promptBody
	promptBody     string
	interruptFails int // the next N interrupts answer 500
}

type fakePrompt struct {
	Session  string
	ID       string
	Text     string
	Metadata map[string]any
}

const fakePassword = "fake-oc-password"

func newFakeOpencode(t *testing.T) *fakeOpencode {
	f := &fakeOpencode{t: t, sessions: map[string]bool{}, active: map[string]bool{}, messages: map[string][]map[string]any{}, events: make(chan string, 1024)}
	f.srv = httptest.NewServer(http.HandlerFunc(f.serve))
	t.Cleanup(f.srv.Close)
	return f
}

func (f *fakeOpencode) serve(w http.ResponseWriter, r *http.Request) {
	user, pass, ok := r.BasicAuth()
	if !ok || user != "opencode" || pass != fakePassword {
		f.mu.Lock()
		f.authFails++
		f.mu.Unlock()
		w.WriteHeader(http.StatusUnauthorized)
		return
	}
	p := r.URL.Path
	switch {
	case p == "/api/info":
		fmt.Fprint(w, `{"version":"2.3.2"}`)
	case p == "/api/event":
		w.Header().Set("Content-Type", "text/event-stream")
		w.WriteHeader(http.StatusOK)
		fmt.Fprint(w, "data: {\"type\":\"server.connected\",\"data\":{}}\n\n")
		w.(http.Flusher).Flush()
		for {
			select {
			case <-r.Context().Done():
				return
			case ev := <-f.events:
				fmt.Fprintf(w, "data: %s\n\n", ev)
				w.(http.Flusher).Flush()
			}
		}
	case p == "/api/session/active":
		f.mu.Lock()
		data := map[string]any{}
		for id := range f.active {
			data[id] = map[string]string{"type": "running"}
		}
		f.mu.Unlock()
		_ = json.NewEncoder(w).Encode(map[string]any{"data": data})
	case p == "/api/session" && r.Method == http.MethodPost:
		var body struct {
			ID string `json:"id"`
		}
		_ = json.NewDecoder(r.Body).Decode(&body)
		f.mu.Lock()
		f.sessions[body.ID] = true
		f.mu.Unlock()
		_ = json.NewEncoder(w).Encode(map[string]any{"data": map[string]string{"id": body.ID}})
	case strings.HasPrefix(p, "/api/session/"):
		rest := strings.TrimPrefix(p, "/api/session/")
		parts := strings.Split(rest, "/")
		id := parts[0]
		f.mu.Lock()
		delay := f.promptDelay
		f.mu.Unlock()
		if len(parts) == 2 && parts[1] == "prompt" && delay > 0 {
			var body struct {
				ID string `json:"id"`
			}
			_ = json.NewDecoder(r.Body).Decode(&body)
			f.mu.Lock()
			f.prompts = append(f.prompts, fakePrompt{Session: id, ID: body.ID})
			f.mu.Unlock()
			time.Sleep(delay) // opencode HAS the prompt; its answer is what is late
			fmt.Fprintf(w, `{"data":{"id":%q,"sessionID":%q}}`, body.ID, id)
			return
		}
		f.mu.Lock()
		defer f.mu.Unlock()
		switch {
		case len(parts) == 1 && r.Method == http.MethodGet:
			if !f.sessions[id] {
				w.WriteHeader(http.StatusNotFound)
				return
			}
			fmt.Fprintf(w, `{"data":{"id":%q}}`, id)
		case len(parts) == 2 && parts[1] == "prompt":
			var body struct {
				ID       string         `json:"id"`
				Text     string         `json:"text"`
				Metadata map[string]any `json:"metadata"`
			}
			_ = json.NewDecoder(r.Body).Decode(&body)
			if f.promptStatus != 0 {
				w.WriteHeader(f.promptStatus)
				fmt.Fprint(w, f.promptBody)
				return
			}
			f.prompts = append(f.prompts, fakePrompt{Session: id, ID: body.ID, Text: body.Text, Metadata: body.Metadata})
			_ = json.NewEncoder(w).Encode(map[string]any{"data": map[string]string{"id": body.ID, "sessionID": id}})
		case len(parts) == 2 && parts[1] == "interrupt":
			f.interrupts = append(f.interrupts, id)
			if f.interruptFails > 0 {
				f.interruptFails--
				w.WriteHeader(http.StatusInternalServerError)
				return
			}
			fmt.Fprint(w, `{"interrupted":true}`)
		case len(parts) == 2 && parts[1] == "message":
			if !f.sessions[id] {
				w.WriteHeader(http.StatusNotFound)
				return
			}
			msgs := f.messages[id]
			// newest first, as opencode answers with order=desc
			out := make([]map[string]any, 0, len(msgs))
			for i := len(msgs) - 1; i >= 0; i-- {
				out = append(out, msgs[i])
			}
			_ = json.NewEncoder(w).Encode(map[string]any{"data": out})
		default:
			w.WriteHeader(http.StatusNotFound)
		}
	default:
		w.WriteHeader(http.StatusNotFound)
	}
}

func (f *fakeOpencode) push(typ string, data map[string]any) {
	b, _ := json.Marshal(map[string]any{"type": typ, "data": data})
	f.events <- string(b)
}

func (f *fakeOpencode) Prompts() []fakePrompt {
	f.mu.Lock()
	defer f.mu.Unlock()
	return append([]fakePrompt(nil), f.prompts...)
}

func (f *fakeOpencode) Interrupts() []string {
	f.mu.Lock()
	defer f.mu.Unlock()
	return append([]string(nil), f.interrupts...)
}

// testApp starts the backend against the fake and waits until its event stream is up.
func testApp(t *testing.T, f *fakeOpencode, deadline time.Duration) (*app, *httptest.Server) {
	t.Helper()
	h := newHub(newOpencodeClient(f.srv.URL, fakePassword), deadline, "/data/workspace", testUser)
	a := &app{cfg: config{StaticDir: t.TempDir()}, hub: h, stt: newSTTProxy("", ""), auth: testVerifier(), gate: openTestGate(t)}
	ctx, cancel := contextWithCancel()
	t.Cleanup(cancel)
	go h.Run(ctx)
	waitFor(t, "event stream connected", func() bool { return h.connected.Load() })
	srv := httptest.NewServer(a.routes())
	t.Cleanup(srv.Close)
	hubs[srv.URL] = h
	return a, srv
}

func writeFile(path, content string) error { return os.WriteFile(path, []byte(content), 0o644) }

func waitFor(t *testing.T, what string, cond func() bool) {
	t.Helper()
	deadline := time.Now().Add(5 * time.Second)
	for time.Now().Before(deadline) {
		if cond() {
			return
		}
		time.Sleep(10 * time.Millisecond)
	}
	t.Fatalf("timed out waiting for: %s", what)
}

func postJSON(t *testing.T, url string, body any) (*http.Response, string) {
	t.Helper()
	return postJSONAs(t, testUser, url, body)
}

func postJSONAs(t *testing.T, user, url string, body any) (*http.Response, string) {
	t.Helper()
	b, _ := json.Marshal(body)
	req, _ := http.NewRequest(http.MethodPost, url, strings.NewReader(string(b)))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("X-RH-Chat", "1")
	req.Header.Set("Authorization", "Bearer "+tokenFor(t, user))
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	data, _ := io.ReadAll(resp.Body)
	resp.Body.Close()
	return resp, string(data)
}
