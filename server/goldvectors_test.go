package main

// Recorded embedding vectors for the gold set (design §7 P4 step 1). tools/record-gold-vectors.mjs
// writes them; the retune harness (books_gold_retune_test.go, build tag goldvectors) reads them with
// loadGoldVectors. The two sides meet at a file format, so the format is pinned here against a fixture
// the node writer must reproduce byte for byte (tests/record-gold-vectors-unit.mjs writes the same
// inputs and compares with testdata/books/vectors-fixture).
//
// Layout of a vectors directory (one model):
//
//	texts.json            what is embedded: {model, texts: [{key, text, uses}]}; key = textKey(text),
//	                      text = embedText(...) of exactly what the server sends (bookgaps.go mapBook)
//	<model>.json          the index: {schema, model, dims, count, f32, f32_sha256, keys, runs}
//	<model>.f32           count x dims float32, little-endian, row i is keys[i]
//
// <model> is the model id with "/" replaced by "__" (baai/bge-m3 -> baai__bge-m3).

import (
	"crypto/sha256"
	"encoding/binary"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"math"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

type goldText struct {
	Key  string   `json:"key"`
	Text string   `json:"text"`
	Uses []string `json:"uses"`
}

type goldTexts struct {
	Schema int        `json:"schema"`
	About  string     `json:"about"`
	Model  string     `json:"model"`
	Texts  []goldText `json:"texts"`
}

type goldVectorIndex struct {
	Schema    int               `json:"schema"`
	Model     string            `json:"model"`
	Dims      int               `json:"dims"`
	Count     int               `json:"count"`
	F32       string            `json:"f32"`
	F32SHA256 string            `json:"f32_sha256"`
	Keys      []string          `json:"keys"`
	Runs      []json.RawMessage `json:"runs"`
}

func goldModelFile(model string) string { return strings.ReplaceAll(model, "/", "__") }

// loadGoldVectors reads one model's recorded vectors. os.ErrNotExist (wrapped) when none were
// recorded; any other error is a damaged file and must fail the caller.
func loadGoldVectors(dir, model string) (map[string][]float32, goldVectorIndex, error) {
	var idx goldVectorIndex
	raw, err := os.ReadFile(filepath.Join(dir, goldModelFile(model)+".json"))
	if err != nil {
		return nil, idx, err
	}
	if err := json.Unmarshal(raw, &idx); err != nil {
		return nil, idx, fmt.Errorf("vector index: %w", err)
	}
	if idx.Schema != 1 || idx.Model != model || idx.Dims <= 0 || idx.Count != len(idx.Keys) || idx.F32 != goldModelFile(model)+".f32" {
		return nil, idx, fmt.Errorf("vector index: bad header (schema %d, model %q, dims %d, count %d, %d keys, f32 %q)", idx.Schema, idx.Model, idx.Dims, idx.Count, len(idx.Keys), idx.F32)
	}
	data, err := os.ReadFile(filepath.Join(dir, idx.F32))
	if err != nil {
		return nil, idx, fmt.Errorf("vector data: %w", err)
	}
	sum := sha256.Sum256(data)
	if hex.EncodeToString(sum[:]) != idx.F32SHA256 {
		return nil, idx, fmt.Errorf("vector data: sha256 %s, the index says %s", hex.EncodeToString(sum[:]), idx.F32SHA256)
	}
	if len(data) != idx.Count*idx.Dims*4 {
		return nil, idx, fmt.Errorf("vector data: %d bytes for %d x %d float32", len(data), idx.Count, idx.Dims)
	}
	out := make(map[string][]float32, idx.Count)
	for i, k := range idx.Keys {
		if _, dup := out[k]; dup || len(k) != 64 {
			return nil, idx, fmt.Errorf("vector index: key %d %q repeated or not a sha256", i, k)
		}
		v := make([]float32, idx.Dims)
		for j := range v {
			v[j] = math.Float32frombits(binary.LittleEndian.Uint32(data[(i*idx.Dims+j)*4:]))
			if f := float64(v[j]); math.IsNaN(f) || math.IsInf(f, 0) {
				return nil, idx, fmt.Errorf("vector %d: a non-finite component", i)
			}
		}
		out[k] = v
	}
	return out, idx, nil
}

// 🔴 OpenRouter's REAL embeddings answer (recorded 2026-12-26 in the vectors index, runs[0].usage)
// carries usage.cost, and the server settles at it, not at prompt_tokens x price. The price here is
// 100x the real one so the two paths give different units: 5478 tokens x $1e-6 = $0.0055 (55 units)
// vs the billed cost $0.0000548 (1 unit, rounded up).
func TestEmbedSettlesAtRealUsageCost(t *testing.T) {
	raw, err := os.ReadFile(filepath.Join(goldVectorsDir, "baai__bge-m3.json"))
	if err != nil {
		t.Fatal(err)
	}
	var idx struct {
		Runs []struct {
			Usage []json.RawMessage `json:"usage"`
		} `json:"runs"`
	}
	if err := json.Unmarshal(raw, &idx); err != nil || len(idx.Runs) == 0 || len(idx.Runs[0].Usage) == 0 {
		t.Fatalf("no recorded usage: %v", err)
	}
	var u embedUsage
	if err := json.Unmarshal(idx.Runs[0].Usage[0], &u); err != nil {
		t.Fatal(err)
	}
	if u.Cost == nil || u.PromptTokens == nil || *u.PromptTokens != 5478 || *u.Cost != 5.478e-05 {
		t.Fatalf("recorded usage %s: want prompt_tokens 5478 and cost 5.478e-05", idx.Runs[0].Usage[0])
	}
	mp := modelPrice{Prompt: 1e-6}
	if got := settledUnits(100, &u, mp); got != 1 {
		t.Fatalf("settled at %d units, want 1 (usage.cost), not 55 (tokens x price) or 100 (the reservation)", got)
	}
	u.Cost = nil
	if got := settledUnits(100, &u, mp); got != 55 {
		t.Fatalf("without cost: %d units, want 55 (tokens x price)", got)
	}
	if got := settledUnits(100, nil, mp); got != 100 {
		t.Fatalf("without usage: %d units, want the reservation 100", got)
	}
}

// The format seam, pinned: the fixture was written by tools/record-gold-vectors.mjs (its unit test
// rewrites the same inputs and fails if the bytes differ), and is read here with the harness's loader.
func TestGoldVectorFileFormat(t *testing.T) {
	dir := filepath.Join("testdata", "books", "vectors-fixture")
	vecs, idx, err := loadGoldVectors(dir, "test/model-a")
	if err != nil {
		t.Fatal(err)
	}
	// Literal values (tests/record-gold-vectors-unit.mjs FIXTURE): two texts, 3 dims.
	want := map[string][]float32{
		textKey("alpha chapter"): {0.25, -1.5, 3},
		textKey("beta concept"):  {1e-3, 0, -0.125},
	}
	if idx.Dims != 3 || idx.Count != 2 || len(vecs) != 2 {
		t.Fatalf("dims %d count %d vecs %d, want 3 2 2", idx.Dims, idx.Count, len(vecs))
	}
	for k, w := range want {
		got := vecs[k]
		if len(got) != len(w) {
			t.Fatalf("%s: %v, want %v", k, got, w)
		}
		for i := range w {
			if got[i] != w[i] {
				t.Fatalf("%s: %v, want %v", k, got, w)
			}
		}
	}
	// A damaged file is an error, never an empty set.
	tmp := t.TempDir()
	for _, f := range []string{"test__model-a.json", "test__model-a.f32"} {
		b, err := os.ReadFile(filepath.Join(dir, f))
		if err != nil {
			t.Fatal(err)
		}
		if f == "test__model-a.f32" {
			b[0] ^= 1
		}
		if err := os.WriteFile(filepath.Join(tmp, f), b, 0o644); err != nil {
			t.Fatal(err)
		}
	}
	if _, _, err := loadGoldVectors(tmp, "test/model-a"); err == nil || !strings.Contains(err.Error(), "sha256") {
		t.Fatalf("a flipped bit was not refused: %v", err)
	}
	if _, _, err := loadGoldVectors(t.TempDir(), "test/model-a"); !os.IsNotExist(err) {
		t.Fatalf("no vectors: want a not-exist error, got %v", err)
	}
}
