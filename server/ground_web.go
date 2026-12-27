package main

// Grounded claims in the web app (claudedocs/grounding-design.md §3 rule 6, §10): the operator reviews
// their own claims here, under their own GoTrue session, and NOWHERE else.
//
//	GET  /api/ground/claims[?domain=D] -> 200 {"claims": [§4 claim, grounds' status computed now]}
//	POST /api/ground/review  {domain, id, reviewed, note?, if_version} (X-RH-Chat: 1)
//	     -> 200 {"id": "<domain>/<id>", "reviewed": bool, "version": n}
//	     -> 409 {"error": "stale: …", "version": <current>}   if_version is not the stored version
//	     -> 404 {"error": "no such claim"}                     (another user's claim is a 404 too)
//	     -> 400 {"error": …}                                   bad body, bad id, if_version missing
//	     -> 503                                                no database
//
// Both act only on the SESSION user's claims (owner = the token's sub). if_version is REQUIRED: the mark
// lands only on the content the reviewer was shown. The MCP listener has no review tool, and the owner
// API (owner.go) serves only claim chat threads: agents share those tokens, so neither can set it.

import (
	"context"
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"strings"
	"time"

	"github.com/ZacxDev/tangent/server/ground"
)

func (a *app) groundStore() *groundStore {
	if a.moduleStore == nil {
		return nil
	}
	return &groundStore{pool: a.moduleStore.pool, topics: a.studyIdx}
}

func (a *app) groundClaims(w http.ResponseWriter, r *http.Request) {
	gs := a.groundStore()
	if gs == nil {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "grounded claims are not configured on this server"})
		return
	}
	domain := strings.ToLower(strings.TrimSpace(r.URL.Query().Get("domain")))
	if domain != "" && !ground.NameRE.MatchString(domain) {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "domain must match ^[a-z0-9][a-z0-9-]{0,62}$"})
		return
	}
	u := userFrom(r)
	ctx, cancel := context.WithTimeout(r.Context(), 15*time.Second)
	defer cancel()
	list, err := gs.List(ctx, u.ID, domain)
	if err == nil {
		res := gs.resolver(u.ID)
		for i := range list {
			if err = res.statuses(ctx, &list[i]); err != nil {
				break
			}
		}
	}
	if err != nil {
		log.Printf("ground claims %s: %v", u.ID, err)
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "could not read the claims"})
		return
	}
	w.Header().Set("Cache-Control", "no-store")
	writeJSON(w, http.StatusOK, map[string]any{"claims": list})
}

type groundReviewReq struct {
	Domain    string  `json:"domain"`
	ID        string  `json:"id"`
	Reviewed  *bool   `json:"reviewed"`
	Note      *string `json:"note"`
	IfVersion *int    `json:"if_version"`
}

func (a *app) groundReview(w http.ResponseWriter, r *http.Request) {
	gs := a.groundStore()
	if gs == nil {
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "grounded claims are not configured on this server"})
		return
	}
	var in groundReviewReq
	dec := json.NewDecoder(http.MaxBytesReader(w, r.Body, 16384))
	dec.DisallowUnknownFields()
	if err := dec.Decode(&in); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "the body must be {domain, id, reviewed, note?, if_version}"})
		return
	}
	d, id := strings.ToLower(strings.TrimSpace(in.Domain)), strings.ToLower(strings.TrimSpace(in.ID))
	switch {
	case !ground.NameRE.MatchString(d) || !ground.NameRE.MatchString(id):
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "domain and id must each match ^[a-z0-9][a-z0-9-]{0,62}$"})
		return
	case in.Reviewed == nil:
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "reviewed is required (true or false)"})
		return
	case in.IfVersion == nil || *in.IfVersion < 1:
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "if_version is required: the version of the claim you reviewed"})
		return
	}
	u := userFrom(r)
	ctx, cancel := context.WithTimeout(r.Context(), 15*time.Second)
	defer cancel()
	v, err := gs.Review(ctx, u.ID, d, id, *in.Reviewed, in.Note, *in.IfVersion)
	var stale errGroundStale
	var gi errGroundInput
	switch {
	case err == nil:
		w.Header().Set("Cache-Control", "no-store")
		writeJSON(w, http.StatusOK, map[string]any{"id": d + "/" + id, "reviewed": *in.Reviewed, "version": v})
	case errors.As(err, &stale):
		writeJSON(w, http.StatusConflict, map[string]any{"error": err.Error(), "version": v})
	case errors.Is(err, errGroundClaimNotFound):
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "no such claim"})
	case errors.As(err, &gi):
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
	default:
		log.Printf("ground review %s %s/%s: %v", u.ID, d, id, err)
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "could not save the review"})
	}
}
