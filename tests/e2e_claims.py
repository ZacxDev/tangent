#!/usr/bin/env python3
"""End-to-end tests for the grounded-claims review page (claims.html, claims.js; server/ground_web.go,
claudedocs/grounding-design.md §3 rule 6).

Run on NixOS (tests/run.sh does this for you):
  nix-shell -p "python3.withPackages(ps: [ps.playwright])" playwright-driver.browsers \
    --run 'python3 tests/e2e_claims.py'

Env:
  RH_BASE_URL   site under test (default http://127.0.0.1:8766 — serve the repo there first)
Args:
  -k <substr>   only run tests whose name contains <substr> (repeatable)

Against a stubbed /api (page.route: no backend), as e2e_books.py:
  claims[list]      signed in, GET /api/ground/claims WITH the bearer; claims grouped by domain (sorted),
                    each with statement, kind, verdict, version, grounds (module, path, quote, a missing
                    one named) and cites (url, quote); server text with markup renders as TEXT.
  claims[review]    ticking Reviewed and Save POSTs /api/ground/review {domain, id, reviewed:true,
                    if_version: the version DISPLAYED} with X-RH-Chat and the bearer, and nothing before
                    the click; the answer's version is shown.
  claims[stale]     a 409 (the claim changed since it was shown) shows the server's refusal and a Reload,
                    and the card keeps the old version; Reload reads the list again.
  claims[signed out] no /api/ground call; the page asks to sign in.
  claims[deep link] claims.html?claim=<domain>/<id> (the Amberstory Atlas's "review this claim" link):
                    with 30 claims above it, the page opens scrolled to that ONE claim (in the viewport),
                    highlighted (data-focus, aria-current) and focused; the others are not; its review
                    form still saves (if_version = the version shown).
  claims[deep link domain] ?domain=<d>&claim=<d>/<id>: GET /api/ground/claims?domain=<d>, only that
                    domain is listed, the claim is highlighted.
  claims[deep link unknown] a claim that is not in the list: the message names it, nothing highlighted;
                    a malformed ?claim / ?domain is ignored (the full list, unfiltered GET).
"""
import json
import os
import sys
import time
import traceback

from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from e2e_lessons import BASE, TestFailure, check  # noqa: E402
from rh_auth_helpers import session_init_script  # noqa: E402

EVIL = "<img src=x onerror=window.__pwned=1>"
TIDE = {"id": "tide-bands", "domain": "peppers", "kind": "fact", "statement": "The intertidal zone has bands. " + EVIL,
        "verdict": "supported", "verdict_reason": None, "confidence": None, "period": None, "region": None, "departs": "",
        "options": [], "note": None, "reviewed": False, "version": 3,
        "grounds": [{"module": "tide-pools", "path": "lesson.concepts[0].explain[0]", "quote": "The higher band dries out.", "status": "ok"},
                    {"module": "gone-pools", "path": "lesson.concepts[1].explain[0]", "quote": "Old text.", "status": "missing"}],
        "cites": [{"title": "Guide", "url": "https://example.org/tide", "quote": "Bands " + EVIL}], "form": None}
PROOF = {"id": "social-proof", "domain": "marketing", "kind": "convention", "statement": "People copy what others do.",
         "verdict": "disputed", "verdict_reason": None, "confidence": None, "period": None, "region": None, "departs": "",
         "options": [], "note": "old note", "reviewed": True, "version": 1, "grounds": [],
         "cites": [{"title": "C", "url": "https://c.example/p", "quote": "q"}], "form": None}


# 30 claims in a domain that sorts first ("aaa"), so peppers/tide-bands starts far below the fold.
FILLERS = [dict(PROOF, id=f"filler-{i:02d}", domain="aaa", statement=f"Filler claim {i}.", reviewed=False, note=None)
           for i in range(30)]


def stub_api(page, signed_in=True, review=None, claims=None):
    """review: (status, body) the POST answers; claims: the list GET answers (filtered by ?domain= as the
    server does). Returns the request log (method, tail, headers, body)."""
    seen = []
    if signed_in:
        page.add_init_script(session_init_script())

    def handle(route):
        req = route.request
        tail = req.url.split("://", 1)[1].split("/", 1)[1]
        tail = tail[tail.index("api/"):]
        path = tail.split("?")[0]
        seen.append((req.method, tail, dict(req.headers), req.post_data))
        if path == "api/ground/claims" and req.method == "GET":
            listed = claims if claims is not None else [PROOF, TIDE]
            q = tail.split("?", 1)[1] if "?" in tail else ""
            domain = dict(p.split("=", 1) for p in q.split("&") if "=" in p).get("domain")
            if domain:
                listed = [c for c in listed if c["domain"] == domain]
            return route.fulfill(status=200, content_type="application/json", body=json.dumps({"claims": listed}))
        if path == "api/ground/review" and req.method == "POST":
            status, body = review or (200, {})
            return route.fulfill(status=status, content_type="application/json", body=json.dumps(body))
        return route.fulfill(status=404, content_type="application/json", body='{"error":"no such route"}')

    page.route("**/api/**", handle)
    return seen


def card(page, full):
    return f'[data-testid="claim"][data-id="{full}"]'


def t_list(page):
    seen = stub_api(page)
    page.goto(f"{BASE}/claims.html")
    page.wait_for_selector(card(page, "peppers/tide-bands"))
    gets = [s for s in seen if s[1] == "api/ground/claims"]
    check(len(gets) == 1 and gets[0][2].get("authorization", "").startswith("Bearer "), f"GET calls {[s[1] for s in seen]}")
    domains = page.eval_on_selector_all('[data-testid="claims-domain"]', "els => els.map(e => e.dataset.domain)")
    check(domains == ["marketing", "peppers"], f"domains {domains}")
    c = card(page, "peppers/tide-bands")
    check(page.inner_text(f'{c} [data-testid="claim-statement"]') == "The intertidal zone has bands. " + EVIL, "statement not shown as text")
    meta = page.inner_text(f'{c} [data-testid="claim-meta"]')
    check(meta == "peppers/tide-bands · fact · supported · version 3", f"meta {meta!r}")
    grounds = page.eval_on_selector_all(f'{c} [data-testid="claim-ground"]', "els => els.map(e => e.innerText)")
    check(len(grounds) == 2 and "tide-pools · lesson.concepts[0].explain[0]" in grounds[0] and "The higher band dries out." in grounds[0], f"grounds {grounds}")
    check("gone-pools" in grounds[1] and "MISSING" in grounds[1], f"missing ground {grounds[1]!r}")
    cite = page.inner_text(f'{c} [data-testid="claim-cite"]')
    check("https://example.org/tide" in cite and ("Bands " + EVIL) in cite, f"cite {cite!r}")
    check(page.is_checked(f'{card(page, "marketing/social-proof")} [data-testid="claim-reviewed"]'), "a reviewed claim shows unticked")
    check(page.input_value(f'{card(page, "marketing/social-proof")} [data-testid="claim-note"]') == "old note", "note not shown")
    check(not [s for s in seen if s[0] == "POST"], "a POST on load")
    page.wait_for_timeout(200)
    check(page.evaluate("window.__pwned") is None, "a handler ran")


def t_review(page):
    seen = stub_api(page, review=(200, {"id": "peppers/tide-bands", "reviewed": True, "version": 4}))
    page.goto(f"{BASE}/claims.html")
    c = card(page, "peppers/tide-bands")
    page.wait_for_selector(c)
    page.check(f'{c} [data-testid="claim-reviewed"]')
    check(not [s for s in seen if s[0] == "POST"], "a POST before Save")
    page.click(f'{c} [data-testid="claim-save"]')
    page.wait_for_function("() => /Saved: reviewed at version 4/.test(document.querySelector('[data-id=\"peppers/tide-bands\"] [data-testid=claim-status]').textContent)")
    posts = [s for s in seen if s[0] == "POST"]
    check(len(posts) == 1 and posts[0][1] == "api/ground/review", f"POSTs {[s[1] for s in posts]}")
    check(json.loads(posts[0][3]) == {"domain": "peppers", "id": "tide-bands", "reviewed": True, "if_version": 3}, f"body {posts[0][3]}")
    check(posts[0][2].get("x-rh-chat") == "1" and posts[0][2].get("authorization", "").startswith("Bearer "), "the POST lacked X-RH-Chat or the bearer")
    meta = page.inner_text(f'{c} [data-testid="claim-meta"]')
    check(meta == "peppers/tide-bands · fact · supported · version 4 · reviewed", f"meta after save {meta!r}")


def t_stale(page):
    refusal = "stale: the claim is at version 5, you reviewed version 3; reload it and review again"
    seen = stub_api(page, review=(409, {"error": refusal, "version": 5}))
    page.goto(f"{BASE}/claims.html")
    c = card(page, "peppers/tide-bands")
    page.wait_for_selector(c)
    page.check(f'{c} [data-testid="claim-reviewed"]')
    page.fill(f'{c} [data-testid="claim-note"]', "read it")
    page.click(f'{c} [data-testid="claim-save"]')
    page.wait_for_selector(f'{c} [data-testid="claims-reload"]')
    status = page.inner_text(f'{c} [data-testid="claim-status"]')
    check(status.startswith("Not saved: " + refusal), f"status {status!r}")
    posts = [s for s in seen if s[0] == "POST"]
    check(json.loads(posts[0][3]) == {"domain": "peppers", "id": "tide-bands", "reviewed": True, "note": "read it", "if_version": 3}, f"body {posts[0][3]}")
    check("version 3" in page.inner_text(f'{c} [data-testid="claim-meta"]'), "the card claims a version it was not given")
    page.click(f'{c} [data-testid="claims-reload"]')
    page.wait_for_function("() => document.querySelectorAll('[data-testid=claim]').length === 2")
    check(len([s for s in seen if s[1] == "api/ground/claims"]) == 2, "Reload did not read the list again")


def t_signed_out(page):
    seen = stub_api(page, signed_in=False)
    page.goto(f"{BASE}/claims.html")
    page.wait_for_function("() => /Sign in to review/.test(document.querySelector('[data-testid=claims-message]').textContent)")
    page.wait_for_timeout(200)
    check(not [s for s in seen if s[1].startswith("api/ground")], f"calls while signed out: {[s[1] for s in seen]}")


def focused(page):
    """data-id of every highlighted card."""
    return page.eval_on_selector_all('[data-testid="claim"][data-focus="true"]', "els => els.map(e => e.dataset.id)")


def in_viewport(page, sel):
    return page.eval_on_selector(sel, "e => { const r = e.getBoundingClientRect(); return r.top >= 0 && r.bottom <= window.innerHeight; }")


def t_deep_link(page):
    seen = stub_api(page, claims=FILLERS + [PROOF, TIDE], review=(200, {"id": "peppers/tide-bands", "reviewed": True, "version": 4}))
    page.goto(f"{BASE}/claims.html?claim=peppers/tide-bands")
    c = card(page, "peppers/tide-bands")
    page.wait_for_selector(f'{c}[data-focus="true"]')
    check(focused(page) == ["peppers/tide-bands"], f"highlighted {focused(page)}")
    check(page.get_attribute(c, "aria-current") == "true", "the focused card lacks aria-current")
    check(page.evaluate("document.activeElement && document.activeElement.dataset.id") == "peppers/tide-bands", "the card is not focused")
    # No wait: the jump must already be done when the focus mark lands. styles.css makes html scroll
    # smoothly, and a smooth scroll measured mid-layout stopped short of the card under load; an instant
    # jump after the message is set is in view at once (a wait here hid the animation on an idle machine).
    check(in_viewport(page, c), "the claim is not scrolled into view")
    check(not in_viewport(page, card(page, "aaa/filler-00")), "the page did not scroll (the first filler is still in view)")
    gets = [s for s in seen if s[1].startswith("api/ground/claims")]
    check([g[1] for g in gets] == ["api/ground/claims"], f"GETs {[g[1] for g in gets]}")
    page.check(f'{c} [data-testid="claim-reviewed"]')
    page.click(f'{c} [data-testid="claim-save"]')
    page.wait_for_function("() => /Saved: reviewed at version 4/.test(document.querySelector('[data-id=\"peppers/tide-bands\"] [data-testid=claim-status]').textContent)")
    posts = [s for s in seen if s[0] == "POST"]
    check(len(posts) == 1 and json.loads(posts[0][3]) == {"domain": "peppers", "id": "tide-bands", "reviewed": True, "if_version": 3}, f"POSTs {posts}")


def t_deep_link_domain(page):
    seen = stub_api(page, claims=FILLERS + [PROOF, TIDE])
    page.goto(f"{BASE}/claims.html?domain=peppers&claim=peppers/tide-bands")
    page.wait_for_selector(f'{card(page, "peppers/tide-bands")}[data-focus="true"]')
    gets = [s[1] for s in seen if s[1].startswith("api/ground/claims")]
    check(gets == ["api/ground/claims?domain=peppers"], f"GETs {gets}")
    domains = page.eval_on_selector_all('[data-testid="claims-domain"]', "els => els.map(e => e.dataset.domain)")
    check(domains == ["peppers"], f"domains {domains}")
    check(focused(page) == ["peppers/tide-bands"], f"highlighted {focused(page)}")


def t_deep_link_unknown(page):
    stub_api(page)
    page.goto(f"{BASE}/claims.html?claim=peppers/no-such-claim")
    page.wait_for_selector(card(page, "peppers/tide-bands"))
    msg = page.inner_text('[data-testid="claims-message"]')
    check(msg == "2 claims. peppers/no-such-claim is not among them.", f"message {msg!r}")
    check(focused(page) == [], f"highlighted {focused(page)}")
    page2 = page.context.new_page()
    seen = stub_api(page2)
    page2.goto(f"{BASE}/claims.html?domain=Bad_Domain&claim=not a claim")
    page2.wait_for_selector(card(page2, "peppers/tide-bands"))
    gets = [s[1] for s in seen if s[1].startswith("api/ground/claims")]
    check(gets == ["api/ground/claims"], f"a malformed domain reached the GET: {gets}")
    check(focused(page2) == [], f"highlighted {focused(page2)}")
    msg = page2.inner_text('[data-testid="claims-message"]')
    check(msg == "2 claims.", f"message {msg!r}")


TESTS = [
    ("claims[list: by domain, evidence, version, bearer, escaped]", t_list),
    ("claims[review: Save POSTs if_version = the version shown, with X-RH-Chat]", t_review),
    ("claims[stale: a 409 shows the refusal and Reload; the old version stays]", t_stale),
    ("claims[signed out: no call, asks to sign in]", t_signed_out),
    ("claims[deep link: ?claim= scrolls to, highlights and focuses one claim; its review still saves]", t_deep_link),
    ("claims[deep link domain: ?domain= filters the GET and the list]", t_deep_link_domain),
    ("claims[deep link unknown: named in the message; malformed params ignored]", t_deep_link_unknown),
]


def main():
    filters = [sys.argv[i + 1] for i, a in enumerate(sys.argv) if a == "-k" and i + 1 < len(sys.argv)]
    passed = failed = 0
    started = time.time()
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        for name, fn in [t for t in TESTS if not filters or any(f in t[0] for f in filters)]:
            context = browser.new_context(viewport={"width": 1280, "height": 900})
            page = context.new_page()
            errors = []
            page.on("pageerror", lambda exc, errors=errors: errors.append(str(exc)))
            page.set_default_timeout(5000)
            t0 = time.time()
            try:
                fn(page)
                check(not errors, f"pageerror(s): {errors}")
                print(f"PASS {name} ({time.time() - t0:.1f}s)", flush=True)
                passed += 1
            except Exception as exc:  # noqa: BLE001 — report every failure, keep going
                message = str(exc).splitlines()[0] if str(exc) else exc.__class__.__name__
                if not isinstance(exc, TestFailure):
                    message = f"{exc.__class__.__name__}: {message}"
                if errors:
                    message += f" | pageerrors: {errors}"
                print(f"FAIL {name}: {message} ({time.time() - t0:.1f}s)", flush=True)
                if os.environ.get("RH_TRACE"):
                    traceback.print_exc()
                failed += 1
            finally:
                context.close()
        browser.close()
    print(f"\n{passed} passed, {failed} failed, {passed + failed} total in {time.time() - started:.0f}s")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
