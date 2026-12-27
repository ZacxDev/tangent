package ground

// The lock (design §8): a pinned, hashed copy of the claims a project uses, and the ONE canonical
// JSON form its hash is taken over. The server's export_claims and the CLI both go through LockOf /
// HashClaims, so a lock pulled from Tangent verifies offline and a hand-edited one does not.

import (
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"math"
	"sort"
	"strconv"
)

// Lock is claims.lock.json.
type Lock struct {
	Schema  int      `json:"schema"`
	Source  string   `json:"source"`
	Domains []string `json:"domains"`
	SHA256  string   `json:"sha256"`
	Claims  []Claim  `json:"claims"`
}

// normNumbers turns every json.Number in v into a float64 (a non-finite or malformed one is an
// error), recursively. Every number the checker or the hash sees is a float64.
func normNumbers(v any) (any, error) {
	switch t := v.(type) {
	case json.Number:
		f, err := strconv.ParseFloat(string(t), 64)
		if err != nil || math.IsInf(f, 0) || math.IsNaN(f) {
			return nil, fmt.Errorf("number %s is out of range", t)
		}
		return f, nil
	case map[string]any:
		for _, k := range sortedKeys(t) { // sorted: the error reported never depends on map order
			n, err := normNumbers(t[k])
			if err != nil {
				return nil, err
			}
			t[k] = n
		}
	case []any:
		for i, e := range t {
			n, err := normNumbers(e)
			if err != nil {
				return nil, err
			}
			t[i] = n
		}
	}
	return v, nil
}

// Canonical is the canonical JSON of v: object keys sorted (by UTF-8 bytes), no insignificant
// whitespace, no HTML escaping, every number re-encoded from its float64 value (so 40, 40.0 and 4e1
// are one form), UTF-8.
func Canonical(v any) ([]byte, error) {
	raw, err := json.Marshal(v)
	if err != nil {
		return nil, err
	}
	var d any
	if err := decodeNumbers(raw, &d); err != nil {
		return nil, err
	}
	var buf bytes.Buffer
	enc := json.NewEncoder(&buf)
	enc.SetEscapeHTML(false)
	if err := enc.Encode(d); err != nil {
		return nil, err
	}
	return bytes.TrimSuffix(buf.Bytes(), []byte("\n")), nil
}

// HashClaims is the lock's sha256: SHA-256 (hex) of the canonical JSON of the claims array, the
// claims taken in (domain, id) order whatever order they came in.
func HashClaims(claims []json.RawMessage) (string, error) {
	type keyed struct {
		domain, id string
		v          any
	}
	ks := make([]keyed, 0, len(claims))
	for i, raw := range claims {
		var v any
		if err := decodeNumbers(raw, &v); err != nil {
			return "", fmt.Errorf("claims[%d]: %v", i, err)
		}
		m, ok := v.(map[string]any)
		if !ok {
			return "", fmt.Errorf("claims[%d]: not an object", i)
		}
		d, _ := m["domain"].(string)
		id, _ := m["id"].(string)
		ks = append(ks, keyed{d, id, v})
	}
	sort.SliceStable(ks, func(i, j int) bool {
		if ks[i].domain != ks[j].domain {
			return ks[i].domain < ks[j].domain
		}
		return ks[i].id < ks[j].id
	})
	arr := make([]any, len(ks))
	for i, k := range ks {
		arr[i] = k.v
	}
	b, err := Canonical(arr)
	if err != nil {
		return "", err
	}
	sum := sha256.Sum256(b)
	return hex.EncodeToString(sum[:]), nil
}

// LockOf builds the lock of claims for domains: domains sorted and deduplicated, claims sorted by
// domain then id, the hash over them.
func LockOf(domains []string, claims []Claim) (*Lock, error) {
	ds := append([]string(nil), domains...)
	sort.Strings(ds)
	uniq := ds[:0]
	for i, d := range ds {
		if i == 0 || d != ds[i-1] {
			uniq = append(uniq, d)
		}
	}
	cs := append([]Claim{}, claims...)
	sort.SliceStable(cs, func(i, j int) bool {
		if cs[i].Domain != cs[j].Domain {
			return cs[i].Domain < cs[j].Domain
		}
		return cs[i].ID < cs[j].ID
	})
	raws := make([]json.RawMessage, len(cs))
	for i := range cs {
		b, err := json.Marshal(cs[i])
		if err != nil {
			return nil, err
		}
		raws[i] = b
	}
	sum, err := HashClaims(raws)
	if err != nil {
		return nil, err
	}
	return &Lock{Schema: 1, Source: "tangent", Domains: uniq, SHA256: sum, Claims: cs}, nil
}

// MarshalLock is the lock as committed: indented two spaces (diffable), no HTML escaping, a final
// newline. Formatting does not change the hash (it is taken over the canonical form).
func MarshalLock(l *Lock) ([]byte, error) {
	var buf bytes.Buffer
	enc := json.NewEncoder(&buf)
	enc.SetEscapeHTML(false)
	enc.SetIndent("", "  ")
	if err := enc.Encode(l); err != nil {
		return nil, err
	}
	return buf.Bytes(), nil
}

// ErrBadInput marks an input the checker refuses (exit 2): unreadable, off-schema, or a lock whose
// hash does not match its claims.
type ErrBadInput struct{ Msg string }

func (e ErrBadInput) Error() string { return e.Msg }

func bad(format string, a ...any) error { return ErrBadInput{fmt.Sprintf(format, a...)} }

// ParseLock reads a lock, recomputes its hash from the claims AS WRITTEN and refuses a mismatch
// (a hand-edited lock), then parses every claim strictly (unknown fields, a bad form or a bad id
// are refused too).
func ParseLock(b []byte) (*Lock, error) {
	var raw struct {
		Schema  int               `json:"schema"`
		Source  string            `json:"source"`
		Domains []string          `json:"domains"`
		SHA256  string            `json:"sha256"`
		Claims  []json.RawMessage `json:"claims"`
	}
	if err := strictDecode(b, &raw); err != nil {
		return nil, bad("lock: %v", err)
	}
	if raw.Schema != 1 {
		return nil, bad("lock: schema is %d, want 1", raw.Schema)
	}
	if raw.Source != "tangent" {
		return nil, bad("lock: source is %q, want \"tangent\"", raw.Source)
	}
	for i, d := range raw.Domains {
		if !NameRE.MatchString(d) {
			return nil, bad("lock: domains[%d] %q is not a domain", i, d)
		}
	}
	sum, err := HashClaims(raw.Claims)
	if err != nil {
		return nil, bad("lock: %v", err)
	}
	if sum != raw.SHA256 {
		return nil, bad("lock: sha256 is %s but the claims hash to %s: the lock was edited by hand; re-pull it with tangent-ground pull", raw.SHA256, sum)
	}
	l := &Lock{Schema: 1, Source: raw.Source, Domains: raw.Domains, SHA256: sum}
	inDomain := map[string]bool{}
	for _, d := range raw.Domains {
		inDomain[d] = true
	}
	seen := map[string]bool{}
	for i, rc := range raw.Claims {
		var c Claim
		if err := strictDecode(rc, &c); err != nil {
			return nil, bad("lock: claims[%d]: %v", i, err)
		}
		if !NameRE.MatchString(c.Domain) || !NameRE.MatchString(c.ID) || !kinds[c.Kind] {
			return nil, bad("lock: claims[%d]: bad domain, id or kind", i)
		}
		if !inDomain[c.Domain] {
			return nil, bad("lock: claims[%d] %s: domain not in the lock's domains", i, c.FullID())
		}
		if seen[c.FullID()] {
			return nil, bad("lock: claim %s appears twice", c.FullID())
		}
		seen[c.FullID()] = true
		if c.Form != nil {
			fb, _ := json.Marshal(c.Form)
			if _, err := ParseForm(fb); err != nil {
				return nil, bad("lock: claim %s: %v", c.FullID(), err)
			}
		}
		if c.Options, err = renorm(c.Options); err != nil {
			return nil, bad("lock: claim %s: options: %v", c.FullID(), err)
		}
		if c.Form, err = renorm(c.Form); err != nil {
			return nil, bad("lock: claim %s: form: %v", c.FullID(), err)
		}
		l.Claims = append(l.Claims, c)
	}
	if l.Claims == nil {
		l.Claims = []Claim{}
	}
	return l, nil
}

func renorm(v any) (any, error) {
	if v == nil {
		return nil, nil
	}
	b, err := json.Marshal(v)
	if err != nil {
		return nil, err
	}
	var out any
	err = decodeNumbers(b, &out)
	return out, err
}

// strictDecode decodes exactly one JSON value, refusing unknown fields and trailing data.
func strictDecode(b []byte, out any) error {
	dec := json.NewDecoder(bytes.NewReader(b))
	dec.DisallowUnknownFields()
	dec.UseNumber()
	if err := dec.Decode(out); err != nil {
		return err
	}
	if dec.More() {
		return errors.New("trailing data after the JSON value")
	}
	return nil
}
