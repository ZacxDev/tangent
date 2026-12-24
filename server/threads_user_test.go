package main

import (
	"encoding/json"
	"net/http"
	"testing"
	"time"
)

// testUserC is a second NON-legacy user: the legacy owner's sessions are a special case
// (sessionIDFor(slug)), so isolation is also proven between two ordinary users.
const testUserC = "44444444-4444-4444-8444-444444444444"

func threadAs(t *testing.T, base, user, slug string) Thread {
	t.Helper()
	req, _ := http.NewRequest(http.MethodGet, base+"/api/threads?slug="+slug, nil)
	req.Header.Set("Authorization", "Bearer "+tokenFor(t, user))
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != 200 {
		t.Fatalf("threads as %s = %d", user, resp.StatusCode)
	}
	var th Thread
	_ = json.NewDecoder(resp.Body).Decode(&th)
	return th
}

func TestSessionIDsArePerUserAndTopic(t *testing.T) {
	h := newHub(nil, time.Minute, "/w", testUser)
	ids := map[string]topicKey{}
	for _, k := range []topicKey{
		{testUser, "game-theory"}, {testUser, "power-laws"},
		{testUserB, "game-theory"}, {testUserB, "power-laws"},
		{testUserC, "game-theory"},
	} {
		sid := h.sid(k)
		if prev, dup := ids[sid]; dup {
			t.Fatalf("%v and %v share opencode session %s", prev, k, sid)
		}
		ids[sid] = k
	}
	// The legacy owner keeps the pre-accounts session of every topic (no opencode migration).
	if got := h.sid(topicKey{testUser, "game-theory"}); got != sessionIDFor("game-theory") {
		t.Fatalf("legacy owner's game-theory session = %s, want the pre-accounts %s", got, sessionIDFor("game-theory"))
	}
	// Literal pins: a changed derivation would orphan every existing thread.
	if got := sessionIDFor("game-theory"); got != "ses_rhe7eda221c348369f1b90d7ae" {
		t.Fatalf("legacy session id derivation changed: %s", got)
	}
	if got := userSessionID(testUserB, "game-theory"); got == sessionIDFor("game-theory") {
		t.Fatalf("a non-owner maps onto the legacy thread")
	}
	// No legacy owner configured: nobody gets the old sessions.
	h2 := newHub(nil, time.Minute, "/w", "")
	if h2.sid(topicKey{testUser, "game-theory"}) == sessionIDFor("game-theory") {
		t.Fatal("with LEGACY_THREADS_USER unset the old session was still handed out")
	}
}

// 🔴 User A can never read, write to, stop or listen in on user B's chat thread.
func TestChatThreadsArePerUser(t *testing.T) {
	f := newFakeOpencode(t)
	_, srv := testApp(t, f, time.Minute)
	legacy := sessionIDFor("game-theory")
	sB := userSessionID(testUserB, "game-theory")
	f.mu.Lock()
	f.sessions[legacy], f.sessions[sB] = true, true
	f.messages[legacy] = []map[string]any{userMsg("msg_l1", "x", "Q-legacy", "", ""), agentMsg("msg_l2", map[string]any{"type": "text", "text": "A-legacy"})}
	f.messages[sB] = []map[string]any{userMsg("msg_b1", "x", "Q-bee", "", ""), agentMsg("msg_b2", map[string]any{"type": "text", "text": "A-bee"})}
	f.mu.Unlock()

	// Reading: each user sees only their own thread; the pre-accounts thread is the owner's.
	if th := threadAs(t, srv.URL, testUser, "game-theory"); len(th.Turns) != 1 || th.Turns[0].Question != "Q-legacy" {
		t.Fatalf("legacy owner's thread = %+v", th.Turns)
	}
	if th := threadAs(t, srv.URL, testUserB, "game-theory"); len(th.Turns) != 1 || th.Turns[0].Question != "Q-bee" {
		t.Fatalf("B's thread = %+v", th.Turns)
	}
	if th := threadAs(t, srv.URL, testUserC, "game-theory"); len(th.Turns) != 0 {
		t.Fatalf("C sees someone else's thread: %+v", th.Turns)
	}

	// Listening: C's stream gets nothing of B's run; B's does.
	sb := openStreamAs(t, testUserB, srv.URL, "game-theory")
	sc := openStreamAs(t, testUserC, srv.URL, "game-theory")
	if ev := sb.next(t); ev.Type != "hello" {
		t.Fatalf("B first event %+v", ev)
	}
	if ev := sc.next(t); ev.Type != "hello" {
		t.Fatalf("C first event %+v", ev)
	}

	// Writing: B's question goes to B's session, not the topic's shared one.
	if r, body := postJSONAs(t, testUserB, srv.URL+"/api/chat", richRequest("game-theory")); r.StatusCode != http.StatusAccepted {
		t.Fatalf("B chat = %d %s", r.StatusCode, body)
	}
	if ps := f.Prompts(); len(ps) != 1 || ps[0].Session != sB {
		t.Fatalf("B's prompt went to %v, want %s", ps, sB)
	}
	// One run per USER and topic: C is not blocked by B's run on the same topic.
	if r, body := postJSONAs(t, testUserC, srv.URL+"/api/chat", richRequest("game-theory")); r.StatusCode != http.StatusAccepted {
		t.Fatalf("C blocked by B's run: %d %s", r.StatusCode, body)
	}
	f.push("session.text.delta", map[string]any{"sessionID": sB, "delta": "for-B-only"})
	for {
		ev := sb.next(t)
		if ev.Type == "delta" {
			if ev.Text != "for-B-only" {
				t.Fatalf("B delta %+v", ev)
			}
			break
		}
	}
	for done := false; !done; {
		select {
		case ev := <-sc.events:
			if ev.Type == "delta" {
				t.Fatalf("C received B's answer: %+v", ev)
			}
		case <-time.After(300 * time.Millisecond):
			done = true
		}
	}

	// Stopping: C's stop interrupts C's session only.
	if r, body := postJSONAs(t, testUserC, srv.URL+"/api/stop", map[string]string{"slug": "game-theory"}); r.StatusCode != 200 {
		t.Fatalf("C stop = %d %s", r.StatusCode, body)
	}
	if got := f.Interrupts(); len(got) != 1 || got[0] != userSessionID(testUserC, "game-theory") {
		t.Fatalf("C's stop interrupted %v, want only C's session", got)
	}
}
