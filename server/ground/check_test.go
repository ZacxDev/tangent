package ground

// Every expected value below is a literal written from the design (claudedocs/grounding-design.md
// §5-§9), never computed by the code under test.

import (
	"encoding/json"
	"fmt"
	"reflect"
	"strings"
	"testing"
)

// claimJSON is a §4 claim, reviewed and supported unless overridden, with the given form.
func claimJSON(id, form string, over ...string) string {
	fields := map[string]string{
		"id": `"` + id + `"`, "domain": `"peppers"`, "kind": `"fact"`, "statement": `"S"`, "verdict": `"supported"`,
		"verdict_reason": `null`, "confidence": `null`, "period": `null`, "region": `null`, "departs": `""`, "options": `[]`,
		"note": `null`, "reviewed": `true`, "version": `1`, "grounds": `[]`,
		"cites": `[{"title":"T","url":"https://a.example/1","quote":"q"}]`, "form": form,
	}
	for i := 0; i+1 < len(over); i += 2 {
		fields[over[i]] = over[i+1]
	}
	var parts []string
	for _, k := range sortedKeys(fields) {
		parts = append(parts, `"`+k+`":`+fields[k])
	}
	return "{" + strings.Join(parts, ",") + "}"
}

// lockOf builds a lock the way the server does and round-trips it through the committed form.
func lockOf(t *testing.T, claims ...string) *Lock {
	t.Helper()
	var cs []Claim
	for _, c := range claims {
		var cl Claim
		if err := json.Unmarshal([]byte(c), &cl); err != nil {
			t.Fatalf("bad test claim %s: %v", c, err)
		}
		cs = append(cs, cl)
	}
	l, err := LockOf([]string{"peppers"}, cs)
	if err != nil {
		t.Fatal(err)
	}
	b, err := MarshalLock(l)
	if err != nil {
		t.Fatal(err)
	}
	pl, err := ParseLock(b)
	if err != nil {
		t.Fatalf("ParseLock of a fresh lock: %v", err)
	}
	return pl
}

const baseBindings = `{"schema":1,"domains":["peppers"],
 "subjects":{"peppers/ghost":"Ghost","peppers/habanero":"Habanero","peppers/jalapeno":"Jalapeno","peppers/bell":"Bell",
             "peppers/seed":"Seed","peppers/a":"A","peppers/b":"B","peppers/c":"C","peppers/d":"D","peppers/chipotle":"Chipotle"},
 "bind":{}, "check":%s}`

func run(t *testing.T, lock *Lock, facts, check string) *Report {
	t.Helper()
	f, err := ParseFacts([]byte(facts))
	if err != nil {
		t.Fatalf("facts: %v", err)
	}
	b, err := ParseBindings([]byte(fmt.Sprintf(baseBindings, check)))
	if err != nil {
		t.Fatalf("bindings: %v", err)
	}
	r, err := Check(lock, f, b)
	if err != nil {
		t.Fatalf("Check: %v", err)
	}
	return r
}

// lines is every finding as "severity code subject"; evidence warnings are absent because the
// claims are reviewed and supported.
func lines(r *Report) string {
	var out []string
	for _, f := range r.Findings {
		out = append(out, f.Severity+" "+f.Code+" "+f.Subject)
	}
	return strings.Join(out, "|")
}

func facts(factsJSON string) string {
	return `{"schema":1,"project":"p","scales":{"heat":["none","warm","hot","blazing"]},"facts":` + factsJSON +
		`,"items":[],"graph":{"start":["Seed"],"recipes":[]},"texts":[]}`
}

func TestOrderForm(t *testing.T) {
	strict := lockOf(t, claimJSON("heat-order", `{"type":"order","attribute":"heat","subjects":["ghost","habanero","jalapeno","bell"]}`))
	loose := lockOf(t, claimJSON("heat-order", `{"type":"order","attribute":"heat","subjects":["ghost","habanero","jalapeno"],"strict":false}`))
	fs := func(g, h, j string) string {
		return facts(fmt.Sprintf(`[{"subject":"Ghost","attribute":"heat","value":%q,"unit":null},{"subject":"Habanero","attribute":"heat","value":%q,"unit":null},{"subject":"Jalapeno","attribute":"heat","value":%q,"unit":null}]`, g, h, j))
	}
	for _, c := range []struct {
		name string
		lock *Lock
		fs   string
		want string
		exit int
	}{
		{"pass (bell has no fact)", strict, fs("blazing", "hot", "warm"), "info not-applicable bell", 0},
		{"inversion", strict, fs("warm", "hot", "none"), "fail inversion ghost>habanero|info not-applicable bell", 1},
		{"two inversions from one swap", strict, fs("warm", "hot", "blazing"), "fail inversion ghost>habanero|fail inversion ghost>jalapeno|fail inversion habanero>jalapeno|info not-applicable bell", 1},
		{"equal with strict is compressed (warn, not fail)", strict, fs("blazing", "hot", "hot"), "warn compressed habanero>jalapeno|info not-applicable bell", 0},
		{"equal without strict holds", loose, fs("blazing", "hot", "hot"), "", 0},
	} {
		r := run(t, c.lock, c.fs, `["peppers/heat-order"]`)
		if got := lines(r); got != c.want || r.Exit != c.exit {
			t.Errorf("%s: findings %q exit %d, want %q exit %d", c.name, got, r.Exit, c.want, c.exit)
		}
	}
	// Numbers without a scale; a string without a scale is a mismatch, not a guess.
	num := lockOf(t, claimJSON("shu", `{"type":"order","attribute":"shu","subjects":["ghost","habanero"]}`))
	r := run(t, num, facts(`[{"subject":"Ghost","attribute":"shu","value":1000000,"unit":null},{"subject":"Habanero","attribute":"shu","value":350000,"unit":null}]`), `["peppers/shu"]`)
	if got := lines(r); got != "" {
		t.Errorf("numeric order: %q", got)
	}
	r = run(t, num, facts(`[{"subject":"Ghost","attribute":"shu","value":"lots","unit":null},{"subject":"Habanero","attribute":"shu","value":350000,"unit":null}]`), `["peppers/shu"]`)
	if got := lines(r); got != "fail mismatch ghost" {
		t.Errorf("non-numeric value: %q", got)
	}
}

func TestBeforeForm(t *testing.T) {
	g := func(recipes, extra string) string {
		return `{"schema":1,"project":"p","facts":[` + extra + `],"items":[],"graph":{"start":["Seed"],"recipes":[` + recipes + `]},"texts":[]}`
	}
	chain := `{"id":"r1","inputs":["Seed"],"outputs":["A"]},{"id":"r2","inputs":["A"],"outputs":["B"]}`
	for _, c := range []struct {
		name, a, b, recipes, extra, want string
	}{
		{"a round 1 before b round 2", "a", "b", chain, "", ""},
		{"b before a fails", "b", "a", chain, "", "fail not-before b<a"},
		{"same round fails", "a", "b", `{"id":"r1","inputs":["Seed"],"outputs":["A","B"]}`, "", "fail not-before a<b"},
		{"a unreachable, b reachable", "c", "a", chain, "", "fail not-before c<a"},
		{"a reachable, b unreachable holds", "a", "c", chain, "", ""},
		{"both unreachable is info", "c", "d", chain, "", "info not-applicable c<d"},
		{"a tier fact is ignored: reachability decides", "b", "a", chain, `{"subject":"A","attribute":"tier","value":3,"unit":null},{"subject":"B","attribute":"tier","value":1,"unit":null}`, "fail not-before b<a"},
		{"a tier fact never fails a reachable order", "a", "b", chain, `{"subject":"A","attribute":"tier","value":2,"unit":null},{"subject":"B","attribute":"tier","value":2,"unit":null}`, ""},
	} {
		l := lockOf(t, claimJSON("x", fmt.Sprintf(`{"type":"before","a":%q,"b":%q}`, c.a, c.b)))
		if got := lines(run(t, l, g(c.recipes, c.extra), `["peppers/x"]`)); got != c.want {
			t.Errorf("%s: %q, want %q", c.name, got, c.want)
		}
	}
}

func TestRangeIsNeverForms(t *testing.T) {
	rng := lockOf(t, claimJSON("x", `{"type":"range","attribute":"days","subject":"ghost","min":100,"max":120,"unit":"day"}`))
	f := func(v, unit string) string {
		return facts(`[{"subject":"Ghost","attribute":"days","value":` + v + `,"unit":` + unit + `}]`)
	}
	for _, c := range []struct{ v, unit, want string }{
		{"100", `"day"`, ""}, {"120", `"day"`, ""}, {"110", `"day"`, ""},
		{"99.5", `"day"`, "fail out-of-range ghost"}, {"121", `"day"`, "fail out-of-range ghost"},
		{"110", `"week"`, "fail mismatch ghost"}, {"110", `null`, "fail mismatch ghost"},
	} {
		if got := lines(run(t, rng, f(c.v, c.unit), `["peppers/x"]`)); got != c.want {
			t.Errorf("range value %s %s: %q, want %q", c.v, c.unit, got, c.want)
		}
	}
	is := lockOf(t, claimJSON("x", `{"type":"is","attribute":"species","subject":"ghost","value":"chinense"}`))
	for _, c := range []struct{ v, want string }{{`"chinense"`, ""}, {`"annuum"`, "fail mismatch ghost"}, {`1`, "fail mismatch ghost"}} {
		if got := lines(run(t, is, facts(`[{"subject":"Ghost","attribute":"species","value":`+c.v+`,"unit":null}]`), `["peppers/x"]`)); got != c.want {
			t.Errorf("is %s: %q, want %q", c.v, got, c.want)
		}
	}
	if got := lines(run(t, is, facts(`[]`), `["peppers/x"]`)); got != "info not-applicable ghost" {
		t.Errorf("is without a fact: %q", got)
	}
	never := lockOf(t, claimJSON("x", `{"type":"never","attribute":"heat","value":"none"}`))
	nf := facts(`[{"subject":"Ghost","attribute":"heat","value":"blazing","unit":null},{"subject":"Bell","attribute":"heat","value":"none","unit":null}]`)
	if got := lines(run(t, never, nf, `["peppers/x"]`)); got != "fail never-hit Bell" {
		t.Errorf("never (any subject): %q", got)
	}
	neverGhost := lockOf(t, claimJSON("x", `{"type":"never","attribute":"heat","subject":"ghost","value":"none"}`))
	if got := lines(run(t, neverGhost, nf, `["peppers/x"]`)); got != "" {
		t.Errorf("never (ghost only): %q", got)
	}
}

func TestRequiresForm(t *testing.T) {
	g := func(recipes string) string {
		return `{"schema":1,"project":"p","facts":[],"items":[],"graph":{"start":["Seed"],"recipes":[` + recipes + `]},"texts":[]}`
	}
	smoked := `{"type":"requires","output":"chipotle","inputs":["jalapeno"],"process":"smoke"}`
	every := `{"type":"requires","output":"chipotle","inputs":["jalapeno"],"every":true}`
	good := `{"id":"smoke","inputs":["Jalapeno","Wood"],"outputs":["Chipotle"],"process":"smoke"}`
	odd := `{"id":"dry","inputs":["Habanero"],"outputs":["Chipotle"],"process":"dry"}`
	for _, c := range []struct{ name, form, recipes, want string }{
		{"a smoked-jalapeno recipe", smoked, good, ""},
		{"wrong process", smoked, `{"id":"dry","inputs":["Jalapeno"],"outputs":["Chipotle"],"process":"dry"}`, "fail missing-recipe chipotle"},
		{"no recipe at all", smoked, `{"id":"other","inputs":["Seed"],"outputs":["A"]}`, "fail missing-recipe chipotle"},
		{"one good recipe of two is enough", smoked, good + "," + odd, ""},
		{"every: the odd recipe fails", every, good + "," + odd, "fail missing-recipe dry"},
		{"every: all good", every, good, ""},
	} {
		l := lockOf(t, claimJSON("x", c.form))
		if got := lines(run(t, l, g(c.recipes), `["peppers/x"]`)); got != c.want {
			t.Errorf("%s: %q, want %q", c.name, got, c.want)
		}
	}
	unmapped := lockOf(t, claimJSON("x", `{"type":"requires","output":"chipotle","inputs":["oak"]}`))
	if got := lines(run(t, unmapped, g(good), `["peppers/x"]`)); got != "info not-applicable oak" {
		t.Errorf("unmapped input: %q", got)
	}
}

func TestRoundsFixpointWithCycle(t *testing.T) {
	got := Rounds([]string{"seed"}, []Recipe{
		{ID: "loop1", Inputs: []string{"b"}, Outputs: []string{"a"}}, // a <-> b cycle, entered from seed
		{ID: "loop2", Inputs: []string{"a"}, Outputs: []string{"b"}},
		{ID: "enter", Inputs: []string{"seed"}, Outputs: []string{"a"}},
		{ID: "join", Inputs: []string{"a", "b"}, Outputs: []string{"c"}},
		{ID: "island1", Inputs: []string{"y"}, Outputs: []string{"x"}}, // a cycle nothing enters
		{ID: "island2", Inputs: []string{"x"}, Outputs: []string{"y"}},
		{ID: "free", Outputs: []string{"water"}},
	})
	want := map[string]int{"seed": 0, "a": 1, "water": 1, "b": 2, "c": 3}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("Rounds = %v, want %v", got, want)
	}
}

func TestEvidenceFindings(t *testing.T) {
	l := lockOf(t,
		claimJSON("weak", `null`, "verdict", `"disputed"`),
		claimJSON("weak-conv", `null`, "kind", `"convention"`, "verdict", `"unsupported"`),
		claimJSON("single", `null`, "verdict", `"single-source"`, "reviewed", `false`),
		claimJSON("gone", `null`, "cites", `[]`, "grounds", `[{"module":"m","path":"p","quote":"q","status":"missing"}]`),
		claimJSON("stale", `null`, "grounds", `[{"module":"m","path":"p","quote":"q","status":"missing"},{"module":"m","path":"p2","quote":"q","status":"ok"}]`, "cites", `[]`),
		claimJSON("gone-but-cited", `null`, "grounds", `[{"module":"m","path":"p","quote":"q","status":"missing"}]`),
		claimJSON("tale", `null`, "kind", `"fiction"`, "verdict", `null`),
	)
	r := run(t, l, `{"schema":1,"project":"p","facts":[],"items":[{"key":"Ghost"},{"key":"Sown"}],"graph":{"start":[],"recipes":[]},"texts":[]}`,
		`["peppers/weak","peppers/weak-conv","peppers/single","peppers/gone","peppers/stale","peppers/gone-but-cited","peppers/tale","peppers/nope"]`)
	var got []string
	for _, f := range r.Findings {
		got = append(got, f.Severity+" "+f.Code+" "+f.Claim+" "+f.Subject)
	}
	want := []string{
		"fail unbound  Ghost", "fail unbound  Sown",
		"fail ground-missing peppers/gone ",
		"fail unknown-claim peppers/nope ",
		"warn ground-stale peppers/gone-but-cited ",
		"warn single-source peppers/single ", "warn unreviewed peppers/single ",
		"warn ground-stale peppers/stale ",
		"warn disputed peppers/weak ",
		"info prose-only peppers/gone ", "info prose-only peppers/gone-but-cited ", "info prose-only peppers/single ", "info prose-only peppers/stale ",
		"info fiction peppers/tale ", "info prose-only peppers/tale ",
		"info prose-only peppers/weak ", "info prose-only peppers/weak-conv ",
	}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("findings:\n%s\nwant:\n%s", strings.Join(got, "\n"), strings.Join(want, "\n"))
	}
	if r.Exit != 1 || r.Summary != (Summary{Fail: 4, Warn: 5, Info: 8}) {
		t.Fatalf("exit %d summary %+v", r.Exit, r.Summary)
	}
}

func TestBindingsUnboundAndExempt(t *testing.T) {
	l := lockOf(t, claimJSON("x", `null`))
	f, _ := ParseFacts([]byte(`{"schema":1,"project":"p","facts":[],"items":[{"key":"Ghost","where":"c.py:1"},{"key":"Sown"},{"key":"Loose","where":"c.py:9"}],"graph":{"start":[],"recipes":[]},"texts":[]}`))
	b, err := ParseBindings([]byte(`{"schema":1,"domains":["peppers"],"bind":{"Ghost":["peppers/x"]},"exempt":{"Sown":"a growth stage"}}`))
	if err != nil {
		t.Fatal(err)
	}
	r, err := Check(l, f, b)
	if err != nil {
		t.Fatal(err)
	}
	if got := lines(r); got != "fail unbound Loose|info prose-only " || r.Findings[0].Where != "c.py:9" {
		t.Fatalf("%q %+v", got, r.Findings)
	}
}

// ---------------------------------------------------------------- pattern

const socialProof = `{"type":"pattern",
 "slots":[{"name":"count","required":true,"kind":"number"},{"name":"group","required":true,"kind":"text"},
          {"name":"behavior","required":true,"kind":"text"},{"name":"until","required":false,"kind":"date"}],
 "order":["count","group","behavior"],
 "conditions":[{"id":"true-count","check":{"op":"eq","a":"slot.count","b":"ctx.facts.published_pages"},"says":"the number is the real count"},
               {"id":"before-end","check":{"op":"any","of":[{"op":"absent","a":"slot.until"},{"op":"le","a":"slot.until","b":"ctx.end_time"}]},"says":"the date is within the campaign"}],
 "guards":[{"id":"no-common-bad-behavior","check":{"op":"matches","a":"slot.behavior","b":"^(no |todavía no|aún no|still don't)"},"says":"never describe the unwanted behaviour as common"}],
 "detect":["\\b(ya|already)\\b.{0,40}\\b(profesionales|professionals)\\b"]}`

func patternFacts(texts string) string {
	return `{"schema":1,"project":"zavria","facts":[],"items":[],"graph":{"start":[],"recipes":[]},"texts":[` + texts + `]}`
}

func textJSON(id, text, slots string, ctx string) string {
	return `{"id":"` + id + `","text":` + fmt.Sprintf("%q", text) + `,"lang":"es","tactics":[{"pattern":"peppers/social-proof","slots":` + slots +
		`}],"ctx":` + ctx + `,"where":"ads.json:1"}`
}

const okCtx = `{"end_time":"2026-12-04","facts":{"published_pages":40}}`

func TestPatternForm(t *testing.T) {
	l := lockOf(t, claimJSON("social-proof", socialProof, "kind", `"convention"`))
	good := `"count":{"span":"40 profesionales","value":40},"group":{"span":"profesionales"},"behavior":{"span":"ya publican su página"}`
	text := "Más de 40 profesionales ya publican su página."
	for _, c := range []struct {
		name, text, slots, ctx, want string
	}{
		{"all hold", text, "{" + good + "}", okCtx, ""},
		{"count is not the real count", "Más de 41 profesionales ya publican su página.", `{"count":{"span":"41 profesionales","value":41},"group":{"span":"profesionales"},"behavior":{"span":"ya publican su página"}}`, okCtx, "fail condition-false t1"},
		{"operand missing (ctx has no count)", text, "{" + good + "}", `{"end_time":"2026-12-04"}`, "fail operand-missing t1"},
		{"span not verbatim", text, `{"count":{"span":"40 personas","value":40},"group":{"span":"profesionales"},"behavior":{"span":"ya publican su página"}}`, okCtx, "fail operand-missing t1|fail slot-not-verbatim t1"},
		{"number value not in its span", text, `{"count":{"span":"40 profesionales","value":45},"group":{"span":"profesionales"},"behavior":{"span":"ya publican su página"}}`, okCtx, "fail operand-missing t1|fail slot-not-verbatim t1"},
		{"thousands separator", "Más de 1.000 profesionales ya publican su página.", `{"count":{"span":"1.000 profesionales","value":1000},"group":{"span":"profesionales"},"behavior":{"span":"ya publican su página"}}`, `{"facts":{"published_pages":1000}}`, ""},
		{"required slot missing", text, `{"count":{"span":"40 profesionales","value":40},"group":{"span":"profesionales"}}`, okCtx, "fail operand-missing t1|fail slot-missing t1"}, // the guard reads the missing slot
		{"slot order", "Profesionales: ya publican su página 40 de ellos.", `{"count":{"span":"40","value":40},"group":{"span":"profesionales"},"behavior":{"span":"ya publican su página"}}`, okCtx, "fail slot-order t1"},
		{"guard hit", "40 profesionales todavía no publican su página.", `{"count":{"span":"40 profesionales","value":40},"group":{"span":"profesionales"},"behavior":{"span":"todavía no publican su página"}}`, okCtx, "fail guard-hit t1"},
		{"date span es", text + " Hasta el 4 de diciembre.", "{" + good + `,"until":{"span":"4 de diciembre","value":"2026-12-04"}}`, okCtx, ""},
		{"date span es with year, after the end", text + " Hasta el 5 de diciembre de 2026.", "{" + good + `,"until":{"span":"5 de diciembre de 2026","value":"2026-12-05"}}`, okCtx, "fail condition-false t1"},
		{"date span en", text + " Until December 4, 2026.", "{" + good + `,"until":{"span":"December 4, 2026","value":"2026-12-04"}}`, okCtx, ""},
		{"date span en day-first", text + " Until 4 December.", "{" + good + `,"until":{"span":"4 December","value":"2026-12-04"}}`, okCtx, ""},
		{"date span unparsable", text + " Hasta el próximo jueves.", "{" + good + `,"until":{"span":"próximo jueves","value":"2026-12-04"}}`, okCtx, "fail slot-unparsed t1"},
		{"date span disagrees with value", text + " Hasta el 3 de diciembre.", "{" + good + `,"until":{"span":"3 de diciembre","value":"2026-12-04"}}`, okCtx, "fail slot-not-verbatim t1"},
	} {
		r := run(t, l, patternFacts(textJSON("t1", c.text, c.slots, c.ctx)), `[]`)
		var got []string
		for _, f := range r.Findings {
			if f.Code != "unreviewed" {
				got = append(got, f.Severity+" "+f.Code+" "+f.Subject)
			}
		}
		if g := strings.Join(got, "|"); g != c.want {
			t.Errorf("%s: %q, want %q", c.name, g, c.want)
		}
	}
}

func TestPatternDetectUndeclared(t *testing.T) {
	l := lockOf(t, claimJSON("social-proof", socialProof, "kind", `"convention"`))
	texts := `{"id":"plain","text":"Publica tu página hoy.","tactics":[]},` +
		`{"id":"sneaky","text":"Ya somos muchos profesionales aquí.","where":"ads.json:7"},` +
		`{"id":"sneaky-en","text":"ALREADY 300 PROFESSIONALS publish."}`
	r := run(t, l, patternFacts(texts), `[]`)
	if got := lines(r); got != "fail undeclared-tactic sneaky|fail undeclared-tactic sneaky-en" {
		t.Fatalf("detect: %q", got)
	}
	if r.Findings[0].Where != "ads.json:7" || r.Findings[0].Claim != "peppers/social-proof" {
		t.Fatalf("finding %+v", r.Findings[0])
	}
}

func TestPatternUnknownSlotIsBadInput(t *testing.T) {
	l := lockOf(t, claimJSON("social-proof", socialProof, "kind", `"convention"`))
	f, err := ParseFacts([]byte(patternFacts(textJSON("t1", "40 profesionales", `{"cuenta":{"span":"40","value":40}}`, okCtx))))
	if err != nil {
		t.Fatal(err)
	}
	b, _ := ParseBindings([]byte(fmt.Sprintf(baseBindings, `[]`)))
	if _, err := Check(l, f, b); err == nil || !strings.Contains(err.Error(), `declares slot "cuenta"`) {
		t.Fatalf("err = %v", err)
	}
}

func TestSpanDate(t *testing.T) {
	for _, c := range []struct {
		span    string
		year    int
		want    string
		hasYear bool
		ok      bool
	}{
		{"4 de diciembre", 2026, "2026-12-04", false, true},
		{"4 de Diciembre de 2025", 2026, "2025-12-04", true, true},
		{"1 de setiembre", 2026, "2026-09-01", false, true},
		{"December 4, 2026", 2000, "2026-12-04", true, true},
		{"december 4", 2026, "2026-12-04", false, true},
		{"4 December 2026", 2000, "2026-12-04", true, true},
		{"31 de febrero", 2026, "", false, false},
		{"29 de febrero de 2028", 2026, "2028-02-29", true, true},
		{"diciembre 4", 2026, "", false, false},
		{"4 de december", 2026, "", false, false},
		{"hasta el 4 de diciembre", 2026, "", false, false},
		{"2026-12-04", 2026, "", false, false},
	} {
		d, hasYear, ok := SpanDate(c.span, c.year)
		got := ""
		if ok {
			got = d.Format("2006-01-02")
		}
		if ok != c.ok || got != c.want || hasYear != c.hasYear {
			t.Errorf("SpanDate(%q) = %q %v %v, want %q %v %v", c.span, got, hasYear, ok, c.want, c.hasYear, c.ok)
		}
	}
}

func TestSpanNumbers(t *testing.T) {
	for span, want := range map[string]string{
		"40 profesionales": "40", "más de 1.000": "1000", "1,250,000 SHU": "1250000", "4 y 5": "4,5", "1\u00a0000": "1000", "sin número": "",
	} {
		if got := strings.Join(spanNumbers(span), ","); got != want {
			t.Errorf("spanNumbers(%q) = %q, want %q", span, got, want)
		}
	}
}

// all/any are three-valued: a missing operand is reported unless another sub-check already decides
// the result; and a text that DECLARES a pattern is never flagged by that pattern's detector.
func TestPatternKleeneAndDeclaredDetect(t *testing.T) {
	l := lockOf(t, claimJSON("p", `{"type":"pattern","slots":[{"name":"n","kind":"number"}],
	 "conditions":[{"id":"both","says":"x is 1 and y is 2","check":{"op":"all","of":[{"op":"eq","a":"ctx.x","b":{"lit":1}},{"op":"eq","a":"ctx.y","b":{"lit":2}}]}}],
	 "detect":["\\bzz\\b"]}`))
	text := func(id, ctx string, declared bool) string {
		tac := ``
		if declared {
			tac = `,"tactics":[{"pattern":"peppers/p"}]`
		}
		return `{"id":"` + id + `","text":"zz here","ctx":` + ctx + tac + `}`
	}
	for _, c := range []struct{ name, texts, want string }{
		{"holds", text("t", `{"x":1,"y":2}`, true), ""},
		{"all with a missing operand is undecidable", text("t", `{"x":1}`, true), "fail operand-missing t"},
		{"all decided false by x despite missing y", text("t", `{"x":3}`, true), "fail condition-false t"},
		{"undeclared text is flagged, declared is not", text("t", `{"x":1,"y":2}`, true) + "," + text("u", `{}`, false), "fail undeclared-tactic u"},
	} {
		if got := lines(run(t, l, patternFacts(c.texts), `[]`)); got != c.want {
			t.Errorf("%s: %q, want %q", c.name, got, c.want)
		}
	}
}

// An abstraction with no verdict: no verdict-driven finding (no weak-evidence, no single-source, not
// fiction), and its lock round-trips (verdict null, sha256 verifies).
func TestAbstractionWithoutVerdict(t *testing.T) {
	l := lockOf(t, claimJSON("abs", `null`, "kind", `"abstraction"`, "verdict", `null`, "cites", `[]`))
	b, err := MarshalLock(l)
	if err != nil {
		t.Fatal(err)
	}
	pl, err := ParseLock(b)
	if err != nil || pl.SHA256 != l.SHA256 || pl.Claims[0].Verdict != nil || pl.Claims[0].Kind != "abstraction" {
		t.Fatalf("lock round trip: %+v %v", pl, err)
	}
	r := run(t, pl, `{"schema":1,"project":"p","facts":[],"items":[{"key":"Ghost"},{"key":"Sown"}],"graph":{"start":[],"recipes":[]},"texts":[]}`, `["peppers/abs"]`)
	var got []string
	for _, f := range r.Findings {
		got = append(got, f.Severity+" "+f.Code+" "+f.Claim+" "+f.Subject)
	}
	want := []string{"fail unbound  Ghost", "fail unbound  Sown", "info prose-only peppers/abs "}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("findings:\n%s\nwant:\n%s", strings.Join(got, "\n"), strings.Join(want, "\n"))
	}
}

// Operator decision: "Disputed warns, unsupported fails". A bound fact with verdict disputed is a WARN
// (code disputed); with verdict unsupported a FAIL (code weak-evidence). Other kinds get neither.
func TestDisputedWarnsUnsupportedFails(t *testing.T) {
	l := lockOf(t,
		claimJSON("disp", `null`, "verdict", `"disputed"`),
		claimJSON("unsup", `null`, "verdict", `"unsupported"`),
		claimJSON("conv-disp", `null`, "kind", `"convention"`, "verdict", `"disputed"`),
	)
	r := run(t, l, `{"schema":1,"project":"p","facts":[],"items":[],"graph":{"start":[],"recipes":[]},"texts":[]}`,
		`["peppers/disp","peppers/unsup","peppers/conv-disp"]`)
	var got []string
	for _, f := range r.Findings {
		got = append(got, f.Severity+" "+f.Code+" "+f.Claim+" | "+f.Message)
	}
	want := []string{
		"fail weak-evidence peppers/unsup | a fact claim with verdict unsupported is bound in the project",
		"warn disputed peppers/disp | a fact claim with verdict disputed is bound in the project: its sources disagree",
		"info prose-only peppers/conv-disp | no form: the claim is not checked against the project",
		"info prose-only peppers/disp | no form: the claim is not checked against the project",
		"info prose-only peppers/unsup | no form: the claim is not checked against the project",
	}
	if !reflect.DeepEqual(got, want) {
		t.Fatalf("findings:\n%s\nwant:\n%s", strings.Join(got, "\n"), strings.Join(want, "\n"))
	}
	if r.Exit != 1 || r.Summary != (Summary{Fail: 1, Warn: 1, Info: 3}) {
		t.Fatalf("exit %d summary %+v", r.Exit, r.Summary)
	}
	// Disputed alone does not fail the check.
	r = run(t, lockOf(t, claimJSON("disp", `null`, "verdict", `"disputed"`)), `{"schema":1,"project":"p","facts":[],"items":[],"graph":{"start":[],"recipes":[]},"texts":[]}`, `["peppers/disp"]`)
	if r.Exit != 0 || r.Summary != (Summary{Warn: 1, Info: 1}) {
		t.Fatalf("disputed alone: exit %d summary %+v %+v", r.Exit, r.Summary, r.Findings)
	}
}
