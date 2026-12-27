package main

import (
	"encoding/json"
	"fmt"
	"regexp"
	"strings"
	"unicode/utf8"
)

// StudyContext is what the browser's window.studyContext() returns: the learner's
// exact place in the app at the moment they asked. The field names are the wire
// contract with study-context.js (documented there); tests pin both ends.
type StudyContext struct {
	Slug          string          `json:"slug"`
	TopicTitle    string          `json:"topicTitle"`
	LessonTitle   string          `json:"lessonTitle"`
	Scenario      string          `json:"scenario"`
	ConceptIndex  *int            `json:"conceptIndex"`
	ConceptTitle  string          `json:"conceptTitle"`
	ScreenKind    string          `json:"screenKind"`
	ScreenText    string          `json:"screenText"`
	ActivityState json.RawMessage `json:"activityState"`
	Answers       []Answer        `json:"answers"`
	StepLabel     string          `json:"stepLabel"`
}

type Answer struct {
	Concept       string `json:"concept"`
	PickedOption  string `json:"pickedOption"`
	Correct       bool   `json:"correct"`
	Misconception string `json:"misconception"`
}

// ChatRequest is POST /api/chat's body.
type ChatRequest struct {
	Slug      string       `json:"slug"`
	Question  string       `json:"question"`
	Highlight string       `json:"highlight"`
	Context   StudyContext `json:"context"`
	// Via is who sent the question when it was not the learner typing in the app: viaAgent for
	// the MCP ask_tutor tool. Never read from a request body (json:"-"), so the browser cannot
	// claim it; it is stored in the message metadata and shown in the thread.
	Via string `json:"-"`
	// Seed is the book seed a studio build starts from (bookcandidates.go, design §5.1). 🔴 Never read
	// from a request body (json:"-", exactly like Via): only the server sets it, from the caller's own
	// shelf — the books build route (POST /api/books/{id}/build, /api/books/candidates/{id}/build) and
	// the MCP build_module tool. A body field named "seed" or "Seed" is ignored by the decoder.
	Seed *bookSeed `json:"-"`
}

// viaAgent marks a question one of the operator's own agents asked through MCP (ask_tutor).
const viaAgent = "agent"

var slugRE = regexp.MustCompile(`^[a-z0-9][a-z0-9-]{0,63}$`)

// Caps on what one message carries. A cap is reported in the prompt (never a silent
// cut) so the agent knows the text it sees is partial.
const (
	maxQuestion   = 8000
	maxHighlight  = 4000
	maxScreenText = 6000
	maxActivity   = 3000
	maxShortField = 300
	maxAnswers    = 40
)

func clip(s string, max int) (string, bool) {
	s = strings.TrimSpace(s)
	if len(s) <= max {
		return s, false
	}
	cut := max
	for cut > 0 && !utf8.RuneStart(s[cut]) {
		cut--
	}
	return s[:cut], true
}

func short(s string) string {
	out, _ := clip(strings.Join(strings.Fields(s), " "), maxShortField)
	return out
}

// quoteBlock fences text so nothing inside it can close the block early.
func quoteBlock(s string) string {
	return strings.ReplaceAll(s, `"""`, `“””`)
}

func (r *ChatRequest) Validate() error {
	if !slugRE.MatchString(r.Slug) {
		return fmt.Errorf("invalid topic slug")
	}
	if strings.TrimSpace(r.Question) == "" {
		return fmt.Errorf("empty question")
	}
	if r.Context.Slug != "" && r.Context.Slug != r.Slug {
		return fmt.Errorf("context is for topic %q, not %q", r.Context.Slug, r.Slug)
	}
	return nil
}

// BuildPrompt is the text sent to the topic's opencode session for one question: the
// study-context snapshot, the highlighted passage (quoted), then the question. The
// persona/instructions live in the agent's opencode config (tutor-instructions.md);
// this message only says WHERE the learner is and WHAT they asked.
func BuildPrompt(r ChatRequest) string {
	c := r.Context
	var b strings.Builder
	b.WriteString("<study_context>\n")
	fmt.Fprintf(&b, "Topic: %s (slug: %s)\n", short(c.TopicTitle), r.Slug)
	fmt.Fprintf(&b, "Topic report (read it first for grounding): /study/reports/%s.md\n", r.Slug)
	fmt.Fprintf(&b, "Research notes: /study/research_notes/*/%s.md\n", r.Slug)
	if c.LessonTitle != "" {
		fmt.Fprintf(&b, "Lesson: %s\n", short(c.LessonTitle))
	}
	if c.Scenario != "" {
		fmt.Fprintf(&b, "Running scenario: %s\n", short(c.Scenario))
	}
	if c.StepLabel != "" {
		fmt.Fprintf(&b, "Current step: %s\n", short(c.StepLabel))
	}
	if c.ScreenKind != "" {
		fmt.Fprintf(&b, "Screen kind: %s\n", short(c.ScreenKind))
	}
	if c.ConceptIndex != nil {
		fmt.Fprintf(&b, "Concept: #%d %s\n", *c.ConceptIndex+1, short(c.ConceptTitle))
	} else if c.ConceptTitle != "" {
		fmt.Fprintf(&b, "Concept: %s\n", short(c.ConceptTitle))
	}
	if text, cut := clip(c.ScreenText, maxScreenText); text != "" {
		b.WriteString("Text on the learner's screen:\n\"\"\"\n")
		b.WriteString(quoteBlock(text))
		if cut {
			fmt.Fprintf(&b, "\n[… screen text truncated at %d bytes]", maxScreenText)
		}
		b.WriteString("\n\"\"\"\n")
	}
	if len(c.ActivityState) > 0 && string(c.ActivityState) != "null" {
		var compact strings.Builder
		var v any
		if json.Unmarshal(c.ActivityState, &v) == nil {
			enc, _ := json.Marshal(v)
			compact.Write(enc)
		} else {
			compact.Write(c.ActivityState)
		}
		state, cut := clip(compact.String(), maxActivity)
		fmt.Fprintf(&b, "Activity state (JSON): %s", state)
		if cut {
			b.WriteString(" [… truncated]")
		}
		b.WriteString("\n")
	}
	if len(c.Answers) > 0 {
		b.WriteString("The learner's answers to checks so far:\n")
		for i, a := range c.Answers {
			if i >= maxAnswers {
				fmt.Fprintf(&b, "- … %d more not shown\n", len(c.Answers)-maxAnswers)
				break
			}
			verdict := "incorrect"
			if a.Correct {
				verdict = "correct"
			}
			fmt.Fprintf(&b, "- %s: picked %q — %s", short(a.Concept), short(a.PickedOption), verdict)
			if !a.Correct && a.Misconception != "" {
				fmt.Fprintf(&b, " (misconception: %s)", short(a.Misconception))
			}
			b.WriteString("\n")
		}
	}
	b.WriteString("</study_context>\n\n")
	writeAsk(&b, r)
	return b.String()
}

// writeAsk ends every prompt: the highlighted passage (quoted), who asked when it was not the
// learner, and the question.
func writeAsk(b *strings.Builder, r ChatRequest) {
	if hl, cut := clip(r.Highlight, maxHighlight); hl != "" {
		b.WriteString("The learner highlighted this passage and is asking about it:\n<highlighted_text>\n\"\"\"\n")
		b.WriteString(quoteBlock(hl))
		if cut {
			fmt.Fprintf(b, "\n[… highlight truncated at %d bytes]", maxHighlight)
		}
		b.WriteString("\n\"\"\"\n</highlighted_text>\n\n")
	}
	if r.Via == viaAgent {
		b.WriteString("This question was sent by one of the learner's own AI agents on their behalf (through Tangent's MCP server), not typed by the learner. Answer it for the learner as usual; the agent relays your answer.\n\n")
	}
	q, cut := clip(r.Question, maxQuestion)
	b.WriteString("<question>\n")
	b.WriteString(q)
	if cut {
		fmt.Fprintf(b, "\n[… question truncated at %d bytes]", maxQuestion)
	}
	b.WriteString("\n</question>\n")
}

// promptMetadata is stored with the user message in opencode so the thread history
// can show the question as asked (not the whole assembled prompt) and where.
func promptMetadata(r ChatRequest) map[string]any {
	hl, _ := clip(r.Highlight, maxHighlight)
	q, _ := clip(r.Question, maxQuestion)
	rh := map[string]any{
		"question":  q,
		"highlight": hl,
		"stepLabel": short(r.Context.StepLabel),
	}
	if r.Via != "" {
		rh["via"] = r.Via
	}
	if r.Seed != nil {
		rh["seed"] = r.Seed.summary() // the thread shows which book the build came from
	}
	return map[string]any{"rh": rh}
}
