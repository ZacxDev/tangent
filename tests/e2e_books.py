#!/usr/bin/env python3
"""End-to-end tests for the lesson's Books panel (books.js; claudedocs/book-mapping-design.md P2).

Run on NixOS (tests/run.sh does this for you):
  nix-shell -p "python3.withPackages(ps: [ps.playwright])" playwright-driver.browsers \
    --run 'python3 tests/e2e_books.py'

Env:
  RH_BASE_URL   site under test (default http://127.0.0.1:8766 — serve the repo there first)
Args:
  -k <substr>   only run tests whose name contains <substr> (repeatable)

Against a stubbed /api (page.route: no backend), as e2e_modules.py:
  books[shelf]        signed in, opening a topic asks GET /api/books?topic=<slug> WITH the bearer and
                      lists the linked books: title, byline, band and the subject heading behind it,
                      and (P6) the attribution line the server sends ("Data: Open Library, …").
  books[find + add]   "Find books" asks GET /api/books/discover?topic=<slug>; each candidate names its
                      reason; "Add to shelf" POSTs {ol: <work>} with X-RH-Chat and the bearer, then the
                      shelf is re-read and shows the book.
  books[escaped]      catalogue text with markup renders as TEXT: no injected element, no handler run.
  books[hidden]       signed out: no /api/books call and no panel; a 503 (no books on this server): no
                      panel.
  books[stale topic]  a slow shelf answer for the PREVIOUS topic never lands in the new topic's panel.
  books[coverage]     (P3) "Coverage" asks GET /api/books/<id>/gaps?topic=<slug>&kind=<kind> with the
                      bearer and draws the chapter x concept table: the two coverage numbers, a cell
                      per chapter x concept, and the unvisited concepts in the server's words ("not
                      visible in the table of contents"); the page never says "not covered"; catalogue
                      text in the matrix stays text.
  books[gone]         (P3) a link to a module that is gone is named as gone; the band shown is the LIVE
                      link's even when a gone link with the same slug comes first in the list (a reused
                      slug: synthetic order, to pin that the live link is the one used).
  books[judge]        (P4) under the matrix, the plan (GET /api/books/<id>/judge, bearer) shows
                      "Resolve unclear matches" with its cost (about / at most / cap) and NO POST is
                      sent until the click; the click POSTs with X-RH-Chat and the bearer, then the
                      matrix is read again and the judged cell shows the judge's verdict and quotes.
                      A plan with nothing to judge shows no button.
  books[candidates]   (P5) "Missing modules" asks GET /api/books/candidates?book=<id> with the bearer and
                      lists each candidate in the catalogue's words (a merged one says how many shelf
                      books carry it, with their chapters); "Build a module from these chapters" POSTs
                      /api/books/candidates/<id>/build with X-RH-Chat, the bearer and an EMPTY body (the
                      server picks the seed from the shelf) and says the build started; "Dismiss" POSTs
                      /api/books/candidates/<id>/dismiss and the list is read again; a built candidate
                      names its module and offers no build. Catalogue text stays text.
  books[gaps build]   (P5) under a matrix, "Build a module from these chapters" POSTs
                      /api/books/<id>/build {section_ids: the chapters beyond this topic (no cell covers them)}.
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
AXELROD = {"id": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa", "ol_edition": "OL7593051M", "title": "The Evolution of Cooperation",
           "authors": ["Robert M. Axelrod"], "year": 2006, "toc": "ok", "status": "shelf",
           "attribution": {"sources": ["Open Library", "Library of Congress"], "line": "Data: Open Library, Library of Congress"},
           "links": [{"kind": "builtin", "topic": "game-theory", "score": 0.61, "band": "strong", "state": "live",
                      "method": {"anchor": {"score": 0.8, "hits": [{"id": "sh85106969", "label": "Prisoner's dilemma game", "heading": "Prisoner's dilemma game", "weight": 0.8}]},
                                 "lexical": {"score": 0.4, "top": [{"section": "The Problem of Cooperation", "concept": "gt-ingredients", "score": 0.4}]}}}]}
CANDIDATE = {"ol_work": "OL2620286W", "title": "The Evolution of Cooperation", "authors": ["Robert Axelrod"], "year": 1984,
             "edition_count": 5, "lccn": "83045255", "chapter_level": True,
             "anchor_hits": [{"id": "sh85106969", "label": "Prisoner's dilemma game"}],
             "reason": "subject heading \"Prisoner's dilemma game\" (sh85106969); has an LCCN (chapter list may be available)", "on_shelf": False}


GAPS = {"book_id": AXELROD["id"], "toc": "ok", "gaps": [{
    "kind": "builtin", "topic": "game-theory", "title": "Game theory", "state": "live", "band": "strong", "score": 0.61,
    "evidence": "table of contents", "absent_wording": "not visible in the table of contents",
    "sections": [{"id": "s1", "ord": 0, "title": "The Problem of Cooperation", "origin": "source", "coverage": "covers"},
                 {"id": "s2", "ord": 1, "title": "How to Choose Effectively", "origin": "source", "coverage": "ambiguous"}],
    "concepts": [{"id": "gt-ingredients", "title": "Your best move depends on theirs", "coverage": "covers", "status": "visible"},
                 {"id": "gt-nash", "title": "Nash equilibrium: the “nobody switches alone” test", "coverage": "none", "status": "not visible in the table of contents"}],
    "cells": [{"section_id": "s1", "concept_id": "gt-ingredients", "verdict": "covers", "basis": "similarity", "score": 0.7,
               "evidence": {"section_quote": "The Problem of Cooperation", "concept_quote": "Your best move depends on theirs", "concept_ord": 0, "lexical": 0.7, "lexical_core": 0.6, "cosine": 0.81}},
              {"section_id": "s1", "concept_id": "gt-nash", "verdict": "none", "basis": "similarity", "score": 0,
               "evidence": {"section_quote": "The Problem of Cooperation", "concept_quote": "Nash equilibrium", "concept_ord": 1, "lexical": 0, "lexical_core": 0, "cosine": None}},
              {"section_id": "s2", "concept_id": "gt-ingredients", "verdict": "ambiguous", "basis": "similarity", "score": 0.2,
               "evidence": {"section_quote": "How to Choose Effectively", "concept_quote": "Your best move depends on theirs", "concept_ord": 0, "lexical": 0.2, "lexical_core": 0, "cosine": 0.5}},
              {"section_id": "s2", "concept_id": "gt-nash", "verdict": "none", "basis": "similarity", "score": 0,
               "evidence": {"section_quote": "How to Choose Effectively", "concept_quote": "Nash equilibrium", "concept_ord": 1, "lexical": 0, "lexical_core": 0, "cosine": 0.1}}],
    "sections_covered": 1, "concepts_visible": 1, "sections_uncovered": ["s2"],
    "concepts_unvisited": [{"id": "gt-nash", "title": "Nash equilibrium: the “nobody switches alone” test", "coverage": "none", "status": "not visible in the table of contents"}]}]}


JUDGE_PLAN = {"book_id": AXELROD["id"], "available": True, "model": "meta/muse-ember-1.1", "sections": 1, "cells": 1, "cached": 0,
              "calls": 1, "about_usd": 0.0012, "worst_usd": 0.0024, "cap_usd": 0.25}
JUDGE_RESULT = dict(JUDGE_PLAN, status="done", judged=1, malformed=0, failed=0, offered=1, dropped=0, cells_set=1,
                    job={"id": "j1", "kind": "judge", "model": "meta/muse-ember-1.1", "status": "done", "cap_usd": 0.25, "spent_usd": 0.0008, "calls": 1})


def judged_gaps():
    g = json.loads(json.dumps(GAPS))
    cell = g["gaps"][0]["cells"][2]
    cell["verdict"], cell["basis"] = "partial", "judge"
    cell["evidence"]["judge"] = {"model": "meta/muse-ember-1.1", "input_sha256": "0" * 64, "was": "ambiguous",
                                 "section_quote": "Choose Effectively", "concept_quote": "best move"}
    return g


MERGED = {"id": "cccccccc-cccc-4ccc-8ccc-cccccccccccc", "key": "lcsh:brain damage -- patients -- rehabilitation",
          "label": "Brain damage -- Patients -- Rehabilitation", "label_source": {"kind": "lcsh", "heading": "Brain damage -- Patients -- Rehabilitation"},
          "status": "open", "building": False, "support": 2,
          "books": [{"book_id": AXELROD["id"], "title": "The Evolution of Cooperation", "sections": []},
                    {"book_id": "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb", "title": "Field Notes on Recovery",
                     "sections": [{"id": "s9", "ord": 0, "title": "Rehabilitation routines for brain damage patients"}]}]}
LABELLED = {"id": "dddddddd-dddd-4ddd-8ddd-dddddddddddd", "key": "label:how to choose effectively", "label": "How to Choose Effectively",
            "label_source": {"kind": "section_title"}, "status": "open", "building": False, "support": 1,
            "books": [{"book_id": AXELROD["id"], "title": "The Evolution of Cooperation", "sections": [{"id": "s2", "ord": 1, "title": "How to Choose Effectively"}]}]}
BUILT = {"id": "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee", "key": "label:trench warfare", "label": "Trench warfare", "label_source": {"kind": "section_title"},
         "status": "built", "built_slug": "trench-truces", "building": False, "support": 1,
         "books": [{"book_id": AXELROD["id"], "title": "The Evolution of Cooperation", "sections": []}]}


def stub_api(page, signed_in=True, shelf=None, books_status=200, candidates=None, hold=None, gaps=None, judge=None, cands=None):
    """Answer /api in the page. Returns the log of requests (method, path+query, headers, body).

    hold: a dict; a GET for the path+query named in hold["tail"] is NOT answered but kept in
    hold["routes"] with its answer, for the test to fulfill later (a slow server)."""
    seen = []
    state = {"shelf": list(shelf or []), "judged": False, "cands": [json.loads(json.dumps(c)) for c in (cands or [])]}
    if signed_in:
        page.add_init_script(session_init_script())

    def handle(route):
        req = route.request
        tail = req.url.split("://", 1)[1].split("/", 1)[1]
        tail = tail[tail.index("api/"):]
        path = tail.split("?")[0]
        seen.append((req.method, tail, dict(req.headers), req.post_data))
        if path == "api/books" and req.method == "GET":
            if books_status != 200:
                return route.fulfill(status=books_status, content_type="application/json", body='{"error":"books are not configured on this server"}')
            topic = tail.split("topic=", 1)[1] if "topic=" in tail else ""
            books = [b for b in state["shelf"] if any(l["topic"] == topic for l in b["links"])]
            body = json.dumps({"books": books})
            if hold is not None and hold.get("tail") == tail:
                hold.setdefault("routes", []).append((route, body))
                return None
            return route.fulfill(status=200, content_type="application/json", body=body)
        if path == "api/books/candidates" and req.method == "GET":
            return route.fulfill(status=200, content_type="application/json", body=json.dumps({"candidates": [c for c in state["cands"] if c["status"] != "dismissed"]}))
        if path.startswith("api/books/candidates/") and path.endswith("/dismiss") and req.method == "POST":
            cid = path.split("/")[3]
            for c in state["cands"]:
                if c["id"] == cid:
                    c["status"] = "dismissed"
            return route.fulfill(status=200, content_type="application/json", body='{"dismissed": true}')
        if path.startswith("api/books/") and path.endswith("/build") and req.method == "POST":
            return route.fulfill(status=202, content_type="application/json", body=json.dumps({"turn": "t1", "build_id": "ffffffff-ffff-4fff-8fff-ffffffffffff"}))
        if path.startswith("api/books/") and path.endswith("/gaps"):
            body = judged_gaps() if state["judged"] else (gaps or GAPS)
            return route.fulfill(status=200, content_type="application/json", body=json.dumps(body))
        if path.startswith("api/books/") and path.endswith("/judge") and judge is not None:
            if req.method == "POST":
                state["judged"] = True
                return route.fulfill(status=200, content_type="application/json", body=json.dumps(JUDGE_RESULT))
            plan = dict(judge, calls=0, cached=1) if state["judged"] else judge
            return route.fulfill(status=200, content_type="application/json", body=json.dumps(plan))
        if path == "api/books/discover":
            return route.fulfill(status=200, content_type="application/json", body=json.dumps({"topic": "game-theory", "kind": "builtin", "method": "anchors", "searched": [], "candidates": candidates or []}))
        if path == "api/books" and req.method == "POST":
            state["shelf"].append(AXELROD)
            return route.fulfill(status=200, content_type="application/json", body=json.dumps(AXELROD))
        if path == "api/modules":
            return route.fulfill(status=200, content_type="application/json", body='{"modules": []}')
        if path == "api/progress":
            return route.fulfill(status=200, content_type="application/json", body=req.post_data or "{}")
        if path == "api/health":
            return route.fulfill(status=200, content_type="application/json", body=json.dumps({"chat": False, "dictation": False, "progress": True}))
        return route.fulfill(status=404, content_type="application/json", body='{"error":"no such route"}')

    page.route("**/api/**", handle)
    return seen


def open_topic(page, slug):
    page.goto(f"{BASE}/#{slug}")
    page.wait_for_selector('[data-testid="lesson-screen"]')
    check(page.evaluate("activeTopic && activeTopic.slug") == slug, f"{slug} did not open")


def open_panel(page):
    page.wait_for_selector('[data-testid="book-panel"]:not([hidden])')
    page.click('[data-testid="book-panel"] summary')


def books_calls(seen):
    return [s for s in seen if s[1].startswith("api/books")]


def t_shelf(page):
    seen = stub_api(page, shelf=[AXELROD])
    open_topic(page, "game-theory")
    open_panel(page)
    item = page.locator('[data-testid="book-shelf-item"]')
    check(item.count() == 1, f"{item.count()} shelf items")
    text = item.inner_text()
    for want in ["The Evolution of Cooperation", "Robert M. Axelrod · 2006", "Strong match", "Subject heading: Prisoner's dilemma game"]:
        check(want in text, f"shelf item lacks {want!r}: {text!r}")
    # P6: the attribution line, exactly as the server words it.
    credit = page.locator('[data-testid="book-attribution"]')
    check(credit.count() == 1 and credit.inner_text() == "Data: Open Library, Library of Congress", f"attribution {[credit.nth(i).inner_text() for i in range(credit.count())]}")
    calls = books_calls(seen)
    check(calls and calls[0][1] == "api/books?topic=game-theory", f"calls {[c[1] for c in calls]}")
    check(calls[0][2].get("authorization", "").startswith("Bearer "), "the shelf call carried no bearer")
    # Another topic: nothing linked, the empty line.
    open_topic(page, "probability")
    open_panel(page)
    check(page.locator('[data-testid="book-shelf-item"]').count() == 0, "a book linked to game-theory shows under probability")
    check("No book on your shelf" in page.inner_text('[data-testid="book-panel-shelf"]'), "no empty-shelf line")


def t_hint(page):
    # §18: a book with no table of contents whose work has an edition with a Library of Congress record:
    # the server's hint, shown verbatim as text; a book with a TOC (Axelrod) shows none.
    hint = "This work has an edition with a Library of Congress record; add it with ol=OL8254843W for chapters."
    paperback = json.loads(json.dumps(AXELROD))
    paperback.update(id="22222222-2222-4222-8222-222222222222", title="The Brain That Changes Itself", toc="unavailable", hint=hint + EVIL)
    stub_api(page, shelf=[AXELROD, paperback])
    open_topic(page, "game-theory")
    open_panel(page)
    h = page.locator('[data-testid="book-hint"]')
    check(h.count() == 1, f"{h.count()} hints, want 1 (the paperback only)")
    check(h.inner_text() == hint + EVIL, f"hint {h.inner_text()!r}")
    check(page.locator('[data-testid="book-panel"] img').count() == 0, "markup in the hint became an element")
    page.wait_for_timeout(200)
    check(page.evaluate("window.__pwned") is None, "a handler ran")


def t_find_and_add(page):
    seen = stub_api(page, candidates=[CANDIDATE])
    open_topic(page, "game-theory")
    open_panel(page)
    page.click("#book-find")
    cand = page.locator('[data-testid="book-candidate"]')
    cand.first.wait_for()
    check(cand.count() == 1, f"{cand.count()} candidates")
    text = cand.inner_text()
    check("subject heading \"Prisoner's dilemma game\" (sh85106969)" in text, f"the candidate does not name its anchor hit: {text!r}")
    check(any(s[1] == "api/books/discover?topic=game-theory" for s in seen), "no discover call")
    page.click('[data-testid="book-candidate"] .book-add')
    page.wait_for_selector('[data-testid="book-shelf-item"]')
    post = [s for s in seen if s[0] == "POST" and s[1] == "api/books"]
    check(len(post) == 1, f"{len(post)} POSTs")
    check(json.loads(post[0][3]) == {"ol": "OL2620286W"}, f"POST body {post[0][3]}")
    check(post[0][2].get("x-rh-chat") == "1" and post[0][2].get("authorization", "").startswith("Bearer "), f"POST headers {post[0][2]}")
    check(page.locator('[data-testid="book-candidate"] .book-add').inner_text() == "On your shelf", "the button did not change")
    check(page.locator('[data-testid="book-candidate"] .book-add').is_disabled(), "the button can add twice")


def t_escaped(page):
    evil_book = json.loads(json.dumps(AXELROD))
    evil_book["title"] = EVIL
    evil_book["authors"] = [EVIL]
    evil_book["attribution"] = {"sources": [EVIL], "line": EVIL}
    evil_book["links"][0]["method"]["anchor"]["hits"][0]["heading"] = EVIL
    evil_cand = dict(CANDIDATE, title=EVIL, reason=EVIL, authors=[EVIL])
    stub_api(page, shelf=[evil_book], candidates=[evil_cand])
    open_topic(page, "game-theory")
    open_panel(page)
    page.click("#book-find")
    page.locator('[data-testid="book-candidate"]').first.wait_for()
    check(page.locator('[data-testid="book-panel"] img').count() == 0, "markup from the catalogue became an element")
    check(EVIL in page.inner_text('[data-testid="book-panel-shelf"]') and EVIL in page.inner_text('[data-testid="book-panel-found"]'), "the text is not shown as text")
    page.wait_for_timeout(200)
    check(page.evaluate("window.__pwned") is None, "a handler ran")


def t_hidden_signed_out(page):
    seen = stub_api(page, signed_in=False, shelf=[AXELROD])
    open_topic(page, "game-theory")
    page.wait_for_timeout(300)
    check(page.locator('[data-testid="book-panel"]').is_hidden(), "panel shown signed out")
    check(not books_calls(seen), f"signed out but called {books_calls(seen)}")


def t_hidden_503(page):
    stub_api(page, books_status=503)
    open_topic(page, "game-theory")
    page.wait_for_timeout(300)
    check(page.locator('[data-testid="book-panel"]').is_hidden(), "panel shown although the server has no books")


def t_stale_topic(page):
    # The game-theory shelf answers late; probability opens meanwhile. The late answer must not land.
    hold = {"tail": "api/books?topic=game-theory"}
    stub_api(page, shelf=[AXELROD], hold=hold)
    page.goto(f"{BASE}/#game-theory")
    page.wait_for_selector('[data-testid="lesson-screen"]')
    page.wait_for_function("() => true")
    for _ in range(50):
        if hold.get("routes"):
            break
        page.wait_for_timeout(50)
    check(hold.get("routes"), "the game-theory shelf call never came")
    page.evaluate("openTopic('probability', {history: 'replace'})")
    page.wait_for_selector('[data-testid="book-panel"]:not([hidden])')
    for route, body in hold["routes"]:
        route.fulfill(status=200, content_type="application/json", body=body)
    page.wait_for_timeout(400)
    check(page.evaluate("activeTopic.slug") == "probability", "did not switch")
    check(page.locator('[data-testid="book-shelf-item"]').count() == 0, "the previous topic's book landed in this panel")
    check("No book on your shelf" in (page.text_content('[data-testid="book-panel-shelf"]') or ""), "the probability shelf was replaced")


def t_coverage(page):
    evil_gaps = json.loads(json.dumps(GAPS))
    evil_gaps["gaps"][0]["sections"][1]["title"] = EVIL
    seen = stub_api(page, shelf=[AXELROD], gaps=evil_gaps)
    open_topic(page, "game-theory")
    open_panel(page)
    page.click('[data-testid="book-shelf-item"] .book-coverage')
    page.wait_for_selector('[data-testid="book-gaps"]')
    calls = [s for s in seen if "/gaps" in s[1]]
    check(len(calls) == 1 and calls[0][1] == f"api/books/{AXELROD['id']}/gaps?topic=game-theory&kind=builtin", f"gaps calls {[c[1] for c in calls]}")
    check(calls[0][2].get("authorization", "").startswith("Bearer "), "the gaps call carried no bearer")
    text = page.inner_text('[data-testid="book-gaps"]')
    check("1 of 2 chapters covered · 1 of 2 concepts visible" in text, f"no coverage numbers: {text!r}")
    rows = page.locator('[data-testid="book-gaps"] tbody tr')
    check(rows.count() == 2, f"{rows.count()} rows")
    check(page.locator('[data-testid="book-gaps"] td.book-cell-covers').count() == 1 and page.locator('[data-testid="book-gaps"] td.book-cell-ambiguous').count() == 1, "cell verdicts not drawn")
    first = page.locator('[data-testid="book-gaps"] td.book-cell-covers').first.get_attribute("title") or ""
    check("words 0.70" in first and "meaning 0.81" in first and "The Problem of Cooperation" in first, f"cell evidence {first!r}")
    unvisited = page.inner_text('[data-testid="book-unvisited"]')
    check(unvisited.strip() == "Nash equilibrium: the “nobody switches alone” test: not visible in the table of contents", f"unvisited {unvisited!r}")
    panel = page.inner_text('[data-testid="book-panel"]').lower()
    for bad in ["not covered", "does not cover", "doesn't cover"]:
        check(bad not in panel, f"the panel says {bad!r}")
    check(page.locator('[data-testid="book-panel"] img').count() == 0 and EVIL in page.inner_text('[data-testid="book-gaps"]'), "a chapter title became markup")
    page.wait_for_timeout(200)
    check(page.evaluate("window.__pwned") is None, "a handler ran")


def t_gone(page):
    book = json.loads(json.dumps(AXELROD))
    live = book["links"][0]
    live["band"] = "ambiguous"
    gone = {"kind": "module", "topic": "game-theory", "title": "Old module", "score": 0.9, "band": "strong", "state": "topic_gone",
            "method": {"anchor": {"score": 0, "hits": []}, "lexical": {"score": 0.9, "top": [{"section": "The Problem of Cooperation", "concept": "x", "score": 0.9}]}}}
    other_gone = {"kind": "module", "topic": "trench-truces", "title": "Trench truces", "score": 0.5, "band": "ambiguous", "state": "topic_gone", "method": {}}
    book["links"] = [gone, live, other_gone]
    seen = stub_api(page, shelf=[book])
    open_topic(page, "game-theory")
    open_panel(page)
    item = page.inner_text('[data-testid="book-shelf-item"]')
    check("Possible match" in item and "Strong match" not in item, f"the band came from the gone link: {item!r}")
    check("Subject heading: Prisoner's dilemma game" in item, f"the reason came from the gone link: {item!r}")
    notes = page.locator('[data-testid="book-gone"]')
    check(notes.count() == 2, f"{notes.count()} gone notes")
    check("Module “Old module” is gone" in notes.nth(0).inner_text() and "Module “Trench truces” is gone" in notes.nth(1).inner_text(), f"gone notes {[notes.nth(i).inner_text() for i in range(notes.count())]}")
    page.click('[data-testid="book-shelf-item"] .book-coverage')
    page.wait_for_selector('[data-testid="book-gaps"]')
    calls = [s for s in seen if "/gaps" in s[1]]
    check(calls and calls[0][1].endswith("kind=builtin"), f"the matrix asked for the gone link's kind: {[c[1] for c in calls]}")


def t_judge(page):
    seen = stub_api(page, shelf=[AXELROD], judge=JUDGE_PLAN)
    open_topic(page, "game-theory")
    open_panel(page)
    page.click('[data-testid="book-shelf-item"] .book-coverage')
    page.wait_for_selector('[data-testid="book-judge"]')
    cost = page.inner_text('[data-testid="book-judge-cost"]')
    check("1 question to an AI judge" in cost and "about $0.0012" in cost and "at most $0.0024" in cost and "cap $0.250" in cost, f"cost {cost!r}")
    plans = [s for s in seen if s[1].endswith("/judge")]
    check(plans and all(s[0] == "GET" for s in plans), f"judge calls before the click: {[(s[0], s[1]) for s in plans]}")
    check(plans[0][2].get("authorization", "").startswith("Bearer "), "the plan call carried no bearer")
    page.wait_for_timeout(300)
    check(not [s for s in seen if s[0] == "POST" and "/judge" in s[1]], "the judge was POSTed without a click")
    page.click('[data-testid="book-judge"] .book-judge-run')
    page.wait_for_selector('[data-testid="book-judge-note"]')
    posts = [s for s in seen if s[0] == "POST" and "/judge" in s[1]]
    check(len(posts) == 1 and posts[0][1] == f"api/books/{AXELROD['id']}/judge", f"judge POSTs {[s[1] for s in posts]}")
    check(posts[0][2].get("x-rh-chat") == "1" and posts[0][2].get("authorization", "").startswith("Bearer "), "the POST lacked X-RH-Chat or the bearer")
    note = page.inner_text('[data-testid="book-judge-note"]')
    check("Judged 1 chapter" in note and "$0.0008 spent" in note, f"note {note!r}")
    check(len([s for s in seen if "/gaps" in s[1]]) == 2, "the matrix was not read again")
    cell = page.locator('[data-testid="book-gaps"] td.book-cell-partial')
    check(cell.count() == 1, "the judged cell is not drawn as Partly")
    title = cell.first.get_attribute("title") or ""
    check("(judge)" in title and "Choose Effectively" in title and "best move" in title, f"judged cell title {title!r}")
    page.wait_for_timeout(300)
    check(page.locator('[data-testid="book-judge"]').count() == 0, "the button is still offered with nothing left to judge")


def t_candidates(page):
    evil = dict(LABELLED, label=EVIL)
    seen = stub_api(page, shelf=[AXELROD], cands=[MERGED, evil, BUILT])
    open_topic(page, "game-theory")
    open_panel(page)
    page.click('[data-testid="book-shelf-item"] [data-testid="book-candidates-open"]')
    page.wait_for_selector('[data-testid="book-module-candidate"]')
    calls = [s for s in seen if s[1].startswith("api/books/candidates")]
    check(calls and calls[0][0] == "GET" and calls[0][1] == f"api/books/candidates?book={AXELROD['id']}", f"candidate calls {[(c[0], c[1]) for c in calls]}")
    check(calls[0][2].get("authorization", "").startswith("Bearer "), "the candidates call carried no bearer")
    items = page.locator('[data-testid="book-module-candidate"]')
    check(items.count() == 3, f"{items.count()} candidates")
    merged = page.locator('[data-testid="book-module-candidate"][data-key="lcsh:brain damage -- patients -- rehabilitation"]')
    text = merged.inner_text()
    for want in ["Brain damage -- Patients -- Rehabilitation", "Subject heading of the catalogue record", "2 books on your shelf carry it, and no module covers it",
                 "Field Notes on Recovery: Rehabilitation routines for brain damage patients"]:
        check(want in text, f"merged candidate lacks {want!r}: {text!r}")
    built = page.locator('[data-testid="book-module-candidate"][data-key="label:trench warfare"]')
    check(built.locator('[data-testid="book-candidate-built"]').inner_text() == "Built: trench-truces", "the built candidate does not name its module")
    check(built.locator('[data-testid="book-candidate-build"]').count() == 0, "a built candidate offers a build")
    check(page.locator('[data-testid="book-panel"] img').count() == 0 and EVIL in page.inner_text('[data-testid="book-panel-shelf"]'), "a candidate label became markup")
    # Build: POST with an empty body (the server chooses the seed), X-RH-Chat and the bearer.
    merged.locator('[data-testid="book-candidate-build"]').click()
    page.wait_for_function("() => /Build started in the module studio/.test(document.querySelector('[data-key=\"lcsh:brain damage -- patients -- rehabilitation\"] [data-testid=book-build-note]').textContent)")
    posts = [s for s in seen if s[0] == "POST" and s[1].endswith("/build")]
    check(len(posts) == 1 and posts[0][1] == f"api/books/candidates/{MERGED['id']}/build", f"build POSTs {[s[1] for s in posts]}")
    check(json.loads(posts[0][3]) == {}, f"build body {posts[0][3]}: the page must not send a seed")
    check(posts[0][2].get("x-rh-chat") == "1" and posts[0][2].get("authorization", "").startswith("Bearer "), f"build headers {posts[0][2]}")
    # Dismiss: POST, then the list is read again without it.
    page.locator(f'[data-testid="book-module-candidate"][data-key="{LABELLED["key"]}"] [data-testid="book-candidate-dismiss"]').click()
    page.wait_for_function("() => document.querySelectorAll('[data-testid=book-module-candidate]').length === 2")
    dismiss = [s for s in seen if s[0] == "POST" and s[1].endswith("/dismiss")]
    check(len(dismiss) == 1 and dismiss[0][1] == f"api/books/candidates/{LABELLED['id']}/dismiss" and dismiss[0][2].get("x-rh-chat") == "1", f"dismiss POSTs {[s[1] for s in dismiss]}")
    page.wait_for_timeout(200)
    check(page.evaluate("window.__pwned") is None, "a handler ran")


def t_gaps_build(page):
    seen = stub_api(page, shelf=[AXELROD])
    open_topic(page, "game-theory")
    open_panel(page)
    page.click('[data-testid="book-shelf-item"] .book-coverage')
    page.wait_for_selector('[data-testid="book-gaps-build"]')
    row = page.inner_text('[data-testid="book-gaps-build-row"]')
    check("Chapters beyond this lesson: How to Choose Effectively" in row, f"build row {row!r}")
    check(not [s for s in seen if s[0] == "POST"], "a POST before the click")
    page.click('[data-testid="book-gaps-build"]')
    page.wait_for_function("() => /Build started/.test(document.querySelector('[data-testid=book-gaps-build-row] [data-testid=book-build-note]').textContent)")
    posts = [s for s in seen if s[0] == "POST"]
    check(len(posts) == 1 and posts[0][1] == f"api/books/{AXELROD['id']}/build", f"POSTs {[s[1] for s in posts]}")
    check(json.loads(posts[0][3]) == {"section_ids": ["s2"]}, f"body {posts[0][3]}")
    check(posts[0][2].get("x-rh-chat") == "1" and posts[0][2].get("authorization", "").startswith("Bearer "), "the POST lacked X-RH-Chat or the bearer")


TESTS = [
    ("books[shelf: linked books with band and heading; bearer]", t_shelf),
    ("books[find + add: discover, reason, POST {ol} with X-RH-Chat, shelf re-read]", t_find_and_add),
    ("books[catalogue text escaped]", t_escaped),
    ("books[hidden signed out, no call]", t_hidden_signed_out),
    ("books[hidden when the server has no books (503)]", t_hidden_503),
    ("books[a late answer for the previous topic is dropped]", t_stale_topic),
    ("books[coverage: gaps call, matrix, numbers, TOC wording, never 'not covered', escaped]", t_coverage),
    ("books[gone module named; band from the LIVE link when a gone one shares the slug]", t_gone),
    ("books[judge: plan + cost shown, no POST before the click; POST with X-RH-Chat; matrix re-read]", t_judge),
    ("books[candidates: list in the catalogue's words, merged support, build POST with an empty body, dismiss, built named]", t_candidates),
    ("books[gaps build: the chapters beyond this topic, POSTed as section_ids]", t_gaps_build),
    ("books[hint: another edition has a Library of Congress record, shown as text]", t_hint),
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
