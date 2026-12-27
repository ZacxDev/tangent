package main

import (
	"bytes"
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/http/httptest"
	"sort"
	"strings"
	"testing"
	"time"
)

var hs256 = map[string]any{"alg": "HS256", "typ": "JWT"}

func claimsWith(user string, edit func(map[string]any)) map[string]any {
	c := goTrueClaims(user)
	if edit != nil {
		edit(c)
	}
	return c
}

// One case per check, each expecting THAT check's error: a token refused for the wrong reason does
// not prove the check works.
func TestJWTVerification(t *testing.T) {
	v := testVerifier()
	vIss := newJWTVerifier(testSecret, "authenticated", "http://127.0.0.1:8815/auth/v1")
	cases := []struct {
		name  string
		v     *jwtVerifier
		token string
		want  error
	}{
		{"valid", v, signJWT(testSecret, hs256, goTrueClaims(testUser)), nil},
		{"valid with issuer checked", vIss, signJWT(testSecret, hs256, goTrueClaims(testUser)), nil},
		{"aud as an array containing it", v, signJWT(testSecret, hs256, claimsWith(testUser, func(c map[string]any) { c["aud"] = []string{"other", "authenticated"} })), nil},
		{"expired", v, signJWT(testSecret, hs256, claimsWith(testUser, func(c map[string]any) { c["exp"] = time.Now().Add(-time.Second).Unix() })), errTokenExpired},
		{"no exp", v, signJWT(testSecret, hs256, claimsWith(testUser, func(c map[string]any) { delete(c, "exp") })), errTokenExpired},
		{"wrong signature", v, signJWT("some-other-secret-0123456789abcdef0123456789", hs256, goTrueClaims(testUser)), errTokenSignature},
		{"wrong audience", v, signJWT(testSecret, hs256, claimsWith(testUser, func(c map[string]any) { c["aud"] = "anon" })), errTokenAudience},
		{"no audience (a service_role token)", v, signJWT(testSecret, hs256, map[string]any{"role": "service_role", "exp": time.Now().Add(time.Minute).Unix()}), errTokenAudience},
		{"wrong issuer", vIss, signJWT(testSecret, hs256, claimsWith(testUser, func(c map[string]any) { c["iss"] = "https://evil.example/auth/v1" })), errTokenIssuer},
		{"sub is not a uuid", v, signJWT(testSecret, hs256, claimsWith("../../etc/passwd-0000-0000-0000-000000000000", nil)), errTokenSubject},
		{"alg none", v, signJWT(testSecret, map[string]any{"alg": "none"}, goTrueClaims(testUser)), errTokenAlg},
		{"alg RS256", v, signJWT(testSecret, map[string]any{"alg": "RS256"}, goTrueClaims(testUser)), errTokenAlg},
		{"two parts", v, "a.b", errTokenMalformed},
		{"garbage", v, "not-a-token", errTokenMalformed},
	}
	for _, c := range cases {
		u, err := c.v.Verify(c.token)
		if !errors.Is(err, c.want) {
			t.Errorf("%s: err=%v, want %v", c.name, err, c.want)
			continue
		}
		if c.want == nil && u.ID != testUser {
			t.Errorf("%s: user %q, want %q", c.name, u.ID, testUser)
		}
	}
	// Tampering with the payload of a valid token breaks the signature.
	good := signJWT(testSecret, hs256, goTrueClaims(testUser))
	parts := strings.Split(good, ".")
	forged := signJWT(testSecret, hs256, goTrueClaims(testUserB))
	if _, err := v.Verify(parts[0] + "." + strings.Split(forged, ".")[1] + "." + parts[2]); !errors.Is(err, errTokenSignature) {
		t.Errorf("payload swapped under a valid signature: err=%v", err)
	}
}

// apiLedger is EVERY /api pattern the router serves, with a request that, signed in, is NOT a 401.
// 🔴 The test below reads the patterns back from the real mux: a route added to buildMux without an
// entry here fails it, and so does an entry whose route was removed. The ledger is the coverage.
var apiLedger = map[string]struct {
	method, path, body string
	header             map[string]string
}{
	"/api/health":                             {http.MethodGet, "/api/health", "", nil},
	"/api/chat":                               {http.MethodPost, "/api/chat", `{}`, map[string]string{"X-RH-Chat": "1", "Content-Type": "application/json"}},
	"/api/stop":                               {http.MethodPost, "/api/stop", `{"slug":"game-theory"}`, map[string]string{"X-RH-Chat": "1", "Content-Type": "application/json"}},
	"/api/stt":                                {http.MethodPost, "/api/stt", ``, map[string]string{"X-RH-Chat": "1"}},
	"/api/threads":                            {http.MethodGet, "/api/threads?slug=game-theory", "", nil},
	"/api/stream":                             {http.MethodGet, "/api/stream?slug=game-theory", "", nil},
	"/api/studio":                             {http.MethodGet, "/api/studio", "", nil},
	"/api/studio/cancel":                      {http.MethodPost, "/api/studio/cancel", `{}`, map[string]string{"X-RH-Chat": "1", "Content-Type": "application/json"}},
	"/api/progress":                           {http.MethodGet, "/api/progress", "", nil},
	"/api/modules":                            {http.MethodGet, "/api/modules", "", nil},
	"/api/modules/":                           {http.MethodGet, "/api/modules/some-module/report", "", nil},
	"GET /api/modules/{slug}/export":          {http.MethodGet, "/api/modules/some-module/export", "", nil},
	"POST /api/books/resolve":                 {http.MethodPost, "/api/books/resolve", `{}`, map[string]string{"X-RH-Chat": "1", "Content-Type": "application/json"}},
	"POST /api/books":                         {http.MethodPost, "/api/books", `{}`, map[string]string{"X-RH-Chat": "1", "Content-Type": "application/json"}},
	"GET /api/books/{id}":                     {http.MethodGet, "/api/books/00000000-0000-4000-8000-000000000000", "", nil},
	"GET /api/books":                          {http.MethodGet, "/api/books?topic=game-theory", "", nil},
	"GET /api/books/discover":                 {http.MethodGet, "/api/books/discover?topic=game-theory", "", nil},
	"GET /api/books/{id}/gaps":                {http.MethodGet, "/api/books/00000000-0000-4000-8000-000000000000/gaps", "", nil},
	"GET /api/books/{id}/judge":               {http.MethodGet, "/api/books/00000000-0000-4000-8000-000000000000/judge", "", nil},
	"POST /api/books/{id}/judge":              {http.MethodPost, "/api/books/00000000-0000-4000-8000-000000000000/judge", `{}`, map[string]string{"X-RH-Chat": "1", "Content-Type": "application/json"}},
	"GET /api/books/candidates":               {http.MethodGet, "/api/books/candidates", "", nil},
	"POST /api/books/candidates/{id}/dismiss": {http.MethodPost, "/api/books/candidates/00000000-0000-4000-8000-000000000000/dismiss", `{}`, map[string]string{"X-RH-Chat": "1", "Content-Type": "application/json"}},
	"POST /api/books/candidates/{id}/build":   {http.MethodPost, "/api/books/candidates/00000000-0000-4000-8000-000000000000/build", `{}`, map[string]string{"X-RH-Chat": "1", "Content-Type": "application/json"}},
	"POST /api/books/{id}/build":              {http.MethodPost, "/api/books/00000000-0000-4000-8000-000000000000/build", `{"section_ids":[]}`, map[string]string{"X-RH-Chat": "1", "Content-Type": "application/json"}},
	"GET /api/ground/claims":                  {http.MethodGet, "/api/ground/claims", "", nil},
	"POST /api/ground/review":                 {http.MethodPost, "/api/ground/review", `{}`, map[string]string{"X-RH-Chat": "1", "Content-Type": "application/json"}},
	"/api/":                                   {http.MethodGet, "/api/model/default", "", nil},
	"/api":                                    {http.MethodGet, "/api", "", nil},
}

func TestEveryAPIRouteRequiresAGoTrueToken(t *testing.T) {
	f := newFakeOpencode(t)
	a, _ := testApp(t, f, time.Minute)
	m := a.buildMux()
	var apiPatterns []string
	for _, p := range m.patterns {
		// "/api" ANYWHERE: a pattern may carry a method or host ("GET /api/x", "h/api/x").
		if strings.Contains(p, "/api") {
			apiPatterns = append(apiPatterns, p)
			if !m.authed[p] {
				t.Errorf("%s is registered without requireUser", p)
			}
		}
	}
	sort.Strings(apiPatterns)
	var ledger []string
	for p := range apiLedger {
		ledger = append(ledger, p)
	}
	sort.Strings(ledger)
	if strings.Join(apiPatterns, " ") != strings.Join(ledger, " ") {
		t.Fatalf("the router's /api patterns changed without the auth ledger:\n router %v\n ledger %v", apiPatterns, ledger)
	}
	if len(apiPatterns) < 11 {
		t.Fatalf("only %d /api patterns read back from the mux", len(apiPatterns))
	}

	srv := httptest.NewServer(a.routes())
	defer srv.Close()
	bad := map[string]string{
		"missing":         "",
		"expired":         signJWT(testSecret, hs256, claimsWith(testUser, func(c map[string]any) { c["exp"] = time.Now().Add(-time.Minute).Unix() })),
		"wrong signature": signJWT("some-other-secret-0123456789abcdef0123456789", hs256, goTrueClaims(testUser)),
		"wrong audience":  signJWT(testSecret, hs256, claimsWith(testUser, func(c map[string]any) { c["aud"] = "anon" })),
	}
	wantReason := map[string]string{
		"missing": errTokenMissing.Error(), "expired": errTokenExpired.Error(),
		"wrong signature": errTokenSignature.Error(), "wrong audience": errTokenAudience.Error(),
	}
	do := func(pattern, token string) (int, string) {
		c := apiLedger[pattern]
		req, _ := http.NewRequest(c.method, srv.URL+c.path, strings.NewReader(c.body))
		for k, v := range c.header {
			req.Header.Set(k, v)
		}
		if token != "" {
			req.Header.Set("Authorization", "Bearer "+token)
		}
		client := &http.Client{Timeout: 2 * time.Second}
		resp, err := client.Do(req)
		if err != nil {
			t.Fatalf("%s %s: %v", c.method, c.path, err)
		}
		defer resp.Body.Close()
		// The stream never ends: read a little, not to EOF.
		buf := make([]byte, 512)
		n, _ := io.ReadAtLeast(resp.Body, buf, 1)
		return resp.StatusCode, string(buf[:n])
	}
	for _, p := range apiPatterns {
		for name, tok := range bad {
			code, body := do(p, tok)
			if code != http.StatusUnauthorized {
				t.Errorf("%s with a %s token = %d, want 401", p, name, code)
				continue
			}
			var e struct{ Reason string }
			_ = json.Unmarshal([]byte(body), &e)
			if e.Reason != wantReason[name] {
				t.Errorf("%s with a %s token: refused for %q, want %q", p, name, e.Reason, wantReason[name])
			}
		}
		// Positive control: the same request signed in gets past the gate.
		if code, body := do(p, tokenFor(t, testUser)); code == http.StatusUnauthorized {
			t.Errorf("%s with a VALID token = 401 %s", p, body)
		}
	}
	if n := len(f.Prompts()); n != 0 {
		t.Errorf("%d prompt(s) reached the agent from unauthenticated or signed-in empty requests", n)
	}
}

func TestHealthzNeedsNoTokenButSaysNothing(t *testing.T) {
	a := &app{cfg: config{StaticDir: t.TempDir()}, stt: newSTTProxy("", ""), auth: testVerifier()}
	srv := httptest.NewServer(a.routes())
	defer srv.Close()
	resp, err := http.Get(srv.URL + "/healthz")
	if err != nil {
		t.Fatal(err)
	}
	b, _ := io.ReadAll(resp.Body)
	resp.Body.Close()
	if resp.StatusCode != http.StatusNoContent || len(b) != 0 {
		t.Fatalf("/healthz = %d %q", resp.StatusCode, b)
	}
}

func TestNoVerifierMeansNoAPI(t *testing.T) {
	a := &app{cfg: config{StaticDir: t.TempDir()}, stt: newSTTProxy("", "")}
	srv := httptest.NewServer(a.routes())
	defer srv.Close()
	req, _ := http.NewRequest(http.MethodGet, srv.URL+"/api/health", nil)
	req.Header.Set("Authorization", "Bearer "+tokenFor(t, testUser))
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	resp.Body.Close()
	if resp.StatusCode != http.StatusServiceUnavailable {
		t.Fatalf("no verifier configured: /api/health = %d, want 503", resp.StatusCode)
	}
}

// ---------------------------------------------------------------- the GoTrue proxy

type fakeGoTrue struct {
	srv  *httptest.Server
	seen []string // "METHOD /path?query" as GoTrue received it
	hdr  []http.Header
}

func newFakeGoTrue(t *testing.T) *fakeGoTrue {
	g := &fakeGoTrue{}
	g.srv = httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		g.seen = append(g.seen, r.Method+" "+r.URL.RequestURI())
		g.hdr = append(g.hdr, r.Header.Clone())
		http.SetCookie(w, &http.Cookie{Name: "gotrue", Value: "x"})
		w.Header().Set("Content-Type", "application/json")
		io.WriteString(w, `{"ok":true}`)
	}))
	t.Cleanup(g.srv.Close)
	return g
}

func proxyApp(t *testing.T, g *fakeGoTrue) *httptest.Server {
	p, err := newGoTrueProxy(g.srv.URL)
	if err != nil {
		t.Fatal(err)
	}
	a := &app{cfg: config{StaticDir: t.TempDir()}, stt: newSTTProxy("", ""), auth: testVerifier(), gotrue: p}
	srv := httptest.NewServer(a.routes())
	t.Cleanup(srv.Close)
	return srv
}

func rawRequest(t *testing.T, srv *httptest.Server, method, rawPath string, hdr map[string]string) int {
	t.Helper()
	req, _ := http.NewRequest(method, srv.URL+"/", bytes.NewReader([]byte(`{}`)))
	req.URL.Opaque = rawPath // send the path exactly as written, unnormalised by the client
	req.Header.Set("Content-Type", "application/json")
	for k, v := range hdr {
		req.Header.Set(k, v)
	}
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	resp.Body.Close()
	return resp.StatusCode
}

func TestGoTrueProxyForwardsOnlyTheUserFacingEndpoints(t *testing.T) {
	g := newFakeGoTrue(t)
	srv := proxyApp(t, g)
	allowed := []struct{ method, path, upstream string }{
		{"POST", "/auth/v1/token?grant_type=password", "POST /token?grant_type=password"},
		{"POST", "/auth/v1/token?grant_type=refresh_token", "POST /token?grant_type=refresh_token"},
		{"POST", "/auth/v1/logout", "POST /logout"},
		{"GET", "/auth/v1/user", "GET /user"},
		{"PUT", "/auth/v1/user", "PUT /user"},
		{"POST", "/auth/v1/recover", "POST /recover"},
		{"POST", "/auth/v1/verify", "POST /verify"},
		{"POST", "/auth/v1/magiclink", "POST /magiclink"},
		{"POST", "/auth/v1/otp", "POST /otp"},
		{"GET", "/auth/v1/health", "GET /health"},
	}
	for _, c := range allowed {
		g.seen = nil
		if code := rawRequest(t, srv, c.method, c.path, map[string]string{"Cookie": "sso_session=SECRET"}); code != 200 {
			t.Errorf("%s %s = %d, want it forwarded", c.method, c.path, code)
			continue
		}
		if len(g.seen) != 1 || g.seen[0] != c.upstream {
			t.Errorf("%s %s reached GoTrue as %v, want %q", c.method, c.path, g.seen, c.upstream)
		}
		if ck := g.hdr[len(g.hdr)-1].Get("Cookie"); ck != "" {
			t.Errorf("%s %s forwarded the browser's cookies to GoTrue: %q", c.method, c.path, ck)
		}
	}
	// GoTrue's Set-Cookie never reaches the browser.
	req, _ := http.NewRequest(http.MethodGet, srv.URL+"/auth/v1/health", nil)
	resp, _ := http.DefaultClient.Do(req)
	resp.Body.Close()
	if sc := resp.Header.Get("Set-Cookie"); sc != "" {
		t.Errorf("GoTrue's Set-Cookie passed through: %q", sc)
	}
}

func TestGoTrueProxyBlocksAdminAndEverythingElse(t *testing.T) {
	g := newFakeGoTrue(t)
	srv := proxyApp(t, g)
	blocked := []struct{ method, path string }{
		{"GET", "/auth/v1/admin/users"},
		{"POST", "/auth/v1/admin/users"},
		{"DELETE", "/auth/v1/admin/users/" + testUser},
		{"GET", "/auth/v1/admin"},
		{"POST", "/auth/v1/admin/generate_link"},
		{"GET", "/auth/v1/token/../admin/users"},
		{"GET", "/auth/v1//admin/users"},
		{"GET", "/auth/v1/%61dmin/users"},
		{"GET", "/auth/v1/user/../admin/users"},
		{"GET", "/auth/v1/ADMIN/users"},
		{"POST", "/auth/v1/signup"},
		{"POST", "/auth/v1/invite"},
		{"GET", "/auth/v1/authorize?provider=github"},
		{"GET", "/auth/v1/callback"},
		{"GET", "/auth/v1/settings"},
		{"GET", "/auth/v1/verify?token=x&type=magiclink"},
		{"GET", "/auth/v1/token?grant_type=password"},
		{"POST", "/auth/v1/token?grant_type=pkce"},
		{"POST", "/auth/v1/token"},
		{"DELETE", "/auth/v1/user"},
		{"POST", "/auth/v1/"},
	}
	for _, c := range blocked {
		code := rawRequest(t, srv, c.method, c.path, map[string]string{"Authorization": "Bearer " + tokenFor(t, testUser)})
		if code == 200 {
			t.Errorf("%s %s was forwarded (200), want it blocked", c.method, c.path)
		}
	}
	if len(g.seen) != 0 {
		t.Fatalf("blocked requests reached GoTrue: %v", g.seen)
	}
}
