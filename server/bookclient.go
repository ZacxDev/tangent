package main

// The book metadata client (claudedocs/book-mapping-design.md §3, phase P1). The BACKEND fetches book
// metadata from a few free catalogues; the agent never does. This is NOT the agent's fetch_source
// fetcher (fetcher.go), whose policy (https on 443 only, text/html|text/plain|application/pdf only)
// is untouched. What the two share is the dial-time destination check: every connection this client
// opens goes through sourceFetcher.dial, so each resolved address must be public (publicAddr), re-
// checked at the socket, with no proxy and no keep-alives.
//
// On top of that:
//   - a FIXED host allowlist (bookHosts): scheme, port and rate-limit group per host. A URL or a
//     redirect to any other host, scheme or port is refused before anything is dialled;
//   - an anonymous User-Agent (operator decision Q3, design §8): no contact, no email, no URL that
//     names the operator. The client lives with the anonymous limits through caching (books.go) and
//     the spacing below;
//   - spacing per group: Open Library 1 req/s, LoC 1 req / 6 s (<= 10/min, under its 30/min),
//     Crossref 1 req/s, Wikidata one at a time; every group is serialised (concurrency 1). A 429 or
//     503 with Retry-After pushes the group's next slot out; the client never retries in a loop;
//   - the LoC circuit breaker: any LoC response that is not a 200, a transport failure, or LoC's
//     HTML "No Connections Available" page stops ALL LoC calls for one hour. LoC's limit is a 72 h
//     block whose countdown restarts on every call made during it, so a retry loop would never end.

import (
	"bytes"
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
	"sync"
	"time"
)

// bookClientUA is the ONLY identification the client sends. 🔴 Operator decision Q3: no contact, no
// email, no operator URL — bookclient_test pins this literal.
const bookClientUA = "Tangent-book-client/1"

const (
	bookFetchTimeout   = 30 * time.Second // Crossref answers took 5-12 s when measured
	bookMaxBody        = 2 << 20          // read at most this much of a response
	bookMaxRedirects   = 3
	locBreakerCooldown = time.Hour
)

type bookHostGroup string

const (
	groupOpenLibrary bookHostGroup = "openlibrary"
	groupLoC         bookHostGroup = "loc"
	groupCrossref    bookHostGroup = "crossref"
	groupWikidata    bookHostGroup = "wikidata"
)

type bookHostRule struct {
	scheme string
	port   int
	group  bookHostGroup
	// optIn: reachable only when the client was built with plain-HTTP SRU enabled.
	optIn bool
}

// bookHosts is the allowlist. catdir.loc.gov is not in the design's list (§3): www.loc.gov/catdir/...
// 301s to http://catdir.loc.gov, and https://catdir.loc.gov serves the same page (measured
// 2026-12-26), so the client asks catdir.loc.gov over https directly. lx2.loc.gov:210 is plain HTTP
// and is OFF unless BOOK_LOC_SRU_HTTP=1 (the homelab egress policy must also allow it).
var bookHosts = map[string]bookHostRule{
	"openlibrary.org":        {"https", 443, groupOpenLibrary, false},
	"covers.openlibrary.org": {"https", 443, groupOpenLibrary, false},
	"lccn.loc.gov":           {"https", 443, groupLoC, false},
	"catdir.loc.gov":         {"https", 443, groupLoC, false},
	"www.loc.gov":            {"https", 443, groupLoC, false},
	"id.loc.gov":             {"https", 443, groupLoC, false},
	"lx2.loc.gov":            {"http", 210, groupLoC, true},
	"api.crossref.org":       {"https", 443, groupCrossref, false},
	"query.wikidata.org":     {"https", 443, groupWikidata, false},
}

var bookGroupInterval = map[bookHostGroup]time.Duration{
	groupOpenLibrary: time.Second,
	groupLoC:         6 * time.Second,
	groupCrossref:    time.Second,
	groupWikidata:    time.Second,
}

// bookFetchError: a refusal or failure, with a message safe to show the operator.
type bookFetchError struct{ msg string }

func (e *bookFetchError) Error() string { return e.msg }

func bookErrorf(format string, a ...any) error { return &bookFetchError{fmt.Sprintf(format, a...)} }

// errLoCBreakerOpen: a LoC call was refused without touching the network (the breaker is open).
var errLoCBreakerOpen = errors.New("Library of Congress calls are paused")

type bookResponse struct {
	URL         string // as requested
	FinalURL    string // after (allowlisted) redirects
	Status      int
	ContentType string // media type only, lower-case
	Body        []byte // at most bookMaxBody; read for every status (LoC error pages are evidence)
	SHA256      string
	FetchedAt   time.Time
}

// groupSlot serialises one host group and spaces its requests.
type groupSlot struct {
	mu   sync.Mutex
	next time.Time
}

type locBreaker struct {
	mu        sync.Mutex
	openUntil time.Time
	reason    string
}

type bookClient struct {
	transport http.RoundTripper
	now       func() time.Time
	// sleep waits d or until ctx ends (tests replace it with a fake clock).
	sleep    func(ctx context.Context, d time.Duration) error
	plainSRU bool // BOOK_LOC_SRU_HTTP: lx2.loc.gov:210 (plain HTTP) allowed
	slots    map[bookHostGroup]*groupSlot
	breaker  locBreaker
}

// bookCheckAddr is the dial-time policy: a public address (fetcher.go publicAddr) on a port some
// allowlisted host uses. Which host may use which port is checked on the URL before dialling.
func bookCheckAddr(plainSRU bool) func(netip.AddrPort) error {
	return func(ap netip.AddrPort) error {
		if err := publicAddr(ap.Addr()); err != nil {
			return err
		}
		if ap.Port() == 443 || (plainSRU && ap.Port() == 210) {
			return nil
		}
		return fetchErrorf("refused: port %d is not a book-client port", ap.Port())
	}
}

func newBookClient(plainSRU bool) *bookClient {
	return newBookClientWith(bookTransport(&sourceFetcher{check: bookCheckAddr(plainSRU), lookup: defaultLookup, timeout: bookFetchTimeout}, nil), plainSRU)
}

// bookTransport: the agent fetcher's guarded dialer under a transport with no proxy and no keep-alives.
func bookTransport(f *sourceFetcher, tlsConfig *tls.Config) http.RoundTripper {
	return &http.Transport{
		Proxy:                  nil,
		DialContext:            f.dial,
		TLSClientConfig:        tlsConfig,
		TLSHandshakeTimeout:    10 * time.Second,
		ResponseHeaderTimeout:  bookFetchTimeout,
		DisableKeepAlives:      true,
		ForceAttemptHTTP2:      true,
		MaxResponseHeaderBytes: 64 << 10,
	}
}

func newBookClientWith(rt http.RoundTripper, plainSRU bool) *bookClient {
	c := &bookClient{transport: rt, now: time.Now, plainSRU: plainSRU, slots: map[bookHostGroup]*groupSlot{}}
	c.sleep = func(ctx context.Context, d time.Duration) error {
		t := time.NewTimer(d)
		defer t.Stop()
		select {
		case <-t.C:
			return nil
		case <-ctx.Done():
			return ctx.Err()
		}
	}
	for g := range bookGroupInterval {
		c.slots[g] = &groupSlot{}
	}
	return c
}

// allowed returns the host rule u may use, or why it is refused.
func (c *bookClient) allowed(u *url.URL) (bookHostRule, error) {
	if u.User != nil {
		return bookHostRule{}, bookErrorf("refused: URLs with credentials are not fetched")
	}
	host := strings.ToLower(u.Hostname())
	rule, ok := bookHosts[host]
	if !ok {
		return rule, bookErrorf("refused: %s is not on the book client's host allowlist", host)
	}
	if rule.optIn && !c.plainSRU {
		return rule, bookErrorf("refused: %s needs BOOK_LOC_SRU_HTTP=1 (plain HTTP)", host)
	}
	if u.Scheme != rule.scheme {
		return rule, bookErrorf("refused: %s is fetched over %s only (got %s)", host, rule.scheme, u.Scheme)
	}
	port := rule.port
	if p := u.Port(); p != "" {
		n, err := strconv.Atoi(p)
		if err != nil {
			return rule, bookErrorf("refused: bad port %q", p)
		}
		port = n
	} else if (u.Scheme == "https" && rule.port != 443) || (u.Scheme == "http" && rule.port != 80) {
		port = -1 // the scheme's default port is not the host's port
	}
	if port != rule.port {
		return rule, bookErrorf("refused: %s is fetched on port %d only", host, rule.port)
	}
	return rule, nil
}

// LoCBreaker reports whether LoC calls are paused, and until when.
func (c *bookClient) LoCBreaker() (open bool, until time.Time, reason string) {
	c.breaker.mu.Lock()
	defer c.breaker.mu.Unlock()
	return c.now().Before(c.breaker.openUntil), c.breaker.openUntil, c.breaker.reason
}

func (c *bookClient) tripLoC(reason string) {
	c.breaker.mu.Lock()
	defer c.breaker.mu.Unlock()
	c.breaker.openUntil = c.now().Add(locBreakerCooldown)
	c.breaker.reason = reason
}

// locBadBody: LoC's capacity page, served with a 200 at least once ("No Connections Available").
func locBadBody(body []byte) bool {
	return bytes.Contains(bytes.ToLower(body), []byte("no connections available"))
}

// wait takes the group's next slot (serialised: one request in flight per group).
func (c *bookClient) wait(ctx context.Context, g bookHostGroup) (release func(), err error) {
	s := c.slots[g]
	s.mu.Lock()
	if d := s.next.Sub(c.now()); d > 0 {
		if err := c.sleep(ctx, d); err != nil {
			s.mu.Unlock()
			return nil, err
		}
	}
	return func() {
		if t := c.now().Add(bookGroupInterval[g]); t.After(s.next) { // a backoff may already be later
			s.next = t
		}
		s.mu.Unlock()
	}, nil
}

// backoff pushes the group's next slot out after a 429/503 (Retry-After seconds, default 60 s,
// at most 1 h). Called with the group's slot held.
func (c *bookClient) backoff(g bookHostGroup, h http.Header) {
	d := 60 * time.Second
	if n, err := strconv.Atoi(strings.TrimSpace(h.Get("Retry-After"))); err == nil && n > 0 {
		d = time.Duration(n) * time.Second
	}
	if d > time.Hour {
		d = time.Hour
	}
	s := c.slots[g]
	if t := c.now().Add(d); t.After(s.next) {
		s.next = t
	}
}

// Get fetches one allowlisted URL. A non-2xx answer is a response (Status says so), not an error.
// For a LoC host, every outcome but a clean 200 trips the breaker.
func (c *bookClient) Get(ctx context.Context, rawURL, accept string) (*bookResponse, error) {
	u, err := url.Parse(rawURL)
	if err != nil {
		return nil, bookErrorf("url %q does not parse", rawURL)
	}
	rule, err := c.allowed(u)
	if err != nil {
		return nil, err
	}
	if rule.group == groupLoC {
		if open, until, reason := c.LoCBreaker(); open {
			return nil, fmt.Errorf("%w until %s (%s)", errLoCBreakerOpen, until.UTC().Format(time.RFC3339), reason)
		}
	}
	release, err := c.wait(ctx, rule.group)
	if err != nil {
		return nil, err
	}
	defer release()
	if rule.group == groupLoC { // re-checked after the wait: another call may have tripped it
		if open, until, reason := c.LoCBreaker(); open {
			return nil, fmt.Errorf("%w until %s (%s)", errLoCBreakerOpen, until.UTC().Format(time.RFC3339), reason)
		}
	}
	resp, err := c.do(ctx, u.String(), accept)
	if err != nil {
		if rule.group == groupLoC {
			c.tripLoC("request failed: " + err.Error())
		}
		return nil, err
	}
	if resp.Status == http.StatusTooManyRequests || resp.Status == http.StatusServiceUnavailable {
		c.backoff(rule.group, http.Header{"Retry-After": []string{resp.retryAfter}})
	}
	if rule.group == groupLoC {
		switch {
		case resp.Status != http.StatusOK:
			c.tripLoC(fmt.Sprintf("HTTP %d from %s", resp.Status, u.Host))
		case locBadBody(resp.Body):
			c.tripLoC(`"No Connections Available" page from ` + u.Host)
		}
	}
	return &resp.bookResponse, nil
}

type rawBookResponse struct {
	bookResponse
	retryAfter string
}

func (c *bookClient) do(ctx context.Context, target, accept string) (*rawBookResponse, error) {
	ctx, cancel := context.WithTimeout(ctx, bookFetchTimeout)
	defer cancel()
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, target, nil)
	if err != nil {
		return nil, bookErrorf("url %q: %v", target, err)
	}
	req.Header.Set("User-Agent", bookClientUA)
	if accept != "" {
		req.Header.Set("Accept", accept)
	}
	hc := &http.Client{Transport: c.transport, Timeout: bookFetchTimeout, CheckRedirect: func(r *http.Request, via []*http.Request) error {
		if len(via) > bookMaxRedirects {
			return bookErrorf("refused: more than %d redirects", bookMaxRedirects)
		}
		if _, err := c.allowed(r.URL); err != nil {
			return bookErrorf("refused redirect to %s: %v", r.URL.Redacted(), err)
		}
		// Every hop identifies the same way (net/http copies headers, but pin it), and sends no
		// Referer (net/http adds one on a redirect).
		r.Header.Set("User-Agent", bookClientUA)
		r.Header.Del("Referer")
		return nil
	}}
	resp, err := hc.Do(req)
	if err != nil {
		var be *bookFetchError
		if errors.As(err, &be) {
			return nil, be
		}
		var fe *fetchError
		if errors.As(err, &fe) {
			return nil, bookErrorf("%s", fe.msg)
		}
		var ne net.Error
		if errors.As(err, &ne) && ne.Timeout() {
			return nil, bookErrorf("fetch of %s timed out", target)
		}
		return nil, bookErrorf("fetch of %s failed: %v", target, err)
	}
	defer resp.Body.Close()
	body, err := io.ReadAll(io.LimitReader(resp.Body, bookMaxBody+1))
	if err != nil {
		return nil, bookErrorf("reading %s failed: %v", target, err)
	}
	if len(body) > bookMaxBody {
		return nil, bookErrorf("refused: %s is larger than %d bytes", target, bookMaxBody)
	}
	mt, _, _ := mime.ParseMediaType(resp.Header.Get("Content-Type"))
	sum := sha256.Sum256(body)
	return &rawBookResponse{bookResponse: bookResponse{
		URL: target, FinalURL: resp.Request.URL.String(), Status: resp.StatusCode, ContentType: strings.ToLower(mt),
		Body: body, SHA256: hex.EncodeToString(sum[:]), FetchedAt: c.now().UTC(),
	}, retryAfter: resp.Header.Get("Retry-After")}, nil
}
