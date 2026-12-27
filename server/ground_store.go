package main

// The grounding claim store (claudedocs/grounding-design.md §3, §10): rh.ground_claims
// (migrations/013_ground_claims.sql), bound to one owner by the MCP tools (mcp_ground.go). The shapes,
// the form grammar and the checker are the pure package server/ground; this file adds what needs the
// database: ground resolution against the owner's PUBLISHED modules (and the built-in topics of the
// study index), the two-URL rule for a supported
// verdict, if_version, the per-owner cap, and reviewed.
//
// Write rules, in Go, deterministic, on every write (never an LLM):
//  1. ground.Validate: ids, kind, verdict presence (fiction has none), evidence for fact/convention,
//     enums, size caps, and the form parses (§5).
//  2. Every ground — the claim's, and those of a pattern's conditions and guards — RESOLVES: its
//     module names a built-in topic of the study index (first: idx.Topics, never a side section's
//     lesson; resolveTopic) or one of the owner's published modules; its path is an EVIDENCE-BEARING
//     text (claims.go requiredClaimPaths: explain paragraphs, glossary definitions, trail answers);
//     ground.QuoteIn(quote, text) holds for the lesson text at that path or, for a module only, for
//     the stored source text (rh.module_sources of the module's build) of a module claim AT THAT
//     PATH; and the quote is at least minQuoteChars long after ground.NormQuote.
//  3. verdict "supported" needs ≥2 distinct source URLs: the cites' urls plus the urls the grounds
//     resolve to (module: every module claim at the path when the quote is in the lesson text; only
//     the claims whose source text holds the quote when it is found there. Topic: the sources of the
//     concept that holds the path, or a glossary entry's own source), each fragment-stripped.
//  4. if_version, when given, equals the stored version (0: the claim must not exist yet).
//  5. A write whose content differs bumps version and resets reviewed; an identical put is not a
//     write (version and reviewed are kept). Only Review sets reviewed (and bumps version), reached
//     ONLY from POST /api/ground/review (ground_web.go) under the operator's own session, on the
//     version they saw. MCP and the owner API cannot set it: agents share the MCP bearer token.
//
// Each claim is written or refused on its own: a refusal, or the store failing on one claim, is that
// claim's result; the call fails as a whole only for a bad domain, owner or batch size.

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"regexp"
	"slices"
	"sort"
	"strconv"
	"strings"
	"unicode/utf8"

	"github.com/ZacxDev/tangent/server/ground"
	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
)

const maxGroundClaimsPerOwner = 5000

var errGroundClaimNotFound = errors.New("no such claim")

// errGroundInput is a call the store refuses as a whole (bad domain, empty batch, ...): its message
// is for the caller.
type errGroundInput struct{ msg string }

func (e errGroundInput) Error() string { return e.msg }

func groundInput(format string, a ...any) error { return errGroundInput{fmt.Sprintf(format, a...)} }

type groundStore struct {
	pool   *pgxpool.Pool
	topics *studyIndex // the built-in topics grounds may also name; nil: modules only
}

func (s *groundStore) resolver(owner string) *groundResolver {
	return newGroundResolver(s.pool, owner, s.topics)
}

// groundPutResult is one claim's outcome in put_claims.
type groundPutResult struct {
	ID        string `json:"id"`
	Result    string `json:"result"` // "ok" | "refused: <reason>"
	Version   int    `json:"version,omitempty"`
	Unchanged bool   `json:"unchanged,omitempty"` // identical to the stored claim: nothing written
}

// ---------------------------------------------------------------- ground resolution

type groundModule struct {
	lesson  map[string]any
	claims  []claim
	buildID string
	sources map[string]string // fragment-stripped url -> stored text (loaded on first need)
}

// groundResolver resolves grounds against one owner's published modules, loading each module once,
// and then against the built-in topics of the study index.
type groundResolver struct {
	pool     *pgxpool.Pool
	owner    string
	topics   *studyIndex
	mods     map[string]*groundModule // nil value: not a published module of the owner
	lessons  map[string]map[string]any
	topicSet map[string]*studyTopic // idx.Topics by slug (built lazily; no section lessons)
}

func newGroundResolver(pool *pgxpool.Pool, owner string, topics *studyIndex) *groundResolver {
	return &groundResolver{pool: pool, owner: owner, topics: topics, mods: map[string]*groundModule{}, lessons: map[string]map[string]any{}}
}

func (r *groundResolver) module(ctx context.Context, slug string) (*groundModule, error) {
	if m, ok := r.mods[slug]; ok {
		return m, nil
	}
	var lesson, claims []byte
	var buildID string
	err := r.pool.QueryRow(ctx, `SELECT lesson, claims, COALESCE(build_id::text, '') FROM rh.modules WHERE owner_id = $1 AND slug = $2 AND status = 'published'`,
		r.owner, slug).Scan(&lesson, &claims, &buildID)
	if errors.Is(err, pgx.ErrNoRows) {
		r.mods[slug] = nil
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	m := &groundModule{buildID: buildID}
	if err := json.Unmarshal(lesson, &m.lesson); err != nil {
		return nil, fmt.Errorf("module %s lesson: %w", slug, err)
	}
	if err := json.Unmarshal(claims, &m.claims); err != nil {
		return nil, fmt.Errorf("module %s claims: %w", slug, err)
	}
	r.mods[slug] = m
	return m, nil
}

func (r *groundResolver) sources(ctx context.Context, m *groundModule) (map[string]string, error) {
	if m.sources != nil {
		return m.sources, nil
	}
	m.sources = map[string]string{}
	if m.buildID == "" {
		return m.sources, nil
	}
	rows, err := r.pool.Query(ctx, `SELECT url, text FROM rh.module_sources WHERE build_id = $1::uuid`, m.buildID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	for rows.Next() {
		var u, text string
		if err := rows.Scan(&u, &text); err != nil {
			return nil, err
		}
		m.sources[u] = text
	}
	return m.sources, rows.Err()
}

// resolve checks one ground (§3 rule 3). ok false: why says what failed. urls: the source urls the
// ground resolves to (rule 2).
func (r *groundResolver) resolve(ctx context.Context, g ground.Ground) (urls []string, why string, err error) {
	urls, why, err = r.resolveAt(ctx, g)
	if err != nil || why != "" {
		return nil, why, err
	}
	// The claims gate's floor (claims.go minQuoteChars): a shorter quote ("in", "the") identifies no
	// passage. Checked once the quote is found, so a quote that is nowhere still says so.
	if len([]rune(ground.NormQuote(g.Quote))) < minQuoteChars {
		return nil, fmt.Sprintf("quote is too short to identify the passage (at least %d characters after normalising)", minQuoteChars), nil
	}
	return urls, "", nil
}

// evidenceText is the text at path when path is one of the lesson's EVIDENCE-BEARING fields: the set
// the claims gate requires a claim on (claims.go requiredClaimPaths: explain paragraphs, glossary
// definitions, trail answers). Titles, ids, checks (and their misconceptions: wrong answers), source
// labels and the rest are text, but not evidence. why says what failed.
func evidenceText(lesson map[string]any, kind, slug, path string) (string, string) {
	why := fmt.Sprintf("path %q is not a text field of %s %s's lesson that carries evidence (an explain paragraph, a glossary definition or a trail answer: lesson.concepts[0].explain[1], lesson.glossary.<key>.def, lesson.concepts[0].trails[1].a)", path, kind, slug)
	if !slices.Contains(requiredClaimPaths(lesson), path) {
		return "", why
	}
	text, ok := lessonText(map[string]any{"lesson": lesson}, path)
	if !ok {
		return "", why
	}
	return text, ""
}

// resolveAt resolves g's module (a built-in topic first, as every other tool serves one on a shared
// slug — mcp_modules.go), path and quote; resolve adds the length floor.
func (r *groundResolver) resolveAt(ctx context.Context, g ground.Ground) (urls []string, why string, err error) {
	if t := r.topic(g.Module); t != nil {
		return r.resolveTopic(t, g)
	}
	m, err := r.module(ctx, g.Module)
	if err != nil {
		return nil, "", err
	}
	if m == nil {
		return nil, fmt.Sprintf("module %q is not one of the operator's published modules, nor a built-in topic (list_topics: kind \"module\" or \"topic\")", g.Module), nil
	}
	text, why := evidenceText(m.lesson, "module", g.Module, g.Path)
	if why != "" {
		return nil, why, nil
	}
	var atPath []claim
	for _, c := range m.claims {
		if c.Path == g.Path {
			atPath = append(atPath, c)
		}
	}
	if ground.QuoteIn(g.Quote, text) {
		for _, c := range atPath {
			urls = append(urls, stripFragment(c.URL))
		}
		return urls, "", nil
	}
	src, err := r.sources(ctx, m)
	if err != nil {
		return nil, "", err
	}
	for _, c := range atPath {
		if t, ok := src[stripFragment(c.URL)]; ok && ground.QuoteIn(g.Quote, t) {
			urls = append(urls, stripFragment(c.URL))
		}
	}
	if len(urls) == 0 {
		return nil, fmt.Sprintf("quote is not verbatim in module %s at %s, nor in a source the module cites for that path (compared ignoring case, whitespace and quote characters)", g.Module, g.Path), nil
	}
	return urls, "", nil
}

// topic is the built-in topic with exactly this slug, or nil: idx.Topics only. The side sections'
// lessons (Amberstory's everything-but-the-metal, ...) share bySlug but are NOT topics: a claim about a
// section resting on the section itself would be circular evidence.
func (r *groundResolver) topic(slug string) *studyTopic {
	if r.topics == nil {
		return nil
	}
	if r.topicSet == nil {
		r.topicSet = make(map[string]*studyTopic, len(r.topics.Topics))
		for _, t := range r.topics.Topics {
			r.topicSet[t.Slug] = t
		}
	}
	return r.topicSet[slug]
}

// topicLessonKeys are the fields of a study-index topic record (tools/export-study.mjs topicRecord)
// that are its LESSON, under the module lesson's names: the module path grammar reads them as
// lesson.<key>. The rest (report, anchors, slug, category, ...) is not lesson text, as report_md is
// not for a module.
var topicLessonKeys = map[string]string{"lessonTitle": "title", "scenario": "scenario", "recap": "recap", "concepts": "concepts", "transfer": "transfer", "glossary": "glossary"}

// topicLesson is a built-in topic's lesson as a generic document, built once per resolver from the
// study index record get_concept serves (explain text with glossary markers stripped, as the page
// shows it; glossary and trails as the lesson has them).
func (r *groundResolver) topicLesson(t *studyTopic) (map[string]any, error) {
	if l, ok := r.lessons[t.Slug]; ok {
		return l, nil
	}
	b, err := json.Marshal(t)
	if err != nil {
		return nil, err
	}
	var rec map[string]any
	if err := json.Unmarshal(b, &rec); err != nil {
		return nil, err
	}
	l := map[string]any{}
	for from, to := range topicLessonKeys {
		if v, ok := rec[from]; ok {
			l[to] = v
		}
	}
	r.lessons[t.Slug] = l
	return l, nil
}

var (
	topicConceptPathRE  = regexp.MustCompile(`^lesson\.concepts\[(\d+)\]\.`)
	topicGlossaryPathRE = regexp.MustCompile(`^lesson\.glossary\.([A-Za-z0-9_-]+)\.`)
)

// resolveTopic checks a ground into a built-in topic: the quote must be verbatim in the lesson text at
// path (a topic has no stored source texts to fall back on). Its urls (rule 2): the sources of the
// concept holding the path (an explain paragraph or a trail answer of lesson.concepts[i]), or for a
// glossary definition (lesson.glossary.<key>.def) that entry's own source.
func (r *groundResolver) resolveTopic(t *studyTopic, g ground.Ground) (urls []string, why string, err error) {
	l, err := r.topicLesson(t)
	if err != nil {
		return nil, "", fmt.Errorf("topic %s lesson: %w", t.Slug, err)
	}
	text, why := evidenceText(l, "topic", t.Slug, g.Path)
	if why != "" {
		return nil, why, nil
	}
	if !ground.QuoteIn(g.Quote, text) {
		return nil, fmt.Sprintf("quote is not verbatim in topic %s at %s (compared ignoring case, whitespace and quote characters)", t.Slug, g.Path), nil
	}
	seen := map[string]bool{}
	if m := topicConceptPathRE.FindStringSubmatch(g.Path); m != nil {
		i, _ := strconv.Atoi(m[1]) // lessonText resolved the path: i is a concept index
		for _, src := range t.Concepts[i].Sources {
			if src.URL != "" {
				add(&urls, seen, src.URL)
			}
		}
	} else if m := topicGlossaryPathRE.FindStringSubmatch(g.Path); m != nil {
		gl, _ := l["glossary"].(map[string]any)
		if e, ok := gl[m[1]].(map[string]any); ok {
			if u := glossSource(e); u != "" {
				add(&urls, seen, u)
			}
		}
	}
	return urls, "", nil
}

// statuses sets each ground's read-time status: "ok" or "missing".
func (r *groundResolver) statuses(ctx context.Context, c *ground.Claim) error {
	for i := range c.Grounds {
		_, why, err := r.resolve(ctx, c.Grounds[i])
		if err != nil {
			return err
		}
		c.Grounds[i].Status = "ok"
		if why != "" {
			c.Grounds[i].Status = "missing"
		}
	}
	return nil
}

// formGrounds is every ground inside a pattern form's conditions and guards.
func formGrounds(c *ground.Claim) []ground.Ground {
	if c.Form == nil {
		return nil
	}
	raw, _ := json.Marshal(c.Form)
	f, err := ground.ParseForm(raw)
	if err != nil || f.Pattern == nil {
		return nil
	}
	var out []ground.Ground
	for _, rs := range [][]ground.Rule{f.Pattern.Conditions, f.Pattern.Guards} {
		for _, r := range rs {
			out = append(out, r.Grounds...)
		}
	}
	return out
}

// ---------------------------------------------------------------- rows

const groundCols = `domain, id, kind, statement, verdict, verdict_reason, confidence, period, region, departs, options, note, reviewed, version, form, grounds, cites`

func scanGroundClaim(row pgx.Row) (ground.Claim, error) {
	var c ground.Claim
	var options, form, grounds, cites []byte
	if err := row.Scan(&c.Domain, &c.ID, &c.Kind, &c.Statement, &c.Verdict, &c.VerdictReason, &c.Confidence, &c.Period, &c.Region,
		&c.Departs, &options, &c.Note, &c.Reviewed, &c.Version, &form, &grounds, &cites); err != nil {
		return c, err
	}
	for _, f := range []struct {
		raw []byte
		out any
	}{{options, &c.Options}, {grounds, &c.Grounds}, {cites, &c.Cites}} {
		if err := json.Unmarshal(f.raw, f.out); err != nil {
			return c, err
		}
	}
	if form != nil {
		if err := json.Unmarshal(form, &c.Form); err != nil {
			return c, err
		}
	}
	return c, nil
}

func canonicalOf(v any) string {
	b, _ := ground.Canonical(v)
	return string(b)
}

// content is the claim minus what the store owns (reviewed, version, ground status): two claims with
// equal content are the same write.
func content(c ground.Claim) string {
	c.Reviewed, c.Version = false, 0
	gs := make([]ground.Ground, len(c.Grounds))
	for i, g := range c.Grounds {
		g.Status = ""
		gs[i] = g
	}
	c.Grounds = gs
	return canonicalOf(c)
}

// ---------------------------------------------------------------- writes

// Put applies §3 to each claim independently: one refused claim never blocks another.
func (s *groundStore) Put(ctx context.Context, owner, domain string, in []ground.ClaimIn) ([]groundPutResult, error) {
	if !uuidRE.MatchString(owner) {
		return nil, groundInput("owner is not a user id")
	}
	if !ground.NameRE.MatchString(domain) {
		return nil, groundInput("domain %q must match %s", domain, ground.NameRE)
	}
	if len(in) == 0 || len(in) > ground.MaxClaimsInPut {
		return nil, groundInput("claims must hold 1-%d claims", ground.MaxClaimsInPut)
	}
	seen := map[string]bool{}
	res := s.resolver(owner)
	out := make([]groundPutResult, 0, len(in))
	for _, ci := range in {
		r := groundPutResult{ID: ci.ID}
		if seen[ci.ID] {
			r.Result = "refused: the same id appears twice in this call"
			out = append(out, r)
			continue
		}
		seen[ci.ID] = true
		reason, err := s.putOne(ctx, res, owner, domain, ci, &r)
		if err != nil {
			// The store's own failure on THIS claim (its transaction rolled back): this claim's
			// refusal, never the whole call's, so every claim gets a result.
			log.Printf("put_claims %s/%s: %v", domain, ci.ID, err)
			reason, r.Version, r.Unchanged = "the store could not write this claim", 0, false
		}
		if reason != "" {
			r.Result = "refused: " + reason
		} else {
			r.Result = "ok"
		}
		out = append(out, r)
	}
	return out, nil
}

// putOne returns a refusal reason, or "" when written (or unchanged); err is the store's own failure.
func (s *groundStore) putOne(ctx context.Context, res *groundResolver, owner, domain string, in ground.ClaimIn, r *groundPutResult) (string, error) {
	c, err := ground.Validate(domain, in)
	if err != nil {
		return err.Error(), nil
	}
	// Rule 3 (resolution) and rule 2 (two distinct URLs for supported).
	urls := map[string]bool{}
	for _, ct := range c.Cites {
		urls[stripFragment(ct.URL)] = true
	}
	for i, g := range c.Grounds {
		got, why, err := res.resolve(ctx, g)
		if err != nil {
			return "", err
		}
		if why != "" {
			return fmt.Sprintf("grounds[%d]: %s", i, why), nil
		}
		for _, u := range got {
			urls[u] = true
		}
	}
	for i, g := range formGrounds(&c) {
		if _, why, err := res.resolve(ctx, g); err != nil {
			return "", err
		} else if why != "" {
			return fmt.Sprintf("form ground %d (%s %s): %s", i, g.Module, g.Path, why), nil
		}
	}
	if c.Verdict != nil && *c.Verdict == "supported" && len(urls) < 2 {
		return fmt.Sprintf("verdict supported needs evidence from at least 2 distinct source URLs (cites plus the module claims the grounds resolve to); found %d. Add a second source, or use verdict single-source", len(urls)), nil
	}

	var reason string
	err = pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		if _, err := tx.Exec(ctx, `SELECT pg_advisory_xact_lock(hashtext('rh-ground:' || $1))`, owner); err != nil {
			return err
		}
		old, err := scanGroundClaim(tx.QueryRow(ctx, `SELECT `+groundCols+` FROM rh.ground_claims WHERE owner_id = $1 AND domain = $2 AND id = $3`, owner, domain, c.ID))
		exists := err == nil
		if err != nil && !errors.Is(err, pgx.ErrNoRows) {
			return err
		}
		if in.IfVersion != nil && *in.IfVersion != old.Version {
			reason = fmt.Sprintf("stale: if_version is %d but the stored version is %d; re-read the claim (get_claim) and retry", *in.IfVersion, old.Version)
			r.Version = old.Version
			return nil
		}
		if exists && content(old) == content(c) {
			r.Version, r.Unchanged = old.Version, true
			return nil
		}
		if !exists {
			var n int
			if err := tx.QueryRow(ctx, `SELECT count(*) FROM rh.ground_claims WHERE owner_id = $1`, owner).Scan(&n); err != nil {
				return err
			}
			if n >= maxGroundClaimsPerOwner {
				reason = fmt.Sprintf("an owner may keep at most %d claims", maxGroundClaimsPerOwner)
				return nil
			}
		}
		var form any
		if c.Form != nil {
			form = canonicalOf(c.Form)
		}
		return tx.QueryRow(ctx, `
INSERT INTO rh.ground_claims (owner_id, domain, id, kind, statement, verdict, verdict_reason, confidence, period, region, departs, options, note, form, grounds, cites)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12::jsonb, $13, $14::jsonb, $15::jsonb, $16::jsonb)
ON CONFLICT (owner_id, domain, id) DO UPDATE SET
  kind = EXCLUDED.kind, statement = EXCLUDED.statement, verdict = EXCLUDED.verdict, verdict_reason = EXCLUDED.verdict_reason,
  confidence = EXCLUDED.confidence, period = EXCLUDED.period, region = EXCLUDED.region, departs = EXCLUDED.departs,
  options = EXCLUDED.options, note = EXCLUDED.note, form = EXCLUDED.form, grounds = EXCLUDED.grounds, cites = EXCLUDED.cites,
  reviewed = false, reviewed_at = NULL, version = rh.ground_claims.version + 1, updated_at = now()
RETURNING version`,
			owner, domain, c.ID, c.Kind, c.Statement, c.Verdict, c.VerdictReason, c.Confidence, c.Period, c.Region, c.Departs,
			canonicalOf(c.Options), c.Note, form, canonicalOf(c.Grounds), canonicalOf(c.Cites)).Scan(&r.Version)
	})
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) && pgErr.Code == "23514" {
		return "a size or format limit of the store (" + pgErr.ConstraintName + ")", nil
	}
	return reason, err
}

// errGroundStale: the claim's version is not the one the reviewer saw.
type errGroundStale struct{ have, saw int }

func (e errGroundStale) Error() string {
	return fmt.Sprintf("stale: the claim is at version %d, you reviewed version %d; reload it and review again", e.have, e.saw)
}

// Review sets the operator's review mark (and, when given, the note) on the claim AS OF ifVersion:
// a different stored version is errGroundStale, so a mark never lands on content the reviewer did
// not see. It bumps the version. Its only caller is POST /api/ground/review (the session user).
func (s *groundStore) Review(ctx context.Context, owner, domain, id string, reviewed bool, note *string, ifVersion int) (int, error) {
	if note != nil {
		if err := groundText(*note, "note", ground.MaxLongText); err != nil {
			return 0, err
		}
	}
	var v int
	err := s.pool.QueryRow(ctx, `UPDATE rh.ground_claims SET reviewed = $4, reviewed_at = CASE WHEN $4 THEN now() END,
		note = CASE WHEN $5::boolean THEN $6 ELSE note END, version = version + 1, updated_at = now()
		WHERE owner_id = $1 AND domain = $2 AND id = $3 AND version = $7 RETURNING version`, owner, domain, id, reviewed, note != nil, note, ifVersion).Scan(&v)
	if !errors.Is(err, pgx.ErrNoRows) {
		return v, err
	}
	var have int
	err = s.pool.QueryRow(ctx, `SELECT version FROM rh.ground_claims WHERE owner_id = $1 AND domain = $2 AND id = $3`, owner, domain, id).Scan(&have)
	if errors.Is(err, pgx.ErrNoRows) {
		return 0, errGroundClaimNotFound
	}
	if err != nil {
		return 0, err
	}
	return have, errGroundStale{have: have, saw: ifVersion}
}

func groundText(s, name string, max int) error {
	if !utf8.ValidString(s) || strings.ContainsRune(s, 0) {
		return groundInput("%s is not valid UTF-8 text", name)
	}
	if n := utf8.RuneCountInString(s); n > max {
		return groundInput("%s is %d characters (limit %d)", name, n, max)
	}
	return nil
}

// ---------------------------------------------------------------- reads

// Get is one claim with its grounds' read-time status.
func (s *groundStore) Get(ctx context.Context, owner, domain, id string) (ground.Claim, error) {
	c, err := scanGroundClaim(s.pool.QueryRow(ctx, `SELECT `+groundCols+` FROM rh.ground_claims WHERE owner_id = $1 AND domain = $2 AND id = $3`, owner, domain, id))
	if errors.Is(err, pgx.ErrNoRows) {
		return c, errGroundClaimNotFound
	}
	if err != nil {
		return c, err
	}
	return c, s.resolver(owner).statuses(ctx, &c)
}

// List is the owner's claims (all domains when domain is ""), by domain then id, without statuses.
func (s *groundStore) List(ctx context.Context, owner, domain string) ([]ground.Claim, error) {
	rows, err := s.pool.Query(ctx, `SELECT `+groundCols+` FROM rh.ground_claims WHERE owner_id = $1 AND ($2 = '' OR domain = $2) ORDER BY domain, id`, owner, domain)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []ground.Claim{}
	for rows.Next() {
		c, err := scanGroundClaim(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, c)
	}
	return out, rows.Err()
}

// Export is the §8 lock of the owner's claims in domains, grounds' status computed now.
func (s *groundStore) Export(ctx context.Context, owner string, domains []string) (*ground.Lock, error) {
	if len(domains) == 0 {
		return nil, groundInput("domains is empty: name at least one domain")
	}
	for _, d := range domains {
		if !ground.NameRE.MatchString(d) {
			return nil, groundInput("domain %q must match %s", d, ground.NameRE)
		}
	}
	ds := append([]string(nil), domains...)
	sort.Strings(ds)
	rows, err := s.pool.Query(ctx, `SELECT `+groundCols+` FROM rh.ground_claims WHERE owner_id = $1 AND domain = ANY($2) ORDER BY domain, id`, owner, ds)
	if err != nil {
		return nil, err
	}
	var cs []ground.Claim
	for rows.Next() {
		c, err := scanGroundClaim(rows)
		if err != nil {
			rows.Close()
			return nil, err
		}
		cs = append(cs, c)
	}
	rows.Close()
	if err := rows.Err(); err != nil {
		return nil, err
	}
	res := s.resolver(owner)
	for i := range cs {
		if err := res.statuses(ctx, &cs[i]); err != nil {
			return nil, err
		}
	}
	return ground.LockOf(ds, cs)
}

// CheckGrounding runs the checker against LIVE claims: the lock is exported, written and re-read
// exactly as the CLI reads a committed one, so the report is the CLI's for the same inputs.
func (s *groundStore) CheckGrounding(ctx context.Context, owner string, facts, bindings []byte, domains []string) (*ground.Report, error) {
	f, err := ground.ParseFacts(facts)
	if err != nil {
		return nil, err
	}
	b, err := ground.ParseBindings(bindings)
	if err != nil {
		return nil, err
	}
	if len(domains) == 0 {
		domains = b.Domains
	}
	l, err := s.Export(ctx, owner, domains)
	if err != nil {
		return nil, err
	}
	raw, err := ground.MarshalLock(l)
	if err != nil {
		return nil, err
	}
	pl, err := ground.ParseLock(raw)
	if err != nil {
		return nil, err
	}
	return ground.Check(pl, f, b)
}

// splitGroundID reads "<domain>/<id>" (trimmed, lower-cased).
func splitGroundID(s string) (string, string, bool) {
	return ground.SplitClaimID(strings.ToLower(strings.TrimSpace(s)))
}
