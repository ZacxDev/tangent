package main

// Books, phase P6 (claudedocs/book-mapping-design.md §3 "Caching rules", §7 P6, §17): a book's shared
// catalogue record is refreshed at most once every bookCacheTTL (90 days), and only ON VIEW: reading a
// book (GET /api/books/{id}, get_book) or the shelf (GET /api/books) whose record is older starts a
// refetch IN THE BACKGROUND and answers at once with what is stored. The view never waits for it.
//
//	rate limit   ONE refresh at a time on the instance, and at most one START per bookRefreshMinGap
//	             (the client's own per-host spacing still applies to every call it makes);
//	LoC breaker  open: no refresh starts at all (it would only fail, and every LoC call made during a
//	             block extends it);
//	any failure  a refresh during which ANY source fails (LoC, Crossref, an Open Library part; enrich
//	             lists them in failed), or that finds no chapter list where the stored record has one,
//	             KEEPS the stored record and does not stamp it refreshed, so a later view tries again
//	             (rate-limited). A partial fetch never replaces a whole one;
//	same answer  the same documents (source + sha256) as stored: the record is only stamped refreshed,
//	             sections and every owner's matrix are untouched;
//	new answer   the record is rebuilt as an add rebuilds it (saveRecord), then every owner who has the
//	             book on their shelf is re-mapped for $0 (cached vectors only, stored judgements
//	             overlaid by their hash): a refresh never spends.

import (
	"context"
	"encoding/json"
	"fmt"
	"log"
	"sort"
	"strings"
	"sync"
	"time"

	"github.com/jackc/pgx/v5"
)

const (
	bookRefreshMinGap  = time.Minute
	bookRefreshTimeout = 3 * time.Minute
	bookRemapTimeout   = time.Minute // each owner's re-map after a rebuild, on its own context
)

// bookRemapHook: tests only (fails one owner's re-map). nil in production.
var bookRemapHook func(owner string) error

func (s *bookService) remapOwner(ctx context.Context, owner, recordID string) error {
	if bookRemapHook != nil {
		if err := bookRemapHook(owner); err != nil {
			return err
		}
	}
	return s.mapBook(ctx, owner, recordID, false)
}

// bookRefresher starts background refreshes, one at a time, spaced. Zero value is not usable: see
// newBookRefresher.
type bookRefresher struct {
	mu      sync.Mutex
	running bool
	last    time.Time
	now     func() time.Time
	wg      sync.WaitGroup
	// started counts refreshes started (tests read it).
	started int
}

func newBookRefresher() *bookRefresher { return &bookRefresher{now: time.Now} }

// wait blocks until no refresh is running (tests).
func (r *bookRefresher) wait() { r.wg.Wait() }

// claim reports whether a refresh may start now, and if so marks it started.
func (r *bookRefresher) claim() bool {
	r.mu.Lock()
	defer r.mu.Unlock()
	if r.running || (!r.last.IsZero() && r.now().Sub(r.last) < bookRefreshMinGap) {
		return false
	}
	r.running, r.last = true, r.now()
	r.started++
	r.wg.Add(1)
	return true
}

func (r *bookRefresher) done() {
	r.mu.Lock()
	r.running = false
	r.mu.Unlock()
	r.wg.Done()
}

// refreshIfStale is called by every view of a book. It never blocks and never fails the view.
func (s *bookService) refreshIfStale(recordID string, refreshedAt time.Time) {
	if s.refresh == nil || s.client == nil || time.Since(refreshedAt) <= bookCacheTTL {
		return
	}
	if open, _, _ := s.client.LoCBreaker(); open {
		return
	}
	if !s.refresh.claim() {
		return
	}
	go func() {
		defer s.refresh.done()
		ctx, cancel := context.WithTimeout(context.Background(), bookRefreshTimeout)
		defer cancel()
		outcome, err := s.refreshRecord(ctx, recordID)
		if err != nil {
			log.Printf("books: refreshing record %s: %v", recordID, err)
			return
		}
		log.Printf("books: refreshed record %s: %s", recordID, outcome)
	}()
}

// refreshRecord refetches one record's catalogue sources (network) and stores what changed. Returns
// what it did: "unchanged" | "rebuilt" | "kept: <why>".
func (s *bookService) refreshRecord(ctx context.Context, recordID string) (string, error) {
	var edition, toc string
	if err := s.pool.QueryRow(ctx, `SELECT ol_edition, toc FROM rh.book_records WHERE id = $1`, recordID).Scan(&edition, &toc); err != nil {
		return "", err
	}
	ed, edDoc, err := s.edition(ctx, edition)
	if err != nil {
		return "", err
	}
	if olKey(ed.Key) != edition {
		return "kept: Open Library answered for another edition", nil
	}
	b, err := s.enrich(ctx, ed, edDoc)
	if err != nil {
		return "", err
	}
	if len(b.failed) > 0 {
		// A source did not answer (LoC 503 or its breaker, Crossref, an Open Library part): it is simply
		// missing from b, so saving b would DROP what the stored record has from it (LoC subject headings
		// feed the topic links) and cascade every owner's cells. Keep the stored record, unstamped, so a
		// later view retries.
		return fmt.Sprintf("kept: %d source(s) failed (%s)", len(b.failed), strings.Join(b.failed, "; ")), nil
	}
	if b.toc != "ok" && toc == "ok" {
		// LoC not reached (or the breaker opened mid-refresh), or no source parsed: never trade a stored
		// chapter list for none. Not stamped refreshed: a later view tries again.
		return fmt.Sprintf("kept: the new fetch has no chapter list (toc %s)", b.toc), nil
	}
	same, err := sameDocs(ctx, s.pool, recordID, b.docs)
	if err != nil {
		return "", err
	}
	if same && b.toc == toc {
		err := pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
			if _, err := tx.Exec(ctx, `UPDATE rh.book_records SET refreshed_at = now() WHERE id = $1`, recordID); err != nil {
				return err
			}
			_, err := tx.Exec(ctx, `UPDATE rh.book_source_docs SET fetched_at = now() WHERE record_id = $1 AND owner_id IS NULL`, recordID)
			return err
		})
		return "unchanged", err
	}
	id, err := s.saveRecord(ctx, b)
	if err != nil {
		return "", err
	}
	if id != recordID {
		return "", fmt.Errorf("refresh saved record %s, not %s", id, recordID)
	}
	rows, err := s.pool.Query(ctx, `SELECT owner_id::text FROM rh.user_books WHERE record_id = $1 ORDER BY owner_id`, recordID)
	if err != nil {
		return "", err
	}
	owners, err := pgx.CollectRows(rows, pgx.RowTo[string])
	if err != nil {
		return "", err
	}
	// The record is committed: every owner's cells cascaded with the old sections. Each owner is
	// re-mapped on its OWN context (not the refresh's, which may be nearly spent) and a failing owner
	// does not stop the others; one left without cells is re-mapped on its next view (links()).
	failed := 0
	for _, o := range owners {
		mctx, cancel := context.WithTimeout(context.WithoutCancel(ctx), bookRemapTimeout)
		err := s.remapOwner(mctx, o, recordID)
		cancel()
		if err != nil {
			failed++
			log.Printf("books: refresh of record %s: re-mapping owner %s: %v (its next view re-maps it)", recordID, o, err)
		}
	}
	if failed > 0 {
		return fmt.Sprintf("rebuilt; %d of %d owner(s) not re-mapped (healed on their next view)", failed, len(owners)), nil
	}
	return "rebuilt", nil
}

// sameDocs: whether docs are exactly the record's stored PUBLIC documents, as (source, sha256) pairs
// (a URL may differ: an ISBN redirect and the edition URL serve the same body).
func sameDocs(ctx context.Context, q pgxQuerier, recordID string, docs []*bookDoc) (bool, error) {
	rows, err := q.Query(ctx, `SELECT source || ' ' || sha256 FROM rh.book_source_docs WHERE record_id = $1 AND owner_id IS NULL`, recordID)
	if err != nil {
		return false, err
	}
	stored, err := pgx.CollectRows(rows, pgx.RowTo[string])
	if err != nil {
		return false, err
	}
	seen := map[*bookDoc]bool{}
	var fresh []string
	for _, d := range docs {
		if d == nil || seen[d] {
			continue
		}
		seen[d] = true
		fresh = append(fresh, d.Source+" "+d.SHA256)
	}
	sort.Strings(stored)
	sort.Strings(fresh)
	a, _ := json.Marshal(stored)
	b, _ := json.Marshal(fresh)
	return string(a) == string(b), nil
}
