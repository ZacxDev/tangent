#!/usr/bin/env python3
"""End-to-end test of books P5: a missing-module candidate -> a seeded module build (Playwright, sync API).

Runs the REAL Go backend (server/, built here) with a throwaway Postgres, its LLM proxy AND its agent
tools (/agent/mcp, AGENT_TOOLS_TOKEN: the real module validator self-tests at startup, so node must be
on PATH), the study index (tools/export-study.mjs: the topic crosswalk), in front of tests/fake_agent.py.
Two books are put on the learner's shelf by SQL (no catalogue is reached): a Doidge-like record and a
fixture book, both carrying the subject heading "Brain damage -- Patients -- Rehabilitation".

  book build[candidate -> seeded build -> published]
      - the two books merge into ONE candidate with support 2 (the Books panel says so);
      - "Build a module from these chapters" starts a studio build: the studio opens and runs it;
      - the agent's studio prompt carries the <book_seed> block (the heading, the fixture chapter);
      - the fake agent calls the REAL book_seed(build_id) tool: it returns this build's seed, and the
        previous build's id is refused;
      - on publish (what module_register writes, by SQL in the fake), the candidate is `built` with the
        new slug and the fixture book has ALREADY re-mapped to the new module (read straight from the
        database, before anything reads the book), and the panel names the built module.

Run on NixOS:
  nix-shell -p go postgresql nodejs "python3.withPackages(ps: [ps.playwright])" playwright-driver.browsers \\
    --run 'python3 tests/e2e_book_build.py'

Env: RH_SERVER_BIN  a prebuilt backend binary (default: go build ./server into a temp dir)
"""
import json
import os
import re
import shutil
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
from e2e_studio import TestFailure, check, free_port, start_postgres, wait_http  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LLM_TOKEN = "e2e-llm-proxy-token-0123456789"
AGENT_TOKEN = "e2e-agent-tools-token-0123456789"
SLUG = "brain-rehab"
HEADING = "Brain damage -- Patients -- Rehabilitation"
HEADING_KEY = "lcsh:brain damage -- patients -- rehabilitation"
DOIDGE = "a0000000-0000-4000-8000-0000000000a1"
FIELD = "b0000000-0000-4000-8000-0000000000b1"
DOC_A = "a0000000-0000-4000-8000-0000000000d1"
DOC_B = "b0000000-0000-4000-8000-0000000000d1"
CH_B1 = "Rehabilitation routines for brain damage patients"
DOIDGE_CHAPTERS = [
    "A woman perpetually falling : rescued by the man who discovered the plasticity of our senses",
    "Building herself a better brain : a woman labeled \"retarded\" discovers how to heal herself",
    "Midnight resurrections : stroke victims learn to move and speak again",
    "Pain : the dark side of plasticity",
]
FIELD_CHAPTERS = [CH_B1, "Quokka husbandry and marsupial diets", "Succulent gardening in arid climates"]


def q(s):
    return "'" + s.replace("'", "''") + "'"


def shelf_sql():
    """Two books on the learner's shelf, as books.go stores them (records, a document, chapters quoting it)."""
    out = []
    for rid, doc, ed, title, authors, url, headings, chapters in [
        (DOIDGE, DOC_A, "OL7641445M", "The Brain That Changes Itself", ["Norman Doidge"], "https://lccn.loc.gov/2006049224/marcxml",
         ["Neuroplasticity", HEADING], DOIDGE_CHAPTERS),
        (FIELD, DOC_B, "OL900001M", "Field Notes on Recovery", ["P5 Fixture Author"], "https://catdir.loc.gov/catdir/toc/p5/OL900001M.html",
         [HEADING], FIELD_CHAPTERS),
    ]:
        subjects = [{"scheme": "lcsh", "label": h, "doc_id": doc} for h in headings]
        out.append(f"INSERT INTO rh.book_records (id, ol_edition, title, authors, year, ids, subjects, toc) VALUES ({q(rid)}, {q(ed)}, {q(title)}, "
                   f"{q(json.dumps(authors))}::jsonb, 2007, '{{}}'::jsonb, {q(json.dumps(subjects))}::jsonb, 'ok');")
        out.append(f"INSERT INTO rh.book_source_docs (id, record_id, source, url, http_status, content_type, sha256, body) VALUES ({q(doc)}, {q(rid)}, "
                   f"'loc_toc', {q(url)}, 200, 'text/plain', {q('ab' * 32)}, {q(chr(10).join(chapters))});")
        for i, ch in enumerate(chapters):
            out.append(f"INSERT INTO rh.book_sections (record_id, ord, title, kind, doc_id, quote) VALUES ({q(rid)}, {i}, {q(ch)}, 'chapter', {q(doc)}, {q(ch)});")
        out.append(f"INSERT INTO rh.user_books (owner_id, record_id) VALUES ({q(CHAT_TEST_USER)}, {q(rid)});")
    return "\n".join(out)


def psql(sql):
    out = subprocess.run(["psql", DB, "-v", "ON_ERROR_STOP=1", "-At", "-c", sql], check=True, capture_output=True, text=True)
    return out.stdout.strip()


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
        with urllib.request.urlopen(req, timeout=20) as r:
            return r.status, json.loads(r.read() or b"{}")
    except urllib.error.HTTPError as e:
        return e.code, json.loads(e.read() or b"{}")


def wait_until(what, cond, timeout=15):
    end = time.time() + timeout
    while time.time() < end:
        if cond():
            return
        time.sleep(0.1)
    raise TestFailure(f"timed out waiting for {what}")


def studio_idle():
    code, body = api("GET", "api/studio")
    return code == 200 and body.get("build") is None and not body.get("running")


def t_candidate_to_seeded_build(page):
    # An earlier build, cancelled: its id is the "another build" book_seed must refuse.
    code, body = api("POST", "api/chat", {"slug": "studio", "question": "SLOWBUILD something else", "context": {}})
    check(code == 202, f"earlier build = {code} {body}")
    wait_until("the earlier build to run", lambda: not studio_idle())
    code, body = api("POST", "api/studio/cancel", {})
    check(code == 200, f"cancel = {code} {body}")
    wait_until("the earlier build to end", studio_idle)
    earlier = psql("SELECT id FROM rh.module_builds ORDER BY started_at DESC LIMIT 1")

    # Map both books (a read maps a book with no links yet; $0, no model).
    for rid in (DOIDGE, FIELD):
        code, body = api("GET", f"api/books/{rid}")
        check(code == 200, f"GET book {rid} = {code} {body}")
    code, body = api("GET", "api/books/candidates")
    check(code == 200, f"candidates = {code} {body}")
    merged = [c for c in body["candidates"] if c["key"] == HEADING_KEY]
    check(len(merged) == 1 and merged[0]["support"] == 2 and merged[0]["label"] == HEADING, f"merged candidate {merged}")
    cand_id = merged[0]["id"]

    # The Books panel of the topic Doidge matches: Missing modules -> the merged candidate -> Build.
    page.goto(f"{BASE}/#neuroplasticity")
    page.wait_for_selector('[data-testid="lesson-screen"]')
    page.wait_for_selector('[data-testid="book-panel"]:not([hidden])')
    page.click('[data-testid="book-panel"] summary')
    item = page.locator('[data-testid="book-shelf-item"]', has_text="The Brain That Changes Itself")
    item.locator('[data-testid="book-candidates-open"]').click()
    cand = item.locator(f'[data-testid="book-module-candidate"][data-key="{HEADING_KEY}"]')
    cand.wait_for()
    text = cand.inner_text()
    check("2 books on your shelf carry it" in text and "Field Notes on Recovery: " + CH_B1 in text, f"candidate in the panel: {text!r}")
    n_prompts = len(fake("prompts"))
    cand.locator('[data-testid="book-candidate-build"]').click()
    page.wait_for_selector("#rh-chat", state="visible")
    page.wait_for_function("() => document.querySelector('#rh-chat-log').dataset.loaded === 'studio'")
    try:
        page.wait_for_function("() => /^Published · /.test(document.querySelector('[data-testid=studio-progress]').textContent)", timeout=30000)
    except Exception as exc:  # noqa: BLE001
        raise TestFailure(f"never published; progress {page.inner_text('[data-testid=studio-progress]')!r}, seeds {fake('seeds')}") from exc

    # The prompt the agent got.
    prompts = [p for p in fake("prompts")[n_prompts:] if "<studio_build>" in (p["text"] or "")]
    check(prompts, "no studio prompt reached the agent")
    p = prompts[-1]["text"]
    for want in ["<book_seed>", f"Missing module: {HEADING} (from the catalogue: {HEADING_KEY})", f"- “{CH_B1}” (catalogue source: loc_toc https://catdir.loc.gov/catdir/toc/p5/OL900001M.html)",
                 "“Field Notes on Recovery” by P5 Fixture Author", "“The Brain That Changes Itself” by Norman Doidge", "</book_seed>"]:
        check(want in p, f"the studio prompt lacks {want!r}")
    build_id = re.search(r"build_id: ([0-9a-f-]{36})", p).group(1)

    # book_seed through the REAL agent tool: this build's seed; the earlier build's id refused.
    seeds = fake("seeds")
    check(len(seeds) == 2, f"book_seed calls {seeds}")
    mine, other = seeds
    check(mine["build_id"] == build_id and not mine["is_error"], f"book_seed(this build) {mine}")
    got = json.loads(mine["text"])
    check(got["book_seed"]["candidate_id"] == cand_id and got["book_seed"]["label"] == HEADING and len(got["book_seed"]["books"]) == 2, f"seed {got}")
    check(other["build_id"] == earlier and other["is_error"] and "is not the running build" in other["text"], f"book_seed(earlier build) {other}")

    # Published: straight from the database, before anything reads the book again. The follow-up runs
    # off the hub's event loop (studio.announce), so it lands just after the "Published" line.
    wait_until("the candidate to be built", lambda: psql(f"SELECT status || ' ' || COALESCE(built_slug, '') FROM rh.book_module_candidates WHERE id = {q(cand_id)}") == f"built {SLUG}")
    wait_until("the fixture book to re-map to the new module on publish",
               lambda: psql(f"SELECT count(*) FROM rh.book_topic_links WHERE record_id = {q(FIELD)} AND topic_kind = 'module' AND topic_slug = {q(SLUG)} AND state = 'live'") == "1")
    check(psql(f"SELECT seed->>'candidate_id' FROM rh.module_builds WHERE id = {q(build_id)}") == cand_id, "the build row has no seed")

    # The build left the lesson for the studio (home); back on the topic, the panel says it is built.
    check(page.evaluate("location.hash") == "#home", f"the studio opened without leaving the lesson: {page.evaluate('location.hash')}")
    page.goto(f"{BASE}/#neuroplasticity")
    page.wait_for_selector('[data-testid="book-panel"]:not([hidden])')
    page.click('[data-testid="book-panel"] summary')
    item = page.locator('[data-testid="book-shelf-item"]', has_text="The Brain That Changes Itself")
    item.locator('[data-testid="book-candidates-open"]').click()
    page.wait_for_selector(f'[data-testid="book-module-candidate"][data-key="{HEADING_KEY}"] [data-testid="book-candidate-built"]')
    built = page.inner_text(f'[data-testid="book-module-candidate"][data-key="{HEADING_KEY}"] [data-testid="book-candidate-built"]')
    check(built == f"Built: {SLUG}", f"built line {built!r}")


TESTS = [("book build[candidate -> seeded build -> book_seed -> published: candidate built, book re-mapped]", t_candidate_to_seeded_build)]


def validator_dir(tmp):
    """MODULE_VALIDATOR_DIR as the image builds it (server/Dockerfile): the validator and the app files it
    runs, plus the static slugs generated from app.js."""
    d = os.path.join(tmp, "validator")
    os.makedirs(os.path.join(d, "lib"))
    # Copies, as the Dockerfile COPYs them (a symlinked script fails the validator's is-main check).
    for f in ("app.js", "lesson-engine.js", "sections-data.js", "lib/lesson-validator.mjs", "lib/validate-module.mjs"):
        shutil.copyfile(os.path.join(ROOT, f), os.path.join(d, f))
    out = subprocess.run(["node", "--input-type=module", "-e",
                          f"import {{ loadBuiltinSlugs }} from {json.dumps(os.path.join(ROOT, 'lib', 'lesson-validator.mjs'))}; console.log(loadBuiltinSlugs({json.dumps(d)}).join('\\n'))"],
                         check=True, capture_output=True, text=True).stdout
    with open(os.path.join(d, "static-slugs.txt"), "w") as fh:
        fh.write(out)
    return d


def main():
    global BASE, FAKE_OC, DB
    procs = []
    tmp = tempfile.mkdtemp(prefix="rh-bookbuild-e2e-")
    stop_pg = None
    try:
        DB, stop_pg = start_postgres(tmp)
        FAKE_OC, fake_stt, app_port, llm_port = free_port(), free_port(), free_port(), free_port()
        procs.append(subprocess.Popen([sys.executable, os.path.join(ROOT, "tests/fake_agent.py"), str(FAKE_OC), str(fake_stt)],
                                      env=dict(os.environ, FAKE_GOTRUE_USERS=CHAT_TEST_USER, FAKE_DB_URL=DB, FAKE_OWNER=CHAT_TEST_USER,
                                               FAKE_LLM_URL=f"http://127.0.0.1:{llm_port}/llm/v1", FAKE_LLM_TOKEN=LLM_TOKEN,
                                               FAKE_AGENT_MCP_URL=f"http://127.0.0.1:{llm_port}/agent/mcp", FAKE_AGENT_TOOLS_TOKEN=AGENT_TOKEN,
                                               FAKE_SEED_SLUG=SLUG)))
        binary = os.environ.get("RH_SERVER_BIN")
        if not binary:
            binary = os.path.join(tmp, "rh-server")
            subprocess.run(["go", "-C", os.path.join(ROOT, "server"), "build", "-o", binary, "."], check=True)
        study_index = os.path.join(tmp, "study-index.json")
        subprocess.run(["node", os.path.join(ROOT, "tools/export-study.mjs"), "--out", study_index], check=True, capture_output=True)
        env = dict(os.environ, LISTEN=f"127.0.0.1:{app_port}", STATIC_DIR=ROOT, OPENCODE_URL=f"http://127.0.0.1:{FAKE_OC}",
                   OPENCODE_SERVER_PASSWORD="fake-oc-password", TURN_DEADLINE="60s", BUILD_DEADLINE="120s", BUILD_IDLE_TIMEOUT="300s",
                   GOTRUE_JWT_SECRET=TEST_JWT_SECRET, CHAT_ALLOWED_USERS=CHAT_TEST_USER, GOTRUE_URL=f"http://127.0.0.1:{fake_stt}",
                   DATABASE_URL=DB, LLM_LISTEN=f"127.0.0.1:{llm_port}", LLM_PROXY_TOKEN=LLM_TOKEN,
                   OPENROUTER_API_KEY="sk-fake", LLM_UPSTREAM=f"http://127.0.0.1:{fake_stt}", BUILD_CAP_USD="5",
                   AGENT_TOOLS_TOKEN=AGENT_TOKEN, MODULE_VALIDATOR_DIR=validator_dir(tmp), NODE_BIN="node", STUDY_INDEX=study_index)
        env.pop("MCP_TOKEN", None)
        log = open(os.path.join(tmp, "server.log"), "w")
        procs.append(subprocess.Popen([binary], env=env, stdout=log, stderr=subprocess.STDOUT))
        BASE = f"http://127.0.0.1:{app_port}"
        wait_http(f"http://127.0.0.1:{FAKE_OC}/__test/prompts")
        end = time.time() + 30
        while time.time() < end:
            try:
                if api("GET", "api/health")[1].get("chat"):
                    break
            except Exception:  # noqa: BLE001
                pass
            time.sleep(0.1)
        else:
            raise RuntimeError("backend never reported chat ready: " + open(os.path.join(tmp, "server.log")).read()[-2000:])
        psql(shelf_sql())

        passed = failed = 0
        with sync_playwright() as pw:
            browser = pw.chromium.launch()
            for name, fn in TESTS:
                context = browser.new_context(viewport={"width": 1400, "height": 900})
                context.add_init_script(session_init_script())
                page = context.new_page()
                errors = []
                page.on("pageerror", lambda exc, errors=errors: errors.append(str(exc)))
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
                        print(open(os.path.join(tmp, "server.log")).read()[-4000:])
                    failed += 1
                finally:
                    context.close()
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
        if stop_pg:
            stop_pg()
        shutil.rmtree(tmp, ignore_errors=True)


if __name__ == "__main__":
    main()
