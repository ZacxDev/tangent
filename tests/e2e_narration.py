#!/usr/bin/env python3
"""End-to-end tests for narration playback + on-page word highlighting (Playwright, sync API).

Run with tests/run.sh (after the lesson suite), or alone:
  nix-shell -p "python3.withPackages(ps: [ps.playwright])" playwright-driver.browsers \
    --run 'python3 tests/e2e_narration.py'

AUDIO IN HEADLESS CHROMIUM: there is no sound device, but Chromium still decodes and CLOCKS media through
its null audio sink, so audio.currentTime advances in real time (x playbackRate). The browser is launched
with --autoplay-policy=no-user-gesture-required so that autoplay on a screen the test reached by clicking
behaves as it does for a user (whose click is the gesture). Every assertion reads audio.currentTime, the
timing JSON the page itself fetched, and the DOM class of the highlighted word — never a sleep alone.
The suite uses the REAL baked clips of the narrated pilot topic (game-theory), so it exercises the shipped
files; a test that needs a clip to be missing rewrites the manifest with page.route.

Prints "PASS <name>" / "FAIL <name>: <message>" per test, then a summary; exits 1 on any failure.
Args: -k <substr> (repeatable) to filter by name.
"""
import json
import os
import sys
import time
import traceback

from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from e2e_lessons import (BASE, TestFailure, check, click_next, concept_by_id, open_review, run_to,  # noqa: E402
                         screen_kind, start_lesson)

SLUG = "game-theory"
PREFS = "rabbit-hole-narration-v1"
CUR = "document.querySelector('.narr-block.is-speaking .narr-w.is-current')"


def snap(page):
    """One consistent reading: player state, audio clock and the highlighted word, in the same task."""
    return page.evaluate(f"""() => {{
        const d = window.narration.debug();
        const cur = {CUR};
        const block = cur && cur.closest('[data-narration-id]');
        return {{ ...d, shown: cur ? Number(cur.dataset.w) : null, shownId: block ? block.dataset.narrationId : null,
                 nCurrent: document.querySelectorAll('.narr-w.is-current').length }};
    }}""")


def timing(page, nid):
    return page.evaluate("""async id => {
        const m = await (await fetch('narration/manifest.json')).json();
        return await (await fetch(m.clips[id].timing)).json();
    }""", nid)


def expected_index(words, t):
    idx = 0
    for i, w in enumerate(words):
        if w["start"] <= t:
            idx = i
    return idx


def wait_for(page, predicate, what, timeout=6.0):
    end = time.time() + timeout
    last = None
    while time.time() < end:
        last = snap(page)
        if predicate(last):
            return last
        time.sleep(0.05)
    raise TestFailure(f"timed out waiting for {what}; last state {json.dumps(last)[:300]}")


def bar_button(page, which):
    return page.locator(f'[data-testid="narration-bar"] [data-narr="{which}"]')


def start(page):
    data = start_lesson(page, SLUG)
    page.wait_for_selector('[data-narration-id="game-theory.intro.setup"][data-narr-ready="1"]')
    return data


def sample_sync(page, nid, seconds, label):
    """Sample (clock, highlighted word) for `seconds`; check the highlight matches the timing file at that
    clock and advances in order. Returns the list of distinct highlighted indices."""
    words = timing(page, nid)["words"]
    seen = []
    end = time.time() + seconds
    while time.time() < end:
        s = snap(page)
        if s["status"] == "playing" and s["id"] == nid and s["shown"] is not None:
            t = s["time"]
            lo, hi = expected_index(words, max(0.0, t - 0.12 * s["rate"])), expected_index(words, t)
            if not lo <= s["shown"] <= hi:
                raise TestFailure(f"{label}: at t={t:.3f}s the page highlights word {s['shown']} but the timing "
                                  f"file says word {hi} ({words[hi]['w']!r}, {words[hi]['start']}s)")
            check(s["nCurrent"] >= 1, f"{label}: no word carries the highlight class")
            if not seen or seen[-1] != s["shown"]:
                if seen and s["shown"] < seen[-1]:
                    raise TestFailure(f"{label}: highlight went backwards {seen[-1]} -> {s['shown']}")
                seen.append(s["shown"])
        time.sleep(0.07)
    return seen


# ---------------------------------------------------------------- tests

def t_play_highlight_advances(page):
    start(page)
    check(page.locator('[data-testid="narration-bar"]').count() == 1, "no narration bar on the intro screen")
    bar_button(page, "play").click()
    wait_for(page, lambda s: s["status"] == "playing" and s["time"] > 0.2, "playback to start")
    seen = sample_sync(page, "game-theory.intro.setup", 3.0, "1x")
    check(len(seen) >= 3, f"highlight advanced over only {len(seen)} distinct word(s): {seen}")


def t_speed_keeps_sync(page):
    start(page)
    bar_button(page, "play").click()
    wait_for(page, lambda s: s["status"] == "playing" and s["time"] > 0.2, "playback to start")
    for want in (1.25, 1.5):
        bar_button(page, "rate").click()
        s = snap(page)
        check(abs(s["rate"] - want) < 1e-6, f"speed button set playbackRate {s['rate']}, want {want}")
        check(s["preservesPitch"] is True, "preservesPitch is not on (speech would chipmunk)")
        t0, w0 = s["time"], time.time()
        seen = sample_sync(page, "game-theory.intro.setup", 1.6, f"{want}x")
        s1 = snap(page)
        ratio = (s1["time"] - t0) / (time.time() - w0)
        check(abs(ratio - want) < 0.2, f"at {want}x the audio clock ran at {ratio:.2f}x wall time")
        check(len(seen) >= 2, f"at {want}x the highlight did not advance ({seen})")
    check(json.loads(page.evaluate(f"localStorage.getItem('{PREFS}')"))["rate"] == 1.5, "speed not remembered in localStorage")
    check(page.evaluate("() => window.narration.debug().rate") == 1.5, "rate lost")


def t_click_word_seeks(page):
    start(page)
    nid = "game-theory.intro.setup"
    words = timing(page, nid)["words"]
    target = 24
    page.click(f'[data-narration-id="{nid}"] .narr-w[data-w="{target}"]')
    s = wait_for(page, lambda s: s["status"] == "playing" and s["shown"] is not None and s["time"] > 0, "playback after a word click")
    check(abs(s["time"] - words[target]["start"]) < 0.35, f"clicked word {target} ({words[target]['w']!r}, starts {words[target]['start']}s) but playback is at {s['time']:.3f}s")
    check(s["shown"] in (target, target + 1), f"clicked word {target} but word {s['shown']} is highlighted")
    # A second click while playing, on an earlier word, seeks back.
    back = 5
    page.click(f'[data-narration-id="{nid}"] .narr-w[data-w="{back}"]')
    s = wait_for(page, lambda s: s["shown"] is not None and s["shown"] <= back + 1, "seek back to the clicked word")
    check(abs(s["time"] - words[back]["start"]) < 0.35, f"second click: word {back} starts {words[back]['start']}s, playback at {s['time']:.3f}s")


def t_selecting_words_does_not_play(page):
    """Selecting text (double-click a word, drag over a phrase) is study chat's highlight-to-ask, not a seek."""
    start(page)
    nid = "game-theory.intro.setup"
    page.dblclick(f'[data-narration-id="{nid}"] .narr-w[data-w="6"]')
    time.sleep(0.6)
    s = snap(page)
    check(s["status"] == "idle", f"double-clicking a word to select it started narration ({s['status']})")
    check(page.evaluate("getSelection().toString().trim()") == "Elm", f"double-click did not select the word (got {page.evaluate('getSelection().toString()')!r})")
    a = page.locator(f'[data-narration-id="{nid}"] .narr-w[data-w="3"]').bounding_box()
    b = page.locator(f'[data-narration-id="{nid}"] .narr-w[data-w="5"]').bounding_box()
    page.mouse.move(a["x"] + 2, a["y"] + a["height"] / 2)
    page.mouse.down()
    page.mouse.move(b["x"] + b["width"] - 2, b["y"] + b["height"] / 2, steps=5)
    page.mouse.up()
    time.sleep(0.6)
    check(snap(page)["status"] == "idle", "drag-selecting a phrase started narration")
    check("cart" in page.evaluate("getSelection().toString()"), "drag did not select the phrase")
    # Control: a plain single click on a word still plays from it.
    page.evaluate("getSelection().removeAllRanges()")
    page.click(f'[data-narration-id="{nid}"] .narr-w[data-w="6"]')
    wait_for(page, lambda s: s["status"] == "playing", "a single click to start playback")


def t_autoplay_persists_and_advances(page):
    start(page)
    auto = bar_button(page, "autoplay")
    check(auto.get_attribute("aria-pressed") == "false", "autoplay should default to off")
    check(snap(page)["status"] == "idle", "audio started on its own with autoplay off")
    auto.click()
    page.reload()
    data = start(page)
    check(bar_button(page, "autoplay").get_attribute("aria-pressed") == "true", "autoplay setting not remembered across reload")
    wait_for(page, lambda s: s["status"] == "playing" and s["id"] == "game-theory.intro.setup", "intro to auto-play")
    click_next(page)
    hook = f"game-theory.{data['concepts'][0]['id']}.hook"
    wait_for(page, lambda s: s["status"] == "playing" and s["id"] == hook and s["time"] > 0.1, "the next screen to auto-start")


def goto_first_check(page, data):
    run_to(page, data, lambda p: screen_kind(p) == "check")
    return concept_by_id(data, page.get_attribute('[data-testid="lesson-screen"]', "data-concept"))


def t_feedback_narration(page):
    data = start(page)
    concept = goto_first_check(page, data)
    check(page.locator('[data-testid="narration-bar"]').count() == 0, "check screen shows a narration bar before any narratable text exists")
    wrong = next(i for i, o in enumerate(concept["check"]["options"]) if not o.get("correct"))
    page.click(f'[data-option-index="{wrong}"]')
    nid = f"game-theory.{concept['id']}.check.{wrong}.feedback"
    page.wait_for_selector(f'[data-narration-id="{nid}"][data-narr-ready="1"]')
    time.sleep(0.4)
    check(snap(page)["status"] == "idle", "feedback auto-played with autoplay off")
    bar_button(page, "play").click()
    wait_for(page, lambda s: s["status"] == "playing" and s["id"] == nid and s["shown"] is not None, "feedback to play on Listen")
    # With autoplay on, the retry question's feedback plays as soon as it appears.
    bar_button(page, "autoplay").click()
    page.click("#mc-retry")
    retry_wrong = next(i for i, o in enumerate(concept["retry"]["options"]) if not o.get("correct"))
    page.click(f'[data-option-index="{retry_wrong}"]')
    nid2 = f"game-theory.{concept['id']}.retry.{retry_wrong}.feedback"
    wait_for(page, lambda s: s["status"] == "playing" and s["id"] == nid2, "retry feedback to auto-play")


def t_questions_never_narrated(page, slug=SLUG):
    data = start_lesson(page, slug)
    page.evaluate("() => window.narration.settled()")
    texts = {}

    def on_screen(kind, cid):
        page.evaluate("() => window.narration.settled()")
        bad = page.evaluate("""() => {
            const out = [];
            for (const w of document.querySelectorAll('#lesson .narr-w')) if (!w.closest('[data-narration-id]')) out.push('orphan word ' + w.textContent);
            for (const sel of ['.mc-prompt', '.mc-option', '[data-predict]', '.mc-trap', '.lesson-example-title', '.activity'])
              for (const el of document.querySelectorAll('#lesson ' + sel)) {
                if (el.querySelector('.narr-w') && !el.querySelector('[data-narration-id]')) out.push(sel + ' has highlight spans');
                if (el.matches('[data-narration-id]') || el.closest('[data-narration-id]')) out.push(sel + ' is inside a narration block');
                if (el.querySelector('[data-narration-id]')) out.push(sel + ' contains a narration block');
              }
            return out;
        }""")
        check(not bad, f"{kind}/{cid}: {bad[:3]}")
        for nid, text, ready in page.eval_on_selector_all('#lesson [data-narration-id]', "els => els.map(e => [e.dataset.narrationId, e.textContent, e.dataset.narrReady === '1'])"):
            texts[nid] = (text, ready)

    run_to(page, data, lambda p: screen_kind(p) == "recap", policies={c["id"]: "wrong-then-right" for c in data["concepts"]}, on_screen=on_screen)
    on_screen("recap", None)
    unready = [nid for nid, (_, ready) in texts.items() if not ready]
    check(not unready, f"narrated topic has blocks left unwrapped (no clip, or text mismatch): {unready[:5]}")
    manifest = page.evaluate("async () => (await (await fetch('narration/manifest.json')).json()).clips")
    for nid, (text, _) in texts.items():
        t = page.evaluate("async u => (await (await fetch(u)).json()).text", manifest[nid]["timing"])
        check(text == t, f"{nid}: on-page text differs from the narrated text: {text[:60]!r} vs {t[:60]!r}")
    check(len(texts) >= 25, f"only {len(texts)} narration blocks seen across the lesson")


def t_leaving_screen_stops(page):
    start(page)
    bar_button(page, "play").click()
    wait_for(page, lambda s: s["status"] == "playing" and s["time"] > 0.2, "playback to start")
    click_next(page)
    s = wait_for(page, lambda s: s["paused"] and s["status"] == "idle", "audio to stop after Next", timeout=1.5)
    check(s["nCurrent"] == 0, "a word is still highlighted after leaving the screen")
    t = s["time"]
    time.sleep(0.5)
    check(abs(snap(page)["time"] - t) < 0.01, "audio clock still moving after leaving the screen")
    # Leaving the lesson ("All topics") mid-play stops it too.
    bar_button(page, "play").click()
    wait_for(page, lambda s: s["status"] == "playing" and s["time"] > 0.2, "playback on the hook")
    page.click("#back-home")
    wait_for(page, lambda s: s["paused"] and s["status"] == "idle", "audio to stop after closing the lesson", timeout=1.5)


def t_resumed_screen_plays(page):
    """A topic reopens on the saved screen; that screen's narration is wired and plays with the highlight."""
    data = start(page)
    click_next(page)  # intro -> hook (narrated)
    hook = f"game-theory.{data['concepts'][0]['id']}.hook"
    page.wait_for_selector(f'[data-narration-id="{hook}"][data-narr-ready="1"]')
    page.reload()
    page.wait_for_selector('[data-testid="lesson-screen"][data-screen="hook"]')
    page.wait_for_selector(f'[data-narration-id="{hook}"][data-narr-ready="1"]')
    check(page.locator('[data-testid="narration-bar"]').count() == 1, "no narration bar on the resumed screen")
    bar_button(page, "play").click()
    s = wait_for(page, lambda s: s["status"] == "playing" and s["id"] == hook and s["time"] > 0.3 and s["shown"] is not None,
                 "the resumed screen's narration to play with a highlighted word")
    check(s["shownId"] == hook, f"the highlight is on {s['shownId']!r}, not the resumed screen's block {hook!r}")
    sample_sync(page, hook, 1.2, "resumed screen")


def t_missing_clip_graceful(page):
    def drop(route):
        resp = route.fetch()
        m = resp.json()
        del m["clips"]["game-theory.intro.setup"]
        route.fulfill(response=resp, body=json.dumps(m), content_type="application/json")
    page.route("**/narration/manifest.json", drop)
    data = start_lesson(page, SLUG)
    page.wait_for_function("() => window.narration")
    page.evaluate("() => window.narration.ready()")
    time.sleep(0.4)
    check(page.locator('[data-narration-id="game-theory.intro.setup"] .narr-w').count() == 0, "block without a clip was wrapped")
    check(page.locator('[data-testid="narration-bar"]').count() == 0, "intro shows a narration bar with no playable block")
    click_next(page)
    hook = f"game-theory.{data['concepts'][0]['id']}.hook"
    page.wait_for_selector(f'[data-narration-id="{hook}"][data-narr-ready="1"]')
    check(page.locator('[data-testid="narration-bar"]').count() == 1, "the next screen (which has a clip) lost its bar")


def t_no_manifest_graceful(page):
    page.route("**/narration/manifest.json", lambda route: route.fulfill(status=404, body="nope"))
    start_lesson(page, SLUG)
    page.evaluate("() => window.narration.ready()")
    time.sleep(0.4)
    check(page.locator('[data-testid="narration-bar"]').count() == 0, "a narration bar without a manifest")
    check(page.locator(".narr-w").count() == 0, "words wrapped without a manifest")
    click_next(page)
    check(screen_kind(page) == "hook", "lesson broke without a manifest")


def t_keyboard_and_motion(page):
    start(page)
    play = bar_button(page, "play")
    check(play.evaluate("e => e.tagName") == "BUTTON", "Listen is not a button")
    play.focus()
    page.keyboard.press("Enter")
    wait_for(page, lambda s: s["status"] == "playing", "Enter on Listen to play")
    page.keyboard.press("Space")
    wait_for(page, lambda s: s["status"] == "paused" and s["paused"], "Space on Pause to pause")
    t = snap(page)["time"]
    time.sleep(0.4)
    check(abs(snap(page)["time"] - t) < 0.01, "paused audio kept playing")
    page.keyboard.press("Enter")
    wait_for(page, lambda s: s["status"] == "playing" and s["time"] > t, "resume from where it paused")
    check(page.evaluate("getComputedStyle(document.querySelector('.narr-w')).transitionDuration") != "0s", "highlight has no transition (control for the reduced-motion check)")
    page.emulate_media(reduced_motion="reduce")
    check(page.evaluate("getComputedStyle(document.querySelector('.narr-w')).transitionDuration") == "0s", "prefers-reduced-motion: the highlight still animates")
    # Screen readers: words are plain inline spans, not separately focusable or labelled.
    check(page.evaluate("[...document.querySelectorAll('.narr-w')].every(w => !w.hasAttribute('tabindex') && !w.hasAttribute('role') && !w.hasAttribute('aria-label'))"), "word spans must not be focusable/labelled")


def strip_md(text):
    return text.replace("**", "").replace("*", "")


def review_pick_off_position(page, data, want_correct=False):
    """Open practice cards until one has an option (wrong unless want_correct) whose ON-SCREEN position differs from
    its AUTHORED index; the authored index is found by matching the button's text against the lesson data (not
    from data-option-index). Returns (concept_id, stage, position, authored index)."""
    for concept in data["concepts"]:
        page.click(f'[data-lesson-practice="lesson:{concept["id"]}"]')
        card = page.locator('[data-testid="tutor-practice"]')
        stage = card.get_attribute("data-mc-stage")
        options = concept[stage]["options"]
        shown = card.locator(".mc-options .mc-option .mc-text").all_text_contents()
        texts = [strip_md(o["text"]) for o in options]
        for position, text in enumerate(shown):
            authored = texts.index(text)
            if authored != position and bool(options[authored].get("correct")) == want_correct:
                return concept["id"], stage, position, authored
        page.click("#tutor-mc-back")
    raise TestFailure("no Review question shows a matching option away from its authored position (fixture assumption broken)")


def review_bar(page, which):
    return page.locator(f'#tutor-panel [data-testid="narration-bar"] [data-narr="{which}"]')


def t_review_feedback_narration(page):
    """Review re-asks the lesson's checks; the feedback plays the lesson's baked clip for the same AUTHORED option."""
    open_review(page, SLUG)
    page.wait_for_selector('[data-testid="tutor-practice-list"]')
    data = page.evaluate("slug => window.lessonData[slug]", SLUG)
    cid, stage, position, authored = review_pick_off_position(page, data)
    nid = f"{SLUG}.{cid}.{stage}.{authored}.feedback"  # the lesson's id scheme, from the authored index
    manifest = page.evaluate("async () => (await (await fetch('narration/manifest.json')).json()).clips")
    check(nid in manifest, f"fixture: {nid} has no baked clip on this branch")
    check(page.locator('#tutor-panel [data-testid="narration-bar"]').count() == 0, "Review shows a narration bar before any feedback exists")
    page.locator('[data-testid="tutor-practice"] .mc-options .mc-option').nth(position).click()
    fb = page.locator('#tutor-panel [data-testid="mc-feedback"] [data-narration-id]')
    got = fb.get_attribute("data-narration-id")
    check(got == nid, f"Review feedback narration id is {got!r}; the option shown at position {position} is authored option {authored}, "
                      f"so the lesson's id is {nid!r}")
    page.evaluate("() => window.narration.settled()")
    check(fb.get_attribute("data-narr-ready") == "1", f"Review feedback {nid} was not wired to its baked clip (no word spans)")
    check(page.locator('#tutor-panel [data-testid="narration-bar"]').count() == 1, "Review feedback is narratable but there is no narration bar")
    # Questions and options stay un-narrated.
    bad = page.evaluate("""() => [...document.querySelectorAll('#tutor-panel .narr-w, #tutor-panel .narr-block')]
        .filter(el => !el.closest('#mc-feedback') || el.closest('.mc-prompt, .mc-option')).length""")
    check(bad == 0, f"{bad} narrated element(s) in Review outside the feedback")
    time.sleep(0.4)
    check(snap(page)["status"] == "idle", "Review feedback auto-played with autoplay off")
    review_bar(page, "play").click()
    s = wait_for(page, lambda s: s["status"] == "playing" and s["id"] == nid and s["shown"] is not None and s["time"] > 0.2,
                 "Review feedback to play on Listen with a highlighted word")
    check(s["shownId"] == nid, f"the highlight is on {s['shownId']!r}, not the Review feedback {nid!r}")
    seen = sample_sync(page, nid, 2.0, "review feedback")
    check(len(seen) >= 3, f"Review feedback highlight advanced over only {len(seen)} word(s): {seen}")
    # Autoplay on: the second question's feedback plays as soon as it appears.
    review_bar(page, "autoplay").click()
    check(review_bar(page, "autoplay").get_attribute("aria-pressed") == "true", "autoplay did not turn on")
    page.click("#tutor-mc-retry")
    s = wait_for(page, lambda s: s["status"] == "idle" and s["paused"], "audio to stop on the next question", timeout=2)
    other = "check" if stage == "retry" else "retry"
    oc = next(c for c in data["concepts"] if c["id"] == cid)[other]
    owrong = next(i for i, o in enumerate(oc["options"]) if not o.get("correct"))
    page.click(f'[data-testid="tutor-practice"] [data-option-index="{owrong}"]')
    nid2 = f"{SLUG}.{cid}.{other}.{owrong}.feedback"
    wait_for(page, lambda s: s["status"] == "playing" and s["id"] == nid2 and s["shown"] is not None, "the second question's feedback to auto-play")


def t_review_unbaked_feedback(page):
    """Data-driven: a feedback id without a clip in the manifest is left alone in Review (no bar, no spans)."""
    open_review(page, SLUG)
    page.wait_for_selector('[data-testid="tutor-practice-list"]')
    data = page.evaluate("slug => window.lessonData[slug]", SLUG)
    cid, stage, position, authored = review_pick_off_position(page, data)
    nid = f"{SLUG}.{cid}.{stage}.{authored}.feedback"

    def drop(route):
        resp = route.fetch()
        m = resp.json()
        del m["clips"][nid]
        route.fulfill(response=resp, body=json.dumps(m), content_type="application/json")
    page.route("**/narration/manifest.json", drop)
    open_review(page, SLUG)  # a fresh document, so the player loads the edited manifest
    page.wait_for_selector('[data-testid="tutor-practice-list"]')
    page.click(f'[data-lesson-practice="lesson:{cid}"]')
    check(page.locator('[data-testid="tutor-practice"]').get_attribute("data-mc-stage") == stage, "fixture: reopening the card changed its stage")
    page.click(f'[data-testid="tutor-practice"] [data-option-index="{authored}"]')
    page.evaluate("() => window.narration.settled()")
    fb = page.locator(f'#tutor-panel [data-narration-id="{nid}"]')
    check(fb.count() == 1, f"fixture: feedback {nid} not shown")
    check(fb.get_attribute("data-narr-ready") is None and fb.locator(".narr-w").count() == 0, "a feedback without a clip was wrapped")
    check(page.locator('#tutor-panel [data-testid="narration-bar"]').count() == 0, "a narration bar for a feedback with no clip")
    # Control (same page, same edited manifest): the second question's feedback HAS a clip, so it is wired.
    page.click("#tutor-mc-retry")
    other = "check" if stage == "retry" else "retry"
    oc = next(c for c in data["concepts"] if c["id"] == cid)[other]
    owrong = next(i for i, o in enumerate(oc["options"]) if not o.get("correct"))
    page.click(f'[data-testid="tutor-practice"] [data-option-index="{owrong}"]')
    page.evaluate("() => window.narration.settled()")
    nid2 = f"{SLUG}.{cid}.{other}.{owrong}.feedback"
    check(page.locator(f'#tutor-panel [data-narration-id="{nid2}"][data-narr-ready="1"]').count() == 1
          and page.locator('#tutor-panel [data-testid="narration-bar"]').count() == 1,
          f"control: {nid2} has a clip but was not wired (so 'left alone' above proves nothing)")


TESTS = [
    ("narr[play] highlight advances in step with audio.currentTime", t_play_highlight_advances),
    ("narr[speed] 1.25x / 1.5x change the clock and keep the highlight in sync", t_speed_keeps_sync),
    ("narr[seek] clicking a word plays from that word", t_click_word_seeks),
    ("narr[select] double-click / drag selects words (study chat) without starting narration", t_selecting_words_does_not_play),
    ("narr[autoplay] persists across reload and auto-starts the next screen", t_autoplay_persists_and_advances),
    ("narr[feedback] plays on tap (autoplay off) and on appearance (autoplay on)", t_feedback_narration),
    ("narr[scope][game-theory] questions/options never wrapped; every block wrapped; page text == narrated text", t_questions_never_narrated),
    ("narr[scope][neuroplasticity] questions/options never wrapped; every block wrapped; page text == narrated text", lambda page: t_questions_never_narrated(page, "neuroplasticity")),
    ("narr[stop] leaving the screen or closing the lesson stops audio", t_leaving_screen_stops),
    ("narr[missing] a block without a clip is left alone, others still play", t_missing_clip_graceful),
    ("narr[missing] no manifest: no controls, no errors", t_no_manifest_graceful),
    ("narr[a11y] keyboard play/pause/resume, reduced motion, plain spans", t_keyboard_and_motion),
    ("narr[resume] a resumed screen's narration plays with the highlight in sync", t_resumed_screen_plays),
    ("narr[review] Review feedback plays the lesson's clip for the AUTHORED option: tap, highlight, autoplay", t_review_feedback_narration),
    ("narr[review] Review feedback without a baked clip is left alone (manifest-driven)", t_review_unbaked_feedback),
]


def main():
    filters = [sys.argv[i + 1] for i, a in enumerate(sys.argv) if a == "-k" and i + 1 < len(sys.argv)]
    passed = failed = 0
    started = time.time()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        for name, fn in [t for t in TESTS if not filters or any(f in t[0] for f in filters)]:
            context = browser.new_context(viewport={"width": 1280, "height": 900})
            page = context.new_page()
            errors = []
            page.on("pageerror", lambda exc, errors=errors: errors.append(str(exc)))
            page.set_default_timeout(8000)
            t0 = time.time()
            try:
                fn(page)
                check(not errors, f"pageerror(s): {errors}")
                print(f"PASS {name} ({time.time() - t0:.1f}s)", flush=True)
                passed += 1
            except Exception as exc:  # noqa: BLE001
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
