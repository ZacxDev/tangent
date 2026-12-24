#!/usr/bin/env python3
"""End-to-end tests for the teach-first lessons (Playwright, sync API).

Run on NixOS (tests/run.sh does this for you):
  nix-shell -p "python3.withPackages(ps: [ps.playwright])" playwright-driver.browsers \
    --run 'python3 tests/e2e_lessons.py'

Env:
  RH_BASE_URL   site under test (default http://127.0.0.1:8766 — serve the repo there first)
  RH_SHOTS      screenshot dir (default /tmp/rh-teach-shots); RH_SHOTS_ALL=1 shoots every topic
Args:
  -k <substr>   only run tests whose name contains <substr> (repeatable)

Groups:
  topic[<slug>]   every topic: deep link opens the lesson itself, teach-before-check, wrong
                  answer -> own feedback -> blocked until the retry is right, full run -> transfer
                  -> recap, persisted first-try ratings, narration ids on every screen, spaced
                  review in Review mode
  kit[<type>]     each interactive type against tests/fixtures/kit-lesson.js (served in place of
                  lessons/probability.js) with hand-computed expectations
  pilot[...]      the pilots' bespoke widgets + keyboard/aria
  review[...]     Review mode (formerly Tutor): no free text, MC practice with the retry gate,
                  legacy progress

Prints one line per test: "PASS <name>" or "FAIL <name>: <message>", then a summary.
Exits 1 if any test fails.
"""
import json
import os
import re
import sys
import time
import traceback

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BASE = os.environ.get("RH_BASE_URL", "http://127.0.0.1:8766").rstrip("/")
SHOTS = os.environ.get("RH_SHOTS", "/tmp/rh-teach-shots")
SHOTS_ALL = os.environ.get("RH_SHOTS_ALL") == "1"
PILOTS = ["game-theory", "neuroplasticity"]
TUTOR_KEY = "rabbit-hole-field-guide-tutor-v1"
FIXTURE_SLUG = "probability"
FIXTURE_JS = os.path.join(ROOT, "tests", "fixtures", "kit-lesson.js")


class TestFailure(AssertionError):
    pass


def check(condition, message):
    if not condition:
        raise TestFailure(message)


def norm(text):
    """Normalise rendered text vs. data text: drop markdown and glossary [[display|key]] markers, collapse whitespace."""
    text = re.sub(r"\[\[([^\[\]|]+)(?:\|[a-z0-9-]+)?\]\]", r"\1", text or "")
    text = re.sub(r"\*\*|\*|`", "", text)
    text = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", text)
    return re.sub(r"\s+", " ", text).strip()


# ---------------------------------------------------------------- page helpers

def open_topic(page, slug):
    """Deep link: a topic opens straight into its lesson (no topic page in between)."""
    page.goto(f"{BASE}/?t={slug}#{slug}")
    page.wait_for_selector('[data-testid="lesson-screen"]')


LESSON_KEY = "rabbit-hole-lessons-v1"


def open_review(page, slug):
    """Review mode is reached from a lesson's recap ("Review this topic") or the home reminder.
    Seeds the lesson as sitting on its recap, opens it, and takes the recap's Review entry."""
    page.goto(f"{BASE}/?seed=1#home")
    page.evaluate("""([key, slug]) => {
        const all = JSON.parse(localStorage.getItem(key) || '{}');
        all[slug] = { screen: 'recap', index: 0, updatedAt: Date.now(), completedAt: null, firstTry: null, state: null };
        localStorage.setItem(key, JSON.stringify(all));
    }""", [LESSON_KEY, slug])
    open_topic(page, slug)
    check(page.get_attribute('[data-testid="lesson-screen"]', "data-screen") == "recap", f"{slug}: seeded lesson did not reopen on its recap")
    page.click("#recap-review")
    page.wait_for_selector("#tutor-panel:not([hidden])")
    check("Tutor" not in page.inner_text("#tutor-panel"), f"{slug}: the Review panel still says 'Tutor'")


def use_fixture(page):
    with open(FIXTURE_JS, encoding="utf-8") as handle:
        body = handle.read()
    page.route(f"**/lessons/{FIXTURE_SLUG}.js", lambda route: route.fulfill(status=200, content_type="text/javascript", body=body))


def lesson_data(page, slug):
    return page.evaluate("slug => window.lessonData && window.lessonData[slug]", slug)


def screen_kind(page):
    return page.get_attribute('[data-testid="lesson-screen"]', "data-screen")


def screen_concept(page):
    return page.get_attribute('[data-testid="lesson-screen"]', "data-concept")


def next_button(page):
    return page.locator("#lesson-next")


def click_next(page):
    nb = next_button(page)
    check(nb.is_enabled(), f"Next button unexpectedly disabled on screen '{screen_kind(page)}'")
    nb.click()


def start_lesson(page, slug):
    open_topic(page, slug)
    check(page.get_attribute('[data-testid="lesson-screen"]', "data-screen") == "intro", f"{slug}: the deep link did not open the lesson on its intro")
    return lesson_data(page, slug)


def concept_by_id(data, cid):
    return next(c for c in data["concepts"] if c["id"] == cid)


def complete_example(page):
    start = screen_kind(page)
    for _ in range(20):
        if screen_kind(page) != start:
            return
        click_next(page)
    raise TestFailure("worked example never advanced")


def set_range(page, input_id, value):
    page.evaluate("""([id, v]) => {
        const el = document.querySelector(`[data-sim-input="${id}"]`);
        el.value = String(v);
        el.dispatchEvent(new Event('input', { bubbles: true }));
    }""", [input_id, value])


def stepper_paths(config):
    """Every root-to-ending path as a list of choice indices (the graph is acyclic)."""
    paths = []

    def walk(node_id, path):
        node = config["nodes"][node_id]
        if not node.get("choices"):
            paths.append((node_id, path))
            return
        for i, choice in enumerate(node["choices"]):
            walk(choice["to"], path + [i])

    walk(config["start"], [])
    distinct, seen = [], set()
    for end, path in paths:
        if end not in seen:
            seen.add(end)
            distinct.append(path)
    return distinct


def complete_kit(page, config):
    kind = config["type"]
    root = f'[data-testid="activity-{kind}"]'
    if config.get("predict"):
        page.click(f'{root} [data-kit-predict="0"]')
    if kind == "simulator":
        goal = config["goal"]
        if "explore" in goal:
            done = 0
            for inp in config["inputs"]:
                steps = int(round((inp["max"] - inp["min"]) / inp["step"]))
                for k in range(steps + 1):
                    value = inp["min"] + k * inp["step"]
                    if abs(value - inp["value"]) < 1e-9:
                        continue
                    set_range(page, inp["id"], value)
                    done += 1
                    if done >= goal["explore"]:
                        break
                if done >= goal["explore"]:
                    break
        else:
            for input_id, value in config["solution"].items():
                set_range(page, input_id, value)
    elif kind == "sorter":
        for item in config["items"]:
            page.click(f'{root} [data-sort-bucket="{item["bucket"]}"]')
    elif kind == "stepper":
        for n, path in enumerate(stepper_paths(config)[: config.get("minEndings", 1)]):
            if n:
                page.click(f"{root} [data-step-restart]")
            for choice in path:
                page.click(f'{root} [data-step-choice="{choice}"]')
    elif kind == "compare":
        for scenario in config["scenarios"]:
            page.click(f'{root} [data-compare="{scenario["id"]}"]')
    elif kind == "sampler":
        biggest = max(config["batches"])
        for _ in range(config["target"] // biggest + 2):
            if page.locator('[data-testid="activity-done"]').count():
                break
            page.click(f'{root} [data-sample="{biggest}"]')
    else:
        raise TestFailure(f"no driver for kit type {kind}")


def complete_activity(page, data, shot=None):
    concept = concept_by_id(data, screen_concept(page))
    activity = concept["activity"]
    config = data["interactives"][activity["id"]]
    check(not next_button(page).is_enabled(), "activity: Next must be disabled until the activity is complete")
    if config["type"] == "payoff-matrix" and activity["mode"] == "play":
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
    else:
        complete_kit(page, config)
    check(page.locator('[data-testid="activity-done"]').count() == 1, f"activity ({config['type']}): completion message not shown")
    if shot:
        shot()
    click_next(page)


CORRECT_POSITIONS = []  # display position of the correct option, per check answered


def answer(page, pair, stage_policy):
    """Answer the current mastery check. stage_policy: 'right' or 'wrong-then-right'."""
    stage = page.get_attribute('[data-testid="mc"]', "data-mc-stage")
    mc = pair[stage]
    correct = next(i for i, o in enumerate(mc["options"]) if o.get("correct"))
    shown = page.eval_on_selector_all('[data-testid="mc"] [data-option-index]', "els => els.map(e => Number(e.dataset.optionIndex))")
    CORRECT_POSITIONS.append(shown.index(correct))
    wrong = next(i for i, o in enumerate(mc["options"]) if not o.get("correct"))
    if stage_policy == "wrong-then-right":
        page.click(f'[data-option-index="{wrong}"]')
        page.click("#mc-retry")
        retry = pair["retry"]
        page.click(f'[data-option-index="{next(i for i, o in enumerate(retry["options"]) if o.get("correct"))}"]')
    else:
        page.click(f'[data-option-index="{correct}"]')


def run_to(page, data, stop, policies=None, shots=None, on_screen=None):
    """Drive the lesson until stop(page) is true. policies: concept id -> answer policy.
    on_screen(kind, cid) runs on every screen state before acting (and after each example step)."""
    policies = policies or {}
    seen = []
    for _ in range(300):
        if stop(page):
            return seen
        kind = screen_kind(page)
        cid = screen_concept(page)
        seen.append((kind, cid))
        if on_screen:
            on_screen(kind, cid)
        shot_now = (lambda: shots(kind, cid)) if shots else (lambda: None)
        if kind not in ("activity", "check", "transfer", "example"):
            shot_now()
        if kind == "example":
            while next_button(page).inner_text().startswith("Next step"):
                click_next(page)
                if on_screen:
                    on_screen(kind, cid)
            shot_now()  # all steps revealed
            click_next(page)
        elif kind == "activity":
            complete_activity(page, data, shot=shot_now)
        elif kind == "check":
            answer(page, concept_by_id(data, cid), policies.get(cid, "right"))
            if on_screen:
                on_screen(kind, cid)
            shot_now()  # shot shows the feedback
            click_next(page)
        elif kind == "transfer":
            answer(page, data["transfer"], policies.get("transfer", "right"))
            if on_screen:
                on_screen(kind, cid)
            shot_now()
            click_next(page)
        elif kind == "recap":
            return seen
        else:
            if kind == "hook" and page.locator("[data-predict]").count():
                page.click('[data-predict="0"]')
                if on_screen:
                    on_screen(kind, cid)
            click_next(page)
    raise TestFailure("lesson did not reach the expected screen within 300 steps")


def tutor_state(page):
    return json.loads(page.evaluate(f"localStorage.getItem('{TUTOR_KEY}') || '{{}}'"))


# ---------------------------------------------------------------- narration

def narration_blocks(slug, data):
    """id -> authored text, derived from the scheme documented in lesson-data.js (independently of
    the renderer)."""
    blocks = {f"{slug}.intro.setup": data["scenario"]["setup"]}

    def mc_blocks(key, pair):
        for stage in ("check", "retry"):
            for i, option in enumerate(pair[stage]["options"]):
                blocks[f"{slug}.{key}.{stage}.{i}.feedback"] = option["feedback"]

    for c in data["concepts"]:
        cid = c["id"]
        blocks[f"{slug}.{cid}.hook"] = c["hook"]
        if c.get("predict"):
            blocks[f"{slug}.{cid}.predict.reveal"] = c["predict"]["reveal"]
        for n, paragraph in enumerate(c["explain"]):
            blocks[f"{slug}.{cid}.explain.{n}"] = paragraph
        if c.get("analogy"):
            blocks[f"{slug}.{cid}.analogy"] = c["analogy"]
        for n, step in enumerate(c["example"]["steps"]):
            blocks[f"{slug}.{cid}.example.{n}"] = step["text"]
        mc_blocks(cid, c)
        blocks[f"{slug}.{cid}.takeaway"] = c["takeaway"]
    blocks[f"{slug}.transfer.intro"] = data["transfer"]["intro"]
    mc_blocks("transfer", data["transfer"])
    blocks[f"{slug}.recap"] = data["recap"]
    return blocks


def narration_on_screen(page, slug, blocks, seen_ids):
    found = page.eval_on_selector_all('#lesson [data-narration-id]', "els => els.map(e => [e.dataset.narrationId, e.textContent])")
    ids = [i for i, _ in found]
    dupes = {i for i in ids if ids.count(i) > 1}
    check(not dupes, f"{slug}: duplicate narration ids on one screen: {sorted(dupes)}")
    for nid, text in found:
        check(nid in blocks, f"{slug}: narration id {nid!r} is not in the documented scheme")
        check(norm(text) == norm(blocks[nid]), f"{slug}: narration {nid} text differs from the authored block: {norm(text)[:70]!r}")
        check("**" not in text and "](" not in text, f"{slug}: narration {nid} still contains markdown")
        seen_ids.add(nid)


# ---------------------------------------------------------------- per-topic test

def t_topic_flow(page, slug):
    # 1) deep link: straight into the lesson, under the slim header, with no old topic page
    open_topic(page, slug)
    data = lesson_data(page, slug)
    title = page.evaluate("s => topics.find(t => t.slug === s).title", slug)
    check(page.locator("#lesson-topic-title").inner_text().strip() == title, f"{slug}: the lesson header does not name the topic")
    check(page.locator("#start-lesson, #start-visual-lesson, #visual-lesson, #mark-read, #start-tutor, .article-tools, .infographic-figure").count() == 0,
          f"{slug}: the old topic page (start button, tools row, infographic card, mark-read) is still there")
    check(page.locator("#report-panel").is_hidden() and page.locator(".guide-section").count() == 0, f"{slug}: the report is on the page")
    check(data is not None, f"{slug}: window.lessonData has no lesson")
    check(screen_kind(page) == "intro", f"{slug}: lesson should open on the scenario intro, got '{screen_kind(page)}'")
    check(norm(data["scenario"]["setup"])[:60] in norm(page.locator('[data-testid="lesson-screen"]').inner_text()),
          f"{slug}: intro does not show the running scenario")
    blocks = narration_blocks(slug, data)
    seen_ids = set()
    on_screen = lambda kind, cid: (narration_on_screen(page, slug, blocks, seen_ids),
                                   check(kind in ("check", "transfer") or page.locator('[data-testid="mc"]').count() == 0,
                                         f"{slug}: a check is visible on the '{kind}' screen"))

    shot_dir = SHOTS if (SHOTS_ALL or slug in PILOTS) else None
    shots = None
    if shot_dir:
        os.makedirs(shot_dir, exist_ok=True)
        taken = {"n": 0, "seen": set()}

        def shots(kind, cid):
            if (kind, cid) in taken["seen"]:
                return
            taken["seen"].add((kind, cid))
            taken["n"] += 1
            page.locator("#lesson").screenshot(path=f"{shot_dir}/{slug}-{taken['n']:02d}-{kind}{'-' + cid if cid else ''}.png")

    # 2) teach-before-check up to the first check
    seen_first = run_to(page, data, lambda p: screen_kind(p) == "check", on_screen=on_screen, shots=shots)
    kinds = [k for k, _ in seen_first]
    first_cid = screen_concept(page)
    check(first_cid == data["concepts"][0]["id"], f"{slug}: first check is not for the first concept")
    check("hook" in kinds and "explain" in kinds and "example" in kinds and kinds.index("hook") < kinds.index("explain") < kinds.index("example"),
          f"check visible before explanation: {slug} screens before the first check were {kinds}")

    # 3) wrong answer -> its own feedback -> blocked -> different retry -> blocked until right
    concept = concept_by_id(data, first_cid)
    first = concept["check"]
    wrong_i = next(i for i, o in enumerate(first["options"]) if not o.get("correct"))
    wrong = first["options"][wrong_i]
    page.click(f'[data-option-index="{wrong_i}"]')
    fb = norm(page.locator('[data-testid="mc-feedback"]').inner_text())
    check(norm(wrong["feedback"])[:80] in fb, f"{slug}: wrong option's own feedback not shown (got: {fb[:120]!r})")
    check(norm(wrong["misconception"]).lower() in fb.lower(), f"{slug}: misconception name not shown in feedback")
    fb_id = page.get_attribute('[data-testid="mc-feedback"] [data-narration-id]', "data-narration-id")
    check(fb_id == f"{slug}.{first_cid}.check.{wrong_i}.feedback", f"{slug}: feedback narration id is {fb_id!r}, expected the authored option index")
    narration_on_screen(page, slug, blocks, seen_ids)
    check(not next_button(page).is_enabled(), f"wrong answer advanced: {slug} Next is enabled after a wrong first answer")
    others = [i for i in range(len(first["options"])) if i != wrong_i]
    check(all(page.locator(f'[data-option-index="{i}"]').is_disabled() for i in others),
          f"{slug}: first check must lock after one pick (no guessing through options)")
    page.click("#mc-retry")
    prompt = norm(page.locator('[data-testid="mc-prompt"]').inner_text())
    check(prompt == norm(concept["retry"]["prompt"]), f"{slug}: retry did not show the retry question (got {prompt[:80]!r})")
    check(prompt != norm(first["prompt"]), f"{slug}: retry question must differ from the first")
    check(not next_button(page).is_enabled(), f"wrong answer advanced: {slug} Next enabled on the retry before answering")
    retry = concept["retry"]
    rwrong_i = next(i for i, o in enumerate(retry["options"]) if not o.get("correct"))
    page.click(f'[data-option-index="{rwrong_i}"]')
    check(norm(retry["options"][rwrong_i]["feedback"])[:80] in norm(page.locator('[data-testid="mc-feedback"]').inner_text()),
          f"{slug}: retry wrong option's feedback not shown")
    check(not next_button(page).is_enabled(), f"wrong answer advanced: {slug} Next enabled after a wrong retry answer")
    page.click(f'[data-option-index="{next(i for i, o in enumerate(retry["options"]) if o.get("correct"))}"]')
    narration_on_screen(page, slug, blocks, seen_ids)
    check(next_button(page).is_enabled(), f"{slug}: Next still disabled after answering the retry correctly")
    click_next(page)
    check(not (screen_kind(page) == "check" and screen_concept(page) == first_cid), f"{slug}: did not advance after the retry")

    # 4) the rest of the lesson, a miss on the transfer too
    CORRECT_POSITIONS.clear()
    seen = run_to(page, data, lambda p: screen_kind(p) == "recap", {"transfer": "wrong-then-right"}, on_screen=on_screen, shots=shots)
    kinds = [k for k, _ in seen]
    for c in data["concepts"][1:]:
        before = [k for k, cid in seen[: seen.index(("check", c["id"]))] if cid == c["id"]]
        check(before.index("hook") < before.index("explain") < before.index("example"),
              f"check visible before explanation: {slug}/{c['id']} saw {before} before its check")
    activities = [cid for k, cid in seen_first + seen if k == "activity"]
    check(activities, f"{slug}: no hands-on activity was reached")
    check("transfer" in kinds, f"{slug}: transfer never reached")
    recap = norm(page.locator('[data-testid="recap"]').inner_text())
    check(norm(data["recap"])[:60] in recap, f"{slug}: recap sentence not shown")
    narration_on_screen(page, slug, blocks, seen_ids)
    if shots:
        shots("recap", None)
    expected_seen = {nid for nid in blocks if ".feedback" not in nid}
    missing = sorted(expected_seen - seen_ids)
    check(not missing, f"{slug}: narratable blocks never rendered with their id: {missing[:5]}")

    # 5) first-try outcomes persisted for spaced review
    state = tutor_state(page).get(slug, {}).get("checks", {})
    expected = {f"lesson:{c['id']}": "clear" for c in data["concepts"]}
    expected[f"lesson:{first_cid}"] = "revisit"
    expected["lesson:transfer"] = "revisit"
    got = {k: v["rating"] for k, v in state.items() if k.startswith("lesson:")}
    check(got == expected, f"progress persisted wrong: expected {expected}, got {got}")

    # 6) nothing due yet; then make it due -> reminder -> Tutor shows a lesson MC from this topic
    page.goto(f"{BASE}/?home=1#home")
    page.wait_for_selector("#home-view")
    check(page.locator("#review-reminder").is_hidden(), f"{slug}: review reminder shown before anything is due")
    page.evaluate("""([key, slug]) => {
        const s = JSON.parse(localStorage.getItem(key));
        for (const [k, v] of Object.entries(s[slug].checks)) if (k.startsWith('lesson:')) v.dueAt = Date.now() - 1000;
        localStorage.setItem(key, JSON.stringify(s));
    }""", [TUTOR_KEY, slug])
    page.reload()
    page.wait_for_selector("#home-view")
    check(page.locator("#review-reminder").is_visible(), f"{slug}: review reminder not shown after checks became due")
    check("1 topic" in page.locator("#review-reminder-copy").inner_text(), f"{slug}: reminder copy does not count the topic")
    check("review" in page.locator("#review-reminder-copy").inner_text(), f"{slug}: the reminder does not say how many reviews are due")
    page.click("#review-due-button")
    page.wait_for_selector('[data-testid="lesson-review"]')
    check(page.locator("#tutor-panel textarea").count() == 0, f"{slug}: Review mode still asks for free text")
    prompt = norm(page.locator("#review-prompt").inner_text())
    pairs = list(data["concepts"]) + [data["transfer"]]
    match = next(((p, w) for p in pairs for w in ("check", "retry") if norm(p[w]["prompt"]) == prompt), None)
    check(match is not None, f"{slug}: review prompt is not one of the lesson's MC checks: {prompt[:80]!r}")
    mc = match[0][match[1]]
    ci = next(i for i, o in enumerate(mc["options"]) if o.get("correct"))
    page.click(f'[data-testid="lesson-review"] [data-option-index="{ci}"]')
    check("Correct" in page.locator('[data-testid="lesson-review"] [data-testid="mc-feedback"]').inner_text(), f"{slug}: review feedback missing")
    after = tutor_state(page)[slug]["checks"]
    check(sum(1 for k, v in after.items() if k.startswith("lesson:") and v["dueAt"] > time.time() * 1000) == 1,
          f"{slug}: answering a review did not reschedule exactly that check")


# ---------------------------------------------------------------- kit tests (fixture)

def goto_fixture_activity(page, cid):
    use_fixture(page)
    data = start_lesson(page, FIXTURE_SLUG)
    check(data["title"] == "Kit fixture", "fixture lesson was not served in place of the real one")
    run_to(page, data, lambda p: screen_kind(p) == "activity" and screen_concept(p) == cid)
    check(not next_button(page).is_enabled(), f"kit {cid}: can continue before doing the activity")
    return data


def sim_out(page, oid):
    return page.locator(f'[data-testid="sim-out-{oid}"] strong').inner_text()


def t_kit_simulator(page, _slug):
    goto_fixture_activity(page, "fx-sim")
    check(page.locator('[data-sim-input="rate"]').is_disabled(), "simulator: controls usable before the guess")
    page.click('[data-kit-predict="1"]')
    check(page.locator('[data-sim-input="rate"]').is_enabled(), "simulator: controls still locked after the guess")
    check(sim_out(page, "final") == "$1,000", f"simulator: start output wrong: {sim_out(page, 'final')}")
    set_range(page, "rate", 7)
    # 1000 * 1.07^10 = 1967.15 (computed by hand, not by the app)
    check(sim_out(page, "final") == "$1,967", f"simulator: 7% for 10 years should read $1,967, got {sim_out(page, 'final')}")
    check(sim_out(page, "growth") == "1.97×", f"simulator: growth multiple wrong: {sim_out(page, 'growth')}")
    check(page.locator('[data-testid="sim-in-rate"]').inner_text().startswith("7"), "simulator: input readout did not update")
    check(page.locator('[data-testid="sim-chart"] .kit-chart-bar').count() == 11, "simulator: chart should show 11 bars for years 0–10")
    check(page.locator('[data-testid="sim-out-series"]').count() == 0, "simulator: the chart's series is also rendered as a number row")
    check(page.locator('[data-testid="activity-done"]').count() == 0 and not next_button(page).is_enabled(), "simulator: goal reported met below $2,000")
    set_range(page, "rate", 8)
    check(sim_out(page, "final") == "$2,159", f"simulator: 8% for 10 years should read $2,159, got {sim_out(page, 'final')}")
    check(page.locator('[data-testid="activity-done"]').count() == 1, "simulator: goal met but no completion message")
    check("You guessed: High" in page.locator('[data-testid="activity-done"]').inner_text(), "simulator: the learner's guess is not echoed")
    check(next_button(page).is_enabled(), "simulator: cannot continue after meeting the goal")
    set_range(page, "years", 0)
    check(sim_out(page, "final") == "$1,000" and page.locator('[data-testid="sim-chart"] .kit-chart-bar').count() == 1, "simulator: years slider not applied")
    check(next_button(page).is_enabled(), "simulator: moving past the goal afterwards re-locked Continue")


def chart_geometry(page):
    """Each bar's declared % geometry plus its rendered box, and the zero line / plot boxes, in one read."""
    return page.evaluate("""() => {
        const chart = document.querySelector('[data-testid="sim-chart"]');
        const plot = chart.querySelector('.kit-chart-bars').getBoundingClientRect();
        const zero = chart.querySelector('[data-testid="sim-chart-zero"]').getBoundingClientRect();
        return {
            plot: { top: plot.top, height: plot.height }, zeroY: zero.top,
            label: chart.querySelector('.kit-chart-bars').getAttribute('aria-label'),
            ticks: Object.fromEntries([...chart.querySelectorAll('[data-tick]')].map(t => [t.dataset.tick, t.textContent])),
            bars: [...chart.querySelectorAll('.kit-chart-bar')].map(b => {
                const r = b.getBoundingClientRect();
                return { value: Number(b.dataset.value), dir: b.dataset.dir, cls: b.className, top: parseFloat(b.style.top), height: parseFloat(b.style.height),
                         boxTop: r.top, boxBottom: r.bottom, boxHeight: r.height, bg: getComputedStyle(b).backgroundImage };
            }),
        };
    }""")


def check_bars(page, want, zero_pct, label):
    """want = [(value, 'up'|'down', top %, height %)], all hand-computed from lo = min(0, …), hi = max(0, …)."""
    g = chart_geometry(page)
    check(len(g["bars"]) == len(want), f"{label}: {len(g['bars'])} bars, want {len(want)}")
    zero_y = g["plot"]["top"] + g["plot"]["height"] * zero_pct / 100
    check(abs(g["zeroY"] - zero_y) <= 1.5, f"{label}: zero line at y={g['zeroY']:.1f}, want {zero_y:.1f} ({zero_pct}% down the plot)")
    for i, ((value, direction, top, height), bar) in enumerate(zip(want, g["bars"])):
        name = f"{label}: bar {i} ({value})"
        check(bar["value"] == value, f"{name}: bar carries value {bar['value']}")
        check(bar["dir"] == direction, f"{name}: drawn {bar['dir']}, want {direction}")
        check(abs(bar["top"] - top) < 1e-6 and abs(bar["height"] - height) < 1e-6,
              f"{name}: top/height {bar['top']}%/{bar['height']}%, want {top}%/{height}%")
        px = g["plot"]["height"] * height / 100
        if height == 0:
            continue
        check(abs(bar["boxHeight"] - px) <= 1.5, f"{name}: rendered {bar['boxHeight']:.1f}px tall, want {px:.1f}px")
        if direction == "down":
            check(abs(bar["boxTop"] - zero_y) <= 1.5 and bar["boxBottom"] > zero_y + 1,
                  f"{name}: a negative bar must hang BELOW the zero line (box {bar['boxTop']:.1f}–{bar['boxBottom']:.1f}, zero at {zero_y:.1f})")
        else:
            check(abs(bar["boxBottom"] - zero_y) <= 1.5 and bar["boxTop"] < zero_y - 1,
                  f"{name}: a positive bar must rise ABOVE the zero line (box {bar['boxTop']:.1f}–{bar['boxBottom']:.1f}, zero at {zero_y:.1f})")
    return g


def t_kit_signed_chart(page, _slug):
    """Mixed-sign series [2, −1, 0, −3, 0.5]: lo −3, hi 2, span 5, so zero sits 40% down the plot."""
    goto_fixture_activity(page, "fx-signed")
    g = check_bars(page, [(2, "up", 0, 40), (-1, "down", 40, 20), (0, "up", 40, 0), (-3, "down", 40, 60), (0.5, "up", 30, 10)], 40, "signed")
    check(g["ticks"] == {"max": "2.0", "zero": "0.0", "min": "−3.0"}, f"signed: axis labels {g['ticks']}, want max 2.0 / zero 0.0 / min −3.0")
    want_label = "Change at each step: A: 2.0, B: −1.0, C: 0.0, D: −3.0, E: 0.5. Scale from −3.0 to 2.0; bars below the zero line are negative."
    check(g["label"] == want_label, f"signed: text alternative is {g['label']!r}")
    neg = [b for b in g["bars"] if b["dir"] == "down"]
    pos = [b for b in g["bars"] if b["dir"] == "up"]
    # light-theme tokens: --rh-chart-5 #7d4a78, --rh-chart-3 #2f6a94 (negative); --rh-chart-2 #5a7442 (positive)
    check(all("is-neg" in b["cls"] and "rgb(125, 74, 120)" in b["bg"] and "rgb(47, 106, 148)" in b["bg"] for b in neg),
          f"signed: negative bars not drawn in the negative series colours: {[b['bg'] for b in neg]}")
    check(all("is-pos" in b["cls"] and "rgb(90, 116, 66)" in b["bg"] for b in pos), f"signed: positive bars lost their colour: {[b['bg'] for b in pos]}")
    # All-positive after shifting by 3: [5, 2, 3, 0, 3.5], lo 0, hi 5, zero at the bottom; no 'negative' wording.
    set_range(page, "shift", 3)
    g = check_bars(page, [(5, "up", 0, 100), (2, "up", 60, 40), (3, "up", 40, 60), (0, "up", 100, 0), (3.5, "up", 30, 70)], 100, "shifted")
    check(g["ticks"] == {"max": "5.0", "zero": "0.0"}, f"shifted: axis labels {g['ticks']}, want max 5.0 / zero 0.0")
    check("negative" not in g["label"], f"shifted: all-positive chart still describes negative bars: {g['label']!r}")


def t_kit_sorter(page, _slug):
    goto_fixture_activity(page, "fx-sort")
    check(page.get_attribute('[data-testid="sort-current"]', "data-item") == "apple", "sorter: first item should be Apple")
    page.click('[data-sort-bucket="veg"]')
    fb = page.locator('[data-testid="sort-feedback"]').inner_text()
    check("Not “Vegetable”" in fb and "Apples grow from flowers." in fb, f"sorter: wrong-bucket feedback wrong: {fb!r}")
    check(page.get_attribute('[data-testid="sort-current"]', "data-item") == "apple", "sorter: a wrongly sorted item was accepted")
    check(page.locator('[data-sorted]').count() == 0, "sorter: wrong pick placed an item in a bucket")
    page.click('[data-sort-bucket="fruit"]')
    check("is right" in page.locator('[data-testid="sort-feedback"]').inner_text(), "sorter: right pick not confirmed")
    check(page.locator('[data-testid="bucket-fruit"] [data-sorted="apple"]').count() == 1, "sorter: Apple not shown in Fruit")
    check(not next_button(page).is_enabled(), "sorter: can continue with items left")
    page.click('[data-sort-bucket="veg"]')
    page.click('[data-sort-bucket="fruit"]')
    check(page.locator('[data-testid="activity-done"]').count() == 1 and next_button(page).is_enabled(), "sorter: not complete after all items placed")
    check(page.locator('[data-testid="bucket-veg"] [data-sorted]').count() == 1 and page.locator('[data-testid="bucket-fruit"] [data-sorted]').count() == 2,
          "sorter: final buckets wrong")


def t_kit_stepper(page, _slug):
    goto_fixture_activity(page, "fx-step")
    page.click('[data-step-choice="0"]')
    check(page.get_attribute('[data-testid="step-node"]', "data-node") == "left", "stepper: choice did not move to its node")
    check("1 of 2" in page.locator('[data-testid="step-count"]').inner_text(), "stepper: ending not counted")
    check(not next_button(page).is_enabled(), "stepper: complete after 1 of 2 endings")
    page.click("[data-step-restart]")
    page.click('[data-step-choice="0"]')
    check("1 of 2" in page.locator('[data-testid="step-count"]').inner_text() and not next_button(page).is_enabled(),
          "stepper: reaching the same ending twice counted as two")
    page.click("[data-step-restart]")
    check(page.get_attribute('[data-testid="step-node"]', "data-node") == "root", "stepper: restart did not return to start")
    page.click('[data-step-choice="1"]')
    check(page.locator('[data-testid="step-trail"] li').count() == 1, "stepper: trail does not show the path so far")
    page.click('[data-step-choice="0"]')
    check(page.get_attribute('[data-testid="step-node"]', "data-node") == "far", "stepper: second path wrong")
    check(page.locator('[data-testid="activity-done"]').count() == 1 and next_button(page).is_enabled(), "stepper: not complete after 2 distinct endings")


def t_kit_compare(page, _slug):
    goto_fixture_activity(page, "fx-compare")
    page.click('[data-compare="a"]')
    check(page.get_attribute('[data-testid="compare-facts"]', "data-scenario") == "a", "compare: scenario A not shown")
    check(page.locator('[data-compare="a"]').get_attribute("aria-pressed") == "true", "compare: toggle state not exposed")
    check(not next_button(page).is_enabled(), "compare: complete after viewing one scenario")
    page.click('[data-compare="b"]')
    check(page.locator('[data-testid="activity-done"]').count() == 1 and next_button(page).is_enabled(), "compare: not complete after viewing both")
    rows = page.locator('[data-testid="compare-table"] tr.is-different')
    check(rows.count() == 1 and rows.first.get_attribute("data-fact") == "size", "compare: only the Size row should be flagged as changing")
    check("Small" in page.locator('[data-testid="compare-table"]').inner_text(), "compare: scenario B values missing")


def sampler_counts(page):
    return [int(page.get_attribute(f'[data-testid="sample-row-{i}"]', "data-count")) for i in range(2)]


def t_kit_sampler(page, _slug):
    goto_fixture_activity(page, "fx-sample")
    page.click('[data-sample="10"]')
    check(sum(sampler_counts(page)) == 10, f"sampler: 10 rolls recorded as {sampler_counts(page)}")
    check(not next_button(page).is_enabled(), "sampler: complete before the target")
    page.click('[data-sample="1000"]')
    counts = sampler_counts(page)
    check(sum(counts) == 1010, f"sampler: totals wrong {counts}")
    share = counts[1] / sum(counts)
    # weights 1:3 -> 'Not one' expected 75%
    check(0.70 <= share <= 0.80, f"sampler: weights ignored — 'Not one' share {share:.3f}, expected about 0.75")
    check(page.locator('[data-testid="activity-done"]').count() == 1 and next_button(page).is_enabled(), "sampler: not complete after the target")
    first_run = counts
    page.goto(f"{BASE}/?again=1#home")
    # A topic now RESUMES where it was left: clear the saved place so this is a fresh run of the lesson.
    page.evaluate("localStorage.removeItem('rabbit-hole-lessons-v1')")
    goto_fixture_activity(page, "fx-sample")
    page.click('[data-sample="10"]')
    page.click('[data-sample="1000"]')
    check(sampler_counts(page) == first_run, "sampler: same seed gave a different run (not reproducible)")


def t_kit_tit_for_tat(page, _slug):
    goto_fixture_activity(page, "fx-tft")
    # learner: Keep, Share, Keep, Keep; tit-for-tat Sam: Share (opening), then copies -> Keep, Share, Keep
    expected_them = ["Share", "Keep", "Share", "Keep"]
    you_total = them_total = 0
    pay = {("Keep", "Share"): (5, 0), ("Share", "Keep"): (0, 5), ("Keep", "Keep"): (1, 1), ("Share", "Share"): (3, 3)}
    for rnd, (move, them) in enumerate(zip([1, 0, 1, 1], expected_them)):
        page.click(f'[data-play-move="{move}"]')
        line = page.locator('[data-testid="play-result"]').inner_text()
        mine = ["Share", "Keep"][move]
        check(f"Sam chose {them}" in line, f"tit-for-tat: round {rnd + 1} Sam should play {them}: {line!r}")
        a, b = pay[(mine, them)]
        you_total += a
        them_total += b
    totals = (page.locator('[data-testid="total-you"]').inner_text(), page.locator('[data-testid="total-them"]').inner_text())
    check(totals == ("11", "6"), f"tit-for-tat: totals should be 11 and 6, got {totals}")
    check(next_button(page).is_enabled(), "tit-for-tat: cannot continue after all rounds")


def t_kit_unknown_type_blocks(page, _slug):
    use_fixture(page)
    data = start_lesson(page, FIXTURE_SLUG)
    page.evaluate("slug => { window.lessonData[slug].interactives.grow.type = 'no-such-type'; }", FIXTURE_SLUG)
    run_to(page, data, lambda p: screen_kind(p) == "activity")
    check(not next_button(page).is_enabled(), "an unknown activity type let the learner skip the activity")


# ---------------------------------------------------------------- pilot widgets

def t_payoff_matrix(page, slug="game-theory"):
    data = start_lesson(page, slug)
    config = data["interactives"]["carts"]
    run_to(page, data, lambda p: screen_kind(p) == "activity")
    check(page.locator('[data-testid="activity-play"]').count() == 1, "game-theory: first activity is not the playable matrix")
    check(not next_button(page).is_enabled(), "game-theory: can skip the game before playing")
    check("Chalk your price:" in page.locator('[data-testid="activity-play"]').inner_text(), "game-theory: lost its coffee-cart wording")
    moves = [0, 1, 1, 0]
    you = them = 0
    for rnd, move in enumerate(moves):
        page.click(f'[data-play-move="{move}"]')
        col = config["opponentScript"][rnd]
        a, b = config["payoffs"][move][col]
        you += a
        them += b
        got = (page.locator('[data-testid="total-you"]').inner_text(), page.locator('[data-testid="total-them"]').inner_text())
        check(got == (str(you), str(them)), f"payoffs did not update: after round {rnd + 1} expected totals {(you, them)}, got {got}")
        check(f"You earned {a}" in page.locator('[data-testid="play-result"]').inner_text(), f"payoffs did not update: round {rnd + 1} result line wrong")
    check(page.locator('[data-testid="hindsight"] tbody tr').count() == len(moves), "game-theory: hindsight table incomplete")
    check(page.locator('[data-play-move]').count() == 0, "game-theory: move buttons still offered after the last round")
    check(next_button(page).is_enabled(), "game-theory: cannot continue after playing all rounds")
    click_next(page)
    run_to(page, data, lambda p: screen_kind(p) == "activity")
    check(page.locator('[data-testid="activity-deviations"]').count() == 1, "game-theory: equilibrium discovery step not reached")
    check(not next_button(page).is_enabled(), "game-theory: can skip the deviation test")
    expected_stable = {(1, 1)}
    for r in range(2):
        for c in range(2):
            page.click(f'[data-cell="{r},{c}"]')
            page.click('[data-deviation="row"]')
            row_line = page.locator('[data-testid="deviation-row"]').inner_text()
            row_from, row_to = config["payoffs"][r][c][0], config["payoffs"][1 - r][c][0]
            check(f"{row_from} → {row_to}" in row_line, f"deviation for row player at {(r, c)} wrong: {row_line!r}")
            page.click('[data-deviation="col"]')
            col_line = page.locator('[data-testid="deviation-col"]').inner_text()
            col_from, col_to = config["payoffs"][r][c][1], config["payoffs"][r][1 - c][1]
            check(f"{col_from} → {col_to}" in col_line, f"deviation for column player at {(r, c)} wrong: {col_line!r}")
            verdict = page.locator('[data-testid="deviation-verdict"]').inner_text()
            stable = "Nash equilibrium" in verdict and "not" not in verdict
            check(stable == ((r, c) in expected_stable), f"verdict for cell {(r, c)} wrong: {verdict!r}")
    done = page.locator('[data-testid="activity-done"]').inner_text()
    check("Only one survives" in done and "You Cut to $3, Ben Cut to $3" in done, f"equilibrium summary wrong: {done!r}")
    check(next_button(page).is_enabled(), "game-theory: cannot continue after testing all cells")


def t_pathway_lab(page, slug="neuroplasticity"):
    data = start_lesson(page, slug)
    config = data["interactives"]["lab"]
    run_to(page, data, lambda p: screen_kind(p) == "activity")
    check(page.locator('[data-testid="activity-lab"]').count() == 1, "neuroplasticity: lab not shown")
    level = lambda pid: int(page.get_attribute(f'[data-testid="lab-path-{pid}"]', "data-level"))
    start = {p["id"]: p["start"] for p in config["paths"]}
    check({pid: level(pid) for pid in start} == start, "lab: initial levels wrong")
    check(not next_button(page).is_enabled(), "lab: can skip before the goal is met")
    page.click('[data-practise="new"]')
    page.click('[data-practise="new"]')
    check(level("new") == start["new"] + 2, f"lab: practised path did not strengthen (got {level('new')})")
    check(level("french") == start["french"] - 1 and level("old") == start["old"] - 1, "lab: unused paths did not fade after 2 idle weeks")
    while page.locator('[data-testid="activity-done"]').count() == 0:
        page.click('[data-practise="new"]')
    check(level("new") == config["max"], "lab: goal reported done before the new route reached max")
    check(next_button(page).is_enabled(), "lab: cannot continue after the goal")
    click_next(page)
    run_to(page, data, lambda p: screen_kind(p) == "activity")
    before_old = level("old")
    for _ in range(3):
        page.click('[data-practise="old"]')
    check(level("old") == min(config["max"], before_old + 3), "lab: repeating the old habit did not strengthen it")
    check(page.locator('[data-testid="activity-done"]').count() == 1, "lab: habit goal not completed after 3 weeks")


def t_keyboard_and_aria(page, slug):
    page.goto(f"{BASE}/?home=1#home")
    page.focus(f'#topic-grid [data-topic="{slug}"]')
    page.keyboard.press("Enter")
    page.wait_for_selector('[data-testid="lesson-screen"]')
    check(page.evaluate("document.activeElement && document.activeElement.id") == "lesson-heading",
          f"{slug}: focus not moved to the lesson heading after opening the topic from the keyboard")
    data = lesson_data(page, slug)
    for _ in range(40):
        if screen_kind(page) == "check":
            break
        if screen_kind(page) == "activity":
            complete_activity(page, data)
            continue
        page.focus("#lesson-next")
        page.keyboard.press("Enter")
    check(screen_kind(page) == "check", f"{slug}: could not reach a check by keyboard")
    check(page.locator('#mc-feedback[aria-live="polite"]').count() == 1, f"{slug}: MC feedback region is not aria-live")
    check(page.locator("[data-option-index]").evaluate_all("els => els.every(e => e.tagName === 'BUTTON')"),
          f"{slug}: MC options must be <button>s")
    concept = concept_by_id(data, screen_concept(page))
    correct = next(i for i, o in enumerate(concept["check"]["options"]) if o.get("correct"))
    page.focus(f'[data-option-index="{correct}"]')
    page.keyboard.press("Enter")
    check(page.evaluate("document.activeElement && document.activeElement.id") == "mc-feedback",
          f"{slug}: focus not moved to the feedback after answering")
    page.keyboard.press("Tab")
    page.keyboard.press("Tab")
    focused = page.evaluate("document.activeElement && document.activeElement.id")
    check(focused in ("lesson-next", "lesson-back"), f"{slug}: Tab from feedback did not reach lesson navigation (got {focused!r})")


def t_kit_keyboard(page, _slug):
    """Kit controls are real buttons / range inputs and work from the keyboard."""
    goto_fixture_activity(page, "fx-sim")
    page.focus('[data-kit-predict="0"]')
    page.keyboard.press("Enter")
    page.focus('[data-sim-input="rate"]')
    for _ in range(8):
        page.keyboard.press("ArrowRight")
    check(sim_out(page, "final") == "$2,159", f"kit keyboard: arrow keys did not drive the slider (got {sim_out(page, 'final')})")
    check(page.evaluate("document.activeElement && document.activeElement.dataset.simInput") == "rate", "kit keyboard: slider lost focus while being moved")
    check(next_button(page).is_enabled(), "kit keyboard: goal met by keyboard but Continue locked")


# ---------------------------------------------------------------- Tutor mode

def t_tutor_mc_practice(page, slug):
    open_review(page, slug)
    page.wait_for_selector('[data-testid="tutor-practice-list"]')
    check(page.locator("#tutor-panel textarea").count() == 0, f"{slug}: Review mode still has a free-text box")
    check(page.locator("#diagnostic-next, #diagnostic-unsure, [data-diagnostic-rate]").count() == 0, f"{slug}: the old free-text warm-up is still there")
    check(page.locator('[data-testid="tutor-lesson-first"]').count() == 1, f"{slug}: Review should point a new learner to the lesson first")
    data = lesson_data(page, slug)
    cards = page.locator("[data-lesson-practice]")
    check(cards.count() == len(data["concepts"]) + 1, f"{slug}: practice list should have one card per idea + transfer, got {cards.count()}")
    concept = data["concepts"][0]
    page.click(f'[data-lesson-practice="lesson:{concept["id"]}"]')
    card = page.locator('[data-testid="tutor-practice"]')
    stage = card.get_attribute("data-mc-stage")
    check(stage == "retry", f"{slug}: first practice of an idea should open with the question the lesson did NOT lead with (got {stage})")
    mc = concept[stage]
    wrong_i = next(i for i, o in enumerate(mc["options"]) if not o.get("correct"))
    page.click(f'[data-testid="tutor-practice"] [data-option-index="{wrong_i}"]')
    fb = norm(card.locator('[data-testid="mc-feedback"]').inner_text())
    check(norm(mc["options"][wrong_i]["feedback"])[:80] in fb and norm(mc["options"][wrong_i]["misconception"]).lower() in fb.lower(),
          f"{slug}: Tutor wrong answer did not show that option's misconception + feedback")
    check(card.locator(f'[data-narration-id="{slug}.{concept["id"]}.{stage}.{wrong_i}.feedback"]').count() == 1, f"{slug}: Tutor feedback lacks its narration id")
    check(page.locator("#tutor-mc-done").count() == 0, f"wrong answer advanced: {slug} Tutor offers to move on after a miss")
    rating = tutor_state(page)[slug]["checks"][f"lesson:{concept['id']}"]["rating"]
    check(rating == "revisit", f"{slug}: Tutor miss recorded as {rating!r}")
    page.click("#tutor-mc-retry")
    other = "check" if stage == "retry" else "retry"
    check(card.get_attribute("data-mc-stage") == other and norm(page.locator("#review-prompt").inner_text()) == norm(concept[other]["prompt"]),
          f"{slug}: Tutor retry did not switch to the other question of the pair")
    owrong = next(i for i, o in enumerate(concept[other]["options"]) if not o.get("correct"))
    page.click(f'[data-testid="tutor-practice"] [data-option-index="{owrong}"]')
    check(page.locator("#tutor-mc-done").count() == 0, f"wrong answer advanced: {slug} Tutor retry accepted a wrong answer")
    ocorrect = next(i for i, o in enumerate(concept[other]["options"]) if o.get("correct"))
    page.click(f'[data-testid="tutor-practice"] [data-option-index="{ocorrect}"]')
    check(page.locator("#tutor-mc-done").count() == 1, f"{slug}: Tutor retry answered correctly but cannot move on")
    check(tutor_state(page)[slug]["checks"][f"lesson:{concept['id']}"]["rating"] == "revisit", f"{slug}: the retry overwrote the first-try rating")
    page.click("#tutor-mc-done")
    check(page.locator('[data-testid="tutor-practice-list"]').count() == 1, f"{slug}: did not return to the practice list")
    status = page.locator(f'[data-lesson-practice="lesson:{concept["id"]}"] [data-testid="practice-status"]').text_content()
    check(status == "To revisit", f"{slug}: practice list status after a miss is {status!r}")
    check(page.locator('[data-testid="tutor-lesson-first"]').count() == 0, f"{slug}: 'start with the lesson' still shown after practising")
    # second practice of the same idea alternates and a right first answer is recorded clear
    page.click(f'[data-lesson-practice="lesson:{concept["id"]}"]')
    stage2 = page.locator('[data-testid="tutor-practice"]').get_attribute("data-mc-stage")
    check(stage2 == "check", f"{slug}: second practice should alternate to the other question (got {stage2})")
    c2 = next(i for i, o in enumerate(concept[stage2]["options"]) if o.get("correct"))
    page.click(f'[data-testid="tutor-practice"] [data-option-index="{c2}"]')
    check(tutor_state(page)[slug]["checks"][f"lesson:{concept['id']}"]["rating"] == "clear", f"{slug}: Tutor right answer not recorded as clear")


def t_tutor_start_lesson_link(page, slug):
    open_review(page, slug)
    page.click("#tutor-start-lesson")
    page.wait_for_selector('#lesson:not([hidden]) [data-testid="lesson-screen"]')
    check(page.locator("#tutor-panel").is_hidden() and screen_kind(page) == "recap", f"{slug}: 'Go to the lesson' from Review did not return to the lesson")


def t_tutor_legacy_progress(page, slug):
    """Old free-text progress is kept (not wiped) and ignored (no phantom due reminder)."""
    legacy = {slug: {"diagnostic": {"answers": ["old note", "Not sure yet.", "x"], "ratings": ["clear", "revisit", "clear"], "done": True},
                     "checks": {"0-0": {"rating": "revisit", "streak": 0, "reviewedAt": 1, "dueAt": 1000},
                                "1-1": {"rating": "clear", "streak": 1, "reviewedAt": 1, "dueAt": 1000}}}}
    page.goto(f"{BASE}/?home=1#home")
    page.evaluate("([k, v]) => localStorage.setItem(k, JSON.stringify(v))", [TUTOR_KEY, legacy])
    page.reload()
    page.wait_for_selector("#home-view")
    check(page.locator("#review-reminder").is_hidden(), "legacy free-text checks produced a due reminder for a review that no longer exists")
    open_review(page, slug)
    page.wait_for_selector('[data-testid="tutor-practice-list"]')
    data = lesson_data(page, slug)
    c = data["concepts"][1]
    page.click(f'[data-lesson-practice="lesson:{c["id"]}"]')
    stage = page.locator('[data-testid="tutor-practice"]').get_attribute("data-mc-stage")
    ci = next(i for i, o in enumerate(c[stage]["options"]) if o.get("correct"))
    page.click(f'[data-testid="tutor-practice"] [data-option-index="{ci}"]')
    saved = tutor_state(page)[slug]
    check(saved.get("diagnostic") == legacy[slug]["diagnostic"], "legacy diagnostic answers were wiped or altered")
    check(saved["checks"].get("0-0") == legacy[slug]["checks"]["0-0"] and saved["checks"].get("1-1") == legacy[slug]["checks"]["1-1"],
          "legacy free-text check ratings were wiped or altered")
    check(saved["checks"].get(f"lesson:{c['id']}", {}).get("rating") == "clear", "new lesson rating not saved alongside legacy data")


# ---------------------------------------------------------------- runner

def build_tests(all_slugs):
    tests = [(f"topic[{slug}] lesson flow: deep link opens the lesson, teach-first, retry gate, recap, narration, spaced review", t_topic_flow, slug) for slug in all_slugs]
    tests += [
        ("kit[simulator] predict gate, formula outputs, chart, goal", t_kit_simulator, FIXTURE_SLUG),
        ("kit[simulator chart] mixed signs: zero baseline, bars below it, axis labels, colours, text alternative", t_kit_signed_chart, FIXTURE_SLUG),
        ("kit[sorter] wrong bucket explained and kept, right bucket placed", t_kit_sorter, FIXTURE_SLUG),
        ("kit[stepper] branches, restart, distinct endings", t_kit_stepper, FIXTURE_SLUG),
        ("kit[compare] toggles, differing facts flagged", t_kit_compare, FIXTURE_SLUG),
        ("kit[sampler] weights respected, seeded and reproducible", t_kit_sampler, FIXTURE_SLUG),
        ("kit[payoff-matrix] tit-for-tat opponent copies your last move", t_kit_tit_for_tat, FIXTURE_SLUG),
        ("kit[unknown type] blocks instead of skipping", t_kit_unknown_type_blocks, FIXTURE_SLUG),
        ("kit[keyboard] slider + predict operable by keyboard", t_kit_keyboard, FIXTURE_SLUG),
        ("pilot[game-theory] payoff matrix: moves, payoffs, equilibrium discovery", t_payoff_matrix, "game-theory"),
        ("pilot[neuroplasticity] pathway lab: practise strengthens, disuse fades", t_pathway_lab, "neuroplasticity"),
        ("pilot[game-theory] keyboard-operable with aria-live feedback", t_keyboard_and_aria, "game-theory"),
        ("pilot[neuroplasticity] keyboard-operable with aria-live feedback", t_keyboard_and_aria, "neuroplasticity"),
        ("review[game-theory] MC practice: feedback, retry gate, first-try rating, alternation", t_tutor_mc_practice, "game-theory"),
        ("review[compound-interest] MC practice: feedback, retry gate, first-try rating, alternation", t_tutor_mc_practice, "compound-interest"),
        ("review[neuroplasticity] 'go to the lesson' returns to the lesson", t_tutor_start_lesson_link, "neuroplasticity"),
        ("review[game-theory] legacy free-text progress kept and ignored", t_tutor_legacy_progress, "game-theory"),
    ]
    return tests


def main():
    filters = [sys.argv[i + 1] for i, a in enumerate(sys.argv) if a == "-k" and i + 1 < len(sys.argv)]
    passed = failed = 0
    started = time.time()
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        probe = browser.new_page()
        probe.goto(f"{BASE}/")
        all_slugs = probe.evaluate("[...document.querySelectorAll('#topic-grid [data-topic]')].map(b => b.dataset.topic)")
        probe.close()
        if len(all_slugs) < 3:
            print(f"FAIL setup: could not enumerate topics at {BASE} (got {len(all_slugs)})")
            sys.exit(1)
        tests = [t for t in build_tests(all_slugs) if not filters or any(f in t[0] for f in filters)]
        for name, fn, slug in tests:
            context = browser.new_context(viewport={"width": 1280, "height": 900})
            page = context.new_page()
            errors = []
            page.on("pageerror", lambda exc, errors=errors: errors.append(str(exc)))
            page.set_default_timeout(5000)
            t0 = time.time()
            try:
                fn(page, slug)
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
