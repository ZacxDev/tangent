package ground

import (
	"encoding/json"
	"strings"
	"testing"
)

func claimIn(t *testing.T, s string) ClaimIn {
	t.Helper()
	var in ClaimIn
	if err := json.Unmarshal([]byte(s), &in); err != nil {
		t.Fatal(err)
	}
	return in
}

// §3 rules 1 and 4, ids and enums: each refusal names its JSON path.
func TestValidateRefusals(t *testing.T) {
	ok := `{"id":"heat-order","kind":"fact","statement":"Ghost is hotter.","verdict":"single-source","cites":[{"title":"T","url":"https://a.example","quote":"hotter"}]}`
	if _, err := Validate("peppers", claimIn(t, ok)); err != nil {
		t.Fatalf("control: %v", err)
	}
	for _, c := range []struct{ name, domain, in, want string }{
		{"bad domain", "Peppers", ok, "domain: must match"},
		{"bad id", "peppers", strings.Replace(ok, `"heat-order"`, `"Heat_Order"`, 1), "id: must match"},
		{"other domain in the claim", "peppers", strings.Replace(ok, `{"id"`, `{"domain":"marketing","id"`, 1), `domain: is "marketing"`},
		{"fact without evidence", "peppers", `{"id":"a","kind":"fact","statement":"S","verdict":"unsupported"}`, "grounds: a fact claim needs at least one ground or cite"},
		{"convention without evidence", "peppers", `{"id":"a","kind":"convention","statement":"S","verdict":"supported"}`, "grounds: a convention claim needs"},
		{"fiction with a verdict", "peppers", `{"id":"a","kind":"fiction","statement":"S","verdict":"supported"}`, "verdict: a fiction claim has no verdict"},
		{"fact without a verdict", "peppers", `{"id":"a","kind":"fact","statement":"S","cites":[{"title":"T","url":"https://a.example","quote":"q"}]}`, "verdict: is required for a fact claim"},
		{"convention without a verdict", "peppers", `{"id":"a","kind":"convention","statement":"S","cites":[{"title":"T","url":"https://a.example","quote":"q"}]}`, "verdict: is required for a convention claim"},
		{"unknown verdict", "peppers", strings.Replace(ok, `"single-source"`, `"likely"`, 1), "verdict: must be"},
		{"unknown kind", "peppers", strings.Replace(ok, `"fact"`, `"rumour"`, 1), "kind: must be"},
		{"empty statement", "peppers", strings.Replace(ok, `"Ghost is hotter."`, `"  "`, 1), "statement: is empty"},
		{"cite without url", "peppers", strings.Replace(ok, `"https://a.example"`, `"a.example"`, 1), "cites[0].url: must be an http(s) URL"},
		{"ground without quote", "peppers", `{"id":"a","kind":"fact","statement":"S","verdict":"supported","grounds":[{"module":"m","path":"lesson.x","quote":" "}]}`, "grounds[0].quote: is empty"},
		{"unknown form type", "peppers", strings.Replace(ok, `"cites"`, `"form":{"type":"between"},"cites"`, 1), `form.type: unknown form type "between"`},
		{"order missing subjects", "peppers", strings.Replace(ok, `"cites"`, `"form":{"type":"order","attribute":"heat"},"cites"`, 1), "form.subjects: is required"},
		{"field the type lacks", "peppers", strings.Replace(ok, `"cites"`, `"form":{"type":"before","a":"x","b":"y","strict":true},"cites"`, 1), "form.strict: is not a field here"},
		{"range without bounds", "peppers", strings.Replace(ok, `"cites"`, `"form":{"type":"range","attribute":"d","subject":"x","unit":"day"},"cites"`, 1), "form.min: a range needs min, max or both"},
		{"range without unit key", "peppers", strings.Replace(ok, `"cites"`, `"form":{"type":"range","attribute":"d","subject":"x","min":1},"cites"`, 1), "form.unit: is required"},
		{"pattern slot ref to nowhere", "peppers", strings.Replace(ok, `"cites"`, `"form":{"type":"pattern","slots":[{"name":"n","kind":"number"}],"conditions":[{"id":"c","says":"s","check":{"op":"eq","a":"slot.m","b":{"lit":1}}}]},"cites"`, 1), `form.conditions[0].check.a: "slot.m" names no slot`},
		{"pattern bad regex", "peppers", strings.Replace(ok, `"cites"`, `"form":{"type":"pattern","slots":[{"name":"n","kind":"number"}],"detect":["(unclosed"]},"cites"`, 1), "form.detect[0]: is not an RE2 pattern"},
		{"pattern bare string operand", "peppers", strings.Replace(ok, `"cites"`, `"form":{"type":"pattern","slots":[{"name":"n","kind":"number"}],"guards":[{"id":"g","says":"s","check":{"op":"eq","a":"slot.n","b":"forty"}}]},"cites"`, 1), `form.guards[0].check.b: "forty" is not an operand`},
		{"options not an array", "peppers", strings.Replace(ok, `"cites"`, `"options":{"a":1},"cites"`, 1), "options: must be an array"},
	} {
		_, err := Validate(c.domain, claimIn(t, c.in))
		if err == nil || !strings.Contains(err.Error(), c.want) {
			t.Errorf("%s: err = %v, want it to contain %q", c.name, err, c.want)
		}
	}
}

// reviewed, version and a ground's status are accepted on input and ignored.
func TestValidateIgnoresServerFields(t *testing.T) {
	c, err := Validate("peppers", claimIn(t, `{"id":"a","domain":"peppers","kind":"fiction","statement":" S ","reviewed":true,"version":9,
		"grounds":[{"module":"m","path":"lesson.x","quote":"q","status":"ok"}]}`))
	if err != nil {
		t.Fatal(err)
	}
	b, _ := json.Marshal(c)
	want := `{"id":"a","domain":"peppers","kind":"fiction","statement":"S","verdict":null,"verdict_reason":null,"confidence":null,"period":null,"region":null,"departs":"","options":[],"note":null,"reviewed":false,"version":0,"grounds":[{"module":"m","path":"lesson.x","quote":"q"}],"cites":[],"form":null}`
	if string(b) != want {
		t.Fatalf("validated claim:\n%s\nwant\n%s", b, want)
	}
}

// A NUL anywhere in a claim (Postgres jsonb and text refuse \u0000) is a per-claim refusal with its path.
func TestValidateRefusesNUL(t *testing.T) {
	for _, c := range []struct{ in, want string }{
		{`{"id":"a","kind":"fiction","statement":"S","options":["a\u0000b"]}`, "options: contains a NUL character"},
		{`{"id":"a","kind":"fiction","statement":"S","form":{"type":"is","attribute":"x\u0000","subject":"s","value":1}}`, "form: contains a NUL character"},
		{`{"id":"a","kind":"fiction","statement":"S","departs":"a\u0000"}`, "departs: is not valid UTF-8 text"},
		{`{"id":"a","kind":"fiction","statement":"S","grounds":[{"module":"m","path":"p","quote":"q\u0000"}]}`, "grounds[0].quote: is not valid UTF-8 text"},
	} {
		if _, err := Validate("peppers", claimIn(t, c.in)); err == nil || !strings.Contains(err.Error(), c.want) {
			t.Errorf("%s: err = %v, want %q", c.in, err, c.want)
		}
	}
}

// §3 rule 1: an abstraction may state no verdict (and needs no evidence); stated, it is kept.
func TestValidateAbstractionVerdictOptional(t *testing.T) {
	c, err := Validate("peppers", claimIn(t, `{"id":"a","kind":"abstraction","statement":"S"}`))
	if err != nil || c.Verdict != nil {
		t.Fatalf("abstraction without a verdict: %+v %v", c.Verdict, err)
	}
	c, err = Validate("peppers", claimIn(t, `{"id":"a","kind":"abstraction","statement":"S","verdict":"disputed"}`))
	if err != nil || c.Verdict == nil || *c.Verdict != "disputed" {
		t.Fatalf("abstraction with a verdict: %+v %v", c.Verdict, err)
	}
}
