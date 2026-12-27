package main

// Regression tests for the PR #8 audit (fix/accounts-audit). Each is red on 1f8ba02.

import (
	"context"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"reflect"
	"strings"
	"testing"
	"time"
)

// ---------------------------------------------------------------- fix 1: client clocks

// A device whose clock is a year ahead resets its progress. The server must not store that future
// reset: if it did, every topic explored afterwards (by any device, at the real time) would be
// dropped by the merge, for a year.
func TestAFutureResetCannotWipeLaterProgress(t *testing.T) {
	_, srv, _ := storeApp(t)
	now := time.Now().UnixMilli()
	yearAhead := now + 365*24*3600*1000
	if code, _, raw := progressReq(t, srv, http.MethodPut, testUser, fmt.Sprintf(`{"exploredResetAt":%d}`, yearAhead)); code != 200 {
		t.Fatalf("PUT future reset = %d %s", code, raw)
	}
	// Stamp the explore from the clock AFTER the reset was stored: the server clamps the reset to its own
	// now at PUT time, so `now+1000` loses to it whenever setup + the first PUT take over a second (it
	// flaked under suite load at 2.5 s).
	_, d, raw := progressReq(t, srv, http.MethodPut, testUser, fmt.Sprintf(`{"explored":{"game-theory":%d}}`, time.Now().UnixMilli()+1000))
	if _, ok := d.Explored["game-theory"]; !ok {
		t.Fatalf("a topic explored after a future-stamped reset was dropped: %s", raw)
	}
	if d.ExploredResetAt > time.Now().UnixMilli() {
		t.Fatalf("stored exploredResetAt %d is in the server's future", d.ExploredResetAt)
	}
}

// The fast device's OWN order must survive the clamp: it explores a topic, then resets (both
// stamped a year ahead). Its reset must still remove that explore — so an explored time may be no
// later than the bound a reset gets (server-now), not now+skew.
func TestAFastDevicesResetStillRemovesItsOwnEarlierExplore(t *testing.T) {
	_, srv, _ := storeApp(t)
	ahead := time.Now().Add(365 * 24 * time.Hour).UnixMilli()
	if code, _, raw := progressReq(t, srv, http.MethodPut, testUser, fmt.Sprintf(`{"explored":{"game-theory":%d}}`, ahead)); code != 200 {
		t.Fatalf("PUT explore = %d %s", code, raw)
	}
	time.Sleep(5 * time.Millisecond)
	_, d, raw := progressReq(t, srv, http.MethodPut, testUser, fmt.Sprintf(`{"exploredResetAt":%d}`, ahead+60000))
	if len(d.Explored) != 0 {
		t.Fatalf("the device's reset did not remove its own earlier explore: %s", raw)
	}
}

func TestFutureTimestampsAreClampedToServerTime(t *testing.T) {
	_, srv, _ := storeApp(t)
	far := time.Now().Add(1000 * time.Hour).UnixMilli()
	body := fmt.Sprintf(`{"explored":{"game-theory":%d},"tutor":{"game-theory":{"checks":{"lesson:payoff":{"rating":"clear","streak":1,"reviewedAt":%d,"dueAt":%d}}}},"narration":{"prefs":{"rate":2},"updatedAt":%d}}`, far, far, far, far)
	code, d, raw := progressReq(t, srv, http.MethodPut, testUser, body)
	if code != 200 {
		t.Fatalf("PUT = %d %s", code, raw)
	}
	limit := time.Now().Add(maxClockSkew).UnixMilli()
	if d.Explored["game-theory"] > limit {
		t.Errorf("explored time %d not clamped (limit %d)", d.Explored["game-theory"], limit)
	}
	var rec struct{ ReviewedAt int64 }
	var checks map[string]json.RawMessage
	_ = json.Unmarshal(d.Tutor["game-theory"]["checks"], &checks)
	_ = json.Unmarshal(checks["lesson:payoff"], &rec)
	if rec.ReviewedAt == 0 || rec.ReviewedAt > limit {
		t.Errorf("reviewedAt %d not clamped (limit %d)", rec.ReviewedAt, limit)
	}
	if d.Narration == nil || d.Narration.UpdatedAt > limit {
		t.Errorf("narration updatedAt not clamped: %+v", d.Narration)
	}
}

// ---------------------------------------------------------------- fix 2: route ledger

// The router type must not EMBED *http.ServeMux: an embedded mux promotes Handle/HandleFunc, which
// register a route outside the ledger (and outside requireUser).
func TestRouteMuxDoesNotExposeServeMux(t *testing.T) {
	typ := reflect.TypeOf(routeMux{})
	for i := 0; i < typ.NumField(); i++ {
		f := typ.Field(i)
		if f.Anonymous {
			t.Errorf("routeMux embeds %s: its methods register routes the ledger never sees", f.Type)
		}
	}
	if _, ok := reflect.TypeOf(&routeMux{}).MethodByName("HandleFunc"); ok {
		t.Error("routeMux has a HandleFunc method: a route could bypass apiRoute")
	}
}

// Behavioural probe through the REAL routes(): every one of these, with no token, is a 401. Whatever
// registered them (or failed to), an unauthenticated request never gets past the gate.
func TestAPIPathsProbeWithoutToken(t *testing.T) {
	f := newFakeOpencode(t)
	a, _ := testApp(t, f, time.Minute)
	ts := httptest.NewServer(a.routes())
	t.Cleanup(ts.Close)
	srv := ts.URL
	paths := []string{
		"/api", "/api/", "/api/x", "/api/x/y", "/api/health", "/api/health/", "/api/chat", "/api/stop", "/api/stt",
		"/api/threads", "/api/threads?slug=game-theory", "/api/stream?slug=game-theory", "/api/progress",
		"/api/model/default", "/api//health", "/api/./health", "/api/progress/../health", "/api/%2e%2e/health",
		"/api/modules", "/api/modules/", "/api/modules/some-module", "/api/modules/some-module/report", "/api/modules/some-module/export", "/api/modules/../progress",
		"/api/studio", "/api/studio/", "/api/studio/cancel",
		"/api/books", "/api/books/", "/api/books/resolve", "/api/books/00000000-0000-4000-8000-000000000000", "/api/books/../progress",
	}
	for _, p := range paths {
		for _, m := range []string{http.MethodGet, http.MethodPost, http.MethodPut, http.MethodDelete} {
			req, _ := http.NewRequest(m, srv+"/", strings.NewReader(`{}`))
			req.URL.Opaque = p
			req.Header.Set("Content-Type", "application/json")
			req.Header.Set("X-RH-Chat", "1")
			client := &http.Client{Timeout: 2 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
			resp, err := client.Do(req)
			if err != nil {
				t.Errorf("%s %s: %v", m, p, err)
				continue
			}
			resp.Body.Close()
			switch {
			case resp.StatusCode == http.StatusUnauthorized:
			case resp.StatusCode == http.StatusMovedPermanently || resp.StatusCode == http.StatusTemporaryRedirect:
				// The mux cleaning a path: the request was not served, it is sent to the clean path,
				// which is probed in its own right.
				if loc := resp.Header.Get("Location"); !strings.Contains(loc, "/api") {
					t.Errorf("%s %s redirected outside /api: %s", m, p, loc)
				}
			default:
				t.Errorf("%s %s without a token = %d, want 401", m, p, resp.StatusCode)
			}
		}
	}
}

// ---------------------------------------------------------------- fix 3: grant_type

func TestTokenGrantIsCheckedWhereGoTrueReadsIt(t *testing.T) {
	g := newFakeGoTrue(t)
	srv := proxyApp(t, g)
	send := func(q, ctype, body string) int {
		req, _ := http.NewRequest(http.MethodPost, srv.URL+"/auth/v1/token"+q, strings.NewReader(body))
		if ctype != "" {
			req.Header.Set("Content-Type", ctype)
		}
		resp, err := http.DefaultClient.Do(req)
		if err != nil {
			t.Fatal(err)
		}
		resp.Body.Close()
		return resp.StatusCode
	}
	cases := []struct{ name, q, ctype, body string }{
		{"form body carrying another grant", "?grant_type=password", "application/x-www-form-urlencoded", "grant_type=pkce&auth_code=x"},
		{"JSON body naming another grant", "?grant_type=password", "application/json", `{"grant_type":"pkce","email":"a@b.c"}`},
		{"no content type", "?grant_type=password", "", `{"email":"a@b.c"}`},
		{"two grant_type values", "?grant_type=password&grant_type=pkce", "application/json", `{"email":"a@b.c"}`},
		{"body is not JSON", "?grant_type=password", "application/json", `grant_type=pkce`},
	}
	for _, c := range cases {
		g.seen = nil
		if code := send(c.q, c.ctype, c.body); code == 200 || len(g.seen) != 0 {
			t.Errorf("%s: %d, reached GoTrue %v (want refused)", c.name, code, g.seen)
		}
	}
	// Positive controls: the two real flows still go through.
	for _, c := range []struct{ q, body string }{
		{"?grant_type=password", `{"email":"a@b.c","password":"x"}`},
		{"?grant_type=refresh_token", `{"refresh_token":"r"}`},
		{"?grant_type=password", `{"grant_type":"password","email":"a@b.c","password":"x"}`},
	} {
		g.seen = nil
		if code := send(c.q, "application/json; charset=utf-8", c.body); code != 200 || len(g.seen) != 1 {
			t.Errorf("%s %s = %d (seen %v), want forwarded", c.q, c.body, code, g.seen)
		}
	}
}

// ---------------------------------------------------------------- fix 4: wedging

// The per-PUT limits do not bound the stored union. A merge that would take the document over a
// limit is refused (413) BEFORE it is written, so the account never wedges into 500s.
func TestAMergeOverTheLimitIsRefusedAndNothingWedges(t *testing.T) {
	_, srv, _ := storeApp(t)
	checks := func(from, n int) string {
		parts := make([]string, 0, n)
		for i := from; i < from+n; i++ {
			parts = append(parts, fmt.Sprintf(`"lesson:%d":{"rating":"clear","streak":1,"reviewedAt":%d,"dueAt":1}`, i, i+1))
		}
		return `{"tutor":{"game-theory":{"checks":{` + strings.Join(parts, ",") + `}}}}`
	}
	if code, _, raw := progressReq(t, srv, http.MethodPut, testUser, checks(0, 3000)); code != 200 {
		t.Fatalf("first 3000 checks = %d %.200s", code, raw)
	}
	code, _, raw := progressReq(t, srv, http.MethodPut, testUser, checks(3000, 3000))
	if code != http.StatusRequestEntityTooLarge || !strings.Contains(raw, "too many checks") {
		t.Fatalf("a PUT taking the account to 6000 checks = %d %.200s, want 413 'too many checks'", code, raw)
	}
	if code, d, raw := progressReq(t, srv, http.MethodGet, testUser, ""); code != 200 || !strings.Contains(string(d.Tutor["game-theory"]["checks"]), `"lesson:2999"`) {
		t.Fatalf("GET after the refused PUT = %d %.200s", code, raw)
	}
	if code, _, raw := progressReq(t, srv, http.MethodPut, testUser, `{"explored":{"game-theory":5}}`); code != 200 {
		t.Fatalf("a small PUT after the refused one = %d %.200s (the account wedged)", code, raw)
	}
}

// A row ALREADY over today's limits (written under older limits) still reads and still accepts a
// write that adds nothing beyond it: stored rows are never re-validated against input limits.
func TestAStoredRowOverTheLimitsStillReads(t *testing.T) {
	store, srv, _ := storeApp(t)
	big := map[string]any{}
	for i := 0; i < maxChecks+500; i++ {
		big[fmt.Sprintf("lesson:%d", i)] = map[string]any{"reviewedAt": i}
	}
	doc, _ := json.Marshal(map[string]any{"explored": map[string]int64{}, "exploredResetAt": 0, "tutor": map[string]any{"game-theory": map[string]any{"checks": big}}, "narration": nil})
	if _, err := store.pool.Exec(context.Background(), `INSERT INTO rh.progress (user_id, doc) VALUES ($1, $2::jsonb)`, testUser, doc); err != nil {
		t.Fatal(err)
	}
	if code, _, raw := progressReq(t, srv, http.MethodGet, testUser, ""); code != 200 {
		t.Fatalf("GET of an over-limit stored row = %d %.200s", code, raw)
	}
	if code, _, raw := progressReq(t, srv, http.MethodPut, testUser, `{}`); code != 200 {
		t.Fatalf("an empty PUT on an over-limit stored row = %d %.200s", code, raw)
	}
}

func TestExploredIsCapped(t *testing.T) {
	_, srv, _ := storeApp(t)
	many := func(from, n int) string {
		parts := []string{}
		for i := from; i < from+n; i++ {
			parts = append(parts, fmt.Sprintf(`"topic-%d":1`, i))
		}
		return `{"explored":{` + strings.Join(parts, ",") + `}}`
	}
	if code, _, raw := progressReq(t, srv, http.MethodPut, testUser, many(0, maxExplored+1)); code != 400 || !strings.Contains(raw, "too many explored topics") {
		t.Fatalf("%d explored in one PUT = %d %.200s, want 400", maxExplored+1, code, raw)
	}
	if code, _, _ := progressReq(t, srv, http.MethodPut, testUser, many(0, maxExplored)); code != 200 {
		t.Fatalf("%d explored = %d, want 200", maxExplored, code)
	}
	if code, _, raw := progressReq(t, srv, http.MethodPut, testUser, many(maxExplored, 1)); code != 413 || !strings.Contains(raw, "too many explored topics") {
		t.Fatalf("one more explored topic over the stored cap = %d %.200s, want 413", code, raw)
	}
}
