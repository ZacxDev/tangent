package main

// /auth/v1/* -> GoTrue (GOTRUE_URL, internal-only). The site gets no new hostname: GoTrue is
// reachable only through this proxy, so it inherits whatever gate sits in front of the app.
//
// 🔴 ALLOWLIST, not a blocklist. Only the user-facing endpoints the app's sign-in screen uses are
// forwarded; everything else (/admin/*, /signup, /invite, /authorize, /callback, /factors, /sso,
// /settings, …) is a 404 that never reaches GoTrue. Methods are part of the allowlist.
//
//	POST /token?grant_type=password|refresh_token   sign in, refresh the session
//	POST /logout                                    revoke the refresh token(s)
//	GET  /user, PUT /user                           who am I; set a new password
//	POST /recover                                   "forgot password" email
//	POST /verify                                    spend an emailed token_hash (magic link, recovery, invite)
//	POST /magiclink, POST /otp                      "email me a sign-in link"
//	GET  /health                                    GoTrue liveness, for the sign-in screen

import (
	"bytes"
	"encoding/json"
	"io"
	"mime"
	"net/http"
	"net/http/httputil"
	"net/url"
	"path"
	"strings"
)

type gotrueRoute struct{ method, path string }

var gotrueAllowed = map[gotrueRoute]bool{
	{http.MethodPost, "/token"}:     true,
	{http.MethodPost, "/logout"}:    true,
	{http.MethodGet, "/user"}:       true,
	{http.MethodPut, "/user"}:       true,
	{http.MethodPost, "/recover"}:   true,
	{http.MethodPost, "/verify"}:    true,
	{http.MethodPost, "/magiclink"}: true,
	{http.MethodPost, "/otp"}:       true,
	{http.MethodGet, "/health"}:     true,
}

// Only the two grants a browser session needs; GoTrue also has pkce, id_token, web3 and
// (with signup on) anonymous flows this app never uses.
var gotrueGrants = map[string]bool{"password": true, "refresh_token": true}

// tokenGrantAllowed checks the grant where GoTrue reads it. GoTrue takes grant_type from
// r.FormValue, which also parses an application/x-www-form-urlencoded BODY — so checking only the
// query let a form body carry another grant (audit of PR #8). Here: exactly one grant_type in the
// query, from the allowed set; the body must be JSON (FormValue never parses JSON); and a
// grant_type in the JSON body, if present, must agree with the query. The body is re-attached for
// the proxy.
func tokenGrantAllowed(w http.ResponseWriter, r *http.Request) bool {
	refuse := func(code int, msg string) bool {
		writeJSON(w, code, map[string]string{"error": msg})
		return false
	}
	grants := r.URL.Query()["grant_type"]
	if len(grants) != 1 || !gotrueGrants[grants[0]] {
		return refuse(http.StatusBadRequest, "unsupported grant_type")
	}
	if mt, _, err := mime.ParseMediaType(r.Header.Get("Content-Type")); err != nil || mt != "application/json" {
		return refuse(http.StatusUnsupportedMediaType, "send application/json")
	}
	body, err := io.ReadAll(r.Body)
	if err != nil {
		return refuse(http.StatusRequestEntityTooLarge, "request too large")
	}
	var fields struct {
		GrantType *string `json:"grant_type"`
	}
	if json.Unmarshal(body, &fields) != nil {
		return refuse(http.StatusBadRequest, "body is not JSON")
	}
	if fields.GrantType != nil && *fields.GrantType != grants[0] {
		return refuse(http.StatusBadRequest, "grant_type in the body does not match the query")
	}
	r.Body = io.NopCloser(bytes.NewReader(body))
	r.ContentLength = int64(len(body))
	return true
}

func newGoTrueProxy(upstream string) (http.Handler, error) {
	target, err := url.Parse(upstream)
	if err != nil {
		return nil, err
	}
	rp := &httputil.ReverseProxy{
		Rewrite: func(pr *httputil.ProxyRequest) {
			pr.SetURL(target)
			// The browser path is /auth/v1/<x>; GoTrue serves /<x> at its root.
			pr.Out.URL.Path = strings.TrimSuffix(target.Path, "/") + strings.TrimPrefix(pr.In.URL.Path, "/auth/v1")
			pr.Out.URL.RawPath = ""
			pr.Out.Host = target.Host
			// GoTrue keys its rate limiters on GOTRUE_RATE_LIMIT_HEADER (X-Forwarded-For). Rewrite strips the
			// inbound chain from Out; carry it (the gateway put the visitor's address in it) and append ours.
			if xff := pr.In.Header.Values("X-Forwarded-For"); len(xff) > 0 {
				pr.Out.Header["X-Forwarded-For"] = xff
			}
			pr.SetXForwarded()
			// A front-door SSO session cookie (or any other cookie of this host) is none of GoTrue's business.
			pr.Out.Header.Del("Cookie")
		},
		ModifyResponse: func(resp *http.Response) error {
			resp.Header.Del("Set-Cookie")
			resp.Header.Set("Cache-Control", "no-store")
			return nil
		},
	}
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		sub := strings.TrimPrefix(r.URL.Path, "/auth/v1")
		// path.Clean defeats /auth/v1/token/../admin/users and //admin: the allowlist is checked against
		// exactly the path GoTrue will route, and a path that cleans to something else is refused.
		if sub == "" || path.Clean(sub) != sub || r.URL.RawPath != "" {
			writeJSON(w, http.StatusNotFound, map[string]string{"error": "no such auth route"})
			return
		}
		if !gotrueAllowed[gotrueRoute{r.Method, sub}] {
			writeJSON(w, http.StatusNotFound, map[string]string{"error": "no such auth route"})
			return
		}
		r.Body = http.MaxBytesReader(w, r.Body, 16<<10)
		if sub == "/token" && !tokenGrantAllowed(w, r) {
			return
		}
		rp.ServeHTTP(w, r)
	}), nil
}
