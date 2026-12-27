#!/usr/bin/env python3
"""End-to-end tests for the module studio — "build me a module" from the chat (Playwright, sync API).

Runs the REAL Go backend (server/, built here) with a throwaway Postgres (initdb + pg_ctl from PATH:
the build ledger and the modules live there) and its LLM proxy, in front of tests/fake_agent.py:
a fake `opencode serve` whose studio turns act like the builder agent (tangent_builder_* tool events,
model calls through the backend's LLM proxy, which bills them to the build) and a fake OpenRouter
(prices + a fixed cost per call). The module_register step is stood in for by SQL (the module row and
the build published, what the real register writes); its gates are covered by server/agenttools_test.go
and server/studio_test.go.

Run on NixOS (tests/run.sh does this):
  nix-shell -p go postgresql "python3.withPackages(ps: [ps.playwright])" playwright-driver.browsers \\
    --run 'python3 tests/e2e_studio.py'

Env: RH_SERVER_BIN  a prebuilt backend binary (default: go build ./server into a temp dir)
Args: -k <substr>   only run tests whose name contains <substr> (repeatable)

Prints "PASS <name>" / "FAIL <name>: <message>" per test, then a summary; exit 1 on failure.
"""
import json
import os
import re
import shutil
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
from rh_auth_helpers import TEST_JWT_SECRET, CHAT_TEST_USER, session_init_script, user_token  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LLM_TOKEN = "e2e-llm-proxy-token-0123456789"
MODULE_SLUG = "e2e-tide-pools"  # what fake_agent.py's BUILD turn registers
IDLE_S = 4  # BUILD_IDLE_TIMEOUT for this run: an open build with no turn closes after this many seconds


class TestFailure(AssertionError):
    pass


def check(condition, message):
    if not condition:
        raise TestFailure(message)


def free_port():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def wait_http(url, timeout=20):
    end = time.time() + timeout
    while time.time() < end:
        try:
            with urllib.request.urlopen(url, timeout=1) as r:
                if r.status < 500:
                    return
        except urllib.error.HTTPError as e:
            if e.code < 500:
                return
            time.sleep(0.1)
        except Exception:  # noqa: BLE001
            time.sleep(0.1)
    raise RuntimeError(f"{url} did not come up")


def fake(path):
    with urllib.request.urlopen(f"http://127.0.0.1:{FAKE_OC}/__test/{path}", timeout=5) as r:
        return json.loads(r.read())


def api(method, path, body=None):
    headers = {"Authorization": f"Bearer {user_token(CHAT_TEST_USER)}"}
    data = None
    if body is not None:
        data = json.dumps(body).encode()
        headers.update({"Content-Type": "application/json", "X-RH-Chat": "1"})
    req = urllib.request.Request(f"{BASE}/{path}", data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=10) as r:
            return r.status, json.loads(r.read() or b"{}")
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read() or b"{}")


def start_postgres(tmp):
    data = os.path.join(tmp, "pg")
    port = free_port()
    subprocess.run(["initdb", "-D", data, "-U", "postgres", "--auth=trust", "-E", "UTF8"], check=True, capture_output=True)
    subprocess.run(["pg_ctl", "-D", data, "-o", f"-p {port} -k {tmp} -c listen_addresses=127.0.0.1 -c fsync=off",
                    "-l", os.path.join(tmp, "pg.log"), "-w", "start"], check=True, capture_output=True)
    admin = f"postgres://postgres@127.0.0.1:{port}"
    subprocess.run(["psql", admin + "/postgres", "-q", "-c", "CREATE DATABASE rh_e2e"], check=True, capture_output=True)
    url = admin + "/rh_e2e"
    subprocess.run(["psql", url, "-q", "-c", "CREATE SCHEMA rh"], check=True, capture_output=True)
    return url, lambda: subprocess.run(["pg_ctl", "-D", data, "-m", "immediate", "-w", "stop"], capture_output=True)


# ---------------------------------------------------------------- page helpers

def progress(page):
    return page.inner_text('[data-testid="studio-progress"]')


def wait_progress(page, pattern, timeout=15000):
    try:
        page.wait_for_function("re => new RegExp(re).test(document.querySelector('[data-testid=studio-progress]').textContent)",
                               arg=pattern, timeout=timeout)
    except Exception as exc:  # noqa: BLE001
        raise TestFailure(f"progress line never matched /{pattern}/; it shows {progress(page)!r} "
                          f"(model calls {fake('llm')}, interrupts {len(fake('interrupts'))})") from exc
    return progress(page)


def open_studio(page):
    page.goto(f"{BASE}/#home")
    page.wait_for_selector('[data-testid="build-module"]', state="visible")
    page.click('[data-testid="build-module"]')
    page.wait_for_selector("#rh-chat", state="visible")
    page.wait_for_function("() => document.querySelector('#rh-chat-log').dataset.loaded === 'studio'")


def send(page, text):
    before = page.locator('[data-testid="chat-user"]').count()
    page.fill("#rh-chat-input", text)
    page.click("#rh-chat-send")
    page.wait_for_function("n => document.querySelectorAll('[data-testid=chat-user]').length > n", arg=before)


def wait_turn_over(page, timeout=20000):
    page.wait_for_function("() => document.querySelectorAll('.rh-msg-agent.is-live').length === 0 && !document.querySelector('#rh-chat-send').disabled", timeout=timeout)


def no_build_running():
    code, body = api("GET", "api/studio")
    check(code == 200, f"GET api/studio = {code} {body}")
    return body.get("build") is None


def spend_of(text):
    m = re.search(r"\$(\d+\.\d\d) of \$(\d+\.\d\d)", text)
    check(m, f"no '$x of $y' spend in the progress line {text!r}")
    return float(m.group(1)), float(m.group(2))


# ---------------------------------------------------------------- tests

def t_build_button_only_when_chat_available(page):
    # Signed in, chat available (this context): shown.
    page.goto(f"{BASE}/#home")
    page.wait_for_selector('[data-testid="build-module"]', state="visible")
    check(page.inner_text('[data-testid="build-module"]').strip().endswith("Build a module"), "button text")
    browser = page.context.browser
    # Signed out: hidden.
    ctx = browser.new_context(viewport={"width": 1400, "height": 900})
    try:
        p2 = ctx.new_page()
        p2.goto(f"{BASE}/#home")
        p2.wait_for_function("() => document.querySelector('#rh-chat').dataset.available === 'false'")
        check(p2.locator('[data-testid="build-module"]').is_hidden(), "Build a module shown signed out")
    finally:
        ctx.close()
    # Served statically (no backend), signed in: hidden.
    ctx = browser.new_context(viewport={"width": 1400, "height": 900})
    try:
        ctx.add_init_script(session_init_script())
        p3 = ctx.new_page()
        p3.goto(f"{STATIC}/#home")
        p3.wait_for_function("() => document.querySelector('#rh-chat').dataset.available === 'false'")
        check(p3.locator('[data-testid="build-module"]').is_hidden(), "Build a module shown without a backend")
    finally:
        ctx.close()


def t_studio_opens_with_intro_and_no_lesson_context(page):
    open_studio(page)
    check(page.inner_text("#rh-chat-title") == "Build a module", f"title {page.inner_text('#rh-chat-title')!r}")
    check(page.inner_text('[data-testid="chat-context-label"]') == "Context: Module studio · no lesson context",
          f"context label {page.inner_text('[data-testid=chat-context-label]')!r}")
    intro = page.inner_text('[data-testid="studio-intro"]')
    check("publishes it to My modules" in intro and "up to $5.00" in intro, f"intro {intro!r}")
    check(page.locator("#rh-chat-launcher").is_hidden(), "the topic launcher shows in the studio")
    check(not page.locator('[data-testid="chat-empty"]').count(), "the topic 'no questions' text shows in the studio")


def t_build_progress_and_open_module(page):
    check(no_build_running(), "a build is already running")
    open_studio(page)
    send(page, "BUILD me a module about tide pools")
    text = wait_progress(page, "^Researching sources · \\$")
    check(page.locator('[data-testid="studio-cancel"]').is_visible(), "no Cancel build while the build runs")
    check(page.locator("#rh-chat-stop").is_hidden(), "the topic Stop button shows in the studio")
    first, cap = spend_of(text)
    check(cap == 5.0, f"cap {cap}")
    # The agent got the build: its prompt names the running build's id.
    end = time.time() + 10
    studio_prompts = []
    while time.time() < end and not studio_prompts:  # the build event is emitted before the prompt is posted
        studio_prompts = [p for p in fake("prompts") if "<studio_build>" in (p["text"] or "")]
        time.sleep(0.05)
    check(studio_prompts, "no studio prompt reached the agent")
    prompt = studio_prompts[-1]
    check("BUILD me a module about tide pools" in prompt["text"] and "<study_context>" not in prompt["text"], "studio prompt shape")
    seen = set()
    for stage in ("Drafting the lesson", "Checking it against the rules", "Checking every source and quote", "Independent review"):
        seen.add(spend_of(wait_progress(page, "^" + stage + " · "))[0])
    text = wait_progress(page, "^Published · ")
    spent, _ = spend_of(text)
    check(spent > first and spent >= 2.0, f"spend did not grow with the billed calls: first {first}, final {spent}, seen {sorted(seen)}")
    check("E2E tide pools" in text and "My modules" in text, f"final line {text!r}")
    check(page.locator('[data-testid="studio-cancel"]').is_hidden(), "Cancel build still shown after publishing")
    page.wait_for_selector('[data-testid="studio-open-module"]', state="visible")
    check(page.get_attribute('[data-testid="studio-open-module"]', "data-topic") == MODULE_SLUG, "Open module data-topic")
    wait_turn_over(page)
    check(no_build_running(), "the build is still running after publishing")
    # The module is in My modules (reloaded on the module event), and the button opens it.
    check(page.locator(f'#topic-grid [data-topic="{MODULE_SLUG}"]').count() == 1, "the new module has no card in My modules")
    page.click('[data-testid="studio-open-module"]')
    page.wait_for_selector('[data-testid="lesson-screen"]')
    page.wait_for_function("slug => location.hash === '#' + slug", arg=MODULE_SLUG)
    check(page.evaluate("(window.studyContext() || {}).slug") == MODULE_SLUG, "the opened lesson is not the module")
    page.wait_for_function("() => document.querySelector('#rh-chat-title').textContent === 'E2E tide pools'")
    check(page.locator('[data-testid="studio-bar"]').is_hidden(), "the studio bar stays on a topic's thread")


def t_cancel_ends_the_build_and_lifts_the_lock(page):
    check(no_build_running(), "a build is already running")
    open_studio(page)
    send(page, "SLOWBUILD a module about volcanoes")
    wait_progress(page, "^Researching sources · ")
    # The build lock, end to end: tutor chat on a topic is refused while the build runs.
    code, body = api("POST", "api/chat", {"slug": "game-theory", "question": "Q", "context": {}})
    check(code == 409 and "a module build is running" in body.get("error", ""), f"tutor chat during a build = {code} {body}")
    page.click('[data-testid="studio-cancel"]')
    text = wait_progress(page, "^Cancelled · ")
    check("Nothing was published" in text, f"cancel line {text!r}")
    wait_turn_over(page)
    check(page.locator('[data-testid="studio-cancel"]').is_hidden(), "Cancel build still shown")
    check(no_build_running(), "the build still runs after Cancel")
    check(any(i for i in fake("interrupts")), "the build's turn was not interrupted")
    code, body = api("POST", "api/chat", {"slug": "game-theory", "question": "Q after cancel", "context": {}})
    check(code == 202, f"tutor chat after cancel = {code} {body}")


def t_over_budget_says_so_and_the_next_build_starts(page):
    open_studio(page)
    wait_turn_settled()
    send(page, "OVERBUDGET a module about everything")
    text = wait_progress(page, "^Budget reached · ")
    check("reached its $5.00 budget ($5.00 spent). Nothing was published." in text, f"over-budget line {text!r}")
    wait_turn_over(page)
    check(no_build_running(), "the over-budget build is still running")
    # The latch was cleared after the learner was told: the next build starts and its calls go through.
    llm_before = len(fake("llm"))
    send(page, "SLOWBUILD try again, smaller")
    wait_progress(page, "^Researching sources · ")
    end = time.time() + 10
    while time.time() < end and len(fake("llm")) == llm_before:
        time.sleep(0.1)
    calls = fake("llm")[llm_before:]
    check(calls and calls[-1]["status"] == 200, f"model call in the next build: {calls}")
    page.click('[data-testid="studio-cancel"]')
    wait_progress(page, "^Cancelled · ")
    wait_turn_over(page)


def t_idle_build_is_closed_and_the_panel_says_so(page):
    open_studio(page)
    wait_turn_settled()
    check(no_build_running(), "a build is already running")
    send(page, "ASKFIRST a module about coral reefs")
    wait_turn_over(page)
    wait_progress(page, "the build is still open: reply to continue, or cancel it")
    # The open build holds the lock between turns.
    code, body = api("POST", "api/chat", {"slug": "game-theory", "question": "Q during the open build", "context": {}})
    check(code == 409 and "a module build is running" in body.get("error", ""), f"tutor chat with the build open = {code} {body}")
    page.goto(f"{BASE}/#home")  # the learner leaves the studio
    end = time.time() + IDLE_S + 15
    while time.time() < end and not no_build_running():
        time.sleep(0.25)
    check(no_build_running(), f"the open build was not closed {IDLE_S + 15}s after its turn (BUILD_IDLE_TIMEOUT {IDLE_S}s)")
    # Next time the studio is opened, it says why.
    open_studio(page)
    text = wait_progress(page, "^Closed \\(idle\\) · ")
    check(text.endswith(f"Your build was closed after {IDLE_S} seconds idle; nothing was published."), f"idle line {text!r}")
    check(page.get_attribute('[data-testid="studio-progress"]', "data-ended") == "true", "the idle line is not shown as ended")
    check(page.locator('[data-testid="studio-cancel"]').is_hidden(), "Cancel build shown for a closed build")
    code, body = api("POST", "api/chat", {"slug": "game-theory", "question": "Q after the idle close", "context": {}})
    check(code == 202, f"tutor chat after the idle close = {code} {body}")
    wait_turn_settled()


def wait_turn_settled():
    """No turn left over from an earlier test (the tutor answer the cancel test sent)."""
    end = time.time() + 15
    while time.time() < end:
        code, body = api("GET", "api/threads?slug=game-theory")
        if code == 200 and not body.get("running"):
            return
        time.sleep(0.2)
    raise TestFailure("an earlier turn is still running")


TESTS = [
    ("Build a module: shown only signed in with the chat available", t_build_button_only_when_chat_available),
    ("studio opens with its intro, no lesson context, no topic launcher", t_studio_opens_with_intro_and_no_lesson_context),
    ("a build: progress line with growing spend, then Open module opens it from My modules", t_build_progress_and_open_module),
    ("Cancel build ends the build; the build lock refuses tutor chat until then", t_cancel_ends_the_build_and_lifts_the_lock),
    ("over budget: the panel says so, the latch clears, the next build starts", t_over_budget_says_so_and_the_next_build_starts),
    ("an open build left idle is closed, the lock lifts, and the studio says why on its next open", t_idle_build_is_closed_and_the_panel_says_so),
]


def main():
    global BASE, STATIC, FAKE_OC
    filters = [sys.argv[i + 1] for i, a in enumerate(sys.argv) if a == "-k" and i + 1 < len(sys.argv)]
    procs = []
    tmp = tempfile.mkdtemp(prefix="rh-studio-e2e-")
    stop_pg = None
    try:
        db_url, stop_pg = start_postgres(tmp)
        FAKE_OC, fake_stt, app_port, static_port, llm_port = free_port(), free_port(), free_port(), free_port(), free_port()
        procs.append(subprocess.Popen([sys.executable, os.path.join(ROOT, "tests/fake_agent.py"), str(FAKE_OC), str(fake_stt)],
                                      env=dict(os.environ, FAKE_GOTRUE_USERS=CHAT_TEST_USER, FAKE_DB_URL=db_url, FAKE_OWNER=CHAT_TEST_USER,
                                               FAKE_LLM_URL=f"http://127.0.0.1:{llm_port}/llm/v1", FAKE_LLM_TOKEN=LLM_TOKEN)))
        binary = os.environ.get("RH_SERVER_BIN")
        if not binary:
            binary = os.path.join(tmp, "rh-server")
            subprocess.run(["go", "-C", os.path.join(ROOT, "server"), "build", "-o", binary, "."], check=True)
        env = dict(os.environ, LISTEN=f"127.0.0.1:{app_port}", STATIC_DIR=ROOT, OPENCODE_URL=f"http://127.0.0.1:{FAKE_OC}",
                   OPENCODE_SERVER_PASSWORD="fake-oc-password", TURN_DEADLINE="60s", BUILD_DEADLINE="120s", BUILD_IDLE_TIMEOUT=f"{IDLE_S}s",
                   GOTRUE_JWT_SECRET=TEST_JWT_SECRET, CHAT_ALLOWED_USERS=CHAT_TEST_USER,
                   GOTRUE_URL=f"http://127.0.0.1:{fake_stt}",  # the fake's /admin/users (chat gate)
                   DATABASE_URL=db_url, LLM_LISTEN=f"127.0.0.1:{llm_port}", LLM_PROXY_TOKEN=LLM_TOKEN,
                   OPENROUTER_API_KEY="sk-fake", LLM_UPSTREAM=f"http://127.0.0.1:{fake_stt}", BUILD_CAP_USD="5")
        env.pop("MCP_TOKEN", None)
        env.pop("AGENT_TOOLS_TOKEN", None)
        procs.append(subprocess.Popen([binary], env=env, stdout=open(os.path.join(tmp, "server.log"), "w"), stderr=subprocess.STDOUT))
        procs.append(subprocess.Popen([sys.executable, "-m", "http.server", str(static_port), "--bind", "127.0.0.1", "--directory", ROOT],
                                      stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL))
        BASE, STATIC = f"http://127.0.0.1:{app_port}", f"http://127.0.0.1:{static_port}"
        wait_http(f"http://127.0.0.1:{FAKE_OC}/__test/prompts")
        wait_http(f"{STATIC}/index.html")
        end = time.time() + 20
        while time.time() < end:  # chat ready once the backend's event stream is up
            try:
                if api("GET", "api/health")[1].get("chat"):
                    break
            except Exception:  # noqa: BLE001
                pass
            time.sleep(0.1)
        else:
            raise RuntimeError("backend never reported chat ready")

        passed = failed = 0
        with sync_playwright() as pw:
            browser = pw.chromium.launch()
            for name, fn in TESTS:
                if filters and not any(f in name for f in filters):
                    continue
                context = browser.new_context(viewport={"width": 1400, "height": 900})
                context.add_init_script(session_init_script())
                page = context.new_page()
                errors = []
                page.on("pageerror", lambda exc, errors=errors: errors.append(str(exc)))
                page.on("console", lambda msg, errors=errors: errors.append(msg.text) if msg.type == "error" and re.search(r"Content Security Policy|Refused to", msg.text) else None)
                page.set_default_timeout(10000)
                try:
                    fn(page)
                    check(not errors, f"page errors: {errors}")
                    print(f"PASS {name}", flush=True)
                    passed += 1
                except Exception as exc:  # noqa: BLE001
                    message = str(exc).splitlines()[0] if str(exc) else exc.__class__.__name__
                    if not isinstance(exc, TestFailure):
                        message = f"{exc.__class__.__name__}: {message}"
                    print(f"FAIL {name}: {message}{' | page errors: ' + str(errors) if errors else ''}", flush=True)
                    if os.environ.get("RH_TRACE"):
                        traceback.print_exc()
                    failed += 1
                finally:
                    context.close()
            browser.close()
        print(f"\n{passed} passed, {failed} failed, {passed + failed} total")
        if failed and os.environ.get("RH_TRACE"):
            print(open(os.path.join(tmp, "server.log")).read()[-4000:])
        sys.exit(1 if failed else 0)
    finally:
        for p in procs:
            p.terminate()
        for p in procs:
            try:
                p.wait(timeout=5)
            except subprocess.TimeoutExpired:
                p.kill()
        if stop_pg:
            stop_pg()
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    main()
