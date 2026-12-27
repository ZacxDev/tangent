package main

// The operator's PUBLISHED user modules (modules.go) in the MCP server, beside the build-time study
// index. A module is converted to the same studyTopic the exporter (tools/export-study.mjs
// topicRecord / concept) makes of a built-in lesson — module lessons ARE that lesson schema
// (lib/validate-module.mjs LESSON_SCHEMA) — so every tool serves both with one output shape.
//
// 🔴 Modules are read from the database on EVERY call (no cache): they are built and deleted while
// the server runs. Only the legacy owner's (LEGACY_THREADS_USER) published modules are visible —
// GetPublished / ListPublished / PublishedReports all filter owner AND status in SQL. With no
// database or no owner, library.mods is nil and every tool serves the study index alone.
//
// 🔴 A built-in slug always wins: a module whose slug is a study-index slug (a topic or a side
// section lesson) is never listed, searched or served. The register gate already refuses such a
// slug (validate-module.mjs --static-slugs); this keeps the MCP right if one slips through anyway.

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"log"
	"regexp"
	"sort"
	"strings"
)

// moduleCategory / moduleCollection: what modules.js files a module under in the web app.
const (
	moduleCategory   = "Mine"
	moduleCollection = "My modules"
)

// ownerModules is the module store bound to ONE owner. No method takes a user.
type ownerModules struct {
	store *moduleStore
	owner string
}

// library is everything the study tools read: the build-time index, plus the owner's published
// modules when mods is non-nil.
type library struct {
	idx  *studyIndex
	mods *ownerModules
}

// modules is the owner's published modules as topics (built-in slugs and unreadable lessons
// dropped), oldest first. withReports also loads each report (search reads them).
func (l library) modules(ctx context.Context, withReports bool) ([]*studyTopic, error) {
	if l.mods == nil {
		return nil, nil
	}
	list, err := l.mods.store.ListPublished(ctx, l.mods.owner)
	if err != nil {
		return nil, err
	}
	var reports map[string]string
	if withReports {
		if reports, err = l.mods.store.PublishedReports(ctx, l.mods.owner); err != nil {
			return nil, err
		}
	}
	out := make([]*studyTopic, 0, len(list))
	for _, v := range list {
		if l.idx.bySlug[v.Slug] != nil {
			continue // the built-in topic wins
		}
		t, err := moduleTopic(v, reports[v.Slug])
		if err != nil {
			log.Printf("mcp: module %s skipped: %v", v.Slug, err)
			continue
		}
		out = append(out, t)
	}
	return out, nil
}

// modulesOrLog is modules for the tools that still answer without them: a database error is
// logged and the study index is served alone.
func (l library) modulesOrLog(ctx context.Context, tool string, withReports bool) []*studyTopic {
	mods, err := l.modules(ctx, withReports)
	if err != nil {
		log.Printf("mcp %s: modules unreadable, serving built-in topics only: %v", tool, err)
	}
	return mods
}

// exact is the topic or module with exactly this slug (a built-in first), or nil.
func (l library) exact(ctx context.Context, slug string) (*studyTopic, error) {
	if t := l.idx.bySlug[slug]; t != nil {
		return t, nil
	}
	if l.mods == nil || !slugRE.MatchString(slug) {
		return nil, nil
	}
	v, report, err := l.mods.store.GetPublished(ctx, l.mods.owner, slug)
	if errors.Is(err, errModuleNotFound) {
		return nil, nil
	}
	if err != nil {
		log.Printf("mcp: module %s unreadable: %v", slug, err)
		return nil, fmt.Errorf("could not read the operator's modules right now")
	}
	t, err := moduleTopic(v, report)
	if err != nil {
		log.Printf("mcp: module %s unreadable: %v", slug, err)
		return nil, fmt.Errorf("module %s could not be read", slug)
	}
	return t, nil
}

// find is findTopic over the built-in topics AND the owner's published modules: a slug, or a
// (fuzzy) title. A matched module is re-read with its report.
func (l library) find(ctx context.Context, q string) (*studyTopic, error) {
	q = strings.TrimSpace(q)
	if t, err := l.exact(ctx, strings.ToLower(q)); t != nil || err != nil {
		return t, err
	}
	mods := l.modulesOrLog(ctx, "find", false)
	t, err := findIn(l.idx.bySlug, append(append([]*studyTopic{}, l.idx.Topics...), mods...), q)
	if t != nil && t.module {
		if t, err = l.exact(ctx, t.Slug); t == nil && err == nil {
			err = fmt.Errorf("unknown topic %q (the module is gone). Call list_topics for all topics and modules", q)
		}
	}
	return t, err
}

// thread is the chat thread a conversation tool names: a topic or module (slug or title), or a claim
// (its id or thread slug). A topic or module with that exact slug comes first.
func (l library) thread(ctx context.Context, q string) (slug, title string, err error) {
	if _, c := l.idx.claim(q); c != nil {
		t, err := l.exact(ctx, strings.ToLower(strings.TrimSpace(q)))
		if err != nil {
			return "", "", err
		}
		if t == nil {
			return claimThread(c.ID), c.Statement, nil
		}
	}
	t, err := l.find(ctx, q)
	if err != nil {
		return "", "", err
	}
	return t.Slug, t.Title, nil
}

// all is the built-in topics then the modules (topics first, so ties in search keep them first).
func (l library) all(mods []*studyTopic) []*studyTopic {
	return append(append(make([]*studyTopic, 0, len(l.idx.Topics)+len(mods)), l.idx.Topics...), mods...)
}

// ── A module lesson as a studyTopic (tools/export-study.mjs, in Go) ──────────────────────────────

// lessonTermRE is lesson-engine.js LESSON_TERM_SOURCE, the [[display]] / [[display|key]] marker.
var lessonTermRE = regexp.MustCompile(`\[\[([^\[\]|*]+)(?:\|([a-z0-9-]+))?\]\]`)

var lessonSpaceRE = regexp.MustCompile(`\s+`)

// stripTerms is lesson-engine.js stripLessonTerms: every marker replaced by its display text.
func stripTerms(s string) string {
	return lessonTermRE.ReplaceAllString(s, "$1")
}

// termKeysOf is the export's termKeys: every glossary key the markers in any string of v name,
// sorted and unique (lessonTermKey: the explicit key, else the display lowercased, spaces → -).
func termKeysOf(vs ...any) []string {
	seen := map[string]bool{}
	var walk func(any)
	walk = func(v any) {
		switch x := v.(type) {
		case string:
			for _, m := range lessonTermRE.FindAllStringSubmatch(x, -1) {
				k := m[2]
				if k == "" {
					k = lessonSpaceRE.ReplaceAllString(strings.ToLower(strings.TrimSpace(m[1])), "-")
				}
				seen[k] = true
			}
		case []any:
			for _, e := range x {
				walk(e)
			}
		case map[string]any:
			for _, e := range x {
				walk(e)
			}
		}
	}
	for _, v := range vs {
		walk(v)
	}
	out := make([]string, 0, len(seen))
	for k := range seen {
		out = append(out, k)
	}
	sort.Strings(out)
	return out
}

type lessonOption struct {
	Text          string `json:"text"`
	Correct       bool   `json:"correct"`
	Misconception string `json:"misconception"`
	Feedback      string `json:"feedback"`
}

type lessonMC struct {
	Prompt  string         `json:"prompt"`
	Options []lessonOption `json:"options"`
}

// check is the export's mc(): the right answer and why, each wrong option's misconception.
func (q *lessonMC) check() (studyCheck, bool) {
	if q == nil || q.Options == nil {
		return studyCheck{}, false
	}
	c := studyCheck{Prompt: stripTerms(q.Prompt), Misconceptions: []studyMisconception{}}
	right := false
	for _, o := range q.Options {
		if o.Correct {
			if !right { // the first correct option, as options.find does
				c.Answer, c.Why, right = stripTerms(o.Text), stripTerms(o.Feedback), true
			}
			continue
		}
		c.Misconceptions = append(c.Misconceptions, studyMisconception{Misconception: stripTerms(o.Misconception), Option: stripTerms(o.Text), Why: stripTerms(o.Feedback)})
	}
	return c, true
}

func checksOf(qs ...*lessonMC) []studyCheck {
	out := []studyCheck{}
	for _, q := range qs {
		if c, ok := q.check(); ok {
			out = append(out, c)
		}
	}
	return out
}

type lessonMatrix struct {
	Interactive string          `json:"interactive"`
	Players     json.RawMessage `json:"players,omitempty"`
	Moves       json.RawMessage `json:"moves,omitempty"`
	Payoffs     json.RawMessage `json:"payoffs,omitempty"`
	Unit        json.RawMessage `json:"unit,omitempty"`
}

type lessonConcept struct {
	ID       string   `json:"id"`
	Title    string   `json:"title"`
	Takeaway string   `json:"takeaway"`
	Hook     string   `json:"hook"`
	Explain  []string `json:"explain"`
	Analogy  string   `json:"analogy"`
	Example  *struct {
		Title  string            `json:"title"`
		Matrix *lessonMatrix     `json:"matrix"`
		Steps  []json.RawMessage `json:"steps"` // a string or {text}
	} `json:"example"`
	Check    *lessonMC          `json:"check"`
	Retry    *lessonMC          `json:"retry"`
	Sources  []studySource      `json:"sources"`
	Trails   *[]json.RawMessage `json:"trails"`
	Activity *struct {
		ID string `json:"id"`
	} `json:"activity"`
}

type moduleLesson struct {
	Title    string `json:"title"`
	Recap    string `json:"recap"`
	Scenario *struct {
		Name  string `json:"name"`
		Setup string `json:"setup"`
	} `json:"scenario"`
	Concepts []json.RawMessage `json:"concepts"`
	Transfer *struct {
		Intro string    `json:"intro"`
		Check *lessonMC `json:"check"`
		Retry *lessonMC `json:"retry"`
	} `json:"transfer"`
	Glossary     json.RawMessage            `json:"glossary"`
	Interactives map[string]json.RawMessage `json:"interactives"`
}

// matrixOf is the export's matrix(): inline, or a reference to one of the lesson's interactives.
func matrixOf(ref *lessonMatrix, interactives map[string]json.RawMessage) json.RawMessage {
	if ref == nil {
		return nil
	}
	base := *ref
	if ref.Interactive != "" {
		base = lessonMatrix{}
		if raw, ok := interactives[ref.Interactive]; ok {
			_ = json.Unmarshal(raw, &base)
		}
	}
	payoffs := ref.Payoffs
	if len(payoffs) == 0 || string(payoffs) == "null" {
		payoffs = base.Payoffs
	}
	m := struct {
		Players json.RawMessage `json:"players,omitempty"`
		Moves   json.RawMessage `json:"moves,omitempty"`
		Payoffs json.RawMessage `json:"payoffs,omitempty"`
		Unit    json.RawMessage `json:"unit,omitempty"`
	}{base.Players, base.Moves, payoffs, base.Unit}
	if len(m.Moves) == 0 || len(m.Payoffs) == 0 {
		return nil
	}
	b, _ := json.Marshal(m)
	return b
}

func stepText(raw json.RawMessage) string {
	var s string
	if json.Unmarshal(raw, &s) == nil {
		return stripTerms(s)
	}
	var o struct {
		Text string `json:"text"`
	}
	_ = json.Unmarshal(raw, &o)
	return stripTerms(o.Text)
}

func stripAll(ss []string) []string {
	out := make([]string, 0, len(ss))
	for _, s := range ss {
		out = append(out, stripTerms(s))
	}
	return out
}

// moduleTopic converts a stored module the way tools/export-study.mjs topicRecord converts a
// built-in lesson. The module's title is the topic title (as modules.js shows it); lessonTitle is
// the lesson's own; category and collection are modules.js's.
func moduleTopic(v ModuleView, report string) (*studyTopic, error) {
	var l moduleLesson
	if err := json.Unmarshal(v.Lesson, &l); err != nil {
		return nil, fmt.Errorf("lesson: %w", err)
	}
	if len(l.Concepts) == 0 {
		return nil, fmt.Errorf("lesson has no concepts")
	}
	t := &studyTopic{Slug: v.Slug, Title: v.Title, LessonTitle: stripTerms(l.Title), Category: moduleCategory,
		Collections: []string{moduleCollection}, Related: []string{}, Recap: stripTerms(l.Recap), Report: report, module: true}
	if l.Scenario != nil {
		t.Scenario = &struct {
			Name  string `json:"name"`
			Setup string `json:"setup"`
		}{stripTerms(l.Scenario.Name), stripTerms(l.Scenario.Setup)}
	}
	for i, raw := range l.Concepts {
		var c lessonConcept
		if err := json.Unmarshal(raw, &c); err != nil {
			return nil, fmt.Errorf("lesson.concepts[%d]: %w", i, err)
		}
		sc := studyConcept{ID: c.ID, Title: stripTerms(c.Title), Takeaway: stripTerms(c.Takeaway), Hook: stripTerms(c.Hook),
			Explain: stripAll(c.Explain), Analogy: stripTerms(c.Analogy), Checks: checksOf(c.Check, c.Retry), Sources: []studySource{}}
		if c.Example != nil {
			ex := &studyExample{Title: stripTerms(c.Example.Title), Matrix: matrixOf(c.Example.Matrix, l.Interactives), Steps: []string{}}
			for _, s := range c.Example.Steps {
				ex.Steps = append(ex.Steps, stepText(s))
			}
			sc.Example = ex
		}
		for _, s := range c.Sources {
			sc.Sources = append(sc.Sources, studySource{Label: stripTerms(s.Label), URL: stripTerms(s.URL)})
		}
		if c.Trails != nil {
			sc.Trails = *c.Trails
			if sc.Trails == nil {
				sc.Trails = []json.RawMessage{}
			}
		}
		// The concept's activity is part of it: its markers count as the concept's (as in the export).
		var rawC, rawA any
		_ = json.Unmarshal(raw, &rawC)
		if c.Activity != nil && c.Activity.ID != "" {
			if a, ok := l.Interactives[c.Activity.ID]; ok {
				_ = json.Unmarshal(a, &rawA)
			}
		}
		if keys := termKeysOf(rawC, rawA); len(keys) > 0 {
			sc.Terms = keys
		}
		t.Concepts = append(t.Concepts, sc)
	}
	if l.Transfer != nil {
		t.Transfer = &struct {
			Intro  string       `json:"intro"`
			Checks []studyCheck `json:"checks"`
		}{stripTerms(l.Transfer.Intro), checksOf(l.Transfer.Check, l.Transfer.Retry)}
	}
	if len(l.Glossary) > 0 && string(l.Glossary) != "null" {
		t.Glossary = l.Glossary
		t.terms = parseGlossary(l.Glossary)
	}
	return t, nil
}
