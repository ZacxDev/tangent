#!/usr/bin/env python3
"""End-to-end tests for the study chat (Playwright, sync API).

Runs the REAL Go backend (server/, built here) in front of tests/fake_agent.py — a fake
`opencode serve` plus a fake STT service — and drives the app in Chromium. So these
tests cover the seam the unit tests cannot: what the browser sends is what the backend
assembles is what the agent receives, and what the agent streams is what the learner
sees. A second, plain static server checks the panel degrades when there is no backend.

Run on NixOS (tests/run.sh does this):
  nix-shell -p go "python3.withPackages(ps: [ps.playwright])" playwright-driver.browsers \
    --run 'python3 tests/e2e_chat.py'

Env: RH_SERVER_BIN  a prebuilt backend binary (default: go build ./server into a temp dir)
     RH_SHOTS_CLAIM  if set, a directory: screenshots of a claim with its chat open
Args: -k <substr>   only run tests whose name contains <substr> (repeatable)

Prints "PASS <name>" / "FAIL <name>: <message>" per test, then a summary; exit 1 on failure.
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
from rh_auth_helpers import TEST_JWT_SECRET, CHAT_TEST_USER, session_init_script, user_token  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
STT_TOKEN = "fake-stt-token-NEVER-IN-BROWSER"
SLUG = "game-theory"

# The lesson's stage names, written out here — NOT read from lesson-engine.js — so a
# label the app gets wrong cannot agree with itself.
STAGE = {"intro": "The scenario", "hook": "The situation", "explain": "How it works", "example": "Worked example",
         "activity": "Try it", "check": "Check your understanding", "transfer": "A new situation", "recap": "Recap"}
ALL_KINDS = set(STAGE)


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
        except Exception:  # noqa: BLE001
            time.sleep(0.1)
    raise RuntimeError(f"{url} did not come up")


def fake(path):
    with urllib.request.urlopen(f"http://127.0.0.1:{FAKE_OC}/__test/{path}", timeout=5) as r:
        return json.loads(r.read())


def norm(text):
    return re.sub(r"\s+", " ", text or "").strip()


# ---------------------------------------------------------------- page helpers

def open_topic(page, slug, base=None):
    """A topic opens straight into its lesson."""
    page.goto(f"{base or BASE}/?t={slug}#{slug}")
    page.wait_for_selector('[data-testid="lesson-screen"]')


def open_panel(page, history=True):
    if not page.locator("#rh-chat").is_visible():
        page.click("#rh-chat-launcher")
    page.wait_for_selector("#rh-chat", state="visible")
    if history:  # the topic's thread has been fetched and rendered
        page.wait_for_function("() => { const l = document.querySelector('#rh-chat-log'); return l.dataset.loaded && l.dataset.loaded === (window.studyContext() || {}).slug; }")


def context_label(page):
    return page.inner_text('[data-testid="chat-context-label"]')


def wait_label(page, expected, timeout=3):
    end = time.time() + timeout
    got = ""
    while time.time() < end:
        got = context_label(page)
        if got == f"Context: {expected}":
            return
        time.sleep(0.05)
    raise TestFailure(f"context label = {got!r}, want 'Context: {expected}'")


def screen_kind(page):
    return page.get_attribute('[data-testid="lesson-screen"]', "data-screen")


def screen_concept(page):
    return page.get_attribute('[data-testid="lesson-screen"]', "data-concept")


def lesson_data(page, slug):
    return page.evaluate("slug => window.lessonData && window.lessonData[slug]", slug)


def concept_index(data, cid):
    return next(i for i, c in enumerate(data["concepts"]) if c["id"] == cid)


def expected_label(page, data):
    kind = screen_kind(page)
    cid = screen_concept(page)
    if cid:
        ci = concept_index(data, cid)
        label = f"Idea {ci + 1} · {STAGE[kind]}"
        if kind == "example":
            total = len(data["concepts"][ci]["example"]["steps"])
            shown = page.locator('[data-testid="example-steps"] li').count()
            label += f", step {shown} of {total}"
        return label
    return {"transfer": "Apply it", "recap": "Finished"}.get(kind, "Start") + f" · {STAGE[kind]}"


def click_next(page):
    page.click("#lesson-next")


def complete_activity(page, data):
    concept = next(c for c in data["concepts"] if c["id"] == screen_concept(page))
    activity = concept["activity"]
    config = data["interactives"][activity["id"]]
    if config["type"] == "payoff-matrix" and activity.get("mode") == "play":
        for _ in config["opponentScript"]:
            page.click('[data-play-move="1"]')
    elif config["type"] == "payoff-matrix":
        n = len(config["moves"])
        for r in range(n):
            for c in range(n):
                page.click(f'[data-cell="{r},{c}"]')
                page.click('[data-deviation="row"]')
                page.click('[data-deviation="col"]')
    elif config["type"] == "pathway-lab":
        path = config["goals"][activity["goal"]]["done"]["path"]
        for _ in range(30):
            if page.locator('[data-testid="activity-done"]').count():
                break
            page.click(f'[data-practise="{path}"]')


def answer_right(page, pair):
    stage = page.get_attribute('[data-testid="mc"]', "data-mc-stage")
    mc = pair[stage]
    correct = next(i for i, o in enumerate(mc["options"]) if o.get("correct"))
    page.click(f'[data-option-index="{correct}"]')


def answer_wrong(page, pair):
    mc = pair["check"]
    wrong = next(i for i, o in enumerate(mc["options"]) if not o.get("correct"))
    page.click(f'[data-option-index="{wrong}"]')
    return mc["options"][wrong]


def send(page, question):
    before = page.locator('[data-testid="chat-user"]').count()
    page.fill("#rh-chat-input", question)
    page.click("#rh-chat-send")
    page.wait_for_function("n => document.querySelectorAll('[data-testid=chat-user]').length > n", arg=before)


def wait_done(page, timeout=15000):
    page.wait_for_function("() => document.querySelectorAll('.rh-msg-agent.is-live').length === 0 && !document.querySelector('#rh-chat-send').disabled", timeout=timeout)


def last_prompt():
    prompts = fake("prompts")
    check(prompts, "the fake agent received no prompt")
    return prompts[-1]


# ---------------------------------------------------------------- tests

def t_panel_on_every_screen_and_label_tracks(page):
    open_topic(page, SLUG)
    open_panel(page)
    check(context_label(page) == f"Context: Start · {STAGE['intro']}", f"a topic opens on its lesson intro, label = {context_label(page)!r}")
    data = lesson_data(page, SLUG)
    seen, labels = set(), []
    for _ in range(200):
        kind = screen_kind(page)
        expected = expected_label(page, data)
        wait_label(page, expected)
        labels.append(expected)
        if kind not in seen:
            # "Opens on this screen": collapse it and open it again from the launcher.
            page.focus("#rh-chat-input")
            page.keyboard.press("Escape")
            check(not page.locator("#rh-chat").is_visible(), f"{kind}: Escape did not collapse the panel")
            page.click("#rh-chat-launcher")
            check(page.locator("#rh-chat").is_visible(), f"{kind}: the panel did not open")
            wait_label(page, expected)
            seen.add(kind)
        if kind == "recap":
            break
        if kind == "example":
            while page.inner_text("#lesson-next").startswith("Next step"):
                click_next(page)
                wait_label(page, expected_label(page, data))  # step N of M moves with each reveal
                labels.append(expected_label(page, data))
            click_next(page)
        elif kind == "activity":
            complete_activity(page, data)
            click_next(page)
        elif kind == "check":
            answer_right(page, next(c for c in data["concepts"] if c["id"] == screen_concept(page)))
            click_next(page)
        elif kind == "transfer":
            answer_right(page, data["transfer"])
            click_next(page)
        else:
            if kind == "hook" and page.locator("[data-predict]").count():
                page.click('[data-predict="0"]')
            click_next(page)
    check(seen == ALL_KINDS, f"screen kinds visited {sorted(seen)}, want {sorted(ALL_KINDS)}")
    check(len(set(labels)) >= 12, f"the label should change as the learner moves; distinct labels: {len(set(labels))}")


def t_highlight_attaches_exact_text_and_context(page):
    open_topic(page, SLUG)
    data = lesson_data(page, SLUG)
    while screen_kind(page) != "explain":
        if screen_kind(page) == "hook" and page.locator("[data-predict]").count() and not page.locator('[data-testid="predict-reveal"]').count():
            page.click('[data-predict="0"]')
        click_next(page)
    # Narrated lessons wrap each word in a <span> once their timings load (narration-player.js); a range made
    # before that points into text nodes the wrap replaces. Select after the render has settled.
    page.evaluate("() => window.narration && window.narration.settled()")
    # An exact sub-range of a paragraph: characters 12..70 of its TEXT, whatever inline markup splits it
    # into text nodes (emphasis, and on narrated lessons one <span> per word for the read-along highlight).
    expected = page.evaluate("""() => {
      const p = document.querySelector('[data-testid="explain"] p');
      const at = offset => {
        const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
        for (let node = walker.nextNode(), seen = 0; node; seen += node.textContent.length, node = walker.nextNode())
          if (offset <= seen + node.textContent.length) return [node, offset - seen];
        throw new Error('paragraph shorter than ' + offset);
      };
      const range = document.createRange();
      range.setStart(...at(12)); range.setEnd(...at(70));
      const sel = getSelection(); sel.removeAllRanges(); sel.addRange(range);
      return sel.toString();
    }""")
    expected = norm(expected)
    page.wait_for_selector("#rh-ask-selection", state="visible")
    page.click("#rh-ask-selection")
    page.wait_for_selector("#rh-chat", state="visible")
    chip = page.inner_text("#rh-chat-quote-text")
    check(chip == f"“{expected}”", f"quote chip {chip!r} != selected {expected!r}")
    send(page, "What does this sentence mean for the two stations?")
    wait_done(page)
    p = last_prompt()
    check(f'<highlighted_text>\n"""\n{expected}\n"""\n</highlighted_text>' in p["text"], f"prompt lacks the exact highlight block:\n{p['text'][-800:]}")
    step = f"Idea 1 · {STAGE['explain']}"
    check(f"Current step: {step}\n" in p["text"], "prompt lacks the current step")
    check(p["metadata"]["rh"]["highlight"] == expected, f"metadata highlight {p['metadata']['rh']['highlight']!r}")
    explain = norm(page.inner_text('[data-testid="explain"]'))
    check(explain[:200] in norm(p["text"]), "prompt lacks the explain screen's text")
    check(page.locator('[data-testid="chat-user-quote"]').last.inner_text() == expected, "user bubble quote differs")
    check(page.locator('[data-testid="chat-asked-at"]').last.inner_text() == f"Asked at: {step}", "asked-at label wrong")
    # a real mouse selection too: triple-click selects the whole paragraph
    page.click("#rh-chat-close")
    para = page.locator('[data-testid="explain"] p').nth(1)
    para.click(click_count=3)
    page.wait_for_selector("#rh-ask-selection", state="visible")
    page.click("#rh-ask-selection")
    check(norm(page.inner_text("#rh-chat-quote-text")) == f"“{norm(para.inner_text())}”", "triple-click quote differs from the paragraph")
    page.click("#rh-chat-quote-remove")
    check(not page.locator("#rh-chat-quote").is_visible(), "the quote chip could not be removed")


def t_context_answers_and_step_reach_the_agent(page):
    open_topic(page, SLUG)
    data = lesson_data(page, SLUG)
    while screen_kind(page) != "check":
        kind = screen_kind(page)
        if kind == "activity":
            complete_activity(page, data)
        if kind == "hook" and page.locator("[data-predict]").count() and not page.locator('[data-testid="predict-reveal"]').count():
            page.click('[data-predict="0"]')
        click_next(page)
    concept = next(c for c in data["concepts"] if c["id"] == screen_concept(page))
    wrong = answer_wrong(page, concept)
    open_panel(page)
    send(page, "I picked wrong — what is the right answer?")
    wait_done(page)
    text = last_prompt()["text"]
    want = f'- {concept["title"]}: picked "{norm(wrong["text"])}" — incorrect (misconception: {norm(wrong["misconception"])})'
    check(want in text, f"prompt lacks the wrong answer line {want!r}")
    check(f"Current step: Idea 1 · {STAGE['check']}\n" in text, "prompt lacks the check step")
    check(f"Lesson: {data['title']}" in text and data["scenario"]["name"] in text, "prompt lacks lesson title/scenario")


def advance_to(page, data, want):
    """Step through the running lesson until the screen kind is `want` (answering right)."""
    for _ in range(120):
        kind = screen_kind(page)
        if kind == want:
            return
        if kind == "hook" and page.locator("[data-predict]").count() and not page.locator('[data-testid="predict-reveal"]').count():
            page.click('[data-predict="0"]')
        if kind == "check":
            answer_right(page, next(c for c in data["concepts"] if c["id"] == screen_concept(page)))
        elif kind == "transfer":
            answer_right(page, data["transfer"])
        elif kind == "activity":
            raise TestFailure("advance_to does not complete activities; stop before one")
        click_next(page)
    raise TestFailure(f"never reached a {want} screen")


def t_kit_activity_state_reaches_the_agent(page):
    slug = "compound-interest"
    open_topic(page, slug)
    data = lesson_data(page, slug)
    advance_to(page, data, "activity")
    concept = next(c for c in data["concepts"] if c["id"] == screen_concept(page))
    ci = concept_index(data, concept["id"])
    activity_id = concept["activity"]["id"]
    config = data["interactives"][activity_id]
    check(config["type"] == "simulator", f"expected the simulator kit, got {config['type']}")
    page.click('[data-testid="activity-simulator"] [data-kit-predict="1"]')
    for input_id, value in (("rate", 7.5), ("years", 30)):  # both differ from the defaults (5, 10)
        page.evaluate("""([id, v]) => { const el = document.querySelector(`[data-sim-input="${id}"]`);
            el.value = String(v); el.dispatchEvent(new Event('input', { bubbles: true })); }""", [input_id, value])
    balance = f"${round(1000 * 1.075 ** 30):,}"  # computed here, not read from the app: $8,755
    page.wait_for_function("b => document.querySelector('[data-kit-live]').textContent.includes(b)", arg=balance)
    open_panel(page)
    step = f"Idea {ci + 1} · {STAGE['activity']}"
    wait_label(page, step)
    send(page, "Why does the 30-year number jump so much?")
    wait_done(page)
    text = last_prompt()["text"]
    state_line = next((l for l in text.splitlines() if l.startswith("Activity state (JSON): ")), "")
    check(state_line, "prompt has no activity state")
    for want in (f'"activity":"{activity_id}"', '"type":"simulator"', '"predicted":1', '"rate":7.5', '"years":30', '"start":1000', '"complete":'):
        check(want in state_line, f"activity state lacks {want}: {state_line[:400]}")
    check(balance in state_line, f"activity readout lacks the computed balance {balance}")
    check(f"Current step: {step}\n" in text and "Screen kind: activity\n" in text, "prompt lacks the activity step")
    check(norm(config["prompt"]).replace("**", "")[:60] in norm(text), "prompt lacks the activity's own prompt text")


def t_context_after_resume(page):
    """Resume puts the learner back mid-example: the chat's step context must say exactly where."""
    open_topic(page, SLUG)
    data = lesson_data(page, SLUG)
    advance_to(page, data, "example")
    click_next(page)  # reveal step 2
    concept = data["concepts"][0]
    total = len(concept["example"]["steps"])
    check(page.locator('[data-testid="example-steps"] li').count() == 2, "could not reveal step 2 of the worked example")
    page.reload()
    page.wait_for_selector('[data-testid="lesson-screen"][data-screen="example"]')
    want = f"Idea 1 · {STAGE['example']}, step 2 of {total}"
    ctx = page.evaluate("window.studyContext()")
    check(ctx["stepLabel"] == want and ctx["screenKind"] == "example" and ctx["conceptIndex"] == 0, f"studyContext after a resume = {ctx['screenKind']!r} / {ctx['stepLabel']!r}, want {want!r}")
    open_panel(page)
    wait_label(page, want)
    send(page, "Where am I?")
    wait_done(page)
    text = last_prompt()["text"]
    check(f"Current step: {want}\n" in text, f"prompt after a resume lacks the step {want!r}")
    check(norm(concept["example"]["steps"][1]["text"])[:60] in norm(text), "prompt after a resume lacks the revealed step's text")


def t_highlight_on_report_overlay(page):
    """'Ask about this' works on the source report opened from the recap, with report context."""
    page.goto(f"{BASE}/?seed=1#home")
    page.evaluate("""() => localStorage.setItem('rabbit-hole-lessons-v1', JSON.stringify({ 'game-theory':
        { screen: 'recap', index: 0, updatedAt: Date.now(), completedAt: Date.now(), firstTry: null, state: null } }))""")
    open_topic(page, SLUG)
    page.click("#recap-report")
    page.wait_for_selector('[data-testid="report-body"] .guide-section[open] p')
    para = page.locator('[data-testid="report-body"] .guide-section[open] p').first
    para.click(click_count=3)
    page.wait_for_selector("#rh-ask-selection", state="visible")
    page.click("#rh-ask-selection")
    page.wait_for_selector("#rh-chat", state="visible")
    check(norm(page.inner_text("#rh-chat-quote-text")) == f"“{norm(para.inner_text())}”", "report: the quote chip differs from the selected paragraph")
    section = page.locator('[data-testid="report-body"] .guide-section[open] summary').first.inner_text().strip()
    send(page, "What does this paragraph claim?")
    wait_done(page)
    p = last_prompt()
    check("Screen kind: report\n" in p["text"], "prompt does not say the learner is reading the report")
    check(f"Current step: Source report · {section}\n" in p["text"], f"prompt lacks the report section step ({section!r})")
    check(p["metadata"]["rh"]["highlight"] == norm(para.inner_text()), "report: metadata highlight differs")


def t_streamed_answer_renders_incrementally(page):
    open_topic(page, SLUG)
    open_panel(page)
    send(page, "Give me the streamed answer please")
    lengths, activity = [], set()
    end = time.time() + 15
    while time.time() < end:
        live = page.locator(".rh-msg-agent.is-live").count()
        answer = page.locator('[data-testid="chat-answer"]').last.inner_text()
        activity.add(page.locator('[data-testid="chat-activity"]').last.inner_text())
        if not lengths or lengths[-1] != len(answer):
            lengths.append(len(answer))
        if not live:
            break
        time.sleep(0.08)
    partial = [n for n in lengths if 0 < n < lengths[-1]]
    check(len(partial) >= 3, f"answer did not render incrementally; lengths seen {lengths}")
    check("Searching the web: nash equilibrium stability" in activity, f"no web-search activity line; saw {activity}")
    check(any(a.startswith("Running Python: python3") for a in activity), f"no python activity line; saw {activity}")
    agent = page.locator('[data-testid="chat-agent"]').last
    check(agent.locator("strong", has_text="Short answer:").count() == 1, "markdown bold not rendered")
    link = agent.locator('[data-testid="chat-answer"] a')
    check(link.get_attribute("href") == "https://example.org/source-1" and link.get_attribute("target") == "_blank", "answer link wrong")
    check(agent.locator('[data-testid="chat-sources"] a').get_attribute("href") == "https://example.org/source-1", "sources list lacks the fetched page")


def t_stop_interrupts(page):
    open_topic(page, "neuroplasticity")
    open_panel(page)
    send(page, "Go SLOW on this one")
    page.wait_for_function("() => (document.querySelectorAll('[data-testid=chat-answer]')).length && [...document.querySelectorAll('[data-testid=chat-answer]')].pop().innerText.includes('slowly')")
    check(page.locator("#rh-chat-stop").is_visible(), "no Stop button during a run")
    before = len(fake("interrupts"))
    page.click("#rh-chat-stop")
    wait_done(page)
    interrupts = fake("interrupts")
    check(len(interrupts) == before + 1, f"Stop did not interrupt the agent ({before} -> {len(interrupts)})")
    note = page.locator(".rh-msg-note").last.inner_text()
    check(note == "Stopped.", f"note after stop = {note!r}")
    check(not page.locator("#rh-chat-stop").is_visible(), "Stop still shown after the run ended")


def t_mic_dictation_inserts_for_review(page):
    responses = []
    page.on("response", lambda r: responses.append(r) if "/api/" in r.url and "/api/stream" not in r.url else None)
    open_topic(page, SLUG)
    open_panel(page)
    page.wait_for_selector("#rh-chat-mic", state="visible")
    users_before = page.locator('[data-testid="chat-user"]').count()
    prompts_before = len(fake("prompts"))
    page.fill("#rh-chat-input", "Question start:")
    page.click("#rh-chat-mic")
    page.wait_for_function("() => document.querySelector('#rh-chat-mic').getAttribute('aria-pressed') === 'true'")
    time.sleep(1.2)
    page.click("#rh-chat-mic")
    page.wait_for_function("() => document.querySelector('#rh-chat-input').value.includes('dictated words here')")
    check(page.input_value("#rh-chat-input") == "Question start: dictated words here", f"input = {page.input_value('#rh-chat-input')!r}")
    time.sleep(0.5)
    check(page.locator('[data-testid="chat-user"]').count() == users_before and len(fake("prompts")) == prompts_before, "dictation auto-sent the message")
    call = fake("stt")[-1]
    check(call["authorized"] and call["hasFile"] and call["bytes"] > 500, f"STT upstream call {call}")
    for r in responses:
        try:
            body = r.text()
        except Exception:  # noqa: BLE001
            continue
        check(STT_TOKEN not in body, f"STT token leaked in {r.url}")
        check(all(STT_TOKEN not in v for v in r.headers.values()), f"STT token leaked in a header of {r.url}")
    check(STT_TOKEN not in page.content(), "STT token in the page")


def assert_inert(page, where):
    check(page.evaluate("() => window.__xss === undefined"), f"{where}: injected script ran (window.__xss={page.evaluate('() => window.__xss')})")
    answer = page.locator('[data-testid="chat-answer"]').last
    check(answer.locator("img, script, iframe").count() == 0, f"{where}: model HTML became elements")
    check(answer.locator('a[href^="javascript"]').count() == 0, f"{where}: a javascript: link was rendered")
    text = answer.inner_text()
    check('<img src=x onerror="window.__xss=1">' in text and "<script>" in text, f"{where}: the HTML should show as text, got {text!r}")


def t_xss_model_html_renders_inert(page):
    open_topic(page, "probability")
    open_panel(page)
    send(page, "XSS test please")
    wait_done(page)
    assert_inert(page, "live")
    open_topic(page, "probability")  # reload: the history path renders it too
    open_panel(page)
    page.wait_for_selector('[data-testid="chat-answer"]')
    assert_inert(page, "history")


def t_markdown_links_survive_emphasis_characters(page):
    open_topic(page, SLUG)
    got = page.evaluate("""() => {
      const html = window.rhChat.renderMarkdown('See [a *b* link](https://example.org/x/*y*/z) and **bold [x](https://example.org/p_q_r)** done');
      const doc = new DOMParser().parseFromString(`<div>${html}</div>`, 'text/html');
      return { hrefs: [...doc.querySelectorAll('a')].map(a => a.getAttribute('href')),
               texts: [...doc.querySelectorAll('a')].map(a => a.innerHTML),
               boldLinks: doc.querySelectorAll('strong a').length, html };
    }""")
    check(got["hrefs"] == ["https://example.org/x/*y*/z", "https://example.org/p_q_r"], f"link hrefs mangled by emphasis: {got['hrefs']} | {got['html']}")
    check(got["texts"][0] == "a <em>b</em> link", f"emphasis inside link text: {got['texts']}")
    check(got["boldLinks"] == 1, f"bold around a link: {got['html']}")


def t_history_is_per_topic(page):
    open_topic(page, "compound-interest")
    open_panel(page)
    send(page, "Unique question about compounding 4711")
    wait_done(page)
    open_topic(page, "opportunity-cost")
    open_panel(page)
    page.wait_for_selector('[data-testid="chat-empty"]')
    check("4711" not in page.inner_text("#rh-chat-log"), "another topic's question leaked into this thread")
    open_topic(page, "compound-interest")
    open_panel(page)
    page.wait_for_selector('[data-testid="chat-user"]')
    check("Unique question about compounding 4711" in page.inner_text("#rh-chat-log"), "history did not come back")
    check("Nash test" in page.inner_text("#rh-chat-log"), "the stored answer did not come back")


def t_panel_keys_do_not_trigger_app_shortcuts(page):
    open_topic(page, SLUG)
    open_panel(page)
    page.focus("#rh-chat-input")
    page.keyboard.type("Is 2/3 the share?")
    check(page.input_value("#rh-chat-input") == "Is 2/3 the share?", f"typing '/' was hijacked: {page.input_value('#rh-chat-input')!r}")
    check(page.evaluate("() => document.activeElement.id") == "rh-chat-input", "focus left the chat input")
    page.keyboard.press("Escape")
    check(not page.locator("#rh-chat").is_visible(), "Escape did not collapse the panel")
    check(page.locator("#topic-view").is_visible(), "Escape in the panel left the topic")
    check(page.evaluate("() => document.activeElement.id") == "rh-chat-launcher", "focus did not return to the launcher")


def t_narrow_bottom_sheet(page):
    page.set_viewport_size({"width": 390, "height": 844})
    open_topic(page, SLUG)
    open_panel(page)
    box = page.locator("#rh-chat").bounding_box()
    check(abs(box["y"] + box["height"] - 844) < 2 and box["y"] > 100 and box["width"] >= 389, f"not a bottom sheet: {box}")


MCP_TOKEN = "e2e-mcp-token-0123456789abcdef"


def mcp_call(name, args):
    """One tools/call on the backend's MCP listener (stateless Streamable HTTP, JSON responses)."""
    headers = {"Authorization": f"Bearer {MCP_TOKEN}", "Content-Type": "application/json",
               "Accept": "application/json, text/event-stream", "Mcp-Protocol-Version": "2025-11-25"}
    out = None
    for body in ({"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {"protocolVersion": "2025-11-25", "capabilities": {}, "clientInfo": {"name": "e2e", "version": "1"}}},
                 {"jsonrpc": "2.0", "id": 2, "method": "tools/call", "params": {"name": name, "arguments": args}}):
        req = urllib.request.Request(f"{MCP}/mcp", data=json.dumps(body).encode(), headers=headers, method="POST")
        with urllib.request.urlopen(req, timeout=60) as r:
            out = json.loads(r.read())
    return out["result"]


def study_context_block(text):
    m = re.search(r"<study_context>\n.*?</study_context>\n", text, re.S)
    check(m, f"no study_context block in:\n{text[:400]}")
    return m.group(0)


def t_ask_tutor_matches_the_in_app_ask_and_shows_in_the_sidebar(page):
    # The learner asks from idea 1's "How it works" screen in the app...
    open_topic(page, SLUG)
    data = lesson_data(page, SLUG)
    advance_to(page, data, "explain")
    check(screen_concept(page) == data["concepts"][0]["id"], "the first explain screen is not idea 1's")
    open_panel(page)
    send(page, "E2E-BROWSER-Q what does this mean?")
    wait_done(page)
    browser_prompt = last_prompt()
    # ...and an agent asks about the same concept through MCP ask_tutor.
    res = mcp_call("ask_tutor", {"topic": SLUG, "concept_id": data["concepts"][0]["id"], "question": "E2E-AGENT-Q why does it hold?"})
    check(not res.get("isError"), f"ask_tutor failed: {res}")
    body = json.loads(res["content"][0]["text"])
    agent_prompt = last_prompt()
    check(agent_prompt["id"] != browser_prompt["id"] and agent_prompt["session"] == browser_prompt["session"], "the agent's turn is not in the learner's own thread")
    check(body["status"] == "done" and body["turn_id"] == agent_prompt["id"] and "Nash test" in body["answer"], f"ask_tutor result {body}")
    check(body["sources"] == ["https://example.org/source-1"], f"ask_tutor sources {body['sources']}")
    # The study context is the one the app itself sent from that screen, byte for byte.
    b, a = study_context_block(browser_prompt["text"]), study_context_block(agent_prompt["text"])
    check(a == b, f"ask_tutor's study context differs from the app's.\n--- app\n{b}\n--- ask_tutor\n{a}")
    check(agent_prompt["metadata"]["rh"]["via"] == "agent" and "via" not in browser_prompt["metadata"]["rh"], "via metadata wrong")
    # The sidebar shows the agent's question, marked; the learner's own is not.
    page.reload()
    page.wait_for_selector('[data-testid="lesson-screen"]')
    open_panel(page)
    page.wait_for_function("() => [...document.querySelectorAll('[data-testid=chat-user]')].some(e => e.innerText.includes('E2E-AGENT-Q'))")
    bubbles = page.locator('[data-testid="chat-user"]')
    agent_bubble = bubbles.filter(has_text="E2E-AGENT-Q").last
    mine = bubbles.filter(has_text="E2E-BROWSER-Q").last
    check(agent_bubble.locator('[data-testid="chat-asked-by"]').inner_text() == "Asked by an agent on your behalf", "the agent's question is not marked")
    check(mine.locator('[data-testid="chat-asked-by"]').count() == 0, "the learner's own question is marked as an agent's")


SECTION = "amberstory"
with open(os.path.join(ROOT, "sections", SECTION, "claims.json"), encoding="utf-8") as _fh:
    CLAIMS = {c["id"]: c for c in json.load(_fh)["claims"]}


def open_claim(page, fragment):
    page.goto(f"{BASE}/?c={time.time_ns()}#{SECTION}/{fragment}")
    page.wait_for_selector("#section-view .claim")


def wait_thread(page, claim_id):
    page.wait_for_function("s => document.querySelector('#rh-chat-log').dataset.loaded === s && !document.querySelector('#rh-chat').hidden", arg=f"claim--{claim_id}")


def ask_about(page, claim_id):
    item = page.locator(f'.claim[data-claim="{claim_id}"]')
    if not item.evaluate("e => e.open"):
        item.locator("summary").click()
    item.locator(".claim-ask").click()
    wait_thread(page, claim_id)


def focused(page, element_id):
    page.wait_for_function("id => document.activeElement.id === id", arg=element_id)


def claim_shot(page, name):
    if os.environ.get("RH_SHOTS_CLAIM"):
        os.makedirs(os.environ["RH_SHOTS_CLAIM"], exist_ok=True)
        page.screenshot(path=os.path.join(os.environ["RH_SHOTS_CLAIM"], f"{name}.png"))


def t_claim_chat(page):
    open_claim(page, "iron-mail")
    check(not page.locator("#rh-chat-launcher").is_visible(), "a launcher with no thread behind it")
    ask_about(page, "iron-mail")
    focused(page, "rh-chat-input")
    check(page.text_content("#rh-chat-title") == CLAIMS["iron-mail"]["statement"], "the panel is not titled with the claim")
    wait_label(page, "Amberstory field notes · Disputed")
    check("about this claim yet" in page.inner_text('[data-testid="chat-empty"]'), page.inner_text("#rh-chat-log"))
    send(page, "CLAIM-Q-1 does it hold?")
    wait_done(page)
    claim_shot(page, "claim-chat-desktop")
    p = last_prompt()
    check("Claim id: iron-mail\n" in p["text"] and f"Statement: {CLAIMS['iron-mail']['statement']}\n" in p["text"] and "<study_context>" not in p["text"], f"wrong prompt:\n{p['text'][:600]}")
    check(page.locator('[data-testid="chat-asked-at"]').count() == 0, "a claim's question shows a lesson step")
    # Another claim is another thread; the first one's history comes back.
    ask_about(page, "copper-smelting")
    check(page.locator('[data-testid="chat-empty"]').count() == 1 and "CLAIM-Q-1" not in page.inner_text("#rh-chat-log"), "a claim's question leaked into another claim")
    wait_label(page, "Amberstory field notes · Supported")
    ask_about(page, "iron-mail")
    check("CLAIM-Q-1" in page.inner_text("#rh-chat-log") and "Nash test" in page.inner_text("#rh-chat-log"), "the claim's history did not come back")
    # Collapsed: the launcher names the claim's chat and reopens it.
    page.keyboard.press("Escape")
    focused(page, "rh-chat-launcher")
    check(page.inner_text("#rh-chat-launcher").strip().endswith("Ask about this claim"), page.inner_text("#rh-chat-launcher"))
    page.click("#rh-chat-launcher")
    # A lesson takes the panel over; going home closes it.
    page.click('#section-view [data-topic="everything-but-the-metal"]')
    page.wait_for_function("() => document.querySelector('#rh-chat-log').dataset.loaded === 'everything-but-the-metal'")
    check(page.text_content("#rh-chat-title") == "Everything but the metal" and "CLAIM-Q-1" not in page.inner_text("#rh-chat-log"), "the lesson shows the claim's chat")
    wait_label(page, f"Start · {STAGE['intro']}")
    page.click("#rh-chat-close")
    check(page.inner_text("#rh-chat-launcher").strip().endswith("Ask about this topic"), "the launcher still names the claim")
    open_claim(page, "iron-mail")
    ask_about(page, "iron-mail")
    page.click("#section-back")
    page.wait_for_selector("#rh-chat", state="hidden")
    check(not page.locator("#rh-chat-launcher").is_visible(), "home shows a chat launcher")


def t_claim_address(page):
    open_claim(page, "smelting-fuel/ask")
    wait_thread(page, "smelting-fuel")
    focused(page, "rh-chat-input")
    check(page.locator('[data-claim="smelting-fuel"]').evaluate("e => e.open"), "the claim is not open")
    page.evaluate(f"location.hash = '{SECTION}/iron-mail/ask'")
    wait_thread(page, "iron-mail")
    focused(page, "rh-chat-input")
    open_claim(page, "no-such-claim/ask")
    page.wait_for_function("() => document.querySelector('#rh-chat').dataset.available === 'true'")
    check(page.locator("#section-view").is_visible() and not page.locator("#rh-chat").is_visible() and not page.locator("#rh-chat-launcher").is_visible(), "an unknown claim must leave you on the section")


def t_claim_address_signed_out(page):
    """Signed out, the address opens the claim and asks to sign in; signing in goes on to the question box."""
    context = page.context.browser.new_context(viewport={"width": 1400, "height": 900})
    try:
        page = context.new_page()
        page.set_default_timeout(8000)
        page.route("**/auth/v1/health", lambda r: r.fulfill(json={"name": "GoTrue"}))
        page.route("**/auth/v1/token**", lambda r: r.fulfill(json={"access_token": user_token(CHAT_TEST_USER), "refresh_token": "x", "expires_in": 3600,
                                                                   "user": {"id": CHAT_TEST_USER, "email": "learner@example.test"}}))
        open_claim(page, "hay-balers/ask")
        page.click("#rh-chat-signin")
        check(page.text_content("#rh-chat-title") == CLAIMS["hay-balers"]["statement"], "signed out: the panel is not on the claim")
        page.fill("#rh-auth-email", "learner@example.test")
        page.fill("#rh-auth-password", "not-a-real-password")
        page.click('[data-testid="auth-submit"]')
        wait_thread(page, "hay-balers")
        focused(page, "rh-chat-input")
        check(page.locator('[data-claim="hay-balers"]').evaluate("e => e.open"), "signing in lost the claim")
    finally:
        context.close()


def select_in(page, start, end):
    page.evaluate("""([a, b]) => { const r = document.createRange(); r.setStart(document.querySelector(a), 0); const z = document.querySelector(b); r.setEnd(z, z.childNodes.length);
        const s = getSelection(); s.removeAllRanges(); s.addRange(r); }""", [start, end])


def t_claim_highlight(page):
    open_claim(page, "iron-mail")
    quote = '[data-claim="iron-mail"] .claim-sources q'
    want = norm(page.locator(quote).first.inner_text())
    select_in(page, quote, quote)
    page.wait_for_selector("#rh-ask-selection", state="visible")
    page.click("#rh-ask-selection")
    wait_thread(page, "iron-mail")
    check(norm(page.inner_text("#rh-chat-quote-text")).strip("“”") == want.strip("“”\""), f"quote chip {page.inner_text('#rh-chat-quote-text')!r}")
    send(page, "What does this passage show?")
    wait_done(page)
    p = last_prompt()
    check("Claim id: iron-mail\n" in p["text"] and want.strip("“”\"") in p["metadata"]["rh"]["highlight"], "the highlight did not reach the claim's thread")
    # A selection over two claims belongs to neither.
    select_in(page, '[data-claim="iron-mail"] .claim-review', '[data-claim="iron-mail"] + .claim .claim-statement')
    page.wait_for_selector("#rh-ask-selection", state="hidden")


def t_claim_chat_phone(page):
    page.set_viewport_size({"width": 390, "height": 844})
    for claim_id in ("iron-mail", None):  # None: the last claim on the page, with nothing below it to scroll into
        if claim_id is None:
            claim_id = page.locator(".claim").last.get_attribute("data-claim")
        open_claim(page, f"{claim_id}/ask")
        wait_thread(page, claim_id)
        time.sleep(0.2)
        line = page.locator(f'[data-claim="{claim_id}"] .claim-statement').bounding_box()
        sheet = page.locator("#rh-chat").bounding_box()
        bar = page.locator(".sidebar").bounding_box()
        check(line["y"] >= bar["y"] + bar["height"] - 1 and line["y"] + 20 <= sheet["y"], f"{claim_id}: the claim at {line} is hidden by the bar {bar} or the chat {sheet}")
        check(page.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth") <= 0, "the page scrolls sideways")
    if os.environ.get("RH_SHOTS_CLAIM"):
        for scheme, width, height, name in (("light", 390, 844, "phone"), ("dark", 390, 844, "phone-dark"), ("dark", 1400, 900, "desktop-dark")):
            page.emulate_media(color_scheme=scheme)
            page.set_viewport_size({"width": width, "height": height})
            open_claim(page, "iron-mail/ask")
            wait_thread(page, "iron-mail")
            time.sleep(0.5)
            claim_shot(page, f"claim-chat-{name}")


def post_chat(base, body):
    req = urllib.request.Request(f"{base}/api/chat", data=json.dumps(body).encode(), method="POST",
                                 headers={"Authorization": f"Bearer {user_token(CHAT_TEST_USER)}", "Content-Type": "application/json", "X-RH-Chat": "1"})
    try:
        with urllib.request.urlopen(req, timeout=10) as r:
            return r.status, r.read().decode()
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode()


def t_claim_chat_without_mcp(_page):
    """The chat reads the study index itself: MCP off changes nothing, a missing index refuses claims."""
    before = len(fake("prompts"))
    code, body = post_chat(NO_INDEX, {"slug": "claim--flax", "question": "Q"})
    check(code == 503 and "study index" in body and len(fake("prompts")) == before, f"without an index: {code} {body}")
    code, body = post_chat(NO_MCP, {"slug": "claim--flax", "question": "Q"})
    check(code == 202 and "Claim id: flax\n" in last_prompt()["text"], f"without MCP: {code} {body}")


def t_unavailable_without_backend(page):
    open_topic(page, SLUG, base=STATIC)
    check(page.locator("#rh-chat-launcher").is_visible(), "no chat launcher on a topic page")
    page.click("#rh-chat-launcher")
    page.wait_for_function("() => document.querySelector('#rh-chat').dataset.available === 'false'")
    check("Chat unavailable" in page.inner_text("#rh-chat-status"), "no 'unavailable' message")
    check(page.locator("#rh-chat-input").is_disabled(), "input enabled without a backend")
    page.click("#lesson-next")  # the rest of the app still works
    page.wait_for_function("() => document.querySelector('[data-testid=lesson-screen]').dataset.screen !== 'intro'")


TESTS = [
    ("panel opens on every lesson screen kind; context label tracks the screen", t_panel_on_every_screen_and_label_tracks),
    ("highlight -> Ask attaches the exact selected text, which reaches the agent", t_highlight_attaches_exact_text_and_context),
    ("answers + step + lesson reach the agent in the prompt", t_context_answers_and_step_reach_the_agent),
    ("kit activity (simulator) state + readout reach the agent", t_kit_activity_state_reaches_the_agent),
    ("streamed answer renders incrementally with activity line and sources", t_streamed_answer_renders_incrementally),
    ("Stop interrupts the run", t_stop_interrupts),
    ("mic: record -> STT -> inserted for review, token never in the browser", t_mic_dictation_inserts_for_review),
    ("XSS: model HTML renders inert (live and history)", t_xss_model_html_renders_inert),
    ("markdown: link hrefs survive emphasis characters", t_markdown_links_survive_emphasis_characters),
    ("history is per topic and survives a reload", t_history_is_per_topic),
    ("keys typed in the panel do not trigger the app's shortcuts", t_panel_keys_do_not_trigger_app_shortcuts),
    ("narrow screens get a bottom sheet", t_narrow_bottom_sheet),
    ("graceful 'unavailable' when served statically", t_unavailable_without_backend),
    ("resume: the step context is exact on a resumed lesson screen", t_context_after_resume),
    ("highlight -> Ask works on the source report overlay, with report context", t_highlight_on_report_overlay),
    ("claim: button, title, own thread, launcher; lessons and home leave it", t_claim_chat),
    ("claim: #section/claim/ask opens the chat on a cold load; unknown claims fall back", t_claim_address),
    ("claim: #section/claim/ask signed out, then signed in", t_claim_address_signed_out),
    ("claim: highlight -> Ask goes to that claim's thread", t_claim_highlight),
    ("claim: on a phone the claim stays above the chat sheet", t_claim_chat_phone),
    ("claim: the chat path has the claims with MCP off, and refuses without an index", t_claim_chat_without_mcp),
    ("MCP ask_tutor: same study context as the in-app Ask, lands in the thread marked as an agent's", t_ask_tutor_matches_the_in_app_ask_and_shows_in_the_sidebar),
]


def main():
    global BASE, STATIC, FAKE_OC, MCP, NO_MCP, NO_INDEX
    filters = [sys.argv[i + 1] for i, a in enumerate(sys.argv) if a == "-k" and i + 1 < len(sys.argv)]
    procs = []
    tmp = tempfile.mkdtemp(prefix="rh-chat-e2e-")
    try:
        FAKE_OC, fake_stt, app_port, static_port, mcp_port = free_port(), free_port(), free_port(), free_port(), free_port()
        # The MCP server (ask_tutor) reads the study index the image builds with tools/export-study.mjs.
        study_index = os.path.join(tmp, "study-index.json")
        subprocess.run(["node", os.path.join(ROOT, "tools/export-study.mjs"), "--out", study_index], check=True)
        procs.append(subprocess.Popen([sys.executable, os.path.join(ROOT, "tests/fake_agent.py"), str(FAKE_OC), str(fake_stt)],
                                      env=dict(os.environ, FAKE_GOTRUE_USERS=CHAT_TEST_USER)))
        binary = os.environ.get("RH_SERVER_BIN")
        if not binary:
            binary = os.path.join(tmp, "rh-server")
            subprocess.run(["go", "-C", os.path.join(ROOT, "server"), "build", "-o", binary, "."], check=True)
        env = dict(os.environ, LISTEN=f"127.0.0.1:{app_port}", STATIC_DIR=ROOT, OPENCODE_URL=f"http://127.0.0.1:{FAKE_OC}",
                   OPENCODE_SERVER_PASSWORD="fake-oc-password", STT_URL=f"http://127.0.0.1:{fake_stt}", STT_TOKEN=STT_TOKEN, TURN_DEADLINE="60s",
                   GOTRUE_JWT_SECRET=TEST_JWT_SECRET, CHAT_ALLOWED_USERS=CHAT_TEST_USER,
                   GOTRUE_URL=f"http://127.0.0.1:{fake_stt}",  # the fake's /admin/users (chat gate)
                   MCP_TOKEN=MCP_TOKEN, MCP_LISTEN=f"127.0.0.1:{mcp_port}", STUDY_INDEX=study_index, LEGACY_THREADS_USER=CHAT_TEST_USER)
        procs.append(subprocess.Popen([binary], env=env, stdout=open(os.path.join(tmp, "server.log"), "w"), stderr=subprocess.STDOUT))
        # Two more backends on the same agent: MCP off, and no study index.
        extra = []
        for index in (study_index, os.path.join(tmp, "absent.json")):
            extra.append(free_port())
            e = {k: v for k, v in env.items() if not k.startswith("MCP_")}
            procs.append(subprocess.Popen([binary], env=dict(e, LISTEN=f"127.0.0.1:{extra[-1]}", STUDY_INDEX=index), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL))
        NO_MCP, NO_INDEX = (f"http://127.0.0.1:{p}" for p in extra)
        procs.append(subprocess.Popen([sys.executable, "-m", "http.server", str(static_port), "--bind", "127.0.0.1", "--directory", ROOT],
                                      stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL))
        BASE, STATIC, MCP = f"http://127.0.0.1:{app_port}", f"http://127.0.0.1:{static_port}", f"http://127.0.0.1:{mcp_port}"
        wait_http(f"http://127.0.0.1:{FAKE_OC}/__test/prompts")
        wait_http(f"{STATIC}/index.html")
        for base in (BASE, NO_MCP, NO_INDEX):
            end = time.time() + 20
            while time.time() < end:  # health says chat once the backend's event stream is up
                try:
                    req = urllib.request.Request(f"{base}/api/health", headers={"Authorization": f"Bearer {user_token(CHAT_TEST_USER)}"})
                    with urllib.request.urlopen(req, timeout=1) as r:
                        if json.loads(r.read()).get("chat"):
                            break
                except Exception:  # noqa: BLE001
                    pass
                time.sleep(0.1)
            else:
                raise RuntimeError("backend never reported chat ready")

        passed = failed = 0
        with sync_playwright() as pw:
            browser = pw.chromium.launch(args=["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"])
            for name, fn in TESTS:
                if filters and not any(f in name for f in filters):
                    continue
                context = browser.new_context(viewport={"width": 1400, "height": 900})
                context.grant_permissions(["microphone"])
                # Signed in (every /api route needs a GoTrue token); e2e_accounts.py covers signing in.
                context.add_init_script(session_init_script())
                page = context.new_page()
                errors = []
                page.on("pageerror", lambda exc, errors=errors: errors.append(str(exc)))
                page.on("console", lambda msg, errors=errors: errors.append(msg.text) if msg.type == "error" and re.search(r"Content Security Policy|Refused to", msg.text) else None)
                page.set_default_timeout(8000)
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
        sys.exit(1 if failed else 0)
    finally:
        for p in procs:
            p.terminate()
        for p in procs:
            try:
                p.wait(timeout=5)
            except subprocess.TimeoutExpired:
                p.kill()


if __name__ == "__main__":
    main()
