"""Shared by the e2e suites: mint a GoTrue-shaped HS256 access token, and seed a signed-in session.

e2e_chat.py runs the backend with GOTRUE_JWT_SECRET=TEST_JWT_SECRET and no GoTrue at all: it seeds
the browser's session (localStorage `rabbit-hole-auth-v1`, the shape auth.js writes) with a token
minted here. e2e_accounts.py signs in through a REAL GoTrue instead, and uses mint() only for the
admin API and for negative cases.
"""
import base64
import hashlib
import hmac
import json
import time

TEST_JWT_SECRET = "rh-test-jwt-secret-0123456789abcdef0123456789abcdef"
CHAT_TEST_USER = "11111111-1111-4111-8111-111111111111"


def _b64(raw):
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode()


def mint(claims, secret=TEST_JWT_SECRET, alg="HS256"):
    head = _b64(json.dumps({"alg": alg, "typ": "JWT"}).encode()) + "." + _b64(json.dumps(claims).encode())
    sig = hmac.new(secret.encode(), head.encode(), hashlib.sha256).digest()
    return head + "." + _b64(sig)


def user_token(user_id, email="learner@example.test", ttl=3600, aud="authenticated", iss=None):
    now = int(time.time())
    claims = {"sub": user_id, "aud": aud, "exp": now + ttl, "iat": now, "email": email, "role": "authenticated"}
    if iss:
        claims["iss"] = iss
    return mint(claims)


def service_token(ttl=300):
    now = int(time.time())
    return mint({"role": "service_role", "iat": now, "exp": now + ttl})


def session_init_script(user_id=CHAT_TEST_USER, email="learner@example.test"):
    """An add_init_script body that signs the page in before any app script runs."""
    session = {
        "access_token": user_token(user_id, email),
        "refresh_token": "not-used-no-gotrue-in-this-suite",
        "expires_at": int(time.time()) + 3600,
        "user": {"id": user_id, "email": email},
    }
    return f"try {{ localStorage.setItem('rabbit-hole-auth-v1', {json.dumps(json.dumps(session))}); }} catch (e) {{}}"
