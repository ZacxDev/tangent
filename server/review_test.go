package main

import (
	"strings"
	"testing"
)

const goodScores = `{"socratic_order":4,"accuracy":5,"misconceptions":4,"transfer":4,"no_leakage":5,"reading_level":4}`

func TestParseReview(t *testing.T) {
	pass := `{"pass":true,"scores":` + goodScores + `,"issues":[{"severity":"minor","path":"lesson.recap","message":"tighten"}]}`
	r, err := parseReview("\n " + pass + "\n")
	if err != nil || !r.Passed || r.Outcome != "pass" || r.Blocking != 0 {
		t.Fatalf("positive control: %+v %v", r, err)
	}
	// Valid JSON, but not a pass.
	for name, c := range map[string]string{
		"reviewer says fail":         `{"pass":false,"scores":` + goodScores + `,"issues":[]}`,
		"pass with a blocking issue": `{"pass":true,"scores":` + goodScores + `,"issues":[{"severity":"blocking","path":"","message":"leaks the answer"}]}`,
		"pass with a score of 2":     `{"pass":true,"scores":` + strings.Replace(goodScores, `"accuracy":5`, `"accuracy":2`, 1) + `,"issues":[]}`,
	} {
		r, err := parseReview(c)
		if err != nil || r.Passed || r.Outcome != "fail" {
			t.Errorf("%s: %+v %v, want outcome fail", name, r, err)
		}
	}
	// Malformed: an error (the caller stores "malformed", never a pass).
	for name, c := range map[string]string{
		"code fence":          "```json\n" + pass + "\n```",
		"prose before":        "Here is my review: " + pass,
		"trailing text":       pass + " thanks",
		"two objects":         pass + pass,
		"unknown key":         `{"pass":true,"verdict":"ok","scores":` + goodScores + `,"issues":[]}`,
		"pass missing":        `{"scores":` + goodScores + `,"issues":[]}`,
		"pass as string":      `{"pass":"true","scores":` + goodScores + `,"issues":[]}`,
		"issues missing":      `{"pass":true,"scores":` + goodScores + `}`,
		"score missing":       `{"pass":true,"scores":{"socratic_order":4,"accuracy":5,"misconceptions":4,"transfer":4,"no_leakage":5},"issues":[]}`,
		"extra score key":     `{"pass":true,"scores":` + strings.TrimSuffix(goodScores, "}") + `,"vibes":5},"issues":[]}`,
		"score 6":             `{"pass":true,"scores":` + strings.Replace(goodScores, `"accuracy":5`, `"accuracy":6`, 1) + `,"issues":[]}`,
		"score 4.5":           `{"pass":true,"scores":` + strings.Replace(goodScores, `"accuracy":5`, `"accuracy":4.5`, 1) + `,"issues":[]}`,
		"bad severity":        `{"pass":true,"scores":` + goodScores + `,"issues":[{"severity":"major","path":"","message":"x"}]}`,
		"empty issue message": `{"pass":true,"scores":` + goodScores + `,"issues":[{"severity":"minor","path":"","message":" "}]}`,
		"empty":               ``,
		"array":               `[]`,
	} {
		if r, err := parseReview(c); err == nil {
			t.Errorf("%s: parsed as %+v, want malformed", name, r)
		}
	}
}

func TestReviewContent(t *testing.T) {
	if c, err := reviewContent([]byte(`{"choices":[{"message":{"content":"X"}}],"usage":{"cost":0.01}}`)); err != nil || c != "X" {
		t.Errorf("content: %q %v", c, err)
	}
	for _, b := range []string{`{"choices":[]}`, `{"choices":[{"message":{}}]}`, `not json`} {
		if _, err := reviewContent([]byte(b)); err == nil {
			t.Errorf("%s: no error", b)
		}
	}
	// The no-content causes are told apart in the error (the verdict's reason).
	for _, c := range []struct{ body, want string }{
		// The live 2026-12-25 meta/muse-ember-1.1 answer (encrypted reasoning blob dropped).
		{`{"choices":[{"finish_reason":"length","native_finish_reason":"max_output_tokens","message":{"role":"assistant","content":null,"refusal":null,"reasoning":null}}],"usage":{"prompt_tokens":6226,"completion_tokens":4101,"completion_tokens_details":{"reasoning_tokens":4000}}}`,
			"the reviewer's response has no message content (finish_reason length: it ran out of output tokens, 4000 of 4101 spent reasoning)"},
		{`{"choices":[{"finish_reason":"stop","message":{"content":null,"refusal":"I can't help with that."}}]}`,
			`the reviewer's response has no message content (the reviewer refused: "I can't help with that.")`},
		{`{"choices":[{"finish_reason":"content_filter","message":{"content":null}}]}`,
			"the reviewer's response has no message content (finish_reason content_filter)"},
		{`{"choices":[{"finish_reason":"stop","message":{"content":""}}]}`,
			"the reviewer's response has no message content (finish_reason stop)"},
	} {
		if _, err := reviewContent([]byte(c.body)); err == nil || err.Error() != c.want {
			t.Errorf("%s:\n got %v\nwant %s", c.body, err, c.want)
		}
	}
}

// TestParseReviewLiveAnswer: a real meta/muse-ember-1.1 answer (effort medium, 2026-12-25, on
// word-of-mouth-diffusion; issue messages shortened) parses as a well-formed FAIL, not malformed.
func TestParseReviewLiveAnswer(t *testing.T) {
	live := `{"issues":[{"message":"Explain claims five adopter categories summarize relative timing, but its listed quote does not mention them.","path":"lesson.concepts[0].explain[0]","severity":"blocking"},{"message":"Make both predict options plausible.","path":"lesson.concepts[1].predict","severity":"minor"}],"pass":false,"scores":{"accuracy":2,"misconceptions":4,"no_leakage":2,"reading_level":3,"socratic_order":3,"transfer":3}}`
	r, err := parseReview(live)
	if err != nil || r.Outcome != "fail" || r.Passed || r.Blocking != 1 || r.Reason != "the reviewer did not pass the module" {
		t.Fatalf("%+v %v", r, err)
	}
}
