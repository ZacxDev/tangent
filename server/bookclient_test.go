package main

import (
	"context"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/netip"
	"strings"
	"sync"
	"testing"
	"time"
)

// bookFakeClock: the client's now/sleep, so spacing and the breaker's hour run instantly.
type bookFakeClock struct {
	mu sync.Mutex
	t  time.Time
}

func newBookFakeClock() *bookFakeClock {
	return &bookFakeClock{t: time.Date(2026, 12, 26, 12, 0, 0, 0, time.UTC)}
}

func (c *bookFakeClock) Now() time.Time { c.mu.Lock(); defer c.mu.Unlock(); return c.t }
func (c *bookFakeClock) Advance(d time.Duration) {
	c.mu.Lock()
	c.t = c.t.Add(d)
	c.mu.Unlock()
}

// fakeBookNet is a RoundTripper standing in for the internet: handlers by exact URL, every request
// recorded (URL + headers). An unknown URL is a test failure, never a network call.
type fakeBookNet struct {
	t        *testing.T
	mu       sync.Mutex
	handlers map[string]func(*http.Request) *http.Response
	calls    []*http.Request
	times    []time.Time
	clock    *bookFakeClock
}

func newFakeBookNet(t *testing.T, clock *bookFakeClock) *fakeBookNet {
	return &fakeBookNet{t: t, handlers: map[string]func(*http.Request) *http.Response{}, clock: clock}
}

func (f *fakeBookNet) RoundTrip(r *http.Request) (*http.Response, error) {
	f.mu.Lock()
	f.calls = append(f.calls, r)
	if f.clock != nil {
		f.times = append(f.times, f.clock.Now())
	}
	h, ok := f.handlers[r.URL.String()]
	f.mu.Unlock()
	if !ok {
		f.t.Errorf("unexpected request to %s", r.URL)
		return nil, fmt.Errorf("no fake for %s", r.URL)
	}
	resp := h(r)
	if resp == nil {
		return nil, errors.New("connection reset (fake)")
	}
	resp.Request = r
	return resp, nil
}

func (f *fakeBookNet) count(prefix string) int {
	f.mu.Lock()
	defer f.mu.Unlock()
	n := 0
	for _, c := range f.calls {
		if strings.HasPrefix(c.URL.String(), prefix) {
			n++
		}
	}
	return n
}

func fakeResp(status int, ctype, body string, hdr ...string) *http.Response {
	h := http.Header{"Content-Type": {ctype}}
	for i := 0; i+1 < len(hdr); i += 2 {
		h.Set(hdr[i], hdr[i+1])
	}
	return &http.Response{StatusCode: status, Header: h, Body: io.NopCloser(strings.NewReader(body)), ContentLength: int64(len(body))}
}

func (f *fakeBookNet) serve(u string, status int, ctype, body string, hdr ...string) {
	f.handlers[u] = func(*http.Request) *http.Response { return fakeResp(status, ctype, body, hdr...) }
}

func testBookClient(t *testing.T, plainSRU bool) (*bookClient, *fakeBookNet, *bookFakeClock) {
	clock := newBookFakeClock()
	net := newFakeBookNet(t, clock)
	c := newBookClientWith(net, plainSRU)
	c.now = clock.Now
	c.sleep = func(_ context.Context, d time.Duration) error { clock.Advance(d); return nil }
	return c, net, clock
}

// 🔴 The host allowlist: anything off it (host, scheme, port, credentials, the opt-in SRU host) is
// refused BEFORE the transport is called; allowlisted URLs reach it.
func TestBookClientHostAllowlist(t *testing.T) {
	c, net, _ := testBookClient(t, false)
	refused := []string{
		"https://evil.example/x",
		"https://openlibrary.org.evil.example/x",
		"https://evil.example/openlibrary.org",
		"http://openlibrary.org/isbn/1.json",          // https-only host over http
		"https://openlibrary.org:8443/isbn/1.json",    // wrong port
		"https://user:pw@openlibrary.org/isbn/1.json", // credentials
		"http://lx2.loc.gov:210/lcdb?x=1",             // plain-HTTP SRU: off by default
		"https://lx2.loc.gov/lcdb?x=1",                // lx2 is only allowed as http:210
		"https://127.0.0.1/x", "https://localhost/x", "https://10.0.0.1/x",
		"https://catdir.loc.gov:80/catdir/toc/x.html",
		"ftp://openlibrary.org/x",
	}
	for _, u := range refused {
		if _, err := c.Get(context.Background(), u, ""); err == nil {
			t.Errorf("%s: allowed, want refused", u)
		}
	}
	if n := len(net.calls); n != 0 {
		t.Fatalf("%d refused URLs reached the transport", n)
	}
	for _, u := range []string{"https://openlibrary.org/a", "https://lccn.loc.gov/1/marcxml", "https://catdir.loc.gov/catdir/toc/a.html",
		"https://api.crossref.org/works?x=1", "https://query.wikidata.org/sparql?q=1", "https://OpenLibrary.org:443/b"} {
		net.serve(u, 200, "application/json", "{}")
		if strings.Contains(u, "OpenLibrary") {
			net.serve("https://OpenLibrary.org:443/b", 200, "application/json", "{}")
		}
		if r, err := c.Get(context.Background(), u, ""); err != nil || r.Status != 200 {
			t.Errorf("%s: refused (%v), want fetched", u, err)
		}
	}
	// With BOOK_LOC_SRU_HTTP=1, exactly http://lx2.loc.gov:210 opens up.
	c2, net2, _ := testBookClient(t, true)
	net2.serve("http://lx2.loc.gov:210/lcdb?x=1", 200, "text/xml", "<r/>")
	if _, err := c2.Get(context.Background(), "http://lx2.loc.gov:210/lcdb?x=1", ""); err != nil {
		t.Errorf("plain SRU with the flag on: %v", err)
	}
	for _, u := range []string{"http://lx2.loc.gov/lcdb?x=1", "http://lx2.loc.gov:211/lcdb", "http://openlibrary.org:210/x", "https://lx2.loc.gov:210/lcdb"} {
		if _, err := c2.Get(context.Background(), u, ""); err == nil {
			t.Errorf("flag on, %s: allowed, want refused", u)
		}
	}
}

// A redirect off the allowlist (or to http) is refused, and never requested.
func TestBookClientRedirectStaysOnAllowlist(t *testing.T) {
	c, net, _ := testBookClient(t, false)
	for i, loc := range []string{"https://evil.example/x", "http://openlibrary.org/x", "https://169.254.169.254/latest/meta-data", "https://openlibrary.org:444/x"} {
		u := fmt.Sprintf("https://openlibrary.org/isbn/%d.json", i)
		net.serve(u, 302, "text/html", "", "Location", loc)
		if _, err := c.Get(context.Background(), u, ""); err == nil || !strings.Contains(err.Error(), "refused redirect") {
			t.Errorf("redirect to %s: err = %v, want a refused redirect", loc, err)
		}
	}
	if len(net.calls) != 4 {
		t.Fatalf("%d requests, want 4 (no redirect target requested)", len(net.calls))
	}
	// An allowlisted redirect (Open Library's /isbn/ -> /books/) is followed.
	net.serve("https://openlibrary.org/isbn/9.json", 302, "text/html", "", "Location", "/books/OL1M.json")
	net.serve("https://openlibrary.org/books/OL1M.json", 200, "application/json", `{"key":"/books/OL1M"}`)
	r, err := c.Get(context.Background(), "https://openlibrary.org/isbn/9.json", "")
	if err != nil || r.FinalURL != "https://openlibrary.org/books/OL1M.json" || r.URL != "https://openlibrary.org/isbn/9.json" {
		t.Fatalf("allowlisted redirect: %+v %v", r, err)
	}
}

// 🔴 Operator decision Q3: the ONLY identification is the anonymous literal, on every request and
// every redirect hop; no From header, no contact.
func TestBookClientAnonymousUserAgent(t *testing.T) {
	if bookClientUA != "Tangent-book-client/1" {
		t.Fatalf("User-Agent changed to %q: operator decision Q3 is a generic anonymous UA (no contact)", bookClientUA)
	}
	c, net, _ := testBookClient(t, false)
	net.serve("https://openlibrary.org/isbn/9.json", 302, "text/html", "", "Location", "https://openlibrary.org/books/OL1M.json")
	net.serve("https://openlibrary.org/books/OL1M.json", 200, "application/json", `{}`)
	net.serve("https://lccn.loc.gov/1/marcxml", 200, "application/xml", `<record/>`)
	net.serve("https://api.crossref.org/works?x=1", 200, "application/json", `{}`)
	for _, u := range []string{"https://openlibrary.org/isbn/9.json", "https://lccn.loc.gov/1/marcxml", "https://api.crossref.org/works?x=1"} {
		if _, err := c.Get(context.Background(), u, "application/json"); err != nil {
			t.Fatal(err)
		}
	}
	if len(net.calls) != 4 {
		t.Fatalf("%d requests, want 4 (incl. the redirect hop)", len(net.calls))
	}
	for _, r := range net.calls {
		if ua := r.Header.Get("User-Agent"); ua != "Tangent-book-client/1" {
			t.Errorf("%s: User-Agent %q", r.URL, ua)
		}
		for _, h := range []string{"From", "Referer", "Cookie", "Authorization", "Mailto"} {
			if r.Header.Get(h) != "" {
				t.Errorf("%s: sent %s header %q", r.URL, h, r.Header.Get(h))
			}
		}
		if strings.Contains(r.URL.RawQuery, "mailto") {
			t.Errorf("%s: mailto in the query", r.URL)
		}
	}
}

// 🔴 Closing check (design §7 P1): LoC's "No Connections Available" page trips the breaker, and NO
// second LoC call follows within the hour — on any LoC host — while other catalogues still work.
func TestLoCBreakerNoConnectionsPage(t *testing.T) {
	c, net, clock := testBookClient(t, false)
	net.serve("https://lccn.loc.gov/2008297795/marcxml", 200, "text/html",
		`<html><head><title>LCCN Permalink</title></head><body><h1>No Connections Available</h1><p>Please try again later.</p></body></html>`)
	net.serve("https://catdir.loc.gov/catdir/toc/fy0804/2008297795.html", 200, "text/html", `<pre>1. A 1</pre>`)
	net.serve("https://lccn.loc.gov/2006049224/marcxml", 200, "application/xml", `<record/>`)
	net.serve("https://openlibrary.org/works/OL1W.json", 200, "application/json", `{}`)
	if _, err := c.Get(context.Background(), "https://lccn.loc.gov/2008297795/marcxml", ""); err != nil {
		t.Fatalf("first call: %v (the page itself is a response)", err)
	}
	if open, until, _ := c.LoCBreaker(); !open || !until.Equal(clock.Now().Add(time.Hour)) {
		t.Fatalf("breaker open=%v until %v, want open for 1 h", open, until)
	}
	start := clock.Now()
	for _, step := range []time.Duration{0, time.Minute, 30 * time.Minute, 28*time.Minute + 59*time.Second} {
		clock.Advance(step)
		for _, u := range []string{"https://lccn.loc.gov/2008297795/marcxml", "https://catdir.loc.gov/catdir/toc/fy0804/2008297795.html", "https://lccn.loc.gov/2006049224/marcxml"} {
			if _, err := c.Get(context.Background(), u, ""); !errors.Is(err, errLoCBreakerOpen) {
				t.Fatalf("+%s %s: err = %v, want the breaker", clock.Now().Sub(start), u, err)
			}
		}
	}
	if n := net.count("https://lccn.loc.gov") + net.count("https://catdir.loc.gov"); n != 1 {
		t.Fatalf("%d LoC requests within the hour, want exactly 1", n)
	}
	if _, err := c.Get(context.Background(), "https://openlibrary.org/works/OL1W.json", ""); err != nil {
		t.Fatalf("Open Library while LoC is paused: %v", err)
	}
	clock.Advance(2 * time.Second) // now 1 h + 1 s after the trip
	if _, err := c.Get(context.Background(), "https://lccn.loc.gov/2006049224/marcxml", ""); err != nil {
		t.Fatalf("after the hour: %v", err)
	}
	if n := net.count("https://lccn.loc.gov"); n != 2 {
		t.Fatalf("%d LoC requests, want 2 (one after the cooldown)", n)
	}
}

// Every other bad LoC outcome trips it too: a non-200 (the 520 and 503 measured on www.loc.gov) or a
// transport failure.
func TestLoCBreakerNon200AndFailure(t *testing.T) {
	for name, h := range map[string]func(*http.Request) *http.Response{
		"520":     func(*http.Request) *http.Response { return fakeResp(520, "text/html", "origin error") },
		"503":     func(*http.Request) *http.Response { return fakeResp(503, "text/html", "Service-Unavailable") },
		"404":     func(*http.Request) *http.Response { return fakeResp(404, "text/html", "System Error 404") },
		"failure": func(*http.Request) *http.Response { return nil },
	} {
		c, net, _ := testBookClient(t, false)
		net.handlers["https://www.loc.gov/item/1/?fo=json"] = h
		net.serve("https://id.loc.gov/x", 200, "application/json", "{}")
		_, _ = c.Get(context.Background(), "https://www.loc.gov/item/1/?fo=json", "")
		if _, err := c.Get(context.Background(), "https://id.loc.gov/x", ""); !errors.Is(err, errLoCBreakerOpen) {
			t.Errorf("%s: next LoC call err = %v, want the breaker", name, err)
		}
		if n := len(net.calls); n != 1 {
			t.Errorf("%s: %d requests, want 1", name, n)
		}
	}
	// A clean 200 does not trip it.
	c, net, _ := testBookClient(t, false)
	net.serve("https://lccn.loc.gov/1/marcxml", 200, "application/xml", "<record/>")
	for i := 0; i < 3; i++ {
		if _, err := c.Get(context.Background(), "https://lccn.loc.gov/1/marcxml", ""); err != nil {
			t.Fatalf("clean 200 #%d: %v", i, err)
		}
	}
}

// Spacing: LoC 6 s apart (<= 10/min), Open Library and Crossref 1 s; a 429's Retry-After pushes the
// group's next slot out (no retry loop: the 429 is returned).
func TestBookClientSpacing(t *testing.T) {
	c, net, _ := testBookClient(t, false)
	for i := 0; i < 3; i++ {
		net.serve(fmt.Sprintf("https://lccn.loc.gov/%d/marcxml", i), 200, "application/xml", "<record/>")
		net.serve(fmt.Sprintf("https://openlibrary.org/%d", i), 200, "application/json", "{}")
	}
	net.serve("https://api.crossref.org/a", 429, "application/json", "{}", "Retry-After", "30")
	net.serve("https://api.crossref.org/b", 200, "application/json", "{}")
	for i := 0; i < 3; i++ {
		if _, err := c.Get(context.Background(), fmt.Sprintf("https://lccn.loc.gov/%d/marcxml", i), ""); err != nil {
			t.Fatal(err)
		}
	}
	gap := func(a, b int) time.Duration { return net.times[b].Sub(net.times[a]) }
	if gap(0, 1) < 6*time.Second || gap(1, 2) < 6*time.Second {
		t.Fatalf("LoC gaps %v, %v; want >= 6 s", gap(0, 1), gap(1, 2))
	}
	r, err := c.Get(context.Background(), "https://api.crossref.org/a", "")
	if err != nil || r.Status != 429 {
		t.Fatalf("429: %v %v", r, err)
	}
	if _, err := c.Get(context.Background(), "https://api.crossref.org/b", ""); err != nil {
		t.Fatal(err)
	}
	if g := gap(3, 4); g < 30*time.Second {
		t.Fatalf("after a 429 with Retry-After: 30 the next Crossref call came %v later", g)
	}
	if net.count("https://api.crossref.org/a") != 1 {
		t.Fatal("a 429 was retried")
	}
}

// The real transport: the agent fetcher's dial-time checks still apply (an allowlisted NAME that
// resolves to a private address is refused at dial), and only 443 (+210 with the flag) is dialled.
func TestBookClientDialChecks(t *testing.T) {
	for _, c := range []struct {
		ap    string
		sru   bool
		allow bool
	}{
		{"93.184.216.34:443", false, true}, {"93.184.216.34:210", false, false}, {"93.184.216.34:210", true, true},
		{"93.184.216.34:80", true, false}, {"10.0.0.1:443", false, false}, {"127.0.0.1:443", true, false},
		{"169.254.169.254:443", false, false}, {"[::ffff:10.0.0.1]:443", false, false},
	} {
		err := bookCheckAddr(c.sru)(netip.MustParseAddrPort(c.ap))
		if (err == nil) != c.allow {
			t.Errorf("bookCheckAddr(sru=%v)(%s) = %v, want allowed=%v", c.sru, c.ap, err, c.allow)
		}
	}
	f := &sourceFetcher{check: bookCheckAddr(false), timeout: time.Second, lookup: func(context.Context, string) ([]netip.Addr, error) {
		return []netip.Addr{netip.MustParseAddr("10.0.0.7")}, nil
	}}
	c := newBookClientWith(bookTransport(f, nil), false)
	_, err := c.Get(context.Background(), "https://openlibrary.org/isbn/9780465005642.json", "")
	if err == nil || !strings.Contains(err.Error(), "not a public internet address") {
		t.Fatalf("openlibrary.org resolving to 10.0.0.7: err = %v, want refused at dial", err)
	}
}
