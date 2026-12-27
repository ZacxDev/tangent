package main

// Books, phase P3: embeddings for the chapter x concept matrix (claudedocs/book-mapping-design.md
// §4 step 3, §5.2.3, §5.3, §6, §8 Q5), billed to a BOOK JOB.
//
//	EMBED_MODEL       the OpenRouter embedding model (default baai/bge-m3: $0.01 per M input tokens on
//	                  GET /api/v1/embeddings/models, read 2026-12-26; 1024 dimensions, 8194-token context)
//	BOOK_JOB_CAP_USD  the cap of ONE book job, embeddings included (default $0.25, design §6)
//
// A vector is computed once per (model, sha256(text)) and cached in rh.text_embeddings; a cached text
// costs nothing and is never sent again. Vectors are kept as float32 (Postgres real[]) from the moment
// they arrive, so a book mapped from fresh vectors and one mapped from the cache score identically.
//
// 🔴 Money (design §5.3): every call is reserved, settled and capped against ONE rh.book_jobs row,
// through the same reserve/settle/release helpers as a module build (budget.go reserveSpend …), at
// the price book's HIGHEST listed price, with the input bounded by the request's bytes
// (estimateInputTokens). Never against rh.module_builds: a book job is not a module build, so it
// takes no instance build lock, makes ActiveBuild bill nothing to it, and cannot cause errBuildLock.
// A job that reaches its cap ends ITSELF as over_budget; it never trips the LLM proxy's budget latch.
// The call goes out from the backend (never through the agent's /llm/v1 route, whose llmPaths do not
// include embeddings), with the proxy's upstream, key and attribution headers.

import (
	"bytes"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"log"
	"math"
	"net/http"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"
)

const (
	defaultEmbedModel   = "baai/bge-m3"
	defaultBookJobCap   = 0.25
	embedBatch          = 64   // texts per upstream call
	maxEmbedTextBytes   = 6000 // a text is cut here (bge-m3: 8194 tokens; a byte is at most one token)
	maxEmbedDims        = 8192 // rh.text_embeddings CHECK
	maxEmbedResponse    = 64 << 20
	embedRequestTimeout = 60 * time.Second
)

var (
	errEmbedUnavailable = errors.New("embeddings unavailable")
	// errBookJobOverBudget: the job's cap is reached; the job is over_budget (itself only).
	errBookJobOverBudget = errors.New("book job budget reached")
)

// embedder makes billed embedding calls for book jobs. nil = no embeddings on this instance (no key,
// or no database): cells are scored lexically, and say so.
type embedder struct {
	upstream, key, model, referer string
	client                        *http.Client
	prices                        *priceBook // newEmbedPriceBook: /embeddings/models
	pool                          *pgxpool.Pool
	capUSD                        float64
	batch                         int // texts per call (embedBatch; a test lowers it)
}

func newEmbedder(pool *pgxpool.Pool, upstream, key, model, siteURL string, capUSD float64, prices *priceBook) *embedder {
	referer := ""
	if siteURL != "" {
		referer = strings.TrimRight(siteURL, "/") + "/"
	}
	return &embedder{upstream: strings.TrimRight(upstream, "/"), key: key, model: model, referer: referer, pool: pool, capUSD: capUSD, prices: prices, batch: embedBatch,
		client: &http.Client{Timeout: embedRequestTimeout, Transport: &http.Transport{Proxy: http.ProxyFromEnvironment}}}
}

// embedText is what is embedded for a text: trimmed, cut at maxEmbedTextBytes on a rune boundary.
func embedText(s string) string {
	s = strings.TrimSpace(s)
	if len(s) <= maxEmbedTextBytes {
		return s
	}
	cut := maxEmbedTextBytes
	for cut > 0 && !utf8RuneStart(s[cut]) {
		cut--
	}
	return s[:cut]
}

func utf8RuneStart(b byte) bool { return b&0xC0 != 0x80 }

func textKey(s string) string {
	sum := sha256.Sum256([]byte(embedText(s)))
	return hex.EncodeToString(sum[:])
}

// cachedVectors reads the stored vectors for texts (no network, no spend), keyed by textKey.
func cachedVectors(ctx context.Context, q pgxQuerier, model string, texts []string) (map[string][]float32, error) {
	out := map[string][]float32{}
	if model == "" || len(texts) == 0 {
		return out, nil
	}
	keys := make([]string, 0, len(texts))
	seen := map[string]bool{}
	for _, t := range texts {
		if k := textKey(t); !seen[k] {
			seen[k] = true
			keys = append(keys, k)
		}
	}
	rows, err := q.Query(ctx, `SELECT text_sha256, vec FROM rh.text_embeddings WHERE model = $1 AND text_sha256 = ANY($2)`, model, keys)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	for rows.Next() {
		var k string
		var v []float32
		if err := rows.Scan(&k, &v); err != nil {
			return nil, err
		}
		out[k] = v
	}
	return out, rows.Err()
}

// ---------------------------------------------------------------- the book job (its spend row)

// startJob opens a running book job with the instance cap. It refuses (errEmbedUnavailable) when the
// embedding model has no price: an unpriced call could not be capped.
func (e *embedder) startJob(ctx context.Context, owner, recordID string) (string, error) {
	if e == nil {
		return "", errEmbedUnavailable
	}
	if _, err := e.prices.priceFor(e.model); err != nil {
		return "", fmt.Errorf("%w: %v", errEmbedUnavailable, err)
	}
	capU := usdToUnitsCeil(e.capUSD)
	if capU <= 0 {
		return "", fmt.Errorf("%w: BOOK_JOB_CAP_USD is not positive", errEmbedUnavailable)
	}
	var id string
	err := e.pool.QueryRow(ctx, `INSERT INTO rh.book_jobs (owner_id, record_id, kind, model, cap_usd) VALUES ($1, $2, 'embed', $3, $4::numeric)
		RETURNING id::text`, owner, recordID, e.model, unitsSQL(capU)).Scan(&id)
	return id, err
}

// endJob closes a running job; a job already ended (over_budget) keeps its status.
func (e *embedder) endJob(ctx context.Context, jobID, status string) {
	if _, err := e.pool.Exec(ctx, `UPDATE rh.book_jobs SET status = $2, ended_at = now() WHERE id = $1::uuid AND status = 'running'`, jobID, status); err != nil {
		log.Printf("book job %s: ending as %s: %v", jobID, status, err)
	}
}

// ---------------------------------------------------------------- embedding

// embedResult is what one job's embedding produced.
type embedResult struct {
	vecs   map[string][]float32 // textKey -> vector, cached and fresh
	status string               // ok | partial | over_budget | failed | unavailable
	fresh  int                  // texts embedded by this call (the rest were cached)
}

// embedAll returns vectors for texts: the cached ones, then the missing ones fetched in batches and
// billed to jobID. It stops at the first refusal (over the cap) or failure and returns what it has;
// the caller scores the rest lexically.
func (e *embedder) embedAll(ctx context.Context, jobID string, texts []string) embedResult {
	res := embedResult{status: "ok"}
	vecs, err := cachedVectors(ctx, e.pool, e.model, texts)
	if err != nil {
		log.Printf("book job %s: reading cached vectors: %v", jobID, err)
		return embedResult{vecs: map[string][]float32{}, status: "failed"}
	}
	res.vecs = vecs
	var missing []string
	seen := map[string]bool{}
	for _, t := range texts {
		k := textKey(t)
		if _, ok := vecs[k]; ok || seen[k] || embedText(t) == "" {
			continue
		}
		seen[k] = true
		missing = append(missing, embedText(t))
	}
	size := max(e.batch, 1)
	for i := 0; i < len(missing); i += size {
		batch := missing[i:min(i+size, len(missing))]
		got, err := e.embedBatch(ctx, jobID, batch)
		if err != nil {
			if errors.Is(err, errBookJobOverBudget) {
				res.status = "over_budget"
			} else {
				log.Printf("book job %s: embedding: %v", jobID, err)
				res.status = "failed"
			}
			return res
		}
		for j, t := range batch {
			res.vecs[textKey(t)] = got[j]
		}
		res.fresh += len(batch)
	}
	return res
}

// embedBatch makes ONE billed call: reserve its worst case against the job (refused: the job ends
// over_budget, nothing is sent), send, settle at the reported cost, store the vectors.
func (e *embedder) embedBatch(ctx context.Context, jobID string, batch []string) ([][]float32, error) {
	mp, err := e.prices.priceFor(e.model)
	if err != nil {
		return nil, err
	}
	input := make([]any, len(batch))
	for i, t := range batch {
		input[i] = t
	}
	body := map[string]any{"model": e.model, "input": input, "encoding_format": "float"}
	raw, err := json.Marshal(body)
	if err != nil {
		return nil, err
	}
	// Worst case: every input byte a token (estimateInputTokens, also the per-text overhead), at the
	// highest listed prompt price, plus any per-request price. Embeddings have no output tokens.
	worst := float64(estimateInputTokens(body))*mp.Prompt + mp.Request
	granted, err := reserveSpend(ctx, e.pool, spendBookJobs, jobID, worst, worst)
	var ex *spendExceeded
	switch {
	case errors.As(err, &ex), errors.Is(err, errSpendNotRunning):
		e.endJob(context.WithoutCancel(ctx), jobID, "over_budget")
		log.Printf("book job %s: an embedding call's worst case $%.6f does not fit its cap: ended over_budget (this job only)", jobID, worst)
		return nil, errBookJobOverBudget
	case err != nil:
		return nil, err
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, e.upstream+"/embeddings", bytes.NewReader(raw))
	if err != nil {
		_ = releaseSpend(context.WithoutCancel(ctx), e.pool, spendBookJobs, jobID, granted)
		return nil, err
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+e.key)
	if e.referer != "" {
		req.Header.Set("HTTP-Referer", e.referer)
	}
	req.Header.Set("X-Title", "rabbit-hole books")
	resp, err := e.client.Do(req)
	if err != nil {
		// It may have reached the model: settle at the reservation, never release.
		e.settle(ctx, jobID, granted, nil, mp)
		return nil, fmt.Errorf("embeddings upstream: %w", err)
	}
	defer resp.Body.Close()
	data, rerr := io.ReadAll(io.LimitReader(resp.Body, maxEmbedResponse))
	var out struct {
		Data []struct {
			Index     int       `json:"index"`
			Embedding []float64 `json:"embedding"`
		} `json:"data"`
		Usage *embedUsage `json:"usage"`
	}
	jerr := json.Unmarshal(data, &out)
	e.settle(ctx, jobID, granted, out.Usage, mp)
	if rerr != nil {
		return nil, rerr
	}
	if resp.StatusCode/100 != 2 {
		return nil, fmt.Errorf("embeddings upstream: HTTP %d", resp.StatusCode)
	}
	if jerr != nil {
		return nil, fmt.Errorf("embeddings upstream: unreadable answer")
	}
	vecs, err := vectorsOf(len(batch), out.Data)
	if err != nil {
		return nil, err
	}
	for i, t := range batch {
		if _, err := e.pool.Exec(ctx, `INSERT INTO rh.text_embeddings (model, text_sha256, vec) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
			e.model, textKey(t), vecs[i]); err != nil {
			return nil, err
		}
	}
	return vecs, nil
}

// vectorsOf checks an answer: one finite, same-length vector per input, by index; float32 from here on.
func vectorsOf(n int, data []struct {
	Index     int       `json:"index"`
	Embedding []float64 `json:"embedding"`
}) ([][]float32, error) {
	if len(data) != n {
		return nil, fmt.Errorf("embeddings upstream: %d vectors for %d texts", len(data), n)
	}
	out := make([][]float32, n)
	dims := 0
	for _, d := range data {
		if d.Index < 0 || d.Index >= n || out[d.Index] != nil {
			return nil, fmt.Errorf("embeddings upstream: bad or repeated index %d", d.Index)
		}
		if len(d.Embedding) == 0 || len(d.Embedding) > maxEmbedDims || (dims != 0 && len(d.Embedding) != dims) {
			return nil, fmt.Errorf("embeddings upstream: a vector of %d dimensions", len(d.Embedding))
		}
		dims = len(d.Embedding)
		v := make([]float32, dims)
		for i, x := range d.Embedding {
			if math.IsNaN(x) || math.IsInf(x, 0) {
				return nil, fmt.Errorf("embeddings upstream: a non-finite component")
			}
			v[i] = float32(x)
		}
		out[d.Index] = v
	}
	return out, nil
}

// embedUsage is OpenRouter's usage object as the server reads it. A real bge-m3 answer (2026-12-26,
// testdata/books/vectors runs[].usage) carries prompt_tokens, total_tokens, cost, is_byok and
// cost_details; cost is what is billed.
type embedUsage struct {
	PromptTokens *int     `json:"prompt_tokens"`
	Cost         *float64 `json:"cost"`
}

// settledUnits: what a finished call is recorded at — usage.cost first (what OpenRouter billed),
// else the reported prompt tokens at the price book's price, else the whole reservation.
func settledUnits(granted int64, usage *embedUsage, mp modelPrice) int64 {
	switch {
	case usage != nil && usage.Cost != nil && *usage.Cost >= 0 && !math.IsInf(*usage.Cost, 0) && !math.IsNaN(*usage.Cost):
		return usdToUnitsCeil(*usage.Cost)
	case usage != nil && usage.PromptTokens != nil && *usage.PromptTokens >= 0:
		return usdToUnitsCeil(float64(*usage.PromptTokens)*mp.Prompt + mp.Request)
	}
	return granted
}

// settle records a finished call against the job at settledUnits.
func (e *embedder) settle(ctx context.Context, jobID string, granted int64, usage *embedUsage, mp modelPrice) {
	actual := settledUnits(granted, usage, mp)
	if actual > granted {
		log.Printf("book job %s: an embedding call cost $%.4f, more than its $%.4f reservation; recorded in full", jobID, unitsToUSD(actual), unitsToUSD(granted))
	}
	if err := settleSpend(context.WithoutCancel(ctx), e.pool, spendBookJobs, jobID, granted, actual); err != nil {
		log.Printf("book job %s: settling: %v", jobID, err)
	}
}

// ---------------------------------------------------------------- vectors

// cosine of two vectors of the same length (0 when either is empty, zero or they differ in length).
// Accumulated in float64 in index order: deterministic for the same float32 inputs.
func cosine(a, b []float32) (float64, bool) {
	if len(a) == 0 || len(a) != len(b) {
		return 0, false
	}
	var dot, na, nb float64
	for i := range a {
		x, y := float64(a[i]), float64(b[i])
		dot += x * y
		na += x * x
		nb += y * y
	}
	if na == 0 || nb == 0 {
		return 0, false
	}
	return dot / (math.Sqrt(na) * math.Sqrt(nb)), true
}

// meanVector: the component-wise mean (float32), nil for none.
func meanVector(vs [][]float32) []float32 {
	if len(vs) == 0 {
		return nil
	}
	n := len(vs[0])
	sum := make([]float64, n)
	for _, v := range vs {
		if len(v) != n {
			return nil
		}
		for i, x := range v {
			sum[i] += float64(x)
		}
	}
	out := make([]float32, n)
	for i := range sum {
		out[i] = float32(sum[i] / float64(len(vs)))
	}
	return out
}

// BookJobView is one book job as the API shows it.
type BookJobView struct {
	ID        string     `json:"id"`
	Kind      string     `json:"kind"`
	Model     string     `json:"model"`
	Status    string     `json:"status"`
	CapUSD    float64    `json:"cap_usd"`
	SpentUSD  float64    `json:"spent_usd"`
	Calls     int        `json:"calls"`
	StartedAt time.Time  `json:"started_at"`
	EndedAt   *time.Time `json:"ended_at"`
}

// bookJobs: the owner's jobs for one book, newest first (at most 10).
func bookJobs(ctx context.Context, q pgxQuerier, owner, recordID string) ([]BookJobView, error) {
	rows, err := q.Query(ctx, `SELECT id::text, kind, model, status, cap_usd::float8, spent_usd::float8, calls, started_at, ended_at FROM rh.book_jobs
		WHERE owner_id = $1 AND record_id = $2 ORDER BY started_at DESC, id LIMIT 10`, owner, recordID)
	if err != nil {
		return nil, err
	}
	return pgx.CollectRows(rows, func(r pgx.CollectableRow) (BookJobView, error) {
		var j BookJobView
		err := r.Scan(&j.ID, &j.Kind, &j.Model, &j.Status, &j.CapUSD, &j.SpentUSD, &j.Calls, &j.StartedAt, &j.EndedAt)
		return j, err
	})
}
