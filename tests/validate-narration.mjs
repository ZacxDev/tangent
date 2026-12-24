#!/usr/bin/env node
// Narration validator: narration/manifest.json against the lessons AS THEY ARE NOW. Zero dependencies.
//
//   node tests/validate-narration.mjs                 — every topic listed in manifest.topics must be fully
//                                                       narrated with up-to-date clips
//   node tests/validate-narration.mjs --require-all   — ...and every topic must be listed (the full bake)
//
// For each narration id of a narrated topic:
//   - a manifest entry exists, and its clipKey equals clipKey(voice@entry.seed, spokenText(current text))
//     — edit one word of a lesson and that line fails here as STALE until it is re-baked;
//   - the timing JSON parses, has the same text, one word per on-page token (narration/lib/speak.mjs
//     tokenize) whose w equals the text at [charStart, charEnd), times monotonic and inside [0, duration];
//   - the audio file exists, is at least MIN_CLIP_BYTES, and is WebM (EBML magic).
// Also: no manifest entry for an id that no longer exists (orphans), and the voice definition's
// reference clip still matches its pinned sha256.
import { existsSync, readFileSync, statSync, openSync, readSync, closeSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { narrationLines, ROOT } from '../narration/lib/lines.mjs';
import { spokenText, tokenize } from '../narration/lib/speak.mjs';
import { clipKey, loadVoice } from '../narration/lib/clipkey.mjs';

const MIN_CLIP_BYTES = 1000;

function isWebM(file) {
  const fd = openSync(file, 'r');
  const buf = Buffer.alloc(4);
  readSync(fd, buf, 0, 4, 0);
  closeSync(fd);
  return buf.equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]));
}

/** Every problem of `manifest` against `lines` ([{ id, slug, text }], the CURRENT on-page text). Pure apart from file reads. */
export function narrationProblems({ manifest, lines, voice, requireAll = false }) {
  const errors = [];
  const fail = (id, message) => errors.push(`${id}: ${message}`);
  const topics = new Set(manifest.topics || []);
  const clips = manifest.clips || {};
  const allSlugs = new Set(lines.map(l => l.slug));
  const allIds = new Set(lines.map(l => l.id));
  const stats = { checked: 0, words: 0, seconds: 0, bytes: 0, qaFail: 0, topics: topics.size, untouched: [...allSlugs].filter(s => !topics.has(s)).length };
  for (const slug of topics) if (!allSlugs.has(slug)) fail(`topic ${slug}`, 'listed in manifest.topics but has no lesson');
  if (requireAll) for (const slug of allSlugs) if (!topics.has(slug)) fail(`topic ${slug}`, 'not narrated (--require-all)');
  for (const line of lines) {
    if (!topics.has(line.slug)) continue;
    stats.checked += 1;
    const e = clips[line.id];
    if (!e) { fail(line.id, 'no manifest entry (bake it: node narration/pipeline.mjs run --only ' + line.slug + ')'); continue; }
    const want = clipKey(voice, spokenText(line.text), e.seed);
    if (e.clipKey !== want) { fail(line.id, `STALE clip: manifest clipKey ${String(e.clipKey).slice(0, 12)}… but the current text keys to ${want.slice(0, 12)}… — the text changed since it was baked; re-bake`); continue; }
    const audio = join(ROOT, e.audio || '');
    if (!e.audio || !existsSync(audio)) fail(line.id, `audio file ${e.audio} is missing`);
    else {
      const size = statSync(audio).size;
      stats.bytes += size;
      if (size < MIN_CLIP_BYTES) fail(line.id, `audio file is ${size} bytes (under ${MIN_CLIP_BYTES}: not a clip)`);
      else if (!isWebM(audio)) fail(line.id, 'audio file is not WebM');
    }
    const timingFile = join(ROOT, e.timing || '');
    if (!e.timing || !existsSync(timingFile)) { fail(line.id, `timing file ${e.timing} is missing`); continue; }
    let t;
    try { t = JSON.parse(readFileSync(timingFile, 'utf8')); } catch (error) { fail(line.id, `timing JSON does not parse: ${error.message}`); continue; }
    if (t.text !== line.text) fail(line.id, 'timing text differs from the on-page text');
    if (t.clipKey !== e.clipKey) fail(line.id, 'timing clipKey differs from the manifest entry');
    if (!(t.duration > 0) || Math.abs(t.duration - e.duration) > 0.01) fail(line.id, `duration ${t.duration} is not positive or differs from the manifest (${e.duration})`);
    const tokens = tokenize(line.text);
    if (!Array.isArray(t.words) || t.words.length !== tokens.length) { fail(line.id, `timing has ${t.words?.length} words, the page shows ${tokens.length} tokens`); continue; }
    stats.words += tokens.length;
    stats.seconds += t.duration;
    if (e.qa && !e.qa.pass) stats.qaFail += 1;
    let prev = -1;
    t.words.forEach((w, i) => {
      const tok = tokens[i];
      if (w.charStart !== tok.charStart || w.charEnd !== tok.charEnd || w.w !== line.text.slice(w.charStart, w.charEnd)) fail(line.id, `word ${i} ${JSON.stringify(w.w)} is not the page's token ${JSON.stringify(tok.w)} at ${tok.charStart}–${tok.charEnd}`);
      if (!(Number.isFinite(w.start) && Number.isFinite(w.end))) fail(line.id, `word ${i} has no times`);
      else {
        if (w.start < prev) fail(line.id, `word ${i} starts at ${w.start}, before word ${i - 1} (${prev}): times must be monotonic`);
        if (w.end < w.start) fail(line.id, `word ${i} ends before it starts`);
        if (w.start < 0 || w.end > t.duration + 1e-6) fail(line.id, `word ${i} (${w.start}–${w.end}) is outside the clip (0–${t.duration})`);
        prev = w.start;
      }
    });
  }
  for (const id of Object.keys(clips)) if (!allIds.has(id)) fail(id, 'manifest entry for a narration id that no longer exists (orphan)');
  return { errors, stats };
}

function main() {
  const manifestFile = join(ROOT, 'narration', 'manifest.json');
  if (!existsSync(manifestFile)) { console.error('FAIL narration/manifest.json is missing'); process.exit(1); }
  const manifest = JSON.parse(readFileSync(manifestFile, 'utf8'));
  const voice = loadVoice(join(ROOT, manifest.voice || 'narration/voices/narrator-d.json'));
  const { errors, stats } = narrationProblems({ manifest, lines: narrationLines(), voice, requireAll: process.argv.includes('--require-all') });
  if (errors.length) {
    console.error(`${errors.length} narration violation(s):`);
    for (const e of errors.slice(0, 200)) console.error(`  - ${e}`);
    process.exit(1);
  }
  console.log(`ok narration: ${stats.checked} clip(s) up to date across ${stats.topics} topic(s); ${stats.words} words, ${(stats.seconds / 60).toFixed(1)} min audio, ${(stats.bytes / 1e6).toFixed(1)} MB; ${stats.qaFail} clip(s) shipped with a failing QA verdict (see narration/qa-report.json); ${stats.untouched} topic(s) not narrated yet`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) main();
