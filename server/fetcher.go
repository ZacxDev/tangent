package main

// The SSRF-guarded source fetcher behind the agent's fetch_source tool (agenttools.go). The agent
// pod is untrusted (it runs model-written shell steered by the pages it reads), and this fetch
// runs in the WEB pod, which can reach Postgres, GoTrue, the agent and STT. So a URL the agent
// names may only ever reach the public internet:
//
//   - https only, on port 443, no userinfo; redirects (at most 5) must stay https;
//   - every address a host resolves to is checked, and the dialer's Control re-checks the exact
//     address of every connection it opens (each redirect hop dials anew: keep-alives are off), so
//     a private target is refused whether it arrives as a literal IP, a DNS answer, a DNS answer
//     that changes between check and connect (rebinding) or a redirect;
//   - refused: loopback, RFC 1918 / ULA private, link-local (incl. 169.254.169.254), CGNAT
//     100.64/10, unspecified, multicast, broadcast and the other special-purpose ranges below,
//     for IPv4, IPv6 and IPv4 embedded in IPv6 (mapped, NAT64, 6to4);
//   - no proxy from the environment (a proxy would make the dialer check the proxy, not the target);
//   - 15 s for the whole exchange, at most 2 MB of body, and only text/html, text/plain and
//     application/pdf.
//
// HTML is reduced to text (script/style/... dropped, whitespace collapsed). PDF text is NOT
// extracted: no PDF parser is among this module's dependencies, so a PDF is stored by sha256 with
// no text, and claims cannot quote it (the tool says so).

import (
	"context"
	"crypto/sha256"
	"crypto/tls"
	"encoding/hex"
	"errors"
	"fmt"
	"io"
	"mime"
	"net"
	"net/http"
	"net/netip"
	"net/url"
	"strconv"
	"strings"
	"syscall"
	"time"
	"unicode"
	"unicode/utf8"

	"golang.org/x/net/html"
	"golang.org/x/net/html/charset"
)

const (
	fetchTimeout      = 15 * time.Second
	fetchMaxBody      = 2 << 20 // bytes of response body
	fetchMaxRedirects = 5
	fetchMaxURL       = 2048
	sourceTextCap     = 307200 // bytes of extracted text stored (rh.module_sources.text CHECK)
)

var fetchAllowedTypes = map[string]bool{"text/html": true, "text/plain": true, "application/pdf": true}

// fetchError is a refusal or failure the agent should read: Error() is the actionable message.
type fetchError struct{ msg string }

func (e *fetchError) Error() string { return e.msg }

func fetchErrorf(format string, a ...any) error { return &fetchError{fmt.Sprintf(format, a...)} }

// blockedPrefixes: every destination a fetch may not reach. IPv4-mapped IPv6 is unmapped before
// the check; NAT64 and 6to4 are refused whole (they embed an IPv4 address that could be private).
var blockedPrefixes = func() []netip.Prefix {
	var out []netip.Prefix
	for _, s := range []string{
		"0.0.0.0/8",       // "this network", incl. unspecified 0.0.0.0
		"10.0.0.0/8",      // RFC 1918
		"100.64.0.0/10",   // CGNAT
		"127.0.0.0/8",     // loopback
		"169.254.0.0/16",  // link-local (cloud metadata 169.254.169.254)
		"172.16.0.0/12",   // RFC 1918
		"192.0.0.0/24",    // IETF protocol assignments
		"192.0.2.0/24",    // TEST-NET-1
		"192.88.99.0/24",  // 6to4 relay anycast
		"192.168.0.0/16",  // RFC 1918
		"198.18.0.0/15",   // benchmarking
		"198.51.100.0/24", // TEST-NET-2
		"203.0.113.0/24",  // TEST-NET-3
		"224.0.0.0/4",     // multicast
		"240.0.0.0/4",     // reserved, incl. broadcast 255.255.255.255
		"::/128",          // unspecified
		"::1/128",         // loopback
		"::/96",           // IPv4-compatible (deprecated)
		"64:ff9b::/96",    // NAT64
		"64:ff9b:1::/48",  // local-use NAT64
		"100::/64",        // discard
		"2001::/32",       // Teredo
		"2001:db8::/32",   // documentation
		"2002::/16",       // 6to4
		"fc00::/7",        // unique local (private)
		"fe80::/10",       // link-local
		"fec0::/10",       // site-local (deprecated)
		"ff00::/8",        // multicast
	} {
		out = append(out, netip.MustParsePrefix(s))
	}
	return out
}()

// publicAddr reports why ip may not be fetched from, or nil.
func publicAddr(ip netip.Addr) error {
	ip = ip.Unmap()
	if !ip.IsValid() {
		return fetchErrorf("refused: not an IP address")
	}
	if ip.IsLoopback() || ip.IsPrivate() || ip.IsLinkLocalUnicast() || ip.IsLinkLocalMulticast() ||
		ip.IsMulticast() || ip.IsUnspecified() || ip.IsInterfaceLocalMulticast() {
		return fetchErrorf("refused: %s is not a public internet address (private, loopback, link-local, multicast or unspecified)", ip)
	}
	for _, p := range blockedPrefixes {
		if p.Contains(ip) {
			return fetchErrorf("refused: %s is in the non-public range %s", ip, p)
		}
	}
	return nil
}

// defaultCheckAddr is the production destination policy: a public address on port 443.
func defaultCheckAddr(ap netip.AddrPort) error {
	if err := publicAddr(ap.Addr()); err != nil {
		return err
	}
	if ap.Port() != 443 {
		return fetchErrorf("refused: port %d (only https on port 443 is fetched)", ap.Port())
	}
	return nil
}

func defaultLookup(ctx context.Context, host string) ([]netip.Addr, error) {
	return net.DefaultResolver.LookupNetIP(ctx, "ip", host)
}

// fetchResult is one fetched source, as stored in rh.module_sources and shown to the agent.
type fetchResult struct {
	URL           string // as requested, fragment removed (the key in rh.module_sources)
	FinalURL      string // after redirects
	Status        int
	ContentType   string // media type only, lower-case
	SHA256        string // of the raw body ("" when the body was not read: non-2xx)
	Title         string
	Text          string // extracted text, at most sourceTextCap bytes; "" for PDF and non-2xx
	TextAvailable bool
	Truncated     bool // the extracted text was longer than sourceTextCap
	FetchedAt     time.Time
}

type sourceFetcher struct {
	// check decides whether a connection to an address may be opened; lookup resolves a host.
	// Both are fields so a test can reach its own TLS server (on loopback) through the REAL
	// dialer, redirect logic and body limits, with everything else still refused.
	check     func(netip.AddrPort) error
	lookup    func(ctx context.Context, host string) ([]netip.Addr, error)
	tlsConfig *tls.Config // nil = the system roots (production)
	timeout   time.Duration
	maxBody   int64
}

func newSourceFetcher() *sourceFetcher {
	return &sourceFetcher{check: defaultCheckAddr, lookup: defaultLookup, timeout: fetchTimeout, maxBody: fetchMaxBody}
}

// normalizeSourceURL validates an agent-supplied URL and returns it without its fragment (the
// fragment never reaches the server, so "page#a" and "page#b" are one source).
func normalizeSourceURL(raw string) (string, error) {
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return "", fetchErrorf("url is empty")
	}
	if len(raw) > fetchMaxURL {
		return "", fetchErrorf("url is longer than %d characters", fetchMaxURL)
	}
	u, err := url.Parse(raw)
	if err != nil {
		return "", fetchErrorf("url %q does not parse: %v", raw, err)
	}
	if u.Scheme != "https" {
		return "", fetchErrorf("refused: only https:// URLs are fetched (got %q). Use the https version of the page", u.Scheme+"://")
	}
	if u.Hostname() == "" {
		return "", fetchErrorf("url %q has no host", raw)
	}
	if u.User != nil {
		return "", fetchErrorf("refused: URLs with credentials (user@host) are not fetched")
	}
	u.Fragment, u.RawFragment = "", ""
	return u.String(), nil
}

func (f *sourceFetcher) dial(ctx context.Context, network, addr string) (net.Conn, error) {
	host, portStr, err := net.SplitHostPort(addr)
	if err != nil {
		return nil, err
	}
	port, err := strconv.ParseUint(portStr, 10, 16)
	if err != nil {
		return nil, fetchErrorf("refused: bad port %q", portStr)
	}
	var ips []netip.Addr
	literal := false
	if ip, err := netip.ParseAddr(strings.Trim(host, "[]")); err == nil {
		ips, literal = []netip.Addr{ip}, true
	} else {
		ips, err = f.lookup(ctx, host)
		if err != nil {
			return nil, fetchErrorf("could not resolve %s: %v", host, err)
		}
	}
	if len(ips) == 0 {
		return nil, fetchErrorf("could not resolve %s: no addresses", host)
	}
	// Every answer must be public: a name with one private answer is refused outright.
	for _, ip := range ips {
		if err := f.check(netip.AddrPortFrom(ip.Unmap(), uint16(port))); err != nil {
			if literal {
				return nil, err
			}
			return nil, fetchErrorf("%s (%s resolves to it)", err.Error(), host)
		}
	}
	d := &net.Dialer{Timeout: 10 * time.Second, Control: func(_, address string, _ syscall.RawConn) error {
		// The address actually being connected to, re-checked at the socket.
		ap, err := netip.ParseAddrPort(address)
		if err != nil {
			return fetchErrorf("refused: cannot parse dial address %q", address)
		}
		return f.check(netip.AddrPortFrom(ap.Addr().Unmap(), ap.Port()))
	}}
	var last error
	for _, ip := range ips {
		c, err := d.DialContext(ctx, network, netip.AddrPortFrom(ip.Unmap(), uint16(port)).String())
		if err == nil {
			return c, nil
		}
		last = err
	}
	return nil, last
}

func (f *sourceFetcher) client() *http.Client {
	tr := &http.Transport{
		Proxy:                  nil, // never: the dialer must see the real destination
		DialContext:            f.dial,
		TLSClientConfig:        f.tlsConfig,
		TLSHandshakeTimeout:    10 * time.Second,
		ResponseHeaderTimeout:  f.timeout,
		DisableKeepAlives:      true, // every hop dials (and is checked) anew
		ForceAttemptHTTP2:      true,
		MaxResponseHeaderBytes: 64 << 10,
	}
	return &http.Client{Transport: tr, Timeout: f.timeout, CheckRedirect: func(req *http.Request, via []*http.Request) error {
		if len(via) > fetchMaxRedirects {
			return fetchErrorf("refused: more than %d redirects", fetchMaxRedirects)
		}
		if req.URL.Scheme != "https" {
			return fetchErrorf("refused: redirected to a non-https URL (%s)", req.URL.Redacted())
		}
		if req.URL.User != nil {
			return fetchErrorf("refused: redirected to a URL with credentials")
		}
		return nil
	}}
}

// Fetch fetches one source. A non-2xx answer is a result (Status says so), not an error; a refusal,
// a network failure, an oversized body or a disallowed content type is a *fetchError.
func (f *sourceFetcher) Fetch(ctx context.Context, rawURL string) (*fetchResult, error) {
	u, err := normalizeSourceURL(rawURL)
	if err != nil {
		return nil, err
	}
	ctx, cancel := context.WithTimeout(ctx, f.timeout)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, u, nil)
	if err != nil {
		return nil, fetchErrorf("url %q: %v", u, err)
	}
	req.Header.Set("User-Agent", "TangentSourceFetcher/1 (learning-module research; +https://github.com/ZacxDev/tangent)")
	req.Header.Set("Accept", "text/html, text/plain;q=0.9, application/pdf;q=0.8")
	resp, err := f.client().Do(req)
	if err != nil {
		var fe *fetchError
		if errors.As(err, &fe) {
			return nil, fe
		}
		if errors.Is(err, context.DeadlineExceeded) || strings.Contains(err.Error(), "Client.Timeout") {
			return nil, fetchErrorf("fetch of %s timed out after %s", u, f.timeout)
		}
		return nil, fetchErrorf("fetch of %s failed: %v", u, err)
	}
	defer resp.Body.Close()
	res := &fetchResult{URL: u, FinalURL: resp.Request.URL.String(), Status: resp.StatusCode, FetchedAt: time.Now().UTC()}
	mt, _, _ := mime.ParseMediaType(resp.Header.Get("Content-Type"))
	res.ContentType = strings.ToLower(mt)
	if resp.StatusCode/100 != 2 {
		return res, nil
	}
	if !fetchAllowedTypes[res.ContentType] {
		return nil, fetchErrorf("refused: %s is %q; only text/html, text/plain and application/pdf sources are accepted", u, resp.Header.Get("Content-Type"))
	}
	if resp.ContentLength > f.maxBody {
		return nil, fetchErrorf("refused: %s is %d bytes (limit %d)", u, resp.ContentLength, f.maxBody)
	}
	body, err := io.ReadAll(io.LimitReader(resp.Body, f.maxBody+1))
	if err != nil {
		if errors.Is(err, context.DeadlineExceeded) || strings.Contains(err.Error(), "Client.Timeout") || errors.Is(ctx.Err(), context.DeadlineExceeded) {
			return nil, fetchErrorf("fetch of %s timed out after %s", u, f.timeout)
		}
		return nil, fetchErrorf("reading %s failed: %v", u, err)
	}
	if int64(len(body)) > f.maxBody {
		return nil, fetchErrorf("refused: %s is larger than %d bytes", u, f.maxBody)
	}
	sum := sha256.Sum256(body)
	res.SHA256 = hex.EncodeToString(sum[:])
	switch res.ContentType {
	case "application/pdf":
		// No text: see the file comment.
	case "text/html":
		res.Title, res.Text = htmlToText(decodeText(body, resp.Header.Get("Content-Type")))
		res.TextAvailable = true
	case "text/plain":
		res.Text = collapseText(decodeText(body, resp.Header.Get("Content-Type")))
		res.TextAvailable = true
	}
	if len(res.Text) > sourceTextCap {
		res.Text, res.Truncated = truncateUTF8(res.Text, sourceTextCap), true
	}
	return res, nil
}

// decodeText converts body to UTF-8 using the declared (or, for HTML, sniffed) charset.
func decodeText(body []byte, contentType string) string {
	r, err := charset.NewReader(strings.NewReader(string(body)), contentType)
	if err == nil {
		if b, err := io.ReadAll(r); err == nil {
			return strings.ToValidUTF8(string(b), "\uFFFD")
		}
	}
	return strings.ToValidUTF8(string(body), "\uFFFD")
}

func truncateUTF8(s string, n int) string {
	if len(s) <= n {
		return s
	}
	for n > 0 && !utf8.RuneStart(s[n]) {
		n--
	}
	return s[:n]
}

// Elements whose content is never page text (nav/footer: site chrome, which would fill the agent's
// first 20 KB with menus).
var htmlSkip = map[string]bool{"nav": true, "footer": true, "script": true, "style": true, "noscript": true, "template": true, "svg": true,
	"math": true, "iframe": true, "object": true, "canvas": true, "head": true, "select": true}

// Elements that break a line.
var htmlBlock = map[string]bool{"address": true, "article": true, "aside": true, "blockquote": true, "br": true,
	"dd": true, "div": true, "dl": true, "dt": true, "figcaption": true, "figure": true, "footer": true, "form": true,
	"h1": true, "h2": true, "h3": true, "h4": true, "h5": true, "h6": true, "header": true, "hr": true, "li": true,
	"main": true, "nav": true, "ol": true, "p": true, "pre": true, "section": true, "table": true, "td": true,
	"th": true, "tr": true, "ul": true, "caption": true, "summary": true, "details": true}

// htmlToText returns the page's <title> and its visible text: script/style/etc. dropped, entities
// decoded, one line per block element, whitespace collapsed.
func htmlToText(page string) (title, text string) {
	z := html.NewTokenizer(strings.NewReader(page))
	var b strings.Builder
	var tb strings.Builder
	skip := 0
	inTitle := false
	for {
		tt := z.Next()
		switch tt {
		case html.ErrorToken:
			return strings.TrimSpace(collapseSpaces(tb.String())), collapseText(b.String())
		case html.StartTagToken, html.SelfClosingTagToken:
			name, _ := z.TagName()
			tag := string(name)
			if tag == "title" && tt == html.StartTagToken {
				inTitle = true
			}
			if htmlSkip[tag] && tt == html.StartTagToken {
				skip++
			}
			if htmlBlock[tag] {
				b.WriteByte('\n')
			}
		case html.EndTagToken:
			name, _ := z.TagName()
			tag := string(name)
			if tag == "title" {
				inTitle = false
			}
			if htmlSkip[tag] && skip > 0 {
				skip--
			}
			if htmlBlock[tag] {
				b.WriteByte('\n')
			}
		case html.TextToken:
			if inTitle {
				tb.Write(z.Text())
				continue
			}
			if skip == 0 {
				// Line breaks inside text are just whitespace in HTML; only block elements break lines.
				b.WriteString(strings.NewReplacer("\r", " ", "\n", " ").Replace(string(z.Text())))
			}
		}
	}
}

// collapseSpaces turns every run of whitespace (incl. NBSP and line breaks) into one space.
func collapseSpaces(s string) string {
	return strings.Join(strings.FieldsFunc(s, unicode.IsSpace), " ")
}

// collapseText collapses whitespace within each line, drops empty lines and joins the rest with
// "\n": readable for the agent, and the claims gate normalises whitespace away anyway.
func collapseText(s string) string {
	lines := strings.Split(strings.ReplaceAll(s, "\r", "\n"), "\n")
	out := lines[:0]
	for _, l := range lines {
		if l = collapseSpaces(l); l != "" {
			out = append(out, l)
		}
	}
	return strings.Join(out, "\n")
}
