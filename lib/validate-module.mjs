#!/usr/bin/env node
// The user-module policy: the gate a chat-built module must pass before it is registered
// (claudedocs/module-builder-design.md, phase P1). Layered on lib/lesson-validator.mjs#validateLesson,
// plus what only a USER module needs: the input is JSON data and nothing else, a CLOSED typed schema,
// the data-only interactive types, and the depth policy (glossary, trails, predict, activity).
//
// Library:  validateModule(doc, { staticSlugs, root }) → { ok, errors: [{ path, message }] }
// CLI (what the web server runs, with a timeout):
//
//   node lib/validate-module.mjs [--static-slugs <file>] [--root <dir>]  < doc.json
//
//   stdin   ONE JSON document { slug, title, lesson, report_md, claims? } (≤ 1 MiB; claims: see claimsProblems)
//   stdout  ONE line of JSON   { "ok": bool, "errors": [{ "path": string, "message": string }] }
//   exit    0  ok — the module passes every rule (errors is [])
//           1  refused — the document was read, and breaks at least one rule (errors lists every one found)
//           2  bad input / cannot run — stdin is not JSON, is not an object, exceeds 1 MiB, an unknown
//              argument, or the validator's own files are missing; errors[0] says which. Never "ok".
//   --static-slugs <file>  the static topic slugs a module may not take, one per line ('#' comments and
//                          blank lines ignored). Default: the `const topics = [...]` slugs of <root>/app.js,
//                          read exactly as tests/validate-lessons.mjs reads them.
//   --root <dir>           where app.js and lesson-engine.js live (default: this file's parent directory).
//                          Both are REQUIRED at runtime even with --static-slugs: the [[term]] marker syntax
//                          is lesson-engine.js's own lessonTerms (with app.js's escapeHTML), run in a vm
//                          context, never re-implemented. So the web image must ship lib/*.mjs together
//                          with app.js and lesson-engine.js (it already serves both as web files).
//
// Guarantees: no network, no filesystem writes, no eval of the input — the input is parsed with
// JSON.parse and only ever read as data (the simulator type, whose `compute` is code, is refused).
// Error paths: schema/policy errors use `slug`, `title`, `report_md`, `lesson.<path>`; errors from the
// shared lesson rules keep that validator's own `lessonData["<slug>"]…` paths.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { ROOT, validateLesson, loadBuiltinSlugs } from './lesson-validator.mjs';

export const ALLOWED_INTERACTIVES = ['sorter', 'stepper', 'compare', 'sampler', 'payoff-matrix'];
// The lesson-kit.js types among them (payoff-matrix is a built-in of the engine, not a kit type).
export const ALLOWED_KIT_TYPES = ['sorter', 'stepper', 'compare', 'sampler'];
export const RESERVED_SLUGS = ['studio', 'modules', 'api', 'assets', 'mine', 'new'];
export const RESERVED_PREFIX = 'claim--'; // the chat threads of side-section claims (server/claim_chat.go)
export const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,63}$/;
export const LIMITS = { inputBytes: 1024 * 1024, lessonBytes: 256 * 1024, reportBytes: 200 * 1024, titleChars: 120, depth: 32, minGlossary: 4, stepperNodes: 64, claims: 400, claimsBytes: 200 * 1024, quoteChars: 1000 };
// stepperNodes: the shared stepper check walks every path (stack copied per node), so it is O(n²) in the chain length.
// Keys refused wherever they appear (property names AND user-chosen map keys), each with its own reason.
// A Map, not an object literal: `{ __proto__: … }` in a literal sets the prototype instead of a key.
const FORBIDDEN_KEYS = new Map([
  ['__proto__', 'key "__proto__" is forbidden (prototype pollution)'],
  ['constructor', 'key "constructor" is forbidden (prototype pollution)'],
  ['prototype', 'key "prototype" is forbidden (prototype pollution)'],
  ['compute', 'key "compute" is not allowed: modules are data-only (no simulator code)'],
]);
const MAP_KEY_RE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;

/* ---------- 1. JSON round-trip identity ---------- */

// What JSON.parse(JSON.stringify(value)) would NOT give back unchanged: functions, undefined, symbols,
// bigints, NaN/±Infinity, non-plain objects (class instances, Dates, Maps…), sparse arrays, accessors and
// symbol keys. A doc read from stdin can only hit NaN/Infinity (e.g. 1e400) and depth; the rest guards the
// in-process library call.
export function jsonProblems(value, path = '', depth = 0, out = []) {
  const at = path || '(root)';
  if (depth > LIMITS.depth) { out.push({ path: at, message: `nested deeper than ${LIMITS.depth} levels` }); return out; }
  const kind = typeof value;
  if (value === null || kind === 'string' || kind === 'boolean') return out;
  if (kind === 'number') { if (!Number.isFinite(value)) out.push({ path: at, message: `${value} is not a JSON number (NaN/Infinity do not survive a JSON round-trip)` }); return out; }
  if (kind !== 'object') { out.push({ path: at, message: `a ${kind} is not JSON data (it does not survive a JSON round-trip)` }); return out; }
  const proto = Object.getPrototypeOf(value);
  const isArray = Array.isArray(value);
  if (!isArray && proto !== Object.prototype && proto !== null) { out.push({ path: at, message: 'only plain objects and arrays are JSON data' }); return out; }
  if (Object.getOwnPropertySymbols(value).length) out.push({ path: at, message: 'symbol keys are not JSON data' });
  const descriptors = Object.getOwnPropertyDescriptors(value);
  for (const [key, descriptor] of Object.entries(descriptors)) {
    if (isArray && key === 'length') continue;
    const child = isArray ? `${path}[${key}]` : (path ? `${path}.${key}` : key);
    if (isArray && !/^(0|[1-9]\d*)$/.test(key)) { out.push({ path: child, message: 'arrays may not carry named properties' }); continue; }
    if (!('value' in descriptor)) { out.push({ path: child, message: 'accessor properties are not JSON data' }); continue; }
    if (!descriptor.enumerable) { out.push({ path: child, message: 'non-enumerable properties are not JSON data' }); continue; }
    jsonProblems(descriptor.value, child, depth + 1, out);
  }
  if (isArray) for (let i = 0; i < value.length; i += 1) if (!Object.hasOwn(value, i)) out.push({ path: `${path}[${i}]`, message: 'sparse array hole (becomes null in JSON)' });
  return out;
}

/* ---------- 2. closed typed schema (from the lesson-data.js schema comment) ---------- */

const str = { t: 'string' };
const num = { t: 'number' };
const int = { t: 'integer' };
const bool = { t: 'boolean' };
const arr = of => ({ t: 'array', of });
const map = (of, max = Infinity) => ({ t: 'map', of, max });
const obj = (keys, required = []) => ({ t: 'object', keys, required });
const oneOf = values => ({ t: 'enum', values });

const SOURCE = obj({ label: str, url: str }, ['label', 'url']);
const PAYOFFS = arr(arr(arr(num)));
const MATRIX_REF = obj({ interactive: str, payoffs: PAYOFFS, players: arr(str), moves: arr(str), unit: str });
const MC = obj({ prompt: str, matrix: MATRIX_REF, options: arr(obj({ text: str, correct: bool, misconception: str, feedback: str })) });
const KIT_COMMON = { type: str, prompt: str, observe: str, note: str, predict: obj({ prompt: str, options: arr(str) }) };
const INTERACTIVES = {
  'payoff-matrix': obj({
    type: str, players: arr(str), moves: arr(str), payoffs: PAYOFFS, unit: str, note: str, roundLabel: str,
    opponentScript: arr(int), opponentStrategy: oneOf(['script', 'tit-for-tat']), movePrompt: str, pastVerb: str, altLabel: str,
  }),
  sorter: obj({ ...KIT_COMMON, buckets: arr(obj({ id: str, label: str }, ['id', 'label'])), items: arr(obj({ id: str, text: str, bucket: str, why: str })) }),
  stepper: obj({ ...KIT_COMMON, start: str, nodes: map(obj({ text: str, choices: arr(obj({ label: str, to: str })) }), LIMITS.stepperNodes), minEndings: int }),
  compare: obj({ ...KIT_COMMON, facts: arr(obj({ id: str, label: str }, ['id', 'label'])), scenarios: arr(obj({ id: str, label: str, values: map(str) })) }),
  sampler: obj({ ...KIT_COMMON, trialLabel: str, outcomes: arr(obj({ label: str, weight: num }, ['label', 'weight'])), batches: arr(int), target: int, seed: int }),
};
const INTERACTIVE = { t: 'interactive' };
const CONCEPT = obj({
  id: str, title: str, takeaway: str, hook: str,
  predict: obj({ prompt: str, options: arr(str), reveal: str }),
  activity: obj({ id: str, placement: oneOf(['before-explain', 'after-example']), mode: oneOf(['play', 'deviations']) }),
  explain: arr(str), analogy: str, sources: arr(SOURCE),
  example: obj({ title: str, matrix: MATRIX_REF, steps: arr(obj({ text: str, highlight: arr(arr(int)) })) }),
  check: MC, retry: MC,
  trails: arr(obj({ id: str, q: str, a: str, sources: arr(SOURCE) })),
});
export const LESSON_SCHEMA = obj({
  title: str, minutes: num, scenario: obj({ name: str, setup: str }),
  interactives: map(INTERACTIVE), concepts: arr(CONCEPT),
  transfer: obj({ intro: str, check: MC, retry: MC }), recap: str,
  glossary: map(obj({ term: str, def: str, source: SOURCE })),
});
// Keys that exist in the BASE lesson schema but are refused here, with the reason (checked before "unknown").
const REFUSED_IN_MODULES = { visual: 'visual is not allowed in user modules (they have no infographic)' };

const describe = value => (value === null ? 'null' : Array.isArray(value) ? 'an array' : typeof value);
const isPlainObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);

export function schemaProblems(value, spec, path, out = []) {
  const bad = message => out.push({ path, message });
  switch (spec.t) {
    case 'string': if (typeof value !== 'string') bad(`must be a string (got ${describe(value)})`); return out;
    case 'number': if (typeof value !== 'number' || !Number.isFinite(value)) bad(`must be a finite number (got ${describe(value)})`); return out;
    case 'integer': if (!Number.isInteger(value)) bad(`must be an integer (got ${describe(value)}${typeof value === 'number' ? ` ${value}` : ''})`); return out;
    case 'boolean': if (typeof value !== 'boolean') bad(`must be a boolean (got ${describe(value)})`); return out;
    case 'enum': if (!spec.values.includes(value)) bad(`must be one of ${spec.values.join(' | ')}`); return out;
    case 'array':
      if (!Array.isArray(value)) { bad(`must be an array (got ${describe(value)})`); return out; }
      value.forEach((item, i) => schemaProblems(item, spec.of, `${path}[${i}]`, out));
      return out;
    case 'map':
      if (!isPlainObject(value)) { bad(`must be an object (got ${describe(value)})`); return out; }
      if (Object.keys(value).length > spec.max) { bad(`has ${Object.keys(value).length} entries (cap ${spec.max})`); return out; }
      for (const [key, item] of Object.entries(value)) {
        const at = `${path}.${key}`;
        if (FORBIDDEN_KEYS.has(key)) out.push({ path: at, message: FORBIDDEN_KEYS.get(key) });
        else if (!MAP_KEY_RE.test(key)) out.push({ path: at, message: 'key must be 1–64 letters, digits, "-" or "_", starting with a letter or digit' });
        else schemaProblems(item, spec.of, at, out);
      }
      return out;
    case 'object':
      if (!isPlainObject(value)) { bad(`must be an object (got ${describe(value)})`); return out; }
      for (const [key, item] of Object.entries(value)) {
        const at = `${path}.${key}`;
        if (FORBIDDEN_KEYS.has(key)) out.push({ path: at, message: FORBIDDEN_KEYS.get(key) });
        else if (Object.hasOwn(REFUSED_IN_MODULES, key) && spec === CONCEPT) out.push({ path: at, message: REFUSED_IN_MODULES[key] });
        else if (!Object.hasOwn(spec.keys, key)) out.push({ path: at, message: `unknown key "${key}" (the module schema is closed)` });
        else schemaProblems(item, spec.keys[key], at, out);
      }
      for (const key of spec.required) if (!Object.hasOwn(value, key)) out.push({ path: `${path}.${key}`, message: 'is required' });
      return out;
    case 'interactive': {
      if (!isPlainObject(value)) { bad(`must be an object (got ${describe(value)})`); return out; }
      const type = Object.hasOwn(value, 'type') ? value.type : undefined;
      if (typeof type !== 'string' || !Object.hasOwn(INTERACTIVES, type)) {
        out.push({ path: `${path}.type`, message: `interactive type ${JSON.stringify(type ?? null)} is not allowed in user modules (allowed: ${ALLOWED_INTERACTIVES.join(', ')})` });
        return out;
      }
      return schemaProblems(value, INTERACTIVES[type], path, out);
    }
    default: throw new Error(`schema: unknown spec ${spec.t}`);
  }
}

/* ---------- 3. module policy (beyond the base lesson rules) ---------- */

const httpsURL = url => {
  if (typeof url !== 'string' || !/^https:\/\/\S+$/.test(url)) return false;
  try { const parsed = new URL(url); return parsed.protocol === 'https:' && parsed.hostname.length > 0; } catch { return false; }
};

export function policyProblems(lesson) {
  const out = [];
  const bad = (path, message) => out.push({ path, message });
  const glossary = lesson.glossary;
  if (glossary == null) bad('lesson.glossary', `is required: a module needs ≥ ${LIMITS.minGlossary} glossary terms`);
  else if (Object.keys(glossary).length < LIMITS.minGlossary) bad('lesson.glossary', `has ${Object.keys(glossary).length} terms (a module needs ≥ ${LIMITS.minGlossary})`);
  (lesson.concepts || []).forEach((concept, ci) => {
    const at = `lesson.concepts[${ci}]`;
    if (concept.predict == null) bad(`${at}.predict`, 'is required on every concept of a module (a no-score prediction)');
    if (concept.activity == null) bad(`${at}.activity`, 'is required on every concept of a module (a hands-on activity)');
    if (concept.trails == null) bad(`${at}.trails`, 'is required on every concept of a module (2–4 dig-deeper trails)');
    (concept.sources || []).forEach((source, si) => { if (!httpsURL(source.url)) bad(`${at}.sources[${si}].url`, `must be an https:// URL (got ${JSON.stringify(source.url)})`); });
    (concept.trails || []).forEach((trail, ti) => (trail.sources || []).forEach((source, si) => {
      if (!httpsURL(source.url)) bad(`${at}.trails[${ti}].sources[${si}].url`, `must be an https:// URL (got ${JSON.stringify(source.url)})`);
    }));
  });
  for (const [key, entry] of Object.entries(glossary || {})) {
    if (entry.source && !httpsURL(entry.source.url)) bad(`lesson.glossary.${key}.source.url`, `must be an https:// URL (got ${JSON.stringify(entry.source.url)})`);
  }
  return out;
}

/* ---------- the whole gate ---------- */

const DOC_KEYS = ['slug', 'title', 'lesson', 'report_md'];
// Optional top-level keys. `claims` is where a module's evidence lives (P4): one entry per claim,
// { path, url, quote } — the lesson field the claim supports (e.g. "lesson.concepts[0].explain[1]",
// "lesson.glossary.<key>.def", "lesson.concepts[0].trails[1].a"), the https source it comes from, and a
// VERBATIM quote of that source. This validator checks only the SHAPE; which paths need a claim and
// whether each quote really is in the fetched source is the web server's claims gate (server/claims.go),
// because only it holds the fetched source text.
const OPTIONAL_DOC_KEYS = ['claims'];
const ALL_DOC_KEYS = [...DOC_KEYS, ...OPTIONAL_DOC_KEYS];
const CLAIM = obj({ path: str, url: str, quote: str }, ['path', 'url', 'quote']);

export function claimsProblems(claims) {
  const out = [];
  if (!Array.isArray(claims)) return [{ path: 'claims', message: `must be an array of { path, url, quote } (got ${describe(claims)})` }];
  if (claims.length > LIMITS.claims) return [{ path: 'claims', message: `has ${claims.length} entries (cap ${LIMITS.claims})` }];
  const bytes = Buffer.byteLength(JSON.stringify(claims), 'utf8');
  if (bytes > LIMITS.claimsBytes) return [{ path: 'claims', message: `is ${bytes} bytes of JSON (cap ${LIMITS.claimsBytes})` }];
  claims.forEach((claim, i) => {
    const at = `claims[${i}]`;
    const schema = schemaProblems(claim, CLAIM, at);
    if (schema.length) { out.push(...schema); return; }
    if (!/^lesson\.\S{1,200}$/.test(claim.path)) out.push({ path: `${at}.path`, message: 'must be the lesson field the claim supports, e.g. "lesson.concepts[0].explain[1]" (≤ 200 chars, no spaces)' });
    if (!httpsURL(claim.url)) out.push({ path: `${at}.url`, message: `must be an https:// URL (got ${JSON.stringify(claim.url)})` });
    if (!claim.quote.trim() || claim.quote.length > LIMITS.quoteChars) out.push({ path: `${at}.quote`, message: `must be a non-empty verbatim quote of ≤ ${LIMITS.quoteChars} characters` });
  });
  return out;
}

/**
 * doc = { slug, title, lesson, report_md, claims? }. Returns { ok, errors }. Stops after the first layer that
 * fails among (shape + JSON identity) → (size) → (schema), because the later layers assume the earlier
 * ones hold; slug/title/report problems are reported together with whichever layer is reached.
 */
export function validateModule(doc, { staticSlugs, root = ROOT } = {}) {
  if (!Array.isArray(staticSlugs)) throw new TypeError('validateModule: staticSlugs must be an array');
  const errors = [];
  const done = () => ({ ok: errors.length === 0, errors });
  if (!isPlainObject(doc)) { errors.push({ path: '(root)', message: `the document must be an object { ${DOC_KEYS.join(', ')} }` }); return done(); }
  errors.push(...jsonProblems(doc));
  if (errors.length) return done();
  for (const key of Object.keys(doc)) if (!ALL_DOC_KEYS.includes(key)) errors.push({ path: key, message: FORBIDDEN_KEYS.has(key) ? FORBIDDEN_KEYS.get(key) : `unknown key "${key}" (expected ${DOC_KEYS.join(', ')}, optional ${OPTIONAL_DOC_KEYS.join(', ')})` });
  for (const key of DOC_KEYS) if (!Object.hasOwn(doc, key)) errors.push({ path: key, message: 'is required' });
  if (Object.hasOwn(doc, 'claims')) errors.push(...claimsProblems(doc.claims));

  const { slug, title, lesson, report_md: report } = doc;
  if (Object.hasOwn(doc, 'slug')) {
    if (typeof slug !== 'string' || !SLUG_RE.test(slug)) errors.push({ path: 'slug', message: `must match ${SLUG_RE} (lowercase letters, digits, hyphens; 1–64 chars)` });
    else if (RESERVED_SLUGS.includes(slug)) errors.push({ path: 'slug', message: `"${slug}" is a reserved word (${RESERVED_SLUGS.join(', ')})` });
    else if (slug.startsWith(RESERVED_PREFIX)) errors.push({ path: 'slug', message: `must not start with "${RESERVED_PREFIX}", which is reserved` });
    else if (staticSlugs.includes(slug)) errors.push({ path: 'slug', message: `"${slug}" is already a built-in topic` });
  }
  if (Object.hasOwn(doc, 'title') && (typeof title !== 'string' || !title.trim() || title.length > LIMITS.titleChars)) errors.push({ path: 'title', message: `must be a non-empty string of ≤ ${LIMITS.titleChars} characters` });
  if (Object.hasOwn(doc, 'report_md')) {
    if (typeof report !== 'string' || !report.trim()) errors.push({ path: 'report_md', message: 'must be a non-empty string' });
    else if (Buffer.byteLength(report, 'utf8') > LIMITS.reportBytes) errors.push({ path: 'report_md', message: `is ${Buffer.byteLength(report, 'utf8')} bytes (cap ${LIMITS.reportBytes})` });
  }
  if (!Object.hasOwn(doc, 'lesson')) return done();
  if (!isPlainObject(lesson)) { errors.push({ path: 'lesson', message: `must be an object (got ${describe(lesson)})` }); return done(); }
  const lessonBytes = Buffer.byteLength(JSON.stringify(lesson), 'utf8');
  if (lessonBytes > LIMITS.lessonBytes) { errors.push({ path: 'lesson', message: `is ${lessonBytes} bytes of JSON (cap ${LIMITS.lessonBytes})` }); return done(); }
  const schema = schemaProblems(lesson, LESSON_SCHEMA, 'lesson');
  if (schema.length) { errors.push(...schema); return done(); }
  errors.push(...policyProblems(lesson));
  // The base rules use the slug in their paths and narration ids; with a bad slug, use a placeholder.
  const ruleSlug = typeof slug === 'string' && SLUG_RE.test(slug) ? slug : 'module';
  errors.push(...validateLesson(ruleSlug, lesson, { kitTypes: ALLOWED_KIT_TYPES, infographics: {}, root }));
  return done();
}

/* ---------- CLI ---------- */

export function readStaticSlugs(file) {
  return readFileSync(file, 'utf8').split('\n').map(line => line.trim()).filter(line => line && !line.startsWith('#'));
}

// Reads stdin up to `limit` bytes; null when it is longer (the rest is not read).
async function readStdin(limit) {
  const chunks = [];
  let total = 0;
  for await (const chunk of process.stdin) {
    total += chunk.length;
    if (total > limit) return null;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

async function cli(argv) {
  const emit = (code, errors) => { process.stdout.write(`${JSON.stringify({ ok: code === 0, errors })}\n`); process.exitCode = code; };
  const badInput = message => emit(2, [{ path: '(input)', message }]);
  let root = ROOT;
  let slugsFile = null;
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--root' && argv[i + 1]) root = resolve(argv[++i]);
    else if (argv[i] === '--static-slugs' && argv[i + 1]) slugsFile = argv[++i];
    else return badInput(`unknown argument ${JSON.stringify(argv[i])} (usage: validate-module.mjs [--static-slugs <file>] [--root <dir>] < doc.json)`);
  }
  let staticSlugs;
  try { staticSlugs = slugsFile ? readStaticSlugs(slugsFile) : loadBuiltinSlugs(root); } catch (error) { return badInput(`cannot read the static topic slugs: ${error.message}`); }
  const text = await readStdin(LIMITS.inputBytes);
  if (text == null) return badInput(`stdin exceeds ${LIMITS.inputBytes} bytes`);
  let doc;
  try { doc = JSON.parse(text); } catch (error) { return badInput(`stdin is not JSON: ${error.message}`); }
  if (!isPlainObject(doc)) return badInput(`stdin must be ONE JSON object { ${DOC_KEYS.join(', ')} } (got ${describe(doc)})`);
  let result;
  try { result = validateModule(doc, { staticSlugs, root }); } catch (error) { return badInput(`validator failed to run: ${error.message}`); }
  return emit(result.ok ? 0 : 1, result.errors);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) cli(process.argv.slice(2));
