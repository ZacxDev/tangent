package main

import (
	"context"
	"crypto/hmac"
	"crypto/sha256"
	"encoding/base64"
	"encoding/json"
	"net/http"
	"testing"
	"time"
)

const (
	testSecret = "test-gotrue-jwt-secret-0123456789abcdef0123456789"
	// testUser is the LEGACY thread owner in testApp (so the pre-accounts tests' sessionIDFor(slug)
	// expectations still describe its threads); testUserB is anyone else.
	testUser  = "11111111-1111-4111-8111-111111111111"
	testUserB = "22222222-2222-4222-8222-222222222222"
)

func testVerifier() *jwtVerifier { return newJWTVerifier(testSecret, "authenticated", "") }

func signJWT(secret string, header, claims map[string]any) string {
	enc := func(v any) string {
		b, _ := json.Marshal(v)
		return base64.RawURLEncoding.EncodeToString(b)
	}
	head := enc(header) + "." + enc(claims)
	mac := hmac.New(sha256.New, []byte(secret))
	mac.Write([]byte(head))
	return head + "." + base64.RawURLEncoding.EncodeToString(mac.Sum(nil))
}

// goTrueClaims is the claim set GoTrue v2.197.0 puts in an access token (measured from a real
// password sign-in, tests/accounts/compose.yaml), for `user`.
func goTrueClaims(user string) map[string]any {
	now := time.Now().Unix()
	return map[string]any{
		"iss": "http://127.0.0.1:8815/auth/v1", "sub": user, "aud": "authenticated",
		"exp": now + 3600, "iat": now, "email": user[:8] + "@example.test", "role": "authenticated",
		"aal": "aal1", "session_id": "33333333-3333-4333-8333-333333333333", "is_anonymous": false,
	}
}

func tokenFor(t *testing.T, user string) string {
	t.Helper()
	return signJWT(testSecret, map[string]any{"alg": "HS256", "typ": "JWT"}, goTrueClaims(user))
}

func authGet(t *testing.T, url string) (*http.Response, error) {
	t.Helper()
	req, _ := http.NewRequest(http.MethodGet, url, nil)
	req.Header.Set("Authorization", "Bearer "+tokenFor(t, testUser))
	return http.DefaultClient.Do(req)
}

// openTestGate: the chat gate open for the test users (GoTrue lists exactly them).
func openTestGate(t *testing.T) *chatGate {
	t.Helper()
	g := newChatGate(parseAllowedUsers(testUser+","+testUserB+","+testUserC), func(context.Context) ([]string, error) {
		return []string{testUser, testUserB, testUserC}, nil
	})
	g.Check(context.Background())
	if !g.Open() {
		t.Fatal("test gate did not open")
	}
	return g
}
