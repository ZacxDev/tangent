package ground

// facts.json (design §6, written by a project's exporter) and bindings.json (§7, hand-written),
// parsed strictly: an unknown field, a duplicate key, a value off its scale or a malformed claim id
// is bad input (exit 2), never a guess.

import (
	"fmt"
	"sort"
	"strings"
)

// Facts is facts.json.
type Facts struct {
	Schema  int                 `json:"schema"`
	Project string              `json:"project"`
	Scales  map[string][]string `json:"scales,omitempty"`
	Facts   []Fact              `json:"facts"`
	Items   []Item              `json:"items"`
	Graph   Graph               `json:"graph"`
	Texts   []Text              `json:"texts"`
}

// Fact is one asserted value of a project subject.
type Fact struct {
	Subject   string  `json:"subject"`
	Attribute string  `json:"attribute"`
	Value     any     `json:"value"` // string | float64 | bool
	Unit      *string `json:"unit"`
	Where     string  `json:"where,omitempty"`
}

// Item is one claim-bearing (or exempt) thing the project ships.
type Item struct {
	Key   string `json:"key"`
	Kind  string `json:"kind,omitempty"`
	Where string `json:"where,omitempty"`
}

// Graph is the project's recipe graph.
type Graph struct {
	Start   []string `json:"start"`
	Recipes []Recipe `json:"recipes"`
}

// Recipe turns inputs into outputs.
type Recipe struct {
	ID      string   `json:"id"`
	Inputs  []string `json:"inputs"`
	Outputs []string `json:"outputs"`
	Process string   `json:"process,omitempty"`
	Where   string   `json:"where,omitempty"`
}

// Text is one piece of shipped text and the tactics (patterns) it declares.
type Text struct {
	ID      string         `json:"id"`
	Text    string         `json:"text"`
	Lang    string         `json:"lang,omitempty"`
	Tactics []Tactic       `json:"tactics,omitempty"`
	Ctx     map[string]any `json:"ctx,omitempty"`
	Where   string         `json:"where,omitempty"`
}

// Tactic declares that a text uses a pattern claim, with its slot values.
type Tactic struct {
	Pattern string               `json:"pattern"`
	Slots   map[string]SlotValue `json:"slots,omitempty"`
}

// SlotValue is a slot's span in the text and its value.
type SlotValue struct {
	Span  string `json:"span"`
	Value any    `json:"value,omitempty"`
}

// Bindings is bindings.json.
type Bindings struct {
	Schema   int                 `json:"schema"`
	Domains  []string            `json:"domains"`
	Subjects map[string]string   `json:"subjects,omitempty"`
	Bind     map[string][]string `json:"bind,omitempty"`
	Exempt   map[string]string   `json:"exempt,omitempty"`
	Check    []string            `json:"check,omitempty"`
}

// SplitClaimID splits "<domain>/<id>"; ok is false unless both halves match NameRE.
func SplitClaimID(s string) (domain, id string, ok bool) {
	d, i, found := strings.Cut(s, "/")
	return d, i, found && NameRE.MatchString(d) && NameRE.MatchString(i)
}

func norm(v any) (any, error) {
	if v == nil {
		return nil, nil
	}
	return normNumbers(v)
}

// ParseFacts reads and validates facts.json.
func ParseFacts(b []byte) (*Facts, error) {
	var f Facts
	if err := strictDecode(b, &f); err != nil {
		return nil, bad("facts: %v", err)
	}
	if f.Schema != 1 {
		return nil, bad("facts: schema is %d, want 1", f.Schema)
	}
	if strings.TrimSpace(f.Project) == "" {
		return nil, bad("facts: project is empty")
	}
	for _, attr := range sortedKeys(f.Scales) {
		sc := f.Scales[attr]
		if attr == "" || len(sc) == 0 {
			return nil, bad("facts: scales.%s must be a non-empty list of values, lowest first", attr)
		}
		seen := map[string]bool{}
		for _, v := range sc {
			if v == "" || seen[v] {
				return nil, bad("facts: scales.%s has an empty or repeated value %q", attr, v)
			}
			seen[v] = true
		}
	}
	type sa struct{ s, a string }
	seenFact := map[sa]bool{}
	for i := range f.Facts {
		ft := &f.Facts[i]
		p := fmt.Sprintf("facts: facts[%d]", i)
		if ft.Subject == "" || ft.Attribute == "" {
			return nil, bad("%s: subject and attribute are required", p)
		}
		var err error
		if ft.Value, err = norm(ft.Value); err != nil {
			return nil, bad("%s.value: %v", p, err)
		}
		if !scalar(ft.Value) {
			return nil, bad("%s.value: must be a string, number or boolean", p)
		}
		if sc, ok := f.Scales[ft.Attribute]; ok {
			s, _ := ft.Value.(string)
			if indexOf(sc, s) < 0 {
				return nil, bad("%s.value: %v is not on scales.%s %v", p, ft.Value, ft.Attribute, sc)
			}
		}
		k := sa{ft.Subject, ft.Attribute}
		if seenFact[k] {
			return nil, bad("%s: a second value for %s %s", p, ft.Subject, ft.Attribute)
		}
		seenFact[k] = true
	}
	seenItem := map[string]bool{}
	for i, it := range f.Items {
		if it.Key == "" || seenItem[it.Key] {
			return nil, bad("facts: items[%d]: empty or repeated key %q", i, it.Key)
		}
		seenItem[it.Key] = true
	}
	for i, s := range f.Graph.Start {
		if s == "" {
			return nil, bad("facts: graph.start[%d] is empty", i)
		}
	}
	seenRecipe := map[string]bool{}
	for i, r := range f.Graph.Recipes {
		if r.ID == "" || seenRecipe[r.ID] {
			return nil, bad("facts: graph.recipes[%d]: empty or repeated id %q", i, r.ID)
		}
		seenRecipe[r.ID] = true
		if len(r.Outputs) == 0 {
			return nil, bad("facts: graph.recipes[%d] %s: no outputs", i, r.ID)
		}
		for _, x := range append(append([]string{}, r.Inputs...), r.Outputs...) {
			if x == "" {
				return nil, bad("facts: graph.recipes[%d] %s: an empty input or output", i, r.ID)
			}
		}
	}
	seenText := map[string]bool{}
	for i := range f.Texts {
		t := &f.Texts[i]
		p := fmt.Sprintf("facts: texts[%d]", i)
		if t.ID == "" || seenText[t.ID] {
			return nil, bad("%s: empty or repeated id %q", p, t.ID)
		}
		seenText[t.ID] = true
		if t.Ctx != nil {
			c, err := normNumbers(t.Ctx)
			if err != nil {
				return nil, bad("%s.ctx: %v", p, err)
			}
			t.Ctx = c.(map[string]any)
		}
		seenPat := map[string]bool{}
		for j := range t.Tactics {
			tc := &t.Tactics[j]
			if _, _, ok := SplitClaimID(tc.Pattern); !ok {
				return nil, bad("%s.tactics[%d].pattern %q is not a claim id <domain>/<id>", p, j, tc.Pattern)
			}
			if seenPat[tc.Pattern] {
				return nil, bad("%s: declares %s twice", p, tc.Pattern)
			}
			seenPat[tc.Pattern] = true
			for _, name := range sortedKeys(tc.Slots) {
				sv := tc.Slots[name]
				var err error
				if sv.Value, err = norm(sv.Value); err != nil {
					return nil, bad("%s.tactics[%d].slots.%s.value: %v", p, j, name, err)
				}
				if sv.Value != nil && !scalar(sv.Value) {
					return nil, bad("%s.tactics[%d].slots.%s.value: must be a string, number or boolean", p, j, name)
				}
				tc.Slots[name] = sv
			}
		}
	}
	return &f, nil
}

// ParseBindings reads and validates bindings.json.
func ParseBindings(b []byte) (*Bindings, error) {
	var bd Bindings
	if err := strictDecode(b, &bd); err != nil {
		return nil, bad("bindings: %v", err)
	}
	if bd.Schema != 1 {
		return nil, bad("bindings: schema is %d, want 1", bd.Schema)
	}
	if len(bd.Domains) == 0 {
		return nil, bad("bindings: domains is empty")
	}
	dom := map[string]bool{}
	for i, d := range bd.Domains {
		if !NameRE.MatchString(d) || dom[d] {
			return nil, bad("bindings: domains[%d] %q is not a domain, or repeated", i, d)
		}
		dom[d] = true
	}
	claimID := func(where, s string) error {
		d, _, ok := SplitClaimID(s)
		if !ok {
			return bad("bindings: %s: %q is not a claim id <domain>/<id>", where, s)
		}
		if !dom[d] {
			return bad("bindings: %s: %q is in domain %q, which bindings.domains does not list", where, s, d)
		}
		return nil
	}
	for _, k := range sortedKeys(bd.Subjects) {
		v := bd.Subjects[k]
		d, rest, found := strings.Cut(k, "/")
		if !found || !dom[d] || rest == "" {
			return nil, bad("bindings: subjects key %q must be <domain>/<subject> with a listed domain", k)
		}
		if v == "" {
			return nil, bad("bindings: subjects.%s maps to an empty project subject", k)
		}
	}
	for _, k := range sortedKeys(bd.Bind) {
		if k == "" {
			return nil, bad("bindings: bind has an empty key")
		}
		if _, both := bd.Exempt[k]; both {
			return nil, bad("bindings: %q is both bound and exempt", k)
		}
		for _, c := range bd.Bind[k] {
			if err := claimID("bind."+k, c); err != nil {
				return nil, err
			}
		}
	}
	for _, k := range sortedKeys(bd.Exempt) {
		why := bd.Exempt[k]
		if k == "" || strings.TrimSpace(why) == "" {
			return nil, bad("bindings: exempt %q needs a reason", k)
		}
	}
	for i, c := range bd.Check {
		if err := claimID(fmt.Sprintf("check[%d]", i), c); err != nil {
			return nil, err
		}
	}
	return &bd, nil
}

func sortedKeys[V any](m map[string]V) []string {
	out := make([]string, 0, len(m))
	for k := range m {
		out = append(out, k)
	}
	sort.Strings(out)
	return out
}

func indexOf(xs []string, s string) int {
	for i, x := range xs {
		if x == s {
			return i
		}
	}
	return -1
}
