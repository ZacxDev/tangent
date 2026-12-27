package ground

// Claims (design §3, §4): the stored and exported shape, the write-side input, and the structural
// write rules that need no database (1 and 4, plus ids, enums and size caps). Rules 2, 3, 5 and 6
// need the store and live in the server (server/ground_store.go), which calls Validate first.

import (
	"bytes"
	"encoding/json"
	"fmt"
	"regexp"
	"strings"
	"unicode/utf8"
)

// NameRE is the grammar of a domain and of a claim id (§3).
var NameRE = regexp.MustCompile(`^[a-z0-9][a-z0-9-]{0,62}$`)

// moduleSlugRE is a module slug (server/prompt.go slugRE, migrations/002_modules.sql).
var moduleSlugRE = regexp.MustCompile(`^[a-z0-9][a-z0-9-]{0,63}$`)

// Size caps, mirrored by the CHECKs of migrations/013_ground_claims.sql (the store refuses first).
const (
	MaxStatement   = 2000  // characters
	MaxShortText   = 200   // characters: period, region
	MaxLongText    = 4000  // characters: verdict_reason, departs, note
	MaxJSONField   = 65536 // bytes of canonical JSON (strictly less than): options, form, grounds, cites
	MaxEvidence    = 50    // grounds, and cites, per claim
	MaxQuote       = 2000  // characters
	MaxPath        = 200   // characters
	MaxURL         = 2048  // characters
	MaxTitle       = 500   // characters
	MaxClaimsInPut = 200   // claims per put_claims call
)

var (
	kinds       = map[string]bool{"fact": true, "convention": true, "abstraction": true, "fiction": true}
	verdicts    = map[string]bool{"supported": true, "single-source": true, "disputed": true, "unsupported": true}
	confidences = map[string]bool{"high": true, "medium": true, "low": true}
)

// Ground is evidence in a Tangent module (§2). Status is computed at read time: "ok" | "missing".
type Ground struct {
	Module string `json:"module" jsonschema:"slug of a built-in topic (list_topics kind topic; not a side section's lesson) or of one of the operator's PUBLISHED modules; the built-in topic wins on a shared slug"`
	Path   string `json:"path" jsonschema:"an evidence text of the topic's or module's lesson, and only these: an explain paragraph lesson.concepts[2].explain[0], a glossary definition lesson.glossary.<key>.def, a trail answer lesson.concepts[0].trails[1].a"`
	Quote  string `json:"quote" jsonschema:"at least 20 characters, copied verbatim from the text at path, or (modules only) from a source the module cites for that path (compared ignoring case, whitespace and quote characters)"`
	Status string `json:"status,omitempty" jsonschema:"ignored on input: computed on read (ok or missing)"`
}

// Cite is evidence straight from a web source (§2).
type Cite struct {
	Title   string `json:"title" jsonschema:"the source's title"`
	URL     string `json:"url" jsonschema:"http(s) URL of the source"`
	Archive string `json:"archive,omitempty" jsonschema:"optional archived copy URL"`
	Read    string `json:"read,omitempty" jsonschema:"optional: when the source was read, e.g. 2026-12-26"`
	Quote   string `json:"quote" jsonschema:"the passage quoted from the source"`
}

// Claim is the §4 object: what the tools return and what a lock carries. Optional strings are
// explicit nulls, never absent, so the canonical form (and the lock hash) has one shape.
type Claim struct {
	ID            string   `json:"id"`
	Domain        string   `json:"domain"`
	Kind          string   `json:"kind"`
	Statement     string   `json:"statement"`
	Verdict       *string  `json:"verdict"`
	VerdictReason *string  `json:"verdict_reason"`
	Confidence    *string  `json:"confidence"`
	Period        *string  `json:"period"`
	Region        *string  `json:"region"`
	Departs       string   `json:"departs"`
	Options       any      `json:"options"`
	Note          *string  `json:"note"`
	Reviewed      bool     `json:"reviewed"`
	Version       int      `json:"version"`
	Grounds       []Ground `json:"grounds"`
	Cites         []Cite   `json:"cites"`
	Form          any      `json:"form"`
}

// FullID is "<domain>/<id>".
func (c *Claim) FullID() string { return c.Domain + "/" + c.ID }

// ClaimIn is one claim as put_claims takes it: a §4 object. reviewed, version and a ground's status
// are accepted (so a claim read with get_claim can be sent back) and IGNORED: reviewed is set only by
// the operator in the web app (§3 rule 6), the version only by the store, the status only on read. if_version, when
// given, must equal the stored version (rule 5).
type ClaimIn struct {
	ID            string   `json:"id" jsonschema:"the claim id within the domain: ^[a-z0-9][a-z0-9-]{0,62}$"`
	Domain        string   `json:"domain,omitempty" jsonschema:"optional; when given it must equal the domain argument"`
	Kind          string   `json:"kind" jsonschema:"fact (about the real world), convention (a practice people follow), abstraction (a real thing simplified) or fiction (invented)"`
	Statement     string   `json:"statement" jsonschema:"the claim in one sentence"`
	Verdict       *string  `json:"verdict,omitempty" jsonschema:"supported, single-source, disputed or unsupported; required for fact and convention, optional for abstraction; fiction must have none. supported needs evidence from at least 2 distinct source URLs"`
	VerdictReason *string  `json:"verdict_reason,omitempty" jsonschema:"why the verdict"`
	Confidence    *string  `json:"confidence,omitempty" jsonschema:"high, medium or low"`
	Period        *string  `json:"period,omitempty" jsonschema:"when the claim holds, if it matters"`
	Region        *string  `json:"region,omitempty" jsonschema:"where the claim holds, if it matters"`
	Departs       string   `json:"departs,omitempty" jsonschema:"how the project departs from the claim, if it does"`
	Options       any      `json:"options,omitempty" jsonschema:"a JSON array (default [])"`
	Note          *string  `json:"note,omitempty" jsonschema:"a free note"`
	Reviewed      *bool    `json:"reviewed,omitempty" jsonschema:"ignored: only the operator sets it, in the web app"`
	Version       *int     `json:"version,omitempty" jsonschema:"ignored: use if_version"`
	IfVersion     *int     `json:"if_version,omitempty" jsonschema:"optional: refuse the write unless the stored claim has this version (0: unless the claim does not exist yet)"`
	Grounds       []Ground `json:"grounds,omitempty" jsonschema:"evidence in the operator's published modules or the built-in topics; each must resolve"`
	Cites         []Cite   `json:"cites,omitempty" jsonschema:"evidence straight from web sources"`
	Form          any      `json:"form,omitempty" jsonschema:"the machine-checkable reading: an object whose type is order, before, range, is, requires, never or pattern (claudedocs/grounding-design.md §5); omit for a prose-only claim"`
}

// PathError is a refusal naming the JSON path of the offending value.
type PathError struct {
	Path string
	Msg  string
}

func (e *PathError) Error() string { return e.Path + ": " + e.Msg }

func perr(path, format string, a ...any) error {
	return &PathError{Path: path, Msg: fmt.Sprintf(format, a...)}
}

func optText(p *string, path string, max int) (*string, error) {
	if p == nil {
		return nil, nil
	}
	if err := textOK(*p, path, max); err != nil {
		return nil, err
	}
	s := *p
	return &s, nil
}

func textOK(s, path string, max int) error {
	if !utf8.ValidString(s) || strings.ContainsRune(s, 0) {
		return perr(path, "is not valid UTF-8 text")
	}
	if n := utf8.RuneCountInString(s); n > max {
		return perr(path, "is %d characters (limit %d)", n, max)
	}
	return nil
}

// Validate turns a ClaimIn into the Claim it stores (domain set, defaults filled, JSON canonical),
// or refuses it with the JSON path of the first problem. It applies §3 rules 1 and 4, the id
// grammar, the enums and the size caps. It does not resolve grounds or count source URLs (rules 2
// and 3 need the store).
func Validate(domain string, in ClaimIn) (Claim, error) {
	var c Claim
	if !NameRE.MatchString(domain) {
		return c, perr("domain", "must match %s", NameRE)
	}
	if !NameRE.MatchString(in.ID) {
		return c, perr("id", "must match %s", NameRE)
	}
	if in.Domain != "" && in.Domain != domain {
		return c, perr("domain", "is %q but the claims are put into domain %q", in.Domain, domain)
	}
	c.ID, c.Domain = in.ID, domain
	if !kinds[in.Kind] {
		return c, perr("kind", "must be fact, convention, abstraction or fiction")
	}
	c.Kind = in.Kind
	c.Statement = strings.TrimSpace(in.Statement)
	if c.Statement == "" {
		return c, perr("statement", "is empty")
	}
	if err := textOK(c.Statement, "statement", MaxStatement); err != nil {
		return c, err
	}
	// Rule 1: fiction has no verdict; fact and convention have one; an abstraction may state one or not
	// (one with no evidence check has none).
	switch {
	case c.Kind == "fiction" && in.Verdict != nil:
		return c, perr("verdict", "a fiction claim has no verdict")
	case (c.Kind == "fact" || c.Kind == "convention") && in.Verdict == nil:
		return c, perr("verdict", "is required for a %s claim (supported, single-source, disputed or unsupported)", c.Kind)
	case in.Verdict != nil && !verdicts[*in.Verdict]:
		return c, perr("verdict", "must be supported, single-source, disputed or unsupported")
	}
	if in.Verdict != nil {
		v := *in.Verdict
		c.Verdict = &v
	}
	if in.Confidence != nil && !confidences[*in.Confidence] {
		return c, perr("confidence", "must be high, medium or low")
	}
	var err error
	if c.Confidence, err = optText(in.Confidence, "confidence", 10); err != nil {
		return c, err
	}
	if c.VerdictReason, err = optText(in.VerdictReason, "verdict_reason", MaxLongText); err != nil {
		return c, err
	}
	if c.Period, err = optText(in.Period, "period", MaxShortText); err != nil {
		return c, err
	}
	if c.Region, err = optText(in.Region, "region", MaxShortText); err != nil {
		return c, err
	}
	if c.Note, err = optText(in.Note, "note", MaxLongText); err != nil {
		return c, err
	}
	if err := textOK(in.Departs, "departs", MaxLongText); err != nil {
		return c, err
	}
	c.Departs = in.Departs

	if c.Options, err = jsonField(in.Options, "options", '[', []any{}); err != nil {
		return c, err
	}

	if c.Grounds, err = validGrounds(in.Grounds, "grounds"); err != nil {
		return c, err
	}
	if len(in.Cites) > MaxEvidence {
		return c, perr("cites", "has %d entries (limit %d)", len(in.Cites), MaxEvidence)
	}
	c.Cites = []Cite{}
	for i, ct := range in.Cites {
		p := fmt.Sprintf("cites[%d]", i)
		ct.Title, ct.URL, ct.Archive, ct.Read = strings.TrimSpace(ct.Title), strings.TrimSpace(ct.URL), strings.TrimSpace(ct.Archive), strings.TrimSpace(ct.Read)
		switch {
		case ct.Title == "":
			return c, perr(p+".title", "is empty")
		case !isHTTPURL(ct.URL):
			return c, perr(p+".url", "must be an http(s) URL")
		case ct.Archive != "" && !isHTTPURL(ct.Archive):
			return c, perr(p+".archive", "must be an http(s) URL")
		case NormQuote(ct.Quote) == "":
			return c, perr(p+".quote", "is empty")
		}
		for _, f := range []struct {
			v, n string
			max  int
		}{{ct.Title, "title", MaxTitle}, {ct.URL, "url", MaxURL}, {ct.Archive, "archive", MaxURL}, {ct.Read, "read", MaxShortText}, {ct.Quote, "quote", MaxQuote}} {
			if err := textOK(f.v, p+"."+f.n, f.max); err != nil {
				return c, err
			}
		}
		c.Cites = append(c.Cites, ct)
	}
	// Rule 1: a fact or a convention carries evidence.
	if (c.Kind == "fact" || c.Kind == "convention") && len(c.Grounds)+len(c.Cites) == 0 {
		return c, perr("grounds", "a %s claim needs at least one ground or cite", c.Kind)
	}
	for _, f := range []struct {
		v any
		n string
	}{{c.Grounds, "grounds"}, {c.Cites, "cites"}} {
		if b, _ := Canonical(f.v); len(b) >= MaxJSONField {
			return c, perr(f.n, "is %d bytes (limit %d)", len(b), MaxJSONField)
		}
	}
	// Rule 4: the form parses.
	if in.Form != nil {
		raw, err := json.Marshal(in.Form)
		if err != nil {
			return c, perr("form", "is not JSON")
		}
		if _, err := ParseForm(raw); err != nil {
			return c, err
		}
		if c.Form, err = jsonField(in.Form, "form", '{', nil); err != nil {
			return c, err
		}
	}
	c.Version = 0 // set by the store
	return c, nil
}

func validGrounds(gs []Ground, path string) ([]Ground, error) {
	if len(gs) > MaxEvidence {
		return nil, perr(path, "has %d entries (limit %d)", len(gs), MaxEvidence)
	}
	out := []Ground{}
	for i, g := range gs {
		p := fmt.Sprintf("%s[%d]", path, i)
		g.Module, g.Path, g.Status = strings.TrimSpace(g.Module), strings.TrimSpace(g.Path), ""
		switch {
		case !moduleSlugRE.MatchString(g.Module):
			return nil, perr(p+".module", "must be a module slug")
		case g.Path == "":
			return nil, perr(p+".path", "is empty")
		case NormQuote(g.Quote) == "":
			return nil, perr(p+".quote", "is empty")
		}
		if err := textOK(g.Path, p+".path", MaxPath); err != nil {
			return nil, err
		}
		if err := textOK(g.Quote, p+".quote", MaxQuote); err != nil {
			return nil, err
		}
		out = append(out, g)
	}
	return out, nil
}

func isHTTPURL(s string) bool {
	return (strings.HasPrefix(s, "https://") || strings.HasPrefix(s, "http://")) && len(s) > len("https://") && !strings.ContainsAny(s, " \t\n")
}

// jsonField checks v is JSON of the wanted kind ('{' object, '[' array) under MaxJSONField bytes and
// returns it decoded from its canonical form. nil -> def.
func jsonField(v any, name string, kind byte, def any) (any, error) {
	if v == nil {
		return def, nil
	}
	b, err := Canonical(v)
	if err != nil || len(b) == 0 || b[0] != kind {
		want := "an object"
		if kind == '[' {
			want = "an array"
		}
		return nil, perr(name, "must be %s", want)
	}
	if len(b) >= MaxJSONField {
		return nil, perr(name, "is %d bytes (limit %d)", len(b), MaxJSONField)
	}
	var out any
	if err := decodeNumbers(b, &out); err != nil {
		return nil, perr(name, "is not JSON")
	}
	if hasNUL(out) {
		// Postgres refuses \u0000 in jsonb (and NUL in text): refused here, for this claim only.
		return nil, perr(name, "contains a NUL character")
	}
	return out, nil
}

// hasNUL reports a NUL in any string or object key of a decoded JSON value.
func hasNUL(v any) bool {
	switch t := v.(type) {
	case string:
		return strings.ContainsRune(t, 0)
	case map[string]any:
		for k, e := range t {
			if strings.ContainsRune(k, 0) || hasNUL(e) {
				return true
			}
		}
	case []any:
		for _, e := range t {
			if hasNUL(e) {
				return true
			}
		}
	}
	return false
}

// decodeNumbers decodes JSON with numbers as float64 (json.Number first, so a non-finite or
// malformed number is an error, then normalised).
func decodeNumbers(b []byte, out *any) error {
	dec := json.NewDecoder(bytes.NewReader(b))
	dec.UseNumber()
	var v any
	if err := dec.Decode(&v); err != nil {
		return err
	}
	if dec.More() {
		return fmt.Errorf("trailing data")
	}
	n, err := normNumbers(v)
	*out = n
	return err
}
