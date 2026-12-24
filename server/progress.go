package main

// Server-side progress: one document per user, MERGED on every write, never replaced.
//
//	GET /api/progress   -> the user's document ({} parts when there is none yet)
//	PUT /api/progress   <- a document (a device's whole local state) -> the merged document
//
// The merge is a join: commutative, associative and idempotent, so two devices racing PUTs (in any
// order, any number of times) converge on the same document and neither loses anything. The JS
// side (progress-sync.js) runs the same rules on the response; tests/fixtures/progress-merge-vectors.json
// pins both implementations to the same expected outputs.
//
//	explored         slug -> exploredAt (ms). Union; a slug in both keeps the later time. Entries at
//	                 or before exploredResetAt are dropped ("Reset reading progress" is a timestamp,
//	                 so it survives a merge with a device that has not seen the reset yet).
//	exploredResetAt  max.
//	tutor            slug -> the app's tutor object for that topic. Its `checks` merge per check key:
//	                 the record with the later reviewedAt wins WHOLE (rating, streak, reviewedAt and
//	                 dueAt together, so streak and dueAt stay consistent with each other). Other
//	                 per-topic fields (legacy, unread by the app) are a union.
//	narration        {prefs, updatedAt}: the later updatedAt wins whole.
//	lessons          slug -> LessonRecord {screen, index, updatedAt, completedAt, firstTry, state}: where
//	                 the learner is in that topic's lesson, and whether it was completed. Per topic: the
//	                 PLACE (every field but completedAt) of the record with the later updatedAt wins whole
//	                 (a screen key without its matching state would resume into a contradiction);
//	                 completedAt is STICKY — the earliest non-null of the two — so a device that has not
//	                 seen a completion, or a "Start over", can never un-complete a lesson. A record whose
//	                 updatedAt is at or before exploredResetAt is dropped and a completedAt at or before it
//	                 is cleared: "Reset lesson progress" is the same timestamp as the explored reset.
//
// Ties (equal timestamps, different content) go to the byte-wise larger canonical JSON: arbitrary but
// deterministic, which is what keeps the merge commutative.

import (
	"bytes"
	"context"
	"embed"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"regexp"
	"sort"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

type ProgressDoc struct {
	Explored        map[string]int64                      `json:"explored"`
	ExploredResetAt int64                                 `json:"exploredResetAt"`
	Tutor           map[string]map[string]json.RawMessage `json:"tutor"`
	Narration       *NarrationState                       `json:"narration"`
	Lessons         map[string]LessonRecord               `json:"lessons"`
}

// LessonRecord is one topic's lesson progress. Screen is the lesson engine's STABLE screen key
// (`intro`, `<kind>:<conceptId>`, `transfer`, `recap`); Index is only a hint for when that screen no
// longer exists (the browser resolves it: lesson-engine.js resolveLessonScreen — the server keeps an
// unknown key verbatim). State is the run's own state (answers, activities), opaque here and bounded.
type LessonRecord struct {
	Screen      string          `json:"screen"`
	Index       int             `json:"index"`
	UpdatedAt   int64           `json:"updatedAt"`
	CompletedAt *int64          `json:"completedAt"`
	FirstTry    *FirstTry       `json:"firstTry"`
	State       json.RawMessage `json:"state"`
}

type FirstTry struct {
	Correct int `json:"correct"`
	Total   int `json:"total"`
}

type NarrationState struct {
	Prefs     json.RawMessage `json:"prefs"`
	UpdatedAt int64           `json:"updatedAt"`
}

const (
	maxProgressBody  = 512 << 10
	maxChecks        = 5000
	maxCheckKey      = 200
	maxTopicFields   = 32
	maxFieldName     = 64
	maxNarrationJSON = 2 << 10
	// The app has 44 topics; slugs are checked against slugRE, not a topic list (the server does not
	// know it), so this caps what a client can make the server store.
	maxExplored = 200
	// Client clocks are trusted only this far ahead of the server's (clampTimes).
	maxClockSkew = 5 * time.Minute
	// Lessons: one per topic (44 today); slugs are not checked against a topic list, so cap the count.
	maxLessons     = 200
	maxLessonIndex = 1000
	maxLessonState = 8 << 10
	maxFirstTry    = 1000
)

// A stable lesson screen key: `intro`, `transfer`, `recap`, or `<kind>:<concept id>`.
var lessonScreenRE = regexp.MustCompile(`^[a-z]{1,16}(:[a-z0-9-]{1,64})?$`)

// errTooLarge marks a merge whose RESULT would exceed a limit: refused before it is written (413).
type errTooLarge struct{ msg string }

func (e errTooLarge) Error() string { return e.msg }

// canonical re-encodes a JSON value with sorted keys and no insignificant whitespace, numbers kept
// verbatim, so equal values compare equal byte for byte.
func canonical(raw json.RawMessage) (json.RawMessage, error) {
	dec := json.NewDecoder(bytes.NewReader(raw))
	dec.UseNumber()
	var v any
	if err := dec.Decode(&v); err != nil {
		return nil, err
	}
	if dec.More() {
		return nil, errors.New("trailing data")
	}
	return json.Marshal(v)
}

func isObject(raw json.RawMessage) bool {
	return len(raw) > 0 && raw[0] == '{'
}

// normalize validates a document from a client and puts it in canonical form. Errors are for the
// client (400), so they say what is wrong without echoing the value.
func (d *ProgressDoc) normalize() error {
	if d.Explored == nil {
		d.Explored = map[string]int64{}
	}
	if d.Tutor == nil {
		d.Tutor = map[string]map[string]json.RawMessage{}
	}
	if d.Lessons == nil {
		d.Lessons = map[string]LessonRecord{}
	}
	if d.ExploredResetAt < 0 {
		return errors.New("exploredResetAt is negative")
	}
	if len(d.Explored) > maxExplored {
		return errors.New("explored: too many explored topics")
	}
	for slug, at := range d.Explored {
		if !slugRE.MatchString(slug) {
			return errors.New("explored: a key is not a topic slug")
		}
		if at < 0 {
			return errors.New("explored: a time is negative")
		}
	}
	checks := 0
	for slug, fields := range d.Tutor {
		if !slugRE.MatchString(slug) {
			return errors.New("tutor: a key is not a topic slug")
		}
		if len(fields) > maxTopicFields {
			return errors.New("tutor: too many fields on a topic")
		}
		for name, raw := range fields {
			if len(name) == 0 || len(name) > maxFieldName {
				return errors.New("tutor: a field name is empty or too long")
			}
			c, err := canonical(raw)
			if err != nil {
				return errors.New("tutor: a field is not JSON")
			}
			fields[name] = c
			if name != "checks" {
				continue
			}
			m, err := checkMap(c)
			if err != nil {
				return err
			}
			for key, rec := range m {
				if len(key) == 0 || len(key) > maxCheckKey {
					return errors.New("tutor: a check key is empty or too long")
				}
				if !isObject(rec) {
					return errors.New("tutor: a check is not an object")
				}
			}
			checks += len(m)
		}
	}
	if checks > maxChecks {
		return errors.New("tutor: too many checks")
	}
	if d.Narration != nil {
		if d.Narration.UpdatedAt < 0 {
			return errors.New("narration: updatedAt is negative")
		}
		c, err := canonical(d.Narration.Prefs)
		if err != nil || !isObject(c) || len(c) > maxNarrationJSON {
			return errors.New("narration: prefs is not a small JSON object")
		}
		d.Narration.Prefs = c
	}
	return d.normalizeLessons()
}

func (d *ProgressDoc) normalizeLessons() error {
	if len(d.Lessons) > maxLessons {
		return errors.New("lessons: too many lessons")
	}
	for slug, r := range d.Lessons {
		if !slugRE.MatchString(slug) {
			return errors.New("lessons: a key is not a topic slug")
		}
		if !lessonScreenRE.MatchString(r.Screen) {
			return errors.New("lessons: a screen is not a screen key")
		}
		if r.Index < 0 || r.Index > maxLessonIndex {
			return errors.New("lessons: an index is out of range")
		}
		if r.UpdatedAt < 0 || (r.CompletedAt != nil && *r.CompletedAt < 0) {
			return errors.New("lessons: a time is negative")
		}
		if f := r.FirstTry; f != nil && (f.Correct < 0 || f.Total < 0 || f.Total > maxFirstTry || f.Correct > f.Total) {
			return errors.New("lessons: firstTry is out of range")
		}
		state, err := lessonState(r.State)
		if err != nil || len(state) > maxLessonState {
			return errors.New("lessons: state is not a small JSON object")
		}
		r.State = state
		if r.CompletedAt != nil {
			// A completion is a moment the learner was in the lesson: never after its last update.
			r.UpdatedAt = max(r.UpdatedAt, *r.CompletedAt)
		}
		d.Lessons[slug] = r
	}
	return nil
}

// lessonState canonicalizes a lesson's state: absent/null -> nil, else it must be a JSON object.
func lessonState(raw json.RawMessage) (json.RawMessage, error) {
	if len(raw) == 0 || string(raw) == "null" {
		return nil, nil
	}
	c, err := canonical(raw)
	if err != nil || !isObject(c) {
		return nil, errors.New("not an object")
	}
	return c, nil
}

// clampTimes bounds a client document's timestamps by the server's clock. A device whose clock runs
// ahead must not win every merge for as long as it is ahead — and above all must not store a reset
// in the future, which would drop every topic explored before that moment, on every device.
//
//	exploredResetAt, explored  <= now   (the server stamps a reset no later than its own time; an
//	                                    explored time gets the SAME bound, or a fast device's own
//	                                    pre-reset explores would outlive its reset)
//	lessons' updatedAt,
//	completedAt                <= now   (a lesson record is dropped by the SAME reset as an explored
//	                                    entry, so it gets the same bound: at now + skew, a fast device's
//	                                    own pre-reset lessons would outlive its reset; both fields get one
//	                                    bound, so completedAt <= updatedAt survives the clamp)
//	reviewedAt,
//	narration.updatedAt        <= now + maxClockSkew
//
// A slow or honest clock is untouched: an offline reset keeps its real (earlier) time.
//
// Runs on a NORMALIZED document (canonical check records).
func (d *ProgressDoc) clampTimes(now time.Time) {
	nowMs := now.UnixMilli()
	ahead := now.Add(maxClockSkew).UnixMilli()
	d.ExploredResetAt = min(d.ExploredResetAt, nowMs)
	for slug, at := range d.Explored {
		d.Explored[slug] = min(at, nowMs)
	}
	for _, fields := range d.Tutor {
		raw, ok := fields["checks"]
		if !ok {
			continue
		}
		m, err := checkMap(raw)
		if err != nil {
			continue
		}
		changed := false
		for key, rec := range m {
			if reviewedAt(rec) <= float64(ahead) {
				continue
			}
			var obj map[string]any
			dec := json.NewDecoder(bytes.NewReader(rec))
			dec.UseNumber()
			if dec.Decode(&obj) != nil {
				continue
			}
			obj["reviewedAt"] = ahead
			m[key], _ = json.Marshal(obj)
			changed = true
		}
		if changed {
			fields["checks"], _ = json.Marshal(m)
		}
	}
	if d.Narration != nil {
		d.Narration.UpdatedAt = min(d.Narration.UpdatedAt, ahead)
	}
	for slug, r := range d.Lessons {
		r.UpdatedAt = min(r.UpdatedAt, nowMs)
		if r.CompletedAt != nil {
			at := min(*r.CompletedAt, nowMs)
			r.CompletedAt = &at
		}
		d.Lessons[slug] = r
	}
}

// checkLimits applies the per-document limits to a MERGED result (the union grows past what any
// one PUT carried).
func (d ProgressDoc) checkLimits() error {
	if len(d.Explored) > maxExplored {
		return errTooLarge{"explored: too many explored topics"}
	}
	n := 0
	for _, fields := range d.Tutor {
		if m, err := checkMap(fields["checks"]); err == nil {
			n += len(m)
		}
	}
	if n > maxChecks {
		return errTooLarge{"tutor: too many checks"}
	}
	if len(d.Lessons) > maxLessons {
		return errTooLarge{"lessons: too many lessons"}
	}
	return nil
}

func checkMap(raw json.RawMessage) (map[string]json.RawMessage, error) {
	m := map[string]json.RawMessage{}
	if !isObject(raw) || json.Unmarshal(raw, &m) != nil {
		return nil, errors.New("tutor: checks is not an object")
	}
	return m, nil
}

func reviewedAt(rec json.RawMessage) float64 {
	var r struct {
		ReviewedAt float64 `json:"reviewedAt"`
	}
	_ = json.Unmarshal(rec, &r)
	return r.ReviewedAt
}

// laterCheck picks the winning record of one check key.
func laterCheck(a, b json.RawMessage) json.RawMessage {
	ta, tb := reviewedAt(a), reviewedAt(b)
	switch {
	case ta > tb:
		return a
	case tb > ta:
		return b
	case bytes.Compare(a, b) >= 0:
		return a
	default:
		return b
	}
}

func largerBytes(a, b json.RawMessage) json.RawMessage {
	if bytes.Compare(a, b) >= 0 {
		return a
	}
	return b
}

func mergeChecks(a, b json.RawMessage) json.RawMessage {
	ma, errA := checkMap(a)
	mb, errB := checkMap(b)
	if errA != nil {
		return b
	}
	if errB != nil {
		return a
	}
	out := map[string]json.RawMessage{}
	for k, v := range ma {
		out[k] = v
	}
	for k, v := range mb {
		if cur, ok := out[k]; ok {
			out[k] = laterCheck(cur, v)
		} else {
			out[k] = v
		}
	}
	enc, _ := json.Marshal(out) // map keys sorted: canonical
	return enc
}

// MergeProgress is the join of two NORMALIZED documents. It never mutates its inputs.
func MergeProgress(a, b ProgressDoc) ProgressDoc {
	out := ProgressDoc{
		Explored:        map[string]int64{},
		ExploredResetAt: max(a.ExploredResetAt, b.ExploredResetAt),
		Tutor:           map[string]map[string]json.RawMessage{},
	}
	for _, src := range []map[string]int64{a.Explored, b.Explored} {
		for slug, at := range src {
			if at > out.Explored[slug] {
				out.Explored[slug] = at
			}
		}
	}
	for slug, at := range out.Explored {
		if at <= out.ExploredResetAt {
			delete(out.Explored, slug)
		}
	}
	for _, src := range []map[string]map[string]json.RawMessage{a.Tutor, b.Tutor} {
		for slug, fields := range src {
			dst := out.Tutor[slug]
			if dst == nil {
				dst = map[string]json.RawMessage{}
				out.Tutor[slug] = dst
			}
			for name, v := range fields {
				cur, ok := dst[name]
				switch {
				case !ok:
					dst[name] = v
				case name == "checks":
					dst[name] = mergeChecks(cur, v)
				default:
					dst[name] = largerBytes(cur, v)
				}
			}
		}
	}
	switch {
	case a.Narration == nil:
		out.Narration = b.Narration
	case b.Narration == nil:
		out.Narration = a.Narration
	case a.Narration.UpdatedAt > b.Narration.UpdatedAt:
		out.Narration = a.Narration
	case b.Narration.UpdatedAt > a.Narration.UpdatedAt:
		out.Narration = b.Narration
	case bytes.Compare(a.Narration.Prefs, b.Narration.Prefs) >= 0:
		out.Narration = a.Narration
	default:
		out.Narration = b.Narration
	}
	if out.Narration != nil {
		n := *out.Narration
		out.Narration = &n
	}
	out.Lessons = map[string]LessonRecord{}
	for _, src := range []map[string]LessonRecord{a.Lessons, b.Lessons} {
		for slug, r := range src {
			if cur, ok := out.Lessons[slug]; ok {
				out.Lessons[slug] = mergeLesson(cur, r)
			} else {
				out.Lessons[slug] = mergeLesson(r, r) // a copy: never aliases the input's pointers
			}
		}
	}
	for slug, r := range out.Lessons {
		switch {
		case r.UpdatedAt <= out.ExploredResetAt:
			delete(out.Lessons, slug)
		case r.CompletedAt != nil && *r.CompletedAt <= out.ExploredResetAt:
			r.CompletedAt = nil
			out.Lessons[slug] = r
		}
	}
	return out
}

func emptyProgress() ProgressDoc {
	return ProgressDoc{Explored: map[string]int64{}, Tutor: map[string]map[string]json.RawMessage{}, Lessons: map[string]LessonRecord{}}
}

// lessonPlace is a record's canonical JSON without completedAt: the tie-break when two places have the
// same updatedAt (the same bytes progress-merge.js compares).
func lessonPlace(r LessonRecord) []byte {
	enc, _ := json.Marshal(struct {
		Screen    string          `json:"screen"`
		Index     int             `json:"index"`
		UpdatedAt int64           `json:"updatedAt"`
		FirstTry  *FirstTry       `json:"firstTry"`
		State     json.RawMessage `json:"state"`
	}{r.Screen, r.Index, r.UpdatedAt, r.FirstTry, r.State})
	c, err := canonical(enc)
	if err != nil {
		return enc
	}
	return c
}

// mergeLesson is the join of two records of one topic; the result shares no pointer with either.
func mergeLesson(a, b LessonRecord) LessonRecord {
	var out LessonRecord
	switch {
	case a.UpdatedAt > b.UpdatedAt:
		out = a
	case b.UpdatedAt > a.UpdatedAt:
		out = b
	case bytes.Compare(lessonPlace(a), lessonPlace(b)) >= 0:
		out = a
	default:
		out = b
	}
	// completedAt: sticky, the earliest non-null.
	var done *int64
	for _, c := range []*int64{a.CompletedAt, b.CompletedAt} {
		if c != nil && (done == nil || *c < *done) {
			v := *c
			done = &v
		}
	}
	out.CompletedAt = done
	if out.FirstTry != nil {
		f := *out.FirstTry
		out.FirstTry = &f
	}
	return out
}

// ---------------------------------------------------------------- store

type progressStore interface {
	Get(ctx context.Context, user string) (ProgressDoc, error)
	// Merge folds `in` into the user's stored document atomically and returns the result.
	Merge(ctx context.Context, user string, in ProgressDoc) (ProgressDoc, error)
}

//go:embed migrations/*.sql
var migrationFS embed.FS

type pgProgressStore struct{ pool *pgxpool.Pool }

func openProgressStore(ctx context.Context, url string) (*pgProgressStore, error) {
	pool, err := pgxpool.New(ctx, url)
	if err != nil {
		return nil, err
	}
	s := &pgProgressStore{pool: pool}
	if err := s.migrate(ctx); err != nil {
		pool.Close()
		return nil, err
	}
	return s, nil
}

func (s *pgProgressStore) Close() { s.pool.Close() }

// migrate applies migrations/NNN_*.sql in order, once each, under an advisory lock (two replicas
// starting together do not race). The `rh` schema itself is created by the database's init script,
// owned by the backend's login: this role has no CREATE on the database and no grant on `auth`.
func (s *pgProgressStore) migrate(ctx context.Context) error {
	entries, err := migrationFS.ReadDir("migrations")
	if err != nil {
		return err
	}
	names := make([]string, 0, len(entries))
	for _, e := range entries {
		names = append(names, e.Name())
	}
	sort.Strings(names)
	return pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		if _, err := tx.Exec(ctx, `SELECT pg_advisory_xact_lock(hashtext('rabbit-hole-migrate'))`); err != nil {
			return err
		}
		if _, err := tx.Exec(ctx, `CREATE TABLE IF NOT EXISTS rh.schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())`); err != nil {
			return fmt.Errorf("schema rh missing or not writable (the database init creates it): %w", err)
		}
		for _, name := range names {
			var done bool
			if err := tx.QueryRow(ctx, `SELECT EXISTS (SELECT 1 FROM rh.schema_migrations WHERE name = $1)`, name).Scan(&done); err != nil {
				return err
			}
			if done {
				continue
			}
			sql, err := migrationFS.ReadFile("migrations/" + name)
			if err != nil {
				return err
			}
			if _, err := tx.Exec(ctx, string(sql)); err != nil {
				return fmt.Errorf("migration %s: %w", name, err)
			}
			if _, err := tx.Exec(ctx, `INSERT INTO rh.schema_migrations (name) VALUES ($1)`, name); err != nil {
				return err
			}
			log.Printf("progress store: applied migration %s", name)
		}
		return nil
	})
}

func decodeStored(raw []byte) (ProgressDoc, error) {
	d := emptyProgress()
	if len(raw) == 0 {
		return d, nil
	}
	if err := json.Unmarshal(raw, &d); err != nil {
		return d, err
	}
	// 🔴 NOT normalize(): stored rows are never re-validated against the INPUT limits (a row written
	// under older, looser limits must still read). Only the shape is restored.
	if d.Explored == nil {
		d.Explored = map[string]int64{}
	}
	if d.Tutor == nil {
		d.Tutor = map[string]map[string]json.RawMessage{}
	}
	if d.Lessons == nil {
		d.Lessons = map[string]LessonRecord{}
	}
	for slug, r := range d.Lessons {
		if state, err := lessonState(r.State); err == nil {
			r.State = state
			d.Lessons[slug] = r
		}
	}
	// jsonb reorders object keys; the merge compares canonical bytes, so re-canonicalize.
	for _, fields := range d.Tutor {
		for name, raw := range fields {
			if c, err := canonical(raw); err == nil {
				fields[name] = c
			}
		}
	}
	if d.Narration != nil {
		if c, err := canonical(d.Narration.Prefs); err == nil {
			d.Narration.Prefs = c
		}
	}
	return d, nil
}

func (s *pgProgressStore) Get(ctx context.Context, user string) (ProgressDoc, error) {
	var raw []byte
	err := s.pool.QueryRow(ctx, `SELECT doc FROM rh.progress WHERE user_id = $1`, user).Scan(&raw)
	if errors.Is(err, pgx.ErrNoRows) {
		return emptyProgress(), nil
	}
	if err != nil {
		return ProgressDoc{}, err
	}
	return decodeStored(raw)
}

func (s *pgProgressStore) Merge(ctx context.Context, user string, in ProgressDoc) (ProgressDoc, error) {
	var out ProgressDoc
	err := pgx.BeginFunc(ctx, s.pool, func(tx pgx.Tx) error {
		// The row lock serialises concurrent writers of ONE user; the merge makes the order irrelevant.
		if _, err := tx.Exec(ctx, `INSERT INTO rh.progress (user_id, doc) VALUES ($1, '{}'::jsonb) ON CONFLICT (user_id) DO NOTHING`, user); err != nil {
			return err
		}
		var raw []byte
		if err := tx.QueryRow(ctx, `SELECT doc FROM rh.progress WHERE user_id = $1 FOR UPDATE`, user).Scan(&raw); err != nil {
			return err
		}
		stored, err := decodeStored(raw)
		if err != nil {
			return fmt.Errorf("stored progress of %s does not decode: %w", user, err)
		}
		out = MergeProgress(stored, in)
		enc, err := json.Marshal(out)
		if err != nil {
			return err
		}
		prev, _ := json.Marshal(stored)
		if bytes.Equal(enc, prev) {
			return nil // nothing new: no write, no revision bump
		}
		// Something new: the result must fit, or nothing is written.
		if err := out.checkLimits(); err != nil {
			return err
		}
		_, err = tx.Exec(ctx, `UPDATE rh.progress SET doc = $2::jsonb, updated_at = now(), revision = revision + 1 WHERE user_id = $1`, user, enc)
		return err
	})
	return out, err
}

// ---------------------------------------------------------------- handler

func (a *app) progress(w http.ResponseWriter, r *http.Request) {
	u := userFrom(r)
	if a.progressStore == nil {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "progress sync is not configured on this server"})
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 10*time.Second)
	defer cancel()
	switch r.Method {
	case http.MethodGet:
		doc, err := a.progressStore.Get(ctx, u.ID)
		if err != nil {
			log.Printf("progress get %s: %v", u.ID, err)
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "could not read progress"})
			return
		}
		writeJSON(w, http.StatusOK, doc)
	case http.MethodPut:
		if ct := r.Header.Get("Content-Type"); !strings.HasPrefix(ct, "application/json") {
			writeJSON(w, http.StatusUnsupportedMediaType, map[string]string{"error": "send application/json"})
			return
		}
		body, err := io.ReadAll(http.MaxBytesReader(w, r.Body, maxProgressBody))
		if err != nil {
			writeJSON(w, http.StatusRequestEntityTooLarge, map[string]string{"error": "progress document too large"})
			return
		}
		in := emptyProgress()
		if err := json.Unmarshal(body, &in); err != nil {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "body is not a progress document"})
			return
		}
		if err := in.normalize(); err != nil {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
			return
		}
		in.clampTimes(time.Now())
		doc, err := a.progressStore.Merge(ctx, u.ID, in)
		var tooLarge errTooLarge
		if errors.As(err, &tooLarge) {
			writeJSON(w, http.StatusRequestEntityTooLarge, map[string]string{"error": "your saved progress would grow too large: " + tooLarge.msg})
			return
		}
		if err != nil {
			log.Printf("progress merge %s: %v", u.ID, err)
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "could not save progress"})
			return
		}
		writeJSON(w, http.StatusOK, doc)
	default:
		w.Header().Set("Allow", "GET, PUT")
		writeJSON(w, http.StatusMethodNotAllowed, map[string]string{"error": "GET or PUT"})
	}
}
