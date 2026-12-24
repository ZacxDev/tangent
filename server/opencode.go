package main

// A small client for the `opencode serve` v2 HTTP API, the parts this server uses.
// Measured against opencode v2.3.2 (the version the agent image pins):
//
//   POST /api/session                       {id, title, location:{directory}} -> {data:{id}}
//   POST /api/session/{id}/prompt           {id:"msg_…", text, metadata, delivery:"queue"}
//   POST /api/session/{id}/interrupt        -> {"interrupted":true}
//   GET  /api/session/{id}/message?order=desc&limit=N -> {data:[Message…]} (newest first)
//   GET  /api/session/active                -> {data:{<sessionID>:{type:"running"}}}
//   GET  /api/event                         SSE, `data: {"type":…, "data":{sessionID,…}}`
//
// Auth is HTTP basic, user "opencode", password OPENCODE_SERVER_PASSWORD.
//
// 🔴 This client is deliberately NOT a generic proxy. opencode's own API answers
// GET /api/model/default with the provider's settings INCLUDING its apiKey in plaintext
// (measured on v2.3.2), so no opencode path is ever forwarded to the browser; the
// backend exposes only the handful of routes in main.go.

import (
	"bufio"
	"bytes"
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/url"
	"strings"
	"time"
)

const opencodeUser = "opencode"

type opencodeClient struct {
	base     string
	password string
	http     *http.Client // short requests
	stream   *http.Client // the event stream: no overall timeout
}

func newOpencodeClient(base, password string) *opencodeClient {
	return &opencodeClient{
		base:     strings.TrimRight(base, "/"),
		password: password,
		http:     &http.Client{Timeout: 30 * time.Second},
		stream:   &http.Client{},
	}
}

// topicKey is one chat thread: a user's thread on a topic.
type topicKey struct{ User, Slug string }

func (k topicKey) String() string { return k.User + "/" + k.Slug }

// sessionIDFor is the opencode session id of a topic's thread as it was BEFORE accounts (one
// session per topic, shared by everyone). Those sessions still exist in the agent's database; the
// hub maps them to the one legacy owner (LEGACY_THREADS_USER), so they stay reachable under that
// user and no data migration of opencode's database is needed. Deterministic, so the thread
// survives a backend restart and a reopened tab with no state of our own.
func sessionIDFor(slug string) string {
	sum := sha256.Sum256([]byte("rabbit-hole:" + slug))
	return "ses_rh" + hex.EncodeToString(sum[:12])
}

// userSessionID is the opencode session id of a user's thread on a topic. The user id is a UUID
// (auth.go checks) and the slug matches slugRE, so "<user>:<slug>" cannot collide across pairs, nor
// with a legacy "rabbit-hole:<slug>" preimage (a slug cannot contain ':').
func userSessionID(user, slug string) string {
	sum := sha256.Sum256([]byte("rabbit-hole:" + user + ":" + slug))
	return "ses_rh" + hex.EncodeToString(sum[:12])
}

func newMessageID() string {
	var b [12]byte
	_, _ = rand.Read(b[:])
	return fmt.Sprintf("msg_rh%x%s", time.Now().UnixMilli(), hex.EncodeToString(b[:]))
}

type statusError struct {
	Method, Path string
	Code         int
	Body         string
}

func (e *statusError) Error() string {
	return fmt.Sprintf("opencode %s %s: HTTP %d %s", e.Method, e.Path, e.Code, e.Body)
}

func (c *opencodeClient) do(ctx context.Context, method, path string, body any, out any) error {
	var rd io.Reader
	if body != nil {
		b, err := json.Marshal(body)
		if err != nil {
			return err
		}
		rd = bytes.NewReader(b)
	}
	req, err := http.NewRequestWithContext(ctx, method, c.base+path, rd)
	if err != nil {
		return err
	}
	req.SetBasicAuth(opencodeUser, c.password)
	req.Header.Set("Accept", "application/json")
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	resp, err := c.http.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	data, err := io.ReadAll(io.LimitReader(resp.Body, 32<<20))
	if err != nil {
		return err
	}
	if resp.StatusCode < 200 || resp.StatusCode > 299 {
		snippet := string(data)
		if len(snippet) > 300 {
			snippet = snippet[:300]
		}
		return &statusError{Method: method, Path: strings.SplitN(path, "?", 2)[0], Code: resp.StatusCode, Body: snippet}
	}
	if out != nil && len(data) > 0 {
		return json.Unmarshal(data, out)
	}
	return nil
}

func (c *opencodeClient) Ping(ctx context.Context) error {
	return c.do(ctx, http.MethodGet, "/api/info", nil, nil)
}

// EnsureSession creates the topic's session if opencode does not have it yet.
func (c *opencodeClient) EnsureSession(ctx context.Context, id, slug, directory string) error {
	err := c.do(ctx, http.MethodGet, "/api/session/"+url.PathEscape(id), nil, nil)
	if err == nil {
		return nil
	}
	var se *statusError
	if !errors.As(err, &se) || se.Code != http.StatusNotFound {
		return err
	}
	body := map[string]any{"id": id, "title": "rabbit-hole: " + slug, "location": map[string]string{"directory": directory}}
	return c.do(ctx, http.MethodPost, "/api/session", body, nil)
}

func (c *opencodeClient) Prompt(ctx context.Context, sessionID, messageID, text string, metadata map[string]any) error {
	body := map[string]any{"id": messageID, "text": text, "delivery": "queue"}
	if metadata != nil {
		body["metadata"] = metadata
	}
	return c.do(ctx, http.MethodPost, "/api/session/"+url.PathEscape(sessionID)+"/prompt", body, nil)
}

func (c *opencodeClient) Interrupt(ctx context.Context, sessionID string) error {
	return c.do(ctx, http.MethodPost, "/api/session/"+url.PathEscape(sessionID)+"/interrupt", nil, nil)
}

// Active is the set of sessions opencode is running right now.
func (c *opencodeClient) Active(ctx context.Context) (map[string]bool, error) {
	var resp struct {
		Data map[string]struct {
			Type string `json:"type"`
		} `json:"data"`
	}
	if err := c.do(ctx, http.MethodGet, "/api/session/active", nil, &resp); err != nil {
		return nil, err
	}
	out := map[string]bool{}
	for id, a := range resp.Data {
		if a.Type == "running" {
			out[id] = true
		}
	}
	return out, nil
}

type ocContent struct {
	Type  string `json:"type"`
	Text  string `json:"text,omitempty"`
	ID    string `json:"id,omitempty"`
	Name  string `json:"name,omitempty"`
	State struct {
		Status string          `json:"status,omitempty"`
		Input  json.RawMessage `json:"input,omitempty"`
	} `json:"state,omitempty"`
}

type ocMessage struct {
	ID       string          `json:"id"`
	Type     string          `json:"type"`
	Text     string          `json:"text,omitempty"`
	Metadata json.RawMessage `json:"metadata,omitempty"`
	Content  []ocContent     `json:"content,omitempty"`
	Finish   string          `json:"finish,omitempty"`
	Error    json.RawMessage `json:"error,omitempty"`
	Time     struct {
		Created float64 `json:"created"`
	} `json:"time"`
}

// Messages returns the session's newest `limit` messages, oldest first. A session
// opencode does not know yet is an empty thread, not an error.
func (c *opencodeClient) Messages(ctx context.Context, sessionID string, limit int) ([]ocMessage, error) {
	var resp struct {
		Data []ocMessage `json:"data"`
	}
	q := url.Values{"order": {"desc"}, "limit": {fmt.Sprint(limit)}}
	err := c.do(ctx, http.MethodGet, "/api/session/"+url.PathEscape(sessionID)+"/message?"+q.Encode(), nil, &resp)
	var se *statusError
	if errors.As(err, &se) && se.Code == http.StatusNotFound {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	out := resp.Data
	for i, j := 0, len(out)-1; i < j; i, j = i+1, j-1 {
		out[i], out[j] = out[j], out[i]
	}
	return out, nil
}

type ocEvent struct {
	Type string          `json:"type"`
	Data json.RawMessage `json:"data"`
}

func (e ocEvent) sessionID() string {
	var d struct {
		SessionID string `json:"sessionID"`
	}
	_ = json.Unmarshal(e.Data, &d)
	return d.SessionID
}

// Events reads opencode's event stream until ctx ends or the stream breaks, calling
// fn for each event in order. connected is called once the stream is open.
func (c *opencodeClient) Events(ctx context.Context, connected func(), fn func(ocEvent)) error {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, c.base+"/api/event", nil)
	if err != nil {
		return err
	}
	req.SetBasicAuth(opencodeUser, c.password)
	req.Header.Set("Accept", "text/event-stream")
	resp, err := c.stream.Do(req)
	if err != nil {
		return err
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return fmt.Errorf("opencode GET /api/event: HTTP %d", resp.StatusCode)
	}
	if connected != nil {
		connected()
	}
	sc := bufio.NewScanner(resp.Body)
	sc.Buffer(make([]byte, 64<<10), 8<<20)
	var data []string
	for sc.Scan() {
		line := strings.TrimRight(sc.Text(), "\r")
		switch {
		case line == "":
			if len(data) > 0 {
				var e ocEvent
				if json.Unmarshal([]byte(strings.Join(data, "\n")), &e) == nil && e.Type != "" {
					fn(e)
				}
				data = data[:0]
			}
		case strings.HasPrefix(line, "data:"):
			data = append(data, strings.TrimPrefix(strings.TrimPrefix(line, "data:"), " "))
		}
	}
	if err := sc.Err(); err != nil {
		return err
	}
	if ctx.Err() != nil {
		return ctx.Err()
	}
	return io.ErrUnexpectedEOF
}
