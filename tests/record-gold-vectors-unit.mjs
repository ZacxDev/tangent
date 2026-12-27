#!/usr/bin/env node
// Unit test for tools/record-gold-vectors.mjs, OFFLINE: fetch is a stub, the key is fake, no request
// leaves the process. Covers: texts.json checks (key = sha256(text), server-shaped text), the plan and
// worst case (Go's byte count + overheads, as bookembed.go), the hard $0.05 cap (reserve before send,
// refuse what does not fit, --cap can only lower it), settling at usage.cost, the request body (exactly
// model/input/encoding_format: no plugins), answer checks, resume (only missing texts are sent), the
// store's bytes (pinned against server/testdata/books/vectors-fixture, which the Go loader reads), the
// dry run (no fetch, no key), and the key (argv refused, never in output or files).
// Prints PASS/FAIL; exits 1 on failure. WRITE_FIXTURE=1 rewrites the fixture (then re-run the Go test).
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  BATCH, CAP_USD, DRY_RUN_PRICE, checkTexts, goJSONBytes, main, plan, readStore, requestBody, run, serialize, shapeOf,
  vectorsOf, worstCaseUSD, writeStore,
} from '../tools/record-gold-vectors.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
let failed = 0;
const result = (ok, name, why = '') => { console.log(ok ? `PASS ${name}` : `FAIL ${name}: ${why}`); if (!ok) failed += 1; };
const throws = (fn, re) => { try { fn(); return false; } catch (e) { return re.test(String(e.message)); } };
const rejects = async (p, re) => { try { await p; return false; } catch (e) { return re.test(String(e.message)); } };
const sha = s => createHash('sha256').update(Buffer.from(s, 'utf8')).digest('hex');
const KEY = 'sk-or-v1-FAKEKEYfakekeyFAKEKEY0123456789';

const docOf = (texts, model = 'baai/bge-m3') => ({ schema: 1, model, texts: texts.map(t => ({ key: sha(t), text: t, uses: ['u'] })) });
const vec = (i, d = 4) => Array.from({ length: d }, (_, j) => (i + 1) / (j + 2));
const price = { prompt: 0.01e-6, completion: 0, request: 0 };

// A stub OpenRouter: records every request; answers embeddings by index, with usage.
function stub({ cost = 0.000002, dims = 4, status = 200, mutate = a => a } = {}) {
  const calls = [];
  const fetchImpl = async (url, init) => {
    calls.push({ url, init });
    if (url.endsWith('/embeddings/models')) {
      return { ok: true, status: 200, json: async () => ({ data: [{ id: 'baai/bge-m3', pricing: { prompt: '0.00000001', completion: '0' } }] }) };
    }
    const body = JSON.parse(init.body);
    const answer = mutate({ object: 'list', model: body.model, data: body.input.map((_, i) => ({ object: 'embedding', index: i, embedding: vec(i, dims) })), usage: { prompt_tokens: 7, total_tokens: 7, ...(cost === null ? {} : { cost }) } });
    return { ok: status === 200, status, json: async () => answer };
  };
  return { calls, fetchImpl };
}
const freshStore = () => readStore(mkdtempSync(join(tmpdir(), 'rgv-')), 'baai/bge-m3');

// ---- texts.json
result(checkTexts(docOf(['a', 'b'])).texts.length === 2, 'texts: a well-formed texts.json is accepted');
result(throws(() => checkTexts({ ...docOf(['a']), texts: [{ key: sha('b'), text: 'a', uses: [] }] }), /not sha256/), 'texts: a key that is not sha256(text) is refused');
result(throws(() => checkTexts(docOf([' a'])), /not what the server sends/), 'texts: an untrimmed text is refused (embedText would change it)');
result(throws(() => checkTexts(docOf(['x'.repeat(6001)])), /not what the server sends/), 'texts: a text over 6000 bytes is refused');
result(throws(() => checkTexts(docOf(['a', 'a'])), /repeats/), 'texts: a repeated key is refused');
const real = JSON.parse(readFileSync(join(root, 'server', 'testdata', 'books', 'vectors', 'texts.json'), 'utf8'));
result(checkTexts(real).texts.length > 100, `texts: the committed texts.json passes the checks (${real.texts.length} texts)`);

// ---- worst case: Go's bytes (escaped <>&) + 16 + 8 per input, at the prompt price
const body = requestBody('baai/bge-m3', ['a<b', 'c']);
result(JSON.stringify(Object.keys(body)) === '["model","input","encoding_format"]' && body.encoding_format === 'float', 'body: exactly model, input, encoding_format float (what bookembed.go sends; no plugins)');
result(goJSONBytes(body) === Buffer.byteLength(JSON.stringify(body)) + 5, 'bytes: "<" counts 6 bytes, as Go escapes it');
result(Math.abs(worstCaseUSD(body, { prompt: 1e-6, request: 0.001 }) - ((goJSONBytes(body) + 16 + 16) * 1e-6 + 0.001)) < 1e-15, 'worst case = (bytes + 16 + 8 x inputs) x prompt + request');
const p130 = plan(docOf(Array.from({ length: 130 }, (_, i) => `t${i}`)), new Set([sha('t0')]), price);
result(p130.calls.length === 3 && p130.calls[0].items.length === BATCH && p130.missing === 129 && p130.have === 1, 'plan: 129 missing texts -> 3 calls of at most 64; recorded ones skipped');

// ---- answers
result(vectorsOf(2, { data: [{ index: 1, embedding: [1, 2] }, { index: 0, embedding: [3, 4] }] })[0][0] === 3, 'answer: vectors placed by index');
result(throws(() => vectorsOf(2, { data: [{ index: 0, embedding: [1] }] }), /1 vectors for 2/), 'answer: too few vectors refused');
result(throws(() => vectorsOf(2, { data: [{ index: 0, embedding: [1] }, { index: 0, embedding: [1] }] }), /repeated index/), 'answer: a repeated index refused');
result(throws(() => vectorsOf(1, { data: [{ index: 0, embedding: [1, NaN] }] }), /non-finite/), 'answer: NaN refused');
result(throws(() => vectorsOf(1, { data: [{ index: 0, embedding: [1, 2] }] }, 3), /2 dimensions/), 'answer: dims differing from the store refused');
const shape = shapeOf({ object: 'list', data: [{ index: 0, embedding: [1] }], usage: { prompt_tokens: 3, cost: 1e-7 } });
result(shape.top.data === 'array' && shape.data0.embedding === 'array' && shape.usage.cost === 1e-7, 'shape: records keys/types and usage');

// ---- a run: body sent verbatim, settled at usage.cost, key only in Authorization, saved
{
  const s = stub();
  const store = freshStore();
  const doc = docOf(['alpha', 'beta & <gamma>']);
  const saves = [];
  const logs = [];
  const r = await run({ doc, store, key: KEY, price, fetchImpl: s.fetchImpl, save: st => saves.push(serialize(st)), log: x => logs.push(x) });
  const sent = JSON.parse(s.calls[0].init.body);
  result(s.calls.length === 1 && JSON.stringify(sent) === JSON.stringify({ model: 'baai/bge-m3', input: ['alpha', 'beta & <gamma>'], encoding_format: 'float' }), 'run: one call, body exactly the texts verbatim, no plugins');
  result(s.calls[0].init.headers.Authorization === `Bearer ${KEY}` && !('HTTP-Referer' in s.calls[0].init.headers), 'run: the key goes in the Authorization header');
  result(Math.abs(r.spent - 0.000002) < 1e-15 && r.record.calls === 1 && r.record.texts === 2, 'run: settled at usage.cost', `${r.spent}`);
  result(store.keys.join() === [sha('alpha'), sha('beta & <gamma>')].join() && store.dims === 4 && Math.abs(store.rows[1][0] - 1) < 1e-7 && Math.abs(store.rows[0][1] - 1 / 3) < 1e-7, 'run: vectors stored under textKey, by index');
  const allOut = logs.join('\n') + saves.map(x => x.index).join('\n') + JSON.stringify(r);
  result(!allOut.includes(KEY) && !allOut.includes('FAKEKEY'), 'run: the key is in no log line, saved file or result');
  result(r.record.usage[0].cost === 0.000002 && r.record.shape.top.usage === 'object', 'run: usage and answer shape recorded in the run');
}
// usage without cost: the full reservation is counted
{
  const s = stub({ cost: null });
  const r = await run({ doc: docOf(['a']), store: freshStore(), key: KEY, price, fetchImpl: s.fetchImpl, save: () => {} });
  result(Math.abs(r.spent - r.plan.calls[0].worst) < 1e-15, 'run: no usage.cost -> settled at the reservation (conservative)');
}

// ---- the cap: reserve before sending; what does not fit is not sent
{
  const s = stub({ cost: null });
  const texts = Array.from({ length: 192 }, (_, i) => `text ${i} ${'x'.repeat(200)}`);
  const doc = docOf(texts);
  const expensive = { prompt: 0.02 / 14000, completion: 0, request: 0 }; // each full call ~$0.02: two fit in $0.05, the third does not
  const p = plan(doc, new Set(), expensive);
  const fit = p.calls.reduce((acc, c) => (acc.sum + c.worst <= CAP_USD ? { n: acc.n + 1, sum: acc.sum + c.worst } : { ...acc, stop: true }), { n: 0, sum: 0 });
  const store = freshStore();
  const r = await run({ doc, store, key: KEY, price: expensive, fetchImpl: s.fetchImpl, save: () => {} });
  const posts = s.calls.filter(c => c.init.method === 'POST').length;
  result(p.worst > CAP_USD && posts === fit.n && posts < p.calls.length && r.refused === 1 && /cap/.test(r.record.stopped) && r.spent <= CAP_USD,
    `cap: worst case $${p.worst.toFixed(4)} > $${CAP_USD}: ${posts} of ${p.calls.length} calls sent, the next refused unsent`, JSON.stringify({ posts, fit: fit.n, refused: r.refused, spent: r.spent }));
  result(store.keys.length === posts * BATCH, 'cap: the batches that were paid for are kept');
  result(await rejects(run({ doc, store: freshStore(), key: KEY, price, fetchImpl: s.fetchImpl, save: () => {}, cap: 0.06 }), /cap must be/), 'cap: run refuses a cap above $0.05');
  result(await rejects(main(['--cap', '0.5', '--dry-run'], {}), /hard cap/), 'cap: --cap 0.5 is refused (it can only lower the cap)');
}

// ---- bad answers stop the run and store nothing for that batch
for (const [name, opts] of [['HTTP 500', { status: 500 }], ['count mismatch', { mutate: a => ({ ...a, data: a.data.slice(1) }) }]]) {
  const s = stub(opts);
  const store = freshStore();
  const r = await run({ doc: docOf(['a', 'b']), store, key: KEY, price, fetchImpl: s.fetchImpl, save: () => {} });
  result(store.keys.length === 0 && r.record.stopped && r.record.calls === 1 && r.spent > 0, `bad answer (${name}): nothing stored, the call still counted`, JSON.stringify(r.record));
}

// ---- resume: written store, second run sends only the new text; dims checked against the store
{
  const dir = mkdtempSync(join(tmpdir(), 'rgv-'));
  const s = stub();
  const st = readStore(dir, 'baai/bge-m3');
  await run({ doc: docOf(['one', 'two']), store: st, key: KEY, price, fetchImpl: s.fetchImpl, save: x => writeStore(dir, x) });
  const again = readStore(dir, 'baai/bge-m3');
  const s2 = stub();
  await run({ doc: docOf(['one', 'two', 'three']), store: again, key: KEY, price, fetchImpl: s2.fetchImpl, save: x => writeStore(dir, x) });
  const sent = JSON.parse(s2.calls[0].init.body).input;
  const final = readStore(dir, 'baai/bge-m3');
  result(sent.length === 1 && sent[0] === 'three' && final.keys.length === 3 && final.runs.length === 2, 'resume: only the missing text is sent; both runs recorded');
  const files = readdirSync(dir).sort().join();
  result(files === 'baai__bge-m3.f32,baai__bge-m3.json', `resume: only the index and data files are written (${files})`);
  const raw = readFileSync(join(dir, 'baai__bge-m3.f32'));
  raw[0] ^= 1;
  writeFileSync(join(dir, 'baai__bge-m3.f32'), raw);
  result(throws(() => readStore(dir, 'baai/bge-m3'), /damaged/), 'store: a flipped bit is refused, never appended to');
}

// ---- the format seam: these inputs must serialize to the committed fixture the Go loader reads
{
  const FIXTURE = { schema: 1, model: 'test/model-a', dims: 3, keys: [sha('alpha chapter'), sha('beta concept')],
    rows: [Float32Array.from([0.25, -1.5, 3]), Float32Array.from([1e-3, 0, -0.125])], runs: [{ at: '2026-12-26T00:00:00.000Z', calls: 1, texts: 2 }] };
  const { index, data } = serialize(FIXTURE);
  const dir = join(root, 'server', 'testdata', 'books', 'vectors-fixture');
  if (process.env.WRITE_FIXTURE === '1') {
    writeFileSync(join(dir, 'test__model-a.json'), index);
    writeFileSync(join(dir, 'test__model-a.f32'), data);
  }
  const sameIdx = readFileSync(join(dir, 'test__model-a.json'), 'utf8') === index;
  const sameData = Buffer.compare(readFileSync(join(dir, 'test__model-a.f32')), data) === 0;
  result(sameIdx && sameData, 'format: the writer reproduces server/testdata/books/vectors-fixture byte for byte (Go: TestGoldVectorFileFormat)');
}

// ---- CLI: dry run needs no key and no network; a key-looking argument is refused
{
  const dir = mkdtempSync(join(tmpdir(), 'rgv-'));
  writeFileSync(join(dir, 'texts.json'), JSON.stringify(docOf(['a', 'b', 'c'])));
  let fetched = 0;
  const lines = [];
  const code = await main(['--dry-run', '--dir', dir], {}, { fetchImpl: async () => { fetched += 1; }, out: s => lines.push(s) });
  result(code === 0 && fetched === 0 && /3 to embed/.test(lines.join('\n')) && /1 call/.test(lines.join('\n')) && /worst case \$/.test(lines.join('\n')), 'dry run: plan and worst case printed, no fetch, no key', lines.join(' | '));
  result(await rejects(main([KEY], {}), /looks like an API key/), 'cli: an argument that looks like a key is refused');
  result(await rejects(main(['--dir', dir], {}), /OPENROUTER_API_KEY is not set/), 'cli: a real run without the env key is refused');
  const s = stub({ mutate: () => ({ data: [] }) });
  const errs = [];
  const outs = [];
  const c2 = await main(['--dir', dir], { OPENROUTER_API_KEY: KEY }, { fetchImpl: s.fetchImpl, out: x => outs.push(x), err: x => errs.push(x) });
  const priceCall = s.calls[0];
  result(c2 === 1 && priceCall.url.endsWith('/embeddings/models') && !JSON.stringify(priceCall.init).includes(KEY), 'cli: the live price is read first, without the key; a bad answer exits 1');
  const files = readdirSync(dir).map(f => readFileSync(join(dir, f), 'utf8')).join('\n');
  result(![...outs, ...errs, files].join('\n').includes(KEY), 'cli: the key is in no output and no file');
  const noPrice = async url => ({ ok: true, status: 200, json: async () => ({ data: [] }) });
  result(await rejects(main(['--dir', dir], { OPENROUTER_API_KEY: KEY }, { fetchImpl: noPrice, out: () => {}, err: () => {} }), /no usable price/), 'cli: an unlisted model is refused before any call (fail closed)');
}

console.log(failed ? `\n${failed} FAILED` : '\nall passed');
process.exit(failed ? 1 : 0);
