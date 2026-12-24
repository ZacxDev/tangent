package main

// Identity for every /api/* route: a GoTrue access token (HS256, signed with GOTRUE_JWT_SECRET),
// sent as `Authorization: Bearer <jwt>`. A deployment may also put an SSO gate in front of the host;
// GoTrue gives the progress store and the chat threads a USER to key on.
//
// What is checked, and why each is load-bearing:
//   - header alg is exactly HS256 (never "none", never an asymmetric alg whose "public key" would be
//     our HMAC secret);
//   - the HMAC signature, compared in constant time;
//   - exp is present and in the future (a token without exp is refused, not treated as eternal);
//   - aud contains JWT_AUD ("authenticated" — GoTrue's service_role tokens carry no aud);
//   - iss equals JWT_ISSUER when one is configured;
//   - sub is a UUID: it becomes part of the opencode session id and the progress row key.
//
// ⚠ A signed-out session's access token stays valid until its exp (GoTrue's JWT_EXP, 1 h): the
// backend has no grant on auth.sessions to check revocation. Logout revokes the REFRESH token.

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"errors"
	"net/http"
	"regexp"
	"strings"
	"time"
)

type jwtVerifier struct {
	secret   []byte
	audience string
	issuer   string // "" = not checked
	now      func() time.Time
}

func newJWTVerifier(secret, audience, issuer string) *jwtVerifier {
	return &jwtVerifier{secret: []byte(secret), audience: audience, issuer: issuer, now: time.Now}
}

var uuidRE = regexp.MustCompile(`^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$`)

// Each failure has its own error so the tests can tell WHICH check refused a token.
var (
	errTokenMissing   = errors.New("no bearer token")
	errTokenMalformed = errors.New("malformed token")
	errTokenAlg       = errors.New("token algorithm is not HS256")
	errTokenSignature = errors.New("bad token signature")
	errTokenExpired   = errors.New("token expired")
	errTokenAudience  = errors.New("token audience mismatch")
	errTokenIssuer    = errors.New("token issuer mismatch")
	errTokenSubject   = errors.New("token subject is not a user id")
)

type tokenClaims struct {
	Sub   string          `json:"sub"`
	Aud   json.RawMessage `json:"aud"`
	Exp   *float64        `json:"exp"`
	Iss   string          `json:"iss"`
	Email string          `json:"email"`
	Role  string          `json:"role"`
}

type authUser struct {
	ID    string
	Email string
}

func (v *jwtVerifier) Verify(token string) (authUser, error) {
	parts := strings.Split(token, ".")
	if len(parts) != 3 {
		return authUser{}, errTokenMalformed
	}
	hb, err := base64.RawURLEncoding.DecodeString(parts[0])
	if err != nil {
		return authUser{}, errTokenMalformed
	}
	var hdr struct {
		Alg string `json:"alg"`
	}
	if json.Unmarshal(hb, &hdr) != nil {
		return authUser{}, errTokenMalformed
	}
	if hdr.Alg != "HS256" {
		return authUser{}, errTokenAlg
	}
	sig, err := base64.RawURLEncoding.DecodeString(parts[2])
	if err != nil {
		return authUser{}, errTokenMalformed
	}
	mac := hmac.New(sha256.New, v.secret)
	mac.Write([]byte(parts[0] + "." + parts[1]))
	if !hmac.Equal(sig, mac.Sum(nil)) {
		return authUser{}, errTokenSignature
	}
	pb, err := base64.RawURLEncoding.DecodeString(parts[1])
	if err != nil {
		return authUser{}, errTokenMalformed
	}
	var c tokenClaims
	if json.Unmarshal(pb, &c) != nil {
		return authUser{}, errTokenMalformed
	}
	if c.Exp == nil || float64(v.now().Unix()) >= *c.Exp {
		return authUser{}, errTokenExpired
	}
	if !audienceHas(c.Aud, v.audience) {
		return authUser{}, errTokenAudience
	}
	if v.issuer != "" && c.Iss != v.issuer {
		return authUser{}, errTokenIssuer
	}
	if !uuidRE.MatchString(c.Sub) {
		return authUser{}, errTokenSubject
	}
	return authUser{ID: c.Sub, Email: c.Email}, nil
}

// audienceHas: RFC 7519 lets aud be one string or an array of strings.
func audienceHas(raw json.RawMessage, want string) bool {
	if want == "" || len(raw) == 0 {
		return false
	}
	var one string
	if json.Unmarshal(raw, &one) == nil {
		return one == want
	}
	var many []string
	if json.Unmarshal(raw, &many) == nil {
		for _, a := range many {
			if a == want {
				return true
			}
		}
	}
	return false
}

// signHS256 mints an HS256 JWT (the backend's own service_role tokens for GoTrue's admin API).
func signHS256(secret string, claims map[string]any) string {
	enc := func(v any) string {
		b, _ := json.Marshal(v)
		return base64.RawURLEncoding.EncodeToString(b)
	}
	head := enc(map[string]string{"alg": "HS256", "typ": "JWT"}) + "." + enc(claims)
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write([]byte(head))
	return head + "." + base64.RawURLEncoding.EncodeToString(mac.Sum(nil))
}

type userCtxKey struct{}

// requireUser is the ONE gate in front of every /api/* handler (routes() wraps each of them; the
// route-ledger test enumerates the mux to prove it). An unauthenticated or invalid token is a 401.
func (a *app) requireUser(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if a.auth == nil {
			writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "sign-in is not configured on this server"})
			return
		}
		tok, ok := strings.CutPrefix(r.Header.Get("Authorization"), "Bearer ")
		if !ok || tok == "" {
			unauthorized(w, errTokenMissing)
			return
		}
		u, err := a.auth.Verify(strings.TrimSpace(tok))
		if err != nil {
			unauthorized(w, err)
			return
		}
		next.ServeHTTP(w, r.WithContext(context.WithValue(r.Context(), userCtxKey{}, u)))
	})
}

func unauthorized(w http.ResponseWriter, err error) {
	w.Header().Set("WWW-Authenticate", `Bearer realm="rabbit-hole"`)
	writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "sign in required", "reason": err.Error()})
}

// userFrom returns the authenticated user. A handler reached WITHOUT requireUser in front of it is
// a wiring bug: it panics (net/http turns that into a 500 for that request) rather than serving
// anyone's data under an empty user id.
func userFrom(r *http.Request) authUser {
	u, ok := r.Context().Value(userCtxKey{}).(authUser)
	if !ok || u.ID == "" {
		panic("rabbit-hole: an /api handler was reached without requireUser")
	}
	return u
}
