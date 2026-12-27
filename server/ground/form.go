package ground

// Forms (design §5): the closed set of seven machine-checkable readings of a claim, parsed strictly.
// An unknown type, a missing required field, a field of the wrong type or a field the type does not
// have is refused with its JSON path (§3 rule 4).

import (
	"encoding/json"
	"fmt"
	"regexp"
	"sort"
	"strings"
)

// Form is a parsed form. Only the fields of its Type are set.
type Form struct {
	Type      string
	Attribute string
	Subjects  []string // order
	Strict    bool     // order (default true)
	A, B      string   // before
	Subject   string   // range, is; never (optional)
	Min, Max  *float64 // range
	Unit      *string  // range (required key; null = no unit)
	Value     any      // is, never: string | float64 | bool
	Output    string   // requires
	Inputs    []string // requires
	Every     bool     // requires
	Process   string   // requires (optional)
	Pattern   *Pattern // pattern
}

// Pattern is a slot-and-condition formula (§5.1).
type Pattern struct {
	Slots      []Slot
	Order      []string
	Conditions []Rule
	Guards     []Rule
	Detect     []*regexp.Regexp
}

// Slot is one named slot of a pattern. Kind: number | text | date.
type Slot struct {
	Name     string
	Required bool
	Kind     string
}

// Rule is a condition (holds when its check is true) or a guard (fails when its check is true).
type Rule struct {
	ID      string
	Says    string
	Check   *Expr
	Grounds []Ground
}

// Expr is one check expression.
type Expr struct {
	Op   string
	A, B *Operand
	Re   *regexp.Regexp // matches, not_matches
	Of   []*Expr        // all, any
}

// Operand is a reference (slot.<name>, ctx.<dot.path>, fact.<subject>.<attribute>) or a literal.
type Operand struct {
	Ref   string
	Lit   any
	IsLit bool
}

var (
	slotNameRE = regexp.MustCompile(`^[a-z][a-z0-9_]{0,39}$`)
	ruleIDRE   = regexp.MustCompile(`^[a-z0-9][a-z0-9-]{0,62}$`)
	formFields = map[string][]string{
		"order":    {"attribute", "subjects", "strict"},
		"before":   {"a", "b"},
		"range":    {"attribute", "subject", "min", "max", "unit"},
		"is":       {"attribute", "subject", "value"},
		"requires": {"output", "inputs", "every", "process"},
		"never":    {"attribute", "subject", "value"},
		"pattern":  {"slots", "order", "conditions", "guards", "detect"},
	}
)

// obj reads the fields of one JSON object and remembers which it read, so leftovers are refused.
type obj struct {
	m    map[string]any
	path string
}

func asObj(v any, path string) (*obj, error) {
	m, ok := v.(map[string]any)
	if !ok {
		return nil, perr(path, "must be an object")
	}
	return &obj{m: m, path: path}, nil
}

func (o *obj) at(k string) string { return o.path + "." + k }

func (o *obj) only(keys ...string) error {
	allowed := map[string]bool{}
	for _, k := range keys {
		allowed[k] = true
	}
	var extra []string
	for k := range o.m {
		if !allowed[k] {
			extra = append(extra, k)
		}
	}
	if len(extra) > 0 {
		sort.Strings(extra)
		return perr(o.at(extra[0]), "is not a field here (allowed: %s)", strings.Join(keys, ", "))
	}
	return nil
}

func (o *obj) str(k string, required bool) (string, error) {
	v, ok := o.m[k]
	if !ok || v == nil {
		if required {
			return "", perr(o.at(k), "is required")
		}
		return "", nil
	}
	s, ok := v.(string)
	if !ok {
		return "", perr(o.at(k), "must be a string")
	}
	s = strings.TrimSpace(s)
	if required && s == "" {
		return "", perr(o.at(k), "is empty")
	}
	return s, nil
}

func (o *obj) boolean(k string, def bool) (bool, error) {
	v, ok := o.m[k]
	if !ok || v == nil {
		return def, nil
	}
	b, ok := v.(bool)
	if !ok {
		return false, perr(o.at(k), "must be true or false")
	}
	return b, nil
}

func (o *obj) number(k string) (*float64, error) {
	v, ok := o.m[k]
	if !ok || v == nil {
		return nil, nil
	}
	f, ok := v.(float64)
	if !ok {
		return nil, perr(o.at(k), "must be a number")
	}
	return &f, nil
}

func (o *obj) strs(k string, required bool, min int) ([]string, error) {
	v, ok := o.m[k]
	if !ok || v == nil {
		if required {
			return nil, perr(o.at(k), "is required")
		}
		return nil, nil
	}
	arr, ok := v.([]any)
	if !ok {
		return nil, perr(o.at(k), "must be an array of strings")
	}
	if len(arr) < min {
		return nil, perr(o.at(k), "needs at least %d entries", min)
	}
	out := make([]string, 0, len(arr))
	seen := map[string]bool{}
	for i, e := range arr {
		s, ok := e.(string)
		s = strings.TrimSpace(s)
		if !ok || s == "" {
			return nil, perr(fmt.Sprintf("%s[%d]", o.at(k), i), "must be a non-empty string")
		}
		if seen[s] {
			return nil, perr(fmt.Sprintf("%s[%d]", o.at(k), i), "repeats %q", s)
		}
		seen[s] = true
		out = append(out, s)
	}
	return out, nil
}

func scalar(v any) bool {
	switch v.(type) {
	case string, float64, bool:
		return true
	}
	return false
}

// ParseForm parses one form (JSON) strictly. Errors are *PathError rooted at "form".
func ParseForm(raw []byte) (*Form, error) {
	var v any
	if err := decodeNumbers(raw, &v); err != nil {
		return nil, perr("form", "is not JSON: %v", err)
	}
	o, err := asObj(v, "form")
	if err != nil {
		return nil, err
	}
	f := &Form{}
	if f.Type, err = o.str("type", true); err != nil {
		return nil, err
	}
	fields, ok := formFields[f.Type]
	if !ok {
		return nil, perr("form.type", "unknown form type %q (order, before, range, is, requires, never, pattern)", f.Type)
	}
	if err := o.only(append([]string{"type"}, fields...)...); err != nil {
		return nil, err
	}
	switch f.Type {
	case "order":
		if f.Attribute, err = o.str("attribute", true); err != nil {
			return nil, err
		}
		if f.Subjects, err = o.strs("subjects", true, 2); err != nil {
			return nil, err
		}
		if f.Strict, err = o.boolean("strict", true); err != nil {
			return nil, err
		}
	case "before":
		if f.A, err = o.str("a", true); err != nil {
			return nil, err
		}
		if f.B, err = o.str("b", true); err != nil {
			return nil, err
		}
		if f.A == f.B {
			return nil, perr("form.b", "is the same subject as form.a")
		}
	case "range":
		if f.Attribute, err = o.str("attribute", true); err != nil {
			return nil, err
		}
		if f.Subject, err = o.str("subject", true); err != nil {
			return nil, err
		}
		if f.Min, err = o.number("min"); err != nil {
			return nil, err
		}
		if f.Max, err = o.number("max"); err != nil {
			return nil, err
		}
		if f.Min == nil && f.Max == nil {
			return nil, perr("form.min", "a range needs min, max or both")
		}
		if f.Min != nil && f.Max != nil && *f.Min > *f.Max {
			return nil, perr("form.max", "is below min")
		}
		u, present := o.m["unit"]
		if !present {
			return nil, perr("form.unit", "is required (null for a value without a unit)")
		}
		if u != nil {
			s, ok := u.(string)
			if !ok {
				return nil, perr("form.unit", "must be a string or null")
			}
			f.Unit = &s
		}
	case "is", "never":
		if f.Attribute, err = o.str("attribute", true); err != nil {
			return nil, err
		}
		if f.Subject, err = o.str("subject", f.Type == "is"); err != nil {
			return nil, err
		}
		val, present := o.m["value"]
		if !present || !scalar(val) {
			return nil, perr("form.value", "is required: a string, number or boolean")
		}
		f.Value = val
	case "requires":
		if f.Output, err = o.str("output", true); err != nil {
			return nil, err
		}
		if f.Inputs, err = o.strs("inputs", true, 1); err != nil {
			return nil, err
		}
		if f.Every, err = o.boolean("every", false); err != nil {
			return nil, err
		}
		if f.Process, err = o.str("process", false); err != nil {
			return nil, err
		}
	case "pattern":
		if f.Pattern, err = parsePattern(o); err != nil {
			return nil, err
		}
	}
	return f, nil
}

func parsePattern(o *obj) (*Pattern, error) {
	p := &Pattern{}
	slots, ok := o.m["slots"].([]any)
	if !ok || len(slots) == 0 {
		return nil, perr("form.slots", "is required: a non-empty array of {name, required, kind}")
	}
	kinds := map[string]string{}
	for i, s := range slots {
		so, err := asObj(s, fmt.Sprintf("form.slots[%d]", i))
		if err != nil {
			return nil, err
		}
		if err := so.only("name", "required", "kind"); err != nil {
			return nil, err
		}
		var sl Slot
		if sl.Name, err = so.str("name", true); err != nil {
			return nil, err
		}
		if !slotNameRE.MatchString(sl.Name) {
			return nil, perr(so.at("name"), "must match %s", slotNameRE)
		}
		if kinds[sl.Name] != "" {
			return nil, perr(so.at("name"), "repeats slot %q", sl.Name)
		}
		if sl.Required, err = so.boolean("required", false); err != nil {
			return nil, err
		}
		if sl.Kind, err = so.str("kind", true); err != nil {
			return nil, err
		}
		if sl.Kind != "number" && sl.Kind != "text" && sl.Kind != "date" {
			return nil, perr(so.at("kind"), "must be number, text or date")
		}
		kinds[sl.Name] = sl.Kind
		p.Slots = append(p.Slots, sl)
	}
	var err error
	if p.Order, err = o.strs("order", false, 0); err != nil {
		return nil, err
	}
	for i, n := range p.Order {
		if kinds[n] == "" {
			return nil, perr(fmt.Sprintf("form.order[%d]", i), "%q is not a slot of the pattern", n)
		}
	}
	ids := map[string]bool{}
	for _, which := range []string{"conditions", "guards"} {
		v, present := o.m[which]
		if !present || v == nil {
			continue
		}
		arr, ok := v.([]any)
		if !ok {
			return nil, perr("form."+which, "must be an array")
		}
		for i, e := range arr {
			ro, err := asObj(e, fmt.Sprintf("form.%s[%d]", which, i))
			if err != nil {
				return nil, err
			}
			if err := ro.only("id", "check", "says", "grounds"); err != nil {
				return nil, err
			}
			var r Rule
			if r.ID, err = ro.str("id", true); err != nil {
				return nil, err
			}
			if !ruleIDRE.MatchString(r.ID) {
				return nil, perr(ro.at("id"), "must match %s", ruleIDRE)
			}
			if ids[r.ID] {
				return nil, perr(ro.at("id"), "repeats %q (condition and guard ids share one namespace)", r.ID)
			}
			ids[r.ID] = true
			if r.Says, err = ro.str("says", true); err != nil {
				return nil, err
			}
			if r.Check, err = parseCheck(ro.m["check"], ro.at("check"), kinds); err != nil {
				return nil, err
			}
			if gv, present := ro.m["grounds"]; present && gv != nil {
				b, _ := json.Marshal(gv)
				var gs []Ground
				if err := strictDecode(b, &gs); err != nil {
					return nil, perr(ro.at("grounds"), "must be an array of {module, path, quote}: %v", err)
				}
				if r.Grounds, err = validGrounds(gs, ro.at("grounds")); err != nil {
					return nil, err
				}
			}
			if which == "conditions" {
				p.Conditions = append(p.Conditions, r)
			} else {
				p.Guards = append(p.Guards, r)
			}
		}
	}
	det, err := o.strs("detect", false, 0)
	if err != nil {
		return nil, err
	}
	for i, d := range det {
		re, err := regexp.Compile("(?i)" + d)
		if err != nil {
			return nil, perr(fmt.Sprintf("form.detect[%d]", i), "is not an RE2 pattern: %v", err)
		}
		p.Detect = append(p.Detect, re)
	}
	return p, nil
}

var checkOps = map[string]bool{"eq": true, "ne": true, "lt": true, "le": true, "gt": true, "ge": true, "in": true,
	"matches": true, "not_matches": true, "present": true, "absent": true, "all": true, "any": true}

func parseCheck(v any, path string, slots map[string]string) (*Expr, error) {
	if v == nil {
		return nil, perr(path, "is required")
	}
	o, err := asObj(v, path)
	if err != nil {
		return nil, err
	}
	c := &Expr{}
	if c.Op, err = o.str("op", true); err != nil {
		return nil, err
	}
	if !checkOps[c.Op] {
		return nil, perr(o.at("op"), "unknown op %q (eq ne lt le gt ge in matches not_matches present absent all any)", c.Op)
	}
	switch c.Op {
	case "all", "any":
		if err := o.only("op", "of"); err != nil {
			return nil, err
		}
		arr, ok := o.m["of"].([]any)
		if !ok || len(arr) == 0 {
			return nil, perr(o.at("of"), "is required: a non-empty array of checks")
		}
		for i, e := range arr {
			sub, err := parseCheck(e, fmt.Sprintf("%s[%d]", o.at("of"), i), slots)
			if err != nil {
				return nil, err
			}
			c.Of = append(c.Of, sub)
		}
	case "present", "absent":
		if err := o.only("op", "a"); err != nil {
			return nil, err
		}
		if c.A, err = parseOperand(o.m["a"], o.at("a"), slots, false); err != nil {
			return nil, err
		}
	case "matches", "not_matches":
		if err := o.only("op", "a", "b"); err != nil {
			return nil, err
		}
		if c.A, err = parseOperand(o.m["a"], o.at("a"), slots, false); err != nil {
			return nil, err
		}
		s, ok := o.m["b"].(string)
		if !ok || s == "" {
			return nil, perr(o.at("b"), "is required: an RE2 pattern string")
		}
		if c.Re, err = regexp.Compile("(?i)" + s); err != nil {
			return nil, perr(o.at("b"), "is not an RE2 pattern: %v", err)
		}
	case "in":
		if err := o.only("op", "a", "b"); err != nil {
			return nil, err
		}
		if c.A, err = parseOperand(o.m["a"], o.at("a"), slots, false); err != nil {
			return nil, err
		}
		if arr, ok := o.m["b"].([]any); ok {
			for i, e := range arr {
				if !scalar(e) {
					return nil, perr(fmt.Sprintf("%s[%d]", o.at("b"), i), "must be a string, number or boolean")
				}
			}
			c.B = &Operand{Lit: arr, IsLit: true}
		} else if c.B, err = parseOperand(o.m["b"], o.at("b"), slots, true); err != nil {
			return nil, err
		}
	default: // eq ne lt le gt ge
		if err := o.only("op", "a", "b"); err != nil {
			return nil, err
		}
		if c.A, err = parseOperand(o.m["a"], o.at("a"), slots, false); err != nil {
			return nil, err
		}
		if c.B, err = parseOperand(o.m["b"], o.at("b"), slots, false); err != nil {
			return nil, err
		}
	}
	return c, nil
}

func parseOperand(v any, path string, slots map[string]string, list bool) (*Operand, error) {
	switch t := v.(type) {
	case nil:
		return nil, perr(path, "is required")
	case string:
		switch {
		case strings.HasPrefix(t, "slot."):
			if slots[strings.TrimPrefix(t, "slot.")] == "" {
				return nil, perr(path, "%q names no slot of the pattern", t)
			}
		case strings.HasPrefix(t, "ctx."):
			for _, seg := range strings.Split(strings.TrimPrefix(t, "ctx."), ".") {
				if seg == "" {
					return nil, perr(path, "%q has an empty path segment", t)
				}
			}
		case strings.HasPrefix(t, "fact."):
			rest := strings.TrimPrefix(t, "fact.")
			i := strings.LastIndexByte(rest, '.')
			if i <= 0 || i == len(rest)-1 {
				return nil, perr(path, "%q must be fact.<subject>.<attribute>", t)
			}
		default:
			return nil, perr(path, "%q is not an operand: use slot.<name>, ctx.<path>, fact.<subject>.<attribute> or {\"lit\": value}", t)
		}
		return &Operand{Ref: t}, nil
	case map[string]any:
		lit, ok := t["lit"]
		if !ok || len(t) != 1 {
			return nil, perr(path, "an object operand is exactly {\"lit\": value}")
		}
		if arr, isArr := lit.([]any); isArr && list {
			for i, e := range arr {
				if !scalar(e) {
					return nil, perr(fmt.Sprintf("%s.lit[%d]", path, i), "must be a string, number or boolean")
				}
			}
			return &Operand{Lit: arr, IsLit: true}, nil
		}
		if !scalar(lit) {
			return nil, perr(path+".lit", "must be a string, number or boolean")
		}
		return &Operand{Lit: lit, IsLit: true}, nil
	}
	return nil, perr(path, "must be an operand string or {\"lit\": value}")
}
