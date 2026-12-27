package main

// User modules: lessons built for ONE owner (claudedocs/module-builder-design.md, phase P2).
//
//	GET    /api/modules               -> {"modules": [ModuleView...]}  the owner's PUBLISHED modules,
//	                                     each with its lesson (the front end needs nothing else)
//	GET    /api/modules/{slug}        -> ModuleView                     one of the owner's modules (any status)
//	GET    /api/modules/{slug}/report -> text/markdown                  its source report
//	DELETE /api/modules/{slug}        -> 204
//
// Every route is behind requireUser AND requireChatUser (modules are built through the chat agent, so
// they are visible to exactly the people who may chat). Owner isolation is in every query: another
// owner's slug is a 404, indistinguishable from a slug nobody has.
//
// There is NO HTTP write route: modules are written by the build pipeline (P4) through Put, which
// applies every limit below before the database's own CHECKs (migrations/002_modules.sql) do.

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"math"
	"net/http"
	"strings"
	"time"
	"unicode"
	"unicode/utf8"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
)

const (
	maxModulesPerOwner = 50
	maxModuleLesson    = 262144 // bytes of the lesson's JSON (strictly less than)
	maxModuleReport    = 204800 // bytes of report markdown (at most)
	maxModuleSources   = 262144 // bytes of sources / claims JSON (strictly less than)
	maxModuleQuality   = 65536
	maxModuleTitle     = 200 // characters
	maxModuleCostUSD   = 999999.9999
)

// Slugs a module may never take: words the app's routing or a later phase uses. A slug equal to a
// STATIC topic is refused by the register gate (P4), which knows the topic list; the front end also
// never lets a module shadow a static topic.
// A superset of lib/validate-module.mjs RESERVED_SLUGS (agenttools_test.go pins that).
var reservedModuleSlugs = map[string]bool{"home": true, "all": true, "api": true, "studio": true, "new": true, "mine": true,
	"modules": true, "assets": true}

// reservedModuleSlug: a reserved word, or a slug that would be a claim's chat thread (claim_chat.go).
func reservedModuleSlug(slug string) bool { return reservedModuleSlugs[slug] || isClaimThread(slug) }

// Module is one stored module, as Put takes it.
type Module struct {
	Slug     string
	Title    string
	Status   string          // "draft" | "published"
	Lesson   json.RawMessage // a JSON object
	ReportMD string
	Sources  json.RawMessage // a JSON array (nil = [])
	Claims   json.RawMessage // a JSON array (nil = [])
	Quality  json.RawMessage // a JSON object (nil = {})
	BuildID  string          // a UUID, or "" for none
	CostUSD  float64
}

// ModuleView is what the read API returns.
type ModuleView struct {
	Slug        string          `json:"slug"`
	Title       string          `json:"title"`
	Status      string          `json:"status"`
	Lesson      json.RawMessage `json:"lesson"`
	CostUSD     float64         `json:"cost_usd"`
	PublishedAt *time.Time      `json:"published_at"`
	UpdatedAt   time.Time       `json:"updated_at"`
}

// errModuleInvalid: Put refused the module itself (bad slug, too large, ...).
type errModuleInvalid struct{ msg string }

func (e errModuleInvalid) Error() string { return "module refused: " + e.msg }

// errModuleCap: the owner already has maxModulesPerOwner modules and this slug is a new one.
var errModuleCap = fmt.Errorf("module refused: an owner may keep at most %d modules", maxModulesPerOwner)

var errModuleNotFound = errors.New("no such module")

type moduleStore struct {
	pool *pgxpool.Pool
	// afterCount, when set (tests only), runs inside Put between the cap count and the write: it widens
	// the race window so a test can show the per-owner lock is what keeps racing Puts under the cap.
	afterCount func()
}

func newModuleStore(pool *pgxpool.Pool) *moduleStore { return &moduleStore{pool: pool} }

// jsonOf checks raw is JSON of the wanted kind ('{' object, '[' array) under limit bytes, and
// returns it compact. Empty -> def.
func jsonOf(raw json.RawMessage, kind byte, def string, limit int, name string) (json.RawMessage, error) {
	if len(raw) == 0 {
		return json.RawMessage(def), nil
	}
	c, err := canonical(raw)
	if err != nil || len(c) == 0 || c[0] != kind {
		want := "an object"
		if kind == '[' {
			want = "an array"
		}
		return nil, errModuleInvalid{name + " is not " + want}
	}
	if len(c) >= limit {
		return nil, errModuleInvalid{fmt.Sprintf("%s is %d bytes (limit %d)", name, len(c), limit)}
	}
	return c, nil
}

// validate checks m against every limit and returns it normalised (compact JSON, defaults).
func (m Module) validate() (Module, error) {
	if !slugRE.MatchString(m.Slug) {
		return m, errModuleInvalid{"slug must match ^[a-z0-9][a-z0-9-]{0,63}$"}
	}
	if reservedModuleSlug(m.Slug) {
		return m, errModuleInvalid{"slug is reserved"}
	}
	m.Title = strings.TrimSpace(m.Title)
	if n := utf8.RuneCountInString(m.Title); n == 0 || n > maxModuleTitle || !utf8.ValidString(m.Title) {
		return m, errModuleInvalid{fmt.Sprintf("title must be 1-%d characters", maxModuleTitle)}
	}
	if strings.IndexFunc(m.Title, unicode.IsControl) >= 0 {
		return m, errModuleInvalid{"title contains a control character"}
	}
	if m.Status != "draft" && m.Status != "published" {
		return m, errModuleInvalid{`status must be "draft" or "published"`}
	}
	if len(m.Lesson) == 0 {
		return m, errModuleInvalid{"lesson is missing"}
	}
	var err error
	if m.Lesson, err = jsonOf(m.Lesson, '{', "", maxModuleLesson, "lesson"); err != nil {
		return m, err
	}
	if len(m.ReportMD) > maxModuleReport {
		return m, errModuleInvalid{fmt.Sprintf("report is %d bytes (limit %d)", len(m.ReportMD), maxModuleReport)}
	}
	if !utf8.ValidString(m.ReportMD) || strings.ContainsRune(m.ReportMD, 0) {
		return m, errModuleInvalid{"report is not valid UTF-8 text"}
	}
	if m.Sources, err = jsonOf(m.Sources, '[', "[]", maxModuleSources, "sources"); err != nil {
		return m, err
	}
	if m.Claims, err = jsonOf(m.Claims, '[', "[]", maxModuleSources, "claims"); err != nil {
		return m, err
	}
	if m.Quality, err = jsonOf(m.Quality, '{', "{}", maxModuleQuality, "quality"); err != nil {
		return m, err
	}
	if m.BuildID != "" && !uuidRE.MatchString(m.BuildID) {
		return m, errModuleInvalid{"build_id is not a UUID"}
	}
	if math.IsNaN(m.CostUSD) || math.IsInf(m.CostUSD, 0) || m.CostUSD < 0 || m.CostUSD > maxModuleCostUSD {
		return m, errModuleInvalid{"cost_usd is out of range"}
	}
	return m, nil
}

// Put inserts or replaces the owner's module m.Slug (P4's register step calls it; no HTTP route
// does). A new slug beyond maxModulesPerOwner is refused with errModuleCap; replacing an existing
// slug never is. created_at survives a replace; published_at is set on first publish and kept on
// re-publish, cleared when the module goes back to draft.
func (s *moduleStore) Put(ctx context.Context, owner string, m Module) error {
	if !uuidRE.MatchString(owner) {
		return errModuleInvalid{"owner is not a user id"}
	}
	m, err := m.validate()
	if err != nil {
		return err
	}
	var buildID any
	if m.BuildID != "" {
		buildID = m.BuildID
	}
	err = pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		// One owner's Puts are serialised, so two racing new slugs cannot both pass the cap check.
		if _, err := tx.Exec(ctx, `SELECT pg_advisory_xact_lock(hashtext('rh-modules:' || $1))`, owner); err != nil {
			return err
		}
		var n int
		var exists bool
		if err := tx.QueryRow(ctx, `SELECT count(*), COALESCE(bool_or(slug = $2), false) FROM rh.modules WHERE owner_id = $1`, owner, m.Slug).Scan(&n, &exists); err != nil {
			return err
		}
		if !exists && n >= maxModulesPerOwner {
			return errModuleCap
		}
		if s.afterCount != nil {
			s.afterCount()
		}
		_, err := tx.Exec(ctx, `
INSERT INTO rh.modules (owner_id, slug, title, status, lesson, report_md, sources, claims, quality, build_id, cost_usd, published_at)
VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7::jsonb, $8::jsonb, $9::jsonb, $10, $11, CASE WHEN $4 = 'published' THEN now() END)
ON CONFLICT (owner_id, slug) DO UPDATE SET
  title = EXCLUDED.title, status = EXCLUDED.status, lesson = EXCLUDED.lesson, report_md = EXCLUDED.report_md,
  sources = EXCLUDED.sources, claims = EXCLUDED.claims, quality = EXCLUDED.quality, build_id = EXCLUDED.build_id,
  cost_usd = EXCLUDED.cost_usd, updated_at = now(),
  published_at = CASE WHEN EXCLUDED.status = 'published' THEN COALESCE(rh.modules.published_at, now()) END`,
			owner, m.Slug, m.Title, m.Status, string(m.Lesson), m.ReportMD, string(m.Sources), string(m.Claims), string(m.Quality), buildID, m.CostUSD)
		return err
	})
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) && pgErr.Code == "23514" { // check_violation: a limit the Go checks did not see (e.g. jsonb's own text form)
		return errModuleInvalid{"a size or format limit of the store (" + pgErr.ConstraintName + ")"}
	}
	return err
}

const moduleViewCols = `slug, title, status, lesson, cost_usd::float8, published_at, updated_at`

func scanModuleView(row pgx.Row) (ModuleView, error) {
	var v ModuleView
	var lesson []byte
	err := row.Scan(&v.Slug, &v.Title, &v.Status, &lesson, &v.CostUSD, &v.PublishedAt, &v.UpdatedAt)
	v.Lesson = lesson
	return v, err
}

// ListPublished is the owner's published modules, oldest first (the order cards appear in).
func (s *moduleStore) ListPublished(ctx context.Context, owner string) ([]ModuleView, error) {
	rows, err := s.pool.Query(ctx, `SELECT `+moduleViewCols+` FROM rh.modules WHERE owner_id = $1 AND status = 'published' ORDER BY published_at, slug`, owner)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []ModuleView{}
	for rows.Next() {
		v, err := scanModuleView(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, v)
	}
	return out, rows.Err()
}

func (s *moduleStore) Get(ctx context.Context, owner, slug string) (ModuleView, error) {
	v, err := scanModuleView(s.pool.QueryRow(ctx, `SELECT `+moduleViewCols+` FROM rh.modules WHERE owner_id = $1 AND slug = $2`, owner, slug))
	if errors.Is(err, pgx.ErrNoRows) {
		return v, errModuleNotFound
	}
	return v, err
}

func (s *moduleStore) Report(ctx context.Context, owner, slug string) (string, error) {
	var md string
	err := s.pool.QueryRow(ctx, `SELECT report_md FROM rh.modules WHERE owner_id = $1 AND slug = $2`, owner, slug).Scan(&md)
	if errors.Is(err, pgx.ErrNoRows) {
		return "", errModuleNotFound
	}
	return md, err
}

// GetPublished is one of the owner's PUBLISHED modules with its report (the MCP server's read):
// a draft is errModuleNotFound, exactly like a slug nobody has.
func (s *moduleStore) GetPublished(ctx context.Context, owner, slug string) (ModuleView, string, error) {
	var v ModuleView
	var lesson []byte
	var md string
	err := s.pool.QueryRow(ctx, `SELECT `+moduleViewCols+`, report_md FROM rh.modules WHERE owner_id = $1 AND slug = $2 AND status = 'published'`, owner, slug).
		Scan(&v.Slug, &v.Title, &v.Status, &lesson, &v.CostUSD, &v.PublishedAt, &v.UpdatedAt, &md)
	v.Lesson = lesson
	if errors.Is(err, pgx.ErrNoRows) {
		return v, "", errModuleNotFound
	}
	return v, md, err
}

// PublishedReports is the report of each of the owner's published modules, by slug (MCP search).
func (s *moduleStore) PublishedReports(ctx context.Context, owner string) (map[string]string, error) {
	rows, err := s.pool.Query(ctx, `SELECT slug, report_md FROM rh.modules WHERE owner_id = $1 AND status = 'published'`, owner)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := map[string]string{}
	for rows.Next() {
		var slug, md string
		if err := rows.Scan(&slug, &md); err != nil {
			return nil, err
		}
		out[slug] = md
	}
	return out, rows.Err()
}

// Delete removes the owner's module. In the same transaction, every book link to it turns
// topic_gone (books, design §2): the link and its gap cells are kept for the history, and its
// chapters count as uncovered again (bookgaps.go candidates).
func (s *moduleStore) Delete(ctx context.Context, owner, slug string) error {
	return pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		tag, err := tx.Exec(ctx, `DELETE FROM rh.modules WHERE owner_id = $1 AND slug = $2`, owner, slug)
		if err != nil {
			return err
		}
		if tag.RowsAffected() == 0 {
			return errModuleNotFound
		}
		return markModuleGone(ctx, tx, owner, slug)
	})
}

// ---------------------------------------------------------------- handlers

// modules serves /api/modules and /api/modules/... (registered as both patterns).
func (a *app) modules(w http.ResponseWriter, r *http.Request) {
	if a.moduleStore == nil {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "modules are not configured on this server"})
		return
	}
	u := userFrom(r)
	ctx, cancel := context.WithTimeout(r.Context(), 10*time.Second)
	defer cancel()
	rest, sub := strings.TrimPrefix(r.URL.Path, "/api/modules"), ""
	if rest == "" || rest == "/" {
		if r.Method != http.MethodGet {
			w.Header().Set("Allow", "GET")
			writeJSON(w, http.StatusMethodNotAllowed, map[string]string{"error": "GET only"})
			return
		}
		list, err := a.moduleStore.ListPublished(ctx, u.ID)
		if err != nil {
			log.Printf("modules list %s: %v", u.ID, err)
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "could not read modules"})
			return
		}
		writeJSON(w, http.StatusOK, map[string]any{"modules": list})
		return
	}
	parts := strings.Split(strings.TrimPrefix(rest, "/"), "/")
	slug := parts[0]
	switch {
	case len(parts) == 2 && parts[1] == "report":
		sub = "report"
	case len(parts) != 1:
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "no such route"})
		return
	}
	if !slugRE.MatchString(slug) {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "no such module"})
		return
	}
	notFound := func(err error) bool {
		if errors.Is(err, errModuleNotFound) {
			writeJSON(w, http.StatusNotFound, map[string]string{"error": "no such module"})
			return true
		}
		if err != nil {
			log.Printf("modules %s %s/%s: %v", r.Method, u.ID, slug, err)
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "could not read the module"})
			return true
		}
		return false
	}
	switch {
	case sub == "report" && r.Method == http.MethodGet:
		md, err := a.moduleStore.Report(ctx, u.ID, slug)
		if notFound(err) {
			return
		}
		w.Header().Set("Content-Type", "text/markdown; charset=utf-8")
		w.Header().Set("Cache-Control", "no-store")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		_, _ = w.Write([]byte(md))
	case sub == "" && r.Method == http.MethodGet:
		v, err := a.moduleStore.Get(ctx, u.ID, slug)
		if notFound(err) {
			return
		}
		writeJSON(w, http.StatusOK, v)
	case sub == "" && r.Method == http.MethodDelete:
		if notFound(a.moduleStore.Delete(ctx, u.ID, slug)) {
			return
		}
		w.Header().Set("Cache-Control", "no-store")
		w.WriteHeader(http.StatusNoContent)
	default:
		if sub == "report" {
			w.Header().Set("Allow", "GET")
		} else {
			w.Header().Set("Allow", "GET, DELETE")
		}
		writeJSON(w, http.StatusMethodNotAllowed, map[string]string{"error": "method not allowed"})
	}
}
