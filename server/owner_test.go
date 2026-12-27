package main

import (
	"bufio"
	"io"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"
)

// ownerServer is the MCP listener with the owner API, over a claim-ready app whose owner is testUser.
func ownerServer(t *testing.T, owner string, write time.Duration) (*fakeOpencode, string) {
	t.Helper()
	f := newFakeOpencode(t)
	a, _ := testApp(t, f, time.Minute)
	a.hub.claims = newClaimBook(claimIndex(t))
	a.stt = newSTTProxy("", "")
	other := http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { w.WriteHeader(http.StatusTeapot) })
	srv := httptest.NewUnstartedServer(a.withOwnerAPI(mcpTestToken, owner, other))
	srv.Config.WriteTimeout = write
	srv.Start()
	t.Cleanup(srv.Close)
	return f, srv.URL
}

func ownerDo(t *testing.T, method, url, token, body string) (int, string) {
	t.Helper()
	req, _ := http.NewRequest(method, url, strings.NewReader(body))
	if token != "" {
		req.Header.Set("Authorization", "Bearer "+token)
	}
	req.Header.Set("X-RH-Chat", "1")
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	b, _ := io.ReadAll(resp.Body)
	return resp.StatusCode, string(b)
}

func TestOwnerAPINeedsTheToken(t *testing.T) {
	f, base := ownerServer(t, testUser, 0)
	for _, path := range []string{"health", "threads?slug=claim--fuel", "stream?slug=claim--fuel", "chat", "stop", "stt", "nothing"} {
		// A signed-in user's own token is not the owner's.
		for _, token := range []string{"", "wrong", tokenFor(t, testUser)} {
			for _, method := range []string{http.MethodGet, http.MethodPost} {
				if code, _ := ownerDo(t, method, base+"/owner/"+path, token, `{"slug":"claim--fuel","question":"Q"}`); code != http.StatusUnauthorized {
					t.Errorf("%s %s with %q = %d, want 401", method, path, token, code)
				}
			}
		}
	}
	if n := len(f.Prompts()); n != 0 {
		t.Fatalf("%d prompts reached the agent", n)
	}
	if code, _ := ownerDo(t, http.MethodGet, base+"/mcp", mcpTestToken, ""); code != http.StatusTeapot {
		t.Errorf("the MCP handler no longer answers beside the owner API: %d", code)
	}
}

func TestOwnerAPIServesClaimsOnly(t *testing.T) {
	f, base := ownerServer(t, testUser, 0)
	for _, slug := range []string{"game-theory", studioSlug, "", "fuel"} {
		body := `{"slug":"` + slug + `","question":"Q"}`
		for _, c := range [][2]string{{http.MethodGet, "threads?slug=" + slug}, {http.MethodGet, "stream?slug=" + slug}, {http.MethodPost, "chat"}, {http.MethodPost, "stop"}} {
			if code, _ := ownerDo(t, c[0], base+"/owner/"+c[1], mcpTestToken, body); code != http.StatusForbidden {
				t.Errorf("%s %s for %q = %d, want 403", c[0], c[1], slug, code)
			}
		}
	}
	if n := len(f.Prompts()); n != 0 {
		t.Fatalf("%d prompts reached the agent", n)
	}
	// The control: a claim is served, in the owner's own thread, with the server's claim text.
	if code, body := ownerDo(t, http.MethodPost, base+"/owner/chat", mcpTestToken, `{"slug":"claim--fuel","question":"Q-REAL"}`); code != http.StatusAccepted {
		t.Fatalf("chat = %d %s", code, body)
	}
	p := f.Prompts()[0]
	if !strings.Contains(p.Text, "Statement: Charcoal was used for smelting copper.") || !strings.Contains(p.Text, "Q-REAL") {
		t.Fatalf("the prompt lacks the claim or the question:\n%s", p.Text)
	}
	if strings.Contains(string(mustJSON(p.Metadata)), viaAgent) {
		t.Errorf("the operator's own question is marked as an agent's: %s", mustJSON(p.Metadata))
	}
	if code, body := ownerDo(t, http.MethodGet, base+"/owner/threads?slug=claim--fuel", mcpTestToken, ""); code != http.StatusOK {
		t.Errorf("threads = %d %s", code, body)
	}
	if code, body := ownerDo(t, http.MethodGet, base+"/owner/health", mcpTestToken, ""); code != http.StatusOK || !strings.Contains(body, `"chat":true`) {
		t.Errorf("health = %d %s", code, body)
	}
	if code, body := ownerDo(t, http.MethodPost, base+"/owner/stt", mcpTestToken, ""); code != http.StatusServiceUnavailable || !strings.Contains(body, "dictation is not configured") {
		t.Errorf("stt = %d %s", code, body)
	}
}

func TestOwnerAPIIsAbsentWithoutAnOwner(t *testing.T) {
	_, base := ownerServer(t, "", 0)
	if code, _ := ownerDo(t, http.MethodGet, base+"/owner/health", mcpTestToken, ""); code != http.StatusTeapot {
		t.Fatalf("the owner API answers without an owner: %d", code)
	}
}

// The MCP listener's write timeout would cut a chat stream; the stream must outlive it.
func TestOwnerStreamOutlivesTheWriteTimeout(t *testing.T) {
	_, base := ownerServer(t, testUser, 300*time.Millisecond)
	req, _ := http.NewRequest(http.MethodGet, base+"/owner/stream?slug=claim--fuel", nil)
	req.Header.Set("Authorization", "Bearer "+mcpTestToken)
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	r := bufio.NewReader(resp.Body)
	if line, err := r.ReadString('\n'); err != nil || !strings.Contains(line, `"hello"`) {
		t.Fatalf("first event %q %v", line, err)
	}
	time.Sleep(700 * time.Millisecond)
	if code, body := ownerDo(t, http.MethodPost, base+"/owner/chat", mcpTestToken, `{"slug":"claim--fuel","question":"Q"}`); code != http.StatusAccepted {
		t.Fatalf("chat = %d %s", code, body)
	}
	got := make(chan string, 1)
	go func() {
		for {
			line, err := r.ReadString('\n')
			if err != nil || strings.HasPrefix(line, "data: ") {
				got <- line
				return
			}
		}
	}()
	select {
	case line := <-got:
		if !strings.Contains(line, `"status"`) {
			t.Fatalf("the stream ended instead of carrying the new turn: %q", line)
		}
	case <-time.After(5 * time.Second):
		t.Fatal("no event after the write timeout")
	}
}
