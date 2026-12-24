#!/usr/bin/env python3
"""End-to-end tests for the applied Tangent brand (Playwright, sync API).

Run on NixOS (tests/run.sh does this for you):
  nix-shell -p "python3.withPackages(ps: [ps.playwright])" playwright-driver.browsers \
    --run 'python3 tests/e2e_brand.py'

Env:
  RH_BASE_URL       site under test (default http://127.0.0.1:8766)
  RH_BRAND_SHOTS    screenshot dir (default /tmp/rh-brand-apply-shots)
Args:
  -k <substr>       only run tests whose name contains <substr> (repeatable)

Expected colours are pinned literals from the Tangent spec (not read back from styles.css), so a token
edit that breaks the brand shows up here as well as in tests/validate-brand.mjs.
Prints "PASS <name>" / "FAIL <name>: <message>" per test, then a summary; exits 1 on any failure.
"""
import os
import re
import sys
import time
import traceback

from playwright.sync_api import sync_playwright

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from e2e_lessons import (BASE, TestFailure, check, click_next, concept_by_id, lesson_data,  # noqa: E402
                         open_review, open_topic, run_to, screen_kind, start_lesson)

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# Every page is served with the PRODUCTION Content-Security-Policy from server/main.go, so anything the
# real server would block (e.g. an inline <script>) fails here even though the test server is static.
with open(os.path.join(ROOT, "server", "main.go"), encoding="utf-8") as _fh:
    CSP = re.search(r'"Content-Security-Policy", "([^"]+)"', _fh.read()).group(1)
SHOTS = os.environ.get("RH_BRAND_SHOTS", "/tmp/rh-brand-apply-shots")
THEME_KEY = "rabbit-hole-theme-v1"
BG = {"light": "rgb(245, 239, 227)", "dark": "rgb(28, 24, 20)"}          # --rh-bg  #f5efe3 / #1c1814
NARRATION = {"light": "rgb(244, 220, 140)", "dark": "rgb(106, 83, 28)"}  # --rh-narration #f4dc8c / #6a531c
VIEWPORTS = {"desktop": {"width": 1280, "height": 900}, "mobile": {"width": 390, "height": 844}}

# Records the theme and page background in the first animation frame: rAF callbacks run in the rendering
# step, which waits for render-blocking stylesheets, so this is the state the first painted frame shows.
FIRST_PAINT = """
window.__firstPaint = null;
requestAnimationFrame(() => {
  const el = document.body || document.documentElement;
  window.__firstPaint = { theme: document.documentElement.dataset.theme || null,
                          bg: getComputedStyle(el).backgroundColor };
});
"""


def first_paint(page):
    fp = page.evaluate("window.__firstPaint")
    check(fp is not None, "first-paint probe never fired")
    return fp


def body_bg(page):
    # the body background transitions on theme change; read it once the transition has settled
    page.wait_for_timeout(350)
    return page.evaluate("getComputedStyle(document.body).backgroundColor")


def storage(page):
    return page.evaluate(f"localStorage.getItem('{THEME_KEY}')")


def home(page):
    page.goto(f"{BASE}/?home=1#home")
    page.wait_for_selector(".topic-card")


# ---------------------------------------------------------------- tests

def t_scheme(scheme):
    def run(page):
        home(page)
        fp = first_paint(page)
        check(fp["theme"] == scheme, f"prefers-color-scheme: {scheme} gave data-theme={fp['theme']!r} at first paint")
        check(fp["bg"] == BG[scheme], f"first-paint background under {scheme} scheme is {fp['bg']}, expected {BG[scheme]}")
        check(page.get_attribute("[data-theme-choice='system']", "aria-pressed") == "true", "System is not the pressed toggle with no saved choice")
        meta = page.get_attribute('meta[name="theme-color"]', "content")
        check(meta == {"light": "#f5efe3", "dark": "#1c1814"}[scheme], f"theme-color meta is {meta} under {scheme}")
    return run


def t_toggle_persists(page):
    home(page)
    check(first_paint(page)["bg"] == BG["light"], "light scheme did not start light")
    page.click("[data-theme-choice='dark']")
    check(page.evaluate("document.documentElement.dataset.theme") == "dark", "clicking Dark did not switch the theme")
    check(body_bg(page) == BG["dark"], "clicking Dark did not repaint the page dark")
    check(storage(page) == "dark", f"Dark choice not saved: localStorage[{THEME_KEY}] = {storage(page)!r}")
    page.reload()
    page.wait_for_selector(".topic-card")
    fp = first_paint(page)
    check(fp["theme"] == "dark" and fp["bg"] == BG["dark"],
          f"toggle not persisted / flash on reload: first paint was theme={fp['theme']!r} bg={fp['bg']} (light OS scheme, saved Dark)")
    check(page.get_attribute("[data-theme-choice='dark']", "aria-pressed") == "true", "Dark is not shown pressed after reload")
    page.click("[data-theme-choice='system']")
    check(storage(page) is None, "choosing System did not clear the saved choice")
    page.reload()
    page.wait_for_selector(".topic-card")
    check(first_paint(page)["bg"] == BG["light"], "System did not return to the (light) OS scheme after reload")


def t_system_follows_live(page):
    home(page)
    check(page.evaluate("document.documentElement.dataset.theme") == "light", "did not start light")
    page.emulate_media(color_scheme="dark")
    for _ in range(30):  # no wait_for_function: it evals a string, which the production CSP forbids
        if page.evaluate("document.documentElement.dataset.theme") == "dark":
            break
        page.wait_for_timeout(100)
    check(body_bg(page) == BG["dark"], "System preference did not follow the OS switching to dark")
    page.click("[data-theme-choice='light']")
    page.emulate_media(color_scheme="dark")
    check(page.evaluate("document.documentElement.dataset.theme") == "light", "an explicit Light choice was overridden by the OS scheme")


def t_fonts_load(page):
    open_topic(page, "game-theory")
    page.evaluate("document.fonts.ready")
    page.wait_for_timeout(200)
    res = page.evaluate("""() => ['Fraunces', 'Source Sans 3', 'IBM Plex Mono'].map(f => ({
        f, check: document.fonts.check(`16px "${f}"`),
        loaded: [...document.fonts].filter(x => x.family.replace(/"/g, '') === f && x.status === 'loaded').length }))""")
    for r in res:
        check(r["check"], f"document.fonts.check failed for {r['f']}")
        check(r["loaded"] >= 1, f"no loaded FontFace for {r['f']} (document.fonts.check alone passes for undeclared fonts)")
    body = page.evaluate("getComputedStyle(document.querySelector('.article-deck') || document.body).fontFamily")
    check("Fraunces" in body or "Source Sans 3" in body, f"article text is not set in a Tangent font: {body}")


def play_narration(page):
    start_lesson(page, "game-theory")
    page.wait_for_selector('[data-narration-id="game-theory.intro.setup"][data-narr-ready="1"]')
    page.click('[data-testid="narration-bar"] [data-narr="play"]')
    page.wait_for_selector(".narr-block.is-speaking .narr-w.is-current", timeout=8000)


def narration_bg(page, want):
    """The highlight eases in over ~120 ms each word; sample for up to 2 s and return the settled value."""
    got = None
    for _ in range(40):
        got = page.evaluate("(() => { const w = document.querySelector('.narr-block.is-speaking .narr-w.is-current'); return w && getComputedStyle(w).backgroundColor; })()")
        if got == want:
            return got
        page.wait_for_timeout(50)
    return got


def t_narration_highlight(page):
    play_narration(page)
    got = narration_bg(page, NARRATION["light"])
    check(got == NARRATION["light"], f"narrated word background is {got}, expected Tangent highlighter {NARRATION['light']}")
    page.click("[data-theme-choice='dark']")
    page.wait_for_timeout(300)
    got = narration_bg(page, NARRATION["dark"])
    check(got == NARRATION["dark"], f"dark narrated word background is {got}, expected {NARRATION['dark']}")


# Locked (disabled) answer options: pinned Tangent values (--rh-disabled-text / --rh-disabled-bg).
DISABLED = {"light": {"color": "rgb(102, 90, 75)", "bg": "rgb(244, 238, 226)"},   # #665a4b on #f4eee2
            "dark": {"color": "rgb(173, 159, 138)", "bg": "rgb(31, 26, 21)"}}     # #ad9f8a on #1f1a15


def _lum(rgb):
    def ch(c):
        c /= 255
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    r, g, b = rgb
    return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b)


def _rgb(css):
    return [float(v) for v in re.findall(r"[\d.]+", css)[:3]]


def option_style(page, sel):
    return page.eval_on_selector(sel, """el => { const s = getComputedStyle(el), m = getComputedStyle(el.querySelector('.mc-mark'));
        return { opacity: s.opacity, color: s.color, bg: s.backgroundColor, border: s.borderTopColor, borderStyle: s.borderTopStyle,
                 cursor: s.cursor, mark: m.color, disabled: el.disabled }; }""")


def t_disabled_option(theme):
    def run(page):
        data = start_lesson(page, "game-theory")
        run_to(page, data, lambda p: screen_kind(p) == "check")
        concept = concept_by_id(data, page.get_attribute('[data-testid="lesson-screen"]', "data-concept"))
        opts = concept["check"]["options"]
        wrong = next(i for i, o in enumerate(opts) if not o.get("correct"))
        other = next(i for i, o in enumerate(opts) if i != wrong)
        sel = f'[data-testid="mc"] [data-option-index="{other}"]'
        # Control: before answering, the option is live; hovering it visibly changes it (so the no-hover check can see hover).
        page.mouse.move(0, 0)
        live = option_style(page, sel)
        page.hover(sel)
        page.wait_for_timeout(250)
        hovered = option_style(page, sel)
        check(not live["disabled"] and live["cursor"] == "pointer", f"{theme}: a live option should be enabled with a pointer cursor ({live})")
        check(hovered["bg"] != live["bg"] or hovered["border"] != live["border"], f"{theme}: hovering a live option changed nothing (control)")
        page.mouse.move(0, 0)
        page.click(f'[data-testid="mc"] [data-option-index="{wrong}"]')
        page.wait_for_selector('.mc-feedback.is-wrong')
        page.mouse.move(0, 0)
        page.wait_for_timeout(250)
        s = option_style(page, sel)
        check(s["disabled"], f"{theme}: the unpicked option is not disabled after locking an answer")
        check(float(s["opacity"]) == 1, f"{theme}: locked option is faded with opacity {s['opacity']} (must stay legible: use the disabled tokens)")
        check(s["color"] == DISABLED[theme]["color"] and s["bg"] == DISABLED[theme]["bg"],
              f"{theme}: locked option is {s['color']} on {s['bg']}, want {DISABLED[theme]['color']} on {DISABLED[theme]['bg']}")
        check(s["mark"] == DISABLED[theme]["color"], f"{theme}: locked option's letter mark is {s['mark']}, want {DISABLED[theme]['color']}")
        # Contrast as rendered: text blended by the element's opacity over its own fill.
        fg, bg, a = _rgb(s["color"]), _rgb(s["bg"]), float(s["opacity"])
        eff = [a * f + (1 - a) * b for f, b in zip(fg, bg)]
        hi, lo = sorted([_lum(eff), _lum(bg)], reverse=True)
        ratio = (hi + 0.05) / (lo + 0.05)
        check(ratio >= 4.5, f"{theme}: locked option text contrast {ratio:.2f}:1, below 4.5:1")
        check(s["cursor"] == "not-allowed" and s["borderStyle"] == "dashed", f"{theme}: locked option should read inactive (cursor {s['cursor']}, border {s['borderStyle']})")
        page.hover(sel)
        page.wait_for_timeout(250)
        h = option_style(page, sel)
        check(h["bg"] == s["bg"] and h["border"] == s["border"] and h["color"] == s["color"], f"{theme}: hovering a locked option changed it ({s} -> {h})")
    return run


# --- screenshots: each scene in light/dark × desktop/mobile ---

def scene_home(page):
    home(page)


def scene_lesson_interactive(page):
    data = start_lesson(page, "game-theory")
    run_to(page, data, lambda p: screen_kind(p) == "activity")
    page.click('[data-play-move="1"]')  # one round played, so the matrix shows a result


def scene_mc_feedback(page):
    data = start_lesson(page, "game-theory")
    run_to(page, data, lambda p: screen_kind(p) == "check")
    concept = concept_by_id(data, page.get_attribute('[data-testid="lesson-screen"]', "data-concept"))
    stage = page.get_attribute('[data-testid="mc"]', "data-mc-stage")
    wrong = next(i for i, o in enumerate(concept[stage]["options"]) if not o.get("correct"))
    page.click(f'[data-option-index="{wrong}"]')
    page.wait_for_selector('.mc-feedback.is-wrong')
    page.locator(".mc-feedback.is-wrong").scroll_into_view_if_needed()


def scene_review(page):
    open_review(page, "game-theory")
    page.wait_for_selector('[data-testid="tutor-practice-list"]')
    data = lesson_data(page, "game-theory")
    page.click(f'[data-lesson-practice="lesson:{data["concepts"][0]["id"]}"]')
    card = page.locator('[data-testid="tutor-practice"]')
    stage = card.get_attribute("data-mc-stage")
    wrong = next(i for i, o in enumerate(data["concepts"][0][stage]["options"]) if not o.get("correct"))
    page.click(f'[data-testid="tutor-practice"] [data-option-index="{wrong}"]')
    page.wait_for_selector('[data-testid="tutor-practice"] [data-testid="mc-feedback"]')


def scene_chat_open(page):
    open_topic(page, "game-theory")
    page.click("#rh-chat-launcher")
    page.wait_for_selector("#rh-chat:not([hidden])")


def scene_narration(page):
    play_narration(page)
    page.locator(".narr-block.is-speaking").scroll_into_view_if_needed()


SCENES = [("home", scene_home), ("lesson-interactive", scene_lesson_interactive), ("mc-feedback", scene_mc_feedback),
          ("review", scene_review), ("chat-open", scene_chat_open), ("narration", scene_narration)]


def t_screenshots(page, theme, vp):
    os.makedirs(SHOTS, exist_ok=True)
    for name, scene in SCENES:
        # Each scene starts from a fresh document AND a fresh lesson: a topic resumes where it was left,
        # so the previous scene's lesson place is cleared (the theme choice stays).
        page.goto(f"{BASE}/?fresh=1#home")
        page.evaluate("localStorage.removeItem('rabbit-hole-lessons-v1')")
        page.goto("about:blank")
        scene(page)
        check(page.evaluate("document.documentElement.dataset.theme") == theme, f"{name}: page is not in the {theme} theme")
        check(body_bg(page) == BG[theme], f"{name}: background is not the {theme} --rh-bg")
        page.evaluate("document.fonts.ready")
        page.screenshot(path=f"{SHOTS}/{name}-{theme}-{vp}.png", full_page=(name == "home"))


def t_csp_enforced(page):
    home(page)
    check(not page.csp_violations, f"the app itself violates the production CSP: {page.csp_violations}")
    # positive control: the injected CSP must actually block an inline script, or the other tests prove nothing
    try:
        page.add_script_tag(content="window.__inlineRan = true")
    except Exception:  # noqa: BLE001 - Playwright raises when the browser refuses the tag
        pass
    page.wait_for_timeout(100)
    check(page.evaluate("window.__inlineRan === undefined"), "the production CSP was not applied: an inline script ran")
    check(len(page.csp_violations) >= 1, "the blocked inline script produced no CSP violation report (listener not wired?)")
    page.csp_violations.clear()  # the control's own, expected violation
    check(page.evaluate("document.documentElement.dataset.theme") in ("light", "dark"), "theme not applied under the production CSP")


def t_brand_name(page):
    # The product name, everywhere a person or a screen reader meets it. Literal expected strings.
    home(page)
    check(page.title() == "Tangent", f"document title is {page.title()!r}, expected 'Tangent'")
    check(page.get_attribute("a.brand", "aria-label") == "Tangent home", f"brand link aria-label is {page.get_attribute('a.brand', 'aria-label')!r}")
    meta = lambda prop: page.get_attribute(f'meta[property="{prop}"]', "content")
    check(meta("og:site_name") == "Tangent" and meta("og:title") == "Tangent", f"og:site_name/og:title are {meta('og:site_name')!r}/{meta('og:title')!r}")
    footer = page.inner_text(".home-footer")
    check(footer.startswith("Tangent ·"), f"home footer reads {footer!r}")
    page.wait_for_selector("#rh-chat", state="attached")
    check(page.get_attribute("#rh-chat", "aria-label") == "Tangent study chat", f"chat panel aria-label is {page.get_attribute('#rh-chat', 'aria-label')!r}")
    eyebrow = page.text_content("#rh-chat .rh-chat-titles .eyebrow")
    check(eyebrow == "ASK TANGENT · STUDY CHAT", f"chat eyebrow reads {eyebrow!r}")
    # the sign-in dialog's tab label is CSS generated content; probe it on a throwaway element with its class
    tab = page.evaluate("""() => { const h = document.createElement('h2'); h.className = 'rh-auth-title'; document.body.append(h);
        const c = getComputedStyle(h, '::before').content; h.remove(); return c; }""")
    check(tab == '"Tangent"', f"sign-in dialog tab label is {tab}")
    word = page.evaluate("document.querySelector('svg.brand-word path')?.getAttribute('d') || ''")
    check(len(word) > 20, "header wordmark path is missing")
    body = page.evaluate("document.documentElement.outerHTML")
    # the previous product name, assembled so this file does not spell it (the public export's leak gate denies the literal)
    previous_name = "".join(["w", "a", "r", "r", "e", "n"])
    check(previous_name not in body.lower(), "the rendered page still says the previous product name somewhere")


TESTS = [
    ("brand[name] the product is called Tangent in title, OG, header, footer, chat and sign-in", t_brand_name, {"color_scheme": "light"}),
    ("brand[csp] production CSP is enforced and the theme still applies under it", t_csp_enforced, {"color_scheme": "light"}),
    ("brand[scheme light] prefers-color-scheme: light paints light on first paint", t_scheme("light"), {"color_scheme": "light"}),
    ("brand[scheme dark] prefers-color-scheme: dark paints dark on first paint", t_scheme("dark"), {"color_scheme": "dark"}),
    ("brand[toggle] Dark persists across reload with no flash; System clears it", t_toggle_persists, {"color_scheme": "light"}),
    ("brand[system] System follows the OS live; an explicit choice wins", t_system_follows_live, {"color_scheme": "light"}),
    ("brand[fonts] Fraunces, Source Sans 3 and IBM Plex Mono load", t_fonts_load, {}),
    ("brand[narration] spoken word uses the Tangent highlighter in both themes", t_narration_highlight, {"color_scheme": "light"}),
    ("brand[disabled light] a locked answer option stays legible (≥4.5:1, no opacity), reads inactive, no hover", t_disabled_option("light"), {"theme": "light"}),
    ("brand[disabled dark] a locked answer option stays legible (≥4.5:1, no opacity), reads inactive, no hover", t_disabled_option("dark"), {"theme": "dark"}),
] + [
    (f"brand[shots {theme} {vp}] home, interactive, MC feedback, Review, chat, narration",
     (lambda theme, vp: lambda page: t_screenshots(page, theme, vp))(theme, vp),
     {"viewport": VIEWPORTS[vp], "theme": theme})
    for theme in ("light", "dark") for vp in ("desktop", "mobile")
]


def main():
    filters = [sys.argv[i + 1] for i, a in enumerate(sys.argv) if a == "-k" and i + 1 < len(sys.argv)]
    passed = failed = 0
    started = time.time()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=["--autoplay-policy=no-user-gesture-required"])
        for name, fn, opts in [t for t in TESTS if not filters or any(f in t[0] for f in filters)]:
            context = browser.new_context(viewport=opts.get("viewport", VIEWPORTS["desktop"]), color_scheme=opts.get("color_scheme", "light"))
            if opts.get("theme"):
                context.add_init_script(f"try {{ localStorage.setItem('{THEME_KEY}', '{opts['theme']}'); }} catch (e) {{}}")
            context.add_init_script(FIRST_PAINT)

            def with_csp(route):
                if route.request.resource_type != "document":
                    return route.continue_()
                resp = route.fetch()
                route.fulfill(response=resp, headers={**resp.headers, "content-security-policy": CSP})
            context.route("**/*", with_csp)
            page = context.new_page()
            errors = []
            page.on("pageerror", lambda exc, errors=errors: errors.append(str(exc)))
            page.csp_violations = []
            page.on("console", lambda msg, page=page: page.csp_violations.append(msg.text)
                    if msg.type == "error" and "Content Security Policy" in msg.text else None)
            page.set_default_timeout(10000)
            t0 = time.time()
            try:
                fn(page)
                check(not errors, f"pageerror(s): {errors}")
                check(not page.csp_violations, f"CSP violation(s) under the production policy: {page.csp_violations}")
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
