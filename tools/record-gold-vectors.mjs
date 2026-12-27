#!/usr/bin/env node
// Record REAL embedding vectors for the book gold set (claudedocs/book-mapping-design.md §7 P4 step 1),
// so the gap-matrix thresholds (server/bookgaps.go, PROVISIONAL) can be retuned offline on real
// cosines: go test -tags goldvectors -run TestGoldRetune -count=1 -v . (in server/).
//
//   node tools/record-gold-vectors.mjs --dry-run            # plan + worst case; no network, no key
//   OPENROUTER_API_KEY=… node tools/record-gold-vectors.mjs  # record what is missing
//
// What is embedded: server/testdata/books/vectors/texts.json, written by the Go side
// (GOLD_TEXTS_WRITE=1 go test -tags goldvectors -run TestGoldEmbedTexts .) from the server's own text
// construction (bookgaps.go mapBook: topicEmbedText, linkConceptText, chapter titles, embedText), so
// the inputs are byte-identical to production's. Each text's key is checked (sha256 of the text, as
// textKey) before anything is sent; a text the server would have trimmed or cut is refused.
//
// Where it writes (same directory): <model>.json (the index: keys, dims, sha256 of the data, a record
// of every run with OpenRouter's usage and the answer's shape) and <model>.f32 (float32 little-endian,
// one row per key). A text that already has a vector is not sent again; a run stopped part-way keeps
// every batch it finished.
//
// 🔴 Guards (as tools/crosscheck-books.mjs):
//   - the key is read ONLY from OPENROUTER_API_KEY: no flag takes it, an argument that looks like a key
//     is refused, and it is never printed or written (errors have it replaced by [key]);
//   - a HARD cap of $0.05 per run (CAP_USD; --cap may lower it, never raise it). Before every call its
//     worst case is reserved as server/bookembed.go does: every request byte a token, plus 16 per request
//     and 8 per input (llmproxy.go estimateInputTokens), at the model's HIGHEST listed prompt price
//     (GET /embeddings/models; unlisted or unpriced = refused), plus any per-request price. A call that
//     does not fit in what is left is not sent. Settled at usage.cost, else the full reservation;
//   - the body is exactly what the server sends, {model, input, encoding_format: "float"}: no plugins,
//     no provider routing, nothing else.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Budget, modelPrice } from './crosscheck-books.mjs';

export const CAP_USD = 0.05;
export const UPSTREAM = 'https://openrouter.ai/api/v1';
export const BATCH = 64; // server/bookembed.go embedBatch
const MAX_TEXT_BYTES = 6000; // bookembed.go maxEmbedTextBytes
const MAX_DIMS = 8192;
const TOKENS_PER_REQUEST = 16; // server/llmproxy.go
const TOKENS_PER_INPUT = 8;
// --dry-run only (no network): baai/bge-m3 on GET /api/v1/embeddings/models, read 2026-12-26. A real
// run reads the live price.
export const DRY_RUN_PRICE = { prompt: 0.01e-6, completion: 0, request: 0 };

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const DEFAULT_DIR = join(ROOT, 'server', 'testdata', 'books', 'vectors');

export const modelFile = model => model.replaceAll('/', '__');
const sha256 = b => createHash('sha256').update(b).digest('hex');

// ---------------------------------------------------------------- inputs (pure)

// checkTexts: texts.json as the Go side wrote it. Every key must be sha256(text) and every text must
// be what embedText would send unchanged (trimmed, at most MAX_TEXT_BYTES), or nothing is sent.
export function checkTexts(doc) {
  if (doc?.schema !== 1 || typeof doc.model !== 'string' || !doc.model || !Array.isArray(doc.texts)) throw new Error('texts.json: bad header');
  const seen = new Set();
  for (const [i, t] of doc.texts.entries()) {
    if (typeof t?.text !== 'string' || !t.text) throw new Error(`texts.json: text ${i} is empty`);
    if (t.text !== t.text.trim() || Buffer.byteLength(t.text, 'utf8') > MAX_TEXT_BYTES) throw new Error(`texts.json: text ${i} is not what the server sends (untrimmed or over ${MAX_TEXT_BYTES} bytes)`);
    if (t.key !== sha256(Buffer.from(t.text, 'utf8'))) throw new Error(`texts.json: text ${i}'s key is not sha256(text): regenerate it with TestGoldEmbedTexts`);
    if (seen.has(t.key)) throw new Error(`texts.json: text ${i} repeats a key`);
    seen.add(t.key);
  }
  return doc;
}

// goJSONBytes: the request's size as Go's encoding/json writes it (it escapes <, >, & and U+2028/9 as
// \u00XX, 6 bytes each), so the worst case is never below the server's estimate.
export function goJSONBytes(body) {
  return Buffer.byteLength(JSON.stringify(body).replace(/[<>&\u2028\u2029]/g, '\\u0000'), 'utf8');
}

export function requestBody(model, texts) {
  return { model, input: texts.slice(), encoding_format: 'float' };
}

export function worstCaseUSD(body, price) {
  return (goJSONBytes(body) + TOKENS_PER_REQUEST + TOKENS_PER_INPUT * body.input.length) * price.prompt + (price.request || 0);
}

// plan: the texts still without a vector, in batches, with each call's worst case.
export function plan(doc, have, price, batch = BATCH) {
  const missing = doc.texts.filter(t => !have.has(t.key));
  const calls = [];
  for (let i = 0; i < missing.length; i += batch) {
    const items = missing.slice(i, i + batch);
    const body = requestBody(doc.model, items.map(t => t.text));
    calls.push({ items, body, worst: worstCaseUSD(body, price) });
  }
  return { total: doc.texts.length, have: doc.texts.length - missing.length, missing: missing.length, calls, worst: calls.reduce((s, c) => s + c.worst, 0) };
}

// ---------------------------------------------------------------- answers (pure)

// vectorsOf: one finite, same-length vector per input, by index (as bookembed.go vectorsOf).
export function vectorsOf(n, answer, dims = 0) {
  const data = answer?.data;
  if (!Array.isArray(data) || data.length !== n) throw new Error(`embeddings upstream: ${Array.isArray(data) ? data.length : 'no'} vectors for ${n} texts`);
  const out = new Array(n).fill(null);
  for (const d of data) {
    if (!Number.isInteger(d?.index) || d.index < 0 || d.index >= n || out[d.index]) throw new Error(`embeddings upstream: bad or repeated index ${d?.index}`);
    const e = d.embedding;
    if (!Array.isArray(e) || e.length === 0 || e.length > MAX_DIMS || (dims && e.length !== dims)) throw new Error(`embeddings upstream: a vector of ${Array.isArray(e) ? e.length : 'no'} dimensions`);
    dims = e.length;
    if (!e.every(x => typeof x === 'number' && Number.isFinite(x))) throw new Error('embeddings upstream: a non-finite component');
    out[d.index] = Float32Array.from(e);
  }
  return out;
}

// shapeOf: what the answer looked like (keys and types only, never values but usage's numbers), recorded
// so the server's parsing (bookembed.go: data[].index/embedding, usage.cost/prompt_tokens) is checked
// against a real answer.
export function shapeOf(answer) {
  const typ = v => (Array.isArray(v) ? 'array' : v === null ? 'null' : typeof v);
  const keys = o => (o && typeof o === 'object' ? Object.fromEntries(Object.keys(o).sort().map(k => [k, typ(o[k])])) : null);
  const top = keys(answer) || {};
  return { top, data0: keys(answer?.data?.[0]), usage: answer?.usage && typeof answer.usage === 'object' ? answer.usage : null };
}

// ---------------------------------------------------------------- the store

export function readStore(dir, model) {
  const idxPath = join(dir, `${modelFile(model)}.json`);
  if (!existsSync(idxPath)) return { schema: 1, model, dims: 0, count: 0, f32: `${modelFile(model)}.f32`, f32_sha256: sha256(Buffer.alloc(0)), keys: [], runs: [], rows: [] };
  const idx = JSON.parse(readFileSync(idxPath, 'utf8'));
  const data = readFileSync(join(dir, idx.f32));
  if (idx.model !== model || idx.count !== idx.keys.length || sha256(data) !== idx.f32_sha256 || data.length !== idx.count * idx.dims * 4) {
    throw new Error(`${idxPath}: damaged (model, count or sha256 does not match its data); refusing to add to it`);
  }
  const rows = [];
  for (let i = 0; i < idx.count; i++) {
    const v = new Float32Array(idx.dims);
    for (let j = 0; j < idx.dims; j++) v[j] = data.readFloatLE((i * idx.dims + j) * 4);
    rows.push(v);
  }
  return { ...idx, rows };
}

// serialize: the bytes of the index and the data (pure; the format server/goldvectors_test.go reads).
export function serialize(store) {
  const data = Buffer.alloc(store.rows.length * store.dims * 4);
  store.rows.forEach((v, i) => v.forEach((x, j) => data.writeFloatLE(x, (i * store.dims + j) * 4)));
  const idx = { schema: 1, model: store.model, dims: store.dims, count: store.rows.length, f32: `${modelFile(store.model)}.f32`, f32_sha256: sha256(data), keys: store.keys, runs: store.runs };
  return { index: `${JSON.stringify(idx, null, 1)}\n`, data };
}

export function writeStore(dir, store) {
  const { index, data } = serialize(store);
  const base = join(dir, modelFile(store.model));
  writeFileSync(`${base}.f32.tmp`, data);
  writeFileSync(`${base}.json.tmp`, index);
  renameSync(`${base}.f32.tmp`, `${base}.f32`);
  renameSync(`${base}.json.tmp`, `${base}.json`);
}

// ---------------------------------------------------------------- the run

export async function fetchPrice({ model, fetchImpl, upstream = UPSTREAM }) {
  const r = await fetchImpl(`${upstream}/embeddings/models`, { method: 'GET' });
  if (!r.ok) throw new Error(`price list: HTTP ${r.status}`);
  const p = modelPrice(await r.json(), model);
  if (!p) throw new Error(`${model} has no usable price on ${upstream}/embeddings/models: refusing (an unpriced call cannot be capped)`);
  return p;
}

// run: embed what is missing, batch by batch, each reserved against the cap first. Writes after every
// batch through save(store). Returns a summary; the key never leaves the Authorization header.
export async function run({ doc, store, key, price, fetchImpl, save, log = () => {}, cap = CAP_USD, upstream = UPSTREAM, batch = BATCH, now = () => new Date().toISOString() }) {
  if (!key) throw new Error('OPENROUTER_API_KEY is not set (the key is read from the environment only)');
  if (!(cap > 0) || cap > CAP_USD) throw new Error(`cap must be in (0, ${CAP_USD}]`);
  const scrub = s => String(s).replaceAll(key, '[key]');
  const have = new Set(store.keys);
  const p = plan(doc, have, price, batch);
  const budget = new Budget(cap);
  const record = { at: now(), price_prompt_per_token: price.prompt, calls: 0, texts: 0, spent_usd: 0, usage: [], shape: null, stopped: null };
  store.runs = [...(store.runs || []), record];
  for (const call of p.calls) {
    if (!budget.reserve(call.worst)) {
      record.stopped = `cap: a call's worst case $${call.worst.toFixed(6)} does not fit in what is left of $${cap}`;
      log(record.stopped);
      break;
    }
    let answer;
    let status = 0;
    try {
      const r = await fetchImpl(`${upstream}/embeddings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}`, 'X-Title': 'rabbit-hole gold vectors' },
        body: JSON.stringify(call.body),
      });
      status = r.status;
      answer = await r.json().catch(() => null);
    } catch (err) {
      budget.settle(call.worst, NaN); // it may have reached the model: count the reservation
      record.stopped = scrub(`call failed: ${String(err?.message || err)}`);
      break;
    }
    const cost = budget.settle(call.worst, answer?.usage?.cost);
    record.calls += 1;
    record.spent_usd = budget.spent;
    record.usage.push(answer?.usage ?? null);
    record.shape ??= shapeOf(answer);
    if (status < 200 || status > 299) {
      record.stopped = `embeddings upstream: HTTP ${status}`;
      break;
    }
    let vecs;
    try {
      vecs = vectorsOf(call.items.length, answer, store.dims);
    } catch (err) {
      record.stopped = scrub(err.message);
      break;
    }
    store.dims ||= vecs[0].length;
    call.items.forEach((t, i) => { store.keys.push(t.key); store.rows.push(vecs[i]); });
    record.texts += call.items.length;
    log(`call ${record.calls}: ${call.items.length} texts, $${cost.toFixed(6)} (worst $${call.worst.toFixed(6)}), ${store.dims} dims`);
    save(store);
  }
  save(store);
  return { plan: p, record, refused: budget.refused, spent: budget.spent };
}

// ---------------------------------------------------------------- CLI

function parseArgs(argv) {
  const o = { dryRun: false, dir: DEFAULT_DIR, cap: CAP_USD };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (/sk-or-|^sk-|bearer/i.test(a)) throw new Error('refused: an argument looks like an API key. The key is read from OPENROUTER_API_KEY only.');
    if (a === '--dry-run') o.dryRun = true;
    else if (a === '--dir') o.dir = resolve(argv[++i] || '');
    else if (a === '--cap') o.cap = Number(argv[++i]);
    else throw new Error(`unknown argument ${JSON.stringify(a)} (use --dry-run, --dir <d>, --cap <usd <= ${CAP_USD}>)`);
  }
  if (!(o.cap > 0) || o.cap > CAP_USD) throw new Error(`--cap must be in (0, ${CAP_USD}]: ${CAP_USD} is the hard cap`);
  return o;
}

export async function main(argv, env, { fetchImpl = globalThis.fetch, out = s => console.log(s), err = s => console.error(s) } = {}) {
  const o = parseArgs(argv);
  const doc = checkTexts(JSON.parse(readFileSync(join(o.dir, 'texts.json'), 'utf8')));
  const store = readStore(o.dir, doc.model);
  if (o.dryRun) {
    const p = plan(doc, new Set(store.keys), DRY_RUN_PRICE);
    const bytes = p.calls.reduce((s, c) => s + goJSONBytes(c.body), 0);
    out(`dry run: ${doc.model}; ${p.total} texts, ${p.have} already recorded, ${p.missing} to embed`);
    out(`         ${p.calls.length} call(s) of at most ${BATCH} texts, ${bytes} request bytes`);
    out(`         worst case $${p.worst.toFixed(6)} at $${(DRY_RUN_PRICE.prompt * 1e6).toFixed(2)}/M tokens (pinned 2026-12-26; a real run reads the live price), hard cap $${o.cap}`);
    p.calls.forEach((c, i) => out(`         call ${i + 1}: ${c.items.length} texts, worst $${c.worst.toFixed(6)}`));
    return 0;
  }
  const key = env.OPENROUTER_API_KEY;
  if (!key) throw new Error('OPENROUTER_API_KEY is not set (the key is read from the environment only)');
  const price = await fetchPrice({ model: doc.model, fetchImpl });
  const r = await run({ doc, store, key, price, fetchImpl, log: s => err(`record: ${s}`), cap: o.cap, save: s => writeStore(o.dir, s) });
  out(`recorded ${r.record.texts} of ${r.plan.missing} missing texts in ${r.record.calls} call(s), $${r.spent.toFixed(6)} of the $${o.cap} cap; ${store.keys.length}/${doc.texts.length} texts now have a vector (${store.dims} dims)`);
  out(`usage as OpenRouter reported it: ${JSON.stringify(r.record.usage)}`);
  out(`answer shape: ${JSON.stringify(r.record.shape)}`);
  if (r.record.stopped) {
    err(`record: STOPPED: ${r.record.stopped}`);
    return 1;
  }
  return store.keys.length === doc.texts.length ? 0 : 1;
}

if (resolve(process.argv[1] || '') === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2), process.env).then(code => { process.exitCode = code; }).catch(e => {
    console.error(`record: ${String(e?.message || e).replaceAll(process.env.OPENROUTER_API_KEY || '\u0000', '[key]')}`);
    process.exitCode = 1;
  });
}
