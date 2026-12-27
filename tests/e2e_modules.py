#!/usr/bin/env python3
"""End-to-end tests for user modules ("My modules") and topic-field escaping (Playwright, sync API).

Run on NixOS (tests/run.sh does this for you):
  nix-shell -p "python3.withPackages(ps: [ps.playwright])" playwright-driver.browsers \
    --run 'python3 tests/e2e_modules.py'

Env:
  RH_BASE_URL   site under test (default http://127.0.0.1:8766 — serve the repo there first)
Args:
  -k <substr>   only run tests whose name contains <substr> (repeatable)

Groups:
  escape[...]   a topic whose title / category / collections carry markup renders it as TEXT in the
                nav, the grid and the tabs: no injected element, and its inline handler never runs.
                Served WITHOUT the production CSP on purpose — the CSP would block the handler, but
                not the injected markup itself; both are asserted.

  modules[...]  "My modules" (modules.js) against a stubbed /api (page.route: no backend). Signed in, a
                module from GET /api/modules gets a card under the "My modules" tab; its JSON lesson
                (tests/fixtures/module-lesson.json: sorter, stepper, compare only; it passes
                lib/validate-module.mjs, so it is a module P4 would accept) runs end to end;
                its place survives a reload (deep link -> resume); "Read the source report" fetches
                /api/modules/<slug>/report WITH the bearer token. Signed out, with no modules, or with
                the API refusing, the 46 static cards and the static tabs are exactly as before
                (pinned literals). A module can never shadow a static topic; sign-out removes it.

  actions[...]  an open module's #module-actions (modules.js), same stubbed /api: "Download as base
                topic" GETs /api/modules/<slug>/export with the bearer, saves the served zip as
                <slug>-tangent-topic.zip and revokes its object URL; 404/409/503 show the server's
                message inline and download nothing. "Delete module" confirms (cancel deletes nothing),
                DELETEs with the bearer and takes the module out of My modules in the same document;
                a refused delete keeps it. Absent on static topics and signed out; the module title
                in the confirm is text.

Prints one line per test: "PASS <name>" or "FAIL <name>: <message>", then a summary.
Exits 1 if any test fails.
"""
import io
import json
import os
import sys
import zipfile
import time
import traceback

from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from e2e_lessons import (BASE, TestFailure, check, click_next, lesson_data, run_to,  # noqa: E402
                         screen_concept, screen_kind)
from rh_auth_helpers import session_init_script  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
with open(os.path.join(ROOT, "tests", "fixtures", "module-lesson.json"), encoding="utf-8") as _fh:
    MODULE_LESSON = json.load(_fh)
MODULE_SLUG = "tide-pools"
MODULE_TITLE = "Tide pools"
MODULE_REPORT = "# Tide pools report\n\n## What the sources say\n\nBarnacles live high; anemones live low."
# The static app, signed out (pinned from the page at origin/main, 2026-12-24 — not read back from app.js).
STATIC_CARDS = 46
STATIC_TABS = ["All=46", "Worldview Patch=22", "Life Changing=23", "Origins=2"]

EVIL = "<img src=x onerror=window.__pwned=1>"
EVIL_SLUG = "evil-topic"


def inject_topic(page, topic):
    """Push a topic into app.js's `topics` (a global lexical binding) and re-render the home view."""
    page.evaluate("""topic => {
        topics.push(topic);
        renderCollectionTabs();
        renderProgress();
    }""", topic)


def t_escape_topic_fields(page):
    page.goto(f"{BASE}/#home")
    page.wait_for_selector(".topic-card")
    inject_topic(page, {"slug": EVIL_SLUG, "title": EVIL, "category": EVIL, "collections": [EVIL], "related": []})
    page.wait_for_timeout(500)  # an <img src=x> errors within a few ms; give the handler every chance
    injected = page.evaluate("document.querySelectorAll('#topic-nav img, #topic-grid img, #collection-tabs img').length")
    check(injected == 0, f"{injected} <img> element(s) injected by topic fields")
    check(page.evaluate("window.__pwned") is None, "the injected onerror handler ran (window.__pwned is set)")
    card = page.locator(f'#topic-grid [data-topic="{EVIL_SLUG}"]')
    check(card.count() == 1, "the injected topic has no card")
    check(card.locator(".card-title").text_content() == EVIL, f"card title is {card.locator('.card-title').text_content()!r}, want the literal text")
    check(EVIL in card.locator(".card-meta").text_content(), "card category is not the literal text")
    check(card.locator(".card-collection").text_content() == EVIL, "card collection is not the literal text")
    nav = page.locator(f'#topic-nav [data-topic="{EVIL_SLUG}"]')
    check(nav.count() == 1 and EVIL in nav.text_content(), "nav entry is not the literal title")


def t_escape_quote_in_slug_attr(page):
    """A slug is server-checked, but the attribute it lands in is escaped anyway: a quote cannot add attributes."""
    page.goto(f"{BASE}/#home")
    page.wait_for_selector(".topic-card")
    inject_topic(page, {"slug": 'x" data-owned="1', "title": "Quoted", "category": "Mind", "collections": ["Q"], "related": []})
    check(page.evaluate("document.querySelectorAll('[data-owned]').length") == 0, "a quote in a slug added an attribute")


# ---------------------------------------------------------------- user modules

def module(slug=MODULE_SLUG, title=MODULE_TITLE, lesson=None):
    return {"slug": slug, "title": title, "status": "published", "lesson": lesson or MODULE_LESSON,
            "cost_usd": 1.25, "published_at": "2026-12-24T12:00:00Z", "updated_at": "2026-12-24T12:00:00Z"}


def export_zip():
    """A small real zip (what GET /api/modules/<slug>/export serves), distinct per run of the suite."""
    buf = io.BytesIO()
    with zipfile.ZipFile(buf, "w") as zf:
        zf.writestr(f"{MODULE_SLUG}/README.md", "# Add tide pools to Tangent\n")
        zf.writestr(f"{MODULE_SLUG}/lessons/{MODULE_SLUG}.js", "window.lessonData = window.lessonData || {};\n")
    return buf.getvalue()


EXPORT_ZIP = export_zip()
EXPORT_HELP = "Files + steps to add this module to Tangent's built-in topics (tools/import-module.mjs)"
DRAFT_ERROR = "only a published module can be exported (this one is a draft)"


def stub_api(page, modules=None, modules_status=200, signed_in=True, export_status=200, delete_status=204):
    """Every /api call answered in the page. Returns the log of (method, path, authorization) seen.

    export_status / delete_status: what GET .../export and DELETE /api/modules/<slug> answer (the
    server's own error bodies for 404/409/503, server/module_export.go + modules.go)."""
    seen = []
    if signed_in:
        page.add_init_script(session_init_script())
    errors = {404: "no such module", 409: DRAFT_ERROR, 503: "modules are not configured on this server"}

    def handle(route):
        req = route.request
        path = req.url.split("://", 1)[1].split("/", 1)[1].split("?")[0]
        path = path[path.index("api/"):]
        seen.append((req.method, path, req.headers.get("authorization", "")))
        if path == "api/modules":
            if modules_status != 200:
                return route.fulfill(status=modules_status, content_type="application/json", body='{"error":"test: refused"}')
            return route.fulfill(status=200, content_type="application/json", body=json.dumps({"modules": modules or []}))
        if path.startswith("api/modules/") and path.endswith("/export") and req.method == "GET":
            if export_status != 200:
                return route.fulfill(status=export_status, content_type="application/json", body=json.dumps({"error": errors[export_status]}))
            return route.fulfill(status=200, content_type="application/zip", body=EXPORT_ZIP,
                                 headers={"Content-Disposition": f'attachment; filename="tangent-module-{path.split("/")[2]}.zip"'})
        if path.startswith("api/modules/") and path.count("/") == 2 and req.method == "DELETE":
            if delete_status != 204:
                return route.fulfill(status=delete_status, content_type="application/json", body=json.dumps({"error": errors[delete_status]}))
            return route.fulfill(status=204, body="")
        if path.startswith("api/modules/") and path.endswith("/report"):
            slug = path.split("/")[2]
            if any(m["slug"] == slug for m in modules or []):
                return route.fulfill(status=200, content_type="text/markdown; charset=utf-8", body=MODULE_REPORT)
            return route.fulfill(status=404, content_type="application/json", body='{"error":"no such module"}')
        if path == "api/progress":  # an echo server: the merged document is what the device sent
            return route.fulfill(status=200, content_type="application/json", body=req.post_data or "{}")
        if path == "api/health":
            return route.fulfill(status=200, content_type="application/json", body=json.dumps({"chat": False, "dictation": False, "progress": True}))
        return route.fulfill(status=404, content_type="application/json", body='{"error":"no such route"}')

    page.route("**/api/**", handle)
    return seen


def wait_modules(page, n):
    page.wait_for_function("n => document.documentElement.dataset.modulesLoaded === String(n)", arg=n)


def tabs(page):
    return page.evaluate("[...document.querySelectorAll('.collection-tab')].map(t => t.dataset.collection + '=' + t.querySelector('.collection-count').textContent)")


def assert_static(page, label):
    check(page.locator("#topic-grid .topic-card").count() == STATIC_CARDS, f"{label}: {page.locator('#topic-grid .topic-card').count()} cards, want {STATIC_CARDS}")
    check(tabs(page) == STATIC_TABS, f"{label}: tabs {tabs(page)}, want {STATIC_TABS}")
    check(page.inner_text("#progress-count").endswith(f"/ {STATIC_CARDS}"), f"{label}: progress count {page.inner_text('#progress-count')!r}")
    check(page.evaluate("topics.every(t => !t.userModule)"), f"{label}: a user module is in topics")


def open_my_modules(page):
    page.click('.collection-tab[data-collection="My modules"]')
    cards = page.locator("#topic-grid .topic-card")
    check(cards.count() == 1, f"My modules tab shows {cards.count()} cards, want 1")
    return cards.first


def t_module_card(page):
    stub_api(page, [module()])
    page.goto(f"{BASE}/#home")
    wait_modules(page, 1)
    check(tabs(page) == ["All=47", "Worldview Patch=22", "Life Changing=23", "Origins=2", "My modules=1"], f"tabs {tabs(page)}")
    card = open_my_modules(page)
    check(card.get_attribute("data-topic") == MODULE_SLUG, f"card slug {card.get_attribute('data-topic')}")
    check(card.locator(".card-title").text_content() == MODULE_TITLE, "card title")
    check(card.locator(".card-collection").text_content() == "My modules", "card collection")
    check("Mine" in card.locator(".card-meta").text_content(), "card category")
    check("var(--rh-accent-2)" in (card.get_attribute("style") or ""), f"card accent: {card.get_attribute('style')}")
    check(page.locator(f'#topic-nav [data-topic="{MODULE_SLUG}"]').count() == 1, "no nav entry")
    check(page.inner_text("#progress-count") == "0 / 47", f"progress {page.inner_text('#progress-count')}")


def t_module_lesson_resume_report(page):
    seen = stub_api(page, [module()])
    page.goto(f"{BASE}/#home")
    wait_modules(page, 1)
    open_my_modules(page).click()
    page.wait_for_selector('[data-testid="lesson-screen"]')
    check(screen_kind(page) == "intro", f"module opened on {screen_kind(page)}")
    check(page.inner_text("#lesson-topic-title") == MODULE_TITLE, "lesson header title")
    data = lesson_data(page, MODULE_SLUG)
    check(data == MODULE_LESSON, "lessonData[slug] is not the API's lesson")
    # Part way: the second concept's activity (the stepper).
    run_to(page, data, lambda p: screen_kind(p) == "activity" and screen_concept(p) == "tp-shells")
    check(page.locator('[data-testid="activity-stepper"]').count() == 1, "the second activity is not the stepper")
    check(page.evaluate("location.hash") == f"#{MODULE_SLUG}", f"hash {page.evaluate('location.hash')}")
    # Reload: the module arrives from the API after app.js routed, the deep link still opens it, resumed.
    page.reload()
    wait_modules(page, 1)
    page.wait_for_selector('[data-testid="lesson-screen"]')
    check(screen_kind(page) == "activity" and screen_concept(page) == "tp-shells",
          f"after reload: {screen_kind(page)}/{screen_concept(page)}, want activity/tp-shells")
    run_to(page, data, lambda p: screen_kind(p) == "recap")
    check(page.locator('[data-testid="recap-hub"]').count() == 1, "no recap hub")
    check(page.evaluate("slug => Boolean(JSON.parse(localStorage.getItem('rabbit-hole-lessons-v1'))[slug].completedAt)", MODULE_SLUG), "lesson not completed")
    page.click("#recap-report")
    page.wait_for_function("() => { const b = document.querySelector('[data-testid=\"report-body\"]'); return b && !b.querySelector('.loading'); }")
    body = page.inner_text('[data-testid="report-body"]')
    check("Barnacles live high" in body, f"report body: {body[:200]!r}")
    reports = [s for s in seen if s[1] == f"api/modules/{MODULE_SLUG}/report"]
    check(len(reports) == 1 and reports[0][2].startswith("Bearer "), f"report requests: {reports}")
    check(not any(s[1].startswith("reports/") for s in seen), "fetched a static report")
    page.keyboard.press("Escape")
    check(screen_kind(page) == "recap", "Escape from the report did not return to the recap")


def t_module_deep_link(page):
    stub_api(page, [module()])
    page.goto(f"{BASE}/#{MODULE_SLUG}")
    page.wait_for_selector('[data-testid="lesson-screen"]')
    check(screen_kind(page) == "intro", f"deep link opened {screen_kind(page)}")
    check(page.evaluate("activeTopic && activeTopic.slug") == MODULE_SLUG, "active topic")
    click_next(page)


def t_signed_out_unchanged(page):
    seen = stub_api(page, [module()], signed_in=False)
    page.goto(f"{BASE}/#home")
    page.wait_for_selector(".topic-card")
    wait_modules(page, 0)
    page.wait_for_timeout(300)
    assert_static(page, "signed out")
    check(not any(s[1].startswith("api/modules") for s in seen), f"signed out, yet requested {seen}")
    # A signed-out deep link to a module slug opens nothing.
    page.goto(f"{BASE}/#{MODULE_SLUG}")
    page.wait_for_timeout(300)
    check(page.locator("#topic-view").is_hidden(), "a module deep link opened while signed out")


def t_no_modules_unchanged(page):
    seen = stub_api(page, [])
    page.goto(f"{BASE}/#home")
    wait_modules(page, 0)
    assert_static(page, "no modules")
    check(any(s[1] == "api/modules" for s in seen), "never asked for modules")


def t_api_refused_unchanged(page):
    stub_api(page, [module()], modules_status=503)
    page.goto(f"{BASE}/#home")
    wait_modules(page, 0)
    assert_static(page, "API 503")


def t_no_shadowing(page):
    stub_api(page, [module(slug="game-theory", title="Hijacked"), module()])
    page.goto(f"{BASE}/#home")
    page.wait_for_function("document.documentElement.dataset.modulesLoaded !== undefined")
    loaded = page.evaluate("document.documentElement.dataset.modulesLoaded")
    check(loaded == "1", f"{loaded} modules loaded, want 1 (game-theory is static)")
    check(page.locator('#topic-grid [data-topic="game-theory"]').count() == 1, "game-theory duplicated")
    check(page.locator('#topic-grid [data-topic="game-theory"] .card-title').text_content() == "Game theory", "static title replaced")
    check(page.evaluate("window.lessonData['game-theory'].title") != MODULE_LESSON["title"], "static lesson replaced")


def t_sign_out_removes(page):
    stub_api(page, [module()])
    page.goto(f"{BASE}/#{MODULE_SLUG}")
    page.wait_for_selector('[data-testid="lesson-screen"]')
    page.evaluate("window.RHAuth.signOut()")
    wait_modules(page, 0)
    page.wait_for_selector("#home-view:not([hidden])")
    assert_static(page, "after sign-out")
    check(page.evaluate("slug => !(slug in window.lessonData)", MODULE_SLUG), "lessonData kept the module")


def t_module_title_escaped(page):
    stub_api(page, [module(title=EVIL)])
    page.goto(f"{BASE}/#home")
    wait_modules(page, 1)
    page.wait_for_timeout(500)
    check(page.evaluate("document.querySelectorAll('#topic-nav img, #topic-grid img').length") == 0, "module title injected an element")
    check(page.evaluate("window.__pwned") is None, "module title ran a handler")
    check(open_my_modules(page).locator(".card-title").text_content() == EVIL, "module title not shown as text")


# ---------------------------------------------------------------- module actions: export + delete

SPY_OBJECT_URLS = """
window.__created = []; window.__revoked = [];
const create = URL.createObjectURL.bind(URL), revoke = URL.revokeObjectURL.bind(URL);
URL.createObjectURL = blob => { const url = create(blob); window.__created.push(url); return url; };
URL.revokeObjectURL = url => { window.__revoked.push(url); revoke(url); };
"""


def bearer(page):
    token = page.evaluate("window.RHAuth.accessToken()")
    check(isinstance(token, str) and len(token) > 20, f"no access token in the page: {token!r}")
    return f"Bearer {token}"


def open_module(page, slug=MODULE_SLUG):
    page.goto(f"{BASE}/#{slug}")
    page.wait_for_selector('[data-testid="lesson-screen"]')
    check(page.evaluate("activeTopic && activeTopic.slug") == slug, "the module did not open")


def downloads_of(page):
    got = []
    page.on("download", lambda d: got.append(d))
    return got


def t_module_export_download(page):
    seen = stub_api(page, [module()])
    page.add_init_script(SPY_OBJECT_URLS)
    open_module(page)
    check(page.locator("#module-actions").is_visible(), "no module actions on the module's lesson view")
    check(page.inner_text("#module-export-help") == EXPORT_HELP, f"help line: {page.inner_text('#module-export-help')!r}")
    check(page.get_attribute("#module-export", "title") == EXPORT_HELP, f"tooltip: {page.get_attribute('#module-export', 'title')!r}")
    with page.expect_download() as info:
        page.click("#module-export")
    download = info.value
    check(download.suggested_filename == f"{MODULE_SLUG}-tangent-topic.zip", f"filename {download.suggested_filename!r}")
    with open(download.path(), "rb") as fh:
        check(fh.read() == EXPORT_ZIP, "the saved file is not the served zip")
    exports = [s for s in seen if s[1] == f"api/modules/{MODULE_SLUG}/export"]
    check(exports == [("GET", f"api/modules/{MODULE_SLUG}/export", bearer(page))], f"export requests: {exports}")
    page.wait_for_function("window.__revoked.length >= 1")
    created, revoked = page.evaluate("[window.__created, window.__revoked]")
    check(len(created) == 1 and revoked == created, f"object URLs created {created}, revoked {revoked}")
    check(page.locator("#module-actions-error").is_hidden(), "an error shows after a good download")
    check(not page.locator("#module-export").is_disabled(), "the button stayed disabled")


def export_error_case(status, want):
    def t(page):
        stub_api(page, [module()], export_status=status)
        got = downloads_of(page)
        open_module(page)
        page.click("#module-export")
        error = page.locator("#module-actions-error")
        error.wait_for(state="visible")
        text = error.inner_text()
        check(want in text and str(status) in text, f"{status}: error reads {text!r}, want {want!r} and the status")
        page.wait_for_timeout(300)
        check(not got, f"{status}: a download fired")
        check(not page.locator("#module-export").is_disabled(), f"{status}: the button stayed disabled")
    return t


def t_module_actions_absent_static(page):
    stub_api(page, [module()])
    page.goto(f"{BASE}/#game-theory")
    page.wait_for_selector('[data-testid="lesson-screen"]')
    wait_modules(page, 1)
    check(page.locator("#module-actions").count() == 1, "no #module-actions element in the page")
    check(page.locator("#module-actions").is_hidden(), "module actions on a static topic")
    # Module -> static topic in the same tab: the actions go away again.
    page.click(f'#topic-nav [data-topic="{MODULE_SLUG}"]')
    page.locator("#module-actions").wait_for(state="visible")
    page.click('#topic-nav [data-topic="game-theory"]')
    page.wait_for_function("activeTopic && activeTopic.slug === 'game-theory'")
    check(page.locator("#module-actions").is_hidden(), "module actions stayed on a static topic opened after a module")
    check(page.locator("#module-export, #module-delete").evaluate_all("els => els.every(el => !el.offsetParent)"), "a control is rendered")


def t_module_actions_absent_signed_out(page):
    seen = stub_api(page, [module()], signed_in=False)
    page.goto(f"{BASE}/#game-theory")
    page.wait_for_selector('[data-testid="lesson-screen"]')
    wait_modules(page, 0)
    # The element is in the page (so is_hidden is not vacuous), and hidden.
    check(page.locator("#module-actions").count() == 1, "no #module-actions element in the page")
    check(page.locator("#module-actions").is_hidden(), "module actions while signed out")
    # Even pushed into topics by hand, a userModule topic opened signed out shows no actions.
    page.evaluate("""() => { window.lessonData['tide-pools'] = window.lessonData['game-theory'];
        topics.push({ slug: 'tide-pools', title: 'Tide pools', category: 'Mine', collections: ['My modules'], related: [], userModule: true });
        openTopic('tide-pools'); }""")
    page.wait_for_function("activeTopic && activeTopic.slug === 'tide-pools'")
    check(page.locator("#module-actions").is_hidden(), "module actions on a userModule topic while signed out")
    check(not any("export" in s[1] or s[0] == "DELETE" for s in seen), f"signed out, yet requested {seen}")


def t_module_delete(page):
    seen = stub_api(page, [module()])
    page.goto(f"{BASE}/#home")
    wait_modules(page, 1)
    page.evaluate("window.__sameDocument = true")
    open_my_modules(page).click()
    page.wait_for_selector('[data-testid="lesson-screen"]')
    # Cancel first: nothing is deleted.
    page.click("#module-delete")
    dialog = page.locator("#rh-confirm")
    dialog.wait_for(state="visible")
    check(MODULE_TITLE in page.inner_text("#rh-confirm-title"), f"confirm title {page.inner_text('#rh-confirm-title')!r}")
    page.click("#rh-confirm-cancel")
    page.wait_for_timeout(300)
    check(not any(s[0] == "DELETE" for s in seen), f"cancel still deleted: {seen}")
    check(page.evaluate("activeTopic && activeTopic.slug") == MODULE_SLUG, "cancel left the module")
    # Confirm: DELETE with the bearer, the module leaves My modules, no reload.
    page.click("#module-delete")
    dialog.wait_for(state="visible")
    page.click("#rh-confirm-ok")
    page.wait_for_selector("#home-view:not([hidden])")
    deletes = [s for s in seen if s[0] == "DELETE"]
    check(deletes == [("DELETE", f"api/modules/{MODULE_SLUG}", bearer(page))], f"delete requests: {deletes}")
    check(page.evaluate("window.__sameDocument") is True, "the page reloaded")
    check(page.locator(f'#topic-grid [data-topic="{MODULE_SLUG}"]').count() == 0, "the module's card is still there")
    check(page.locator(f'#topic-nav [data-topic="{MODULE_SLUG}"]').count() == 0, "the module's nav entry is still there")
    check(page.evaluate("document.documentElement.dataset.modulesLoaded") == "0", "modulesLoaded not updated")
    check(page.evaluate("slug => !(slug in window.lessonData)", MODULE_SLUG), "lessonData kept the module")
    assert_static(page, "after delete")


def t_module_delete_error(page):
    seen = stub_api(page, [module()], delete_status=503)
    open_module(page)
    page.click("#module-delete")
    page.locator("#rh-confirm").wait_for(state="visible")
    page.click("#rh-confirm-ok")
    error = page.locator("#module-actions-error")
    error.wait_for(state="visible")
    text = error.inner_text()
    check("modules are not configured on this server" in text and "503" in text, f"error reads {text!r}")
    check(any(s[0] == "DELETE" for s in seen), "no DELETE sent")
    check(page.evaluate("activeTopic && activeTopic.slug") == MODULE_SLUG, "a failed delete left the module")
    check(page.evaluate("topics.some(t => t.userModule)"), "a failed delete removed the module")


def t_module_delete_title_escaped(page):
    stub_api(page, [module(title=EVIL)])
    open_module(page)
    page.click("#module-delete")
    page.locator("#rh-confirm").wait_for(state="visible")
    page.wait_for_timeout(300)
    check(EVIL in page.locator("#rh-confirm-title").text_content(), "the title is not shown as text in the confirm")
    check(page.evaluate("document.querySelectorAll('#rh-confirm img, #module-actions img, #topic-view header img').length") == 0, "the title injected an element")
    check(page.evaluate("window.__pwned") is None, "the title ran a handler")
    page.click("#rh-confirm-cancel")


TESTS = [
    ("escape[title/category/collections]", t_escape_topic_fields),
    ("escape[slug attribute]", t_escape_quote_in_slug_attr),
    ("modules[card under My modules]", t_module_card),
    ("modules[lesson end to end, resume after reload, report]", t_module_lesson_resume_report),
    ("modules[deep link waits for the load]", t_module_deep_link),
    ("modules[signed out: static app unchanged]", t_signed_out_unchanged),
    ("modules[signed in, none: static app unchanged]", t_no_modules_unchanged),
    ("modules[API refused: static app unchanged]", t_api_refused_unchanged),
    ("modules[never shadows a static topic]", t_no_shadowing),
    ("modules[sign-out removes them]", t_sign_out_removes),
    ("modules[title escaped]", t_module_title_escaped),
    ("actions[download as base topic: bearer, filename, bytes, URL revoked]", t_module_export_download),
    ("actions[export 409 shown inline]", export_error_case(409, DRAFT_ERROR)),
    ("actions[export 404 shown inline]", export_error_case(404, "no such module")),
    ("actions[export 503 shown inline]", export_error_case(503, "modules are not configured on this server")),
    ("actions[absent on static topics]", t_module_actions_absent_static),
    ("actions[absent signed out]", t_module_actions_absent_signed_out),
    ("actions[delete: confirm, DELETE, card gone, no reload]", t_module_delete),
    ("actions[delete 503 shown inline, module kept]", t_module_delete_error),
    ("actions[delete confirm escapes the title]", t_module_delete_title_escaped),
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
