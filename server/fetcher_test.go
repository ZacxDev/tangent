package main

import (
	"context"
	"crypto/sha256"
	"crypto/tls"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/http/httptest"
	"net/netip"
	"strconv"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

// The destination policy on its own: every non-public range refused, public addresses on 443 allowed.
func TestFetchPolicyTable(t *testing.T) {
	refused := []string{
		"127.0.0.1:443", "127.8.9.10:443", "[::1]:443", // loopback
		"10.0.0.1:443", "10.255.255.255:443", // 10/8
		"172.16.0.1:443", "172.31.255.254:443", // 172.16/12
		"192.168.0.1:443", "192.168.50.7:443", // 192.168/16
		"100.64.0.1:443", "100.127.255.254:443", // CGNAT 100.64/10
		"169.254.169.254:443", "169.254.0.1:443", // link-local, cloud metadata
		"0.0.0.0:443", "[::]:443", // unspecified
		"224.0.0.1:443", "239.255.255.250:443", "[ff02::1]:443", // multicast
		"255.255.255.255:443", "240.0.0.1:443", // reserved / broadcast
		"[fe80::1]:443", "[fc00::1]:443", "[fd12:3456::1]:443", // v6 link-local, ULA
		"[::ffff:10.0.0.1]:443", "[::ffff:127.0.0.1]:443", "[::ffff:169.254.169.254]:443", // v4-mapped
		"[::ffff:100.64.0.1]:443", "[::ffff:198.18.0.1]:443", "[::ffff:240.0.0.1]:443", // v4-mapped, ranges Go's IsPrivate does not know
		"[64:ff9b::a00:1]:443", "[2002:a00:1::1]:443", // NAT64 / 6to4 embedding 10.0.0.1
		"198.18.0.1:443", "192.0.0.8:443",
		"93.184.216.34:80", "93.184.216.34:8443", // public address, wrong port
	}
	for _, s := range refused {
		if err := defaultCheckAddr(netip.MustParseAddrPort(s)); err == nil {
			t.Errorf("%s: allowed, want refused", s)
		}
	}
	for _, s := range []string{"93.184.216.34:443", "1.1.1.1:443", "[2606:4700:4700::1111]:443", "100.63.255.255:443", "100.128.0.1:443", "172.32.0.1:443", "[::ffff:1.1.1.1]:443"} {
		if err := defaultCheckAddr(netip.MustParseAddrPort(s)); err != nil {
			t.Errorf("%s: refused (%v), want allowed", s, err)
		}
	}
}

// fetchRig: real TLS test servers on loopback, reached through the REAL fetcher (dialer + Control,
// redirects, limits). lookup is a fake resolver; check allows exactly the "public" servers' own
// addresses and applies the production policy to everything else.
type fetchRig struct {
	f       *sourceFetcher
	allowed map[netip.AddrPort]bool
	hosts   map[string][]netip.Addr
}

func newFetchRig(t *testing.T) *fetchRig {
	rg := &fetchRig{allowed: map[netip.AddrPort]bool{}, hosts: map[string][]netip.Addr{}}
	rg.f = newSourceFetcher()
	rg.f.check = func(ap netip.AddrPort) error {
		if rg.allowed[ap] {
			return nil
		}
		return defaultCheckAddr(ap)
	}
	rg.f.lookup = func(_ context.Context, host string) ([]netip.Addr, error) {
		if a, ok := rg.hosts[host]; ok {
			return a, nil
		}
		return nil, fmt.Errorf("no such host %s (test resolver)", host)
	}
	return rg
}

// server starts a TLS server; public = its address passes check. Returns its URL host:port under
// the name "example.com" (the test certificate's name), resolved by the fake resolver.
func (rg *fetchRig) server(t *testing.T, public bool, h http.HandlerFunc) (*httptest.Server, string, *atomic.Int64) {
	var hits atomic.Int64
	srv := httptest.NewTLSServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { hits.Add(1); h(w, r) }))
	t.Cleanup(srv.Close)
	ap := netip.MustParseAddrPort(srv.Listener.Addr().String())
	if public {
		rg.allowed[ap] = true
	}
	pool := srv.Client().Transport.(*http.Transport).TLSClientConfig.RootCAs
	if rg.f.tlsConfig == nil {
		rg.f.tlsConfig = &tls.Config{RootCAs: pool}
	} else {
		rg.f.tlsConfig.RootCAs.AddCert(srv.Certificate())
	}
	return srv, fmt.Sprintf("example.com:%d", ap.Port()), &hits
}

func isFetchErr(err error, want string) bool {
	var fe *fetchError
	return errors.As(err, &fe) && strings.Contains(fe.Error(), want)
}

func TestFetchSSRF(t *testing.T) {
	ctx := context.Background()
	rg := newFetchRig(t)
	rg.hosts["example.com"] = []netip.Addr{netip.MustParseAddr("127.0.0.1")}

	var loops atomic.Int64
	// A private server (loopback, NOT allowed) that must never be reached.
	_, privHost, privHits := rg.server(t, false, func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/plain")
		io.WriteString(w, "internal secret")
	})
	privPort := strings.TrimPrefix(privHost, "example.com:")

	// The public server: serves a page and the redirects.
	_, pubHost, _ := rg.server(t, true, func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/page":
			w.Header().Set("Content-Type", "text/html; charset=utf-8")
			io.WriteString(w, "<html><head><title>T</title></head><body><p>hello</p></body></html>")
		case "/to-private-name":
			http.Redirect(w, r, "https://internal.test:"+privPort+"/", http.StatusFound)
		case "/to-private-ip":
			http.Redirect(w, r, "https://127.0.0.1:"+privPort+"/", http.StatusFound)
		case "/to-metadata":
			http.Redirect(w, r, "https://169.254.169.254/latest/meta-data/", http.StatusFound)
		case "/to-http":
			http.Redirect(w, r, "http://example.com/x", http.StatusFound)
		case "/loop":
			loops.Add(1)
			http.Redirect(w, r, "/loop", http.StatusFound)
		default:
			// /chain/N redirects N times, then serves a page.
			if n, err := strconv.Atoi(strings.TrimPrefix(r.URL.Path, "/chain/")); err == nil {
				if n == 0 {
					w.Header().Set("Content-Type", "text/plain")
					io.WriteString(w, "end of chain")
					return
				}
				http.Redirect(w, r, fmt.Sprintf("/chain/%d", n-1), http.StatusFound)
				return
			}
			http.NotFound(w, r)
		}
	})
	rg.hosts["internal.test"] = []netip.Addr{netip.MustParseAddr("127.0.0.1")}
	rg.hosts["mixed.test"] = []netip.Addr{netip.MustParseAddr("1.1.1.1"), netip.MustParseAddr("10.0.0.5")}
	rg.hosts["metadata.test"] = []netip.Addr{netip.MustParseAddr("169.254.169.254")}
	rg.hosts["cgnat.test"] = []netip.Addr{netip.MustParseAddr("100.64.1.2")}
	rg.hosts["v6local.test"] = []netip.Addr{netip.MustParseAddr("::1")}

	// Positive control: the rig CAN fetch the public server (else every refusal below is vacuous).
	res, err := rg.f.Fetch(ctx, "https://"+pubHost+"/page")
	if err != nil || res.Status != 200 || res.Title != "T" || res.Text != "hello" {
		t.Fatalf("positive control: %+v, %v", res, err)
	}

	cases := []struct{ name, url, want string }{
		{"loopback literal", "https://127.0.0.1:" + privPort + "/", "not a public internet address"},
		{"v6 loopback literal", "https://[::1]:" + privPort + "/", "not a public internet address"},
		{"10/8 literal", "https://10.1.2.3/", "not a public internet address"},
		{"172.16/12 literal", "https://172.16.5.4/", "not a public internet address"},
		{"192.168/16 literal", "https://192.168.1.1/", "not a public internet address"},
		{"CGNAT literal", "https://100.64.0.1/", "non-public range 100.64.0.0/10"},
		{"metadata literal", "https://169.254.169.254/latest/meta-data/", "not a public internet address"},
		{"name resolving to loopback", "https://internal.test:" + privPort + "/", "not a public internet address"},
		{"name resolving to metadata", "https://metadata.test/", "not a public internet address"},
		{"name resolving to CGNAT", "https://cgnat.test/", "non-public range 100.64.0.0/10"},
		{"name resolving to ::1", "https://v6local.test/", "not a public internet address"},
		{"name with one private answer among public ones", "https://mixed.test/", "10.0.0.5"},
		{"redirect public -> private name", "https://" + pubHost + "/to-private-name", "not a public internet address"},
		{"redirect public -> private IP", "https://" + pubHost + "/to-private-ip", "not a public internet address"},
		{"redirect public -> metadata", "https://" + pubHost + "/to-metadata", "not a public internet address"},
		{"redirect to http", "https://" + pubHost + "/to-http", "non-https"},
		{"too many redirects", "https://" + pubHost + "/loop", "more than 5 redirects"},
		{"http scheme", "http://" + pubHost + "/page", "only https://"},
		{"credentials in url", "https://user:pw@" + pubHost + "/page", "credentials"},
	}
	for _, c := range cases {
		res, err := rg.f.Fetch(ctx, c.url)
		if !isFetchErr(err, c.want) {
			t.Errorf("%s: got %+v, %v; want a refusal containing %q", c.name, res, err, c.want)
		}
	}
	// Redirect limit: exactly 5 redirects are followed; a 6th is refused, and the loop stopped there.
	if res, err := rg.f.Fetch(ctx, "https://"+pubHost+"/chain/5"); err != nil || res.Text != "end of chain" {
		t.Errorf("5 redirects: %+v %v", res, err)
	}
	if res, err := rg.f.Fetch(ctx, "https://"+pubHost+"/chain/6"); !isFetchErr(err, "more than 5 redirects") {
		t.Errorf("6 redirects: %+v %v", res, err)
	}
	if n := loops.Load(); n != 6 {
		t.Errorf("redirect loop: %d requests, want 6 (the first + 5 redirects)", n)
	}
	if n := privHits.Load(); n != 0 {
		t.Fatalf("the private server was reached %d times", n)
	}
}

func TestFetchLimitsAndTypes(t *testing.T) {
	ctx := context.Background()
	rg := newFetchRig(t)
	rg.hosts["example.com"] = []netip.Addr{netip.MustParseAddr("127.0.0.1")}
	big := strings.Repeat("a", fetchMaxBody+1)
	exact := strings.Repeat("b", fetchMaxBody)
	_, host, _ := rg.server(t, true, func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/big-chunked": // no Content-Length: the read limit must catch it
			w.Header().Set("Content-Type", "text/plain")
			fl := w.(http.Flusher)
			io.WriteString(w, big[:1000])
			fl.Flush()
			io.WriteString(w, big[1000:])
		case "/big-length":
			w.Header().Set("Content-Type", "text/plain")
			w.Header().Set("Content-Length", fmt.Sprint(len(big)))
			io.WriteString(w, big)
		case "/exact":
			w.Header().Set("Content-Type", "text/plain")
			io.WriteString(w, exact)
		case "/png":
			w.Header().Set("Content-Type", "image/png")
			io.WriteString(w, "\x89PNG")
		case "/json":
			w.Header().Set("Content-Type", "application/json")
			io.WriteString(w, `{"a":1}`)
		case "/pdf":
			w.Header().Set("Content-Type", "application/pdf")
			io.WriteString(w, "%PDF-1.4 fake")
		case "/slow":
			time.Sleep(600 * time.Millisecond)
			w.Header().Set("Content-Type", "text/plain")
			io.WriteString(w, "late")
		case "/html":
			w.Header().Set("Content-Type", "text/html; charset=utf-8")
			io.WriteString(w, `<html><head><title> The  Title </title><style>p{color:red}</style><script>var secret="x";</script></head>
<body><nav>Menu <a href="/">Home</a></nav><p>First&nbsp;para  with
   spaces &amp; an entity.</p><script>alert(1)</script><noscript>enable js</noscript><div>Second <b>bold</b> line</div><footer>Copyright</footer></body></html>`)
		case "/latin1":
			w.Header().Set("Content-Type", "text/plain; charset=iso-8859-1")
			w.Write([]byte("caf\xe9"))
		case "/404":
			http.NotFound(w, r)
		}
	})
	base := "https://" + host
	for _, c := range []struct{ path, want string }{
		{"/big-chunked", "larger than 2097152 bytes"},
		{"/big-length", "is 2097153 bytes"},
		{"/png", `"image/png"`},
		{"/json", `"application/json"`},
	} {
		if res, err := rg.f.Fetch(ctx, base+c.path); !isFetchErr(err, c.want) {
			t.Errorf("%s: got %+v, %v; want refusal %q", c.path, res, err, c.want)
		}
	}
	if res, err := rg.f.Fetch(ctx, base+"/exact"); err != nil || !res.Truncated || len(res.Text) != sourceTextCap || res.SHA256 != sha256Hex(exact) {
		t.Errorf("exactly 2 MB is accepted (text stored up to the cap, sha of the whole body): %v", err)
	}
	res, err := rg.f.Fetch(ctx, base+"/pdf")
	if err != nil || res.Status != 200 || res.TextAvailable || res.Text != "" || len(res.SHA256) != 64 {
		t.Errorf("pdf: %+v, %v (want stored by sha, no text)", res, err)
	}
	res, err = rg.f.Fetch(ctx, base+"/html#frag")
	if err != nil {
		t.Fatal(err)
	}
	if res.Title != "The Title" || res.Text != "First para with spaces & an entity.\nSecond bold line" || res.URL != base+"/html" {
		t.Errorf("html extraction: title %q text %q url %q", res.Title, res.Text, res.URL)
	}
	if strings.Contains(res.Text, "secret") || strings.Contains(res.Text, "alert") || strings.Contains(res.Text, "color") || strings.Contains(res.Text, "enable js") || strings.Contains(res.Text, "Menu") || strings.Contains(res.Text, "Copyright") {
		t.Errorf("script/style/noscript leaked into text: %q", res.Text)
	}
	if res, err := rg.f.Fetch(ctx, base+"/latin1"); err != nil || res.Text != "café" {
		t.Errorf("latin-1 decode: %+v %v", res, err)
	}
	if res, err := rg.f.Fetch(ctx, base+"/404"); err != nil || res.Status != 404 || res.Text != "" {
		t.Errorf("404 is a result, not an error: %+v %v", res, err)
	}
	rg.f.timeout = 200 * time.Millisecond
	if res, err := rg.f.Fetch(ctx, base+"/slow"); !isFetchErr(err, "timed out") {
		t.Errorf("slow: %+v %v, want timeout", res, err)
	}
}

func TestFetchTextCap(t *testing.T) {
	rg := newFetchRig(t)
	rg.hosts["example.com"] = []netip.Addr{netip.MustParseAddr("127.0.0.1")}
	long := strings.Repeat("é", sourceTextCap) // 2 bytes each: twice the cap
	_, host, _ := rg.server(t, true, func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "text/plain; charset=utf-8")
		io.WriteString(w, long)
	})
	res, err := rg.f.Fetch(context.Background(), "https://"+host+"/")
	if err != nil || !res.Truncated || len(res.Text) != sourceTextCap || !strings.HasPrefix(long, res.Text) {
		t.Fatalf("cap: truncated %v len %d err %v", res != nil && res.Truncated, len(res.Text), err)
	}
}

func sha256Hex(s string) string {
	sum := sha256.Sum256([]byte(s))
	return hex.EncodeToString(sum[:])
}
