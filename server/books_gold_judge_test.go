//go:build goldjudge

package main

// P4 closing measurement and §17 (claudedocs/book-mapping-design.md §7 P4, §14.5, §17): run the REAL
// judge on the gold cells and report the three-band scores BEFORE (the similarity scorer, live
// thresholds, real bge-m3 vectors) and AFTER (its stored judgements overlaid), above all the covers
// recall, plus the cost per book. The judge is the server's own code: buildJudgeItems,
// buildReviewItems, pickJudgeTodo, judgeRequest, judger.call, checkJudgement, overlayJudgement.
//
//	GOLD_JUDGE_DRY=1 go test -tags goldjudge -run TestGoldJudge -count=1 -v .     # plan + worst case; no key, no network
//	OPENROUTER_API_KEY=… go test -tags goldjudge -run TestGoldJudge -count=1 -v . # the run (in server/)
//
// 🔴 Spend: a HARD cap of $0.10 per run (goldJudgeCapUSD), in memory, with the server's reservation
// rule (every call's worst case reserved before it is sent; settled at usage.cost). The key is read
// from OPENROUTER_API_KEY only and never printed. Every answer is cached by its input hash in
// testdata/books/judge/<model>.json: a re-run sends only what is not cached (commit the file to keep
// the measurement); new answers are ADDED to the file, nothing in it is replaced. The model is
// BOOK_JUDGE_MODEL, else the server's default.
//
// What is asked per book is what a first server run would send: every unclear chapter, then the review
// calls (each chapter's top cells by cosine left at none) while the book's summed worst case stays
// within BOOK_JOB_CAP_USD's default (pickJudgeTodo).
//
// 🔴 Never a silent pass: a dry run or a run stopped by the cap FAILS with a banner. With calls not
// cached and no key, the test prints exactly which (book, chapter, concepts) are missing, their count
// and estimated cost, the numbers on what IS cached, and SKIPS with that reason. GOLD_JUDGE_FAKE=1 runs
// the whole path against the stub judge of books_p4_test.go (cache in a temp dir) and says loudly that
// the numbers are not a measurement.

import (
	"context"
	"encoding/json"
	"errors"
	"math"
	"os"
	"path/filepath"
	"sort"
	"strings"
	"sync"
	"testing"
	"time"
)

const (
	goldJudgeCapUSD   = 0.10
	goldJudgeUpstream = "https://openrouter.ai/api/v1"
)

// memJudgeLedger: the server's reservation rule, in memory, capped.
type memJudgeLedger struct {
	mu                   sync.Mutex
	cap, spent, reserved float64
	calls, refused       int
}

func (l *memJudgeLedger) reserve(_ context.Context, usd float64) (int64, error) {
	l.mu.Lock()
	defer l.mu.Unlock()
	if l.spent+l.reserved+usd > l.cap+1e-12 {
		l.refused++
		return 0, errBookJobOverBudget
	}
	l.reserved += usd
	l.calls++
	return usdToUnitsCeil(usd), nil
}

func (l *memJudgeLedger) settle(_ context.Context, granted int64, cost *float64) {
	l.mu.Lock()
	defer l.mu.Unlock()
	g := unitsToUSD(granted)
	l.reserved = math.Max(l.reserved-g, 0)
	if cost != nil && *cost >= 0 && !math.IsNaN(*cost) && !math.IsInf(*cost, 0) {
		l.spent += *cost
	} else {
		l.spent += g
	}
}

func TestGoldJudge(t *testing.T) {
	banner := strings.Repeat("#", 78)
	fake := os.Getenv("GOLD_JUDGE_FAKE") == "1"
	dry := os.Getenv("GOLD_JUDGE_DRY") == "1"
	model := os.Getenv("BOOK_JUDGE_MODEL")
	if model == "" {
		model = defaultBookJudgeModel
	}
	cacheDir := filepath.Join("testdata", "books", "judge")
	upstream, key := goldJudgeUpstream, os.Getenv("OPENROUTER_API_KEY")
	if fake {
		f := newFakeJudge(t)
		upstream, key, model, cacheDir = f.srv.URL, "test-key", p4JudgeModel, t.TempDir()
		t.Logf("!!! GOLD_JUDGE_FAKE=1: the stub judge, NOT a measurement")
	}
	cachePath := goldJudgeCachePath(cacheDir, model)

	books := goldJudgeBooks(t, model)
	cache := loadGoldJudgeCache(t, cachePath, model)
	type job struct {
		book string
		it   judgeItem
	}
	var todo []job
	var todoItems, leftOut []judgeItem
	plan := map[*goldJudgeBook][]judgeItem{}
	items, cells := 0, 0
	for _, gb := range books {
		send, skipped := gb.items(goldJudgeDryPrice, model)
		leftOut = append(leftOut, skipped...)
		plan[gb] = send
		for _, it := range send {
			items++
			cells += len(it.Offers)
			if _, ok := cache.Judgements[it.Hash]; !ok {
				todo = append(todo, job{gb.id, it})
				todoItems = append(todoItems, it)
			}
		}
	}
	price := goldJudgeDryPrice
	var j *judger
	if !dry && len(todo) > 0 && key != "" {
		prices := newPriceBook(upstream, key, model)
		if err := prices.refresh(context.Background()); err != nil {
			t.Fatalf("the judge model's price: %v", err)
		}
		var err error
		if price, err = prices.priceFor(model); err != nil {
			t.Fatalf("%s has no price: refusing (an unpriced call cannot be capped): %v", model, err)
		}
		j = newJudger(upstream, key, model, "", goldJudgeCapUSD, prices)
	}
	var worst, about float64
	for _, x := range todo {
		body := judgeRequest(model, x.it)
		worst += judgeWorstUSD(body, price)
		about += judgeAboutUSD(body, price)
	}
	t.Logf("judge %s: %d call(s) over %d gold cell(s) offered (%d review call(s) left out by the per-book cap); %d cached, %d to send; about $%.4f, worst case $%.4f (cap $%.2f)",
		model, items, cells, len(leftOut), items-len(todo), len(todo), about, worst, goldJudgeCapUSD)
	if len(todo) > 0 {
		t.Logf("not cached (%d call(s)):\n%s", len(todo), strings.Join(describeJudgeItems(books, todoItems), "\n"))
	}
	if dry {
		t.Fatalf("\n%s\nDRY RUN (GOLD_JUDGE_DRY=1): nothing was sent and nothing was measured.\n%s", banner, banner)
	}

	// The run: at most judgeParallel calls at a time, each reserved against the $0.10 cap first. New
	// answers are added to the cache file as they come (an interrupted run keeps what it paid for).
	led := &memJudgeLedger{cap: goldJudgeCapUSD}
	if len(todo) > 0 && j != nil {
		var mu sync.Mutex
		ch := make(chan job)
		var wg sync.WaitGroup
		var failures []string
		for w := 0; w < judgeParallel; w++ {
			wg.Add(1)
			go func() {
				defer wg.Done()
				for x := range ch {
					ctx, cancel := context.WithTimeout(context.Background(), judgeRequestTimeout)
					ans, err := j.call(ctx, led, judgeRequest(model, x.it))
					cancel()
					mu.Lock()
					if err != nil {
						if !errors.Is(err, errBookJobOverBudget) {
							failures = append(failures, strings.ReplaceAll(err.Error(), key, "[key]"))
						}
						mu.Unlock()
						continue
					}
					outcome, out, offered, dropped := checkJudgement(x.it, ans.Content)
					cache.Judgements[x.it.Hash] = goldJudgeCached{Book: x.book, Chapter: x.it.SectionTitle, Outcome: outcome, Offered: offered, Dropped: dropped,
						Output: out, CostUSD: ans.Cost, Usage: ans.Usage, JudgedAt: time.Now().UTC().Format(time.RFC3339)}
					writeGoldJudgeCache(t, cachePath, cache)
					mu.Unlock()
				}
			}()
		}
		for _, x := range todo {
			ch <- x
		}
		close(ch)
		wg.Wait()
		t.Logf("this run: %d call(s), $%.6f spent (cap $%.2f), %d refused by the cap, %d failed %v", led.calls, led.spent, goldJudgeCapUSD, led.refused, len(failures), failures)
	}

	// Before / after, in three bands, over every gold cell of every judged book: the unclear calls
	// alone (P4, §14.5), then with the review calls (§17).
	report := func(name string, pick func(*goldJudgeBook) []judgeItem) (bandScore, []judgeItem) {
		before, after, judged, missing := goldJudgeScore(books, cache, model, pick)
		for _, x := range []struct {
			name string
			s    bandScore
		}{{"BEFORE (similarity, live thresholds)", before}, {"AFTER " + name, after}} {
			conf := x.s.strict()
			t.Logf("== %s", x.name)
			for _, lenient := range []bool{false, true} {
				p, r, f := x.s.prf(lenient)
				mode := "strict "
				if lenient {
					mode = "lenient"
				}
				t.Logf("   %s  none P %.2f R %.2f | touched P %.2f R %.2f | covers P %.2f R %.2f | macro-F1 %.3f", mode, p[0], r[0], p[1], r[1], p[2], r[2], f)
			}
			t.Logf("   covers: predicted %d, of them gold covers %d; gold covers found %d/%d", x.s.predicted(bandCovers), conf[bandCovers][bandCovers], conf[bandCovers][bandCovers], conf[bandCovers][0]+conf[bandCovers][1]+conf[bandCovers][2])
			t.Logf("   bands (rows gold, cols predicted none/touched/covers): none %v  touched %v  covers %v", conf[0], conf[1], conf[2])
			t.Logf("   grades (rows gold): none %v  mentions %v  partial %v  covers %v", x.s.grade[0], x.s.grade[1], x.s.grade[2], x.s.grade[3])
		}
		t.Logf("judged cells (%s), rows gold grade, cols judge verdict none/mentions/partial/covers: none %v  mentions %v  partial %v  covers %v",
			name, judged[0], judged[1], judged[2], judged[3])
		return after, missing
	}
	report("(unclear calls only, P4)", func(gb *goldJudgeBook) []judgeItem { return gb.core })
	withReview, missing := report("(unclear + review calls, §17)", func(gb *goldJudgeBook) []judgeItem { return plan[gb] })
	// 🔴 §17.2 as recorded (92 review calls, 2026-12-26): never lower, silently.
	if !fake && len(missing) == 0 {
		_, _, f1 := withReview.prf(true)
		if found := withReview.strict()[bandCovers][bandCovers]; found != 8 || f1 < 0.85 {
			t.Errorf("unclear + review calls: gold covers found %d/9 (want 8), lenient macro-F1 %.3f (want >= 0.85; measured 0.856)", found, f1)
		}
	}

	offered, dropped, malformed := 0, 0, 0
	type bookCost struct {
		calls       int
		usd         float64
		prompt, out int
	}
	costs := map[string]*bookCost{}
	for _, gb := range books {
		bc := &bookCost{}
		costs[gb.id] = bc
		for _, it := range plan[gb] {
			c, ok := cache.Judgements[it.Hash]
			if !ok {
				continue
			}
			bc.calls++
			if c.CostUSD != nil {
				bc.usd += *c.CostUSD
			}
			var u struct {
				Prompt     int `json:"prompt_tokens"`
				Completion int `json:"completion_tokens"`
			}
			_ = json.Unmarshal(c.Usage, &u)
			bc.prompt += u.Prompt
			bc.out += u.Completion
			offered += c.Offered
			dropped += c.Dropped
			if c.Outcome != "ok" {
				malformed++
			}
		}
	}
	t.Logf("items offered %d, dropped %d (quote or schema checks); malformed judgements %d", offered, dropped, malformed)
	ids := make([]string, 0, len(costs))
	for id := range costs {
		ids = append(ids, id)
	}
	sort.Strings(ids)
	var total float64
	for _, id := range ids {
		c := costs[id]
		total += c.usd
		t.Logf("cost %-14s %2d call(s)  $%.5f  (%d prompt + %d completion tokens)", id, c.calls, c.usd, c.prompt, c.out)
	}
	t.Logf("cost, all judged books: $%.5f (OpenRouter usage.cost, as cached)", total)
	switch {
	case len(missing) > 0 && j == nil:
		t.Skipf("\n%s\n%d judge call(s) are NOT CACHED and OPENROUTER_API_KEY is not set: THE AFTER NUMBERS WITH REVIEW CALLS ARE PARTIAL (listed above).\nNot a pass. Record them with:\n  %s\n%s", banner, len(missing), goldJudgeRecordCommand, banner)
	case len(missing) > 0:
		t.Fatalf("\n%s\n%d judge call(s) are not cached (the cap or a failure stopped the run): THE AFTER NUMBERS ARE PARTIAL.\nRe-run to finish (only the missing calls are sent).\n%s", banner, len(missing), banner)
	}
}

func writeGoldJudgeCache(t *testing.T, path string, c goldJudgeCache) {
	if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
		t.Error(err)
		return
	}
	b, err := json.MarshalIndent(c, "", " ")
	if err != nil {
		t.Error(err)
		return
	}
	tmp := path + ".tmp"
	if err := os.WriteFile(tmp, append(b, '\n'), 0o644); err != nil {
		t.Error(err)
		return
	}
	if err := os.Rename(tmp, path); err != nil {
		t.Error(err)
	}
}
