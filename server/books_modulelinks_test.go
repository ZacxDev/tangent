package main

// Module links, live validation fix (claudedocs/book-mapping-design.md §18): a book that seeded a module
// links to it as strong (seed link); a module link carries an embedding signal (moduleEmbedScale) so a
// module can reach a matrix without anchors; adding a book embeds every module's topic and concept
// texts; the publish re-map may spend on embeddings, billed to a book job, never to the module build;
// a read stays cache-only. Real Postgres, the stubbed embedding upstream of books_p3_test.go.

import (
	"context"
	"encoding/json"
	"net/http"
	"testing"
)

const (
	mlSlug = "brain-injury-rehabilitation"
	// mlStrokeSlug: a module whose title shares ONE word with each chapter of mlStrokeChapters, so the
	// chapters' words never link it (minSharedWords = 2) while their (fake) vectors point its way.
	mlStrokeSlug = "stroke-recovery"
)

var (
	// Chapters that share no word with mlModule: words alone link it weak (score 0).
	mlChapters       = []string{"Midnight resurrections", "Acquiring tastes and loves", "Turning our ghosts into ancestors"}
	mlStrokeChapters = []string{"Stroke", "Recovery", "Stroke patients", "Recovery wards"}
)

func mlModule() Module {
	return Module{Slug: mlSlug, Title: "Brain injury rehabilitation", Status: "published", Lesson: p3Lesson("Brain injury rehabilitation",
		[3]string{"bir-cimt", "Constraint-induced movement therapy", "Therapists restrain the good limb so the weak one relearns."},
		[3]string{"bir-plateau", "The recovery plateau", "Gains slow after months, then resume with practice."})}
}

func mlStrokeModule() Module {
	return Module{Slug: mlStrokeSlug, Title: "Stroke recovery", Status: "published", Lesson: p3Lesson("Stroke recovery",
		[3]string{"sr-window", "The early window", "Most function returns in the first weeks."})}
}

type mlRig struct {
	*bookRig
	f      *fakeEmbedUpstream
	ledger *buildLedger
}

func newMLRig(t *testing.T) *mlRig {
	t.Helper()
	rg, f := newBookRigP3(t, defaultBookJobCap)
	bprices := newPriceBook(f.srv.URL, "test-key", tbModel)
	if err := bprices.refresh(context.Background()); err != nil {
		t.Fatal(err)
	}
	return &mlRig{bookRig: rg, f: f, ledger: newBuildLedger(rg.svc.pool, bprices)}
}

// publishSeeded: a studio build seeded from books publishes m (what admit, module_scaffold,
// module_register and the end of the turn write), and returns its id. The publish follow-up is NOT run.
func (r *mlRig) publishSeeded(t *testing.T, m Module, books ...string) string {
	t.Helper()
	ctx := context.Background()
	id, err := r.ledger.StartBuild(ctx, testUser, "", 5)
	if err != nil {
		t.Fatal(err)
	}
	sd := bookSeed{Version: seedVersion, Books: []seedBook{}}
	for _, b := range books {
		sd.Books = append(sd.Books, seedBook{BookID: b, Title: "seeded", Authors: []string{}, Sections: []seedSection{}, RelatedTopics: []seedTopic{}})
	}
	raw, _ := json.Marshal(sd)
	if err := r.ledger.SetSeed(ctx, id, raw); err != nil {
		t.Fatal(err)
	}
	if err := r.ledger.BindSlug(ctx, id, m.Slug); err != nil {
		t.Fatal(err)
	}
	m.BuildID = id
	if err := r.svc.mods.Put(ctx, testUser, m); err != nil {
		t.Fatal(err)
	}
	if err := r.ledger.EndBuild(ctx, id, "published", ""); err != nil {
		t.Fatal(err)
	}
	return id
}

// mlMethod: the stored method JSON, read by its field names (not the server's types), so this file
// also compiles against the code before §18 and shows it red there.
type mlMethod struct {
	Seed *struct {
		BuildID string `json:"build_id"`
	} `json:"seed"`
	Embed *struct {
		TopicCosine *float64 `json:"topic_cosine"`
		Signal      *float64 `json:"signal"`
		Job         string   `json:"job"`
	} `json:"embed"`
	Lexical struct {
		Score float64 `json:"score"`
	} `json:"lexical"`
}

type mlLink struct {
	band   string
	score  float64
	method mlMethod
	raw    string
}

// moduleLinkRow reads a book's LIVE link to slug straight from the database (no read path re-maps).
func (r *mlRig) moduleLinkRow(t *testing.T, record, slug string) (mlLink, bool) {
	t.Helper()
	var l mlLink
	err := r.svc.pool.QueryRow(context.Background(), `SELECT band, score::float8, method::text FROM rh.book_topic_links
		WHERE owner_id = $1 AND record_id = $2 AND topic_kind = 'module' AND topic_slug = $3 AND state = 'live'`, testUser, record, slug).Scan(&l.band, &l.score, &l.raw)
	if err != nil {
		return l, false
	}
	if err := json.Unmarshal([]byte(l.raw), &l.method); err != nil {
		t.Fatal(err)
	}
	return l, true
}

func (r *mlRig) moduleTexts(t *testing.T, m Module) []string {
	t.Helper()
	tp, err := moduleTopic(ModuleView{Slug: m.Slug, Title: m.Title, Lesson: m.Lesson}, "")
	if err != nil {
		t.Fatal(err)
	}
	out := []string{topicEmbedText(tp)}
	for _, c := range tp.Concepts {
		out = append(out, linkConceptText(tp, c))
	}
	return out
}

func (r *mlRig) cached(t *testing.T, texts []string) int {
	t.Helper()
	v, err := cachedVectors(context.Background(), r.svc.pool, p3EmbedModel, texts)
	if err != nil {
		t.Fatal(err)
	}
	return len(v)
}

// 🔴 §18 fix 1, 3: a book that seeded a published module links to it at band STRONG with method.seed =
// the build, whatever its score (here 0: the chapters share no word with the module); a shelf book the
// seed did not name gets no seed link. The publish re-map embeds the new module's topic and concept
// texts, billed to a NEW BOOK JOB of the seeded book (rh.book_jobs, kind embed); the module build's row
// is untouched (no spend, no call, no reservation). A later read re-maps from the cache only.
func TestBookSeedLinkIsStrongAndPublishEmbedsOnABookJob(t *testing.T) {
	r := newMLRig(t)
	ctx := context.Background()
	seeded := addFixtureBook(t, r.svc, testUser, "OL900101M", "Recovery Stories", nil, mlChapters)
	other := addFixtureBook(t, r.svc, testUser, "OL900102M", "Recovery Stories, Again", nil, mlChapters)
	texts := r.moduleTexts(t, mlModule())
	if n := r.cached(t, texts); n != 0 {
		t.Fatalf("%d module texts already cached before the publish", n)
	}
	buildID := r.publishSeeded(t, mlModule(), seeded)
	before, err := r.ledger.Build(ctx, buildID)
	if err != nil {
		t.Fatal(err)
	}
	posts := r.f.posts.Load()

	if err := r.svc.BuildPublished(ctx, testUser, buildID); err != nil {
		t.Fatal(err)
	}

	l, ok := r.moduleLinkRow(t, seeded, mlSlug)
	if !ok {
		t.Fatalf("the seeded book has no live link to the module it seeded")
	}
	if l.band != "strong" || l.method.Seed == nil || l.method.Seed.BuildID != buildID {
		t.Fatalf("seed link: band %s, method %s; want strong with seed.build_id %s", l.band, l.raw, buildID)
	}
	if l.score >= linkAmbiguous {
		t.Fatalf("score %.4f: the fixture should score weak on its own (the seed must be what makes it strong)", l.score)
	}
	if o, ok := r.moduleLinkRow(t, other, mlSlug); ok && (o.band == "strong" || o.method.Seed != nil) {
		t.Fatalf("a book the seed did not name got a seed link: %s %s", o.band, o.raw)
	}

	// Money: the publish re-map embedded the module's texts on a book job of the seeded book.
	if got := r.cached(t, texts); got != len(texts) {
		t.Fatalf("%d of %d module texts embedded by the publish re-map", got, len(texts))
	}
	if r.f.posts.Load() == posts {
		t.Fatal("no embedding call on publish")
	}
	var jobs, others int
	var spent float64
	if err := r.svc.pool.QueryRow(ctx, `SELECT count(*) FILTER (WHERE record_id = $2 AND kind = 'embed' AND status = 'done'),
			COALESCE(sum(spent_usd) FILTER (WHERE record_id = $2), 0)::float8, count(*) FILTER (WHERE record_id <> $2)
		FROM rh.book_jobs WHERE owner_id = $1`, testUser, seeded).Scan(&jobs, &spent, &others); err != nil {
		t.Fatal(err)
	}
	if jobs != 1 || spent <= 0 || others != 0 {
		t.Fatalf("book jobs: %d done embed job(s) for the seeded book with $%v spent, %d for other books; want 1, > 0, 0", jobs, spent, others)
	}
	after, err := r.ledger.Build(ctx, buildID)
	if err != nil {
		t.Fatal(err)
	}
	if after.Status != "published" || after.SpentUnits != before.SpentUnits || after.ReservedUnits != 0 || after.Calls != before.Calls {
		t.Fatalf("the module build was billed for the publish re-map: before %+v after %+v", *before, *after)
	}
	if l.method.Embed == nil || l.method.Embed.TopicCosine == nil || l.method.Embed.Job != "ok" {
		t.Fatalf("the seed link carries no embedding part: %s", l.raw)
	}

	// A read stays cache-only: the seeded book, forced stale, re-maps on its view with no call, and the
	// seed link survives it (from the cached vectors).
	if _, err := r.svc.pool.Exec(ctx, `UPDATE rh.user_books SET modules_stamp = NULL WHERE owner_id = $1 AND record_id = $2`, testUser, seeded); err != nil {
		t.Fatal(err)
	}
	posts = r.f.posts.Load()
	if code, raw := r.req(t, http.MethodGet, testUser, "/api/books/"+seeded, ""); code != 200 {
		t.Fatal(code, raw)
	}
	if r.f.posts.Load() != posts {
		t.Fatalf("a read spent: %d embedding call(s)", r.f.posts.Load()-posts)
	}
	l, ok = r.moduleLinkRow(t, seeded, mlSlug)
	if !ok || l.band != "strong" || l.method.Seed == nil || l.method.Embed == nil || l.method.Embed.Job != "cache" || l.method.Embed.TopicCosine == nil {
		t.Fatalf("the seed link after a read's re-map: %s", l.raw)
	}
}

// 🔴 §18 fix 2, 3: adding a book (spend) embeds EVERY published module's topic and concept texts, and a
// module link gets the embedding signal: chapters that share one word each with the module (so the
// words give L = 0) but whose vectors point its way link it as ambiguous (a matrix), never strong.
func TestBookModuleLinkEmbeddingSignal(t *testing.T) {
	r := newMLRig(t)
	ctx := context.Background()
	if err := r.svc.mods.Put(ctx, testUser, mlStrokeModule()); err != nil {
		t.Fatal(err)
	}
	if err := r.svc.mods.Put(ctx, testUser, mlModule()); err != nil {
		t.Fatal(err)
	}
	id := addFixtureBook(t, r.svc, testUser, "OL900103M", "Brain Recovery", nil, mlStrokeChapters)
	if err := r.svc.mapBook(ctx, testUser, id, true); err != nil { // what Add runs
		t.Fatal(err)
	}
	for _, m := range []Module{mlStrokeModule(), mlModule()} {
		texts := r.moduleTexts(t, m)
		if got := r.cached(t, texts); got != len(texts) {
			t.Errorf("%s: %d of %d topic/concept texts embedded by the add", m.Slug, got, len(texts))
		}
	}
	l, ok := r.moduleLinkRow(t, id, mlStrokeSlug)
	if !ok {
		t.Fatal("no link to the stroke module")
	}
	e := l.method.Embed
	if l.method.Lexical.Score != 0 || e == nil || e.TopicCosine == nil || e.Signal == nil {
		t.Fatalf("link %s: want L 0 and an embedding part with topic_cosine and signal", l.raw)
	}
	if l.band != "ambiguous" || *e.Signal != 1 || l.score != 0.4 {
		t.Fatalf("link band %s score %.4f signal %v (cosine %v), want ambiguous, 0.4, signal 1 — %s", l.band, l.score, *e.Signal, *e.TopicCosine, l.raw)
	}
	var cells int
	if err := r.svc.pool.QueryRow(ctx, `SELECT count(*) FROM rh.book_gap_cells WHERE owner_id = $1 AND record_id = $2 AND topic_kind = 'module' AND topic_slug = $3`,
		testUser, id, mlStrokeSlug).Scan(&cells); err != nil || cells != len(mlStrokeChapters) {
		t.Fatalf("%d cells (%v), want a matrix of %d", cells, err, len(mlStrokeChapters))
	}
}

// The module link's score and band, pinned on literal inputs (moduleEmbedScale at the live 0.60 / 0.70):
// T = 0.6·L + 0.4·clamp((C − 0.60) / 0.10, 0, 1); an embedding never makes a link strong.
func TestModuleEmbedScaleLiteral(t *testing.T) {
	if liveModuleEmbed.Lo != 0.60 || liveModuleEmbed.Hi != 0.70 {
		t.Fatalf("live scale %+v; the cases below are for 0.60 / 0.70", liveModuleEmbed)
	}
	link := func(L float64) topicLink {
		var m linkMethod
		m.Lexical.Score = L
		return topicLink{Slug: "m", Score: round4(linkWeightLexical * L), Band: linkBand(round4(linkWeightLexical*L), false, L), Method: m}
	}
	for _, c := range []struct {
		L, C  float64
		score float64
		band  string
	}{
		{0, 0.65, 0.2, "ambiguous"},           // the middle of the scale: exactly the ambiguous line
		{0, 0.6499, 0.1996, "weak"},           // just under it
		{0, 0.59, 0, "weak"},                  // below Lo: no signal
		{0, 0.90, 0.4, "ambiguous"},           // above Hi: capped at 1, still never strong
		{0.30, 0.70, 0.58, "ambiguous"},       // over the strong line by score, capped (no core evidence)
		{0.80, 0.70, 0.88, "strong"},          // strong from the words (0.6·L = 0.48 >= 0.45)
		{0.0415, 0.62, 0.1049, "weak"},        // the live Doidge case's words with a modest cosine
		{0.1981, 0.6305, 0.2409, "ambiguous"}, // gold: Diamond × why-civilizations-collapse
	} {
		got := liveModuleEmbed.apply(link(c.L), c.C)
		if got.Score != c.score || got.Band != c.band {
			t.Errorf("L %.4f C %.4f: score %.4f band %s, want %.4f %s", c.L, c.C, got.Score, got.Band, c.score, c.band)
		}
	}
}
