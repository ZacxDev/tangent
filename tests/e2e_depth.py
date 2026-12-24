#!/usr/bin/env python3
"""End-to-end tests for "depth without scope creep": tap-to-define glossary terms and dig-deeper trails
(lesson-engine.js; schema in lesson-data.js, "Glossary" and "Dig-deeper trails"). Playwright, sync API.

Run with tests/run.sh, or alone against a served checkout:
  RH_BASE_URL=http://127.0.0.1:8781 nix-shell -p "python3.withPackages(ps: [ps.playwright])" \
    playwright-driver.browsers --run 'python3 tests/e2e_depth.py'

Env: RH_BASE_URL (default http://127.0.0.1:8766); RH_DEPTH_SHOTS screenshot dir (default /tmp/rh-depth-shots).
Args: -k <substr> (repeatable) to filter by name.

Expectations are read from the LESSON DATA the page itself loaded (window.lessonData) and from the narration
manifest/timing files, never from the renderer. The "Ask more" test signs the page in and answers the study
chat's /api calls with page.route (health says chat is up; nothing is ever sent), so it runs against the
plain static server. Prints "PASS <name>" / "FAIL <name>: <message>" per test, then a summary; exit 1 on failure.
"""
import json
import os
import re
import sys
import time
import traceback

from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from e2e_lessons import (BASE, TestFailure, check, click_next, run_to, screen_concept, screen_kind,  # noqa: E402
                         start_lesson)
from rh_auth_helpers import session_init_script  # noqa: E402

SHOTS = os.environ.get("RH_DEPTH_SHOTS", "/tmp/rh-depth-shots")
TOOLS = "evolution-of-tools"
METAL = "history-of-metallurgy"
POP = "#rh-term-pop"
TERM_RE = re.compile(r"\[\[([^\[\]|*]+)(?:\|([a-z0-9-]+))?\]\]")


def marker_keys(text):
    """Glossary keys a string's [[display|key]] markers point at (written here, not read from the engine)."""
    return [key or display.strip().lower().replace(" ", "-") for display, key in TERM_RE.findall(text or "")]


def go_to(page, slug, kind, cid):
    data = start_lesson(page, slug)
    run_to(page, data, lambda p: screen_kind(p) == kind and screen_concept(p) == cid)
    return data


def concept(data, cid):
    return next(c for c in data["concepts"] if c["id"] == cid)


def screen_terms(page):
    return page.eval_on_selector_all('[data-testid="lesson-screen"] .rh-term', "els => els.map(e => e.dataset.term)")


def pop_state(page):
    return page.evaluate("""() => {
        const pop = document.querySelector('#rh-term-pop');
        const open = [...document.querySelectorAll('.rh-term[aria-expanded="true"]')].map(e => e.dataset.term);
        return { pops: document.querySelectorAll('.rh-term-pop').length, open,
                 inNarration: Boolean(pop && pop.closest('[data-narration-id]')),
                 text: pop ? pop.innerText : null,
                 href: pop ? pop.querySelector('a') && pop.querySelector('a').href : null,
                 active: document.activeElement && (document.activeElement.closest('#rh-term-pop') ? 'pop' : document.activeElement.classList.contains('rh-term') ? 'term:' + document.activeElement.dataset.term : document.activeElement.id || document.activeElement.tagName) };
    }""")


# ---------------------------------------------------------------- glossary terms

def t_term_click(page):
    data = go_to(page, TOOLS, "explain", "et-composite")
    want = [k for p in concept(data, "et-composite")["explain"] for k in marker_keys(p)]
    check(want, "fixture: et-composite's explanation has no glossary markers")
    check(screen_terms(page) == want, f"terms on screen {screen_terms(page)} != markers in the data {want}")
    # Every narrated term sits INSIDE its narration block, as plain words of it.
    check(page.evaluate("[...document.querySelectorAll('.lesson-explain .rh-term')].every(t => t.closest('[data-narration-id]'))"),
          "an explain term is not inside its narrated paragraph")
    key = want[0]
    entry = data["glossary"][key]
    term = page.locator(f'[data-testid="lesson-screen"] .rh-term[data-term="{key}"]').first
    check(term.get_attribute("aria-expanded") == "false", "term starts expanded")
    term.click()
    s = pop_state(page)
    check(s["pops"] == 1 and s["open"] == [key], f"click did not open exactly this definition: {s}")
    check(term.get_attribute("aria-controls") == "rh-term-pop", "aria-controls does not point at the popover")
    check(page.get_attribute(POP, "role") == "dialog", "popover is not a dialog")
    check(not s["inNarration"], "the definition was put inside a narrated block")
    check(entry["def"] in s["text"] and entry["term"] in s["text"], f"popover does not show the entry's term + definition: {s['text'][:120]!r}")
    check(s["href"] == entry["source"]["url"], f"source link {s['href']!r} != {entry['source']['url']!r}")
    time.sleep(0.4)  # longer than narration's click-to-seek grace: a term click must not start the audio
    check(page.evaluate("window.narration.debug().status") == "idle", "clicking a term started narration")
    term.click()
    s = pop_state(page)
    check(s["pops"] == 0 and s["open"] == [], f"second click did not close it: {s}")


def t_term_keyboard(page):
    go_to(page, TOOLS, "explain", "et-composite")
    keys = screen_terms(page)
    screen_before = screen_kind(page)
    page.focus(f'.rh-term[data-term="{keys[0]}"]')
    page.keyboard.press("Enter")
    s = pop_state(page)
    check(s["pops"] == 1 and s["open"] == [keys[0]] and s["active"] == "pop", f"Enter did not open and focus the definition: {s}")
    page.keyboard.press("Escape")
    s = pop_state(page)
    check(s["pops"] == 0 and s["active"] == f"term:{keys[0]}", f"Escape did not close and return focus to the term: {s}")
    check(page.locator('[data-testid="lesson-screen"]').count() == 1 and screen_kind(page) == screen_before,
          "Escape on an open definition also left the lesson (app.js Escape ran)")
    page.keyboard.press(" ")
    s = pop_state(page)
    check(s["pops"] == 1 and s["open"] == [keys[0]], f"Space did not open the definition: {s}")
    # Tab reaches the close button and the source link; tabbing past the last one closes and returns.
    page.keyboard.press("Tab")
    check(page.evaluate("document.activeElement.matches('#rh-term-pop .rh-term-close')"), "Tab did not reach the close button")
    page.keyboard.press("Tab")
    check(page.evaluate("document.activeElement.matches('#rh-term-pop a')"), "Tab did not reach the source link")
    page.keyboard.press("Tab")
    s = pop_state(page)
    check(s["pops"] == 0 and s["active"] == f"term:{keys[0]}", f"tabbing out did not close and return to the term: {s}")
    check(page.evaluate("getComputedStyle(document.activeElement).outlineStyle") != "none", "term has no visible focus outline")
    # Escape with nothing open still does what it always did (leaves the lesson for the topic list).
    page.keyboard.press("Escape")
    check(page.locator('[data-testid="lesson-screen"]').count() == 0 or page.locator("#topic-view").is_hidden(),
          "with no definition open, Escape no longer leaves the lesson")


def t_term_one_at_a_time(page):
    go_to(page, TOOLS, "explain", "et-composite")
    keys = screen_terms(page)
    check(len(set(keys)) >= 2, f"fixture: need two different terms on this screen, got {keys}")
    a, b = keys[0], next(k for k in keys if k != keys[0])
    page.click(f'.rh-term[data-term="{a}"]')
    page.click(f'.rh-term[data-term="{b}"]')
    s = pop_state(page)
    check(s["pops"] == 1 and s["open"] == [b], f"two definitions open, or the wrong one: {s}")
    page.click(".lesson-header h2")  # outside the popover and any term
    s = pop_state(page)
    check(s["pops"] == 0 and s["open"] == [], f"click outside did not close it: {s}")
    page.click(f'.rh-term[data-term="{a}"]')
    page.click(f"{POP} .rh-term-def")  # inside the popover: stays open
    check(pop_state(page)["pops"] == 1, "a click inside the definition closed it")
    page.click(f"{POP} .rh-term-close")
    s = pop_state(page)
    check(s["pops"] == 0 and s["active"] == f"term:{a}", f"✕ did not close and return focus: {s}")


def t_terms_everywhere_allowed(page, slug):
    """Full run: every marker in the data renders as a term on its screen; no term in a question, option,
    the recap or a trail; narrated blocks holding terms are wrapped (= their text matched the clip);
    every glossary entry is reachable; the definition never lands in narrated text."""
    data = start_lesson(page, slug)
    seen = set()
    problems = []

    def on_screen(kind, cid):
        page.evaluate("() => window.narration.settled()")
        info = page.evaluate("""() => ({
            terms: [...document.querySelectorAll('[data-testid="lesson-screen"] .rh-term')].map(t => t.dataset.term),
            badPlace: [...document.querySelectorAll('[data-testid="lesson-screen"] .rh-term')].filter(t => t.closest('.mc-prompt, .mc-option, .mc-feedback, [data-predict], .lesson-one-sentence, .lesson-takeaways, .lesson-dig, h2, figcaption')).length,
            unwrapped: [...document.querySelectorAll('[data-narration-id]')].filter(b => b.querySelector('.rh-term') && b.dataset.narrReady !== '1').map(b => b.dataset.narrationId),
        })""")
        seen.update(info["terms"])
        if info["badPlace"]:
            problems.append(f"{kind}/{cid}: a term inside a question/option/feedback/recap/trail/heading")
        if info["unwrapped"]:
            problems.append(f"{kind}/{cid}: narrated blocks with terms not wrapped for narration: {info['unwrapped']}")
        if info["terms"]:
            page.click(f'[data-testid="lesson-screen"] .rh-term[data-term="{info["terms"][0]}"]')
            s = pop_state(page)
            if s["pops"] != 1 or s["inNarration"]:
                problems.append(f"{kind}/{cid}: definition did not open outside narration: {s}")
            page.keyboard.press("Escape")

    # shots= runs once an activity is complete (and on other screens): a kit's later items and their
    # feedback (sorter "why") only exist then.
    run_to(page, data, lambda p: screen_kind(p) == "recap", on_screen=on_screen,
           shots=lambda kind, cid: kind == "activity" and on_screen(kind, cid))
    on_screen("recap", None)
    check(not problems, "; ".join(problems[:4]))
    missing = sorted(set(data.get("glossary", {})) - seen)
    check(not missing, f"glossary entries never shown as a term on any screen: {missing}")


# ---------------------------------------------------------------- trails

def t_trails(page):
    data = go_to(page, TOOLS, "example", "et-composite")
    c = concept(data, "et-composite")
    check(page.locator('[data-testid="dig-deeper"]').count() == 0, "the drawer shows before the worked example is finished")
    while next_button_text(page).startswith("Next step"):
        click_next(page)
    drawer = page.locator('[data-testid="dig-deeper"]')
    check(drawer.count() == 1, "no Dig deeper drawer after the last example step")
    check(drawer.evaluate("d => !d.open"), "drawer is not collapsed by default")
    check(page.locator('[data-testid="trail"]').count() == len(c["trails"]), "trail count differs from the data")
    check(page.locator('[data-testid="dig-deeper"] [data-narration-id]').count() == 0, "a trail is narrated")
    check(page.locator('[data-testid="trail"]').first.is_hidden(), "trails visible while the drawer is closed")
    page.click('[data-testid="dig-deeper"] > summary')
    trails = page.locator('[data-testid="trail"]')
    check(trails.evaluate_all("els => els.every(e => !e.open)"), "a trail answer is expanded by default")
    for i, trail in enumerate(c["trails"]):
        item = trails.nth(i)
        check(item.locator("summary").inner_text().strip() == trail["q"], f"trail {i} question differs")
        check(item.locator(".lesson-trail-body").is_hidden(), f"trail {i} answer visible before expanding")
        item.locator("summary").click()
        check(item.locator(".lesson-trail-body").is_visible(), f"trail {i} did not expand")
        check(trail["a"].replace("**", "")[:60] in item.inner_text(), f"trail {i} answer not shown")
        hrefs = item.locator(".lesson-sources a").evaluate_all("els => els.map(a => a.href)")
        check(hrefs == [s["url"] for s in trail["sources"]], f"trail {i} sources {hrefs} != data")
        check(item.locator("[data-trail-ask]").is_hidden(), f"trail {i}: 'Ask more' shown although the chat is unavailable here")
    # Not part of the flow: the screen list (and so screen count, resume keys) is what it would be without trails.
    lens = page.evaluate("""() => {
        const lesson = window.lessonData['evolution-of-tools'];
        const bare = { ...lesson, concepts: lesson.concepts.map(({ trails, ...rest }) => rest) };
        return [buildLessonScreens(lesson).map(s => s.key).join(','), buildLessonScreens(bare).map(s => s.key).join(',')];
    }""")
    check(lens[0] == lens[1], "trails changed the lesson's screen sequence")
    check(next_button_text(page).startswith("Ready for a check"), "the example screen no longer leads to the check")
    click_next(page)
    check(screen_kind(page) == "check", "did not advance to the check")


def next_button_text(page):
    return page.locator("#lesson-next").inner_text()


def mock_chat(page, posted):
    page.add_init_script(session_init_script())

    def handle(route):
        url = route.request.url
        if route.request.method == "POST":
            posted.append(url)
            return route.fulfill(status=500, content_type="application/json", body='{"error":"test: nothing may be sent"}')
        if "/api/health" in url:
            return route.fulfill(status=200, content_type="application/json", body=json.dumps({"chat": True, "dictation": False}))
        if "/api/threads" in url:
            return route.fulfill(status=200, content_type="application/json", body=json.dumps({"turns": []}))
        if "/api/stream" in url:
            return route.fulfill(status=200, content_type="text/event-stream", body="")
        return route.fulfill(status=200, content_type="application/json", body="{}")

    page.route("**/api/**", handle)


def t_ask_more(page):
    posted = []
    mock_chat(page, posted)
    go_to(page, TOOLS, "example", "et-composite")
    while next_button_text(page).startswith("Next step"):
        click_next(page)
    page.wait_for_function("window.rhChat && window.rhChat.state.available === true")
    page.click('[data-testid="dig-deeper"] > summary')
    data = page.evaluate("window.lessonData['evolution-of-tools']")
    trail = concept(data, "et-composite")["trails"][1]
    item = page.locator(f'[data-trail-id="{trail["id"]}"]')
    item.locator("summary").click()
    ask = item.locator("[data-trail-ask]")
    check(ask.is_visible(), "'Ask more' hidden although the chat is available")
    check(page.locator("#rh-chat").is_hidden(), "chat open before asking")
    ask.click()
    page.wait_for_selector("#rh-chat:not([hidden])")
    check(page.input_value("#rh-chat-input") == trail["q"], f"chat input is {page.input_value('#rh-chat-input')!r}, expected the trail question")
    page.wait_for_timeout(100)
    active = page.evaluate("document.activeElement && (document.activeElement.id || document.activeElement.outerHTML.slice(0, 80))")
    check(active == "rh-chat-input", f"focus not in the chat input (on {active!r})")
    check(page.locator("#rh-chat-quote").is_hidden(), "a quote box was shown for a pre-filled question")
    time.sleep(0.3)
    check(not posted, f"asking pre-filled the chat but something was POSTed: {posted}")


def t_ask_more_signed_out(page):
    go_to(page, TOOLS, "example", "et-composite")
    while next_button_text(page).startswith("Next step"):
        click_next(page)
    page.wait_for_function("window.rhChat && window.rhChat.state.available === false")
    page.click('[data-testid="dig-deeper"] > summary')
    check(page.locator("[data-trail-ask]").count() >= 2, "fixture: no Ask more buttons rendered")
    check(page.locator("[data-trail-ask]").evaluate_all("els => els.every(e => e.hidden && e.offsetParent === null)"),
          "'Ask more' visible with the chat unavailable (no server / signed out)")
    # The drawer was rendered while the chat may still have been "checking"; availability arriving later
    # (the rh:chat-availability event) must still leave the buttons hidden, and a later "available" shows them.
    page.evaluate("window.rhChat.state.available = true; document.dispatchEvent(new CustomEvent('rh:chat-availability'))")
    check(page.locator("[data-trail-ask]").first.evaluate("e => !e.hidden"), "the availability event does not re-show 'Ask more'")
    page.evaluate("window.rhChat.state.available = false; document.dispatchEvent(new CustomEvent('rh:chat-availability'))")
    check(page.locator("[data-trail-ask]").first.evaluate("e => e.hidden"), "the availability event does not hide 'Ask more'")


# ---------------------------------------------------------------- layout + screenshots

def overflow(page):
    return page.evaluate("""() => {
        const vw = document.documentElement.clientWidth;
        const out = [];
        if (document.documentElement.scrollWidth > vw + 1) out.push('page scrolls sideways: ' + document.documentElement.scrollWidth + ' > ' + vw);
        for (const el of document.querySelectorAll('#rh-term-pop, [data-testid="dig-deeper"], [data-testid="trail"], .rh-term')) {
            const r = el.getBoundingClientRect();
            if (r.width && (r.left < -0.5 || r.right > vw + 0.5)) out.push(el.id || el.className + ' spans ' + Math.round(r.left) + '..' + Math.round(r.right));
        }
        return out;
    }""")


def t_layout(page, width, scheme):
    os.makedirs(SHOTS, exist_ok=True)
    tag = f"{'mobile' if width < 600 else 'desktop'}-{scheme}"
    go_to(page, TOOLS, "explain", "et-composite")
    keys = screen_terms(page)
    page.locator(f'.rh-term[data-term="{keys[-1]}"]').scroll_into_view_if_needed()
    page.click(f'.rh-term[data-term="{keys[-1]}"]')  # the last term: the one nearest the right edge on narrow screens
    bad = overflow(page)
    check(not bad, f"{tag}: term popover overflows: {bad}")
    box = page.locator(POP).bounding_box()
    check(box and box["width"] >= 200, f"{tag}: popover too narrow to read: {box}")
    page.locator(POP).screenshot(path=f"{SHOTS}/term-{tag}.png")
    page.locator('[data-testid="lesson-screen"]').screenshot(path=f"{SHOTS}/term-screen-{tag}.png")
    page.keyboard.press("Escape")
    click_next(page)
    while next_button_text(page).startswith("Next step"):
        click_next(page)
    page.click('[data-testid="dig-deeper"] > summary')
    page.locator('[data-testid="trail"] summary').first.click()
    bad = overflow(page)
    check(not bad, f"{tag}: trail drawer overflows: {bad}")
    page.locator('[data-testid="dig-deeper"]').screenshot(path=f"{SHOTS}/trail-{tag}.png")


ASK_BOXES = """() => {
    const box = el => { if (!el) return null; const r = el.getBoundingClientRect(); return r.width && r.height ? {l: r.left, t: r.top, r: r.right, b: r.bottom} : null; };
    return { launcher: box(document.getElementById('rh-chat-launcher')), selection: box(document.getElementById('rh-ask-selection')),
             link: box(document.querySelector('#rh-term-pop .rh-term-src a')), vh: window.innerHeight };
}"""


def boxes_overlap(a, b):
    return bool(a and b and a["l"] < b["r"] and b["l"] < a["r"] and a["t"] < b["b"] and b["t"] < a["b"])


def t_term_link_clear_of_ask(page, width):
    """The floating "Ask about this topic" button (chat-panel.js, position: fixed) must never sit on the
    open definition's source link. Worst case built on purpose: the page is scrolled so the link lands
    exactly in the band where the Ask button floats, then the bounding boxes are compared."""
    go_to(page, TOOLS, "explain", "et-composite")
    check(page.viewport_size["width"] == width, f"viewport is {page.viewport_size}, expected width {width}")
    page.wait_for_selector("#rh-chat-launcher:not([hidden])")
    ask = page.evaluate(ASK_BOXES)["launcher"]  # fixed: where it floats, recorded before any popover opens
    check(ask, "fixture: the Ask button is not shown on a lesson")
    key = screen_terms(page)[-1]
    term = page.locator(f'[data-testid="lesson-screen"] .rh-term[data-term="{key}"]').first
    term.scroll_into_view_if_needed()
    term.click()
    check(page.locator(f"{POP} .rh-term-src a").count() == 1, "fixture: the definition has no source link")
    # Scroll so the link's middle sits on the Ask button's middle (room below is added if the page is short).
    page.evaluate("() => { document.body.style.paddingBottom = '100vh'; }")
    link = page.evaluate(ASK_BOXES)["link"]
    page.evaluate(f"window.scrollBy(0, {(link['t'] + link['b']) / 2 - (ask['t'] + ask['b']) / 2})")
    page.wait_for_timeout(50)
    now = page.evaluate(ASK_BOXES)
    # Positive control: the link really is in the Ask button's band, so a non-overlap below means something.
    check(now["link"] and now["link"]["t"] < ask["b"] and ask["t"] < now["link"]["b"],
          f"fixture: could not scroll the source link into the Ask button's band: link {now['link']} ask {ask}")
    check(pop_state(page)["pops"] == 1, "the definition closed while scrolling")
    check(not boxes_overlap(now["launcher"], now["link"]), f"{width}px: the Ask button {now['launcher']} overlaps the source link {now['link']}")
    check(not boxes_overlap(now["selection"], now["link"]), f"{width}px: 'Ask about this' {now['selection']} overlaps the source link {now['link']}")
    # Closing the definition gives the Ask button back.
    page.keyboard.press("Escape")
    check(pop_state(page)["pops"] == 0, "Escape did not close the definition")
    check(page.locator("#rh-chat-launcher").is_visible(), "the Ask button did not come back after the definition closed")


TESTS = [
    ("depth[term] click opens the definition outside the narrated text; click again closes; narration not started", t_term_click),
    ("depth[term] keyboard: Enter/Space open, focus moves in, Tab reaches link, Escape/tab-out close and return focus", t_term_keyboard),
    ("depth[term] one definition at a time; click outside and ✕ close", t_term_one_at_a_time),
    (f"depth[terms][{TOOLS}] every marker renders, never in checks/recap/trails, narrated blocks stay in sync", lambda p: t_terms_everywhere_allowed(p, TOOLS)),
    (f"depth[terms][{METAL}] every marker renders, never in checks/recap/trails, narrated blocks stay in sync", lambda p: t_terms_everywhere_allowed(p, METAL)),
    ("depth[terms][neuroplasticity] every marker renders, never in checks/recap/trails, narrated blocks stay in sync", lambda p: t_terms_everywhere_allowed(p, "neuroplasticity")),
    ("depth[terms][game-theory] every marker renders, never in checks/recap/trails, narrated blocks stay in sync", lambda p: t_terms_everywhere_allowed(p, "game-theory")),
    ("depth[trails] collapsed by default, expand to cited answers, not narrated, no extra screen", t_trails),
    ("depth[ask-more] opens the study chat pre-filled with the question, sends nothing", t_ask_more),
    ("depth[ask-more] hidden when the chat is unavailable", t_ask_more_signed_out),
    ("depth[layout] 390px light: no overflow, screenshots", lambda p: t_layout(p, 390, "light")),
    ("depth[layout] 390px dark: no overflow, screenshots", lambda p: t_layout(p, 390, "dark")),
    ("depth[layout] desktop light: no overflow, screenshots", lambda p: t_layout(p, 1280, "light")),
    ("depth[layout] desktop dark: no overflow, screenshots", lambda p: t_layout(p, 1280, "dark")),
    ("depth[layout] 390px light: Ask button never overlaps the definition's source link", lambda p: t_term_link_clear_of_ask(p, 390)),
    ("depth[layout] desktop light: Ask button never overlaps the definition's source link", lambda p: t_term_link_clear_of_ask(p, 1280)),
]


def main():
    filters = [sys.argv[i + 1] for i, a in enumerate(sys.argv) if a == "-k" and i + 1 < len(sys.argv)]
    passed = failed = 0
    started = time.time()
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        for name, fn in [t for t in TESTS if not filters or any(f in t[0] for f in filters)]:
            width = 390 if "390px" in name else 1280
            scheme = "dark" if " dark" in name else "light"
            context = browser.new_context(viewport={"width": width, "height": 844 if width < 600 else 900}, color_scheme=scheme)
            page = context.new_page()
            errors = []
            page.on("pageerror", lambda exc, errors=errors: errors.append(str(exc)))
            page.set_default_timeout(5000)
            t0 = time.time()
            try:
                fn(page)
                if "[layout]" in name:
                    want = "dark" if scheme == "dark" else "light"
                    check(page.evaluate("document.documentElement.dataset.theme") == want, f"theme is not {want}")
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
