#!/usr/bin/env node
// Writes Tangent's source SVGs into brand/tangent/: logo-mark, logo-horizontal, logo-stacked,
// logo-wordmark (the wordmark alone; inlined in index.html), logo-maskable (full-bleed tile for
// maskable/apple-touch icons) and og-image (1200×630 share card).
// Everything is hand-built geometry: the lettering is monoline letterforms drawn from lines and
// arcs below (no font, no <text>), so the files render identically everywhere, including resvg.
//
//   node brand/build-logos.mjs        # then: nix-shell -p resvg --run 'node brand/build-icons.mjs'
//
// Letter coordinates: baseline y=0, x-height y=-40, ascender y=-60, descender y=+22; widths in units.
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const out = join(dirname(fileURLToPath(import.meta.url)), 'tangent');
const circle = (cx, cy, r) => `M${cx - r} ${cy}A${r} ${r} 0 1 0 ${cx + r} ${cy}A${r} ${r} 0 1 0 ${cx - r} ${cy}`;
const r2 = (n) => Math.round(n * 100) / 100;
const dot = (x, y) => `M${x} ${y}v0.01`; // a round-capped zero-length stroke renders as a dot

// [width, (x) => path data]
const LETTERS = {
  a: [40, x => `${circle(x + 20, -20, 20)}M${x + 40} -40V0`],
  d: [40, x => `${circle(x + 20, -20, 20)}M${x + 40} -60V0`],
  g: [40, x => `${circle(x + 20, -20, 20)}M${x + 40} -40V2A19 19 0 0 1 ${x + 4} 12`],
  e: [40, x => `M${x} -20H${x + 40}A20 20 0 1 0 ${r2(x + 34.14)} -5.86`],
  h: [34, x => `M${x} -60V0M${x} -23A17 17 0 0 1 ${x + 34} -23V0`],
  i: [0, x => `M${x} -40V0${dot(x, -55)}`],
  l: [0, x => `M${x} -60V0`],
  m: [56, x => `M${x} 0V-40M${x} -24A14 14 0 0 1 ${x + 28} -24V0M${x + 28} -24A14 14 0 0 1 ${x + 56} -24V0`],
  n: [34, x => `M${x} 0V-40M${x} -23A17 17 0 0 1 ${x + 34} -23V0`],
  o: [40, x => circle(x + 20, -20, 20)],
  r: [24, x => `M${x} 0V-40M${x} -22C${x + 2} -34 ${x + 12} -41 ${x + 24} -39`],
  s: [32, x => `M${x + 31} -33C${x + 27} -40 ${x + 3} -42 ${x + 2} -30C${x + 1} -19 ${x + 32} -23 ${x + 32} -10C${x + 32} 2 ${x + 6} 2 ${x} -6`],
  t: [24, x => `M${x + 8} -56V-9A9 9 0 0 0 ${x + 17} 0H${x + 24}M${x} -40H${x + 22}`],
  u: [34, x => `M${x} -40V-17A17 17 0 0 0 ${x + 34} -17M${x + 34} -40V0`],
  v: [36, x => `M${x} -40L${x + 18} 0L${x + 36} -40`],
  w: [46, x => `M${x} -40L${x + 11.5} 0L${x + 23} -32L${x + 34.5} 0L${x + 46} -40`],
  y: [36, x => `M${x} -40L${x + 18} -2M${x + 36} -40L${x + 11} 22`],
  '.': [0, x => dot(x, 0)],
  ' ': [8, () => ''],
};

function wordPaths(word, gap) {
  let x = 0;
  const parts = [];
  for (const ch of word) {
    const [w, fn] = LETTERS[ch];
    const d = fn(x);
    if (d) parts.push(d);
    x += w + gap;
  }
  return { d: parts.join(''), width: x - gap };
}

const INK = '#2b241c';
const PAPER = '#f5efe3';
const ACCENT = '#b0502c';
const CREAM = '#fbf3e6';
const STROKE = 5.5, GAP = 10, SKEW = -8;
// A tangent: an ink circle and a cream pen-line that touches it at exactly one point (marked by the dot).
// Circle centre (25 39) r 14. The line runs at 45° with its centreline 16.25 (= r + half the 4.5 stroke)
// from the centre, so the stroke's inner edge just meets the circle at the touch point (36.49 27.51).
const MARK_ART = `<circle cx="25" cy="39" r="14" fill="${INK}"/>
  <path d="M20.93 11.95L50.63 41.65" stroke="${CREAM}" stroke-width="4.5" stroke-linecap="round"/>
  <circle cx="36.49" cy="27.51" r="3.4" fill="${CREAM}"/>`;
const MARK = `<rect width="64" height="64" rx="14" fill="${ACCENT}"/>
  ${MARK_ART}`;
const MARK_DESC = 'A terracotta notebook tab with an ink circle; a straight pen line touches it at a single dotted point, a tangent.';

function lettering(text, ox, oy, scale, colour = 'currentColor', stroke = STROKE) {
  const { d, width } = wordPaths(text, GAP);
  return {
    width: width * scale,
    svg: `<g transform="translate(${r2(ox)} ${r2(oy)}) scale(${scale}) skewX(${SKEW})" fill="none" stroke-width="${stroke}" stroke-linecap="round" stroke-linejoin="round">
    <path d="${d}" stroke="${colour}"/>
  </g>`,
  };
}

const svgOpen = (w, h, title, desc) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${r2(w)} ${r2(h)}" width="${r2(w)}" height="${r2(h)}" color="${INK}" role="img" aria-labelledby="t d">
  <title id="t">${title}</title>
  <desc id="d">${desc}</desc>`;
const write = (f, s) => writeFileSync(join(out, f), s + '\n');
const markAt = (x, y, size = 64) => `<g transform="translate(${r2(x)} ${r2(y)}) scale(${r2(size / 64)})">
  ${MARK}
  </g>`;

write('logo-mark.svg', `${svgOpen(64, 64, 'Tangent logomark', MARK_DESC)}
  ${MARK}
</svg>`);

// Maskable / apple-touch: full-bleed tile, artwork inside the 80% safe zone.
write('logo-maskable.svg', `${svgOpen(64, 64, 'Tangent icon (maskable)', MARK_DESC)}
  <rect width="64" height="64" fill="${ACCENT}"/>
  <g transform="translate(9.6 9.6) scale(0.7)">
  ${MARK_ART}
  </g>
</svg>`);

// Horizontal lockup
{
  const s = 0.62, pad = Math.ceil(STROKE * s), gapH = 20;
  const baseY = 32 + (40 * s) / 2;
  const w = lettering('tangent', 0, 0, s).width;
  write('logo-horizontal.svg', `${svgOpen(64 + gapH + w + 2 * pad, Math.max(64, baseY + 22 * s + pad), 'Tangent', 'Tangent horizontal lockup: logomark beside the hand-built wordmark.')}
  ${markAt(0, 0)}
  ${lettering('tangent', 64 + gapH + pad, baseY, s).svg}
</svg>`);
}
// Stacked lockup
{
  const s = 0.5, pad = Math.ceil(STROKE * s);
  const w = lettering('tangent', 0, 0, s).width;
  const W = Math.max(64, w + 2 * pad + 10);
  const base = 64 + 18 + 60 * s;
  write('logo-stacked.svg', `${svgOpen(W, base + 22 * s + pad, 'Tangent', 'Tangent stacked lockup: logomark above the hand-built wordmark.')}
  ${markAt((W - 64) / 2, 0)}
  ${lettering('tangent', (W - w) / 2 - 4, base, s).svg}
</svg>`);
}
// Wordmark alone (x-height 40 → 24 at scale .6), with room below the baseline for the g's descender
// (22 → 13.2); the app inlines it so currentColor follows the theme.
{
  const s = 0.6, pad = Math.ceil(STROKE * s);
  const w = lettering('tangent', 0, 0, s).width;
  write('logo-wordmark.svg', `${svgOpen(w + 2 * pad + 6, (40 + 22) * s + 2 * pad, 'Tangent', 'Tangent wordmark, hand-built monoline lettering.')}
  ${lettering('tangent', pad, 40 * s + pad, s).svg}
</svg>`);
}
// Share card 1200×630
{
  const s = 1.9, tagline = 'every idea has another tangent.';
  const tag = Math.min(0.9, 930 / wordPaths(tagline, GAP).width); // fit between the margin rule and x≈1090
  write('og-image.svg', `${svgOpen(1200, 630, 'Tangent: every idea has another tangent.', 'Share card: the Tangent logomark and wordmark with the tagline on notebook paper.')}
  <rect width="1200" height="630" fill="${PAPER}"/>
  <path d="M96 0V630" stroke="#f3dfd2" stroke-width="4"/>
  <path d="M150 548H1090" stroke="#968670" stroke-width="3" stroke-linecap="round" stroke-dasharray="0.01 12"/>
  ${markAt(150, 120, 200)}
  ${lettering('tangent', 400, 120 + 100 + 20 * s, s, INK, 5).svg}
  ${lettering(tagline, 160, 448, tag, ACCENT, 6).svg}
</svg>`);
}
console.log('wrote 6 SVGs to brand/tangent/');
