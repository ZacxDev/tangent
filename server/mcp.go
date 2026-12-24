package main

// The MCP server: a READ-ONLY view of Tangent's study material and the legacy owner's "Ask About It"
// threads, for coding agents ("go grab the key information about this concept").
//
// Transport: MCP Streamable HTTP at /mcp on its own listener (MCP_LISTEN, default :8092), via the
// official Go SDK (github.com/modelcontextprotocol/go-sdk). Stateless mode: every POST is served
// on its own, no Mcp-Session-Id. That is the only mode in which the SDK accepts the newest protocol
// version (2026-07-28), and it still negotiates the older ones (2025-11-25, 2025-06-18, …) for
// clients that ask for them. Nothing here ever calls back into the client.
//
// 🔴 Auth: the listener exists only when MCP_TOKEN is set, and EVERY request on it (not just /mcp)
// needs `Authorization: Bearer <MCP_TOKEN>`; anything else is a 401 before the MCP handler runs.
//
// 🔴 Read-only: no tool writes anything — study material comes from the build-time index
// (tools/export-study.mjs → STUDY_INDEX), conversations from opencode via hub.LoadThread /
// opencodeClient.Messages (both GETs).
//
// 🔴 Conversations belong to ONE user, LEGACY_THREADS_USER (the operator), fixed at startup. No
// tool takes a user: the owner is bound into ownerThreads, and the session read is hub.sid(owner,
// slug) — the same derivation the web app uses — so another user's thread is unreachable. With the
// owner or opencode unset the conversation tools are not registered at all.

import (
	"context"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"net"
	"net/http"
	"os"
	"sort"
	"strings"
	"sync"
	"time"
	"unicode"

	"github.com/modelcontextprotocol/go-sdk/mcp"
)

// ── The study index (tools/export-study.mjs) ────────────────────────────────────────────────────

type studyIndex struct {
	Schema int           `json:"schema"`
	Topics []*studyTopic `json:"topics"`
	bySlug map[string]*studyTopic
}

type studySource struct {
	Label string `json:"label"`
	URL   string `json:"url"`
}

type studyMisconception struct {
	Misconception string `json:"misconception"`
	Option        string `json:"option"`
	Why           string `json:"why"`
}

type studyCheck struct {
	Prompt         string               `json:"prompt"`
	Answer         string               `json:"answer"`
	Why            string               `json:"why"`
	Misconceptions []studyMisconception `json:"misconceptions"`
}

type studyExample struct {
	Title  string          `json:"title"`
	Matrix json.RawMessage `json:"matrix,omitempty"`
	Steps  []string        `json:"steps"`
}

type studyConcept struct {
	ID       string            `json:"id"`
	Title    string            `json:"title"`
	Takeaway string            `json:"takeaway"`
	Hook     string            `json:"hook"`
	Explain  []string          `json:"explain"`
	Analogy  string            `json:"analogy,omitempty"`
	Example  *studyExample     `json:"example,omitempty"`
	Checks   []studyCheck      `json:"checks"`
	Sources  []studySource     `json:"sources"`
	Trails   []json.RawMessage `json:"trails,omitempty"` // optional; shape owned by the lesson schema
	Terms    []string          `json:"terms,omitempty"`  // glossary keys the concept's text uses (exporter, from the [[markers]])
}

type studyTopic struct {
	Slug        string         `json:"slug"`
	Title       string         `json:"title"`
	LessonTitle string         `json:"lessonTitle"`
	Category    string         `json:"category"`
	Collections []string       `json:"collections"`
	Related     []string       `json:"related"`
	Lede        string         `json:"lede"`
	Recap       string         `json:"recap"`
	Concepts    []studyConcept `json:"concepts"`
	Transfer    *struct {
		Intro  string       `json:"intro"`
		Checks []studyCheck `json:"checks"`
	} `json:"transfer,omitempty"`
	Glossary json.RawMessage `json:"glossary,omitempty"` // optional; shape owned by the lesson schema
	Report   string          `json:"report"`

	terms []glossTerm // Glossary, read tolerantly
}

// glossTerm is one glossary entry, read from whatever shape the lessons use: a list of objects
// ({term|name|title|word, def|definition|meaning|text}) or a {term: definition} map.
type glossTerm struct {
	key    string // glossary key ([[display|key]]); not serialised
	Term   string `json:"term"`
	Def    string `json:"def,omitempty"`
	Source string `json:"source,omitempty"` // URL of the definition's source (lesson schema: source: {label, url})
}

// glossSource reads a glossary entry's source URL: {source: {url}} (the lesson schema) or a bare string.
func glossSource(m map[string]any) string {
	switch s := m["source"].(type) {
	case string:
		return s
	case map[string]any:
		return firstString(s, "url", "href")
	}
	return ""
}

func firstString(m map[string]any, keys ...string) string {
	for _, k := range keys {
		if s, ok := m[k].(string); ok && strings.TrimSpace(s) != "" {
			return s
		}
	}
	return ""
}

func parseGlossary(raw json.RawMessage) []glossTerm {
	if len(raw) == 0 {
		return nil
	}
	var v any
	if json.Unmarshal(raw, &v) != nil {
		return nil
	}
	defKeys := []string{"def", "definition", "meaning", "text", "description", "desc"}
	var out []glossTerm
	switch g := v.(type) {
	case []any:
		for _, e := range g {
			if m, ok := e.(map[string]any); ok {
				if t := firstString(m, "term", "name", "title", "word"); t != "" {
					out = append(out, glossTerm{key: firstString(m, "key", "id"), Term: t, Def: firstString(m, defKeys...), Source: glossSource(m)})
				}
			}
		}
	case map[string]any:
		for k, e := range g {
			switch d := e.(type) {
			case string:
				out = append(out, glossTerm{key: k, Term: k, Def: d})
			case map[string]any:
				// The lesson schema is {key: {term, def, source}}: show the display term, not the key.
				t := firstString(d, "term", "name", "title", "word")
				if t == "" {
					t = k
				}
				out = append(out, glossTerm{key: k, Term: t, Def: firstString(d, defKeys...), Source: glossSource(d)})
			}
		}
		sort.Slice(out, func(i, j int) bool { return out[i].Term < out[j].Term })
	}
	return out
}

// trailText reads a trail's question and answer ({q, a}, or {question, answer}).
func trailText(raw json.RawMessage) (id, q, a string) {
	var m map[string]any
	if json.Unmarshal(raw, &m) != nil {
		return "", "", ""
	}
	return firstString(m, "id"), firstString(m, "q", "question"), firstString(m, "a", "answer")
}

func loadStudyIndex(path string) (*studyIndex, error) {
	b, err := os.ReadFile(path)
	if err != nil {
		return nil, err
	}
	return parseStudyIndex(b)
}

func parseStudyIndex(b []byte) (*studyIndex, error) {
	var idx studyIndex
	if err := json.Unmarshal(b, &idx); err != nil {
		return nil, fmt.Errorf("study index: %w", err)
	}
	if idx.Schema != 1 {
		return nil, fmt.Errorf("study index: schema %d, this server reads 1", idx.Schema)
	}
	if len(idx.Topics) == 0 {
		return nil, errors.New("study index: no topics")
	}
	idx.bySlug = map[string]*studyTopic{}
	for _, t := range idx.Topics {
		if t.Slug == "" || idx.bySlug[t.Slug] != nil {
			return nil, fmt.Errorf("study index: missing or duplicate slug %q", t.Slug)
		}
		t.terms = parseGlossary(t.Glossary)
		idx.bySlug[t.Slug] = t
	}
	return &idx, nil
}

// ── Matching and search ─────────────────────────────────────────────────────────────────────────

var stopwords = map[string]bool{"the": true, "a": true, "an": true, "of": true, "and": true, "or": true, "to": true, "in": true, "on": true, "is": true, "how": true, "what": true, "why": true, "for": true, "with": true, "it": true, "its": true, "do": true, "does": true, "are": true, "be": true, "by": true, "as": true, "at": true, "about": true}

func words(s string) []string {
	return strings.FieldsFunc(strings.ToLower(s), func(r rune) bool { return !unicode.IsLetter(r) && !unicode.IsDigit(r) })
}

func queryTokens(q string) []string {
	var out []string
	seen := map[string]bool{}
	for _, w := range words(q) {
		if len(w) < 2 || stopwords[w] || seen[w] {
			continue
		}
		seen[w] = true
		out = append(out, w)
	}
	return out
}

// norm is a title/slug reduced for comparison: "The evolution of tools" == "evolution-of-tools".
func norm(s string) string {
	ws := words(s)
	if len(ws) > 0 && ws[0] == "the" {
		ws = ws[1:]
	}
	return strings.Join(ws, " ")
}

// tokenHit: a query token matches a word exactly, or as a prefix of 4+ letters ("smelt" ~ "smelting").
func tokenHit(tok string, ws map[string]bool) bool {
	if ws[tok] {
		return true
	}
	stem := tok
	if len(stem) > 5 {
		stem = stem[:len(stem)-3] // smelting -> smel… so "smelt"/"smelted" also match
	}
	if len(stem) < 4 {
		return false
	}
	for w := range ws {
		if strings.HasPrefix(w, stem) {
			return true
		}
	}
	return false
}

func wordSet(s string) map[string]bool {
	m := map[string]bool{}
	for _, w := range words(s) {
		m[w] = true
	}
	return m
}

// overlap scores how many of the query's tokens a text contains.
func overlap(toks []string, text string) int {
	ws := wordSet(text)
	n := 0
	for _, t := range toks {
		if tokenHit(t, ws) {
			n++
		}
	}
	return n
}

// findTopic accepts a slug or a (fuzzy) title. Unknown: an error naming the closest topics.
func (idx *studyIndex) findTopic(q string) (*studyTopic, error) {
	q = strings.TrimSpace(q)
	if t := idx.bySlug[strings.ToLower(q)]; t != nil {
		return t, nil
	}
	n := norm(q)
	var sub []*studyTopic
	for _, t := range idx.Topics {
		if n != "" && (norm(t.Slug) == n || norm(t.Title) == n || norm(t.LessonTitle) == n) {
			return t, nil
		}
		if n != "" && (strings.Contains(norm(t.Title), n) || strings.Contains(norm(t.Slug), n) || strings.Contains(norm(t.LessonTitle), n)) {
			sub = append(sub, t)
		}
	}
	if len(sub) == 1 {
		return sub[0], nil
	}
	return nil, fmt.Errorf("unknown topic %q. Close matches: %s. Call list_topics for all topics", q, idx.closest(q, sub))
}

func (idx *studyIndex) closest(q string, prefer []*studyTopic) string {
	toks := queryTokens(q)
	type scored struct {
		t *studyTopic
		s int
	}
	var c []scored
	for _, t := range idx.Topics {
		s := 3*overlap(toks, t.Title+" "+t.LessonTitle+" "+strings.ReplaceAll(t.Slug, "-", " ")) + overlap(toks, t.Recap)
		for _, p := range prefer {
			if p == t {
				s += 10
			}
		}
		if s > 0 {
			c = append(c, scored{t, s})
		}
	}
	sort.SliceStable(c, func(i, j int) bool { return c[i].s > c[j].s })
	var out []string
	for i := 0; i < len(c) && i < 5; i++ {
		out = append(out, fmt.Sprintf("%s (%s)", c[i].t.Slug, c[i].t.Title))
	}
	if len(out) == 0 {
		return "none"
	}
	return strings.Join(out, ", ")
}

func (t *studyTopic) findConcept(q string) (*studyConcept, error) {
	q = strings.TrimSpace(q)
	n := norm(q)
	var sub []*studyConcept
	for i := range t.Concepts {
		c := &t.Concepts[i]
		if strings.EqualFold(c.ID, q) || (n != "" && norm(c.Title) == n) {
			return c, nil
		}
		if n != "" && strings.Contains(norm(c.Title), n) {
			sub = append(sub, c)
		}
	}
	if len(sub) == 1 {
		return sub[0], nil
	}
	var have []string
	for _, c := range t.Concepts {
		have = append(have, fmt.Sprintf("%s (%s)", c.ID, c.Title))
	}
	return nil, fmt.Errorf("unknown concept %q in topic %s. Its concepts: %s", q, t.Slug, strings.Join(have, ", "))
}

type searchHit struct {
	Topic   string  `json:"topic"`
	Concept string  `json:"concept,omitempty"`
	Kind    string  `json:"kind"` // topic | concept | glossary | trail
	Title   string  `json:"title"`
	Snippet string  `json:"snippet"`
	Score   float64 `json:"score"`
}

type searchField struct {
	text   string
	weight float64
}

// snippet is the sentence of text that best matches the query, trimmed.
func snippet(toks []string, texts ...string) string {
	best, bestN := "", -1
	for _, text := range texts {
		for _, s := range splitSentences(text) {
			if n := overlap(toks, s); n > bestN {
				best, bestN = s, n
			}
		}
	}
	return trimTo(best, 240)
}

func splitSentences(text string) []string {
	var out []string
	start := 0
	for i := 0; i < len(text); i++ {
		if (text[i] == '.' || text[i] == '?' || text[i] == '!') && (i+1 == len(text) || text[i+1] == ' ') {
			out = append(out, strings.TrimSpace(text[start:i+1]))
			start = i + 1
		}
	}
	if rest := strings.TrimSpace(text[start:]); rest != "" {
		out = append(out, rest)
	}
	return out
}

// search scores every unit (a topic, a concept, a glossary term, a trail) by weighted token overlap
// plus a bonus when the whole query appears verbatim. Deterministic; ties keep index order.
func (idx *studyIndex) search(query string, limit int) []searchHit {
	toks := queryTokens(query)
	if len(toks) == 0 {
		return []searchHit{}
	}
	phrase := strings.ToLower(strings.TrimSpace(query))
	score := func(fields []searchField) float64 {
		s := 0.0
		matched := map[string]bool{}
		for _, f := range fields {
			ws := wordSet(f.text)
			for _, t := range toks {
				if tokenHit(t, ws) {
					s += f.weight
					matched[t] = true
				}
			}
			if len(toks) > 1 && strings.Contains(strings.ToLower(f.text), phrase) {
				s += f.weight
			}
		}
		// Reward covering more of the query over repeating one word.
		return s * float64(len(matched)) / float64(len(toks))
	}
	hits := []searchHit{}
	for _, t := range idx.Topics {
		if s := score([]searchField{{t.Title + " " + t.LessonTitle, 5}, {t.Recap, 2}, {t.Lede, 1}}); s > 0 {
			hits = append(hits, searchHit{Topic: t.Slug, Kind: "topic", Title: t.Title, Snippet: snippet(toks, t.Recap, t.Lede), Score: s})
		}
		for _, c := range t.Concepts {
			body := strings.Join(c.Explain, " ")
			fields := []searchField{{c.Title, 4}, {c.Takeaway, 3}, {body, 1.5}, {c.Hook, 1}}
			if c.Example != nil {
				fields = append(fields, searchField{c.Example.Title + " " + strings.Join(c.Example.Steps, " "), 1})
			}
			if s := score(fields); s > 0 {
				hits = append(hits, searchHit{Topic: t.Slug, Concept: c.ID, Kind: "concept", Title: c.Title, Snippet: snippet(toks, c.Takeaway, body), Score: s})
			}
			for _, raw := range c.Trails {
				id, q, a := trailText(raw)
				if s := score([]searchField{{q, 2.5}, {a, 1}}); s > 0 {
					hits = append(hits, searchHit{Topic: t.Slug, Concept: c.ID, Kind: "trail", Title: firstNonEmpty(q, id), Snippet: snippet(toks, a), Score: s})
				}
			}
		}
		for _, g := range t.terms {
			if s := score([]searchField{{g.Term, 4}, {g.Def, 1}}); s > 0 {
				hits = append(hits, searchHit{Topic: t.Slug, Kind: "glossary", Title: g.Term, Snippet: trimTo(g.Def, 240), Score: s})
			}
		}
	}
	sort.SliceStable(hits, func(i, j int) bool { return hits[i].Score > hits[j].Score })
	if len(hits) > limit {
		hits = hits[:limit]
	}
	for i := range hits {
		hits[i].Score = float64(int(hits[i].Score*10+0.5)) / 10
	}
	return hits
}

func firstNonEmpty(s ...string) string {
	for _, x := range s {
		if x != "" {
			return x
		}
	}
	return ""
}

// ── Conversations ───────────────────────────────────────────────────────────────────────────────

// conversations reads ONE user's threads. The user is fixed when it is built; no method takes one.
type conversations interface {
	Thread(ctx context.Context, slug string) (Thread, error)
	Summary(ctx context.Context, slug string) (turns int, last time.Time, err error)
}

// ownerThreads is conversations over the hub for the legacy owner.
type ownerThreads struct {
	h     *hub
	owner string
}

func (o ownerThreads) key(slug string) topicKey { return topicKey{User: o.owner, Slug: slug} }

func (o ownerThreads) Thread(ctx context.Context, slug string) (Thread, error) {
	return o.h.LoadThread(ctx, o.key(slug))
}

func (o ownerThreads) Summary(ctx context.Context, slug string) (int, time.Time, error) {
	msgs, err := o.h.oc.Messages(ctx, o.h.sid(o.key(slug)), threadWindow)
	if err != nil {
		return 0, time.Time{}, err
	}
	n, last := 0, 0.0
	for _, m := range msgs {
		if m.Type == "user" {
			n++
		}
		if m.Time.Created > last {
			last = m.Time.Created
		}
	}
	return n, ocTime(last), nil
}

// ocTime: opencode's message times are Unix milliseconds (seconds accepted too).
func ocTime(v float64) time.Time {
	switch {
	case v <= 0:
		return time.Time{}
	case v > 1e12:
		return time.UnixMilli(int64(v)).UTC()
	default:
		return time.Unix(int64(v), 0).UTC()
	}
}

// ── The MCP server ──────────────────────────────────────────────────────────────────────────────

const mcpInstructions = `Tangent is the operator's private learning app: short lessons on ideas (game theory, metallurgy, habits, …), each with a cited research report, and the operator's own "Ask About It" Q&A threads.
Use it to pull the key information about a concept and apply it to the problem at hand. Typical flow: search (or list_topics) → get_concept → get_report only if you need the full cited detail. get_conversation shows what the operator already asked and was told about a topic. Everything is read-only.`

func compact(v any) *mcp.CallToolResult {
	b, _ := json.Marshal(v)
	return &mcp.CallToolResult{Content: []mcp.Content{&mcp.TextContent{Text: string(b)}}}
}

func textResult(s string) *mcp.CallToolResult {
	return &mcp.CallToolResult{Content: []mcp.Content{&mcp.TextContent{Text: s}}}
}

type listTopicsIn struct{}

type topicSummary struct {
	Slug        string   `json:"slug"`
	Title       string   `json:"title"`
	Category    string   `json:"category"`
	Collections []string `json:"collections,omitempty"`
	Summary     string   `json:"summary"`
	Concepts    []string `json:"concepts"`
}

type searchIn struct {
	Query string `json:"query" jsonschema:"words to look for, e.g. 'smelting' or 'commitment devices'"`
	Limit int    `json:"limit,omitempty" jsonschema:"max hits, default 10, at most 50"`
}

type getConceptIn struct {
	Topic   string `json:"topic" jsonschema:"topic slug (e.g. history-of-metallurgy) or its title"`
	Concept string `json:"concept,omitempty" jsonschema:"concept id (e.g. hm-scale) or title; omit for a summary of every concept in the topic"`
}

type topicIn struct {
	Topic string `json:"topic" jsonschema:"topic slug or title"`
}

type getConversationIn struct {
	Topic string `json:"topic" jsonschema:"topic slug or title"`
	Limit int    `json:"limit,omitempty" jsonschema:"how many of the most recent turns, default 20, at most 200"`
}

type conceptBundle struct {
	Topic          string               `json:"topic"`
	TopicTitle     string               `json:"topicTitle"`
	ID             string               `json:"id"`
	Title          string               `json:"title"`
	Takeaway       string               `json:"takeaway"`
	Explanation    []string             `json:"explanation"`
	Analogy        string               `json:"analogy,omitempty"`
	Example        *studyExample        `json:"example,omitempty"`
	Misconceptions []studyMisconception `json:"misconceptions"`
	Checks         []checkBrief         `json:"checks"`
	Transfer       *transferBrief       `json:"transfer,omitempty"`
	Glossary       []glossTerm          `json:"glossary,omitempty"`
	Trails         []json.RawMessage    `json:"trails,omitempty"`
	Sources        []studySource        `json:"sources"`
}

type checkBrief struct {
	Q   string `json:"q"`
	A   string `json:"a"`
	Why string `json:"why"`
}

type transferBrief struct {
	Intro string `json:"intro"`
	Q     string `json:"q"`
	A     string `json:"a"`
	Why   string `json:"why"`
}

// termsUsed: the topic's glossary entries whose term appears in the given text.
// termsByKey: the glossary entries a concept's [[markers]] name, in glossary order.
func termsByKey(terms []glossTerm, keys []string) []glossTerm {
	want := make(map[string]bool, len(keys))
	for _, k := range keys {
		want[k] = true
	}
	var out []glossTerm
	for _, g := range terms {
		if g.key != "" && want[g.key] {
			out = append(out, g)
		}
	}
	return out
}

func termsUsed(terms []glossTerm, text string) []glossTerm {
	low := strings.ToLower(text)
	var out []glossTerm
	for _, g := range terms {
		if g.Term != "" && strings.Contains(low, strings.ToLower(g.Term)) {
			out = append(out, g)
		}
	}
	return out
}

func bundle(t *studyTopic, c *studyConcept) conceptBundle {
	b := conceptBundle{Topic: t.Slug, TopicTitle: t.Title, ID: c.ID, Title: c.Title, Takeaway: c.Takeaway, Explanation: c.Explain, Analogy: c.Analogy, Example: c.Example, Trails: c.Trails, Sources: c.Sources, Misconceptions: []studyMisconception{}, Checks: []checkBrief{}}
	if b.Sources == nil {
		b.Sources = []studySource{}
	}
	for _, ch := range c.Checks {
		b.Checks = append(b.Checks, checkBrief{Q: ch.Prompt, A: ch.Answer, Why: ch.Why})
		b.Misconceptions = append(b.Misconceptions, ch.Misconceptions...)
	}
	// The transfer question belongs to the whole lesson; it rides along with the last concept,
	// whose ideas it applies to a new case.
	if t.Transfer != nil && len(t.Transfer.Checks) > 0 && len(t.Concepts) > 0 && t.Concepts[len(t.Concepts)-1].ID == c.ID {
		tc := t.Transfer.Checks[0]
		b.Transfer = &transferBrief{Intro: t.Transfer.Intro, Q: tc.Prompt, A: tc.Answer, Why: tc.Why}
	}
	text := strings.Join(append(append([]string{c.Title, c.Takeaway, c.Hook, c.Analogy}, c.Explain...), exampleSteps(c)...), " ")
	if len(c.Terms) > 0 {
		b.Glossary = termsByKey(t.terms, c.Terms)
	} else {
		b.Glossary = termsUsed(t.terms, text)
	}
	return b
}

func exampleSteps(c *studyConcept) []string {
	if c.Example == nil {
		return nil
	}
	return c.Example.Steps
}

type topicBundle struct {
	Topic       string          `json:"topic"`
	Title       string          `json:"title"`
	Category    string          `json:"category"`
	Summary     string          `json:"summary"`
	Related     []string        `json:"related,omitempty"`
	Concepts    []conceptDigest `json:"concepts"`
	Transfer    *transferBrief  `json:"transfer,omitempty"`
	Glossary    []glossTerm     `json:"glossary,omitempty"`
	Report      string          `json:"report"`
	NextActions string          `json:"next"`
}

type conceptDigest struct {
	ID             string   `json:"id"`
	Title          string   `json:"title"`
	Takeaway       string   `json:"takeaway"`
	Explanation    string   `json:"explanation"`
	Misconceptions []string `json:"misconceptions"`
	Sources        []string `json:"sources"`
	Trails         int      `json:"trails,omitempty"`
}

func topicDigest(t *studyTopic) topicBundle {
	b := topicBundle{Topic: t.Slug, Title: t.Title, Category: t.Category, Summary: t.Recap, Related: t.Related, Glossary: t.terms, Concepts: []conceptDigest{},
		Report:      fmt.Sprintf("get_report(%q): the full cited report (%d words)", t.Slug, len(strings.Fields(t.Report))),
		NextActions: "get_concept with a concept id for the worked example, checks, trails and full sources"}
	for _, c := range t.Concepts {
		d := conceptDigest{ID: c.ID, Title: c.Title, Takeaway: c.Takeaway, Explanation: strings.Join(c.Explain, " "), Misconceptions: []string{}, Sources: []string{}, Trails: len(c.Trails)}
		for _, ch := range c.Checks {
			for _, m := range ch.Misconceptions {
				if m.Misconception != "" {
					d.Misconceptions = append(d.Misconceptions, m.Misconception)
				}
			}
		}
		for _, s := range c.Sources {
			d.Sources = append(d.Sources, s.URL)
		}
		b.Concepts = append(b.Concepts, d)
	}
	if t.Transfer != nil && len(t.Transfer.Checks) > 0 {
		tc := t.Transfer.Checks[0]
		b.Transfer = &transferBrief{Intro: t.Transfer.Intro, Q: tc.Prompt, A: tc.Answer, Why: tc.Why}
	}
	return b
}

type convTurn struct {
	Question  string   `json:"q"`
	Highlight string   `json:"highlight,omitempty"`
	Step      string   `json:"step,omitempty"`
	Answer    string   `json:"a"`
	Sources   []string `json:"sources,omitempty"`
	Error     string   `json:"error,omitempty"`
}

type convSummary struct {
	Topic        string `json:"topic"`
	Title        string `json:"title"`
	Turns        int    `json:"turns"`
	LastActivity string `json:"lastActivity,omitempty"`
}

// newMCPServer builds the server and its tools. conv == nil: no conversation tools.
func newMCPServer(idx *studyIndex, conv conversations) *mcp.Server {
	s := mcp.NewServer(&mcp.Implementation{Name: "tangent", Title: "Tangent study notes", Version: "1"}, &mcp.ServerOptions{
		Instructions: mcpInstructions,
		Capabilities: &mcp.ServerCapabilities{Tools: &mcp.ToolCapabilities{}},
	})
	closedWorld := false
	ro := &mcp.ToolAnnotations{ReadOnlyHint: true, IdempotentHint: true, OpenWorldHint: &closedWorld}

	mcp.AddTool(s, &mcp.Tool{Name: "list_topics", Annotations: ro,
		Description: "List every topic in Tangent (the operator's study library): slug, title, category, a one-sentence summary and the titles of its concepts. Call this to see what is covered before get_concept, or use search for a specific idea."},
		func(ctx context.Context, _ *mcp.CallToolRequest, _ listTopicsIn) (*mcp.CallToolResult, any, error) {
			out := make([]topicSummary, 0, len(idx.Topics))
			for _, t := range idx.Topics {
				ts := topicSummary{Slug: t.Slug, Title: t.Title, Category: t.Category, Collections: t.Collections, Summary: t.Recap, Concepts: []string{}}
				for _, c := range t.Concepts {
					ts.Concepts = append(ts.Concepts, c.ID+": "+c.Title)
				}
				out = append(out, ts)
			}
			return compact(out), nil, nil
		})

	mcp.AddTool(s, &mcp.Tool{Name: "search", Annotations: ro,
		Description: "Find where an idea is covered across all lessons: matches topic titles, concept titles, takeaways and explanations, glossary terms and follow-up trail questions. Returns ranked hits with topic slug, concept id and a snippet; pass them to get_concept."},
		func(ctx context.Context, _ *mcp.CallToolRequest, in searchIn) (*mcp.CallToolResult, any, error) {
			if strings.TrimSpace(in.Query) == "" {
				return nil, nil, errors.New("query is empty")
			}
			limit := in.Limit
			if limit <= 0 {
				limit = 10
			}
			if limit > 50 {
				limit = 50
			}
			return compact(map[string]any{"query": in.Query, "hits": idx.search(in.Query, limit)}), nil, nil
		})

	mcp.AddTool(s, &mcp.Tool{Name: "get_concept", Annotations: ro,
		Description: "Get the key information about one concept, ready to apply to a problem: takeaway, explanation, worked example, common misconceptions (and why they are wrong), check questions, the transfer question, glossary terms used, follow-up trails and source URLs. Omit `concept` for a digest of every concept in the topic. `topic` takes a slug or title; `concept` an id or title."},
		func(ctx context.Context, _ *mcp.CallToolRequest, in getConceptIn) (*mcp.CallToolResult, any, error) {
			t, err := idx.findTopic(in.Topic)
			if err != nil {
				return nil, nil, err
			}
			if strings.TrimSpace(in.Concept) == "" {
				return compact(topicDigest(t)), nil, nil
			}
			c, err := t.findConcept(in.Concept)
			if err != nil {
				return nil, nil, err
			}
			return compact(bundle(t, c)), nil, nil
		})

	mcp.AddTool(s, &mcp.Tool{Name: "get_report", Annotations: ro,
		Description: "Get a topic's full research report as markdown, with inline citations (links to papers and sources). Long (often 2,000+ words): use get_concept first and fetch the report only when you need the detailed evidence or a citation."},
		func(ctx context.Context, _ *mcp.CallToolRequest, in topicIn) (*mcp.CallToolResult, any, error) {
			t, err := idx.findTopic(in.Topic)
			if err != nil {
				return nil, nil, err
			}
			if t.Report == "" {
				return nil, nil, fmt.Errorf("topic %s has no report", t.Slug)
			}
			return textResult(t.Report), nil, nil
		})

	if conv == nil {
		return s
	}

	mcp.AddTool(s, &mcp.Tool{Name: "list_conversations", Annotations: ro,
		Description: "List the topics where the operator has asked questions in the lesson sidebar (\"Ask About It\"), with the number of Q&A turns and the last activity time. Use get_conversation to read one."},
		func(ctx context.Context, _ *mcp.CallToolRequest, _ listTopicsIn) (*mcp.CallToolResult, any, error) {
			type res struct {
				s   convSummary
				err error
			}
			results := make([]res, len(idx.Topics))
			var wg sync.WaitGroup
			sem := make(chan struct{}, 8)
			for i, t := range idx.Topics {
				wg.Add(1)
				go func(i int, t *studyTopic) {
					defer wg.Done()
					sem <- struct{}{}
					defer func() { <-sem }()
					cctx, cancel := context.WithTimeout(ctx, 15*time.Second)
					defer cancel()
					n, last, err := conv.Summary(cctx, t.Slug)
					results[i] = res{convSummary{Topic: t.Slug, Title: t.Title, Turns: n}, err}
					if !last.IsZero() {
						results[i].s.LastActivity = last.Format(time.RFC3339)
					}
				}(i, t)
			}
			wg.Wait()
			// One topic's error must not hide every other thread: skip it (logged), and fail only
			// when no topic could be read at all (the agent is down).
			out := []convSummary{}
			failed := 0
			for _, r := range results {
				if r.err != nil {
					failed++
					log.Printf("mcp list_conversations %s: %v", r.s.Topic, r.err)
					continue
				}
				if r.s.Turns > 0 {
					out = append(out, r.s)
				}
			}
			if failed > 0 && failed == len(results) {
				return nil, nil, errors.New("could not read the conversations right now (the chat agent is unreachable)")
			}
			sort.SliceStable(out, func(i, j int) bool { return out[i].LastActivity > out[j].LastActivity })
			return compact(out), nil, nil
		})

	mcp.AddTool(s, &mcp.Tool{Name: "get_conversation", Annotations: ro,
		Description: "Read the operator's sidebar Q&A on one topic: each question (with the lesson text they highlighted and the lesson step they were on), the answer they got, and the web sources the answer used. Most recent last. Shows what they already explored and how it was explained to them."},
		func(ctx context.Context, _ *mcp.CallToolRequest, in getConversationIn) (*mcp.CallToolResult, any, error) {
			t, err := idx.findTopic(in.Topic)
			if err != nil {
				return nil, nil, err
			}
			limit := in.Limit
			if limit <= 0 {
				limit = 20
			}
			if limit > threadWindow {
				limit = threadWindow
			}
			cctx, cancel := context.WithTimeout(ctx, 15*time.Second)
			defer cancel()
			th, err := conv.Thread(cctx, t.Slug)
			if err != nil {
				return nil, nil, errors.New("could not read the conversation right now (the chat agent is unreachable)")
			}
			turns := th.Turns
			total := len(turns)
			if len(turns) > limit {
				turns = turns[len(turns)-limit:]
			}
			out := make([]convTurn, 0, len(turns))
			for _, tt := range turns {
				out = append(out, convTurn{Question: tt.Question, Highlight: tt.Highlight, Step: tt.StepLabel, Answer: tt.Answer, Sources: tt.Sources, Error: tt.Error})
			}
			body := map[string]any{"topic": t.Slug, "title": t.Title, "total": total, "turns": out}
			if th.Pending != nil {
				body["pending"] = th.Pending.Question
			}
			return compact(body), nil, nil
		})
	return s
}

// requireBearer is the MCP listener's only door: a 401 unless the request carries the token.
// Both sides are hashed first so the comparison is constant-time in the token's length too.
func requireBearer(token string, next http.Handler) http.Handler {
	want := sha256.Sum256([]byte(token))
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		got, ok := strings.CutPrefix(r.Header.Get("Authorization"), "Bearer ")
		sum := sha256.Sum256([]byte(got))
		if !ok || token == "" || subtle.ConstantTimeCompare(sum[:], want[:]) != 1 {
			w.Header().Set("WWW-Authenticate", `Bearer realm="tangent-mcp"`)
			writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
			return
		}
		next.ServeHTTP(w, r)
	})
}

const mcpMinToken = 16

// mcpServerFor is the MCP listener, or nil when MCP_TOKEN is unset (disabled: no port opened).
// Conversation tools need both opencode (h) and the legacy owner; without either they are omitted.
func mcpServerFor(cfg config, h *hub) (*http.Server, error) {
	if cfg.MCPToken == "" {
		return nil, nil
	}
	if len(cfg.MCPToken) < mcpMinToken {
		return nil, fmt.Errorf("MCP_TOKEN must be at least %d characters", mcpMinToken)
	}
	if _, _, err := net.SplitHostPort(cfg.MCPListen); err != nil {
		return nil, fmt.Errorf("MCP_LISTEN %q must be host:port: %v", cfg.MCPListen, err)
	}
	for _, other := range []struct{ name, addr string }{{"LISTEN", cfg.Listen}, {"LLM_LISTEN", cfg.LLMListen}} {
		if other.addr != "" && listenAddrsCollide(cfg.MCPListen, other.addr) {
			return nil, fmt.Errorf("MCP_LISTEN %q must be its own address (it collides with %s %q)", cfg.MCPListen, other.name, other.addr)
		}
	}
	idx, err := loadStudyIndex(cfg.StudyIndex)
	if err != nil {
		return nil, fmt.Errorf("STUDY_INDEX: %w", err)
	}
	var conv conversations
	switch {
	case h == nil:
		log.Printf("MCP: OPENCODE_URL unset, conversation tools disabled")
	case cfg.LegacyThreadsUser == "":
		log.Printf("MCP: LEGACY_THREADS_USER unset, conversation tools disabled")
	default:
		conv = ownerThreads{h: h, owner: cfg.LegacyThreadsUser}
	}
	log.Printf("MCP: %d topics from %s; conversations %v", len(idx.Topics), cfg.StudyIndex, conv != nil)
	return &http.Server{Addr: cfg.MCPListen, Handler: mcpHandler(cfg.MCPToken, newMCPServer(idx, conv)), ReadHeaderTimeout: 10 * time.Second,
		// Bounds slow or idle clients (they still need the token): a request has 30s to arrive, a
		// response 60s (get_conversation's own opencode call is capped at 15s), an idle conn 120s.
		ReadTimeout: 30 * time.Second, WriteTimeout: 60 * time.Second, IdleTimeout: 120 * time.Second}, nil
}

// mcpHandler is everything served on MCP_LISTEN: /mcp, behind the bearer token.
func mcpHandler(token string, srv *mcp.Server) http.Handler {
	h := mcp.NewStreamableHTTPHandler(func(*http.Request) *mcp.Server { return srv }, &mcp.StreamableHTTPOptions{
		Stateless:    true,
		JSONResponse: true,
	})
	mux := http.NewServeMux()
	mux.Handle("/mcp", h)
	return requireBearer(token, mux)
}
