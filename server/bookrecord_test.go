//go:build bookrecord

package main

// A RECORDER, not a test: it is compiled only with -tags bookrecord, so the normal suite never
// touches the network. It runs the real book client (allowlist, spacing, LoC breaker) against the
// live catalogues and saves every response it gets into testdata/books, adding each URL to
// manifest.json, so the offline tests replay exactly the requests the code makes.
//
//	cd server && BOOK_RECORD_ADD='isbn:9780374275631,ol:OL3902892W' \
//	  BOOK_RECORD_DISCOVER='game-theory' STUDY_INDEX=/tmp/study-index.json \
//	  go test -tags bookrecord -run TestRecordBookFixtures -v -timeout 30m .
//
// Anonymous, as the client always is (User-Agent Tangent-book-client/1, no contact).

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"mime"
	"net/http"
	"os"
	"path/filepath"
	"regexp"
	"sort"
	"strings"
	"sync"
	"testing"
	"time"
)

type recordingTransport struct {
	inner http.RoundTripper
	mu    sync.Mutex
	got   map[string][2]string // url -> [file|"redirect", content-type|target]
	t     *testing.T
}

var recordNameRE = regexp.MustCompile(`[^A-Za-z0-9]+`)

func recordName(u, ctype string) string {
	sum := sha256.Sum256([]byte(u))
	base := strings.Trim(recordNameRE.ReplaceAllString(strings.TrimPrefix(strings.TrimPrefix(u, "https://"), "http://"), "_"), "_")
	if len(base) > 70 {
		base = base[:70]
	}
	ext := ".txt"
	switch {
	case strings.Contains(ctype, "json"):
		ext = ".json"
	case strings.Contains(ctype, "xml"):
		ext = ".xml"
	case strings.Contains(ctype, "html"):
		ext = ".html"
	}
	return "rec_" + base + "_" + hex.EncodeToString(sum[:4]) + ext
}

func (r *recordingTransport) RoundTrip(req *http.Request) (*http.Response, error) {
	resp, err := r.inner.RoundTrip(req)
	if err != nil {
		r.t.Logf("RECORD %s: %v", req.URL, err)
		return resp, err
	}
	u := req.URL.String()
	body, _ := io.ReadAll(resp.Body)
	resp.Body.Close()
	resp.Body = io.NopCloser(bytes.NewReader(body))
	r.mu.Lock()
	defer r.mu.Unlock()
	switch {
	case resp.StatusCode >= 300 && resp.StatusCode < 400:
		loc, _ := req.URL.Parse(resp.Header.Get("Location"))
		r.got[u] = [2]string{"redirect", loc.String()}
		r.t.Logf("RECORD %s -> %d %s", u, resp.StatusCode, loc)
	case resp.StatusCode == 200 && locBadBody(body):
		r.t.Logf("RECORD %s -> LoC \"No Connections Available\" page (NOT recorded)", u)
	case resp.StatusCode == 200:
		mt, _, _ := mime.ParseMediaType(resp.Header.Get("Content-Type"))
		name := recordName(u, mt)
		if err := os.WriteFile(filepath.Join("testdata", "books", name), body, 0o644); err != nil {
			r.t.Fatal(err)
		}
		r.got[u] = [2]string{name, mt}
		r.t.Logf("RECORD %s -> 200 %s (%d bytes) %s", u, mt, len(body), name)
	default:
		r.t.Logf("RECORD %s -> %d (NOT recorded)", u, resp.StatusCode)
	}
	return resp, nil
}

func TestRecordBookFixtures(t *testing.T) {
	// BOOK_RECORD_SRU=1: ask LoC through the plain-HTTP SRU gateway (BOOK_LOC_SRU_HTTP's path), as
	// the gold set does (books_gold_test.go): on 2026-12-26 lccn.loc.gov answered its "No
	// Connections Available" page twice, an hour apart.
	sru := os.Getenv("BOOK_RECORD_SRU") == "1"
	rec := &recordingTransport{inner: newBookClient(sru).transport, got: map[string][2]string{}, t: t}
	c := newBookClientWith(rec, sru)
	url := testDatabase(t)
	ctx := context.Background()
	ps, err := openProgressStore(ctx, url)
	if err != nil {
		t.Fatal(err)
	}
	defer ps.Close()
	svc := newBookService(ps.pool, c)
	if p := os.Getenv("STUDY_INDEX"); p != "" {
		idx, err := loadStudyIndex(p)
		if err != nil {
			t.Fatal(err)
		}
		if svc.xw, err = newCrosswalk(idx); err != nil {
			t.Fatal(err)
		}
	}
	for _, item := range strings.Split(os.Getenv("BOOK_RECORD_ADD"), ",") {
		item = strings.TrimSpace(item)
		if item == "" {
			continue
		}
		kind, val, _ := strings.Cut(item, ":")
		req := bookAddRequest{}
		if kind == "isbn" {
			req.ISBN = val
		} else {
			req.OL = val
		}
		actx, cancel := context.WithTimeout(ctx, 5*time.Minute)
		id, err := svc.Add(actx, testUser, req)
		if err != nil {
			t.Logf("ADD %s: %v", item, err)
			cancel()
			continue
		}
		v, err := svc.Get(actx, testUser, id)
		cancel()
		if err != nil {
			t.Logf("GET %s: %v", item, err)
			continue
		}
		ch := 0
		for _, s := range v.Sections {
			if s.Kind == "chapter" {
				ch++
			}
		}
		t.Logf("BOOK %s: %s %q toc=%s chapters=%d identity=%s log=%s", item, v.OLEdition, v.Title, v.TOC, ch, v.Identity, v.EnrichLog)
		// What the gold set (tests/fixtures/book-gold/gold.json) records per book: its chapter list
		// and LCSH headings as the pipeline derives them, for hand-labelling.
		var subj []bookSubject
		_ = json.Unmarshal(v.Subjects, &subj)
		gd := map[string]any{"add": item, "ol_edition": v.OLEdition, "title": v.Title, "authors": v.Authors, "year": v.Year, "toc": v.TOC, "chapters": []string{}, "lcsh": []string{}}
		for _, s := range v.Sections {
			if s.Kind == "chapter" {
				gd["chapters"] = append(gd["chapters"].([]string), s.Title)
			}
		}
		for _, s := range subj {
			if s.Scheme == "lcsh" {
				gd["lcsh"] = append(gd["lcsh"].([]string), s.Label)
			}
		}
		b, _ := json.Marshal(gd)
		t.Logf("GOLDDATA %s", b)
	}
	for _, slug := range strings.Split(os.Getenv("BOOK_RECORD_DISCOVER"), ",") {
		slug = strings.TrimSpace(slug)
		if slug == "" {
			continue
		}
		d, err := svc.Discover(ctx, testUser, slug, 10)
		if err != nil {
			t.Logf("DISCOVER %s: %v", slug, err)
			continue
		}
		for _, f := range d.Candidates {
			t.Logf("DISCOVER %s: %s %q %s", slug, f.OLWork, f.Title, f.Reason)
		}
	}
	// Merge into the manifest (existing entries kept), one entry per line, "_about" first.
	path := filepath.Join("testdata", "books", "manifest.json")
	var m map[string]json.RawMessage
	raw, err := os.ReadFile(path)
	if err != nil {
		t.Fatal(err)
	}
	if err := json.Unmarshal(raw, &m); err != nil {
		t.Fatal(err)
	}
	for u, v := range rec.got {
		if _, ok := m[u]; !ok { // keep the earlier recording (tests pin its content)
			b, _ := json.Marshal([]string{v[0], v[1]})
			m[u] = b
		}
	}
	keys := make([]string, 0, len(m))
	for k := range m {
		if k != "_about" {
			keys = append(keys, k)
		}
	}
	sort.Strings(keys)
	keys = append([]string{"_about"}, keys...)
	var buf bytes.Buffer
	buf.WriteString("{\n")
	enc := func(v any) string { // no HTML escaping: URLs keep their & as the file has them
		var b bytes.Buffer
		e := json.NewEncoder(&b)
		e.SetEscapeHTML(false)
		_ = e.Encode(v)
		return strings.TrimSpace(b.String())
	}
	for i, k := range keys {
		var v any
		_ = json.Unmarshal(m[k], &v)
		fmt.Fprintf(&buf, "  %s: %s", enc(k), strings.ReplaceAll(enc(v), `","`, `", "`))
		if i < len(keys)-1 {
			buf.WriteString(",")
		}
		buf.WriteString("\n")
	}
	buf.WriteString("}\n")
	if err := os.WriteFile(path, buf.Bytes(), 0o644); err != nil {
		t.Fatal(err)
	}
}
