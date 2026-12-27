package ground

// The checker (design §7, §9): a lock, a project's facts and its bindings in; findings out, sorted
// by (severity, claim, subject, code), then message and where, so the same inputs always give the
// same bytes.

import (
	"bytes"
	"encoding/json"
	"fmt"
	"sort"
	"strings"
)

// codeSeverity is the closed set of finding codes (§9) and the severity each carries. A finding's
// severity is always looked up here: one rule, one place.
var codeSeverity = map[string]string{
	"inversion": "fail", "out-of-range": "fail", "mismatch": "fail", "never-hit": "fail", "not-before": "fail",
	"missing-recipe": "fail", "condition-false": "fail", "guard-hit": "fail", "slot-missing": "fail",
	"slot-not-verbatim": "fail", "slot-unparsed": "fail", "slot-order": "fail", "operand-missing": "fail",
	"undeclared-tactic": "fail", "unknown-claim": "fail", "unbound": "fail", "weak-evidence": "fail",
	"ground-missing": "fail",
	"compressed":     "warn", "disputed": "warn", "single-source": "warn", "unreviewed": "warn", "ground-stale": "warn",
	"not-applicable": "info", "prose-only": "info", "fiction": "info",
}

var severityRank = map[string]int{"fail": 0, "warn": 1, "info": 2}

// Finding is one line of the report.
type Finding struct {
	Severity string `json:"severity"`
	Claim    string `json:"claim"`
	Subject  string `json:"subject"`
	Code     string `json:"code"`
	Message  string `json:"message"`
	Where    string `json:"where,omitempty"`
}

// Summary counts findings by severity.
type Summary struct {
	Fail int `json:"fail"`
	Warn int `json:"warn"`
	Info int `json:"info"`
}

// Report is the checker's whole output. Exit is 1 when any finding fails, else 0.
type Report struct {
	Schema     int       `json:"schema"`
	Project    string    `json:"project"`
	LockSHA256 string    `json:"lock_sha256"`
	Exit       int       `json:"exit"`
	Summary    Summary   `json:"summary"`
	Findings   []Finding `json:"findings"`
}

// JSON is the report as one line of JSON (no HTML escaping), without a trailing newline. The CLI's
// --json output and the check_grounding tool are exactly these bytes.
func (r *Report) JSON() []byte {
	var buf bytes.Buffer
	enc := json.NewEncoder(&buf)
	enc.SetEscapeHTML(false)
	_ = enc.Encode(r)
	return bytes.TrimSuffix(buf.Bytes(), []byte("\n"))
}

// Text is the report for people: one tab-separated line per finding, then a summary line.
func (r *Report) Text() []byte {
	var b strings.Builder
	for _, f := range r.Findings {
		subj := f.Subject
		if subj == "" {
			subj = "-"
		}
		claim := f.Claim
		if claim == "" {
			claim = "-"
		}
		fmt.Fprintf(&b, "%s\t%s\t%s\t%s\t%s", f.Severity, claim, subj, f.Code, f.Message)
		if f.Where != "" {
			fmt.Fprintf(&b, "\t(%s)", f.Where)
		}
		b.WriteByte('\n')
	}
	fmt.Fprintf(&b, "%d fail, %d warn, %d info (lock %s)\n", r.Summary.Fail, r.Summary.Warn, r.Summary.Info, r.LockSHA256)
	return []byte(b.String())
}

type checker struct {
	lock   map[string]*Claim
	forms  map[string]*Form
	facts  *Facts
	b      *Bindings
	fact   map[string]map[string]*Fact // subject -> attribute -> fact
	rounds map[string]int
	out    []Finding
}

func (k *checker) add(code, claim, subject, where, format string, a ...any) {
	sev, ok := codeSeverity[code]
	if !ok {
		panic("ground: unknown finding code " + code)
	}
	k.out = append(k.out, Finding{Severity: sev, Claim: claim, Subject: subject, Code: code, Message: fmt.Sprintf(format, a...), Where: where})
}

// subj maps a claim-vocabulary subject to the project's (bindings.subjects "<domain>/<subject>").
func (k *checker) subj(c *Claim, vocab string) (string, bool) {
	p, ok := k.b.Subjects[c.Domain+"/"+vocab]
	return p, ok
}

func (k *checker) getFact(subject, attr string) *Fact {
	return k.fact[subject][attr]
}

// ordinal is a fact value as a number: its index on the attribute's scale, or the number itself.
func (k *checker) ordinal(attr string, v any) (float64, bool) {
	if sc, ok := k.facts.Scales[attr]; ok {
		s, _ := v.(string)
		i := indexOf(sc, s)
		return float64(i), i >= 0
	}
	f, ok := v.(float64)
	return f, ok
}

// Check runs the checker. An error is bad input (exit 2): bindings naming a domain the lock does not
// cover, or a text declaring a slot its pattern does not have.
func Check(l *Lock, f *Facts, b *Bindings) (*Report, error) {
	k := &checker{lock: map[string]*Claim{}, forms: map[string]*Form{}, facts: f, b: b, fact: map[string]map[string]*Fact{}}
	covered := map[string]bool{}
	for _, d := range l.Domains {
		covered[d] = true
	}
	for _, d := range b.Domains {
		if !covered[d] {
			return nil, bad("bindings name domain %q but the lock does not cover it: pull it with tangent-ground pull --domain %s", d, d)
		}
	}
	for i := range l.Claims {
		c := &l.Claims[i]
		k.lock[c.FullID()] = c
		if c.Form != nil {
			raw, _ := json.Marshal(c.Form)
			fm, err := ParseForm(raw)
			if err != nil {
				return nil, bad("lock: claim %s: %v", c.FullID(), err)
			}
			k.forms[c.FullID()] = fm
		}
	}
	for i := range f.Facts {
		ft := &f.Facts[i]
		if k.fact[ft.Subject] == nil {
			k.fact[ft.Subject] = map[string]*Fact{}
		}
		k.fact[ft.Subject][ft.Attribute] = ft
	}
	k.rounds = Rounds(f.Graph.Start, f.Graph.Recipes)

	// Unbound items (§7).
	for _, it := range f.Items {
		_, bound := b.Bind[it.Key]
		_, exempt := b.Exempt[it.Key]
		if !bound && !exempt {
			k.add("unbound", "", it.Key, it.Where, "item %s is neither bound to a claim nor exempt in bindings.json", it.Key)
		}
	}

	// The claims checked by form: bind values, check, and every pattern a text declares.
	checked := map[string]bool{}
	for _, key := range sortedKeys(b.Bind) {
		ids := b.Bind[key]
		for _, id := range ids {
			checked[id] = true
		}
	}
	for _, id := range b.Check {
		checked[id] = true
	}
	for _, t := range f.Texts {
		for _, tc := range t.Tactics {
			checked[tc.Pattern] = true
		}
	}
	for _, id := range sortedKeys(checked) {
		c := k.lock[id]
		if c == nil {
			k.add("unknown-claim", id, "", "", "claim %s is not in the lock: fix the id, or put the claim in Tangent and re-pull", id)
			continue
		}
		k.evidence(c)
		fm := k.forms[id]
		switch {
		case fm == nil:
			k.add("prose-only", id, "", "", "no form: the claim is not checked against the project")
		case fm.Type != "pattern":
			k.evalForm(c, fm)
		}
	}

	// Pattern declarations, text by text.
	for _, t := range f.Texts {
		for _, tc := range t.Tactics {
			c := k.lock[tc.Pattern]
			if c == nil {
				continue // reported once above as unknown-claim
			}
			fm := k.forms[tc.Pattern]
			if fm == nil || fm.Type != "pattern" {
				k.add("unknown-claim", tc.Pattern, t.ID, t.Where, "the text declares %s as a tactic but it is not a pattern claim", tc.Pattern)
				continue
			}
			if err := k.evalPattern(c, fm.Pattern, t, tc); err != nil {
				return nil, err
			}
		}
	}

	// Detectors: a text matching a pattern it does not declare.
	for _, id := range sortedKeys(k.forms) {
		fm := k.forms[id]
		if fm.Type != "pattern" || len(fm.Pattern.Detect) == 0 {
			continue
		}
		for _, t := range f.Texts {
			declared := false
			for _, tc := range t.Tactics {
				declared = declared || tc.Pattern == id
			}
			if declared {
				continue
			}
			for _, re := range fm.Pattern.Detect {
				if m := re.FindString(t.Text); m != "" {
					k.add("undeclared-tactic", id, t.ID, t.Where, "the text matches detector %q (%q) of %s but does not declare it", re.String()[4:], m, id)
					break
				}
			}
		}
	}

	sort.SliceStable(k.out, func(i, j int) bool {
		a, b := k.out[i], k.out[j]
		if a.Severity != b.Severity {
			return severityRank[a.Severity] < severityRank[b.Severity]
		}
		for _, p := range [][2]string{{a.Claim, b.Claim}, {a.Subject, b.Subject}, {a.Code, b.Code}, {a.Message, b.Message}, {a.Where, b.Where}} {
			if p[0] != p[1] {
				return p[0] < p[1]
			}
		}
		return false
	})
	r := &Report{Schema: 1, Project: f.Project, LockSHA256: l.SHA256, Findings: k.out}
	if r.Findings == nil {
		r.Findings = []Finding{}
	}
	for _, x := range r.Findings {
		switch x.Severity {
		case "fail":
			r.Summary.Fail++
		case "warn":
			r.Summary.Warn++
		case "info":
			r.Summary.Info++
		}
	}
	if r.Summary.Fail > 0 {
		r.Exit = 1
	}
	return r, nil
}

// evidence: the claim-level findings (kind, verdict, review, grounds).
func (k *checker) evidence(c *Claim) {
	id := c.FullID()
	verdict := ""
	if c.Verdict != nil {
		verdict = *c.Verdict
	}
	if c.Kind == "fiction" {
		k.add("fiction", id, "", "", "a fiction claim: invented, not a statement about the world")
	}
	// "Disputed warns, unsupported fails" (operator decision; §9).
	if c.Kind == "fact" && verdict == "unsupported" {
		k.add("weak-evidence", id, "", "", "a fact claim with verdict %s is bound in the project", verdict)
	}
	if c.Kind == "fact" && verdict == "disputed" {
		k.add("disputed", id, "", "", "a fact claim with verdict disputed is bound in the project: its sources disagree")
	}
	if verdict == "single-source" {
		k.add("single-source", id, "", "", "the evidence rests on a single source")
	}
	if !c.Reviewed {
		k.add("unreviewed", id, "", "", "the operator has not reviewed this claim (Tangent claims page)")
	}
	missing := 0
	for _, g := range c.Grounds {
		if g.Status == "missing" {
			missing++
		}
	}
	switch {
	case missing > 0 && missing == len(c.Grounds) && len(c.Cites) == 0:
		k.add("ground-missing", id, "", "", "every ground (%d) is missing from its module and there are no cites", missing)
	case missing > 0:
		k.add("ground-stale", id, "", "", "%d of %d grounds are missing from their modules", missing, len(c.Grounds))
	}
}

func (k *checker) evalForm(c *Claim, fm *Form) {
	id := c.FullID()
	switch fm.Type {
	case "order":
		type pres struct {
			vocab, proj string
			v           float64
			raw         any
			where       string
		}
		var ps []pres
		for _, s := range fm.Subjects {
			p, ok := k.subj(c, s)
			if !ok {
				k.add("not-applicable", id, s, "", "%s is not mapped in bindings.subjects (%s/%s)", s, c.Domain, s)
				continue
			}
			ft := k.getFact(p, fm.Attribute)
			if ft == nil {
				k.add("not-applicable", id, s, "", "%s (%s) has no %s fact", s, p, fm.Attribute)
				continue
			}
			v, ok := k.ordinal(fm.Attribute, ft.Value)
			if !ok {
				k.add("mismatch", id, s, ft.Where, "%s %s is %s: not a number, and facts.scales has no %s scale", p, fm.Attribute, FmtValue(ft.Value), fm.Attribute)
				continue
			}
			ps = append(ps, pres{s, p, v, ft.Value, ft.Where})
		}
		for i := 0; i < len(ps); i++ {
			for j := i + 1; j < len(ps); j++ {
				a, b := ps[i], ps[j]
				where := a.where + "; " + b.where
				switch {
				case a.v < b.v:
					k.add("inversion", id, a.vocab+">"+b.vocab, where, "%s (%s) %s is %s, below %s (%s) %s %s; the claim ranks %s higher",
						a.vocab, a.proj, fm.Attribute, FmtValue(a.raw), b.vocab, b.proj, fm.Attribute, FmtValue(b.raw), a.vocab)
				case a.v == b.v && fm.Strict:
					k.add("compressed", id, a.vocab+">"+b.vocab, where, "%s and %s share %s %s; the claim ranks %s strictly higher",
						a.vocab, b.vocab, fm.Attribute, FmtValue(a.raw), a.vocab)
				}
			}
		}
	case "before":
		pa, okA := k.subj(c, fm.A)
		pb, okB := k.subj(c, fm.B)
		subject := fm.A + "<" + fm.B
		if !okA || !okB {
			for _, x := range []struct {
				v  string
				ok bool
			}{{fm.A, okA}, {fm.B, okB}} {
				if !x.ok {
					k.add("not-applicable", id, x.v, "", "%s is not mapped in bindings.subjects (%s/%s)", x.v, c.Domain, x.v)
				}
			}
			return
		}
		ra, reachA := k.rounds[pa]
		rb, reachB := k.rounds[pb]
		switch {
		case !reachA && !reachB:
			k.add("not-applicable", id, subject, "", "neither %s (%s) nor %s (%s) is producible from graph.start", fm.A, pa, fm.B, pb)
		case !reachA:
			k.add("not-before", id, subject, "", "%s (%s) is never producible but %s (%s) is, in round %d", fm.A, pa, fm.B, pb, rb)
		case reachB && ra >= rb:
			k.add("not-before", id, subject, "", "%s (%s) is first producible in round %d, %s (%s) already in round %d", fm.A, pa, ra, fm.B, pb, rb)
		}
	case "range", "is":
		p, ok := k.subj(c, fm.Subject)
		if !ok {
			k.add("not-applicable", id, fm.Subject, "", "%s is not mapped in bindings.subjects (%s/%s)", fm.Subject, c.Domain, fm.Subject)
			return
		}
		ft := k.getFact(p, fm.Attribute)
		if ft == nil {
			k.add("not-applicable", id, fm.Subject, "", "%s (%s) has no %s fact", fm.Subject, p, fm.Attribute)
			return
		}
		if fm.Type == "is" {
			if !sameValue(ft.Value, fm.Value) {
				k.add("mismatch", id, fm.Subject, ft.Where, "%s (%s) %s is %s; the claim says %s", fm.Subject, p, fm.Attribute, FmtValue(ft.Value), FmtValue(fm.Value))
			}
			return
		}
		if !sameUnit(ft.Unit, fm.Unit) {
			k.add("mismatch", id, fm.Subject, ft.Where, "%s (%s) %s is in unit %s; the claim's range is in %s", fm.Subject, p, fm.Attribute, unitName(ft.Unit), unitName(fm.Unit))
			return
		}
		v, isNum := ft.Value.(float64)
		if !isNum {
			k.add("mismatch", id, fm.Subject, ft.Where, "%s (%s) %s is %s, not a number", fm.Subject, p, fm.Attribute, FmtValue(ft.Value))
			return
		}
		if (fm.Min != nil && v < *fm.Min) || (fm.Max != nil && v > *fm.Max) {
			k.add("out-of-range", id, fm.Subject, ft.Where, "%s (%s) %s is %s; the claim's range is %s..%s %s", fm.Subject, p, fm.Attribute, FmtValue(v), bound(fm.Min), bound(fm.Max), unitName(fm.Unit))
		}
	case "requires":
		out, ok := k.subj(c, fm.Output)
		unmapped := !ok
		if !ok {
			k.add("not-applicable", id, fm.Output, "", "%s is not mapped in bindings.subjects (%s/%s)", fm.Output, c.Domain, fm.Output)
		}
		var ins []string
		for _, in := range fm.Inputs {
			p, ok := k.subj(c, in)
			if !ok {
				unmapped = true
				k.add("not-applicable", id, in, "", "%s is not mapped in bindings.subjects (%s/%s)", in, c.Domain, in)
				continue
			}
			ins = append(ins, p)
		}
		if unmapped {
			return
		}
		satisfies := func(r Recipe) bool {
			for _, in := range ins {
				if indexOf(r.Inputs, in) < 0 {
					return false
				}
			}
			return fm.Process == "" || r.Process == fm.Process
		}
		var producing []Recipe
		for _, r := range k.facts.Graph.Recipes {
			if indexOf(r.Outputs, out) >= 0 {
				producing = append(producing, r)
			}
		}
		want := strings.Join(ins, " + ")
		if fm.Process != "" {
			want += " by " + fm.Process
		}
		switch {
		case len(producing) == 0:
			k.add("missing-recipe", id, fm.Output, "", "no recipe produces %s (%s)", fm.Output, out)
		case fm.Every:
			for _, r := range producing {
				if !satisfies(r) {
					k.add("missing-recipe", id, r.ID, r.Where, "recipe %s produces %s without %s; the claim says every recipe needs it", r.ID, out, want)
				}
			}
		default:
			anyOK := false
			for _, r := range producing {
				anyOK = anyOK || satisfies(r)
			}
			if !anyOK {
				k.add("missing-recipe", id, fm.Output, "", "no recipe makes %s (%s) from %s", fm.Output, out, want)
			}
		}
	case "never":
		subj := ""
		if fm.Subject != "" {
			p, ok := k.subj(c, fm.Subject)
			if !ok {
				k.add("not-applicable", id, fm.Subject, "", "%s is not mapped in bindings.subjects (%s/%s)", fm.Subject, c.Domain, fm.Subject)
				return
			}
			subj = p
		}
		for _, ft := range k.facts.Facts {
			if ft.Attribute == fm.Attribute && (subj == "" || ft.Subject == subj) && sameValue(ft.Value, fm.Value) {
				k.add("never-hit", id, ft.Subject, ft.Where, "%s %s is %s, which the claim rules out", ft.Subject, ft.Attribute, FmtValue(ft.Value))
			}
		}
	}
}

func sameUnit(a, b *string) bool {
	if a == nil || b == nil {
		return a == nil && b == nil
	}
	return *a == *b
}

func unitName(u *string) string {
	if u == nil {
		return "(none)"
	}
	return *u
}

func bound(f *float64) string {
	if f == nil {
		return ""
	}
	return FmtValue(*f)
}

// evalPattern checks one text's declaration of one pattern (§5.1).
func (k *checker) evalPattern(c *Claim, p *Pattern, t Text, tc Tactic) error {
	id := c.FullID()
	kinds := map[string]string{}
	for _, s := range p.Slots {
		kinds[s.Name] = s.Kind
	}
	for _, name := range sortedKeys(tc.Slots) {
		if kinds[name] == "" {
			return bad("facts: text %s declares slot %q, which pattern %s does not have", t.ID, name, id)
		}
	}
	vals := map[string]any{}
	pos := map[string]int{}
	normText := NormQuote(t.Text)
	for _, s := range p.Slots {
		sv, declared := tc.Slots[s.Name]
		if !declared {
			if s.Required {
				k.add("slot-missing", id, t.ID, t.Where, "required slot %s is not declared", s.Name)
			}
			continue
		}
		if !QuoteIn(sv.Span, t.Text) {
			k.add("slot-not-verbatim", id, t.ID, t.Where, "slot %s span %q does not appear verbatim in the text", s.Name, sv.Span)
			continue
		}
		var v any
		switch s.Kind {
		case "text":
			switch x := sv.Value.(type) {
			case nil:
				v = sv.Span
			case string:
				v = x
			default:
				k.add("slot-unparsed", id, t.ID, t.Where, "text slot %s value %s is not text", s.Name, FmtValue(sv.Value))
				continue
			}
		case "number":
			f, ok := sv.Value.(float64)
			if !ok {
				k.add("slot-unparsed", id, t.ID, t.Where, "number slot %s value %s is not a number", s.Name, FmtValue(sv.Value))
				continue
			}
			want, found := numberDigits(f), false
			for _, n := range spanNumbers(sv.Span) {
				found = found || n == want
			}
			if !found {
				k.add("slot-not-verbatim", id, t.ID, t.Where, "number slot %s value %s is not written in its span %q", s.Name, FmtValue(f), sv.Span)
				continue
			}
			v = f
		case "date":
			s0, _ := sv.Value.(string)
			want, ok := ParseISODate(s0)
			if !ok {
				k.add("slot-unparsed", id, t.ID, t.Where, "date slot %s value %s is not an ISO date YYYY-MM-DD", s.Name, FmtValue(sv.Value))
				continue
			}
			got, hasYear, ok := SpanDate(sv.Span, want.Year())
			if !ok {
				k.add("slot-unparsed", id, t.ID, t.Where, "date slot %s span %q is not a date the checker reads (D de <mes> [de YYYY], <Month> D[, YYYY], D <Month> [YYYY]): declare a parsable span", s.Name, sv.Span)
				continue
			}
			if !got.Equal(want) {
				shown := got.Format("2006-01-02")
				if !hasYear {
					shown = got.Format("01-02") + " (no year)"
				}
				k.add("slot-not-verbatim", id, t.ID, t.Where, "date slot %s span %q reads as %s, but its value is %s", s.Name, sv.Span, shown, s0)
				continue
			}
			v = s0
		}
		vals[s.Name] = v
		pos[s.Name] = strings.Index(normText, NormQuote(sv.Span))
	}
	prev, prevName := -1, ""
	for _, name := range p.Order {
		at, ok := pos[name]
		if !ok {
			continue
		}
		if at < prev {
			k.add("slot-order", id, t.ID, t.Where, "slot %s comes before slot %s in the text; the pattern orders %s first", name, prevName, prevName)
		}
		prev, prevName = at, name
	}
	env := &evalEnv{slots: vals, ctx: t.Ctx, fact: func(ref string) (any, bool) {
		rest := strings.TrimPrefix(ref, "fact.")
		i := strings.LastIndexByte(rest, '.')
		ps, ok := k.subj(c, rest[:i])
		if !ok {
			return nil, false
		}
		ft := k.getFact(ps, rest[i+1:])
		if ft == nil {
			return nil, false
		}
		return ft.Value, true
	}}
	for _, r := range p.Conditions {
		v, probs := env.eval(r.Check)
		switch {
		case len(probs) > 0:
			k.add("operand-missing", id, t.ID, t.Where, "condition %s (%s) cannot be decided: %s", r.ID, r.Says, strings.Join(probs, "; "))
		case !v:
			k.add("condition-false", id, t.ID, t.Where, "condition %s does not hold: %s", r.ID, r.Says)
		}
	}
	for _, r := range p.Guards {
		v, probs := env.eval(r.Check)
		switch {
		case len(probs) > 0:
			k.add("operand-missing", id, t.ID, t.Where, "guard %s (%s) cannot be decided: %s", r.ID, r.Says, strings.Join(probs, "; "))
		case v:
			k.add("guard-hit", id, t.ID, t.Where, "guard %s fired: %s", r.ID, r.Says)
		}
	}
	return nil
}
