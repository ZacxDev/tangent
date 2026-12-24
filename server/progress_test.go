package main

import (
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func mustDoc(t *testing.T, raw json.RawMessage) ProgressDoc {
	t.Helper()
	d := emptyProgress()
	if err := json.Unmarshal(raw, &d); err != nil {
		t.Fatalf("doc %s: %v", raw, err)
	}
	if err := d.normalize(); err != nil {
		t.Fatalf("doc %s: %v", raw, err)
	}
	return d
}

func docJSON(t *testing.T, d ProgressDoc) string {
	t.Helper()
	b, err := json.Marshal(d)
	if err != nil {
		t.Fatal(err)
	}
	return string(b)
}

type mergeVector struct {
	Name    string          `json:"name"`
	A, B, W json.RawMessage `json:"-"`
}

func loadVectors(t *testing.T) []mergeVector {
	t.Helper()
	raw, err := os.ReadFile(filepath.Join("..", "tests", "fixtures", "progress-merge-vectors.json"))
	if err != nil {
		t.Fatal(err)
	}
	var file struct {
		Cases []struct {
			Name string          `json:"name"`
			A    json.RawMessage `json:"a"`
			B    json.RawMessage `json:"b"`
			Want json.RawMessage `json:"want"`
		} `json:"cases"`
	}
	if err := json.Unmarshal(raw, &file); err != nil {
		t.Fatal(err)
	}
	if len(file.Cases) < 9 {
		t.Fatalf("only %d merge vectors loaded", len(file.Cases))
	}
	out := make([]mergeVector, 0, len(file.Cases))
	for _, c := range file.Cases {
		out = append(out, mergeVector{Name: c.Name, A: c.A, B: c.B, W: c.Want})
	}
	return out
}

// The shared vectors (also run against progress-merge.js by tests/progress-unit.mjs), both ways round.
func TestMergeVectors(t *testing.T) {
	for _, v := range loadVectors(t) {
		a, b, want := mustDoc(t, v.A), mustDoc(t, v.B), docJSON(t, mustDoc(t, v.W))
		if got := docJSON(t, MergeProgress(a, b)); got != want {
			t.Errorf("%s: merge(a,b)\n got %s\nwant %s", v.Name, got, want)
		}
		if got := docJSON(t, MergeProgress(b, a)); got != want {
			t.Errorf("%s: merge(b,a)\n got %s\nwant %s", v.Name, got, want)
		}
	}
}

// Join laws over every pair/triple of the vectors' documents: idempotent, commutative, associative.
// These are what make racing devices converge whatever order their PUTs land in.
func TestMergeIsAJoin(t *testing.T) {
	var docs []ProgressDoc
	for _, v := range loadVectors(t) {
		docs = append(docs, mustDoc(t, v.A), mustDoc(t, v.B))
	}
	for i, x := range docs {
		if got, want := docJSON(t, MergeProgress(x, x)), docJSON(t, x); got != want {
			t.Fatalf("not idempotent on doc %d:\n got %s\nwant %s", i, got, want)
		}
		for j, y := range docs {
			if docJSON(t, MergeProgress(x, y)) != docJSON(t, MergeProgress(y, x)) {
				t.Fatalf("not commutative on docs %d,%d", i, j)
			}
			for k, z := range docs {
				l := docJSON(t, MergeProgress(MergeProgress(x, y), z))
				r := docJSON(t, MergeProgress(x, MergeProgress(y, z)))
				if l != r {
					t.Fatalf("not associative on docs %d,%d,%d:\n%s\n%s", i, j, k, l, r)
				}
			}
		}
	}
}

func TestMergeDoesNotMutateItsInputs(t *testing.T) {
	a := mustDoc(t, json.RawMessage(`{"explored":{"game-theory":10},"tutor":{"game-theory":{"checks":{"k":{"reviewedAt":1}}}}}`))
	b := mustDoc(t, json.RawMessage(`{"explored":{"power-laws":20},"tutor":{"game-theory":{"checks":{"j":{"reviewedAt":2}}}}}`))
	before := docJSON(t, a)
	_ = MergeProgress(a, b)
	if docJSON(t, a) != before {
		t.Fatalf("MergeProgress mutated its first input: %s", docJSON(t, a))
	}
}

func TestNormalizeRefusesBadDocuments(t *testing.T) {
	cases := map[string]string{
		`{"explored":{"Not A Slug":1}}`:                                                     "explored: a key is not a topic slug",
		`{"explored":{"game-theory":-1}}`:                                                   "explored: a time is negative",
		`{"exploredResetAt":-5}`:                                                            "exploredResetAt is negative",
		`{"tutor":{"../etc":{}}}`:                                                           "tutor: a key is not a topic slug",
		`{"tutor":{"game-theory":{"checks":[1,2]}}}`:                                        "tutor: checks is not an object",
		`{"tutor":{"game-theory":{"checks":{"k":"clear"}}}}`:                                "tutor: a check is not an object",
		`{"narration":{"prefs":"fast","updatedAt":1}}`:                                      "narration: prefs is not a small JSON object",
		`{"lessons":{"Bad Slug":{"screen":"intro"}}}`:                                       "lessons: a key is not a topic slug",
		`{"lessons":{"game-theory":{"screen":"hook:Payoff!"}}}`:                             "lessons: a screen is not a screen key",
		`{"lessons":{"game-theory":{"screen":""}}}`:                                         "lessons: a screen is not a screen key",
		`{"lessons":{"game-theory":{"screen":"intro","index":-1}}}`:                         "lessons: an index is out of range",
		`{"lessons":{"game-theory":{"screen":"intro","index":1001}}}`:                       "lessons: an index is out of range",
		`{"lessons":{"game-theory":{"screen":"intro","updatedAt":-1}}}`:                     "lessons: a time is negative",
		`{"lessons":{"game-theory":{"screen":"intro","completedAt":-1}}}`:                   "lessons: a time is negative",
		`{"lessons":{"game-theory":{"screen":"recap","firstTry":{"correct":6,"total":5}}}}`: "lessons: firstTry is out of range",
		`{"lessons":{"game-theory":{"screen":"intro","state":[1]}}}`:                        "lessons: state is not a small JSON object",
		`{"lessons":{"game-theory":{"screen":"intro","state":"x"}}}`:                        "lessons: state is not a small JSON object",
	}
	for raw, want := range cases {
		d := emptyProgress()
		if err := json.Unmarshal([]byte(raw), &d); err != nil {
			t.Fatalf("%s: %v", raw, err)
		}
		err := d.normalize()
		if err == nil || err.Error() != want {
			t.Errorf("%s: err=%v, want %q", raw, err, want)
		}
	}
	// Cap on the number of checks.
	big := map[string]any{}
	for i := 0; i <= maxChecks; i++ {
		big[fmt.Sprintf("lesson:%d", i)] = map[string]any{"reviewedAt": i}
	}
	raw, _ := json.Marshal(map[string]any{"tutor": map[string]any{"game-theory": map[string]any{"checks": big}}})
	d := emptyProgress()
	_ = json.Unmarshal(raw, &d)
	if err := d.normalize(); err == nil || err.Error() != "tutor: too many checks" {
		t.Errorf("%d checks: err=%v", maxChecks+1, err)
	}
}

// Lesson-record bounds that are not single bad values: the count, the state size, and the clock.
func TestLessonLimitsAndClamp(t *testing.T) {
	many := map[string]any{}
	for i := 0; i <= maxLessons; i++ {
		many[fmt.Sprintf("topic-%d", i)] = map[string]any{"screen": "intro"}
	}
	raw, _ := json.Marshal(map[string]any{"lessons": many})
	d := emptyProgress()
	_ = json.Unmarshal(raw, &d)
	if err := d.normalize(); err == nil || err.Error() != "lessons: too many lessons" {
		t.Errorf("%d lessons: err=%v", maxLessons+1, err)
	}

	big := strings.Repeat("x", maxLessonState)
	raw, _ = json.Marshal(map[string]any{"lessons": map[string]any{"game-theory": map[string]any{"screen": "intro", "state": map[string]any{"pad": big}}}})
	d = emptyProgress()
	_ = json.Unmarshal(raw, &d)
	if err := d.normalize(); err == nil || err.Error() != "lessons: state is not a small JSON object" {
		t.Errorf("an over-size state: err=%v", err)
	}

	// completedAt after updatedAt is repaired, not refused: updatedAt is raised to it.
	d = mustDoc(t, json.RawMessage(`{"lessons":{"game-theory":{"screen":"recap","index":17,"updatedAt":100,"completedAt":250}}}`))
	if got := d.Lessons["game-theory"].UpdatedAt; got != 250 {
		t.Errorf("updatedAt after a later completedAt = %d, want 250", got)
	}

	// The clock clamp: a device 1 h ahead is pulled back to server-now (the reset's bound: lessons are
	// dropped by the same reset as explored topics); an honest time is untouched.
	now := time.UnixMilli(1_000_000_000_000)
	ahead := now.Add(time.Hour).UnixMilli()
	d = mustDoc(t, json.RawMessage(fmt.Sprintf(`{"lessons":{"game-theory":{"screen":"recap","updatedAt":%d,"completedAt":%d},"power-laws":{"screen":"intro","updatedAt":%d}}}`, ahead, ahead, now.UnixMilli()-5)))
	d.clampTimes(now)
	bound := now.UnixMilli()
	if g := d.Lessons["game-theory"]; g.UpdatedAt != bound || g.CompletedAt == nil || *g.CompletedAt != bound {
		t.Errorf("clamped lesson = updatedAt %d completedAt %v, want both %d", g.UpdatedAt, g.CompletedAt, bound)
	}
	if g := d.Lessons["power-laws"]; g.UpdatedAt != now.UnixMilli()-5 {
		t.Errorf("an honest updatedAt was changed to %d", g.UpdatedAt)
	}
}

// MergeProgress must not hand out a completedAt pointer that aliases an input's.
func TestLessonMergeDoesNotAliasCompletedAt(t *testing.T) {
	a := mustDoc(t, json.RawMessage(`{"lessons":{"game-theory":{"screen":"recap","index":17,"updatedAt":100,"completedAt":90}}}`))
	out := MergeProgress(a, emptyProgress())
	*out.Lessons["game-theory"].CompletedAt = 1
	if *a.Lessons["game-theory"].CompletedAt != 90 {
		t.Fatalf("writing the merged completedAt changed the input's: %d", *a.Lessons["game-theory"].CompletedAt)
	}
}
