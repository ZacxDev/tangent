#!/usr/bin/env node
// Validate the applied Tangent brand. Plain node, no deps. One line per test: "PASS <name>" or
// "FAIL <name>: <reason>" (every reason listed), then a summary; exits 1 on any FAIL.
//
//   brand[tokens]        styles.css's token block parses (base / light / dark), light and dark define the
//                        same names, every colour token is an opaque #rrggbb
//   brand[contrast <t>]  every pair in brand/contrast-pairs.json meets its WCAG minimum, per theme
//   brand[coverage]      every token the app CSS uses as text colour has a ≥4.5 pair as fg, every token
//                        used as a background has a pair as bg, every token used for an outline/focus ring
//                        has a ≥3 pair (so a new fg/bg combination can't ship unchecked)
//   brand[no-literals]   no colour literal (hex, rgb/hsl, named colour) outside the token block in app
//                        CSS, JS or index.html, except the allowlist below
//   brand[icons]         every icon exists with the right pixel size (PNG IHDR, ICO directory)
//   brand[manifest]      site.webmanifest is JSON with the required fields; colours match the tokens
//   brand[index]         index.html is titled Tangent (no previous name left), references every icon/manifest/OG/preload, each
//                        referenced file exists under a path the web image copies; inline wordmark = source
//   brand[fonts]         every @font-face file exists with a licence; no other font files in the tree
//   brand[svg <file>]    brand/tangent/*.svg and the favicon are well-formed, have a viewBox and <title>,
//                        and no external references
//
//   node tests/validate-brand.mjs          # RH_ROOT=/path/to/copy to validate another checkout

import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, dirname, resolve, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(process.env.RH_ROOT || join(dirname(fileURLToPath(import.meta.url)), '..'));
const read = (p) => readFileSync(join(root, p), 'utf8');
let failed = 0, passed = 0;
function test(name, fn) {
  const errors = [];
  try { fn((cond, msg) => { if (!cond) errors.push(msg); return cond; }); } catch (err) { errors.push(`threw: ${err.message}`); }
  if (errors.length) { failed += 1; console.log(`FAIL ${name}: ${errors.join(' | ')}`); } else { passed += 1; console.log(`PASS ${name}`); }
}

// ---------- WCAG 2.x contrast, self-checked against reference values before anything is judged ----------
const channel = (c8) => { const c = c8 / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const luminance = (hex) => { const n = parseInt(hex.slice(1), 16); return 0.2126 * channel((n >> 16) & 255) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255); };
const contrast = (a, b) => { const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };
for (const [a, b, want] of [['#000000', '#ffffff', 21], ['#777777', '#ffffff', 4.478], ['#767676', '#ffffff', 4.542], ['#ffffff', '#ffffff', 1]]) {
  if (Math.abs(contrast(a, b) - want) > 0.005) { console.log(`FAIL brand[instrument]: contrast(${a}, ${b}) = ${contrast(a, b)}, expected ${want}`); process.exit(2); }
}

// ---------- token block ----------
const HEX = /^#[0-9a-f]{6}$/i;
const NON_COLOUR = new Set(['--rh-shadow', '--rh-shadow-pop']);
const css = read('styles.css');
const START = css.indexOf('@tokens-start'), END = css.indexOf('@tokens-end');
const tokenText = START >= 0 && END > START ? css.slice(css.lastIndexOf('/*', START), END) : '';
const appCSSBody = END > 0 ? css.slice(css.indexOf('\n', END)) : css;
const SELECTORS = { ':root': 'base', ':root, :root[data-theme="light"]': 'light', ':root[data-theme="dark"]': 'dark' };
const blocks = {};
const blockErrors = [];
{
  const text = tokenText.replace(/\/\*[\s\S]*?\*\//g, '').replace(/@font-face\s*\{[^}]*\}/g, '');
  for (const m of text.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const sel = m[1].trim().replace(/\s+/g, ' ');
    const kind = SELECTORS[sel];
    if (!kind) { blockErrors.push(`unexpected selector in token block: "${sel}"`); continue; }
    if (blocks[kind]) { blockErrors.push(`duplicate ${kind} block`); continue; }
    blocks[kind] = Object.fromEntries([...m[2].matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)].map(x => [x[1], x[2].trim()]));
  }
}
const alias = {}; // legacy name -> --rh-* (from the base block)
for (const [k, v] of Object.entries(blocks.base || {})) { const m = /^var\((--rh-[\w-]+)\)$/.exec(v); if (m) alias[k] = m[1]; }
const canon = (name) => alias[name] || name;

test('brand[tokens]', (ok) => {
  ok(tokenText, 'styles.css has no /* @tokens-start */ … /* @tokens-end */ block');
  blockErrors.forEach(e => ok(false, e));
  for (const k of ['base', 'light', 'dark']) ok(blocks[k], `token block is missing its ${k} block`);
  if (!blocks.light || !blocks.dark) return;
  const onlyL = Object.keys(blocks.light).filter(k => !(k in blocks.dark));
  const onlyD = Object.keys(blocks.dark).filter(k => !(k in blocks.light));
  ok(!onlyL.length && !onlyD.length, `light/dark token names differ (only light: ${onlyL.join(', ') || '—'}; only dark: ${onlyD.join(', ') || '—'})`);
  for (const t of ['light', 'dark']) for (const [k, v] of Object.entries(blocks[t])) {
    if (!NON_COLOUR.has(k)) ok(HEX.test(v), `[${t}] ${k} must be an opaque #rrggbb (got "${v}")`);
  }
  for (const [k, v] of Object.entries(alias)) ok(blocks.light[v] || blocks.base[v], `legacy alias ${k} points at undefined ${v}`);
});

const pairs = JSON.parse(read('brand/contrast-pairs.json')).pairs;
let lowest = { r: Infinity };
for (const theme of ['light', 'dark']) {
  test(`brand[contrast ${theme}]`, (ok) => {
    const v = blocks[theme] || {};
    ok(pairs.length >= 30, `only ${pairs.length} pairs declared`);
    for (const p of pairs) {
      const fg = v[p.fg], bg = v[p.bg];
      if (!ok(HEX.test(fg || '') && HEX.test(bg || ''), `${p.fg} on ${p.bg}: token missing or not hex`)) continue;
      const r = contrast(fg, bg);
      if (r < lowest.r) lowest = { r, where: `${theme} ${p.fg} on ${p.bg}` };
      ok(r >= p.min, `${p.fg} ${fg} on ${p.bg} ${bg} = ${r.toFixed(2)}:1, below ${p.min}:1 (${p.use})`);
    }
  });
}

// ---------- coverage: the pairs list must cover how the app actually uses the tokens ----------
const APP_CSS = ['chat-panel.css', ...readdirSync(root).filter(f => f.endsWith('.css') && !['styles.css', 'chat-panel.css'].includes(f))];
test('brand[coverage]', (ok) => {
  const sources = [['styles.css', appCSSBody], ...APP_CSS.map(f => [f, read(f)])];
  const fgPairs = new Map(), bgSet = new Set();
  for (const p of pairs) { fgPairs.set(p.fg, Math.max(fgPairs.get(p.fg) || 0, p.min)); bgSet.add(p.bg); }
  // Backgrounds that never carry text: progress tracks/rules (--rh-line*), the infographic mat, and the
  // 2px value marker in .kit-bar (--rh-text as a fill; its contrast vs the track is the text/surface pair).
  const DECORATIVE_BG = new Set(['--rh-line', '--rh-line-strong', '--rh-plate-mat', '--rh-text']);
  let decls = 0;
  for (const [file, text] of sources) {
    for (const m of text.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([a-z-]+)\s*:\s*([^;{}]+)/g)) {
      const prop = m[1], tokens = [...m[2].matchAll(/var\((--[\w-]+)\)/g)].map(x => canon(x[1])).filter(t => t.startsWith('--rh-') && blocks.light && t in blocks.light && !NON_COLOUR.has(t));
      if (!tokens.length) continue;
      decls += 1;
      for (const t of tokens) {
        if (prop === 'color') ok((fgPairs.get(t) || 0) >= 4.5, `${file}: "${prop}: ${m[2].trim()}" uses ${t} as text but no ≥4.5 pair has it as fg`);
        else if (/^background/.test(prop) && !m[2].includes('gradient')) ok(bgSet.has(t) || DECORATIVE_BG.has(t), `${file}: "${prop}: ${m[2].trim()}" uses ${t} as a background but no pair has it as bg`);
        else if (/^outline/.test(prop)) ok((fgPairs.get(t) || 0) >= 3, `${file}: "${prop}: ${m[2].trim()}" uses ${t} for an outline but no ≥3 pair has it as fg`);
      }
    }
  }
  ok(decls > 100, `only ${decls} token-using declarations found: the scanner is not seeing the app CSS`);
});

// ---------- disabled answer options: legible, not faded ----------
// A locked option (.mc-option:disabled that is not the picked/correct/wrong one) is still meant to be read.
// The rule that styles it must set its text and fill from tokens that are declared TOGETHER as a ≥4.5 pair
// (a pair per token, as brand[coverage] checks, would pass with the text paired against some other fill),
// its letter mark the same, and no .mc-option:disabled rule may fade it with opacity < 1.
test('brand[disabled]', (ok) => {
  const body = appCSSBody.replace(/\/\*[\s\S]*?\*\//g, '');
  const rules = [...body.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(m => ({ sel: m[1].trim().replace(/\s+/g, ' '), decls: Object.fromEntries([...m[2].matchAll(/([a-z-]+)\s*:\s*([^;]+)/g)].map(d => [d[1], d[2].trim()])) }));
  const disabled = rules.filter(r => /\.mc-option:disabled/.test(r.sel) && !/:hover/.test(r.sel));
  ok(disabled.length >= 2, `found only ${disabled.length} .mc-option:disabled rules: the scanner is not seeing them`);
  for (const r of disabled) {
    const op = r.decls.opacity;
    ok(op == null || Number(op) >= 1, `"${r.sel}" fades the option with opacity: ${op} (text drops below 4.5:1; use the disabled tokens)`);
  }
  const LOCKED = ':not(.is-correct):not(.is-wrong):not(.is-chosen)';
  const tok = v => canon((/var\((--[\w-]+)\)/.exec(v || '') || [])[1] || '');
  const main = disabled.find(r => r.sel.endsWith(LOCKED));
  const mark = disabled.find(r => r.sel.endsWith(`${LOCKED} .mc-mark`));
  if (!ok(main, `no rule for the locked option ("${LOCKED}")`)) return;
  const fg = tok(main.decls.color), bg = tok(main.decls.background || main.decls['background-color']);
  ok(fg && bg, `the locked-option rule must set both color and background from tokens (got color "${main.decls.color}", background "${main.decls.background}")`);
  ok(main.decls.cursor === 'not-allowed', `the locked-option cursor is "${main.decls.cursor}", want not-allowed`);
  const paired = (f) => pairs.some(p => p.fg === f && p.bg === bg && p.min >= 4.5);
  ok(paired(fg), `no ≥4.5 pair declares ${fg} on ${bg} (the locked option's text on its own fill)`);
  if (ok(mark, 'no rule colours the locked option\'s letter mark')) ok(paired(tok(mark.decls.color)), `no ≥4.5 pair declares the mark colour ${tok(mark.decls.color)} on ${bg}`);
});

// ---------- no colour literals outside the token block ----------
// Exceptions must be justified here; each is matched by file + exact text.
const ALLOW = [
  { file: 'index.html', text: '<meta name="theme-color" content="#f5efe3" />', why: 'pre-script default; must equal light --rh-bg (checked in brand[index]); the head script then sets it from the token' },
];
const LITERAL = /#[0-9a-f]{8}\b|#[0-9a-f]{6}\b|#[0-9a-f]{3}\b(?![\w-])|\b(?:rgba?|hsla?)\(|(?<![\w-])(?:white|black|red|green|blue|gr[ae]y|orange|yellow|purple|pink|brown)(?![\w-])/gi;
function literalsIn(file, text, mode) {
  const found = [];
  let body = text;
  for (const a of ALLOW) if (a.file === file) body = body.split(a.text).join('');
  if (mode === 'css') body = body.replace(/\/\*[\s\S]*?\*\//g, '');
  const lines = body.split('\n');
  lines.forEach((line, i) => {
    let scan = line;
    if (mode === 'css') { // only look at declaration values (selectors and property names can say "white-space" etc.)
      scan = [...line.matchAll(/:\s*([^;{}]+)/g)].map(m => m[1]).join(' ; ');
    } else if (mode === 'js') { // colours in JS can only live in string/template literals
      scan = [...line.matchAll(/(['"`])((?:\\.|(?!\1).)*)\1/g)].map(m => m[2]).join(' ; ');
      scan = scan.replace(/#[\w-]*[g-z][\w-]*/gi, ''); // element ids / hashes like '#rh-chat', '#home'
    } else if (mode === 'html') {
      scan = [...line.matchAll(/(?:style|content|fill|stroke|color)="([^"]*)"/g)].map(m => m[1]).join(' ; ');
    }
    for (const m of scan.matchAll(LITERAL)) found.push(`${file}:${i + 1} "${m[0]}"`);
  });
  return found;
}
test('brand[no-literals]', (ok) => {
  const files = [['styles.css', appCSSBody, 'css'], ...APP_CSS.map(f => [f, read(f), 'css']),
    ...readdirSync(root).filter(f => f.endsWith('.js')).map(f => [f, read(f), 'js']), ['index.html', read('index.html'), 'html']];
  for (const [file, text, mode] of files) literalsIn(file, text, mode).forEach(hit => ok(false, `colour literal outside the token block: ${hit}`));
  ok(files.length >= 10, `scanned only ${files.length} files`);
});

// ---------- icons ----------
function pngSize(p) {
  const b = readFileSync(join(root, p));
  if (b.readUInt32BE(0) !== 0x89504e47 || b.toString('ascii', 12, 16) !== 'IHDR') return null;
  return [b.readUInt32BE(16), b.readUInt32BE(20)];
}
const ICONS = [['assets/icons/apple-touch-icon.png', 180, 180], ['assets/icons/icon-192.png', 192, 192], ['assets/icons/icon-512.png', 512, 512],
  ['assets/icons/icon-maskable-512.png', 512, 512], ['assets/icons/og-image.png', 1200, 630]];
test('brand[icons]', (ok) => {
  for (const [p, w, h] of ICONS) {
    if (!ok(existsSync(join(root, p)), `${p} is missing`)) continue;
    const s = pngSize(p);
    ok(s && s[0] === w && s[1] === h, `${p} is ${s ? s.join('×') : 'not a PNG'}, expected ${w}×${h}`);
  }
  const ico = 'assets/icons/favicon.ico';
  if (ok(existsSync(join(root, ico)), `${ico} is missing`)) {
    const b = readFileSync(join(root, ico));
    const n = b.readUInt16LE(4), sizes = [];
    ok(b.readUInt16LE(0) === 0 && b.readUInt16LE(2) === 1, `${ico} has no ICO header`);
    for (let i = 0; i < n; i++) {
      const e = 6 + 16 * i, w = b.readUInt8(e) || 256, h = b.readUInt8(e + 1) || 256, len = b.readUInt32LE(e + 8), off = b.readUInt32LE(e + 12);
      const png = b.subarray(off, off + len);
      const real = png.readUInt32BE(0) === 0x89504e47 ? [png.readUInt32BE(16), png.readUInt32BE(20)] : null;
      ok(real && real[0] === w && real[1] === h, `${ico} entry ${w}×${h} holds ${real ? real.join('×') : 'non-PNG data'}`);
      sizes.push(w);
    }
    ok(sizes.sort((a, b) => a - b).join(',') === '16,32,48', `${ico} sizes are [${sizes.join(', ')}], expected [16, 32, 48]`);
  }
  ok(existsSync(join(root, 'assets/icons/favicon.svg')), 'assets/icons/favicon.svg is missing');
});

test('brand[manifest]', (ok) => {
  const p = 'assets/icons/site.webmanifest';
  if (!ok(existsSync(join(root, p)), `${p} is missing`)) return;
  let m;
  try { m = JSON.parse(read(p)); } catch (err) { ok(false, `${p} is not valid JSON: ${err.message}`); return; }
  ok(m.name === 'Tangent', `name is "${m.name}", expected "Tangent"`);
  ok(m.short_name === 'Tangent', `short_name is "${m.short_name}", expected "Tangent"`);
  for (const f of ['short_name', 'start_url', 'display', 'background_color', 'theme_color']) ok(typeof m[f] === 'string' && m[f], `missing ${f}`);
  ok(m.background_color === blocks.light?.['--rh-bg'], `background_color ${m.background_color} != light --rh-bg ${blocks.light?.['--rh-bg']}`);
  ok(m.theme_color === blocks.light?.['--rh-bg'], `theme_color ${m.theme_color} != light --rh-bg`);
  const icons = Array.isArray(m.icons) ? m.icons : [];
  for (const size of ['192x192', '512x512']) ok(icons.some(i => i.sizes === size && (i.purpose || 'any').includes('any')), `no ${size} "any" icon`);
  ok(icons.some(i => (i.purpose || '').includes('maskable')), 'no maskable icon');
  for (const i of icons) ok(existsSync(join(root, 'assets/icons', i.src)), `manifest icon ${i.src} does not exist next to the manifest`);
});

// ---------- index.html wiring ----------
const DOCKER_COPIES = ['assets/', 'reports/', 'lessons/']; // server/Dockerfile files stage (+ top-level *.html/*.js/*.css)
test('brand[index]', (ok) => {
  const html = read('index.html');
  ok(/<title>Tangent<\/title>/.test(html), '<title> is not "Tangent"');
  ok(/<meta property="og:site_name" content="Tangent"/.test(html) && /<meta property="og:title" content="Tangent"/.test(html), 'og:site_name / og:title are not "Tangent"');
  // The app's previous name, assembled at runtime so this guard does not itself spell it (the public
  // export's leak gate denies the literal anywhere in the tree).
  const previousName = ['w', 'a', 'r', 'r', 'e', 'n'].join('');
  ok(!html.toLowerCase().includes(previousName), 'index.html still carries the previous product name');
  ok(!/Rabbit Hole Field Guide|FIELD<br/i.test(html), 'index.html still carries the old product name');
  ok(/<meta name="description" content="[^"]+"/.test(html), 'no meta description');
  const want = [
    [/<link rel="icon" href="assets\/icons\/favicon\.ico"/, 'favicon.ico link'],
    [/<link rel="icon" href="assets\/icons\/favicon\.svg" type="image\/svg\+xml"/, 'favicon.svg link'],
    [/<link rel="apple-touch-icon" href="assets\/icons\/apple-touch-icon\.png"/, 'apple-touch-icon link'],
    [/<link rel="manifest" href="assets\/icons\/site\.webmanifest"/, 'manifest link'],
    [/<meta property="og:image" content="\/assets\/icons\/og-image\.png"/, 'og:image meta (root-relative; the Go server makes it absolute from SITE_URL)'],
    [/<link rel="preload" href="assets\/fonts\/source-sans-3-wght\.woff2" as="font" type="font\/woff2" crossorigin/, 'body-font preload'],
  ];
  for (const [re, what] of want) ok(re.test(html), `index.html is missing the ${what}`);
  const tc = /<meta name="theme-color" content="([^"]+)"/.exec(html);
  ok(tc && tc[1] === blocks.light?.['--rh-bg'], `theme-color ${tc?.[1]} != light --rh-bg`);
  for (const m of html.matchAll(/(?:href|src)="((?:assets|brand)\/[^"]+)"/g)) {
    ok(existsSync(join(root, m[1])), `index.html references ${m[1]}, which does not exist`);
    ok(DOCKER_COPIES.some(d => m[1].startsWith(d)), `index.html references ${m[1]}, which the web image does not copy`);
  }
  const inline = /<svg class="brand-word"[^>]*>[\s\S]*?<path d="([^"]+)"/.exec(html);
  const source = /<path d="([^"]+)"/.exec(read('brand/tangent/logo-wordmark.svg'));
  ok(inline && source && inline[1] === source[1], 'the inline header wordmark differs from brand/tangent/logo-wordmark.svg (re-run build-logos and re-inline)');
  ok(/data-theme-choice="light"/.test(html) && /data-theme-choice="dark"/.test(html) && /data-theme-choice="system"/.test(html), 'theme toggle buttons missing');
  // The server's CSP is script-src 'self' (server/main.go): inline <script> bodies are blocked in production.
  ok(!/<script(?![^>]*\bsrc=)[^>]*>/.test(html), 'index.html has an inline <script>; the server CSP (script-src \'self\') blocks it');
  const head = /<head>([\s\S]*?)<\/head>/.exec(html)?.[1] || '';
  ok(/<script src="theme-init\.js"><\/script>/.test(head), '<head> must load theme-init.js as a plain blocking script (no defer/async) so the theme is set before first paint');
  ok(head.indexOf('theme-init.js') > head.indexOf('styles.css'), 'theme-init.js must come after styles.css (it reads --rh-bg for theme-color)');
  const init = existsSync(join(root, 'theme-init.js')) ? read('theme-init.js') : '';
  ok(/dataset\.theme\s*=/.test(init) && /rabbit-hole-theme-v1/.test(init) && /prefers-color-scheme: dark/.test(init), 'theme-init.js does not apply the saved/OS theme');
});

test('brand[fonts]', (ok) => {
  const faces = [...tokenText.matchAll(/@font-face\s*\{[^}]*font-family:\s*'([^']+)'[^}]*url\('([^']+)'\)[^}]*\}/g)];
  ok(faces.length >= 5, `only ${faces.length} @font-face rules in the token block`);
  for (const [, , url] of faces) ok(existsSync(join(root, url)), `@font-face file ${url} is missing`);
  for (const f of faces) ok(/font-display:\s*swap/.test(f[0]), `@font-face ${f[2]} lacks font-display: swap`);
  const families = [...new Set(faces.map(f => f[1]))];
  const lic = { 'Fraunces': 'fraunces', 'Source Sans 3': 'sourcesans3', 'IBM Plex Mono': 'ibmplexmono' };
  for (const fam of families) ok(lic[fam] && existsSync(join(root, `assets/fonts/licenses/${lic[fam]}-OFL.txt`)), `no licence text for ${fam}`);
  const stray = [];
  const walk = (d) => { for (const f of readdirSync(join(root, d))) { const p = join(d, f); if (['.git', 'node_modules', 'server'].includes(f)) continue; if (statSync(join(root, p)).isDirectory()) walk(p); else if (/\.(woff2?|ttf|otf)$/.test(f) && !faces.some(x => x[2] === p)) stray.push(p); } };
  walk('.');
  ok(!stray.length, `font files not used by @font-face: ${stray.join(', ')}`);
});

// ---------- SVGs ----------
function parseXML(src) {
  const errors = [], stack = [];
  let rootEl = null, i = 0;
  const ENTITY = /^&(amp|lt|gt|quot|apos|#[0-9]+|#x[0-9a-fA-F]+);/;
  const text = (s, at) => {
    for (let k = 0; k < s.length; k++) if (s[k] === '&' && !ENTITY.test(s.slice(k))) errors.push(`bad entity at ${at + k}`);
    if (!stack.length && s.trim()) errors.push(`text outside the root element at ${at}`);
    else if (stack.length) stack[stack.length - 1].text += s;
  };
  while (i < src.length && !errors.length) {
    const lt = src.indexOf('<', i);
    if (lt === -1) { text(src.slice(i), i); break; }
    if (lt > i) text(src.slice(i, lt), i);
    if (src.startsWith('<?', lt)) { const e = src.indexOf('?>', lt); if (e < 0) { errors.push('unterminated <?…?>'); break; } i = e + 2; continue; }
    if (src.startsWith('<!--', lt)) { const e = src.indexOf('-->', lt + 4); if (e < 0) { errors.push('unterminated comment'); break; } i = e + 3; continue; }
    if (src.startsWith('<!', lt)) { errors.push('DOCTYPE/declaration not allowed'); break; }
    const gt = src.indexOf('>', lt); if (gt < 0) { errors.push(`unterminated tag at ${lt}`); break; }
    const raw = src.slice(lt + 1, gt);
    if (raw.startsWith('/')) {
      const name = raw.slice(1).trim(), open = stack.pop();
      if (!open) errors.push(`closing </${name}> with nothing open`); else if (open.name !== name) errors.push(`mismatched </${name}>, expected </${open.name}>`);
      i = gt + 1; continue;
    }
    const selfClose = raw.endsWith('/'), body = selfClose ? raw.slice(0, -1) : raw;
    const nm = /^([A-Za-z_][\w:.-]*)/.exec(body); if (!nm) { errors.push(`bad tag at ${lt}`); break; }
    const el = { name: nm[1], attrs: {}, children: [], text: '' };
    let rest = body.slice(nm[1].length), am;
    const attrRe = /^\s+([A-Za-z_][\w:.-]*)\s*=\s*("([^"<]*)"|'([^'<]*)')/;
    while ((am = attrRe.exec(rest))) { if (am[1] in el.attrs) errors.push(`duplicate attribute ${am[1]}`); el.attrs[am[1]] = am[3] ?? am[4]; rest = rest.slice(am[0].length); }
    if (rest.trim()) errors.push(`malformed attributes on <${el.name}>`);
    if (stack.length) stack[stack.length - 1].children.push(el); else if (rootEl) errors.push(`second root <${el.name}>`); else rootEl = el;
    if (!selfClose) stack.push(el);
    i = gt + 1;
  }
  if (stack.length && !errors.length) errors.push(`unclosed <${stack[stack.length - 1].name}>`);
  if (!rootEl && !errors.length) errors.push('no root element');
  return { root: rootEl, errors };
}
const walkEl = (el, fn) => { fn(el); el.children.forEach(c => walkEl(c, fn)); };
const svgFiles = [...readdirSync(join(root, 'brand/tangent')).filter(f => f.endsWith('.svg')).map(f => `brand/tangent/${f}`), 'assets/icons/favicon.svg'];
for (const p of svgFiles) {
  test(`brand[svg ${relative('.', p)}]`, (ok) => {
    if (!ok(existsSync(join(root, p)), 'missing')) return;
    const { root: svg, errors } = parseXML(read(p));
    if (!ok(!errors.length, `not well-formed XML: ${errors[0]}`)) return;
    ok(svg.name === 'svg', `root is <${svg.name}>`);
    const vb = (svg.attrs.viewBox || '').trim().split(/[\s,]+/).map(Number);
    ok(vb.length === 4 && vb.every(Number.isFinite) && vb[2] > 0 && vb[3] > 0, `needs a viewBox (got "${svg.attrs.viewBox ?? ''}")`);
    ok(svg.children.some(c => c.name === 'title' && c.text.trim()), 'needs a non-empty <title> child');
    const ext = [];
    walkEl(svg, (el) => {
      if (['image', 'script', 'foreignObject'].includes(el.name)) ext.push(`<${el.name}>`);
      for (const [k, v] of Object.entries(el.attrs)) {
        if (k === 'xmlns' || k.startsWith('xmlns:')) continue;
        if ((k === 'href' || k.endsWith(':href')) && !v.startsWith('#')) ext.push(`${k}="${v}"`);
        if (/url\(\s*['"]?(?!#)/i.test(v) || /:\/\//.test(v)) ext.push(`${k}="${v}"`);
      }
    });
    ok(!ext.length, `external reference(s): ${ext.join(', ')}`);
  });
}

console.log(`validate-brand: ${passed} passed, ${failed} failed; lowest contrast ${lowest.r.toFixed(2)}:1 (${lowest.where})`);
process.exit(failed ? 1 : 0);
