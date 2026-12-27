#!/usr/bin/env python3
"""End-to-end tests for side sections (sections.js, sections-data.js), Playwright sync API.

Run with tests/run.sh, or alone against a served checkout:
  nix-shell -p "python3.withPackages(ps: [ps.playwright])" playwright-driver.browsers \
    --run 'python3 tests/e2e_sections.py'

Env:  RH_BASE_URL     site under test (default http://127.0.0.1:8766)
      RH_SHOTS_SEC    if set, a directory: screenshots of the home strip, the section page and a claim
Args: -k <substr>     only run tests whose name contains <substr> (repeatable)

  apart[...]   the home library, sidebar, counts, search and "Take me somewhere" never show a section
  page[...]    the section page: claims, filters, deep link to a claim, escaping, a failed load
  lesson[...]  the section's lesson runs to its recap, whose way on is the claims, not the library
  chat[...]    "Ask about this claim" and #<section>/<claim>/ask without a server (with one: e2e_chat.py)
  nav[...]     Back, Forward, Escape and deep links between home, section and lesson
"""
import json
import os
import sys
import time

from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from e2e_lessons import BASE, TestFailure, check, lesson_data, run_to, screen_kind  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SECTION = "amberstory"
LESSON = "everything-but-the-metal"
STATIC_CARDS = 46  # pinned: a side section must not change the library
SHOTS = os.environ.get("RH_SHOTS_SEC")
with open(os.path.join(ROOT, "sections", SECTION, "claims.json"), encoding="utf-8") as _fh:
    CLAIMS = json.load(_fh)["claims"]


def goto(page, fragment=""):
    page.goto(f"{BASE}/?s={time.time_ns()}{fragment}")


def section(page):
    page.wait_for_selector("#section-view .claim")


def where(page):
    return page.evaluate("""() => ['home', 'section', 'topic'].filter(v => {
        const el = document.querySelector(`#${v}-view`); return el && !el.hidden && el.getClientRects().length; }).join()""")


def expect(page, view, fragment):
    page.wait_for_function("f => location.hash === f", arg=fragment)
    page.wait_for_function("v => !document.querySelector(`#${v}-view`).hidden", arg=view)
    check(where(page) == view, f"at {fragment}: showing {where(page)!r}, want {view!r}")


def shot(page, name):
    if SHOTS:
        os.makedirs(SHOTS, exist_ok=True)
        page.screenshot(path=os.path.join(SHOTS, f"{name}.png"))


def t_apart(page):
    goto(page, "#home")
    page.wait_for_selector("#topic-grid [data-topic]")
    check(page.locator("#topic-grid [data-topic]").count() == STATIC_CARDS, "the library grid changed size")
    check(page.locator("#topic-nav [data-topic]").count() == STATIC_CARDS, "the sidebar changed size")
    check(page.inner_text("#progress-count").strip() == f"0 / {STATIC_CARDS}", page.inner_text("#progress-count"))
    check(page.inner_text("#guide-count").startswith(f"{STATIC_CARDS} LESSONS"), page.inner_text("#guide-count"))
    for scope in ("#topic-grid", "#topic-nav", "#collection-tabs", "#pathway-list"):
        check("amberstory" not in page.inner_text(scope).lower() and "everything but the metal" not in page.inner_text(scope).lower(), f"{scope} mentions the section")
    page.fill("#search", "everything but the metal")
    check(page.locator("#topic-grid [data-topic]").count() == 0, "home search finds the section's lesson")
    check(page.locator('[data-testid="side-section"]').count() == 1, "the home page needs exactly one line for the section")
    check(page.evaluate("topics.every(t => !t.section)"), "a section lesson is in topics")


def t_finished_lesson_not_counted(page):
    goto(page, "#home")
    page.evaluate("""s => { localStorage.setItem('rabbit-hole-lessons-v1', JSON.stringify({ [s]: { screen: 'recap', index: 0, updatedAt: 5, completedAt: 5, firstTry: null, state: null } })); }""", LESSON)
    goto(page, "#home")
    page.wait_for_selector("#topic-grid [data-topic]")
    check(page.inner_text("#progress-count").strip() == f"0 / {STATIC_CARDS}", "a finished section lesson counts towards the library")
    page.click('[data-testid="side-section"]')
    section(page)
    check(page.get_attribute(f'#section-view [data-topic="{LESSON}"]', "data-status") == "completed", "the section page does not show its lesson as completed")


def t_page(page):
    goto(page, "#home")
    page.locator('[data-testid="side-section"]').scroll_into_view_if_needed()
    shot(page, "home-strip")
    page.click('[data-testid="side-section"]')
    section(page)
    expect(page, "section", f"#{SECTION}")
    shot(page, "section")
    check(page.locator(".claim").count() == len(CLAIMS), f"{page.locator('.claim').count()} claims shown, want {len(CLAIMS)}")
    check(page.inner_text("#claim-count") == f"{len(CLAIMS)} claims", page.inner_text("#claim-count"))
    disputed = [c["id"] for c in CLAIMS if c.get("verdict") == "disputed"]
    page.select_option("#claim-verdict", "disputed")
    seen = page.locator(".claim:visible").evaluate_all("els => els.map(e => e.dataset.claim)")
    check(sorted(seen) == sorted(disputed) and disputed, f"disputed filter shows {seen}")
    page.select_option("#claim-verdict", "")
    page.fill("#claim-search", "charcoal copper")
    seen = page.locator(".claim:visible").evaluate_all("els => els.map(e => e.dataset.claim)")
    check("copper-smelting" in seen and len(seen) < 20, f"search shows {seen}")
    page.fill("#claim-search", "no such words here")
    check(page.locator("#claim-empty").is_visible() and page.inner_text("#claim-count") == "0 claims", "no empty message")


def t_claim_link(page):
    goto(page, f"#{SECTION}/copper-smelting")
    section(page)
    item = page.locator('.claim[data-claim="copper-smelting"]')
    check(item.evaluate("e => e.open"), "the linked claim is not open")
    box = item.bounding_box()
    check(0 <= box["y"] < 900, f"the linked claim is off screen at {box['y']}")
    claim = next(c for c in CLAIMS if c["id"] == "copper-smelting")
    text = item.inner_text()
    check(claim["statement"] in text and claim["verdictReason"] in text and claim["departs"] in text, "the claim is missing its statement, evidence or game note")
    check(all(step in text for step in claim["steps"]) and claim["steps"], "the claim does not show the steps it covers")
    check(("Not personally reviewed yet." in text) == (not claim["reviewed"]), "the review mark is wrong")
    links = item.locator("a").evaluate_all("els => els.map(e => [e.href, e.rel])")
    want = [u for s in claim["sources"] for u in (s["url"], s.get("archive")) if u]
    check(len(links) == len(want) and all("noopener" in rel for _, rel in links), f"links {links}")
    shot(page, "claim")


def with_met(claims):
    """The claims file as the game exports it, with stops made up for the test: some claims say where they are first met."""
    met = {"iron-mail": {"order": 20, "stop": "Forge", "chapter": "Iron", "quests": ["Rings", "Rivets"]},
           "copper-smelting": {"order": 14, "stop": "Furnace", "chapter": "From stone to bronze", "quests": ["Fire and stone"]},
           "bronze-alloy": {"order": 14, "stop": "Furnace", "chapter": "From stone to bronze", "quests": []}}
    # The shipped file has its own stops. Only the ones above count here.
    bare = [{k: v for k, v in c.items() if k != "met"} for c in claims]
    return {"schema": 1, "claims": [dict(c, met=met[c["id"]]) if c["id"] in met else c for c in bare]}


def t_order(page):
    # An older copy has no `met`: no select, no line, no headings.
    page.route("**/sections/amberstory/claims.json", lambda r: r.fulfill(json={"schema": 1, "claims": [{k: v for k, v in c.items() if k != "met"} for c in CLAIMS]}))
    goto(page, f"#{SECTION}")
    section(page)
    check(page.locator("#claim-order, .claim-met, .claim-stop").count() == 0, "play order shows for a file without it")
    ids = "els => els.map(e => e.dataset.claim)"
    strongest = page.locator(".claim").evaluate_all(ids)
    page.unroute("**/sections/amberstory/claims.json")
    page.route("**/sections/amberstory/claims.json", lambda r: r.fulfill(json=with_met(CLAIMS)))
    goto(page, f"#{SECTION}/iron-mail/ask")
    section(page)
    page.wait_for_selector("#rh-chat", state="visible")
    check(page.locator(".claim").evaluate_all(ids) == strongest, "the default order changed")
    check(page.locator("#claim-order option").all_inner_texts() == ["Strongest evidence first", "In play order"], "order options")
    check(page.inner_text('[data-claim="iron-mail"] .claim-met') == "First met · Forge (Iron) · Quests: Rings, Rivets", page.inner_text('[data-claim="iron-mail"] .claim-met'))
    page.select_option("#claim-order", "play")
    order = page.locator("#claim-list > *").evaluate_all("els => els.map(e => e.dataset.claim || '# ' + e.textContent)")
    check(order[:6] == ["# Furnace (From stone to bronze)", "copper-smelting", "bronze-alloy", "# Forge (Iron)", "iron-mail", "# Throughout the game"], f"play order starts {order[:7]}")
    check(len(order) == len(CLAIMS) + 3, f"{len(order)} entries in play order")
    check(page.locator('[data-claim="iron-mail"]').evaluate("e => e.open"), "changing the order closed the claim")
    check(page.locator("#rh-chat").is_visible() and "mail armor" in page.inner_text("#rh-chat-title"), "changing the order lost the claim's chat")
    page.fill("#claim-search", "rivets")  # a quest title; the Furnace heading has nothing left under it
    check("iron-mail" in page.locator(".claim:visible").evaluate_all(ids), "search misses the quest titles")
    check("Furnace (From stone to bronze)" not in page.locator(".claim-stop:visible").all_inner_texts(), "an empty stop kept its heading")
    page.fill("#claim-search", "")
    page.select_option("#claim-order", "")
    check(page.locator(".claim").evaluate_all(ids) == strongest and page.locator(".claim-stop").count() == 0, "the first order did not come back")


def t_ask_without_server(page):
    goto(page, f"#{SECTION}/iron-mail")
    section(page)
    check(not page.locator("#rh-chat-launcher").is_visible(), "the chat launcher shows before a claim is asked about")
    check(page.locator(".claim-ask:visible").count() == 1, "an open claim needs one Ask button")
    page.click('[data-ask-claim="iron-mail"]')
    page.wait_for_function("() => document.querySelector('#rh-chat').dataset.available === 'false'")
    check("Chat unavailable" in page.inner_text("#rh-chat-status") and page.locator("#rh-chat-input").is_disabled(), "the panel does not say the chat is unavailable")
    claim = next(c for c in CLAIMS if c["id"] == "iron-mail")
    check(page.text_content("#rh-chat-title") == claim["statement"], "the panel is not titled with the claim")
    page.click("#section-back")
    page.wait_for_selector("#rh-chat", state="hidden")
    check(not page.locator("#rh-chat-launcher").is_visible(), "the launcher stayed after leaving the section")
    for fragment in (f"#{SECTION}/no-such-claim/ask", f"#{SECTION}//ask"):
        goto(page, fragment)
        section(page)
        check(where(page) == "section" and not page.locator("#rh-chat").is_visible() and page.locator(".claim[open]").count() == 0, f"{fragment} did not fall back to the section")


def t_escape(page):
    evil = '<img src=x onerror="window.__pwned=1">'
    body = {"schema": 1, "claims": [{"id": "evil", "kind": "historical", "verdict": "supported", "verdictReason": evil, "reviewed": False,
                                     "statement": evil, "departs": evil, "period": evil, "usedBy": [evil], "steps": [evil],
                                     "met": {"order": 1, "stop": evil, "chapter": evil, "quests": [evil]},
                                     "sources": [{"title": evil, "url": "javascript:window.__pwned=1", "quotes": [evil]}]}]}
    page.route("**/sections/amberstory/claims.json", lambda r: r.fulfill(json=body))
    goto(page, f"#{SECTION}/evil/ask")
    section(page)
    page.select_option("#claim-order", "play")
    check(evil in page.inner_text(".claim-met") and evil in page.inner_text(".claim-stop"), "the stop's text is missing")
    check(page.text_content("#rh-chat-title") == evil and page.locator("#rh-chat img").count() == 0, "the claim's text became markup in the chat's title")
    check(page.locator("#section-view img").count() == 0 and not page.evaluate("window.__pwned"), "markup from a claims file was rendered")
    check(page.locator(".claim a").count() == 0, "a javascript: link was rendered")
    check(evil in page.inner_text(".claim-statement"), "the text itself is missing")


def t_failed_load(page):
    page.route("**/sections/amberstory/claims.json", lambda r: r.fulfill(status=503, body="down"))
    goto(page, f"#{SECTION}")
    page.wait_for_selector("#claims-body .report-error")
    check("503" in page.inner_text("#claims-body"), page.inner_text("#claims-body"))
    check(page.locator(f'#section-view [data-topic="{LESSON}"]').is_visible(), "the lesson must stay reachable")


def t_lesson(page):
    goto(page, f"#{LESSON}")
    data = lesson_data(page, LESSON)
    run_to(page, data, lambda p: screen_kind(p) == "recap")
    check(page.locator("#recap-next-lesson").count() == 0, "the recap sends the learner into the library's order")
    check("everything" in page.inner_text("#lesson-topic-title").lower(), "wrong lesson")
    shot(page, "recap")
    page.click("#recap-report")
    page.wait_for_selector('[data-testid="report-body"] .guide-section')
    check("Holding the edge" in page.inner_text("#report-panel"), "the report did not load")
    page.click("#report-back")
    page.click("#recap-section")
    section(page)
    expect(page, "section", f"#{SECTION}")


def t_history(page):
    goto(page, "#home")
    page.click('[data-testid="side-section"]')
    section(page)
    page.click(f'#section-view [data-topic="{LESSON}"]')
    expect(page, "topic", f"#{LESSON}")
    page.go_back()
    expect(page, "section", f"#{SECTION}")
    page.go_forward()
    expect(page, "topic", f"#{LESSON}")
    page.keyboard.press("Escape")
    expect(page, "section", f"#{SECTION}")
    section(page)
    page.click("#section-back")
    expect(page, "home", "#home")
    # Deep link: "All topics" on the lesson leads to its section, then home.
    goto(page, f"#{LESSON}")
    page.wait_for_selector('[data-testid="lesson-screen"]')
    check(page.inner_text("#back-home").strip().endswith("Amberstory field notes"), f"the way back is labelled {page.inner_text('#back-home')!r}")
    page.click("#back-home")
    expect(page, "section", f"#{SECTION}")
    page.click("#section-back")
    expect(page, "home", "#home")
    check(page.locator("#topic-grid [data-topic]").count() == STATIC_CARDS, "home is not back to normal")
    # An ordinary topic opened from the section page's address bar closes the section.
    goto(page, f"#{SECTION}")
    section(page)
    page.evaluate("location.hash = 'game-theory'")
    expect(page, "topic", "#game-theory")
    check(page.inner_text("#back-home").strip().endswith("All topics"), "an ordinary lesson lost its way back to all topics")


def t_phone(page):
    page.set_viewport_size({"width": 390, "height": 844})
    goto(page, f"#{SECTION}/iron-mail")
    section(page)
    wide = page.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
    check(wide <= 0, f"the page scrolls sideways by {wide}px")
    shot(page, "phone")


TESTS = [
    ("apart[library] the grid, sidebar, counts, tabs and search leave the section out", t_apart),
    ("apart[progress] a finished section lesson is not counted in the library", t_finished_lesson_not_counted),
    ("page[claims] every claim shows; verdict filter and search", t_page),
    ("page[link] a claim's address opens that claim with its sources", t_claim_link),
    ("page[escape] text from a claims file is never markup", t_escape),
    ("page[failure] a failed load says so and keeps the lesson", t_failed_load),
    ("page[order] where a claim is first met, and play order; nothing for a file without it", t_order),
    ("chat[no server] the Ask button, and /ask for an unknown claim", t_ask_without_server),
    ("page[phone] no sideways scrolling at 390px", t_phone),
    ("lesson[run] runs to its recap; report and claims open from there", t_lesson),
    ("nav[history] Back, Forward, Escape and deep links", t_history),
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
            page.set_default_timeout(6000)
            try:
                fn(page)
                check(not errors, f"pageerror(s): {errors}")
                print(f"PASS {name}", flush=True)
                passed += 1
            except Exception as exc:  # noqa: BLE001 (report every failure, keep going)
                message = str(exc).splitlines()[0] if str(exc) else exc.__class__.__name__
                print(f"FAIL {name}: {'' if isinstance(exc, TestFailure) else exc.__class__.__name__ + ': '}{message}{f' | pageerrors: {errors}' if errors else ''}", flush=True)
                failed += 1
            finally:
                context.close()
        browser.close()
    print(f"\n{passed} passed, {failed} failed, {passed + failed} total in {time.time() - started:.0f}s")
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
