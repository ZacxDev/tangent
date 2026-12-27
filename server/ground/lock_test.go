package ground

import (
	"bytes"
	"encoding/json"
	"errors"
	"strings"
	"testing"
)

// Two inputs with the same claims, keys in another order, the claims array in another order and a
// number written differently: one hash. One changed byte of content: another hash.
func TestHashStability(t *testing.T) {
	a := []json.RawMessage{
		json.RawMessage(`{"id":"heat-order","domain":"peppers","kind":"fact","version":3,"form":{"type":"order","attribute":"heat","subjects":["ghost","bell"],"strict":true}}`),
		json.RawMessage(`{"id":"chipotle","domain":"peppers","kind":"fact","version":1,"form":null}`),
	}
	b := []json.RawMessage{
		json.RawMessage(`{"form":null,"version":1.0,"kind":"fact","domain":"peppers","id":"chipotle"}`),
		json.RawMessage("{\n  \"form\": {\"strict\": true, \"subjects\": [\"ghost\", \"bell\"], \"attribute\": \"heat\", \"type\": \"order\"},\n  \"version\": 3, \"kind\": \"fact\", \"domain\": \"peppers\", \"id\": \"heat-order\"}"),
	}
	ha, err := HashClaims(a)
	if err != nil {
		t.Fatal(err)
	}
	hb, err := HashClaims(b)
	if err != nil {
		t.Fatal(err)
	}
	if ha != hb {
		t.Fatalf("same claims, different hash: %s vs %s", ha, hb)
	}
	// The pinned value: SHA-256 of the canonical bytes below, computed independently (sha256sum).
	canon := `[{"domain":"peppers","form":null,"id":"chipotle","kind":"fact","version":1},{"domain":"peppers","form":{"attribute":"heat","strict":true,"subjects":["ghost","bell"],"type":"order"},"id":"heat-order","kind":"fact","version":3}]`
	got, _ := Canonical(func() any { var v any; _ = json.Unmarshal([]byte(canon), &v); return v }())
	if string(got) != canon {
		t.Fatalf("canonical form drifted:\n%s\nwant\n%s", got, canon)
	}
	if ha != "d531f9761cbc36e4fc5acebd1e6ecfd5dd7ccee2e1ed472f5387ba203a3842ba" {
		t.Fatalf("hash = %s, want sha256sum of the canonical bytes", ha)
	}
	// Array order INSIDE a claim is meaning (the order of subjects): it changes the hash.
	c := []json.RawMessage{a[1], json.RawMessage(strings.Replace(string(a[0]), `["ghost","bell"]`, `["bell","ghost"]`, 1))}
	if hc, _ := HashClaims(c); hc == ha {
		t.Fatal("reordering a form's subjects must change the hash")
	}
	d := []json.RawMessage{a[1], json.RawMessage(strings.Replace(string(a[0]), `"version":3`, `"version":4`, 1))}
	if hd, _ := HashClaims(d); hd == ha {
		t.Fatal("one changed byte must change the hash")
	}
}

func TestCanonicalNoHTMLEscapeAndSortedKeys(t *testing.T) {
	got, err := Canonical(map[string]any{"b": "<a & b>", "a": []any{1.0, "x"}, "é": true})
	if err != nil {
		t.Fatal(err)
	}
	if want := `{"a":[1,"x"],"b":"<a & b>","é":true}`; string(got) != want {
		t.Fatalf("Canonical = %s, want %s", got, want)
	}
}

func TestParseLockRefusesAHandEdit(t *testing.T) {
	l := lockOf(t, claimJSON("heat-order", `{"type":"order","attribute":"heat","subjects":["ghost","bell"]}`))
	b, err := MarshalLock(l)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := ParseLock(b); err != nil {
		t.Fatalf("control: the untouched lock must parse: %v", err)
	}
	edited := bytes.Replace(b, []byte(`"statement": "S"`), []byte(`"statement": "T"`), 1)
	if bytes.Equal(edited, b) {
		t.Fatal("the edit did not apply: the instrument is broken")
	}
	_, err = ParseLock(edited)
	var bi ErrBadInput
	if !errors.As(err, &bi) || !strings.Contains(err.Error(), "edited by hand") {
		t.Fatalf("a hand-edited lock: err = %v", err)
	}
	// Re-indenting is not an edit.
	var v any
	_ = json.Unmarshal(b, &v)
	compact, _ := json.Marshal(v)
	if _, err := ParseLock(compact); err != nil {
		t.Fatalf("a re-formatted lock must still verify: %v", err)
	}
}

// Same inputs, run twice (and with facts given in another order): byte-identical reports.
func TestReportIsDeterministic(t *testing.T) {
	l := lockOf(t,
		claimJSON("heat-order", `{"type":"order","attribute":"heat","subjects":["ghost","habanero","jalapeno"]}`, "reviewed", `false`),
		claimJSON("x", `{"type":"never","attribute":"heat","value":"none"}`))
	f1 := facts(`[{"subject":"Ghost","attribute":"heat","value":"warm","unit":null,"where":"a:1"},{"subject":"Habanero","attribute":"heat","value":"hot","unit":null,"where":"a:2"},{"subject":"Jalapeno","attribute":"heat","value":"none","unit":null,"where":"a:3"}]`)
	f2 := facts(`[{"subject":"Jalapeno","attribute":"heat","value":"none","unit":null,"where":"a:3"},{"subject":"Habanero","attribute":"heat","value":"hot","unit":null,"where":"a:2"},{"subject":"Ghost","attribute":"heat","value":"warm","unit":null,"where":"a:1"}]`)
	check := `["peppers/x","peppers/heat-order"]`
	r1 := run(t, l, f1, check)
	r2 := run(t, l, f1, check)
	r3 := run(t, l, f2, check)
	if !bytes.Equal(r1.JSON(), r2.JSON()) || !bytes.Equal(r1.Text(), r2.Text()) || !bytes.Equal(r1.JSON(), r3.JSON()) {
		t.Fatalf("reports differ:\n%s\n%s\n%s", r1.JSON(), r2.JSON(), r3.JSON())
	}
	want := "fail\tpeppers/heat-order\tghost>habanero\tinversion\tghost (Ghost) heat is \"warm\", below habanero (Habanero) heat \"hot\"; the claim ranks ghost higher\t(a:1; a:2)\n" +
		"fail\tpeppers/x\tJalapeno\tnever-hit\tJalapeno heat is \"none\", which the claim rules out\t(a:3)\n" +
		"warn\tpeppers/heat-order\t-\tunreviewed\tthe operator has not reviewed this claim (Tangent claims page)\n" +
		"2 fail, 1 warn, 0 info (lock " + l.SHA256 + ")\n"
	if string(r1.Text()) != want {
		t.Fatalf("text report:\n%s\nwant:\n%s", r1.Text(), want)
	}
}

// extras is not part of a claim (G2 keeps game-only fields in the game): a lock claim carrying it is
// refused as an unknown field, even when its hash is right.
func TestLockRefusesExtras(t *testing.T) {
	c := json.RawMessage(claimJSON("x", "null", "extras", `{"steps":["a"]}`))
	sum, err := HashClaims([]json.RawMessage{c})
	if err != nil {
		t.Fatal(err)
	}
	raw := `{"schema":1,"source":"tangent","domains":["peppers"],"sha256":"` + sum + `","claims":[` + string(c) + `]}`
	if _, err := ParseLock([]byte(raw)); err == nil || !strings.Contains(err.Error(), `unknown field "extras"`) {
		t.Fatalf("a lock claim with extras: err = %v", err)
	}
}

// Which bad-input message is reported never depends on Go's map order: the lexicographically first
// bad key, every run.
func TestBadInputMessagesAreDeterministic(t *testing.T) {
	facts := `{"schema":1,"project":"p","scales":{"zeta":[],"mid":["a","a"],"alpha":[],"beta":[""]},"facts":[],"items":[],"graph":{"start":[],"recipes":[]},"texts":[]}`
	bindings := `{"schema":1,"domains":["peppers"],"subjects":{"peppers/z":"","peppers/m":"","peppers/a":""},"exempt":{"Z":" ","A":" ","M":" "}}`
	exempt := `{"schema":1,"domains":["peppers"],"exempt":{"Z":" ","A":" ","M":" "}}`
	slots := `{"schema":1,"project":"p","facts":[],"items":[],"graph":{"start":[],"recipes":[]},"texts":[{"id":"t","text":"x","tactics":[{"pattern":"peppers/p","slots":{"z":{"span":"x","value":[1]},"a":{"span":"x","value":[2]},"m":{"span":"x","value":[3]}}}]}]}`
	for _, c := range []struct {
		name  string
		parse func() error
		want  string
	}{
		{"scales", func() error { _, err := ParseFacts([]byte(facts)); return err }, "facts: scales.alpha must be"},
		{"subjects", func() error { _, err := ParseBindings([]byte(bindings)); return err }, "bindings: subjects.peppers/a maps"},
		{"exempt", func() error { _, err := ParseBindings([]byte(exempt)); return err }, `bindings: exempt "A" needs`},
		{"slots", func() error { _, err := ParseFacts([]byte(slots)); return err }, "slots.a.value"},
	} {
		for i := 0; i < 20; i++ {
			if err := c.parse(); err == nil || !strings.Contains(err.Error(), c.want) {
				t.Fatalf("%s run %d: %v, want %q", c.name, i, err, c.want)
			}
		}
	}
}
