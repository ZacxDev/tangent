package ground

// The pattern evaluator (design §5.1): slot spans and values, the date-span parser, and check
// expressions. A missing operand never makes a check silently true or false: it is reported.

import (
	"fmt"
	"regexp"
	"strconv"
	"strings"
	"time"
)

var (
	monthsES = map[string]int{"enero": 1, "febrero": 2, "marzo": 3, "abril": 4, "mayo": 5, "junio": 6, "julio": 7,
		"agosto": 8, "septiembre": 9, "setiembre": 9, "octubre": 10, "noviembre": 11, "diciembre": 12}
	monthsEN = map[string]int{"january": 1, "february": 2, "march": 3, "april": 4, "may": 5, "june": 6, "july": 7,
		"august": 8, "september": 9, "october": 10, "november": 11, "december": 12}
	// The three span grammars (§5.1), matched against the WHOLE normalised span.
	dateES  = regexp.MustCompile(`^(\d{1,2}) de ([a-z]+)(?: de (\d{4}))?$`)
	dateEN1 = regexp.MustCompile(`^([a-z]+) (\d{1,2})(?:, (\d{4}))?$`)
	dateEN2 = regexp.MustCompile(`^(\d{1,2}) ([a-z]+)(?: (\d{4}))?$`)
	isoDate = regexp.MustCompile(`^\d{4}-\d{2}-\d{2}$`)
)

// ParseISODate parses YYYY-MM-DD strictly (a real calendar date).
func ParseISODate(s string) (time.Time, bool) {
	if !isoDate.MatchString(s) {
		return time.Time{}, false
	}
	t, err := time.Parse("2006-01-02", s)
	return t, err == nil
}

// SpanDate reads a date span: "D de <mes> [de YYYY]" (Spanish), "<Month> D[, YYYY]" or
// "D <Month> [YYYY]" (English), the whole span, case-insensitive. A span without a year takes
// defaultYear (the year of the declared value) and hasYear is false. ok is false for anything else,
// including a day the month does not have.
func SpanDate(span string, defaultYear int) (d time.Time, hasYear, ok bool) {
	s := NormQuote(span)
	var day, year, month string
	var months map[string]int
	switch {
	case dateES.MatchString(s):
		m := dateES.FindStringSubmatch(s)
		day, month, year, months = m[1], m[2], m[3], monthsES
	case dateEN1.MatchString(s):
		m := dateEN1.FindStringSubmatch(s)
		month, day, year, months = m[1], m[2], m[3], monthsEN
	case dateEN2.MatchString(s):
		m := dateEN2.FindStringSubmatch(s)
		day, month, year, months = m[1], m[2], m[3], monthsEN
	default:
		return time.Time{}, false, false
	}
	mo, known := months[month]
	if !known {
		return time.Time{}, false, false
	}
	dd, _ := strconv.Atoi(day)
	y := defaultYear
	if year != "" {
		y, _ = strconv.Atoi(year)
		hasYear = true
	}
	t := time.Date(y, time.Month(mo), dd, 0, 0, 0, 0, time.UTC)
	if dd < 1 || t.Day() != dd || t.Month() != time.Month(mo) {
		return time.Time{}, false, false
	}
	return t, hasYear, true
}

// spanNumbers is every number written in span, as its digits only: a run of digits, joined across
// single thousands/decimal separators (, . space NBSP narrow-NBSP) that sit between two digits.
func spanNumbers(span string) []string {
	rs := []rune(span)
	isD := func(i int) bool { return i >= 0 && i < len(rs) && rs[i] >= '0' && rs[i] <= '9' }
	isSep := func(r rune) bool { return r == ',' || r == '.' || r == ' ' || r == '\u00a0' || r == '\u202f' }
	var out []string
	for i := 0; i < len(rs); {
		if !isD(i) {
			i++
			continue
		}
		var b strings.Builder
		for i < len(rs) {
			if isD(i) {
				b.WriteRune(rs[i])
				i++
			} else if isSep(rs[i]) && isD(i-1) && isD(i+1) {
				i++
			} else {
				break
			}
		}
		out = append(out, b.String())
	}
	return out
}

// numberDigits is the digits of f as written in plain decimal (40 -> "40", 4.5 -> "45").
func numberDigits(f float64) string {
	s := strconv.FormatFloat(f, 'f', -1, 64)
	return strings.Map(func(r rune) rune {
		if r >= '0' && r <= '9' {
			return r
		}
		return -1
	}, s)
}

// FmtValue renders a scalar for a finding message.
func FmtValue(v any) string {
	switch t := v.(type) {
	case nil:
		return "null"
	case string:
		return strconv.Quote(t)
	case float64:
		return strconv.FormatFloat(t, 'f', -1, 64)
	case bool:
		return strconv.FormatBool(t)
	}
	return fmt.Sprint(v)
}

// evalEnv resolves operands for one text.
type evalEnv struct {
	slots map[string]any // valid slot values only
	ctx   map[string]any
	fact  func(ref string) (any, bool) // "fact.<subject>.<attribute>"
}

func (e *evalEnv) resolve(o *Operand) (any, bool) {
	if o.IsLit {
		return o.Lit, true
	}
	switch {
	case strings.HasPrefix(o.Ref, "slot."):
		v, ok := e.slots[strings.TrimPrefix(o.Ref, "slot.")]
		return v, ok && v != nil
	case strings.HasPrefix(o.Ref, "ctx."):
		var cur any = e.ctx
		for _, seg := range strings.Split(strings.TrimPrefix(o.Ref, "ctx."), ".") {
			m, ok := cur.(map[string]any)
			if !ok {
				return nil, false
			}
			if cur, ok = m[seg]; !ok {
				return nil, false
			}
		}
		return cur, cur != nil
	case strings.HasPrefix(o.Ref, "fact."):
		return e.fact(o.Ref)
	}
	return nil, false
}

func opName(o *Operand) string {
	if o.IsLit {
		return "literal " + FmtValue(o.Lit)
	}
	return o.Ref
}

// eval returns the check's value, and the problems that make it undecidable (a missing operand, or
// one of a type the op cannot compare). Problems are reported as operand-missing, never as a value.
// all/any are three-valued (Kleene): `any` is true as soon as one sub-check is DECIDABLY true and
// `all` false as soon as one is decidably false — so {"op":"any","of":[{"op":"absent","a":X}, <a
// check on X>]} is the way to make an optional slot optional; otherwise every sub-check's problems
// are reported (every sub-check is evaluated, no short-circuit).
func (e *evalEnv) eval(c *Expr) (bool, []string) {
	switch c.Op {
	case "all", "any":
		var probs []string
		decided := false // a decidably-false sub-check for all, a decidably-true one for any
		for _, sub := range c.Of {
			v, p := e.eval(sub)
			probs = append(probs, p...)
			if len(p) == 0 && v == (c.Op == "any") {
				decided = true
			}
		}
		if decided {
			return c.Op == "any", nil
		}
		if len(probs) > 0 {
			return false, probs
		}
		return c.Op == "all", nil
	case "present", "absent":
		_, ok := e.resolve(c.A)
		return ok == (c.Op == "present"), nil
	}
	a, ok := e.resolve(c.A)
	if !ok {
		return false, []string{opName(c.A) + " is missing"}
	}
	switch c.Op {
	case "matches", "not_matches":
		s, isStr := a.(string)
		if !isStr {
			return false, []string{fmt.Sprintf("%s is %s, not text", opName(c.A), FmtValue(a))}
		}
		return c.Re.MatchString(s) == (c.Op == "matches"), nil
	}
	b, ok := e.resolve(c.B)
	if !ok {
		return false, []string{opName(c.B) + " is missing"}
	}
	if c.Op == "in" {
		list, isList := b.([]any)
		if !isList {
			return false, []string{fmt.Sprintf("%s is not a list", opName(c.B))}
		}
		for _, x := range list {
			if eq, err := compare(a, x); err == "" && eq == 0 {
				return true, nil
			}
		}
		return false, nil
	}
	cmp, err := compare(a, b)
	if err != "" || (cmp == cmpUnordered && c.Op != "eq" && c.Op != "ne") {
		if err == "" {
			err = "not numbers or ISO dates"
		}
		return false, []string{fmt.Sprintf("%s (%s) and %s (%s): %s", opName(c.A), FmtValue(a), opName(c.B), FmtValue(b), err)}
	}
	switch c.Op {
	case "eq":
		return cmp == 0, nil
	case "ne":
		return cmp != 0, nil
	case "lt":
		return cmp < 0, nil
	case "le":
		return cmp <= 0, nil
	case "gt":
		return cmp > 0, nil
	case "ge":
		return cmp >= 0, nil
	}
	return false, []string{"unknown op " + c.Op}
}

const cmpUnordered = 2 // equal types that are neither numbers nor ISO dates, and differ

// compare orders two scalars: numbers numerically, two ISO dates as dates. Two strings or two
// booleans that are not dates compare equal (0) or cmpUnordered. Different types are an error.
func compare(a, b any) (int, string) {
	switch x := a.(type) {
	case float64:
		y, ok := b.(float64)
		if !ok {
			return 0, "a number and a non-number"
		}
		switch {
		case x < y:
			return -1, ""
		case x > y:
			return 1, ""
		}
		return 0, ""
	case string:
		y, ok := b.(string)
		if !ok {
			return 0, "text and a non-text value"
		}
		dx, okx := ParseISODate(x)
		dy, oky := ParseISODate(y)
		if okx && oky {
			return dx.Compare(dy), ""
		}
		if x == y {
			return 0, ""
		}
		return cmpUnordered, ""
	case bool:
		y, ok := b.(bool)
		if !ok {
			return 0, "a boolean and a non-boolean"
		}
		if x == y {
			return 0, ""
		}
		return cmpUnordered, ""
	}
	return 0, "not a scalar"
}

// sameValue is exact equality of two scalars (type and value).
func sameValue(a, b any) bool {
	switch x := a.(type) {
	case float64:
		y, ok := b.(float64)
		return ok && x == y
	case string:
		y, ok := b.(string)
		return ok && x == y
	case bool:
		y, ok := b.(bool)
		return ok && x == y
	}
	return false
}
