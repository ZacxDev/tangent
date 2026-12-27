package main

import (
	"context"
	"encoding/json"
)

// ThreadTurn is one question and its answer in a topic's history.
type ThreadTurn struct {
	ID        string       `json:"id"`
	Question  string       `json:"question"`
	Highlight string       `json:"highlight,omitempty"`
	StepLabel string       `json:"stepLabel,omitempty"`
	Via       string       `json:"via,omitempty"` // "agent": asked through MCP ask_tutor, not typed in the app
	Answer    string       `json:"answer"`
	Tools     []ThreadTool `json:"tools,omitempty"`
	Sources   []string     `json:"sources,omitempty"`
	Error     string       `json:"error,omitempty"`
}

type ThreadTool struct {
	Name   string `json:"name"`
	Label  string `json:"label"`
	Status string `json:"status,omitempty"`
}

type Thread struct {
	Slug    string       `json:"slug"`
	Running bool         `json:"running"`
	Turns   []ThreadTurn `json:"turns"`
	// Pending is the question of the run in progress; its answer arrives on the stream.
	Pending *ThreadTurn `json:"pending,omitempty"`
}

const threadWindow = 200

// LoadThread reads the user's opencode session for the topic and shapes it for the panel. Only
// the session of THIS (user, slug) is read (hub.sid), so threads cannot mix across topics or users.
func (h *hub) LoadThread(ctx context.Context, k topicKey) (Thread, error) {
	running, _ := h.Running(k)
	msgs, err := h.oc.Messages(ctx, h.sid(k), threadWindow)
	if err != nil {
		return Thread{}, err
	}
	th := Thread{Slug: k.Slug, Running: running, Turns: []ThreadTurn{}}
	var cur *ThreadTurn
	flush := func() {
		if cur != nil {
			th.Turns = append(th.Turns, *cur)
			cur = nil
		}
	}
	for _, m := range msgs {
		switch m.Type {
		case "user":
			flush()
			cur = userTurn(m)
		case "assistant":
			if cur == nil {
				continue
			}
			for _, c := range m.Content {
				switch c.Type {
				case "text":
					cur.Answer += c.Text
				case "tool":
					cur.Tools = append(cur.Tools, ThreadTool{Name: c.Name, Label: toolLabel(c.Name, c.State.Input), Status: c.State.Status})
					if u := fetchedURL(c.Name, c.State.Input); u != "" && c.State.Status == "completed" {
						cur.Sources = appendUnique(cur.Sources, u)
					}
				}
			}
			if len(m.Error) > 0 && string(m.Error) != "null" {
				// Generic for the browser (opencode's error text can carry provider
				// detail); the detail is in the server log when the run failed live.
				cur.Error = msgRunFailed
			}
		}
	}
	// The last turn of a running session is the run in progress: it is shown as
	// pending and its answer comes from the live stream, not twice.
	if running && cur != nil {
		p := *cur
		p.Answer, p.Tools, p.Sources = "", nil, nil
		th.Pending = &p
		cur = nil
	}
	flush()
	return th, nil
}

func userTurn(m ocMessage) *ThreadTurn {
	t := &ThreadTurn{ID: m.ID, Question: m.Text}
	var meta struct {
		RH struct {
			Question  string `json:"question"`
			Highlight string `json:"highlight"`
			StepLabel string `json:"stepLabel"`
			Via       string `json:"via"`
		} `json:"rh"`
	}
	if len(m.Metadata) > 0 && json.Unmarshal(m.Metadata, &meta) == nil && meta.RH.Question != "" {
		t.Question, t.Highlight, t.StepLabel, t.Via = meta.RH.Question, meta.RH.Highlight, meta.RH.StepLabel, meta.RH.Via
	}
	return t
}

func appendUnique(list []string, s string) []string {
	for _, x := range list {
		if x == s {
			return list
		}
	}
	return append(list, s)
}
