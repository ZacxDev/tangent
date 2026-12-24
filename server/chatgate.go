package main

// 🔴 The chat agent is NOT isolated per user. Every thread lives in ONE opencode database on one
// volume, the agent runs arbitrary shell as the same uid as `opencode serve`, and opencode v2.3.2's
// `serve` keeps OPENCODE_SERVER_PASSWORD in its own environment (it deletes it only in stdio mode;
// there is no password-file option) — readable through /proc by anything the agent runs. So an
// agent turn can read every thread on the server. Accepted while the app has ONE user (operator
// decision 2026-12-12); this gate makes that assumption FAIL SAFE instead of silent:
//
//   CHAT_ALLOWED_USERS  comma-separated GoTrue user ids that may use the chat.
//   The gate lists EVERY GoTrue user (admin API, a 60 s service_role token minted from
//   GOTRUE_JWT_SECRET) at startup and every gateRecheck. If any user exists who is not on the list
//   — or the list is empty, or GoTrue cannot be listed — chat is DISABLED for everyone (/api/health
//   says chat:false; every chat route answers 503 with the reason) until the next check passes.
//   Adding a second account therefore turns chat off instead of exposing the first user's threads.
//   Progress sync is unaffected (it IS per user).

import (
	"context"
	"encoding/json"
	"fmt"
	"log"
	"net/http"
	"net/url"
	"strings"
	"sync"
	"time"
)

const gateRecheck = 5 * time.Minute

type userLister func(ctx context.Context) ([]string, error)

type chatGate struct {
	allowed map[string]bool
	list    userLister

	mu     sync.Mutex
	open   bool
	reason string
}

func parseAllowedUsers(s string) map[string]bool {
	out := map[string]bool{}
	for _, id := range strings.Split(s, ",") {
		if id = strings.ToLower(strings.TrimSpace(id)); id != "" {
			out[id] = true
		}
	}
	return out
}

func newChatGate(allowed map[string]bool, list userLister) *chatGate {
	return &chatGate{allowed: allowed, list: list, reason: "the chat user check has not run yet"}
}

func (g *chatGate) set(open bool, reason string) {
	g.mu.Lock()
	changed := g.open != open || g.reason != reason
	g.open, g.reason = open, reason
	g.mu.Unlock()
	if changed {
		if open {
			log.Printf("chat gate: OPEN (%s)", reason)
		} else {
			log.Printf("chat gate: CLOSED — %s", reason)
		}
	}
}

// Check lists GoTrue's users and opens the gate only if every one of them is allowed.
func (g *chatGate) Check(ctx context.Context) {
	if len(g.allowed) == 0 {
		g.set(false, "CHAT_ALLOWED_USERS is empty")
		return
	}
	if g.list == nil {
		g.set(false, "GoTrue's users cannot be listed (GOTRUE_URL or GOTRUE_JWT_SECRET unset)")
		return
	}
	ids, err := g.list(ctx)
	if err != nil {
		g.set(false, "could not list GoTrue's users: "+err.Error())
		return
	}
	var extra []string
	for _, id := range ids {
		if !g.allowed[strings.ToLower(id)] {
			extra = append(extra, id)
		}
	}
	if len(extra) > 0 {
		g.set(false, fmt.Sprintf("GoTrue has %d user(s) not in CHAT_ALLOWED_USERS (%s): the agent is shared, so their threads would not be private", len(extra), strings.Join(extra, ", ")))
		return
	}
	g.set(true, fmt.Sprintf("%d GoTrue user(s), all in CHAT_ALLOWED_USERS", len(ids)))
}

func (g *chatGate) Run(ctx context.Context) {
	g.Check(ctx)
	tick := time.NewTicker(gateRecheck)
	defer tick.Stop()
	for {
		select {
		case <-ctx.Done():
			return
		case <-tick.C:
			g.Check(ctx)
		}
	}
}

// Permits: the gate is open AND this user is on the list. A nil gate permits nobody.
func (g *chatGate) Permits(user string) (bool, string) {
	if g == nil {
		return false, "chat user check not configured"
	}
	g.mu.Lock()
	defer g.mu.Unlock()
	if !g.open {
		return false, g.reason
	}
	if !g.allowed[strings.ToLower(user)] {
		return false, "this account is not in CHAT_ALLOWED_USERS"
	}
	return true, ""
}

func (g *chatGate) Open() bool {
	if g == nil {
		return false
	}
	g.mu.Lock()
	defer g.mu.Unlock()
	return g.open
}

// requireChatUser wraps the chat routes (inside requireUser).
func (a *app) requireChatUser(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if ok, why := a.gate.Permits(userFrom(r).ID); !ok {
			writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "chat is disabled: " + why})
			return
		}
		next(w, r)
	}
}

// goTrueUserLister pages through GET /admin/users on GoTrue directly (never through the app's
// proxy, which refuses /admin).
func goTrueUserLister(base, secret string) userLister {
	client := &http.Client{Timeout: 10 * time.Second}
	base = strings.TrimRight(base, "/")
	return func(ctx context.Context) ([]string, error) {
		var ids []string
		const perPage = 100
		for page := 1; page <= 50; page++ {
			now := time.Now().Unix()
			tok := signHS256(secret, map[string]any{"role": "service_role", "iat": now, "exp": now + 60})
			q := url.Values{"page": {fmt.Sprint(page)}, "per_page": {fmt.Sprint(perPage)}}
			req, err := http.NewRequestWithContext(ctx, http.MethodGet, base+"/admin/users?"+q.Encode(), nil)
			if err != nil {
				return nil, err
			}
			req.Header.Set("Authorization", "Bearer "+tok)
			resp, err := client.Do(req)
			if err != nil {
				return nil, err
			}
			var body struct {
				Users []struct {
					ID string `json:"id"`
				} `json:"users"`
			}
			err = json.NewDecoder(resp.Body).Decode(&body)
			resp.Body.Close()
			if resp.StatusCode != http.StatusOK {
				return nil, fmt.Errorf("GoTrue GET /admin/users: HTTP %d", resp.StatusCode)
			}
			if err != nil {
				return nil, fmt.Errorf("GoTrue GET /admin/users: %w", err)
			}
			for _, u := range body.Users {
				ids = append(ids, u.ID)
			}
			if len(body.Users) < perPage {
				return ids, nil
			}
		}
		return nil, fmt.Errorf("GoTrue lists more than %d users", 50*perPage)
	}
}
