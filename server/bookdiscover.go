package main

// Books, phase P2: F1 discovery, module → books (claudedocs/book-mapping-design.md §1 F1, §7 P2).
//
//	GET /api/books/discover?topic=<slug>[&limit=n]  -> BookDiscovery   (requireUser + requireChatUser)
//	MCP find_books(topic, limit?)                    -> the same, for LEGACY_THREADS_USER
//
// A built-in topic with CORE anchors asks Open Library for each core anchor heading
// (search.json?q=subject:"<LCSH label>") and keeps only candidates whose OWN subjects include an
// anchor heading (or a subdivision of one): every result names the anchor it hit. Open Library
// subject search alone is noisy (design §1 F1 step 3), so a candidate with no hit is dropped.
// Ranking: anchor hits (IDF-weighted, then count), then whether the record has an LCCN (only those
// can be mapped at chapter level through LoC), then edition_count, then the work id.
//
// A topic marked "none" in the crosswalk, and a user module (modules have no anchors), search by
// the topic's title instead and rank by the words their title and glossary share with a
// candidate's title and subjects (design §1 F1 step 1).
//
// Results are CANDIDATES: nothing is written. The operator adds one with POST /api/books {ol}.
// Wikidata P921 (design F1 step 2) is not queried in P2: the crosswalk carries LCSH only.

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"net/http"
	"net/url"
	"sort"
	"strconv"
	"strings"
	"time"
)

const (
	discoverMaxAnchors   = 4  // Open Library is spaced 1 req/s: at most 4 searches per discovery
	discoverPerQuery     = 20 // results asked for per search
	discoverDefaultLimit = 10
	discoverMaxLimit     = 20
)

const discoverFields = "key,title,author_name,first_publish_year,edition_count,subject,lccn"

type BookFind struct {
	OLWork       string       `json:"ol_work"`
	Title        string       `json:"title"`
	Authors      []string     `json:"authors"`
	Year         int          `json:"year,omitempty"`
	EditionCount int          `json:"edition_count"`
	LCCN         string       `json:"lccn,omitempty"`
	ChapterLevel bool         `json:"chapter_level"` // it has an LCCN: LoC may give its chapter list
	AnchorHits   []lcshAnchor `json:"anchor_hits"`
	Matched      []string     `json:"matched,omitempty"` // title search: the shared words
	Reason       string       `json:"reason"`
	OnShelf      bool         `json:"on_shelf"`

	weight float64
}

type BookDiscovery struct {
	Topic      string     `json:"topic"`
	Kind       string     `json:"kind"`   // builtin | module
	Method     string     `json:"method"` // anchors | title
	Searched   []string   `json:"searched"`
	Skipped    []string   `json:"skipped,omitempty"` // searches that failed (the rest still answer)
	Candidates []BookFind `json:"candidates"`
}

type olSearchDoc struct {
	Key      string   `json:"key"`
	Title    string   `json:"title"`
	Authors  []string `json:"author_name"`
	Year     int      `json:"first_publish_year"`
	Editions int      `json:"edition_count"`
	Subjects []string `json:"subject"`
	LCCN     []string `json:"lccn"`
}

// olSearchURL: a subject search is sorted by edition count (Open Library's relevance order put
// The Evolution of Cooperation, 5 editions, outside the top 20 of subject:"Prisoner's dilemma game";
// sorted by editions it is first, measured 2026-12-26). A title search keeps relevance order.
func olSearchURL(q string, byEditions bool) string {
	v := url.Values{"q": {q}, "fields": {discoverFields}, "limit": {strconv.Itoa(discoverPerQuery)}}
	if byEditions {
		v.Set("sort", "editions")
	}
	return "https://openlibrary.org/search.json?" + v.Encode()
}

func (s *bookService) olSearch(ctx context.Context, q string, byEditions bool) ([]olSearchDoc, error) {
	r, err := s.client.Get(ctx, olSearchURL(q, byEditions), "application/json")
	if err != nil {
		return nil, err
	}
	if r.Status != http.StatusOK {
		return nil, bookErrorf("Open Library search answered HTTP %d", r.Status)
	}
	var res struct {
		Docs []olSearchDoc `json:"docs"`
	}
	if err := json.Unmarshal(r.Body, &res); err != nil {
		return nil, bookErrorf("Open Library search sent unreadable JSON")
	}
	return res.Docs, nil
}

// discoverTopic is what discovery searches for: a built-in topic's anchors, or a title and terms.
type discoverTopic struct {
	slug, kind, title string
	anchors           []lcshAnchor
	terms             []string
}

func (s *bookService) discoverTarget(ctx context.Context, owner, slug string) (discoverTopic, error) {
	if s.xw != nil {
		if xt := s.xw.bySlug[slug]; xt != nil {
			// 🔴 CORE anchors only: a related heading ("Decision making", "Brain") is too broad to search
			// Open Library by, and too loose to keep a candidate on. A topic with no core anchor
			// searches by its title, like a module.
			d := discoverTopic{slug: slug, kind: "builtin", title: xt.t.Title}
			for _, a := range xt.anchors {
				if a.Role == anchorCore {
					d.anchors = append(d.anchors, a)
				}
			}
			for _, g := range xt.t.terms {
				d.terms = append(d.terms, g.Term)
			}
			return d, nil
		}
	}
	if s.mods == nil || !slugRE.MatchString(slug) {
		return discoverTopic{}, errBookInput{fmt.Sprintf("unknown topic %q", slug)}
	}
	v, report, err := s.mods.GetPublished(ctx, owner, slug)
	if errors.Is(err, errModuleNotFound) {
		return discoverTopic{}, errBookInput{fmt.Sprintf("unknown topic %q", slug)}
	}
	if err != nil {
		return discoverTopic{}, err
	}
	t, err := moduleTopic(v, report)
	if err != nil {
		return discoverTopic{}, errBookInput{fmt.Sprintf("module %s could not be read", slug)}
	}
	d := discoverTopic{slug: slug, kind: "module", title: t.Title}
	for _, g := range t.terms {
		d.terms = append(d.terms, g.Term)
	}
	return d, nil
}

// Discover lists candidate books for one of owner's topics (a built-in slug or their published
// module). Network: Open Library search only; nothing is stored.
func (s *bookService) Discover(ctx context.Context, owner, slug string, limit int) (BookDiscovery, error) {
	if limit <= 0 {
		limit = discoverDefaultLimit
	}
	if limit > discoverMaxLimit {
		limit = discoverMaxLimit
	}
	slug = strings.ToLower(strings.TrimSpace(slug))
	tgt, err := s.discoverTarget(ctx, owner, slug)
	if err != nil {
		return BookDiscovery{}, err
	}
	out := BookDiscovery{Topic: slug, Kind: tgt.kind, Searched: []string{}, Candidates: []BookFind{}}
	byWork := map[string]*BookFind{}
	var order []string
	collect := func(docs []olSearchDoc, keep func(*BookFind, olSearchDoc) bool) {
		for _, d := range docs {
			w := olKey(d.Key)
			if !olWorkRE.MatchString(w) {
				continue
			}
			f := byWork[w]
			if f == nil {
				f = &BookFind{OLWork: w, Title: strings.TrimSpace(d.Title), Authors: nonNil(d.Authors), Year: d.Year, EditionCount: d.Editions, AnchorHits: []lcshAnchor{}}
				for _, l := range d.LCCN {
					if n := normLCCN(l); n != "" {
						f.LCCN, f.ChapterLevel = n, true
						break
					}
				}
			}
			if keep(f, d) && byWork[w] == nil {
				byWork[w] = f
				order = append(order, w)
			}
		}
	}
	search := func(q string, byEditions bool) []olSearchDoc {
		out.Searched = append(out.Searched, q)
		docs, err := s.olSearch(ctx, q, byEditions)
		if err != nil {
			log.Printf("books discover %s: %q: %v", slug, q, err)
			out.Skipped = append(out.Skipped, q+": "+err.Error())
			return nil
		}
		return docs
	}
	if len(tgt.anchors) > 0 {
		out.Method = "anchors"
		for i, a := range tgt.anchors {
			if i == discoverMaxAnchors {
				break
			}
			docs := search(`subject:"`+strings.ReplaceAll(a.Label, `"`, ``)+`"`, true)
			collect(docs, func(f *BookFind, d olSearchDoc) bool {
				// Hits are counted over ALL the topic's anchors, whichever search found the book.
				f.AnchorHits, f.weight = f.AnchorHits[:0], 0
				for _, an := range tgt.anchors {
					for _, subj := range d.Subjects {
						if headingHits(subj, an.Label) {
							f.AnchorHits = append(f.AnchorHits, an)
							f.weight += s.xw.weight[an.ID]
							break
						}
					}
				}
				return len(f.AnchorHits) > 0
			})
		}
	} else {
		out.Method = "title"
		want := stemSet(tgt.title + " " + strings.Join(tgt.terms, " "))
		collect(search(tgt.title, false), func(f *BookFind, d olSearchDoc) bool {
			have := stemSet(d.Title + " " + strings.Join(d.Subjects, " "))
			f.Matched = f.Matched[:0]
			for _, w := range words(tgt.title + " " + strings.Join(tgt.terms, " ")) {
				if st := linkStem(w); want[st] && have[st] && !containsStr(f.Matched, w) && len(w) >= 3 && !stopwords[w] && !linkStopwords[w] {
					f.Matched = append(f.Matched, w)
				}
			}
			f.weight = float64(len(f.Matched))
			return len(f.Matched) > 0
		})
	}
	if len(out.Searched) > 0 && len(out.Skipped) == len(out.Searched) {
		return out, bookErrorf("Open Library search failed for every query (%s)", out.Skipped[0])
	}
	list := make([]BookFind, 0, len(order))
	for _, w := range order {
		list = append(list, *byWork[w])
	}
	sort.SliceStable(list, func(i, j int) bool {
		a, b := list[i], list[j]
		if a.weight != b.weight {
			return a.weight > b.weight
		}
		if len(a.AnchorHits) != len(b.AnchorHits) {
			return len(a.AnchorHits) > len(b.AnchorHits)
		}
		if a.ChapterLevel != b.ChapterLevel {
			return a.ChapterLevel
		}
		if a.EditionCount != b.EditionCount {
			return a.EditionCount > b.EditionCount
		}
		return a.OLWork < b.OLWork
	})
	if len(list) > limit {
		list = list[:limit]
	}
	works := make([]string, len(list))
	for i := range list {
		works[i] = list[i].OLWork
		list[i].Reason = discoverReason(list[i])
	}
	if len(works) > 0 {
		rows, err := s.pool.Query(ctx, `SELECT DISTINCT r.ol_work FROM rh.user_books u JOIN rh.book_records r ON r.id = u.record_id
			WHERE u.owner_id = $1 AND r.ol_work = ANY($2)`, owner, works)
		if err != nil {
			return out, err
		}
		have := map[string]bool{}
		for rows.Next() {
			var w string
			if err := rows.Scan(&w); err != nil {
				rows.Close()
				return out, err
			}
			have[w] = true
		}
		rows.Close()
		for i := range list {
			list[i].OnShelf = have[list[i].OLWork]
		}
	}
	out.Candidates = list
	return out, nil
}

func containsStr(xs []string, s string) bool {
	for _, x := range xs {
		if x == s {
			return true
		}
	}
	return false
}

// discoverReason: why a candidate ranked, in words (shown as text, never HTML).
func discoverReason(f BookFind) string {
	var parts []string
	for _, a := range f.AnchorHits {
		parts = append(parts, fmt.Sprintf("subject heading %q (%s)", a.Label, a.ID))
	}
	if len(f.Matched) > 0 {
		parts = append(parts, "shares the words "+strings.Join(f.Matched, ", "))
	}
	if f.ChapterLevel {
		parts = append(parts, "has an LCCN (chapter list may be available)")
	}
	return strings.Join(parts, "; ")
}

func (a *app) booksDiscover(w http.ResponseWriter, r *http.Request) {
	if !a.booksAvailable(w) {
		return
	}
	limit, _ := strconv.Atoi(r.URL.Query().Get("limit"))
	ctx, cancel := context.WithTimeout(r.Context(), 60*time.Second)
	defer cancel()
	d, err := a.books.Discover(ctx, userFrom(r).ID, r.URL.Query().Get("topic"), limit)
	if err != nil {
		bookError(w, r, err)
		return
	}
	writeJSON(w, http.StatusOK, d)
}
