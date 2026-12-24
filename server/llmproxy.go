package main

// The LLM proxy: the agent's ONLY route to its model. It listens on its own port
// (LLM_LISTEN, default :8090), which the cluster NetworkPolicy opens to the agent pod
// alone and which no public route reaches.
//
// Why it exists: the agent runs arbitrary shell and Python and reads arbitrary web
// pages, so anything in its environment can be exfiltrated by a prompt injection. The
// OpenRouter key therefore never enters the agent pod. opencode is configured with
// this proxy as its OpenRouter baseURL and a per-deploy proxy token as its "apiKey";
// the proxy checks that token, PINS the model (whatever the request names), swaps in
// the real key and streams the answer back.

import (
	"bytes"
	"crypto/subtle"
	"encoding/json"
	"io"
	"net/http"
	"strings"
	"time"
)

const maxLLMBody = 64 << 20

// maxLLMInflight caps concurrent upstream calls: one agent with a few sub-agents
// needs a handful; a runaway loop gets 429 (which opencode backs off on) instead of
// fanning out spend.
const maxLLMInflight = 6

// llmPaths is every upstream path the agent may call (POST only). opencode's
// openrouter provider uses chat/completions (measured on v2.3.2).
var llmPaths = map[string]bool{"chat/completions": true, "responses": true}

type llmProxy struct {
	upstream string // https://openrouter.ai/api/v1
	key      string // the OpenRouter key
	token    string // what the agent presents
	model    string // the one model the agent may use
	referer  string // SITE_URL + "/" for OpenRouter's app attribution; "" = header omitted
	client   *http.Client
	slots    chan struct{}
}

func newLLMProxy(upstream, key, token, model, siteURL string) *llmProxy {
	referer := ""
	if siteURL != "" {
		referer = strings.TrimRight(siteURL, "/") + "/"
	}
	return &llmProxy{
		upstream: strings.TrimRight(upstream, "/"), key: key, token: token, model: model, referer: referer,
		// No overall timeout: a long streamed answer is fine. The turn deadline (hub)
		// bounds runs; the header timeout bounds a dead upstream.
		client: &http.Client{Transport: &http.Transport{ResponseHeaderTimeout: 5 * time.Minute, Proxy: http.ProxyFromEnvironment}},
		slots:  make(chan struct{}, maxLLMInflight),
	}
}

func (p *llmProxy) authorized(r *http.Request) bool {
	got := strings.TrimPrefix(r.Header.Get("Authorization"), "Bearer ")
	if p.token == "" || got == "" {
		return false
	}
	return subtle.ConstantTimeCompare([]byte(got), []byte(p.token)) == 1
}

func (p *llmProxy) ServeHTTP(w http.ResponseWriter, r *http.Request) {
	path := strings.TrimPrefix(r.URL.Path, "/llm/v1/")
	if !p.authorized(r) {
		writeJSON(w, http.StatusUnauthorized, map[string]any{"error": map[string]any{"code": 401, "message": "bad proxy token"}})
		return
	}
	if r.Method != http.MethodPost || !llmPaths[path] {
		writeJSON(w, http.StatusNotFound, map[string]any{"error": map[string]any{"code": 404, "message": "not proxied: " + r.Method + " " + path}})
		return
	}
	select {
	case p.slots <- struct{}{}:
		defer func() { <-p.slots }()
	default:
		w.Header().Set("Retry-After", "2")
		writeJSON(w, http.StatusTooManyRequests, map[string]any{"error": map[string]any{"code": 429, "message": "too many concurrent model calls"}})
		return
	}
	raw, err := io.ReadAll(io.LimitReader(r.Body, maxLLMBody+1))
	if err != nil || len(raw) > maxLLMBody {
		writeJSON(w, http.StatusRequestEntityTooLarge, map[string]any{"error": map[string]any{"code": 413, "message": "request too large"}})
		return
	}
	var body map[string]any
	if err := json.Unmarshal(raw, &body); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]any{"error": map[string]any{"code": 400, "message": "body is not JSON"}})
		return
	}
	body["model"] = p.model
	delete(body, "models") // OpenRouter fallback lists would escape the pin
	out, _ := json.Marshal(body)

	req, err := http.NewRequestWithContext(r.Context(), http.MethodPost, p.upstream+"/"+path, bytes.NewReader(out))
	if err != nil {
		writeJSON(w, http.StatusBadGateway, map[string]any{"error": map[string]any{"code": 502, "message": "bad upstream request"}})
		return
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Authorization", "Bearer "+p.key)
	if p.referer != "" {
		req.Header.Set("HTTP-Referer", p.referer)
	}
	req.Header.Set("X-Title", "rabbit-hole study chat")
	if a := r.Header.Get("Accept"); a != "" {
		req.Header.Set("Accept", a)
	}
	resp, err := p.client.Do(req)
	if err != nil {
		writeJSON(w, http.StatusBadGateway, map[string]any{"error": map[string]any{"code": 502, "message": "upstream unreachable"}})
		return
	}
	defer resp.Body.Close()
	for _, h := range []string{"Content-Type", "Cache-Control", "Retry-After"} {
		if v := resp.Header.Get(h); v != "" {
			w.Header().Set(h, v)
		}
	}
	w.WriteHeader(resp.StatusCode)
	fl, _ := w.(http.Flusher)
	buf := make([]byte, 16<<10)
	for {
		n, rerr := resp.Body.Read(buf)
		if n > 0 {
			if _, werr := w.Write(buf[:n]); werr != nil {
				return
			}
			if fl != nil {
				fl.Flush()
			}
		}
		if rerr != nil {
			return
		}
	}
}
