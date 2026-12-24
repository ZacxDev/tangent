/*
 * theme-init.js: applies the colour theme BEFORE first paint (no flash). Loaded as a blocking script in
 * <head> after the stylesheets: an external file, because the server CSP is script-src 'self' (no inline).
 * Saved choice (localStorage rabbit-hole-theme-v1), else prefers-color-scheme. theme.js wires the toggle.
 */
(function () {
  var pref = null;
  try { pref = localStorage.getItem('rabbit-hole-theme-v1'); } catch (e) { /* storage blocked */ }
  if (pref !== 'light' && pref !== 'dark') pref = 'system';
  var dark = pref === 'dark' || (pref === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  var root = document.documentElement;
  root.dataset.theme = dark ? 'dark' : 'light';
  root.dataset.themePref = pref;
  var bg = getComputedStyle(root).getPropertyValue('--rh-bg').trim();
  var meta = document.querySelector('meta[name="theme-color"]');
  if (bg && meta) meta.setAttribute('content', bg);
})();
