#!/usr/bin/env python3
"""End-to-end tests for the lesson-first app (Playwright, sync API): a topic click opens its lesson.

Run with tests/run.sh, or alone against a served checkout:
  nix-shell -p "python3.withPackages(ps: [ps.playwright])" playwright-driver.browsers \
    --run 'python3 tests/e2e_lessonfirst.py'

Env:  RH_BASE_URL  site under test (default http://127.0.0.1:8766)
      RH_SHOTS_LF  if set, a directory: the screenshot test writes the home / lesson / header /
                   recap hub / report overlay scenes there in light and dark
Args: -k <substr>  only run tests whose name contains <substr> (repeatable)

Groups:
  entry[...]     every way into a topic lands on its lesson intro, with no topic page on the way
  resume[...]    exact-screen resume (incl. a mastery check's state), Start over
  complete[...]  reaching the recap completes the lesson: home card, progress, sidebar; Continue card
  hub[...]       the recap hub: Next lesson (trail-aware), related, report overlay, Review
  review[...]    the Tutor -> Review rename and its entry points
  nav[...]       browser history and Escape
Cross-device resume (real GoTrue) is in e2e_accounts.py; narration and chat on a resumed screen are in
e2e_narration.py and e2e_chat.py.

Prints "PASS <name>" / "FAIL <name>: <message>" per test, then a summary; exits 1 on any failure.
"""
import json
import os
import re
import sys
import time
import traceback

from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from e2e_lessons import (BASE, TestFailure, check, lesson_data, next_button, run_to,  # noqa: E402
                         screen_concept, screen_kind)

LESSON_KEY = "rabbit-hole-lessons-v1"
TUTOR_KEY = "rabbit-hole-field-guide-tutor-v1"
READ_KEY = "rabbit-hole-field-guide-read-v1"
SHOTS = os.environ.get("RH_SHOTS_LF")
OLD_PAGE = "#article, #start-lesson, #start-tutor, #mark-read, #previous-topic, #next-topic, .article-tools, .infographic-figure, .related-section, #expand-sections, #copy-link"


# ---------------------------------------------------------------- helpers

def home(page):
    page.goto(f"{BASE}/?home=1#home")
    page.wait_for_selector("#topic-grid [data-topic]")


def title_of(page, slug):
    return page.evaluate("s => topics.find(t => t.slug === s).title", slug)


def records(page):
    return json.loads(page.evaluate(f"localStorage.getItem('{LESSON_KEY}') || '{{}}'"))


def seed(page, lessons=None, tutor=None, read=None):
    """Write progress keys on a home page, then reload so app.js reads them."""
    home(page)
    page.evaluate("""([lk, tk, rk, lessons, tutor, read]) => {
        if (lessons) localStorage.setItem(lk, JSON.stringify(lessons));
        if (tutor) localStorage.setItem(tk, JSON.stringify(tutor));
        if (read) localStorage.setItem(rk, JSON.stringify(read));
    }""", [LESSON_KEY, TUTOR_KEY, READ_KEY, lessons, tutor, read])
    page.reload()
    page.wait_for_selector("#topic-grid [data-topic]")


def at_recap(completed_at=None, first_try=None):
    now = int(time.time() * 1000)
    return {"screen": "recap", "index": 0, "updatedAt": now, "completedAt": completed_at, "firstTry": first_try, "state": None}


def lands_on_intro(page, slug, how):
    """The click landed DIRECTLY on the lesson intro of `slug`: no topic page, no report, focus on the heading."""
    page.wait_for_function("s => location.hash === '#' + s", arg=slug)
    page.wait_for_selector("#topic-view:not([hidden])")
    lesson = page.locator('#lesson:not([hidden]) [data-testid="lesson-screen"]')
    check(lesson.count() == 1, f"{how}: the click did not land on the lesson (old topic page or report instead?)")
    check(screen_kind(page) == "intro", f"{how}: landed on the '{screen_kind(page)}' screen, not the lesson intro")
    check(page.locator(OLD_PAGE).count() == 0, f"{how}: the old topic page (report/infographic card/tools row/mark-read) is on the way")
    check(page.locator("#report-panel").is_hidden() and page.locator("#tutor-panel").is_hidden(), f"{how}: a report or Review panel is showing")
    check(page.locator(".guide-section").count() == 0, f"{how}: report sections are rendered")
    check(page.inner_text("#lesson-topic-title").strip() == title_of(page, slug), f"{how}: the lesson header names {page.inner_text('#lesson-topic-title')!r}, not {slug}")
    check(page.evaluate("document.activeElement && document.activeElement.id") == "lesson-heading", f"{how}: focus is not on the lesson heading")


def advance(page, n):
    """Move n SCREENS forward (example steps within a screen don't count)."""
    data = lesson_data(page, page.evaluate("lessonRun.slug"))
    start = page.evaluate("lessonRun.index")
    run_to(page, data, lambda p: p.evaluate("lessonRun.index") >= start + n)
    return data


def place(page):
    return page.evaluate("""() => ({ key: lessonRun.screens[lessonRun.index].key, index: lessonRun.index,
        heading: document.querySelector('#lesson-heading').textContent,
        progress: document.querySelector('#lesson-topbar-progress').textContent })""")


def card(page, slug):
    return page.locator(f'#topic-grid [data-topic="{slug}"]')


def continue_text(page):
    loc = page.locator('[data-testid="continue-lesson"]')
    return loc.inner_text().replace("\n", " ") if loc.count() and loc.is_visible() else None


def leave_to_home(page):
    page.click("#back-home")
    page.wait_for_selector("#home-view:not([hidden])")


# ---------------------------------------------------------------- entry points

def t_entry_grid(page):
    home(page)
    card(page, "game-theory").click()
    lands_on_intro(page, "game-theory", "grid card")


def t_entry_sidebar(page):
    home(page)
    page.click('#topic-nav [data-topic="power-laws"]')
    lands_on_intro(page, "power-laws", "sidebar")


def t_entry_trail(page):
    home(page)
    page.click('.pathway-card[data-path="1"]')  # "How groups hold together": game-theory first
    lands_on_intro(page, "game-theory", "trail card")
    check(page.evaluate("history.state && history.state.trail") == 1, "trail: the lesson does not know which trail it came from")


def t_entry_search(page):
    home(page)
    page.fill("#search", "power la")
    page.wait_for_function("() => document.querySelectorAll('#topic-grid [data-topic]').length === 1")
    page.click("#topic-grid [data-topic]")
    lands_on_intro(page, "power-laws", "search result")


def t_entry_deep_link_and_reload(page):
    page.goto(f"{BASE}/?fresh=1#game-theory")
    lands_on_intro(page, "game-theory", "deep link")
    page.reload()
    lands_on_intro(page, "game-theory", "deep link after reload")


def t_entry_recap_links(page):
    """Related link and Next lesson on a recap both land on the target's intro."""
    seed(page, lessons={"game-theory": at_recap()})
    page.goto(f"{BASE}/?r=1#game-theory")
    page.wait_for_selector('[data-testid="recap-hub"]')
    related = page.locator('[data-testid="recap-related"]').first
    target = related.get_attribute("data-topic")
    related.click()
    lands_on_intro(page, target, "related link on a recap")
    page.goto(f"{BASE}/?r=2#game-theory")
    page.wait_for_selector('[data-testid="recap-hub"]')
    nxt = page.locator("#recap-next-lesson")
    check(nxt.get_attribute("data-topic") == "psychology-of-status", f"Next lesson (no trail) should be the next topic in order, got {nxt.get_attribute('data-topic')}")
    nxt.click()
    lands_on_intro(page, "psychology-of-status", "Next lesson")


# ---------------------------------------------------------------- resume

def t_resume_exact_screen(page):
    home(page)
    card(page, "game-theory").click()
    page.wait_for_selector('[data-testid="lesson-screen"]')
    advance(page, 5)
    before = place(page)
    check(before["index"] == 5, f"resume: advancing 5 screens reached index {before['index']}")
    saved = records(page)["game-theory"]
    check(saved["screen"] == before["key"], f"resume: saved screen {saved['screen']!r}, but the lesson shows {before['key']!r}")
    page.reload()
    page.wait_for_selector('[data-testid="lesson-screen"]')
    after = place(page)
    check(after["key"] == before["key"], f"resume: reload landed on {after['key']!r}, saved {before['key']!r}")
    check(after["heading"] == before["heading"] and after["progress"] == before["progress"], f"resume: heading/progress differ after reload: {before} vs {after}")
    check(page.evaluate("document.activeElement && document.activeElement.id") == "lesson-heading", "resume: focus is not on the lesson heading")
    # Reopening from home (not a reload) resumes too.
    leave_to_home(page)
    card(page, "game-theory").click()
    page.wait_for_selector('[data-testid="lesson-screen"]')
    check(place(page)["key"] == before["key"], f"resume: reopening from home landed on {place(page)['key']!r}")


def t_resume_mastery_check_state(page):
    home(page)
    card(page, "game-theory").click()
    page.wait_for_selector('[data-testid="lesson-screen"]')
    data = lesson_data(page, "game-theory")
    run_to(page, data, lambda p: screen_kind(p) == "check")
    cid = screen_concept(page)
    concept = next(c for c in data["concepts"] if c["id"] == cid)
    wrong = next(i for i, o in enumerate(concept["check"]["options"]) if not o.get("correct"))
    page.click(f'[data-option-index="{wrong}"]')
    check(not next_button(page).is_enabled(), "check: Next enabled after a wrong first answer")
    page.reload()
    page.wait_for_selector('[data-testid="mc"]')
    check(screen_kind(page) == "check" and screen_concept(page) == cid, f"check resume: landed on {screen_kind(page)}/{screen_concept(page)}")
    picked = page.locator(f'[data-option-index="{wrong}"]')
    check("is-wrong" in (picked.get_attribute("class") or "") and picked.is_disabled(), "check resume: the wrong pick is not shown")
    check(page.locator("#mc-retry").count() == 1, "check resume: the retry offer is gone")
    check(not next_button(page).is_enabled(), "check resume: the gate reopened (Next enabled) after a reload")
    page.click("#mc-retry")
    page.reload()
    page.wait_for_selector('[data-testid="mc"]')
    check(page.get_attribute('[data-testid="mc"]', "data-mc-stage") == "retry", "check resume: the retry question did not survive a reload")
    tutor = json.loads(page.evaluate(f"localStorage.getItem('{TUTOR_KEY}')"))
    check(tutor["game-theory"]["checks"][f"lesson:{cid}"]["rating"] == "revisit", "check resume: the first-try rating was lost or rewritten")


def t_start_over(page):
    home(page)
    card(page, "game-theory").click()
    page.wait_for_selector('[data-testid="lesson-screen"]')
    check(page.locator("#lesson-start-over").is_hidden(), "Start over offered on a fresh lesson's first screen")
    advance(page, 4)
    before = place(page)
    page.click("#lesson-start-over")
    page.wait_for_selector("#rh-confirm[open]")
    page.click("#rh-confirm-cancel")
    check(page.locator("#rh-confirm[open]").count() == 0 and place(page)["key"] == before["key"], "Start over: Cancel still restarted the lesson")
    page.click("#lesson-start-over")
    page.wait_for_selector("#rh-confirm[open]")
    page.click("#rh-confirm-ok")
    page.wait_for_function("() => lessonRun && lessonRun.index === 0")
    check(screen_kind(page) == "intro", f"Start over: landed on {screen_kind(page)}")
    check(page.evaluate("document.activeElement && document.activeElement.id") == "lesson-heading", "Start over: focus is not on the lesson heading")
    check(records(page)["game-theory"]["screen"] == "intro", f"Start over: the saved place is {records(page)['game-theory']['screen']}")
    page.reload()
    page.wait_for_selector('[data-testid="lesson-screen"]')
    check(screen_kind(page) == "intro", f"Start over: a reload went back to {screen_kind(page)}")
    # A completed lesson reopens on its recap; Start over is offered and keeps the completion.
    seed(page, lessons={"power-laws": at_recap(completed_at=int(time.time() * 1000) - 5000)})
    page.goto(f"{BASE}/?r=1#power-laws")
    page.wait_for_selector('[data-testid="recap-hub"]')
    check(page.locator("#lesson-start-over").is_visible(), "Start over not offered on a completed lesson's recap")
    page.click("#lesson-start-over")
    page.click("#rh-confirm-ok")
    page.wait_for_function("() => lessonRun && lessonRun.index === 0")
    check(records(page)["power-laws"]["completedAt"], "Start over un-completed a completed lesson")
    leave_to_home(page)
    check(card(page, "power-laws").get_attribute("data-status") == "completed", "home: a restarted completed lesson lost its ✓")


# ---------------------------------------------------------------- completion + Continue

def t_completion_marks_home(page):
    home(page)
    check(page.inner_text("#progress-count").strip().startswith("0 /"), f"progress starts at {page.inner_text('#progress-count')}")
    # The denominator, the home grid and the lesson registry must all count the same topics (no hardcoded total).
    n_cards = page.locator("#topic-grid [data-topic]").count()
    n_topics, n_lessons = page.evaluate("[topics.length, Object.keys(window.lessonData).length - sectionLessons.length]")
    check(n_cards == n_topics == n_lessons and page.inner_text("#progress-count").strip() == f"0 / {n_topics}",
          f"home counts disagree: {n_cards} cards, {n_topics} topics, {n_lessons} lessons, progress '{page.inner_text('#progress-count')}'")
    card(page, "game-theory").click()
    page.wait_for_selector('[data-testid="lesson-screen"]')
    data = lesson_data(page, "game-theory")
    run_to(page, data, lambda p: screen_kind(p) == "recap")
    rec = records(page).get("game-theory", {})
    check(rec.get("completedAt"), f"completion: reached the recap but no completedAt was recorded ({rec})")
    check(rec.get("firstTry") == {"correct": len(data["concepts"]) + 1, "total": len(data["concepts"]) + 1}, f"completion: firstTry = {rec.get('firstTry')}")
    check(page.inner_text('[data-testid="recap-first-try"]') == f"{len(data['concepts']) + 1} of {len(data['concepts']) + 1}", "recap hub: first-try score wrong")
    check(page.inner_text("#lesson-topbar-progress").startswith("Finished"), f"header progress at the recap: {page.inner_text('#lesson-topbar-progress')!r}")
    leave_to_home(page)
    c = card(page, "game-theory")
    check(c.get_attribute("data-status") == "completed", f"home: completed lesson card status is {c.get_attribute('data-status')}")
    status = c.locator('[data-testid="card-status"]').inner_text()
    check(re.search(r"✓ Completed \d{1,2} \w{3}|✓ Completed \w{3} \d{1,2}", status), f"home: completed card does not show ✓ + date: {status!r}")
    check(c.locator(".card-arrow").inner_text() == "✓", "home: completed card arrow is not ✓")
    check(page.inner_text("#progress-count").strip().startswith("1 /"), f"home: progress count after completing = {page.inner_text('#progress-count')}")
    check(page.locator('#topic-nav [data-topic="game-theory"] [data-nav-status="completed"]').count() == 1, "sidebar: no completed mark")
    check(continue_text(page) is None, f"Continue card offers a lesson that is finished: {continue_text(page)}")
    page.reload()
    page.wait_for_selector("#topic-grid [data-topic]")
    check(page.inner_text("#progress-count").strip().startswith("1 /"), "completion did not survive a reload")


def t_continue_card_most_recent(page):
    home(page)
    check(continue_text(page) is None, "Continue card shown with nothing in progress")
    card(page, "power-laws").click()
    page.wait_for_selector('[data-testid="lesson-screen"]')
    advance(page, 2)
    n_power = len(lesson_data(page, "power-laws")["concepts"])
    leave_to_home(page)
    check(continue_text(page) and f"Continue: Power laws — idea 1 of {n_power}" in continue_text(page), f"Continue card = {continue_text(page)!r}")
    check(card(page, "power-laws").get_attribute("data-status") == "in-progress", "home: in-progress card status")
    check(f"idea 1 of {n_power}" in card(page, "power-laws").locator('[data-testid="card-status"]').inner_text(), "home: in-progress card does not say N of M")
    check(page.locator('#topic-nav [data-topic="power-laws"] [data-nav-status="in-progress"]').count() == 1, "sidebar: no in-progress mark")
    page.wait_for_timeout(20)
    card(page, "neuroplasticity").click()
    page.wait_for_selector('[data-testid="lesson-screen"]')
    advance(page, 7)
    leave_to_home(page)
    text = continue_text(page)
    check(text and "Continue: Neuroplasticity — idea 2 of" in text, f"Continue card should be the MOST RECENT lesson (neuroplasticity, idea 2), got {text!r}")
    page.wait_for_timeout(20)
    page.click('[data-testid="continue-lesson"]')
    page.wait_for_selector('[data-testid="lesson-screen"]')
    check(page.inner_text("#lesson-topic-title") == "Neuroplasticity" and screen_kind(page) != "intro", "Continue card did not resume the lesson")
    page.click('#topic-nav [data-topic="power-laws"]')
    page.wait_for_selector('[data-testid="lesson-screen"]')
    advance(page, 1)
    leave_to_home(page)
    check("Continue: Power laws" in (continue_text(page) or ""), f"Continue card should follow the latest update back to Power laws, got {continue_text(page)!r}")


# ---------------------------------------------------------------- recap hub

def t_recap_hub(page):
    now = int(time.time() * 1000)
    seed(page, lessons={"game-theory": at_recap(completed_at=now - 1000, first_try={"correct": 3, "total": 5})},
         tutor={"game-theory": {"checks": {"lesson:transfer": {"rating": "revisit", "streak": 0, "reviewedAt": now - 2 * 86400000, "dueAt": now - 1000}}}})
    page.goto(f"{BASE}/?r=1#game-theory")
    page.wait_for_selector('[data-testid="recap-hub"]')
    check(page.inner_text('[data-testid="recap-first-try"]') == "3 of 5", f"recap hub: a reopened lesson should show its saved first-try score, got {page.inner_text('[data-testid=recap-first-try]')!r}")
    check(page.get_attribute('[data-testid="recap-due"]', "data-due") == "1" and "1 review due" in page.inner_text('[data-testid="recap-due"]'), "recap hub: reviews due for this topic not shown")
    related = page.locator('[data-testid="recap-related"]')
    want_related = [s for s in page.evaluate("topics.find(t => t.slug === 'game-theory').related") if s != "psychology-of-status"][:2]
    check([related.nth(i).get_attribute("data-topic") for i in range(related.count())] == want_related, f"recap hub: related = {[related.nth(i).get_attribute('data-topic') for i in range(related.count())]}, want {want_related}")
    # Report overlay: opens, readable, goes back to the recap.
    page.click("#recap-report")
    page.wait_for_selector('#report-panel:not([hidden]) [data-testid="report-body"] .guide-section')
    check(page.locator("#lesson").is_hidden(), "report: the lesson is still showing under the report")
    check(page.evaluate("document.activeElement && document.activeElement.id") == "report-heading", "report: focus not on its heading")
    check(page.inner_text("#lesson-topbar-progress") == "Source report", "report: header does not say where you are")
    check(page.evaluate("window.studyContext().screenKind") == "report", "report: the chat context does not know the report is open")
    page.click("#report-back")
    page.wait_for_selector('#lesson:not([hidden]) [data-testid="recap-hub"]')
    check(page.evaluate("document.activeElement && document.activeElement.id") == "recap-report", "report: Back did not return focus to the report button")
    page.click("#recap-report")
    page.wait_for_selector("#report-panel:not([hidden])")
    page.keyboard.press("Escape")
    page.wait_for_selector('#lesson:not([hidden]) [data-testid="recap-hub"]')
    check(page.locator("#topic-view").is_visible(), "report: Escape left the topic instead of closing the report")
    # Review this topic.
    page.click("#recap-review")
    page.wait_for_selector('#tutor-panel:not([hidden]) #review-heading')
    check(page.inner_text("#lesson-topbar-progress") == "Review", "review: header does not say Review")
    page.keyboard.press("Escape")
    page.wait_for_selector('#lesson:not([hidden]) [data-testid="recap-hub"]')


def t_trail_next_lesson(page):
    now = int(time.time() * 1000)
    seed(page, lessons={"game-theory": at_recap(completed_at=now - 5000), "evolution-of-cooperation": at_recap()})
    page.click('.pathway-card[data-path="1"]')  # first not-completed on the trail: evolution-of-cooperation
    page.wait_for_selector('[data-testid="recap-hub"]')
    check(page.inner_text("#lesson-topic-title") == "The evolution of cooperation", f"trail opened {page.inner_text('#lesson-topic-title')!r}")
    nxt = page.locator("#recap-next-lesson")
    check(nxt.get_attribute("data-topic") == "incentive-design", f"Next lesson from a trail should be the trail's next (incentive-design), got {nxt.get_attribute('data-topic')}")
    check("NEXT ON THE TRAIL" in page.inner_text('[data-testid="recap-hub"]'), "recap hub does not say the next lesson is on the trail")
    nxt.click()
    lands_on_intro(page, "incentive-design", "Next lesson on a trail")
    # The same recap NOT reached from a trail: next in order.
    page.goto(f"{BASE}/?r=3#evolution-of-cooperation")
    page.wait_for_selector('[data-testid="recap-hub"]')
    check(page.get_attribute("#recap-next-lesson", "data-topic") == "economics-of-attention", "Next lesson without a trail should be the next topic in order")


# ---------------------------------------------------------------- Review rename + entry points

def t_review_rename_and_entries(page):
    home(page)
    check("Tutor" not in page.inner_text("body"), "home still says 'Tutor'")
    check(page.locator("#review-reminder").is_hidden(), "review reminder shown with nothing due")
    now = int(time.time() * 1000)
    data = page.evaluate("lessonData['power-laws']")
    ids = [c["id"] for c in data["concepts"]][:2]
    seed(page, tutor={"power-laws": {"checks": {
        f"lesson:{ids[0]}": {"rating": "revisit", "streak": 0, "reviewedAt": now - 86400000, "dueAt": now - 1000},
        f"lesson:{ids[1]}": {"rating": "clear", "streak": 1, "reviewedAt": now - 86400000, "dueAt": now - 1000}}}})
    check(page.locator("#review-reminder").is_visible(), "home: no review reminder with checks due")
    copy = page.inner_text("#review-reminder-copy")
    check(copy.startswith("2 reviews due"), f"home reminder copy = {copy!r}, want '2 reviews due …'")
    check(card(page, "power-laws").get_attribute("data-due") == "2" and "2 reviews due" in card(page, "power-laws").inner_text(), "home card does not show its reviews due")
    page.click("#review-due-button")
    page.wait_for_selector('#tutor-panel:not([hidden]) [data-testid="lesson-review"]')
    check(page.inner_text("#lesson-topic-title") == "Power laws", "Review from home opened the wrong topic")
    panel = page.inner_text("#tutor-panel")
    check("Tutor" not in panel and "REVIEW" in panel, f"the Review panel is not called Review: {panel[:120]!r}")
    check(page.evaluate("window.studyContext().stepLabel").startswith("Review"), "chat context label still says Tutor")
    page.click("#review-back")
    page.wait_for_selector('#lesson:not([hidden]) [data-testid="lesson-screen"]')
    check("Tutor" not in page.inner_text("body"), "the lesson view says 'Tutor'")


# ---------------------------------------------------------------- history + keyboard

def t_history_back_and_escape(page):
    home(page)
    card(page, "game-theory").click()
    lands_on_intro(page, "game-theory", "grid card")
    page.go_back()
    page.wait_for_selector("#home-view:not([hidden])")
    check(page.evaluate("location.hash") == "#home" and page.locator("#topic-view").is_hidden(), "browser Back from a lesson did not return home")
    page.go_forward()
    page.wait_for_selector('#topic-view:not([hidden]) [data-testid="lesson-screen"]')
    check(page.inner_text("#lesson-topic-title") == "Game theory", "browser Forward did not reopen the lesson")
    page.click("#back-home")
    page.wait_for_selector("#home-view:not([hidden])")
    depth = page.evaluate("history.length")
    card(page, "power-laws").click()
    page.wait_for_selector('[data-testid="lesson-screen"]')
    page.keyboard.press("Escape")
    page.wait_for_selector("#home-view:not([hidden])")
    check(page.evaluate("location.hash") == "#home", "Escape on a lesson did not go home")
    page.go_back()
    page.wait_for_timeout(200)
    check(page.evaluate("history.length") <= depth + 1, "history grows with every lesson visit")
    # A deep-linked lesson has no home entry beneath it: "All topics" still goes home.
    page.goto(f"{BASE}/?d=1#power-laws")
    page.wait_for_selector('[data-testid="lesson-screen"]')
    page.click("#back-home")
    page.wait_for_selector("#home-view:not([hidden])")
    check(page.evaluate("location.hash") == "#home", "All topics from a deep link did not go home")


def t_legacy_explored_kept(page):
    """Migration: old 'explored' topics are kept (key untouched), labelled legacy, NOT counted as completed."""
    seed(page, read=["game-theory", "power-laws"])
    check(page.inner_text("#progress-count").strip().startswith("0 /"), f"legacy explored counted as completed: {page.inner_text('#progress-count')}")
    check("explored (legacy)" in card(page, "game-theory").inner_text(), "legacy explored topic not labelled")
    check(card(page, "game-theory").get_attribute("data-status") == "not-started", "legacy explored shown as started/completed")
    card(page, "game-theory").click()
    lands_on_intro(page, "game-theory", "legacy explored topic")
    advance(page, 1)
    check(json.loads(page.evaluate(f"localStorage.getItem('{READ_KEY}')")) == ["game-theory", "power-laws"], "the legacy explored key was changed")


# ---------------------------------------------------------------- screenshots

def t_screenshots(page):
    if not SHOTS:
        return
    os.makedirs(SHOTS, exist_ok=True)
    for theme in ("light", "dark"):
        page.goto(f"{BASE}/?home=1#home")
        page.evaluate(f"localStorage.setItem('rabbit-hole-theme-v1', '{theme}')")
        now = int(time.time() * 1000)
        page.evaluate("""([lk, tk, now]) => {
            const rec = (screen, index, ago, done, ft) => ({ screen, index, updatedAt: now - ago, completedAt: done ? now - ago : null, firstTry: ft || null, state: null });
            localStorage.setItem(lk, JSON.stringify({
              'game-theory': rec('recap', 20, 86400000 * 2, true, { correct: 4, total: 5 }),
              'probability': rec('recap', 20, 86400000, true, { correct: 5, total: 6 }),
              'power-laws': rec('explain:pl-tail', 5, 60000, false),
              'neuroplasticity': rec('check:np-strengthen', 9, 3600000, false),
            }));
            localStorage.setItem(tk, JSON.stringify({ 'probability': { checks: { 'lesson:x': { rating: 'revisit', streak: 0, reviewedAt: now - 86400000 * 2, dueAt: now - 1000 } } } }));
        }""", [LESSON_KEY, TUTOR_KEY, now])
        page.reload()
        page.wait_for_selector("#topic-grid [data-topic]")
        check(page.evaluate("document.documentElement.dataset.theme") == theme, f"screenshots: theme is not {theme}")
        page.evaluate("document.fonts.ready")
        page.screenshot(path=f"{SHOTS}/home-{theme}.png", full_page=False)
        page.locator("#topic-grid").scroll_into_view_if_needed()
        page.screenshot(path=f"{SHOTS}/home-grid-statuses-{theme}.png")
        page.goto(f"{BASE}/?s=1#home")
        card(page, "compound-interest").click()
        page.wait_for_selector('[data-testid="lesson-screen"]')
        page.evaluate("document.fonts.ready")
        page.screenshot(path=f"{SHOTS}/lesson-opened-directly-{theme}.png")
        page.click('#topic-nav [data-topic="power-laws"]')
        page.wait_for_selector('[data-testid="lesson-screen"]')
        page.screenshot(path=f"{SHOTS}/lesson-header-start-over-{theme}.png", clip={"x": 0, "y": 0, "width": page.viewport_size["width"], "height": 420})
        page.click("#lesson-start-over")
        page.wait_for_selector("#rh-confirm[open]")
        page.screenshot(path=f"{SHOTS}/start-over-confirm-{theme}.png")
        page.click("#rh-confirm-cancel")
        page.click('#topic-nav [data-topic="game-theory"]')
        page.wait_for_selector('[data-testid="recap-hub"]')
        page.locator('[data-testid="recap-hub"]').scroll_into_view_if_needed()
        page.screenshot(path=f"{SHOTS}/recap-hub-{theme}.png")
        page.click("#recap-report")
        page.wait_for_selector('[data-testid="report-body"] .guide-section')
        page.screenshot(path=f"{SHOTS}/report-overlay-{theme}.png")


TESTS = [
    ("entry[grid] a grid card opens the lesson intro directly", t_entry_grid),
    ("entry[sidebar] a sidebar topic opens the lesson intro directly", t_entry_sidebar),
    ("entry[trail] a trail card opens its first open lesson directly", t_entry_trail),
    ("entry[search] a search result opens the lesson intro directly", t_entry_search),
    ("entry[deep link] #game-theory opens the lesson, and again on reload", t_entry_deep_link_and_reload),
    ("entry[recap links] a related link and Next lesson on a recap open the lesson intro", t_entry_recap_links),
    ("resume[screen] advance 5 screens, reload -> the same screen (and from home)", t_resume_exact_screen),
    ("resume[check] a mastery check's pick and retry survive a reload", t_resume_mastery_check_state),
    ("resume[start over] confirm resets to the intro; Cancel doesn't; completion kept", t_start_over),
    ("complete[recap] reaching the recap completes: card ✓ + date, count, sidebar", t_completion_marks_home),
    ("complete[continue] the Continue card is the most recently updated in-progress lesson", t_continue_card_most_recent),
    ("hub[links] related, report overlay opens and returns (button + Escape), Review", t_recap_hub),
    ("hub[trail] Next lesson follows the trail you came from, else the next in order", t_trail_next_lesson),
    ("review[rename] Review everywhere; home 'N reviews due' and recap entries", t_review_rename_and_entries),
    ("nav[history] browser Back lesson -> home, Forward, Escape, deep link back", t_history_back_and_escape),
    ("migrate[explored] legacy explored kept, labelled, not counted as completed", t_legacy_explored_kept),
    ("shots[lesson-first] home, lesson, header, recap hub, report (light + dark)", t_screenshots),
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
