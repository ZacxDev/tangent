/*
 * theme.js — the Light / Dark / System toggle in the header.
 * The inline script in index.html's <head> has already applied the theme before first paint
 * (data-theme + data-theme-pref on <html>); this file wires the buttons, remembers the choice in
 * localStorage, and follows the OS setting live while the preference is "system".
 */
(function () {
  const KEY = 'rabbit-hole-theme-v1';
  const root = document.documentElement;
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  const buttons = Array.from(document.querySelectorAll('[data-theme-choice]'));

  function readPref() {
    let pref = null;
    try { pref = localStorage.getItem(KEY); } catch (e) { /* storage blocked: session-only choice */ }
    return pref === 'light' || pref === 'dark' ? pref : 'system';
  }

  function apply(pref) {
    const theme = pref === 'system' ? (media.matches ? 'dark' : 'light') : pref;
    root.dataset.theme = theme;
    root.dataset.themePref = pref;
    const bg = getComputedStyle(root).getPropertyValue('--rh-bg').trim();
    const meta = document.querySelector('meta[name="theme-color"]');
    if (bg && meta) meta.setAttribute('content', bg);
    buttons.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.themeChoice === pref)));
  }

  function choose(pref) {
    try {
      if (pref === 'system') localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, pref);
    } catch (e) { /* storage blocked: still apply for this page */ }
    apply(pref);
  }

  buttons.forEach(button => button.addEventListener('click', () => choose(button.dataset.themeChoice)));
  media.addEventListener('change', () => { if (readPref() === 'system') apply('system'); });
  window.addEventListener('storage', event => { if (event.key === KEY) apply(readPref()); });
  apply(readPref());
})();
