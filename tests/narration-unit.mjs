#!/usr/bin/env node
// Unit tests for the narration build tooling (narration/lib/*), pinned to LITERAL expectations. Zero deps.
//   node tests/narration-unit.mjs     — prints PASS/FAIL per test, exits 1 on any failure
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { narrationLines, ROOT } from '../narration/lib/lines.mjs';
import { narrationProblems } from './validate-narration.mjs';
import { compareWords, speakToken, spokenText, tokenize } from '../narration/lib/speak.mjs';
import { align, passes, score, verdict } from '../narration/lib/align.mjs';
import { clipKey, loadVoice } from '../narration/lib/clipkey.mjs';
import { bakeRunner, bakeTarget } from '../narration/lib/bake-config.mjs';

let failed = 0, passed = 0;
function test(name, fn) {
  try { fn(); console.log(`PASS ${name}`); passed += 1; } catch (error) { console.log(`FAIL ${name}: ${error.message}`); failed += 1; }
}
function eq(got, want, what) {
  if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
}

const SAMPLE = 'To model one, write down four things. The players: you and Ben. Their strategies: keep $4 or cut to $3. The payoffs: how each of you ranks every outcome. The rules: you both choose at once, without seeing the other\'s board.';
const ASR = JSON.parse(readFileSync(join(ROOT, 'tests', 'fixtures', 'asr-voice-d-or-or.json'), 'utf8')).words;

test('unit[speak] symbols the voice mangles are spelled out', () => {
  const cases = {
    '$4': 'four dollars', '$1,102.50.': 'one thousand one hundred two dollars and fifty cents.', '£100.': 'one hundred pounds.',
    '31%.': 'thirty-one percent.', '−1;': 'minus one;', '+$20': 'plus twenty dollars', '×': 'times', '≈': 'is about',
    '10×': 'ten times', '1990s,': 'nineteen nineties,', '20th': 'twentieth', '9:55': 'nine fifty-five', '1938': 'nineteen thirty-eight',
    '2024': 'twenty twenty-four', '80–100': 'eighty to one hundred', 'N3,': 'N three,', '50/50': 'fifty-fifty', 'WHO’s': 'W.H.O.’s',
    'board:': 'board:', 'who': 'who', '“90%': '“ninety percent', '0.25%': 'zero point two five percent',
  };
  for (const [page, spoken] of Object.entries(cases)) eq(speakToken(page), spoken, page);
});

test('unit[compare] spellings and apostrophe glyphs fold; short words are left alone', () => {
  eq(compareWords('Localised licence colour Ben’s Ben†s $4 four your unpractised'), ['localized', 'license', 'color', 'bens', 'bens', 'four', 'dollars', 'four', 'your', 'unpracticed'], 'fold');
});

test('unit[tokenize] one token per spoken chunk, punctuation-only chunks skipped, spans exact', () => {
  const text = 'Keep **$4** — or cut. 5 − 3 = 2';
  const toks = tokenize(text);
  eq(toks.map(t => t.w), ['Keep', '**$4**', 'or', 'cut.', '5', '−', '3', '=', '2'], 'tokens');
  for (const t of toks) eq(text.slice(t.charStart, t.charEnd), t.w, 'span');
  eq(spokenText('keep $4 — or cut to $3.'), 'keep four dollars or cut to three dollars.', 'spoken');
});

test('unit[qa] the known-bad sample clip fails: dropped "dollars", repeated "or"', () => {
  const s = score(SAMPLE, ASR);
  eq(s.dropped, ['dollars'], 'dropped');
  eq(s.repeated, ['or'], 'repeated');
  eq(passes(s), false, 'passes');
  eq([s.matched, s.total], [42, 43], 'matched/total');
});

test('unit[qa] a faithful transcript passes; an unrelated one scores near zero', () => {
  const faithful = compareWords(spokenText(SAMPLE)).map((w, i) => ({ w, start: i * 0.3, end: i * 0.3 + 0.25 }));
  const s = score(SAMPLE, faithful);
  eq([s.rate, passes(s)], [1, true], 'faithful');
  const other = 'hi there welcome back today we are going to take this one step at a time'.split(' ').map((w, i) => ({ w, start: i, end: i + 0.5 }));
  const o = score(SAMPLE, other);
  if (o.rate > 0.15) throw new Error(`unrelated transcript scored ${o.rate}`);
});

test('unit[align] one timing per page token, page words, monotonic, matches ASR times', () => {
  const words = align(SAMPLE, ASR, 14.79);
  eq(words.length, tokenize(SAMPLE).length, 'count');
  eq(words.map(w => w.w), tokenize(SAMPLE).map(t => t.w), 'page words');
  for (let i = 1; i < words.length; i++) if (words[i].start < words[i - 1].start) throw new Error(`word ${i} goes backwards`);
  const dollar4 = words.find(w => w.w === '$4');
  const four = ASR.find(a => a.w.replace(/\W/g, '').toLowerCase() === 'four' && a.start > 5);
  eq(dollar4.start, four.start, '"$4" starts where "four" was heard');
  const cut = words.find(w => w.w === 'cut');
  const heardCut = ASR.find(a => a.w.replace(/\W/g, '').toLowerCase() === 'cut');
  eq([cut.start, cut.end], [heardCut.start, heardCut.end], '"cut" takes its heard span exactly');
});

test('unit[clipkey] copy of the bake runner clipKey reproduces the 2026-12-12 sample bake key', () => {
  eq(clipKey(loadVoice(), SAMPLE).slice(0, 12), '999f599dba4c', 'sample key (bake runner log)');
  if (clipKey(loadVoice(), SAMPLE, 1235) === clipKey(loadVoice(), SAMPLE)) throw new Error('seed is not part of the key');
  if (clipKey(loadVoice(), `${SAMPLE} `) === clipKey(loadVoice(), SAMPLE)) throw new Error('text is not part of the key');
});

test('unit[qa] a prompted second opinion settles substitutions but never clears a dropped or repeated word', () => {
  const faithful = compareWords(spokenText(SAMPLE)).map((w, i) => ({ w, start: i * 0.3, end: i * 0.3 + 0.25 }));
  const v = verdict(SAMPLE, ASR, faithful);
  eq([v.pass, v.by, v.dropped, v.repeated], [false, 'unprompted', ['dollars'], ['or']], 'or-or clip stays failed');
  const misheard = faithful.map(x => (x.w === 'ben' ? { ...x, w: 'bin' } : x.w === 'model' ? { ...x, w: 'muddle' } : x));
  eq(passes(score(SAMPLE, misheard)), false, 'precondition: "Ben"/"model" heard as "bin"/"muddle" fails unprompted');
  const r = verdict(SAMPLE, misheard, faithful);
  eq([r.pass, r.by], [true, 'prompted second opinion'], 'substitution settled by the prompted pass');
  eq(verdict(SAMPLE, misheard, misheard).pass, false, 'a prompted pass that hears the same thing does not rescue it');
  const clitic = faithful.flatMap(x => (x.w === 'others' ? [{ ...x, w: 'other' }, { ...x, w: "'s" }] : [x]));
  eq(passes(score(SAMPLE, clitic)), true, 'whisper\'s split clitic ("other" + "\'s") is glued back');
});

test('unit[qa] whisper\'s split number tokens are glued back ("$1" ",050", "90" "%", "1" ".2")', () => {
  const text = 'It shows $1,102.50 at 5% a year: $1,000 × 1.2 = $1,200, about 90% likely.';
  const heardAs = ['It', 'shows', '$1', ',102', '.50', 'at', '5', '%', 'a', 'year.', '$1', ',000', 'times', '1', '.2', 'equals', '$1', ',200,', 'about', '90', '%', 'likely.'];
  const s = score(text, heardAs.map((w, i) => ({ w, start: i * 0.3, end: i * 0.3 + 0.25 })));
  eq([s.rate, s.dropped, passes(s)], [1, [], true], `split tokens (diffs ${JSON.stringify(s.diffs)})`);
});

test('unit[qa] a digit+letters token ("3pm", "11pm") is spoken once, never recursed (batch 8 stack overflow)', () => {
  const fx = JSON.parse(readFileSync(join(ROOT, 'tests', 'fixtures', 'asr-3pm-stack-overflow.json'), 'utf8'));
  eq(compareWords('3pm, 11pm 24x7'), ['three', 'pm', 'eleven', 'pm', 'twenty', 'four', 'x', 'seven'], 'digit+letters words');
  const s = score(fx.text, fx.words); // threw RangeError: Maximum call stack size exceeded
  if (!(s.rate > 0.9)) throw new Error(`the crashing clip scored ${s.rate} (diffs ${JSON.stringify(s.diffs)})`);
});

// The committed manifest against the lessons, with ONE thing changed per case.
function committed() {
  const manifest = JSON.parse(readFileSync(join(ROOT, 'narration', 'manifest.json'), 'utf8'));
  const lines = narrationLines();
  const narrated = lines.filter(l => manifest.topics.includes(l.slug));
  if (!narrated.length) throw new Error('no narrated topic in narration/manifest.json');
  return { manifest, lines, narrated, voice: loadVoice() };
}

test('unit[stale] editing one word of a lesson flags exactly that line as STALE', () => {
  const { manifest, lines, narrated, voice } = committed();
  eq(narrationProblems({ manifest, lines, voice }).errors, [], 'precondition: the committed manifest is clean');
  const target = narrated[Math.floor(narrated.length / 2)];
  const edited = lines.map(l => (l.id === target.id ? { ...l, text: l.text.replace(/\b[A-Za-z]{4,}\b/, 'zebra') } : l));
  if (edited.find(l => l.id === target.id).text === target.text) throw new Error('fixture: the edit changed nothing');
  const { errors } = narrationProblems({ manifest, lines: edited, voice });
  eq(errors.length, 1, `one problem (got ${JSON.stringify(errors)})`);
  if (!errors[0].startsWith(`${target.id}: STALE clip`)) throw new Error(`want "${target.id}: STALE clip…", got ${errors[0]}`);
});

test('unit[validator] a missing entry, a short timing file and a non-monotonic time are each flagged', () => {
  const { manifest, lines, narrated, voice } = committed();
  const [a, b, c] = [narrated[0], narrated[1], narrated[2]];
  const clips = { ...manifest.clips };
  delete clips[a.id];
  const tmpB = join('narration', '.unit-short.json'), tmpC = join('narration', '.unit-backwards.json');
  const tb = JSON.parse(readFileSync(join(ROOT, manifest.clips[b.id].timing), 'utf8'));
  writeFileSync(join(ROOT, tmpB), JSON.stringify({ ...tb, words: tb.words.slice(0, -1) }));
  const tc = JSON.parse(readFileSync(join(ROOT, manifest.clips[c.id].timing), 'utf8'));
  const words = tc.words.map(w => ({ ...w }));
  words[2].start = words[1].start - 0.05;
  writeFileSync(join(ROOT, tmpC), JSON.stringify({ ...tc, words }));
  try {
    clips[b.id] = { ...clips[b.id], timing: tmpB };
    clips[c.id] = { ...clips[c.id], timing: tmpC };
    const { errors } = narrationProblems({ manifest: { ...manifest, clips }, lines, voice });
    const of = id => errors.filter(e => e.startsWith(`${id}: `));
    eq(of(a.id).length === 1 && of(a.id)[0].includes('no manifest entry'), true, `missing entry (${of(a.id)})`);
    eq(of(b.id).length === 1 && of(b.id)[0].includes(`timing has ${tb.words.length - 1} words, the page shows ${tb.words.length} tokens`), true, `short timing (${of(b.id)})`);
    eq(of(c.id).some(e => e.includes('word 2 starts at') && e.includes('must be monotonic')), true, `backwards time (${of(c.id)})`);
    eq(errors.length, of(a.id).length + of(b.id).length + of(c.id).length, `nothing else flagged (${errors})`);
  } finally { rmSync(join(ROOT, tmpB), { force: true }); rmSync(join(ROOT, tmpC), { force: true }); }
});

// Re-baking needs a GPU bake runner the repo does not ship: every location is explicit env, with no
// default cluster, node or path (the shipped audio needs none of it).
function throwsWith(fn, re, what) {
  let err = null;
  try { fn(); } catch (e) { err = e; }
  if (!err) throw new Error(`${what}: did not throw`);
  if (!re.test(err.message)) throw new Error(`${what}: threw ${JSON.stringify(err.message)}, want ${re}`);
}
const bakeTmp = mkdtempSync(join(tmpdir(), 'rh-bake-config-'));
process.on('exit', () => rmSync(bakeTmp, { recursive: true, force: true }));
const kcFile = join(bakeTmp, 'kubeconfig');
writeFileSync(kcFile, 'apiVersion: v1\n');

test('unit[bake-config] target: both RH_BAKE_KUBECONFIG and RH_BAKE_NODE are required, no default', () => {
  throwsWith(() => bakeTarget({}), /missing: RH_BAKE_KUBECONFIG and RH_BAKE_NODE\./, 'neither set');
  // No implicit fallback (KUBECONFIG, a cluster-specific variable or a hard-coded node).
  throwsWith(() => bakeTarget({ KUBECONFIG: kcFile }), /missing: RH_BAKE_KUBECONFIG and RH_BAKE_NODE\./, 'only KUBECONFIG set');
  throwsWith(() => bakeTarget({ RH_BAKE_KUBECONFIG: kcFile }), /missing: RH_BAKE_NODE\./, 'node missing');
  throwsWith(() => bakeTarget({ RH_BAKE_NODE: 'gpu-1' }), /missing: RH_BAKE_KUBECONFIG\./, 'kubeconfig missing');
  throwsWith(() => bakeTarget({ RH_BAKE_KUBECONFIG: join(bakeTmp, 'nope'), RH_BAKE_NODE: 'gpu-1' }), /RH_BAKE_KUBECONFIG.*not an existing file/, 'kubeconfig path absent');
  eq(bakeTarget({ RH_BAKE_KUBECONFIG: kcFile, RH_BAKE_NODE: 'gpu-node-7' }), { kc: kcFile, node: 'gpu-node-7' }, 'both set');
});

test('unit[bake-config] runner: RH_BAKE_RUNNER_DIR is required and must hold ad/bake.mjs', () => {
  throwsWith(() => bakeRunner({}), /set RH_BAKE_RUNNER_DIR/, 'unset');
  throwsWith(() => bakeRunner({ RH_BAKE_RUNNER_DIR: bakeTmp }), /has no ad\/bake\.mjs/, 'dir without the script');
  const dir = join(bakeTmp, 'runner');
  mkdirSync(join(dir, 'ad'), { recursive: true });
  writeFileSync(join(dir, 'ad', 'bake.mjs'), '');
  eq(bakeRunner({ RH_BAKE_RUNNER_DIR: dir }), { dir, script: join(dir, 'ad', 'bake.mjs') }, 'set');
});

console.log(`\n${passed} passed, ${failed} failed, ${passed + failed} total`);
process.exit(failed ? 1 : 0);
