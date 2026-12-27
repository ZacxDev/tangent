package main

// The module-build spend ledger and the price book behind the hard per-build cap.
//
// A build (one "build me a module" run) gets a row in rh.module_builds with a cap (BUILD_CAP_USD,
// default $5). While it runs, every model call the LLM proxy forwards — and every backend-made
// call through callOpenRouterBilled — is billed to it:
//
//   Reserve  before forwarding: grant min(worst-case cost, what is left of the cap); refuse when
//            not even a minimal call fits. Runs under SELECT … FOR UPDATE on the build row, so
//            concurrent reservations serialise and spent + reserved can never pass the cap.
//   Settle   after the call: move the reservation to spent at the ACTUAL cost OpenRouter reports
//            (usage.cost), or at the full reservation when no cost arrived (conservative).
//   Release  when nothing was sent upstream.
//
// How hard is the cap: every reservation is an upper bound on the call's cost. Output: max_tokens
// is clamped (floored) to what the grant covers. Input: tokens are bounded by the request's UTF-8
// byte count plus template overhead (llmproxy.go estimateInputTokens — byte-level BPE tokens are
// >= 1 byte each). Prices are the highest tier the model has. So spent never passes the cap for
// those token kinds. Not bounded here: charges outside token pricing that a request could opt
// into (OpenRouter plugins such as web search) — the agent's requests do not use them; Settle
// records the real cost whatever it is and logs any call that exceeded its reservation.
//
// Money is held as int64 units of $0.0001 (the column scale); every USD → units conversion
// rounds UP, so rounding only ever over-counts spend.

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"math"
	"net/http"
	"strconv"
	"strings"
	"sync"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
)

const usdUnits = 10000 // units per dollar: numeric(10,4)

// usdToUnitsCeil converts dollars to ledger units, rounding UP. The 1e-6 slack absorbs float
// noise (0.3*10000 = 2999.9999999999995) without rounding a genuine fraction down.
func usdToUnitsCeil(usd float64) int64 {
	if usd <= 0 || math.IsNaN(usd) {
		return 0
	}
	if math.IsInf(usd, 1) {
		return math.MaxInt64 / 4
	}
	return int64(math.Ceil(usd*usdUnits - 1e-6))
}

func unitsToUSD(u int64) float64 { return float64(u) / usdUnits }

// unitsSQL renders units as a numeric literal string ("4.9963") for a $n::numeric parameter.
func unitsSQL(u int64) string {
	neg := ""
	if u < 0 {
		neg, u = "-", -u
	}
	return fmt.Sprintf("%s%d.%04d", neg, u/usdUnits, u%usdUnits)
}

// ---------------------------------------------------------------- prices

// modelPrice is USD per token (prompt/completion) and per request. Each is the MAXIMUM over the
// base price and every conditional override (long-context tiers, time windows, cache writes), so
// an estimate built from it is an upper bound whichever tier OpenRouter actually bills.
type modelPrice struct {
	Prompt, Completion, Request float64
	MaxCompletionTokens         int // top_provider.max_completion_tokens, else context_length; 0 = unknown
}

var errPricesUnavailable = errors.New("model prices unavailable")

// priceBook holds OpenRouter prices for the models a build may use, fetched from
// GET {upstream}/models at startup and every refresh interval. A failed refresh keeps the last
// good prices; with none ever loaded, priceFor fails and no build can start (fail closed).
type priceBook struct {
	upstream, key string
	path          string // "/models" (chat models), or "/embeddings/models" (OpenRouter lists embedding models apart)
	models        []string
	client        *http.Client

	mu     sync.RWMutex
	prices map[string]modelPrice
	at     time.Time
}

func newPriceBook(upstream, key string, models ...string) *priceBook {
	return newPriceBookAt("/models", upstream, key, models...)
}

// newEmbedPriceBook prices embedding models: OpenRouter lists them at /embeddings/models, NOT in
// /models (design §5.2.3: 0 of 491 /models ids contained "embed"). Its own book, so an embedding
// price that fails to load never stops module builds, and the reverse.
func newEmbedPriceBook(upstream, key string, models ...string) *priceBook {
	return newPriceBookAt("/embeddings/models", upstream, key, models...)
}

func newPriceBookAt(path, upstream, key string, models ...string) *priceBook {
	var ms []string
	seen := map[string]bool{}
	for _, m := range models {
		if m != "" && !seen[m] {
			seen[m] = true
			ms = append(ms, m)
		}
	}
	return &priceBook{upstream: strings.TrimRight(upstream, "/"), key: key, path: path, models: ms,
		client: &http.Client{Timeout: 30 * time.Second, Transport: &http.Transport{Proxy: http.ProxyFromEnvironment}}}
}

// parsePrice reads an OpenRouter price string. "-1" (router models with no fixed price), empty,
// negative or non-finite values are refused: such a model cannot be budgeted.
func parsePrice(s string) (float64, bool) {
	if s == "" {
		return 0, false
	}
	f, err := strconv.ParseFloat(s, 64)
	if err != nil || f < 0 || math.IsNaN(f) || math.IsInf(f, 0) {
		return 0, false
	}
	return f, true
}

func (b *priceBook) refresh(ctx context.Context) error {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, b.upstream+b.path, nil)
	if err != nil {
		return err
	}
	if b.key != "" {
		req.Header.Set("Authorization", "Bearer "+b.key)
	}
	resp, err := b.client.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("GET %s: HTTP %d", b.path, resp.StatusCode)
	}
	type priceObj map[string]any
	var doc struct {
		Data []struct {
			ID            string `json:"id"`
			ContextLength int    `json:"context_length"`
			Pricing       struct {
				Prompt          string     `json:"prompt"`
				Completion      string     `json:"completion"`
				Request         string     `json:"request"`
				InputCacheWrite string     `json:"input_cache_write"`
				Reasoning       string     `json:"internal_reasoning"`
				Overrides       []priceObj `json:"overrides"`
			} `json:"pricing"`
			TopProvider struct {
				MaxCompletionTokens int `json:"max_completion_tokens"`
			} `json:"top_provider"`
		} `json:"data"`
	}
	if err := json.NewDecoder(http.MaxBytesReader(nil, resp.Body, 64<<20)).Decode(&doc); err != nil {
		return fmt.Errorf("GET %s: %w", b.path, err)
	}
	want := map[string]bool{}
	for _, m := range b.models {
		want[m] = true
	}
	got := map[string]modelPrice{}
	for _, d := range doc.Data {
		if !want[d.ID] {
			continue
		}
		pr := d.Pricing
		prompt, ok1 := parsePrice(pr.Prompt)
		completion, ok2 := parsePrice(pr.Completion)
		if !ok1 || !ok2 {
			log.Printf("prices: %s has no usable prompt/completion price (%q/%q): builds cannot use it", d.ID, pr.Prompt, pr.Completion)
			continue
		}
		mp := modelPrice{Prompt: prompt, Completion: completion}
		if v, ok := parsePrice(pr.Request); ok {
			mp.Request = v
		}
		if v, ok := parsePrice(pr.InputCacheWrite); ok && v > mp.Prompt {
			mp.Prompt = v
		}
		if v, ok := parsePrice(pr.Reasoning); ok && v > mp.Completion {
			mp.Completion = v
		}
		for _, o := range pr.Overrides {
			for k, dst := range map[string]*float64{"prompt": &mp.Prompt, "input_cache_write": &mp.Prompt,
				"completion": &mp.Completion, "internal_reasoning": &mp.Completion, "request": &mp.Request} {
				if s, ok := o[k].(string); ok {
					if v, ok := parsePrice(s); ok && v > *dst {
						*dst = v
					}
				}
			}
		}
		mp.MaxCompletionTokens = d.TopProvider.MaxCompletionTokens
		if mp.MaxCompletionTokens <= 0 {
			mp.MaxCompletionTokens = d.ContextLength
		}
		got[d.ID] = mp
	}
	b.mu.Lock()
	defer b.mu.Unlock()
	if b.prices == nil {
		b.prices = map[string]modelPrice{}
	}
	for id, mp := range got {
		b.prices[id] = mp
	}
	b.at = time.Now()
	for _, m := range b.models {
		if _, ok := got[m]; !ok {
			return fmt.Errorf("GET %s: no usable price for %s", b.path, m)
		}
	}
	return nil
}

func (b *priceBook) priceFor(model string) (modelPrice, error) {
	if b == nil {
		return modelPrice{}, errPricesUnavailable
	}
	b.mu.RLock()
	defer b.mu.RUnlock()
	mp, ok := b.prices[model]
	if !ok {
		return modelPrice{}, fmt.Errorf("%w for %s", errPricesUnavailable, model)
	}
	return mp, nil
}

// ready reports whether every model this book tracks has a price.
func (b *priceBook) ready() error {
	if b == nil || len(b.models) == 0 {
		return errPricesUnavailable
	}
	for _, m := range b.models {
		if _, err := b.priceFor(m); err != nil {
			return err
		}
	}
	return nil
}

// Run refreshes now and then every interval until ctx ends. Failures are logged; the last good
// prices stay in force.
func (b *priceBook) Run(ctx context.Context, every time.Duration) {
	for {
		rctx, cancel := context.WithTimeout(ctx, time.Minute)
		if err := b.refresh(rctx); err != nil {
			log.Printf("prices: refresh failed (builds use the last good prices; none = builds refused): %v", err)
		}
		cancel()
		select {
		case <-ctx.Done():
			return
		case <-time.After(every):
		}
	}
}

// ---------------------------------------------------------------- ledger

var (
	errBuildRunning    = errors.New("a module build is already running on this instance")
	errBuildNotRunning = errors.New("build is not running")
	errNoReservation   = errors.New("unknown or already-settled reservation")
	// errBuildStatusChanged: MarkRecovered found the build no longer in the status it was read in.
	errBuildStatusChanged = errors.New("the build's status changed meanwhile")
	errAlreadyCorrected   = errors.New("this call's spend was already corrected")
)

// budgetExceededError: not even a minimal call fits in what is left of the build's cap.
type budgetExceededError struct{ CapUnits, SpentUnits int64 }

func (e *budgetExceededError) Error() string {
	return fmt.Sprintf("Build budget of $%.2f reached ($%.2f spent); stop and tell the learner.",
		unitsToUSD(e.CapUnits), unitsToUSD(e.SpentUnits))
}

type moduleBuild struct {
	ID, OwnerID, Slug, Status           string
	CapUnits, SpentUnits, ReservedUnits int64
	Calls                               int
	StartedAt                           time.Time
	EndedAt                             *time.Time
	HasSeed                             bool   // started from a book seed (rh.module_builds.seed; bookcandidates.go)
	EndReason                           string // why it ended (EndBuild's reason; "" = none recorded)
}

type reservation struct {
	ID      string
	BuildID string
	Units   int64
}

func (r reservation) USD() float64 { return unitsToUSD(r.Units) }

type buildLedger struct {
	pool   *pgxpool.Pool
	prices *priceBook

	// now is the clock of the activity record (a test fakes it).
	now func() time.Time

	mu       sync.Mutex
	open     map[string]reservation // reservation id → reservation, until settled/released
	nextResv uint64
	// activity: build id → the last time something worked on it (a proxy call reserved, settled or
	// released, an agent tool call bound to it, a studio turn ended). The
	// studio's idle reaper (studio.go reapIdle) reads it. In memory: a restart fails every running
	// build anyway (FailStaleBuilds), so no record has to outlive the process.
	activity map[string]time.Time
	// corrected: reservation ids whose overcharge Correct already gave back (each at most once).
	corrected map[string]bool
}

func newBuildLedger(pool *pgxpool.Pool, prices *priceBook) *buildLedger {
	return &buildLedger{pool: pool, prices: prices, now: time.Now, open: map[string]reservation{}, activity: map[string]time.Time{}, corrected: map[string]bool{}}
}

// Touch records activity on a build now.
func (l *buildLedger) Touch(buildID string) {
	if buildID == "" {
		return
	}
	t := l.now()
	l.mu.Lock()
	if t.After(l.activity[buildID]) {
		l.activity[buildID] = t
	}
	l.mu.Unlock()
}

// LastActivity is the last Touch of a build, if any.
func (l *buildLedger) LastActivity(buildID string) (time.Time, bool) {
	l.mu.Lock()
	defer l.mu.Unlock()
	t, ok := l.activity[buildID]
	return t, ok
}

// pruneActivity drops the activity record of every build but keep ("" = all): an ended build's
// record is never read again.
func (l *buildLedger) pruneActivity(keep string) {
	l.mu.Lock()
	defer l.mu.Unlock()
	for id := range l.activity {
		if id != keep {
			delete(l.activity, id)
		}
	}
}

const buildCols = `id::text, owner_id::text, slug, status,
	(cap_usd*10000)::bigint, (spent_usd*10000)::bigint, (reserved_usd*10000)::bigint, calls, started_at, ended_at, seed IS NOT NULL, end_reason`

func scanBuild(row pgx.Row) (*moduleBuild, error) {
	var b moduleBuild
	if err := row.Scan(&b.ID, &b.OwnerID, &b.Slug, &b.Status, &b.CapUnits, &b.SpentUnits, &b.ReservedUnits,
		&b.Calls, &b.StartedAt, &b.EndedAt, &b.HasSeed, &b.EndReason); err != nil {
		return nil, err
	}
	return &b, nil
}

// StartBuild opens a build for owner with the given cap. It refuses while another build is
// running anywhere on this instance (the unique partial index is the lock), and refuses when
// prices for the build's models are not loaded: an unpriced build could not be capped.
func (l *buildLedger) StartBuild(ctx context.Context, owner, slug string, capUSD float64) (string, error) {
	if err := l.prices.ready(); err != nil {
		return "", fmt.Errorf("cannot start a build: %w", err)
	}
	capU := usdToUnitsCeil(capUSD)
	if capU <= 0 {
		return "", fmt.Errorf("cannot start a build: cap $%v is not positive", capUSD)
	}
	var id string
	err := l.pool.QueryRow(ctx, `INSERT INTO rh.module_builds (id, owner_id, slug, cap_usd)
		VALUES (gen_random_uuid(), $1::uuid, $2, $3::numeric) RETURNING id::text`, owner, slug, unitsSQL(capU)).Scan(&id)
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) && pgErr.Code == "23505" {
		return "", errBuildRunning
	}
	return id, err
}

// SetSeed stores the book seed a NEW build was started from (studio.go admit, right after
// StartBuild). Only a running build without a seed takes one: a seed is never replaced.
func (l *buildLedger) SetSeed(ctx context.Context, buildID string, seed []byte) error {
	tag, err := l.pool.Exec(ctx, `UPDATE rh.module_builds SET seed = $2::jsonb WHERE id = $1::uuid AND status = 'running' AND seed IS NULL`, buildID, string(seed))
	if err != nil {
		return err
	}
	if tag.RowsAffected() != 1 {
		return errBuildNotRunning
	}
	return nil
}

// Seed is the book seed of one build, re-read from the database (nil: an ordinary build).
func (l *buildLedger) Seed(ctx context.Context, buildID string) (json.RawMessage, error) {
	var raw []byte
	if err := l.pool.QueryRow(ctx, `SELECT seed FROM rh.module_builds WHERE id = $1::uuid`, buildID).Scan(&raw); err != nil {
		return nil, err
	}
	if raw == nil {
		return nil, nil
	}
	return json.RawMessage(raw), nil
}

// LatestBuild returns the owner's most recent build (any status), or nil when they have none.
func (l *buildLedger) LatestBuild(ctx context.Context, owner string) (*moduleBuild, error) {
	b, err := scanBuild(l.pool.QueryRow(ctx, `SELECT `+buildCols+` FROM rh.module_builds WHERE owner_id = $1::uuid
		ORDER BY started_at DESC LIMIT 1`, owner))
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	return b, err
}

// ActiveBuild returns the running build, or nil when none is.
func (l *buildLedger) ActiveBuild(ctx context.Context) (*moduleBuild, error) {
	b, err := scanBuild(l.pool.QueryRow(ctx, `SELECT `+buildCols+` FROM rh.module_builds WHERE status = 'running'`))
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	return b, err
}

func (l *buildLedger) Build(ctx context.Context, id string) (*moduleBuild, error) {
	return scanBuild(l.pool.QueryRow(ctx, `SELECT `+buildCols+` FROM rh.module_builds WHERE id = $1::uuid`, id))
}

// Reserve grants min(maxUSD, what is left of the cap) to one call, or *budgetExceededError when
// what is left is below minUSD. The build row is locked for the read-decide-write, so concurrent
// callers serialise: spent + reserved never exceeds the cap.
func (l *buildLedger) Reserve(ctx context.Context, buildID string, minUSD, maxUSD float64) (reservation, error) {
	l.Touch(buildID) // a model call is activity, granted or not
	granted, err := reserveSpend(ctx, l.pool, spendModuleBuilds, buildID, minUSD, maxUSD)
	var le *spendExceeded
	switch {
	case errors.As(err, &le):
		return reservation{}, &budgetExceededError{CapUnits: le.CapUnits, SpentUnits: le.SpentUnits}
	case errors.Is(err, errSpendNotRunning):
		return reservation{}, errBuildNotRunning
	case err != nil:
		return reservation{}, err
	}
	l.mu.Lock()
	l.nextResv++
	r := reservation{ID: fmt.Sprintf("%s/%d", buildID, l.nextResv), BuildID: buildID, Units: granted}
	l.open[r.ID] = r
	l.mu.Unlock()
	return r, nil
}

// ---------------------------------------------------------------- the spend rows (either ledger)

// spendTable names a table that holds spend rows: id, status ('running' while open), cap_usd,
// spent_usd, reserved_usd, calls. Only these two constants are ever interpolated into SQL.
type spendTable string

const (
	spendModuleBuilds spendTable = "rh.module_builds" // a module build (this file)
	spendBookJobs     spendTable = "rh.book_jobs"     // a book job (bookembed.go; design §5.3)
)

var errSpendNotRunning = errors.New("spend row is not running")

// spendExceeded: not even the minimum fits in what is left of the row's cap.
type spendExceeded struct{ CapUnits, SpentUnits int64 }

func (e *spendExceeded) Error() string {
	return fmt.Sprintf("cap $%.4f reached ($%.4f spent)", unitsToUSD(e.CapUnits), unitsToUSD(e.SpentUnits))
}

func (t spendTable) checked() spendTable {
	if t != spendModuleBuilds && t != spendBookJobs {
		panic("spend: unknown table " + string(t))
	}
	return t
}

// reserveSpend grants min(maxUSD, what is left of the row's cap) and adds it to reserved_usd, under
// SELECT … FOR UPDATE on the row, so concurrent reservations serialise and spent + reserved never
// passes the cap. *spendExceeded when what is left is below minUSD; errSpendNotRunning when the row
// has ended. Returns the granted units.
func reserveSpend(ctx context.Context, pool *pgxpool.Pool, table spendTable, id string, minUSD, maxUSD float64) (int64, error) {
	t := string(table.checked())
	minU, maxU := usdToUnitsCeil(minUSD), usdToUnitsCeil(maxUSD)
	if maxU < minU {
		maxU = minU
	}
	var granted int64
	err := pgx.BeginFunc(ctx, pool, func(tx pgx.Tx) error {
		var status string
		var capU, spentU, reservedU int64
		if err := tx.QueryRow(ctx, `SELECT status, (cap_usd*10000)::bigint, (spent_usd*10000)::bigint, (reserved_usd*10000)::bigint
			FROM `+t+` WHERE id = $1::uuid FOR UPDATE`, id).Scan(&status, &capU, &spentU, &reservedU); err != nil {
			return err
		}
		if status != "running" {
			return errSpendNotRunning
		}
		left := capU - spentU - reservedU
		if left < minU || left <= 0 {
			return &spendExceeded{CapUnits: capU, SpentUnits: spentU}
		}
		granted = min(maxU, left)
		_, err := tx.Exec(ctx, `UPDATE `+t+` SET reserved_usd = reserved_usd + $2::numeric, calls = calls + 1
			WHERE id = $1::uuid`, id, unitsSQL(granted))
		return err
	})
	return granted, err
}

// settleSpend moves reservedU from reserved to spent at actualU (both in units). It works on an ended
// row too: a call in flight when it ended still cost what it cost.
func settleSpend(ctx context.Context, pool *pgxpool.Pool, table spendTable, id string, reservedU, actualU int64) error {
	_, err := pool.Exec(ctx, `UPDATE `+string(table.checked())+` SET reserved_usd = GREATEST(reserved_usd - $2::numeric, 0),
		spent_usd = spent_usd + $3::numeric WHERE id = $1::uuid`, id, unitsSQL(reservedU), unitsSQL(actualU))
	return err
}

// releaseSpend returns reservedU unspent (the call never went upstream).
func releaseSpend(ctx context.Context, pool *pgxpool.Pool, table spendTable, id string, reservedU int64) error {
	_, err := pool.Exec(ctx, `UPDATE `+string(table.checked())+` SET reserved_usd = GREATEST(reserved_usd - $2::numeric, 0)
		WHERE id = $1::uuid`, id, unitsSQL(reservedU))
	return err
}

func (l *buildLedger) take(buildID, reservationID string) (reservation, error) {
	l.Touch(buildID) // a call finishing (settled or released) is activity: a long call ends now
	l.mu.Lock()
	defer l.mu.Unlock()
	r, ok := l.open[reservationID]
	if !ok || r.BuildID != buildID {
		return reservation{}, errNoReservation
	}
	delete(l.open, reservationID)
	return r, nil
}

// Settle moves a reservation to spent at actualUSD (rounded up). It works on an ended build too:
// a call in flight when the build ended still cost what it cost.
func (l *buildLedger) Settle(ctx context.Context, buildID, reservationID string, actualUSD float64) error {
	r, err := l.take(buildID, reservationID)
	if err != nil {
		return err
	}
	actual := usdToUnitsCeil(actualUSD)
	if actual > r.Units {
		log.Printf("build %s: call cost $%.4f exceeded its $%.4f reservation (input estimate too low); recorded in full",
			buildID, unitsToUSD(actual), unitsToUSD(r.Units))
	}
	return settleSpend(ctx, l.pool, spendModuleBuilds, buildID, r.Units, actual)
}

// Correct gives back the overcharge of a call that Settle booked at its whole reservation r (no cost
// in the response) once what it really cost (actualUnits < r.Units) is known: spent -= r.Units -
// actualUnits. Once per reservation (errAlreadyCorrected after), and never taking spend below what
// is left of r plus every other call's settled cost (the guard on spent_usd). Works on an ended build.
func (l *buildLedger) Correct(ctx context.Context, r reservation, actualUnits int64) error {
	delta := r.Units - actualUnits
	if actualUnits < 0 || delta <= 0 {
		return fmt.Errorf("Correct: actual %d units is not below the reservation's %d", actualUnits, r.Units)
	}
	l.mu.Lock()
	if l.corrected[r.ID] {
		l.mu.Unlock()
		return errAlreadyCorrected
	}
	l.corrected[r.ID] = true
	l.mu.Unlock()
	tag, err := l.pool.Exec(ctx, `UPDATE rh.module_builds SET spent_usd = spent_usd - $2::numeric
		WHERE id = $1::uuid AND spent_usd >= $2::numeric`, r.BuildID, unitsSQL(delta))
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return fmt.Errorf("Correct: build %s has less than $%.4f spent", r.BuildID, unitsToUSD(delta))
	}
	return nil
}

// Release returns a reservation unspent (the call never went upstream).
func (l *buildLedger) Release(ctx context.Context, buildID, reservationID string) error {
	r, err := l.take(buildID, reservationID)
	if err != nil {
		return err
	}
	return releaseSpend(ctx, l.pool, spendModuleBuilds, buildID, r.Units)
}

// errSlugBound: the build is already bound to another slug (BindSlug).
type errSlugBound struct{ Bound string }

func (e errSlugBound) Error() string {
	return fmt.Sprintf("this build is for the module %q (fixed by its first module_scaffold); one build makes one module, so keep that slug", e.Bound)
}

// BindSlug fixes the running build's module slug. A build started from the studio has no slug
// (""): the first call sets it, and from then on only that same slug is accepted (errSlugBound for
// any other). The conditional UPDATE makes two racing first binds agree: one sets it, the other
// reads it back.
func (l *buildLedger) BindSlug(ctx context.Context, buildID, slug string) error {
	tag, err := l.pool.Exec(ctx, `UPDATE rh.module_builds SET slug = $2
		WHERE id = $1::uuid AND status = 'running' AND slug = ''`, buildID, slug)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 1 {
		return nil
	}
	b, err := l.Build(ctx, buildID)
	if err != nil {
		return err
	}
	switch {
	case b.Status != "running":
		return errBuildNotRunning
	case b.Slug != slug:
		return errSlugBound{Bound: b.Slug}
	}
	return nil
}

// EndBuild closes a running build with a terminal status, releasing the instance build lock, and
// records why (reason, shown by get_build; "" for none). "idle": the studio's idle reaper closed it
// (studio.go reapIdle, BUILD_IDLE_TIMEOUT).
func (l *buildLedger) EndBuild(ctx context.Context, buildID, status, reason string) error {
	switch status {
	case "published", "failed", "over_budget", "cancelled", "idle":
	default:
		return fmt.Errorf("EndBuild: %q is not a terminal status", status)
	}
	tag, err := l.pool.Exec(ctx, `UPDATE rh.module_builds SET status = $2, ended_at = now(), end_reason = $3
		WHERE id = $1::uuid AND status = 'running'`, buildID, status, truncateUTF8(reason, maxEndReason))
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return errBuildNotRunning
	}
	return nil
}

// maxEndReason bounds rh.module_builds.end_reason (its CHECK is 2000 characters; bytes ≥ characters).
const maxEndReason = 2000

// recoverableStatuses: the endings recover_build may publish over (studio.go recoverBuild). Not
// cancelled — someone chose to stop that build — and never published or running.
var recoverableStatuses = map[string]bool{"failed": true, "idle": true, "over_budget": true}

// MarkRecovered turns an ended, unpublished build into a published one (recover_build published its
// reviewed content). ended_at is kept; the reason says what happened. errBuildStatusChanged when
// the build is no longer in that status (a concurrent recover won).
func (l *buildLedger) MarkRecovered(ctx context.Context, buildID, fromStatus, reason string) error {
	if !recoverableStatuses[fromStatus] {
		return fmt.Errorf("MarkRecovered: a %q build cannot be recovered", fromStatus)
	}
	tag, err := l.pool.Exec(ctx, `UPDATE rh.module_builds SET status = 'published', end_reason = $3
		WHERE id = $1::uuid AND status = $2`, buildID, fromStatus, truncateUTF8(reason, maxEndReason))
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return errBuildStatusChanged
	}
	return nil
}

// reasonServerRestarted: why FailStaleBuilds failed a build.
const reasonServerRestarted = "The Tangent server restarted while the build was running, which ends its studio turn. Nothing was published."

// FailStaleBuilds ends builds left 'running' by a previous process (whose reservations died with
// it), so a crash does not hold the instance build lock forever. Call once at startup. Safe only
// because the web Deployment is replicas: 1 with strategy Recreate (homelab-talos
// clusters/homelab/apps/rabbit-hole/web.yaml): no older process can still be serving a build.
func (l *buildLedger) FailStaleBuilds(ctx context.Context) error {
	tag, err := l.pool.Exec(ctx, `UPDATE rh.module_builds SET status = 'failed', ended_at = now(), end_reason = $1
		WHERE status = 'running'`, reasonServerRestarted)
	if err == nil && tag.RowsAffected() > 0 {
		log.Printf("ledger: failed %d build(s) left running by a previous process", tag.RowsAffected())
	}
	return err
}
