package main

// The owner API: the study chat's own routes for the operator's other tools, so they can embed a
// claim's chat (the Amberstory Atlas does). It is served on the MCP listener only (mesh, MCP_TOKEN),
// never on the public one, and always acts as the legacy threads owner, like ask_tutor. A question
// asked here is the operator typing in another window, so it is not marked as asked by an agent.
//
// 🔴 Claim threads only. The module studio is a slug on the same handlers, and its guards live on
// the MCP build tools; other topics have the app itself. A new route here must check its slug.

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"net/http"
	"time"
)

const ownerPrefix = "/owner/"

// withOwnerAPI adds the owner API beside /mcp. Without an owner or a chat it adds nothing.
func (a *app) withOwnerAPI(token, owner string, mcp http.Handler) http.Handler {
	if owner == "" || a.hub == nil {
		return mcp
	}
	mux := http.NewServeMux()
	mux.Handle("/", mcp)
	mux.Handle(ownerPrefix, requireBearer(token, a.ownerAPI(owner)))
	return mux
}

func (a *app) ownerAPI(owner string) http.Handler {
	mux := http.NewServeMux()
	route := func(name string, h http.HandlerFunc) {
		gated := a.requireChatUser(h)
		mux.HandleFunc(ownerPrefix+name, func(w http.ResponseWriter, r *http.Request) {
			gated(w, r.WithContext(context.WithValue(r.Context(), userCtxKey{}, authUser{ID: owner})))
		})
	}
	// Health says why the chat is closed, so the gate must not answer for it.
	mux.HandleFunc(ownerPrefix+"health", func(w http.ResponseWriter, r *http.Request) {
		a.health(w, r.WithContext(context.WithValue(r.Context(), userCtxKey{}, authUser{ID: owner})))
	})
	route("threads", claimQuery(a.threads))
	route("stream", claimQuery(func(w http.ResponseWriter, r *http.Request) {
		// The MCP listener bounds every response; a live stream has no end of its own.
		_ = http.NewResponseController(w).SetWriteDeadline(time.Time{})
		a.stream(w, r)
	}))
	route("chat", requirePost(claimBody(a.chat)))
	route("stop", requirePost(claimBody(a.stop)))
	route("stt", requirePost(a.stt.ServeHTTP))
	mux.HandleFunc(ownerPrefix, func(w http.ResponseWriter, r *http.Request) {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "no such route"})
	})
	return mux
}

func notAClaim(w http.ResponseWriter) {
	writeJSON(w, http.StatusForbidden, map[string]string{"error": "only chats about claims are available here"})
}

func claimQuery(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		if !isClaimThread(r.URL.Query().Get("slug")) {
			notAClaim(w)
			return
		}
		next(w, r)
	}
}

func claimBody(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		raw, err := io.ReadAll(http.MaxBytesReader(w, r.Body, 256<<10))
		var body struct {
			Slug string `json:"slug"`
		}
		if err != nil || json.Unmarshal(raw, &body) != nil {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "body is not a chat request"})
			return
		}
		if !isClaimThread(body.Slug) {
			notAClaim(w)
			return
		}
		r.Body = io.NopCloser(bytes.NewReader(raw))
		next(w, r)
	}
}
