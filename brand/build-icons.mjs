#!/usr/bin/env node
// Renders the app's icon set into assets/icons/ from the hand-built SVGs in brand/tangent/:
//   favicon.svg, favicon.ico (16/32/48), apple-touch-icon.png (180), icon-192.png, icon-512.png,
//   icon-maskable-512.png, og-image.png (1200×630), site.webmanifest.
// Rasterising uses the resvg CLI (no fonts involved: the SVGs are paths only), so output is
// byte-reproducible for a given resvg. The .ico is assembled here (PNG-in-ICO entries).
// Manifest colours are read from the token block in styles.css, not restated.
//
//   nix-shell -p resvg --run 'node brand/build-icons.mjs'
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'brand', 'tangent');
const dst = join(root, 'assets', 'icons');
mkdirSync(dst, { recursive: true });
const tmp = mkdtempSync(join(tmpdir(), 'tangent-icons-'));

function render(svg, w, h, outPath) {
  execFileSync('resvg', ['-w', String(w), '-h', String(h), join(src, svg), outPath], { stdio: 'inherit' });
  return readFileSync(outPath);
}

try {
  copyFileSync(join(src, 'logo-mark.svg'), join(dst, 'favicon.svg'));
  render('logo-mark.svg', 192, 192, join(dst, 'icon-192.png'));
  render('logo-mark.svg', 512, 512, join(dst, 'icon-512.png'));
  render('logo-maskable.svg', 512, 512, join(dst, 'icon-maskable-512.png'));
  render('logo-maskable.svg', 180, 180, join(dst, 'apple-touch-icon.png'));
  render('og-image.svg', 1200, 630, join(dst, 'og-image.png'));

  // favicon.ico: ICONDIR + one ICONDIRENTRY per size + PNG payloads.
  const sizes = [16, 32, 48];
  const pngs = sizes.map(n => render('logo-mark.svg', n, n, join(tmp, `f${n}.png`)));
  const head = Buffer.alloc(6 + 16 * sizes.length);
  head.writeUInt16LE(0, 0); head.writeUInt16LE(1, 2); head.writeUInt16LE(sizes.length, 4);
  let offset = head.length;
  sizes.forEach((n, i) => {
    const e = 6 + 16 * i;
    head.writeUInt8(n, e); head.writeUInt8(n, e + 1); head.writeUInt8(0, e + 2); head.writeUInt8(0, e + 3);
    head.writeUInt16LE(1, e + 4); head.writeUInt16LE(32, e + 6);
    head.writeUInt32LE(pngs[i].length, e + 8); head.writeUInt32LE(offset, e + 12);
    offset += pngs[i].length;
  });
  writeFileSync(join(dst, 'favicon.ico'), Buffer.concat([head, ...pngs]));

  const css = readFileSync(join(root, 'styles.css'), 'utf8');
  const light = /:root, :root\[data-theme="light"\] \{([^}]*)\}/.exec(css)[1];
  const tok = (name) => new RegExp(`${name}:\\s*(#[0-9a-f]{6})`, 'i').exec(light)[1];
  const manifest = {
    name: 'Tangent',
    short_name: 'Tangent',
    description: 'Every idea has another tangent. Source-led guides and teach-first lessons on how minds, choices and societies work.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: tok('--rh-bg'),
    theme_color: tok('--rh-bg'),
    icons: [
      { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      { src: 'favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
    ],
  };
  writeFileSync(join(dst, 'site.webmanifest'), JSON.stringify(manifest, null, 2) + '\n');
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
console.log('wrote assets/icons/ (8 files)');
