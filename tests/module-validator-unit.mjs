#!/usr/bin/env node
// Unit tests for the user-module gate, lib/validate-module.mjs (claudedocs/module-builder-design.md, P1).
//
// Fixture: a REAL base lesson, lessons/evolution-of-cooperation.js (it uses only allowed interactives —
// payoff-matrix + sorter — and already has glossary + 2 trails per concept), JSON-round-tripped, then made
// module-shaped: its `visual`s removed, a `predict` added where a concept has none, and the one concept
// without an activity given the existing sorter. Case 1 proves the fixture itself passes.
//
// Every negative breaks ONE thing and must produce EXACTLY the listed errors (literal path + message), so a
// case cannot pass on some other rule's error. The CLI cases pin the stdin/stdout/exit-code contract.
//
//   node tests/module-validator-unit.mjs
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { ROOT, loadLessons, loadKitTypes, loadTopicSlugs } from '../lib/lesson-validator.mjs';
import { validateModule, ALLOWED_KIT_TYPES } from '../lib/validate-module.mjs';

const BASE = 'evolution-of-cooperation';
const STATIC = loadTopicSlugs();
const baseLesson = JSON.parse(JSON.stringify(loadLessons([`${BASE}.js`])[BASE]));
const CLI = join(ROOT, 'lib', 'validate-module.mjs');

function lesson() {
  const l = structuredClone(baseLesson);
  for (const c of l.concepts) {
    delete c.visual;
    c.predict ??= { prompt: 'What do you expect to happen?', options: ['More of it', 'Less of it'], reveal: 'It depends on what comes next.' };
    c.activity ??= { id: 'routes' };
  }
  return l;
}
const doc = (mutate = () => {}) => { const d = { slug: 'my-coop', title: 'Cooperation, my way', lesson: lesson(), report_md: '# Report\n\nCited text.\n' }; mutate(d); return d; };

// Remove a glossary entry AND every [[marker]] that resolves to it (key = explicit, else display lower-cased
// with spaces as hyphens), so the only thing that changes is the glossary size.
function dropTerm(l, key) {
  delete l.glossary[key];
  const strip = value => {
    if (typeof value === 'string') return value.replace(/\[\[([^\]|]+?)(?:\|([^\]]+?))?\]\]/g, (m, display, explicit) => ((explicit || display.toLowerCase().replace(/\s+/g, '-')) === key ? display : m));
    if (Array.isArray(value)) return value.map(strip);
    if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, k === 'glossary' ? v : strip(v)]));
    return value;
  };
  const stripped = strip(l);
  for (const k of Object.keys(l)) if (k !== 'glossary') l[k] = stripped[k];
}
const keepTerms = (l, n) => { for (const key of Object.keys(l.glossary).slice(n)) dropTerm(l, key); };
const defineOwn = (object, key, value) => Object.defineProperty(object, key, { value, enumerable: true, writable: true, configurable: true });
// Pad a narrated field with spaces (no words, no visible change) until the lesson JSON is exactly `bytes`.
function padLessonTo(l, bytes) {
  const now = Buffer.byteLength(JSON.stringify(l), 'utf8');
  l.concepts[0].analogy = `${l.concepts[0].analogy}${' '.repeat(bytes - now)}`;
  return l;
}

const W = 'lessonData["my-coop"]';
const httpURL = 'http://example.org/not-tls';
const cases = [
  // --- positives
  ['positive control: the module-shaped base lesson passes', doc(), []],
  ['boundary: exactly 4 glossary terms passes', doc(d => keepTerms(d.lesson, 4)), []],
  ['boundary: lesson JSON of exactly 262144 bytes passes', doc(d => padLessonTo(d.lesson, 256 * 1024)), []],
  ['boundary: report of exactly 204800 bytes passes', doc(d => { d.report_md = 'r'.repeat(200 * 1024); }), []],
  ['boundary: a 64-character slug passes', doc(d => { d.slug = `a${'b'.repeat(63)}`; }), []],
  // --- policy
  ['no glossary', doc(d => keepTerms(d.lesson, 0) || delete d.lesson.glossary), [{ path: 'lesson.glossary', message: 'is required: a module needs ≥ 4 glossary terms' }]],
  ['3 glossary terms', doc(d => keepTerms(d.lesson, 3)), [{ path: 'lesson.glossary', message: 'has 3 terms (a module needs ≥ 4)' }]],
  ['a concept with 1 trail', doc(d => { d.lesson.concepts[1].trails.length = 1; }), [{ path: `${W}.concepts[1] (eoc-reciprocity).trails`, message: 'needs 2–4 trails when present (has 1)' }]],
  ['a concept with no trails', doc(d => { delete d.lesson.concepts[2].trails; }), [{ path: 'lesson.concepts[2].trails', message: 'is required on every concept of a module (2–4 dig-deeper trails)' }]],
  ['a concept with no predict', doc(d => { delete d.lesson.concepts[0].predict; }), [{ path: 'lesson.concepts[0].predict', message: 'is required on every concept of a module (a no-score prediction)' }]],
  ['a concept with no activity', doc(d => { delete d.lesson.concepts[3].activity; }), [{ path: 'lesson.concepts[3].activity', message: 'is required on every concept of a module (a hands-on activity)' }]],
  ['a concept with no retry', doc(d => { delete d.lesson.concepts[0].retry; }), [{ path: `${W}.concepts[0] (eoc-puzzle).retry`, message: 'missing multiple-choice check' }]],
  ['no transfer', doc(d => { delete d.lesson.transfer; }), [{ path: W, message: 'transfer is missing' }]],
  ['http (not https) trail source', doc(d => { d.lesson.concepts[0].trails[0].sources[0].url = httpURL; }), [{ path: 'lesson.concepts[0].trails[0].sources[0].url', message: `must be an https:// URL (got "${httpURL}")` }]],
  ['http (not https) glossary source', doc(d => { Object.values(d.lesson.glossary)[0].source.url = httpURL; }), [{ path: `lesson.glossary.${Object.keys(baseLesson.glossary)[0]}.source.url`, message: `must be an https:// URL (got "${httpURL}")` }]],
  // --- closed schema
  ['a function smuggled in as a JSON key "compute"', doc(d => { d.lesson.interactives.routes.compute = 'return 1'; }), [{ path: 'lesson.interactives.routes.compute', message: 'key "compute" is not allowed: modules are data-only (no simulator code)' }]],
  ['__proto__ key on a concept', doc(d => defineOwn(d.lesson.concepts[0], '__proto__', { polluted: true })), [{ path: 'lesson.concepts[0].__proto__', message: 'key "__proto__" is forbidden (prototype pollution)' }]],
  ['__proto__ as a glossary (map) key', doc(d => defineOwn(d.lesson.glossary, '__proto__', { term: 'x', def: 'y', source: { label: 'l', url: 'https://e.org' } })), [{ path: 'lesson.glossary.__proto__', message: 'key "__proto__" is forbidden (prototype pollution)' }]],
  ['constructor key on an interactive', doc(d => { d.lesson.interactives.routes.constructor = 'x'; }), [{ path: 'lesson.interactives.routes.constructor', message: 'key "constructor" is forbidden (prototype pollution)' }]],
  ['string where a number is expected (payoff)', doc(d => { d.lesson.interactives.storms.payoffs[0][0][0] = '3'; }), [{ path: 'lesson.interactives.storms.payoffs[0][0][0]', message: 'must be a finite number (got string)' }]],
  ['number where a string is expected (hook)', doc(d => { d.lesson.concepts[0].hook = 7; }), [{ path: 'lesson.concepts[0].hook', message: 'must be a string (got number)' }]],
  ['extra unknown key', doc(d => { d.lesson.concepts[0].extra = 'x'; }), [{ path: 'lesson.concepts[0].extra', message: 'unknown key "extra" (the module schema is closed)' }]],
  ['simulator interactive', doc(d => { d.lesson.interactives.routes = { type: 'simulator', prompt: 'p', observe: 'o', inputs: [], outputs: [] }; }), [{ path: 'lesson.interactives.routes.type', message: 'interactive type "simulator" is not allowed in user modules (allowed: sorter, stepper, compare, sampler, payoff-matrix)' }]],
  ['pathway-lab interactive', doc(d => { d.lesson.interactives.routes = { type: 'pathway-lab', max: 3 }; }), [{ path: 'lesson.interactives.routes.type', message: 'interactive type "pathway-lab" is not allowed in user modules (allowed: sorter, stepper, compare, sampler, payoff-matrix)' }]],
  ['stepper with 65 nodes (cap 64)', doc(d => { d.lesson.interactives.routes = { type: 'stepper', prompt: 'p', observe: 'o', start: 'n0', nodes: Object.fromEntries(Array.from({ length: 65 }, (_, i) => [`n${i}`, { text: 't', choices: i < 64 ? [{ label: 'next', to: `n${i + 1}` }] : [] }])) }; }), [{ path: 'lesson.interactives.routes.nodes', message: 'has 65 entries (cap 64)' }]],
  ['visual present', doc(d => { d.lesson.concepts[0].visual = { panel: 0, caption: 'c' }; }), [{ path: 'lesson.concepts[0].visual', message: 'visual is not allowed in user modules (they have no infographic)' }]],
  // --- JSON round-trip identity (in-process callers; stdin can only reach NaN/Infinity, see the CLI cases)
  ['a real function value', doc(d => { d.lesson.interactives.routes.compute = () => 1; }), [{ path: 'lesson.interactives.routes.compute', message: 'a function is not JSON data (it does not survive a JSON round-trip)' }]],
  ['undefined value', doc(d => { d.lesson.recap = undefined; }), [{ path: 'lesson.recap', message: 'a undefined is not JSON data (it does not survive a JSON round-trip)' }]],
  ['NaN', doc(d => { d.lesson.minutes = NaN; }), [{ path: 'lesson.minutes', message: 'NaN is not a JSON number (NaN/Infinity do not survive a JSON round-trip)' }]],
  // --- sizes
  ['oversize lesson (cap + 1 byte)', doc(d => padLessonTo(d.lesson, 256 * 1024 + 1)), [{ path: 'lesson', message: 'is 262145 bytes of JSON (cap 262144)' }]],
  ['oversize report (cap + 1 byte)', doc(d => { d.report_md = 'r'.repeat(200 * 1024 + 1); }), [{ path: 'report_md', message: 'is 204801 bytes (cap 204800)' }]],
  // --- slug + document shape
  ...['Bad_Slug', '-leading', `a${'b'.repeat(64)}`, ''].map(slug => [`bad slug ${JSON.stringify(slug.length > 20 ? `${slug.length} chars` : slug)}`, doc(d => { d.slug = slug; }), [{ path: 'slug', message: 'must match /^[a-z0-9][a-z0-9-]{0,63}$/ (lowercase letters, digits, hyphens; 1–64 chars)' }]]),
  ['static-slug collision', doc(d => { d.slug = 'game-theory'; }), [{ path: 'slug', message: '"game-theory" is already a built-in topic' }]],
  ...['studio', 'modules', 'api', 'assets', 'mine', 'new'].map(slug => [`reserved slug "${slug}"`, doc(d => { d.slug = slug; }), [{ path: 'slug', message: `"${slug}" is a reserved word (studio, modules, api, assets, mine, new)` }]]),
  ['a claim thread slug', doc(d => { d.slug = 'claim--iron-mail'; }), [{ path: 'slug', message: 'must not start with "claim--", which is reserved' }]],
  ['unknown top-level key', doc(d => { d.owner = 'someone'; }), [{ path: 'owner', message: 'unknown key "owner" (expected slug, title, lesson, report_md, optional claims)' }]],
  // --- claims (P4): shape only; coverage + verbatim quotes are the server's claims gate
  ['claims: a well-formed claims array passes', doc(d => { d.claims = [{ path: 'lesson.concepts[0].explain[0]', url: 'https://example.org/a', quote: 'a verbatim sentence from the page' }]; }), []],
  ['claims: an empty array passes (coverage is the server gate)', doc(d => { d.claims = []; }), []],
  ['claims: not an array', doc(d => { d.claims = { path: 'x' }; }), [{ path: 'claims', message: 'must be an array of { path, url, quote } (got object)' }]],
  ['claims: missing quote', doc(d => { d.claims = [{ path: 'lesson.recap', url: 'https://example.org/a' }]; }), [{ path: 'claims[0].quote', message: 'is required' }]],
  ['claims: forged extra key (a verdict)', doc(d => { d.claims = [{ path: 'lesson.recap', url: 'https://example.org/a', quote: 'q', verified: true }]; }), [{ path: 'claims[0].verified', message: 'unknown key "verified" (the module schema is closed)' }]],
  ['claims: http url', doc(d => { d.claims = [{ path: 'lesson.recap', url: httpURL, quote: 'q' }]; }), [{ path: 'claims[0].url', message: `must be an https:// URL (got "${httpURL}")` }]],
  ['claims: path outside the lesson', doc(d => { d.claims = [{ path: 'report_md', url: 'https://example.org/a', quote: 'q' }]; }), [{ path: 'claims[0].path', message: 'must be the lesson field the claim supports, e.g. "lesson.concepts[0].explain[1]" (≤ 200 chars, no spaces)' }]],
  ['claims: blank quote', doc(d => { d.claims = [{ path: 'lesson.recap', url: 'https://example.org/a', quote: '   ' }]; }), [{ path: 'claims[0].quote', message: 'must be a non-empty verbatim quote of ≤ 1000 characters' }]],
  ['claims: 1001-char quote', doc(d => { d.claims = [{ path: 'lesson.recap', url: 'https://example.org/a', quote: 'q'.repeat(1001) }]; }), [{ path: 'claims[0].quote', message: 'must be a non-empty verbatim quote of ≤ 1000 characters' }]],
  ['claims: 401 entries (cap 400)', doc(d => { d.claims = Array.from({ length: 401 }, () => ({ path: 'lesson.recap', url: 'https://example.org/a', quote: 'q' })); }), [{ path: 'claims', message: 'has 401 entries (cap 400)' }]],
  ['missing report_md', doc(d => { delete d.report_md; }), [{ path: 'report_md', message: 'is required' }]],
];

let failed = 0;
let total = 0;
const result = (ok, name, why) => { total += 1; if (!ok) failed += 1; console.log(ok ? `PASS ${name}` : `FAIL ${name}: ${why}`); };

for (const [name, input, want] of cases) {
  const got = validateModule(input, { staticSlugs: STATIC });
  const ok = isDeepStrictEqual(got.errors, want) && got.ok === (want.length === 0);
  result(ok, `module[${name}]`, `expected ${JSON.stringify(want)}, got ${JSON.stringify(got)}`.slice(0, 1500));
}

// Invariant guard (not a regression test): the allowed kit types are real lesson-kit.js types, and the
// fixture's base lesson still uses only allowed interactives (else case 1 would be testing a doctored lesson).
const kit = Object.keys(loadKitTypes());
result(ALLOWED_KIT_TYPES.every(type => kit.includes(type)), 'module[allowed kit types exist in lesson-kit.js]', `kit has ${kit.join(', ')}`);
result(Object.values(baseLesson.interactives).every(i => ['payoff-matrix', 'sorter'].includes(i.type)), `module[${BASE} uses only payoff-matrix + sorter]`, 'base lesson changed; pick another fixture');

/* ---------- CLI contract ---------- */

const scratch = mkdtempSync(join(tmpdir(), 'rh-module-cli-'));
try {
  const run = (input, args = []) => {
    const r = spawnSync(process.execPath, [CLI, ...args], { input, cwd: scratch, encoding: 'utf8', timeout: 30000 });
    let json = null;
    try { json = JSON.parse(r.stdout); } catch { /* reported below */ }
    return { code: r.status, stdout: r.stdout, stderr: r.stderr, json };
  };
  const cli = (name, input, args, wantCode, check) => {
    const r = run(input, args);
    const lines = r.stdout.split('\n').filter(Boolean).length;
    const ok = r.code === wantCode && r.json && lines === 1 && r.json.ok === (wantCode === 0) && Array.isArray(r.json.errors) && check(r.json.errors);
    result(ok, `cli[${name}]`, `exit ${r.code} (want ${wantCode}), stdout ${JSON.stringify(r.stdout.slice(0, 400))}, stderr ${JSON.stringify(r.stderr.slice(0, 400))}`);
  };
  const okDoc = JSON.stringify(doc());
  {
    const r = run(okDoc);
    result(r.code === 0 && r.stdout === '{"ok":true,"errors":[]}\n', 'cli[valid module → exit 0, stdout exactly {"ok":true,"errors":[]}]', `exit ${r.code}, stdout ${JSON.stringify(r.stdout)} ${r.stderr}`);
  }
  cli('refusal → exit 1 with the rule\'s error', JSON.stringify(doc(d => { d.slug = 'studio'; })), [], 1, e => isDeepStrictEqual(e, [{ path: 'slug', message: '"studio" is a reserved word (studio, modules, api, assets, mine, new)' }]));
  cli('raw "__proto__" key in the JSON text → exit 1', okDoc.replace(/^\{/, '{"__proto__":{"polluted":true},'), [], 1, e => isDeepStrictEqual(e, [{ path: '__proto__', message: 'key "__proto__" is forbidden (prototype pollution)' }]));
  cli('1e400 (parses to Infinity) → exit 1', okDoc.replace(/"minutes":\d+/, '"minutes":1e400'), [], 1, e => isDeepStrictEqual(e, [{ path: 'lesson.minutes', message: 'Infinity is not a JSON number (NaN/Infinity do not survive a JSON round-trip)' }]));
  cli('not JSON → exit 2', 'window.lessonData = {}', [], 2, e => e.length === 1 && e[0].path === '(input)' && e[0].message.startsWith('stdin is not JSON'));
  cli('empty stdin → exit 2', '', [], 2, e => e.length === 1 && e[0].message.startsWith('stdin is not JSON'));
  cli('a JSON array → exit 2', '[]', [], 2, e => isDeepStrictEqual(e, [{ path: '(input)', message: 'stdin must be ONE JSON object { slug, title, lesson, report_md } (got an array)' }]));
  cli('stdin over 1 MiB → exit 2', `{"x":"${'a'.repeat(1024 * 1024)}"}`, [], 2, e => isDeepStrictEqual(e, [{ path: '(input)', message: 'stdin exceeds 1048576 bytes' }]));
  cli('unknown argument → exit 2', okDoc, ['--frobnicate'], 2, e => e.length === 1 && e[0].message.startsWith('unknown argument "--frobnicate"'));
  cli('--root without app.js → exit 2', okDoc, ['--root', scratch], 2, e => e.length === 1 && e[0].message.startsWith('cannot read the static topic slugs'));
  const slugsFile = join(scratch, '..', `rh-module-cli-slugs-${process.pid}.txt`);
  writeFileSync(slugsFile, '# static topics\nmy-coop\n\nother-topic\n');
  try {
    cli('--static-slugs file is honoured (my-coop listed → exit 1)', okDoc, ['--static-slugs', slugsFile], 1, e => isDeepStrictEqual(e, [{ path: 'slug', message: '"my-coop" is already a built-in topic' }]));
    cli('--static-slugs file REPLACES app.js (game-theory not listed → exit 0)', JSON.stringify(doc(d => { d.slug = 'game-theory'; })), ['--static-slugs', slugsFile], 0, e => e.length === 0);
  } finally { rmSync(slugsFile, { force: true }); }
  result(readdirSync(scratch).length === 0, 'cli[writes nothing to its working directory]', readdirSync(scratch).join(', '));
} finally {
  rmSync(scratch, { recursive: true, force: true });
}

console.log(`\n${total - failed} passed, ${failed} failed, ${total} total`);
process.exit(failed ? 1 : 0);
