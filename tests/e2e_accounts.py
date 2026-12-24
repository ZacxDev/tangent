#!/usr/bin/env python3
"""End-to-end tests for accounts + progress sync (Playwright, sync API), against a REAL GoTrue.

Brings up tests/accounts/compose.yaml (GoTrue v2.197.0 — the image the reference deployment pins — its Postgres,
and a mailpit SMTP sink), runs the REAL Go backend in front of it (/auth/v1 proxy, JWT check,
progress store on that Postgres as the least-privilege rh_app login) with tests/fake_agent.py as the
chat agent, and drives the app in Chromium.

Run on NixOS (tests/run.sh does this; needs docker):
  nix-shell -p go "python3.withPackages(ps: [ps.playwright])" playwright-driver.browsers \
    --run 'python3 tests/e2e_accounts.py'

Env: RH_SERVER_BIN        a prebuilt backend binary (default: go build ./server into a temp dir)
     RH_ACCOUNTS_KEEP=1   leave the compose stack up afterwards (it is reused if already up)
Args: -k <substr>         only run tests whose name contains <substr> (repeatable)

Prints "PASS <name>" / "FAIL <name>: <message>" per test, then a summary; exit 1 on failure.
Ports (127.0.0.1): 8811 postgres, 8812 gotrue, 8813/8814 mailpit, 8815 the backend under test
(GoTrue builds its email links from that origin, so it is fixed per run). RH_ACCOUNTS_PORT_BASE=N moves
all five to N..N+4 and the compose project to rh-accounts-test-N, so a second checkout can run the suite
at the same time.
"""
import json
import os
import re
import socket
import subprocess
import sys
import tempfile
import time
import traceback
import urllib.error
import urllib.request

from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rh_auth_helpers import TEST_JWT_SECRET, service_token, user_token  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
COMPOSE = os.path.join(ROOT, "tests", "accounts", "compose.yaml")
PORT_BASE = int(os.environ.get("RH_ACCOUNTS_PORT_BASE", "8811"))
PROJECT = "rh-accounts-test" if PORT_BASE == 8811 else f"rh-accounts-test-{PORT_BASE}"
GOTRUE = f"http://127.0.0.1:{PORT_BASE + 1}"
MAILPIT = f"http://127.0.0.1:{PORT_BASE + 3}"
APP_PORT = PORT_BASE + 4
BASE = f"http://127.0.0.1:{APP_PORT}"
DB_URL = f"postgres://rh_app:rh-app-test-password@127.0.0.1:{PORT_BASE}/rabbit_hole?sslmode=disable"
COMPOSE_ENV = dict(os.environ, RH_PG_PORT=str(PORT_BASE), RH_GOTRUE_PORT=str(PORT_BASE + 1), RH_SMTP_PORT=str(PORT_BASE + 2),
                   RH_MAILPIT_PORT=str(PORT_BASE + 3), RH_APP_PORT=str(APP_PORT))
LESSON_KEY = "rabbit-hole-lessons-v1"
SLUG, SLUG2, SLUG3 = "game-theory", "power-laws", "neuroplasticity"
PASSWORD = "correct-horse-battery-9"
FAKE_OC = 0


class TestFailure(AssertionError):
    pass


def check(condition, message):
    if not condition:
        raise TestFailure(message)


def free_port():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def http(method, url, body=None, token=None, headers=None, timeout=10):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(url, data=data, method=method)
    if body is not None:
        req.add_header("Content-Type", "application/json")
    if token:
        req.add_header("Authorization", f"Bearer {token}")
    for k, v in (headers or {}).items():
        req.add_header(k, v)
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            raw = r.read()
            try:
                return r.status, json.loads(raw) if raw else None
            except ValueError:
                return r.status, raw.decode(errors="replace")
    except urllib.error.HTTPError as e:
        raw = e.read()
        try:
            return e.code, json.loads(raw)
        except Exception:  # noqa: BLE001
            return e.code, raw.decode(errors="replace")


def wait_http(url, timeout=60):
    end = time.time() + timeout
    while time.time() < end:
        try:
            with urllib.request.urlopen(url, timeout=1) as r:
                if r.status < 500:
                    return
        except urllib.error.HTTPError as e:
            if e.code < 500:
                return
        except Exception:  # noqa: BLE001
            pass
        time.sleep(0.2)
    raise RuntimeError(f"{url} did not come up")


# ---------------------------------------------------------------- accounts (admin API, test-only)

def create_user(email, password=PASSWORD):
    code, body = http("POST", f"{GOTRUE}/admin/users", {"email": email, "password": password, "email_confirm": True}, token=service_token())
    check(code == 200, f"admin create {email}: {code} {body}")
    return body["id"]


def all_user_ids():
    code, body = http("GET", f"{GOTRUE}/admin/users?page=1&per_page=1000", token=service_token())
    check(code == 200, f"admin list: {code}")
    return [u["id"] for u in body["users"]]


def password_token(email, password=PASSWORD):
    code, body = http("POST", f"{GOTRUE}/token?grant_type=password", {"email": email, "password": password})
    check(code == 200, f"password grant for {email}: {code} {body}")
    return body["access_token"]


def server_progress(email):
    code, body = http("GET", f"{BASE}/api/progress", token=password_token(email))
    check(code == 200, f"GET /api/progress: {code} {body}")
    return body


# ---------------------------------------------------------------- mail (mailpit)

def clear_mail():
    http("DELETE", f"{MAILPIT}/api/v1/messages")


def wait_mail(to, subject_has, timeout=20):
    end = time.time() + timeout
    while time.time() < end:
        _, listing = http("GET", f"{MAILPIT}/api/v1/messages")
        for m in (listing or {}).get("messages", []):
            if any(a.get("Address") == to for a in m.get("To", [])) and subject_has in m.get("Subject", ""):
                _, full = http("GET", f"{MAILPIT}/api/v1/message/{m['ID']}")
                return full
        time.sleep(0.3)
    raise TestFailure(f"no email to {to} with subject containing {subject_has!r} within {timeout}s")


def link_in(mail):
    found = re.findall(r"https?://[^\s\"')<>]+", mail.get("Text", "") + " " + mail.get("HTML", ""))
    links = [u.replace("&amp;", "&") for u in found if "token=" in u]
    check(links, f"no token link in the email: {mail.get('Text', '')[:300]}")
    return links[0]


# ---------------------------------------------------------------- page helpers

def open_app(page, path="/"):
    page.goto(f"{BASE}{path}")
    page.wait_for_selector(".rh-account")


def open_topic(page, slug):
    page.goto(f"{BASE}/?t={slug}#{slug}")
    page.wait_for_selector('[data-testid="lesson-screen"]')


def account(page):
    return page.locator(".rh-account")


def signed_in_as(page):
    return page.evaluate("() => (window.RHAuth.user() || {}).email || null")


def sync_count(page):
    return int(page.evaluate("() => document.querySelector('.rh-account').dataset.syncCount || '0'"))


def wait_synced(page, after, timeout=10000):
    """Until a sync newer than `after` completed and the bar says synced."""
    page.wait_for_function(
        "n => { const b = document.querySelector('.rh-account'); return b.dataset.sync === 'synced' && Number(b.dataset.syncCount || 0) > n; }",
        arg=after, timeout=timeout)


def sign_in(page, email, password=PASSWORD):
    page.click('[data-testid="account-action"]')
    page.wait_for_selector("#rh-auth-dialog[open]")
    page.fill("#rh-auth-email", email)
    page.fill("#rh-auth-password", password)
    page.click('[data-testid="auth-submit"]')


def explored_locally(page):
    return set(page.evaluate("() => JSON.parse(localStorage.getItem('rabbit-hole-field-guide-read-v1') || '[]')"))


def show_topic(page, slug):
    """Open a topic WITHOUT reloading the page (a reload would restart the sync counter)."""
    page.evaluate("s => openTopic(s)", slug)
    page.wait_for_function("s => location.hash === '#' + s && lessonRun && lessonRun.slug === s", arg=slug)


def lessons_locally(page):
    return set(json.loads(page.evaluate(f"() => localStorage.getItem('{LESSON_KEY}') || '{{}}'")))


def lesson_place(page, slug):
    return (json.loads(page.evaluate(f"() => localStorage.getItem('{LESSON_KEY}') || '{{}}'")).get(slug) or {}).get("screen")


def step_lesson(page, slug):
    """The learner's progress unit now: open the topic's lesson and move one screen (intro -> first idea)."""
    show_topic(page, slug)
    page.click("#lesson-next")
    page.wait_for_function("([k, s]) => (JSON.parse(localStorage.getItem(k) || '{}')[s] || {}).screen !== undefined", arg=[LESSON_KEY, slug])


def advance_screens(page, n):
    """Move n screens forward in the open lesson (answers checks right, guesses on predictions)."""
    data = page.evaluate("lessonRun.lesson")
    start = page.evaluate("lessonRun.index")
    for _ in range(80):
        if page.evaluate("lessonRun.index") >= start + n:
            return
        kind = page.get_attribute('[data-testid="lesson-screen"]', "data-screen")
        if kind == "hook" and page.locator("[data-predict]").count() and not page.locator('[data-testid="predict-reveal"]').count():
            page.click('[data-predict="0"]')
        if kind == "check":
            cid = page.get_attribute('[data-testid="lesson-screen"]', "data-concept")
            concept = next(c for c in data["concepts"] if c["id"] == cid)
            page.click(f'[data-option-index="{next(i for i, o in enumerate(concept["check"]["options"]) if o.get("correct"))}"]')
        if kind == "activity":
            raise TestFailure("advance_screens stops before activities")
        page.click("#lesson-next")
    raise TestFailure(f"could not advance {n} screens")


def seed_script(read, tutor, narration, lessons=None):
    """Seeds localStorage ONCE per context (add_init_script runs on every navigation)."""
    return ("if (!localStorage.getItem('__rh_seeded')) {"
            f"localStorage.setItem('rabbit-hole-field-guide-read-v1', {json.dumps(json.dumps(read))});"
            f"localStorage.setItem('rabbit-hole-field-guide-tutor-v1', {json.dumps(json.dumps(tutor))});"
            f"localStorage.setItem('rabbit-hole-narration-v1', {json.dumps(json.dumps(narration))});"
            + (f"localStorage.setItem('{LESSON_KEY}', {json.dumps(json.dumps(lessons))});" if lessons is not None else "")
            + "localStorage.setItem('__rh_seeded', '1'); }")


# ---------------------------------------------------------------- tests

def t_sign_in_with_password(browser, users):
    page = new_page(browser)
    open_app(page)
    check(account(page).get_attribute("data-signed-in") == "false", "signed in before signing in")
    before = sync_count(page)
    sign_in(page, users["alice"])
    page.wait_for_function("() => document.querySelector('.rh-account').dataset.signedIn === 'true'")
    check(page.inner_text('[data-testid="account-who"]') == users["alice"], f"bar shows {page.inner_text('[data-testid=account-who]')!r}")
    check(not page.locator("#rh-auth-dialog[open]").count(), "dialog still open after signing in")
    wait_synced(page, before)
    check("synced" in page.inner_text('[data-testid="sync-status"]').lower(), "no 'synced' status")
    # The session survives a reload (localStorage), and the token is a real GoTrue token the
    # backend accepts.
    page.reload()
    page.wait_for_selector(".rh-account[data-signed-in='true']")
    code = page.evaluate("async () => (await window.RHAuth.fetch('api/progress')).status")
    check(code == 200, f"/api/progress with the session's token = {code}")


def t_wrong_password_is_refused(browser, users):
    page = new_page(browser)
    open_app(page)
    sign_in(page, users["alice"], "not-the-password-1")
    page.wait_for_function("() => document.querySelector('#rh-auth-msg').textContent.length > 0")
    msg = page.inner_text('[data-testid="auth-message"]')
    check("do not match" in msg, f"wrong-password message = {msg!r}")
    check(page.get_attribute("#rh-auth-msg", "role") == "alert", "error is not announced (role=alert)")
    check(signed_in_as(page) is None, "signed in with a wrong password")
    check(page.evaluate("() => localStorage.getItem('rabbit-hole-auth-v1')") is None, "a session was stored")


def t_sign_out(browser, users):
    page = new_page(browser)
    open_app(page)
    sign_in(page, users["alice"])
    page.wait_for_selector(".rh-account[data-signed-in='true']")
    token = page.evaluate("() => JSON.parse(localStorage.getItem('rabbit-hole-auth-v1')).refresh_token")
    page.click('[data-testid="account-action"]')  # "Sign out"
    page.wait_for_selector(".rh-account[data-signed-in='false']")
    check(page.evaluate("() => localStorage.getItem('rabbit-hole-auth-v1')") is None, "session left in storage after sign-out")
    code = page.evaluate("async () => (await window.RHAuth.fetch('api/progress')).status")
    check(code == 401, f"/api/progress after sign-out = {code}")
    # The refresh token was revoked server-side (POST /logout went through the proxy).
    time.sleep(0.5)
    code, body = http("POST", f"{BASE}/auth/v1/token?grant_type=refresh_token", {"refresh_token": token})
    check(code in (400, 401, 403), f"the signed-out refresh token still works: {code} {body}")


def t_magic_link_sign_in(browser, users):
    clear_mail()
    page = new_page(browser)
    open_app(page)
    page.click('[data-testid="account-action"]')
    page.fill("#rh-auth-email", users["bob"])
    page.click('[data-testid="auth-magic"]')
    page.wait_for_function("() => document.querySelector('#rh-auth-msg').textContent.includes('on its way')")
    mail = wait_mail(users["bob"], "sign-in link")
    check(mail["From"]["Address"] == "noreply@example.test", f"sent from {mail['From']}")
    link = link_in(mail)
    check(link.startswith(f"{BASE}/?token="), f"link does not land on the app: {link}")
    # Opening the link does not sign in by itself (a mail scanner fetching it spends nothing).
    page.goto(link)
    page.wait_for_selector('#rh-auth-dialog[open] [data-testid="auth-verify"]')
    check("token=" not in page.url, f"the token stayed in the address bar: {page.url}")
    check(signed_in_as(page) is None, "signed in before pressing Continue")
    page.click('[data-testid="auth-verify"]')
    page.wait_for_selector(".rh-account[data-signed-in='true']")
    check(signed_in_as(page) == users["bob"], f"signed in as {signed_in_as(page)}")
    # A spent link cannot be used twice.
    page2 = new_page(browser)
    page2.goto(link)
    page2.click('[data-testid="auth-verify"]')
    page2.wait_for_function("() => document.querySelector('#rh-auth-msg').textContent.includes('expired or was already used')")
    check(signed_in_as(page2) is None, "a used magic link signed in again")


def t_password_reset_by_email(browser, users):
    clear_mail()
    page = new_page(browser)
    open_app(page)
    page.click('[data-testid="account-action"]')
    page.fill("#rh-auth-email", users["carol"])
    page.click('[data-testid="auth-recover"]')
    page.wait_for_function("() => document.querySelector('#rh-auth-msg').textContent.includes('on its way')")
    page.goto(link_in(wait_mail(users["carol"], "Reset")))
    page.click('[data-testid="auth-verify"]')
    page.wait_for_selector('#rh-auth-dialog[open] [data-panel="password"]:not([hidden])')
    page.fill("#rh-auth-new", "a-brand-new-pass-7")
    page.fill("#rh-auth-new2", "a-brand-new-pass-7")
    page.click('[data-testid="auth-save-password"]')
    page.wait_for_function("() => document.querySelector('#rh-auth-msg').textContent.includes('Password saved')")
    code, _ = http("POST", f"{GOTRUE}/token?grant_type=password", {"email": users["carol"], "password": "a-brand-new-pass-7"})
    check(code == 200, f"the new password does not work: {code}")
    code, _ = http("POST", f"{GOTRUE}/token?grant_type=password", {"email": users["carol"], "password": PASSWORD})
    check(code == 400, f"the old password still works: {code}")


def t_first_sign_in_imports_local_progress(browser, users):
    email = users["dana"]
    # The account already has progress from another device: one topic, one review, narration prefs.
    tok = password_token(email)
    code, _ = http("PUT", f"{BASE}/api/progress", {
        "explored": {SLUG2: 1000},
        "tutor": {SLUG2: {"checks": {"lesson:tail": {"rating": "clear", "streak": 1, "reviewedAt": 1000, "dueAt": 86401000}}}},
        "narration": {"prefs": {"autoplay": True, "rate": 1.5}, "updatedAt": 5000},
        "lessons": {SLUG2: {"screen": "recap", "index": 17, "updatedAt": 4000, "completedAt": 4000, "firstTry": {"correct": 3, "total": 5}, "state": None}},
    }, token=tok)
    check(code == 200, f"seeding the account: {code}")
    # This device has its own progress from before accounts existed.
    now = int(time.time() * 1000)
    context = new_context(browser)
    context.add_init_script(seed_script(
        [SLUG], {SLUG: {"checks": {"lesson:payoff": {"rating": "revisit", "streak": 0, "reviewedAt": now, "dueAt": now + 86400000}}}},
        {"autoplay": False, "rate": 1},
        {SLUG: {"screen": "recap", "index": 20, "updatedAt": now, "completedAt": now, "firstTry": {"correct": 5, "total": 5}, "state": None}}))
    page = context.new_page()
    open_app(page)
    before = sync_count(page)
    sign_in(page, email)
    wait_synced(page, before)
    got = server_progress(email)
    check(set(got["explored"]) == {SLUG, SLUG2}, f"server explored = {sorted(got['explored'])}, want both devices'")
    check(set(got["tutor"]) == {SLUG, SLUG2}, f"server tutor topics = {sorted(got['tutor'])}")
    check(got["tutor"][SLUG]["checks"]["lesson:payoff"]["rating"] == "revisit", "this device's review was not imported")
    check(got["tutor"][SLUG2]["checks"]["lesson:tail"]["rating"] == "clear", "the account's review was lost")
    # Prefs that predate the sync bookkeeping never beat the account's (they get time 1).
    check(got["narration"]["prefs"] == {"autoplay": True, "rate": 1.5}, f"narration = {got['narration']}")
    check(set(got["lessons"]) == {SLUG, SLUG2} and all(got["lessons"][s]["completedAt"] for s in (SLUG, SLUG2)), f"server lessons = {got['lessons']}")
    # And the device now shows the union too: legacy explored kept, completed lessons counted.
    check(explored_locally(page) == {SLUG, SLUG2}, f"device explored = {explored_locally(page)}")
    check(lessons_locally(page) == {SLUG, SLUG2}, f"device lessons = {lessons_locally(page)}")
    check(page.inner_text("#progress-count").startswith("2 /"), f"sidebar count of completed lessons = {page.inner_text('#progress-count')}")


def t_empty_device_never_erases_the_account(browser, users):
    email = users["erin"]
    tok = password_token(email)
    http("PUT", f"{BASE}/api/progress", {"explored": {SLUG3: 2000}, "tutor": {SLUG3: {"checks": {"lesson:x": {"rating": "clear", "streak": 2, "reviewedAt": 2000, "dueAt": 3000}}}}}, token=tok)
    page = new_page(browser)  # a fresh device: nothing in localStorage
    open_app(page)
    before = sync_count(page)
    sign_in(page, email)
    wait_synced(page, before)
    got = server_progress(email)
    check(SLUG3 in got["explored"] and "lesson:x" in got["tutor"].get(SLUG3, {}).get("checks", {}), f"an empty device erased the account: {got}")
    check(explored_locally(page) == {SLUG3}, f"device did not receive the account's progress: {explored_locally(page)}")


def t_two_devices_converge(browser, users):
    email = users["frank"]
    a, b = new_page(browser), new_page(browser)
    for p in (a, b):
        open_app(p)
        n = sync_count(p)
        sign_in(p, email)
        wait_synced(p, n)
    n = sync_count(a)
    step_lesson(a, SLUG)
    wait_synced(a, n)
    nb = sync_count(b)
    b.evaluate("() => window.dispatchEvent(new Event('focus'))")  # the learner switches to device B
    wait_synced(b, nb)
    check(SLUG in lessons_locally(b), f"device B did not get A's progress: {lessons_locally(b)}")
    check(b.locator(f'#topic-nav [data-topic="{SLUG}"] [data-nav-status="in-progress"]').count() == 1, "device B sidebar does not show A's lesson in progress")
    # And back: B starts another lesson, A picks it up; neither loses the other's.
    nb = sync_count(b)
    step_lesson(b, SLUG2)
    wait_synced(b, nb)
    na = sync_count(a)
    a.evaluate("() => window.dispatchEvent(new Event('focus'))")
    wait_synced(a, na)
    check(lessons_locally(a) == {SLUG, SLUG2} == lessons_locally(b), f"A={lessons_locally(a)} B={lessons_locally(b)}")
    check(set(server_progress(email)["lessons"]) == {SLUG, SLUG2}, "server is not the union")


def t_offline_then_online_syncs(browser, users):
    email = users["gina"]
    context = new_context(browser)
    page = context.new_page()
    open_app(page)
    n = sync_count(page)
    sign_in(page, email)
    wait_synced(page, n)
    show_topic(page, SLUG)  # opened while online; then the network goes
    context.set_offline(True)
    page.click("#lesson-next")
    page.wait_for_function("() => document.querySelector('.rh-account').dataset.sync === 'offline'", timeout=10000)
    check("offline" in page.inner_text('[data-testid="sync-status"]').lower(), "no offline status shown")
    check(SLUG in lessons_locally(page), "offline change not kept locally")
    check(SLUG not in server_progress(email)["lessons"], "the server has it while the device was offline?")
    n = sync_count(page)
    context.set_offline(False)
    wait_synced(page, n, timeout=15000)
    check(SLUG in server_progress(email)["lessons"], "the offline change never reached the server")


def t_other_account_does_not_inherit_device_progress(browser, users):
    page = new_page(browser)
    open_app(page)
    n = sync_count(page)
    sign_in(page, users["hank"])
    wait_synced(page, n)
    step_lesson(page, SLUG)
    page.wait_for_function("() => document.querySelector('.rh-account').dataset.sync === 'synced'")
    page.click('[data-testid="account-action"]')  # sign out; the device keeps hank's progress locally
    page.wait_for_selector(".rh-account[data-signed-in='false']")
    n = sync_count(page)
    sign_in(page, users["ivy"])
    wait_synced(page, n)
    check(server_progress(users["ivy"])["lessons"] == {}, "ivy's account received hank's progress")
    check(lessons_locally(page) == set(), f"ivy's device still shows hank's progress: {lessons_locally(page)}")


def t_a_device_with_a_clock_a_year_ahead_cannot_wipe_progress(browser, users):
    email = users["jack"]
    skewed = new_context(browser)
    skewed.add_init_script("{ const off = 365 * 864e5, now = Date.now; Date.now = () => now() + off; }")
    a = skewed.new_page()
    a.set_default_timeout(8000)
    open_app(a)
    n = sync_count(a)
    sign_in(a, email)
    wait_synced(a, n)
    n = sync_count(a)
    step_lesson(a, SLUG)
    wait_synced(a, n)  # the lesson reaches the server BEFORE the reset, or the reset proves nothing
    check(SLUG in server_progress(email)["lessons"], "the skewed device's lesson never reached the server")
    n = sync_count(a)
    a.click("#reset-progress")  # stamped a year in the future by this device's clock
    a.click("#rh-confirm-ok")
    wait_synced(a, n)
    check(SLUG not in server_progress(email)["lessons"], "the skewed device's own lesson outlived its reset")
    got = server_progress(email)
    check(got["exploredResetAt"] <= int(time.time() * 1000) + 1000, f"the server stored a future reset: {got['exploredResetAt']}")
    b = new_page(browser)  # a normal device explores a topic AFTER that reset (real time)
    open_app(b)
    n = sync_count(b)
    sign_in(b, email)
    wait_synced(b, n)
    n = sync_count(b)
    step_lesson(b, SLUG2)
    wait_synced(b, n)
    check(SLUG2 in server_progress(email)["lessons"], "a lesson started after the future-stamped reset was dropped on the server")
    n = sync_count(a)
    a.evaluate("() => window.dispatchEvent(new Event('focus'))")
    wait_synced(a, n)
    check(SLUG2 in lessons_locally(a), f"the skewed device drops other devices' progress: {lessons_locally(a)}")


def t_resume_follows_the_learner_across_devices(browser, users):
    """Advance 5 screens on device A; device B (same account) opens the topic on that exact screen.
    Then B moves on while A still has the lesson open: on its next sync A follows to B's newer place
    (instead of showing the old one, where its next click would save over B's)."""
    email = users["kate"]
    a, b = new_page(browser), new_page(browser)
    for p in (a, b):
        open_app(p)
        n = sync_count(p)
        sign_in(p, email)
        wait_synced(p, n)
    n = sync_count(a)
    show_topic(a, SLUG)
    advance_screens(a, 5)
    key_a = a.evaluate("lessonRun.screens[lessonRun.index].key")
    wait_synced(a, n)
    check(server_progress(email)["lessons"][SLUG]["screen"] == key_a, f"server place = {server_progress(email)['lessons'].get(SLUG)}, A shows {key_a}")
    nb = sync_count(b)
    b.evaluate("() => window.dispatchEvent(new Event('focus'))")
    wait_synced(b, nb)
    show_topic(b, SLUG)
    check(b.evaluate("lessonRun.screens[lessonRun.index].key") == key_a, f"device B opened on {b.evaluate('lessonRun.screens[lessonRun.index].key')!r}, A left it on {key_a!r}")
    check(b.inner_text("#lesson-heading") == a.inner_text("#lesson-heading"), "device B shows a different screen heading")
    # B moves on; A — still open on the old screen — follows after its next sync.
    nb = sync_count(b)
    advance_screens(b, 1)
    key_b = b.evaluate("lessonRun.screens[lessonRun.index].key")
    wait_synced(b, nb)
    na = sync_count(a)
    a.evaluate("() => window.dispatchEvent(new Event('focus'))")
    wait_synced(a, na)
    a.wait_for_function("k => lessonRun.screens[lessonRun.index].key === k", arg=key_b, timeout=5000)
    # A reload on B resumes the same place (local + synced agree).
    b.reload()
    b.wait_for_selector('[data-testid="lesson-screen"]')
    check(b.evaluate("lessonRun.screens[lessonRun.index].key") == key_b, "device B lost its place on reload")


def t_chat_works_signed_in_and_is_refused_signed_out(browser, users):
    page = new_page(browser)
    open_topic(page, SLUG)
    page.click("#rh-chat-launcher")
    page.wait_for_function("() => document.querySelector('#rh-chat').dataset.available === 'false'")
    check(page.get_attribute("#rh-chat", "data-reason") == "signed-out", f"reason = {page.get_attribute('#rh-chat', 'data-reason')}")
    check("Sign in to use the study chat" in page.inner_text("#rh-chat-status"), f"status = {page.inner_text('#rh-chat-status')!r}")
    check(page.locator("#rh-chat-input").is_disabled(), "chat input enabled while signed out")
    # The server refuses too, whatever the page does.
    for path in ("/api/threads?slug=game-theory", "/api/health", "/api/progress"):
        code, _ = http("GET", f"{BASE}{path}")
        check(code == 401, f"GET {path} without a token = {code}")
    code, _ = http("POST", f"{BASE}/api/chat", {"slug": SLUG, "question": "hi"}, headers={"X-RH-Chat": "1"})
    check(code == 401, f"POST /api/chat without a token = {code}")
    # Sign in from the panel's own button: the panel comes alive and an answer streams in.
    page.click('[data-testid="chat-signin"]')
    page.fill("#rh-auth-email", users["alice"])
    page.fill("#rh-auth-password", PASSWORD)
    page.click('[data-testid="auth-submit"]')
    page.wait_for_function("() => document.querySelector('#rh-chat').dataset.available === 'true'", timeout=10000)
    page.wait_for_function("() => document.querySelector('#rh-chat-log').dataset.loaded === 'game-theory'")
    page.fill("#rh-chat-input", "What is a Nash equilibrium?")
    page.click("#rh-chat-send")
    page.wait_for_function("() => (document.querySelector('.rh-msg-agent:last-child [data-testid=chat-answer]') || {}).textContent?.includes('neither player')", timeout=15000)
    page.wait_for_function("() => document.querySelectorAll('.rh-msg-agent.is-live').length === 0", timeout=15000)
    # The thread is alice's: after a reload it is still there; signed out it is gone from view.
    page.reload()
    page.wait_for_selector('[data-testid="lesson-screen"]')
    page.click("#rh-chat-launcher")
    page.wait_for_function("() => document.querySelector('#rh-chat-log').dataset.loaded === 'game-theory'")
    check("What is a Nash equilibrium?" in page.inner_text("#rh-chat-log"), "alice's thread did not survive a reload")
    page.click('[data-testid="account-action"]')
    page.wait_for_function("() => document.querySelector('#rh-chat').dataset.reason === 'signed-out'")
    check("Nash" not in page.inner_text("#rh-chat-log"), "the thread stayed on screen after signing out")


def t_admin_api_is_not_reachable_through_the_app(browser, users):
    for method, path in (("GET", "/auth/v1/admin/users"), ("POST", "/auth/v1/admin/users"), ("POST", "/auth/v1/signup"), ("POST", "/auth/v1/invite")):
        code, body = http(method, f"{BASE}{path}", {"email": "x@example.test", "password": PASSWORD} if method == "POST" else None, token=service_token())
        check(code == 404, f"{method} {path} through the app = {code} {str(body)[:120]}")
    code, body = http("GET", f"{GOTRUE}/admin/users", token=service_token())
    check(code == 200 and body.get("users"), "positive control: the admin API itself answers GoTrue-direct")


# Tangent theming of the account UI, in both themes at desktop and mobile. Colours are pinned literals
# from the Tangent spec (styles.css token block), not read back from the CSS.
BRAND = {
    "light": {"raised": "rgb(255, 253, 248)", "error": "rgb(163, 55, 42)", "error_bg": "rgb(247, 225, 218)", "accent_text": "rgb(164, 72, 42)"},
    "dark": {"raised": "rgb(51, 44, 36)", "error": "rgb(240, 139, 119)", "error_bg": "rgb(58, 34, 28)", "accent_text": "rgb(235, 160, 126)"},
}
SHOTS = os.environ.get("RH_BRAND_SHOTS", "/tmp/rh-brand-apply-shots")


def t_brand_account_screens(browser, users):
    os.makedirs(SHOTS, exist_ok=True)
    def css(page, sel, prop):
        return page.evaluate("([sel, prop]) => getComputedStyle(document.querySelector(sel))[prop]", [sel, prop])
    who = iter(["brand1", "brand2", "brand3", "brand4"])  # one user per run: GoTrue rate-limits emails per address
    for theme in ("light", "dark"):
        for vp, size in (("desktop", {"width": 1280, "height": 900}), ("mobile", {"width": 390, "height": 844})):
            email = users[next(who)]
            context = browser.new_context(viewport=size)
            _contexts.append(context)
            context.add_init_script(f"localStorage.setItem('rabbit-hole-theme-v1', '{theme}')")
            page = context.new_page()
            page.set_default_timeout(8000)
            page.on("pageerror", lambda exc: ERRORS.append(str(exc)))
            page.on("console", lambda msg: ERRORS.append(msg.text) if msg.type == "error" and re.search(r"Content Security Policy|Refused to", msg.text) else None)
            want = BRAND[theme]
            open_app(page)
            check(page.evaluate("document.documentElement.dataset.theme") == theme, f"{theme}/{vp}: page not in the {theme} theme")
            page.click('[data-testid="account-action"]')
            page.wait_for_selector("#rh-auth-dialog[open]")
            page.evaluate("document.fonts.ready")
            check(css(page, "#rh-auth-dialog", "backgroundColor") == want["raised"], f"{theme}/{vp}: dialog background is not --rh-raised")
            check(css(page, '[data-testid="auth-magic"]', "color") == want["accent_text"], f"{theme}/{vp}: 'Email me a link' is not --rh-accent-text")
            page.screenshot(path=f"{SHOTS}/signin-{theme}-{vp}.png")
            page.fill("#rh-auth-email", email)
            page.fill("#rh-auth-password", "not-the-password-1")
            page.click('[data-testid="auth-submit"]')
            page.wait_for_function("() => document.querySelector('#rh-auth-msg').dataset.kind === 'error'")
            check(css(page, "#rh-auth-msg", "color") == want["error"], f"{theme}/{vp}: error message is not --rh-error")
            check(css(page, "#rh-auth-msg", "backgroundColor") == want["error_bg"], f"{theme}/{vp}: error message is not on --rh-error-bg")
            page.screenshot(path=f"{SHOTS}/signin-error-{theme}-{vp}.png")
            page.fill("#rh-auth-password", "")
            page.click('[data-testid="auth-magic"]')
            page.wait_for_function("() => /link is on its way|check your|sent/i.test(document.querySelector('#rh-auth-msg').textContent)")
            page.screenshot(path=f"{SHOTS}/signin-link-sent-{theme}-{vp}.png")
            page.keyboard.press("Escape")
            sign_in(page, email)
            page.wait_for_selector(".rh-account[data-signed-in='true']")
            page.wait_for_function("() => document.querySelector('.rh-account').dataset.sync === 'synced'")
            page.screenshot(path=f"{SHOTS}/account-bar-{theme}-{vp}.png", clip={"x": 0, "y": 0, "width": size["width"], "height": 220})
            context.close()


TESTS = [
    ("sign in with email + password; the session survives a reload", t_sign_in_with_password),
    ("a wrong password is refused and announced", t_wrong_password_is_refused),
    ("sign out clears the session and revokes the refresh token", t_sign_out),
    ("magic link: emailed (mailpit), spent only on Continue, single use", t_magic_link_sign_in),
    ("forgot password: emailed reset link sets a new password", t_password_reset_by_email),
    ("first sign-in imports this device's progress (merge, both ways)", t_first_sign_in_imports_local_progress),
    ("an empty device never erases the account's progress", t_empty_device_never_erases_the_account),
    ("two browser contexts of one user converge after a sync", t_two_devices_converge),
    ("offline: kept locally, synced when back online", t_offline_then_online_syncs),
    ("another account on the same device does not inherit its progress", t_other_account_does_not_inherit_device_progress),
    ("a device with its clock a year ahead cannot wipe progress", t_a_device_with_a_clock_a_year_ahead_cannot_wipe_progress),
    ("resume: a second device opens the lesson on the first's exact screen; an open lesson follows a newer place", t_resume_follows_the_learner_across_devices),
    ("chat works signed in and is refused signed out", t_chat_works_signed_in_and_is_refused_signed_out),
    ("the GoTrue admin API is not reachable through the app", t_admin_api_is_not_reachable_through_the_app),
    ("Tangent: sign-in, error, link-sent and account bar themed in light/dark, desktop/mobile (screenshots)", t_brand_account_screens),
]

_contexts = []
ERRORS = []


def new_context(browser):
    context = browser.new_context(viewport={"width": 1400, "height": 900})
    _contexts.append(context)
    return context


def new_page(browser):
    page = new_context(browser).new_page()
    page.set_default_timeout(8000)
    page.on("pageerror", lambda exc: ERRORS.append(str(exc)))
    page.on("console", lambda msg: ERRORS.append(msg.text) if msg.type == "error" and re.search(r"Content Security Policy|Refused to", msg.text) else None)
    return page


def compose(*args):
    subprocess.run(["docker", "compose", "-f", COMPOSE, "-p", PROJECT, *args], check=True, stdout=subprocess.DEVNULL, env=COMPOSE_ENV)


def main():
    global FAKE_OC
    filters = [sys.argv[i + 1] for i, a in enumerate(sys.argv) if a == "-k" and i + 1 < len(sys.argv)]
    procs = []
    tmp = tempfile.mkdtemp(prefix="rh-accounts-e2e-")
    keep = os.environ.get("RH_ACCOUNTS_KEEP") == "1"
    with socket.socket() as s:
        if s.connect_ex(("127.0.0.1", APP_PORT)) == 0:
            raise SystemExit(f"port {APP_PORT} is taken; the backend under test needs it (GoTrue's links point there)")
    try:
        compose("up", "-d", "--wait")
        wait_http(f"{GOTRUE}/health")
        stamp = str(int(time.time()))
        names = ["alice", "bob", "carol", "dana", "erin", "frank", "gina", "hank", "ivy", "jack", "kate", "brand1", "brand2", "brand3", "brand4"]
        users = {n: f"{n}-{stamp}@example.test" for n in names}
        for email in users.values():
            create_user(email)
        FAKE_OC, fake_stt = free_port(), free_port()
        procs.append(subprocess.Popen([sys.executable, os.path.join(ROOT, "tests/fake_agent.py"), str(FAKE_OC), str(fake_stt)]))
        binary = os.environ.get("RH_SERVER_BIN")
        if not binary:
            binary = os.path.join(tmp, "rh-server")
            subprocess.run(["go", "-C", os.path.join(ROOT, "server"), "build", "-o", binary, "."], check=True)
        env = dict(os.environ, LISTEN=f"127.0.0.1:{APP_PORT}", STATIC_DIR=ROOT, OPENCODE_URL=f"http://127.0.0.1:{FAKE_OC}",
                   OPENCODE_SERVER_PASSWORD="fake-oc-password", STT_URL=f"http://127.0.0.1:{fake_stt}", STT_TOKEN="fake-stt",
                   TURN_DEADLINE="60s", GOTRUE_URL=GOTRUE, GOTRUE_JWT_SECRET=TEST_JWT_SECRET,
                   JWT_ISSUER=f"{BASE}/auth/v1", DATABASE_URL=DB_URL,
                   # The chat gate (server/chatgate.go) opens only if EVERY GoTrue account is listed:
                   # this test GoTrue has several, so all of them (incl. any left from a kept stack).
                   CHAT_ALLOWED_USERS=",".join(all_user_ids()))
        log = open(os.path.join(tmp, "server.log"), "w")
        procs.append(subprocess.Popen([binary], env=env, stdout=log, stderr=subprocess.STDOUT))
        wait_http(f"{BASE}/healthz")
        end = time.time() + 20
        while time.time() < end:  # chat ready once the backend's event stream is up
            code, body = http("GET", f"{BASE}/api/health", token=user_token("00000000-0000-4000-8000-000000000000", iss=f"{BASE}/auth/v1"))
            if code == 200 and body.get("chat") and body.get("progress"):
                break
            time.sleep(0.2)
        else:
            raise RuntimeError(f"backend never reported chat+progress ready (see {tmp}/server.log)")

        passed = failed = 0
        with sync_playwright() as pw:
            browser = pw.chromium.launch()
            for name, fn in TESTS:
                if filters and not any(f in name for f in filters):
                    continue
                ERRORS.clear()
                try:
                    fn(browser, users)
                    check(not ERRORS, f"page errors: {ERRORS}")
                    print(f"PASS {name}", flush=True)
                    passed += 1
                except Exception as exc:  # noqa: BLE001
                    message = str(exc).splitlines()[0] if str(exc) else exc.__class__.__name__
                    if not isinstance(exc, TestFailure):
                        message = f"{exc.__class__.__name__}: {message}"
                    print(f"FAIL {name}: {message}", flush=True)
                    if os.environ.get("RH_TRACE"):
                        traceback.print_exc()
                    failed += 1
                finally:
                    while _contexts:
                        _contexts.pop().close()
            browser.close()
        print(f"\n{passed} passed, {failed} failed, {passed + failed} total")
        sys.exit(1 if failed else 0)
    finally:
        for p in procs:
            p.terminate()
        for p in procs:
            try:
                p.wait(timeout=5)
            except subprocess.TimeoutExpired:
                p.kill()
        if not keep:
            subprocess.run(["docker", "compose", "-f", COMPOSE, "-p", PROJECT, "down", "-v"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, env=COMPOSE_ENV)


if __name__ == "__main__":
    main()
