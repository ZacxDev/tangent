package main

import (
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

// SITE_URL is the deployment's public origin. It is the only place a hostname enters the app:
// the LLM proxy's OpenRouter attribution header and the absolute og:image URL in index.html.

func TestParseSiteURL(t *testing.T) {
	ok := map[string]string{
		"":                          "",
		"https://tangent.example":   "https://tangent.example",
		"https://tangent.example/":  "https://tangent.example",
		"http://127.0.0.1:8080":     "http://127.0.0.1:8080",
		"https://example.org/learn": "https://example.org/learn",
	}
	for in, want := range ok {
		got, err := parseSiteURL(in)
		if err != nil || got != want {
			t.Errorf("parseSiteURL(%q) = %q, %v; want %q", in, got, err, want)
		}
	}
	for _, bad := range []string{"tangent.example", "ftp://tangent.example", "https://", "https://x.example/?q=1", "https://x.example/#f", `https://x.example/"><script>`} {
		if got, err := parseSiteURL(bad); err == nil {
			t.Errorf("parseSiteURL(%q) = %q, nil; want an error", bad, got)
		}
	}
}

// llmReferer runs one proxied call and returns the HTTP-Referer the upstream saw (and whether it was sent).
func llmReferer(t *testing.T, siteURL string) (string, bool) {
	t.Helper()
	var got []string
	up := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		got = r.Header.Values("HTTP-Referer")
		w.Header().Set("Content-Type", "application/json")
		io.WriteString(w, `{"choices":[]}`)
	}))
	defer up.Close()
	srv := httptest.NewServer(newLLMProxy(up.URL, "k", "tok", "m", siteURL))
	defer srv.Close()
	req, _ := http.NewRequest(http.MethodPost, srv.URL+"/llm/v1/chat/completions", strings.NewReader(`{"messages":[]}`))
	req.Header.Set("Authorization", "Bearer tok")
	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	resp.Body.Close()
	if resp.StatusCode != 200 {
		t.Fatalf("proxied call = %d", resp.StatusCode)
	}
	if len(got) == 0 {
		return "", false
	}
	return strings.Join(got, ","), true
}

func TestLLMProxyRefererFromSiteURL(t *testing.T) {
	if got, sent := llmReferer(t, "https://tangent.example"); !sent || got != "https://tangent.example/" {
		t.Errorf("SITE_URL set: HTTP-Referer = %q (sent=%v), want %q", got, sent, "https://tangent.example/")
	}
	// A second, different origin: the header follows the config, it is not a constant.
	if got, sent := llmReferer(t, "https://other.example/sub"); !sent || got != "https://other.example/sub/" {
		t.Errorf("SITE_URL with a path: HTTP-Referer = %q (sent=%v), want %q", got, sent, "https://other.example/sub/")
	}
	if got, sent := llmReferer(t, ""); sent {
		t.Errorf("SITE_URL unset: HTTP-Referer = %q, want no header at all", got)
	}
}

const ogIndex = `<!doctype html><html><head>
<meta property="og:image" content="/assets/icons/og-image.png" />
<meta property="og:title" content="Tangent" />
</head><body><img src="/assets/icons/favicon.svg"></body></html>`

func ogApp(t *testing.T, siteURL string) http.Handler {
	t.Helper()
	dir := t.TempDir()
	if err := os.WriteFile(filepath.Join(dir, "index.html"), []byte(ogIndex), 0o644); err != nil {
		t.Fatal(err)
	}
	a := &app{cfg: config{StaticDir: dir, SiteURL: siteURL}, stt: newSTTProxy("http://127.0.0.1:1", "tok"), auth: testVerifier(), gate: openTestGate(t)}
	return a.routes()
}

func getPage(t *testing.T, h http.Handler, method, path string) (int, http.Header, string) {
	t.Helper()
	rec := httptest.NewRecorder()
	h.ServeHTTP(rec, httptest.NewRequest(method, path, nil))
	return rec.Code, rec.Header(), rec.Body.String()
}

func TestIndexOGImageAbsoluteFromSiteURL(t *testing.T) {
	h := ogApp(t, "https://tangent.example")
	code, hdr, body := getPage(t, h, http.MethodGet, "/")
	if code != 200 {
		t.Fatalf("GET / = %d", code)
	}
	if !strings.Contains(body, `<meta property="og:image" content="https://tangent.example/assets/icons/og-image.png" />`) {
		t.Fatalf("og:image not made absolute from SITE_URL:\n%s", body)
	}
	// Only og:image is rewritten: other root-relative URLs stay same-origin.
	if !strings.Contains(body, `<img src="/assets/icons/favicon.svg">`) {
		t.Errorf("a non-OG URL was rewritten:\n%s", body)
	}
	if ct := hdr.Get("Content-Type"); !strings.HasPrefix(ct, "text/html") {
		t.Errorf("Content-Type = %q, want text/html", ct)
	}
	if cc := hdr.Get("Cache-Control"); cc != "no-cache" {
		t.Errorf("Cache-Control = %q, want no-cache (as for every other html)", cc)
	}
	if csp := hdr.Get("Content-Security-Policy"); csp == "" {
		t.Error("the rewritten page lost the security headers")
	}
	// HEAD answers like GET without a body.
	if code, _, body := getPage(t, h, http.MethodHead, "/"); code != 200 || body != "" {
		t.Errorf("HEAD / = %d with %d body bytes", code, len(body))
	}
	// /index.html still redirects to / (FileServer's canonicalisation), so the rewrite has one entry point.
	if code, hdr, _ := getPage(t, h, http.MethodGet, "/index.html"); code != http.StatusMovedPermanently || hdr.Get("Location") != "./" {
		t.Errorf("GET /index.html = %d Location=%q, want 301 to ./", code, hdr.Get("Location"))
	}
}

func TestIndexOGImageUntouchedWithoutSiteURL(t *testing.T) {
	code, _, body := getPage(t, ogApp(t, ""), http.MethodGet, "/")
	if code != 200 || body != ogIndex {
		t.Fatalf("SITE_URL unset: GET / = %d, body changed:\n%s", code, body)
	}
}

// The real index.html ships a ROOT-RELATIVE og:image, so a fork serves no one else's hostname
// and the server's rewrite has something to match.
func TestShippedIndexOGImageIsRelative(t *testing.T) {
	raw, err := os.ReadFile(filepath.Join("..", "index.html"))
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(string(raw), `<meta property="og:image" content="/assets/icons/og-image.png" />`) {
		t.Fatal(`index.html must carry <meta property="og:image" content="/assets/icons/og-image.png" /> (root-relative; SITE_URL makes it absolute)`)
	}
	a := &app{cfg: config{StaticDir: "..", SiteURL: "https://tangent.example"}, stt: newSTTProxy("http://127.0.0.1:1", "tok"), auth: testVerifier(), gate: openTestGate(t)}
	_, _, body := getPage(t, a.routes(), http.MethodGet, "/")
	if !strings.Contains(body, `content="https://tangent.example/assets/icons/og-image.png"`) {
		t.Fatal("the shipped index.html's og:image is not rewritten by SITE_URL")
	}
}
