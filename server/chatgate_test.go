package main

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"strconv"
	"strings"
	"sync"
	"testing"
	"time"
)

// fakeAdmin is GoTrue's GET /admin/users: it checks the caller's service_role token like GoTrue does
// (HS256 with the shared secret) and pages its user list.
type fakeAdmin struct {
	mu    sync.Mutex
	users []string
	down  bool
	calls int
}

func (f *fakeAdmin) serve(t *testing.T) *httptest.Server {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		f.mu.Lock()
		defer f.mu.Unlock()
		f.calls++
		if f.down {
			w.WriteHeader(http.StatusBadGateway)
			return
		}
		tok := strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer ")
		parts := strings.Split(tok, ".")
		mac := hmac.New(sha256.New, []byte(testSecret))
		mac.Write([]byte(parts[0] + "." + parts[min(1, len(parts)-1)]))
		sig, _ := base64.RawURLEncoding.DecodeString(parts[len(parts)-1])
		var c struct {
			Role string  `json:"role"`
			Exp  float64 `json:"exp"`
		}
		pb, _ := base64.RawURLEncoding.DecodeString(parts[min(1, len(parts)-1)])
		_ = json.Unmarshal(pb, &c)
		if r.URL.Path != "/admin/users" || len(parts) != 3 || !hmac.Equal(sig, mac.Sum(nil)) || c.Role != "service_role" || float64(time.Now().Unix()) >= c.Exp {
			w.WriteHeader(http.StatusUnauthorized)
			return
		}
		page, _ := strconv.Atoi(r.URL.Query().Get("page"))
		per, _ := strconv.Atoi(r.URL.Query().Get("per_page"))
		from, to := (page-1)*per, page*per
		var out []map[string]string
		for i := from; i < to && i < len(f.users); i++ {
			out = append(out, map[string]string{"id": f.users[i]})
		}
		_ = json.NewEncoder(w).Encode(map[string]any{"users": out, "aud": "authenticated"})
	}))
	t.Cleanup(srv.Close)
	return srv
}

func (f *fakeAdmin) set(users ...string) {
	f.mu.Lock()
	f.users = users
	f.mu.Unlock()
}

func gatedApp(t *testing.T, admin *httptest.Server, allowed string) (*app, *httptest.Server, *fakeOpencode) {
	f := newFakeOpencode(t)
	a, srv := testApp(t, f, time.Minute)
	a.gate = newChatGate(parseAllowedUsers(allowed), goTrueUserLister(admin.URL, testSecret))
	a.gate.Check(context.Background())
	return a, srv, f
}

func health(t *testing.T, base, user string) map[string]any {
	req, _ := http.NewRequest(http.MethodGet, base+"/api/health", nil)
	req.Header.Set("Authorization", "Bearer "+tokenFor(t, user))
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	var h map[string]any
	_ = json.NewDecoder(resp.Body).Decode(&h)
	return h
}

// 🔴 The fail-safe: a SECOND GoTrue account (not in CHAT_ALLOWED_USERS) turns chat off for everyone,
// because the shared agent could read the first user's threads. Removing it turns chat back on.
func TestChatClosesWhenGoTrueHasAnUnlistedUser(t *testing.T) {
	adm := &fakeAdmin{}
	adm.set(testUser)
	srvAdmin := adm.serve(t)
	a, srv, f := gatedApp(t, srvAdmin, testUser)
	if h := health(t, srv.URL, testUser); h["chat"] != true {
		t.Fatalf("one allowed user: health = %v, want chat:true", h)
	}
	if r, body := postJSONAs(t, testUser, srv.URL+"/api/chat", richRequest("game-theory")); r.StatusCode != http.StatusAccepted {
		t.Fatalf("allowed user's chat = %d %s", r.StatusCode, body)
	}

	adm.set(testUser, testUserB) // someone adds an account
	a.gate.Check(context.Background())
	h := health(t, srv.URL, testUser)
	if h["chat"] != false || !strings.Contains(fmt.Sprint(h["chatDisabled"]), "not in CHAT_ALLOWED_USERS") {
		t.Fatalf("two users, one listed: health = %v, want chat:false with the reason", h)
	}
	for _, user := range []string{testUser, testUserB} {
		r, body := postJSONAs(t, user, srv.URL+"/api/chat", richRequest("neuroplasticity"))
		if r.StatusCode != http.StatusServiceUnavailable || !strings.Contains(body, "chat is disabled") {
			t.Errorf("chat as %s with an unlisted user present = %d %s, want 503", user, r.StatusCode, body)
		}
		req, _ := http.NewRequest(http.MethodGet, srv.URL+"/api/threads?slug=game-theory", nil)
		req.Header.Set("Authorization", "Bearer "+tokenFor(t, user))
		resp, err := http.DefaultClient.Do(req)
		if err != nil {
			t.Fatal(err)
		}
		io.Copy(io.Discard, resp.Body)
		resp.Body.Close()
		if resp.StatusCode != http.StatusServiceUnavailable {
			t.Errorf("threads as %s with the gate closed = %d, want 503", user, resp.StatusCode)
		}
	}
	if n := len(f.Prompts()); n != 1 {
		t.Errorf("%d prompts reached the agent, want only the one sent while the gate was open", n)
	}

	adm.set(testUser)
	a.gate.Check(context.Background())
	if h := health(t, srv.URL, testUser); h["chat"] != true {
		t.Fatalf("back to one allowed user: health = %v", h)
	}
}

func TestChatGateFailsClosed(t *testing.T) {
	adm := &fakeAdmin{}
	adm.set(testUser)
	srvAdmin := adm.serve(t)

	g := newChatGate(parseAllowedUsers(""), goTrueUserLister(srvAdmin.URL, testSecret))
	g.Check(context.Background())
	if ok, why := g.Permits(testUser); ok || !strings.Contains(why, "CHAT_ALLOWED_USERS is empty") {
		t.Errorf("empty allow-list: permits=%v (%s)", ok, why)
	}
	g = newChatGate(parseAllowedUsers(testUser), nil)
	g.Check(context.Background())
	if ok, why := g.Permits(testUser); ok || !strings.Contains(why, "cannot be listed") {
		t.Errorf("no GoTrue configured: permits=%v (%s)", ok, why)
	}
	adm.mu.Lock()
	adm.down = true
	adm.mu.Unlock()
	g = newChatGate(parseAllowedUsers(testUser), goTrueUserLister(srvAdmin.URL, testSecret))
	g.Check(context.Background())
	if ok, why := g.Permits(testUser); ok || !strings.Contains(why, "could not list") {
		t.Errorf("GoTrue down: permits=%v (%s)", ok, why)
	}
	// A wrong secret is refused by GoTrue: closed, not open.
	adm.mu.Lock()
	adm.down = false
	adm.mu.Unlock()
	g = newChatGate(parseAllowedUsers(testUser), goTrueUserLister(srvAdmin.URL, "not-the-secret-0123456789abcdef0123456789"))
	g.Check(context.Background())
	if ok, _ := g.Permits(testUser); ok {
		t.Error("a lister GoTrue refused (401) opened the gate")
	}
	var nilGate *chatGate
	if ok, _ := nilGate.Permits(testUser); ok || nilGate.Open() {
		t.Error("a nil gate permits")
	}
}

// Users beyond the first page are seen too: a 101st account must close the gate.
func TestChatGateListsEveryPage(t *testing.T) {
	adm := &fakeAdmin{}
	users := []string{testUser}
	for i := 0; i < 100; i++ {
		users = append(users, fmt.Sprintf("%08d-0000-4000-8000-000000000000", i))
	}
	allowed := strings.Join(users[:100], ",") // all but the last, on page 2
	adm.set(users...)
	g := newChatGate(parseAllowedUsers(allowed), goTrueUserLister(adm.serve(t).URL, testSecret))
	g.Check(context.Background())
	if ok, why := g.Permits(testUser); ok || !strings.Contains(why, users[100]) {
		t.Fatalf("an unlisted user on page 2: permits=%v (%s)", ok, why)
	}
}
