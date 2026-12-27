#!/usr/bin/env node
// Unit test for tools/crosscheck-books.mjs, OFFLINE: fetch is a stub, no key is real, no request
// leaves the process. Covers the spend cap (reserve worst case, settle at usage.cost, refuse what
// does not fit), price parsing (highest tier, fail closed), body sanitising (plugins / web search
// stripped, :online refused), answer parsing and the three diffs, the DISAGREEMENTS rendering, and
// that the key appears only in the Authorization header. Prints PASS/FAIL; exits 1 on failure.
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  Budget, CAP_USD, MODEL, MAX_TOKENS, content, diffAnchors, diffCells, diffTopics, estimateInputTokens, modelPrice,
  renderDisagreements, run, sanitizeBody, worstCaseUSD, defaultOut, classifyCell, renderCellDisagreements, plan, operatorDecision,
} from '../tools/crosscheck-books.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
let failed = 0;
const result = (ok, name, why = '') => { console.log(ok ? `PASS ${name}` : `FAIL ${name}: ${why}`); if (!ok) failed += 1; };

// ---- prices
const models = { data: [
  { id: 'other/x', pricing: { prompt: '1', completion: '1' } },
  { id: MODEL, pricing: { prompt: '0.00000007', completion: '0.00000035', request: '0', internal_reasoning: '0.0000005', overrides: [{ prompt: '0.0000001' }] } },
] };
const p = modelPrice(models, MODEL);
result(p && p.prompt === 1e-7 && p.completion === 5e-7 && p.request === 0, 'price: highest tier of prompt/override and completion/reasoning', JSON.stringify(p));
result(modelPrice(models, 'meta/absent') === null, 'price: an unlisted model has no price (fail closed)');
result(modelPrice({ data: [{ id: MODEL, pricing: { prompt: 'n/a', completion: '0.1' } }] }, MODEL) === null, 'price: an unparseable price is no price');

// ---- worst case, from bytes (as server/budget.go): 1 token per byte + overheads, max_tokens output.
const body = { model: MODEL, max_tokens: 1000, messages: [{ role: 'user', content: 'x'.repeat(100) }] };
const bytes = Buffer.byteLength(JSON.stringify(body));
result(estimateInputTokens(body) === bytes + 16 + 8, 'estimate: input tokens = UTF-8 bytes + 16 per request + 8 per message', `${estimateInputTokens(body)} vs ${bytes + 24}`);
const multi = { ...body, messages: [{ role: 'user', content: 'é'.repeat(10) }] };
result(estimateInputTokens(multi) === Buffer.byteLength(JSON.stringify(multi)) + 24 && estimateInputTokens(multi) > JSON.stringify(multi).length + 24 - 1, 'estimate: counts BYTES, not characters (é = 2)');
const price = { prompt: 1e-6, completion: 2e-6, request: 0.001 };
result(Math.abs(worstCaseUSD(body, price) - ((bytes + 24) * 1e-6 + 1000 * 2e-6 + 0.001)) < 1e-12, 'estimate: worst case = input x prompt + max_tokens x completion + request');

// ---- the cap
const b = new Budget(0.5);
result(b.reserve(0.3) === true, 'cap: a reservation that fits is allowed');
b.settle(0.3, 0.1);
result(Math.abs(b.spent - 0.1) < 1e-12, 'cap: settles at the reported usage.cost', String(b.spent));
b.settle(0.2, undefined);
result(Math.abs(b.spent - 0.3) < 1e-12, 'cap: no reported cost settles at the full reservation', String(b.spent));
result(b.reserve(0.2) === true && b.reserve(0.2000001) === false, 'cap: exactly the remainder fits; a hair over is refused');
result(CAP_USD === 0.5, 'cap: the hard cap is $0.50', String(CAP_USD));

// ---- sanitising
const dirty = { model: MODEL, plugins: [{ id: 'web' }], web_search_options: { search_context_size: 'high' }, tools: [{}], messages: [] };
const clean = sanitizeBody(dirty);
result(!('plugins' in clean) && !('web_search_options' in clean) && !('tools' in clean) && 'plugins' in dirty, 'sanitize: plugins, web_search_options and tools stripped (input untouched)', JSON.stringify(clean));
let threw = false;
try { sanitizeBody({ model: `${MODEL}:online`, messages: [] }); } catch { threw = true; }
result(threw, 'sanitize: an :online (web search) model is refused');

// ---- answers
result(content({ choices: [{ message: { content: '{"topics":[]}' } }] })?.topics?.length === 0, 'parse: a JSON object answer');
result(content({ choices: [{ message: { content: 'Here:\n```json\n{"cells":[]}\n```' } }] })?.cells?.length === 0, 'parse: a fenced JSON answer');
result(content({ choices: [{ message: { content: null } }] }) === null && content({ choices: [{ message: { content: '[1]' } }] }) === null && content({}) === null, 'parse: null / array / missing content is no answer');

// ---- diffs
const chunk = [['game-theory', { lcsh: [{ id: 'sh85052941', label: 'Game theory' }, { id: 'sh85106969', label: "Prisoner's dilemma game" }] }], ['regression-to-the-mean', { none: 'no heading' }]];
const da = diffAnchors(chunk, { topics: [
  { slug: 'game-theory', anchors: [{ id: 'sh85052941', verdict: 'fits', reason: 'ok' }, { id: 'sh85106969', verdict: 'does_not_fit', reason: 'too\nnarrow' }], none: { verdict: 'not_applicable', heading: '', reason: '' } },
  { slug: 'regression-to-the-mean', anchors: [], none: { verdict: 'disagree_none', heading: 'Regression analysis', reason: 'covers it' } },
] });
result(da.checked === 3 && da.unchecked === 0 && da.disagreements.length === 2, 'diff anchors: only disagreements are kept (1 of 2 anchors + the none)', JSON.stringify(da));
result(da.disagreements[0].draft === 'anchor' && da.disagreements[0].muse === 'does not fit' && da.disagreements[0].reason === 'too narrow', 'diff anchors: both labels and a ONE-line reason', JSON.stringify(da.disagreements[0]));
const dm = diffAnchors(chunk, { topics: [{ slug: 'game-theory', anchors: [{ id: 'sh85052941', verdict: 'maybe' }] }] });
result(dm.unchecked === 3 && dm.disagreements.length === 0, 'diff anchors: an invalid or missing verdict is unchecked, never a disagreement', JSON.stringify(dm));

const book = { id: 'b1', expected_topics: ['game-theory', 'evolution-of-cooperation'], chapters: ['Ch A', 'Ch B'], cells: { 'game-theory': [{ section: 'Ch A', concept: 'gt-nash', verdict: 'covers' }] } };
const slugs = ['game-theory', 'evolution-of-cooperation', 'probability'];
const dt = diffTopics(book, { topics: [{ slug: 'game-theory', reason: 'yes' }, { slug: 'probability', reason: 'odds' }, { slug: 'not-a-topic', reason: 'x' }] }, slugs);
result(dt.disagreements.length === 2 && dt.disagreements.some(d => d.slug === 'evolution-of-cooperation' && d.draft === 'expected' && d.muse === 'not about it') && dt.disagreements.some(d => d.slug === 'probability' && d.draft === 'not expected' && d.muse === 'about it' && d.reason === 'odds'), 'diff topics: symmetric difference, unknown slugs ignored', JSON.stringify(dt));
const topic = { slug: 'game-theory', concepts: [{ id: 'gt-nash' }, { id: 'gt-ingredients' }] };
const dc = diffCells(book, topic, { cells: [{ section: 'Ch A', concept: 'gt-nash', verdict: 'covers', reason: 'same' }, { section: 'Ch B', concept: 'gt-ingredients', verdict: 'partial', reason: 'touches' }, { section: 'Ch Z', concept: 'gt-nash', verdict: 'covers', reason: 'unknown section' }] });
result(dc.disagreements.length === 1 && dc.disagreements[0].section === 'Ch B' && dc.disagreements[0].draft === 'none' && dc.disagreements[0].muse === 'partial', 'diff cells: absent = none; agreeing cells and unknown sections dropped', JSON.stringify(dc));
const dc2 = diffCells(book, topic, { cells: [] });
result(dc2.disagreements.length === 1 && dc2.disagreements[0].draft === 'covers' && dc2.disagreements[0].muse === 'none', 'diff cells: a draft cell the model leaves out is a disagreement', JSON.stringify(dc2));

// ---- the run, with a stubbed fetch
const KEY = 'sk-or-v1-TESTKEY-not-real-0123456789';
function stubFetch({ cost = 0.001, answer = { topics: [] }, priceList = models }) {
  const calls = [];
  const f = async (url, init = {}) => {
    calls.push({ url, init });
    if (url.endsWith('/models')) return { ok: true, status: 200, json: async () => priceList };
    return { ok: true, status: 200, json: async () => ({ choices: [{ message: { content: JSON.stringify(answer) } }], usage: { cost } }) };
  };
  f.calls = calls;
  return f;
}
const mkJob = (name, size, diff = () => ({ disagreements: [], checked: 1, unchecked: 0 })) => ({ name, body: { model: MODEL, max_tokens: MAX_TOKENS, plugins: [{ id: 'web' }], messages: [{ role: 'user', content: 'x'.repeat(size) }] }, diff });
{
  const f = stubFetch({});
  const r = await run({ jobs: [mkJob('a', 100), mkJob('b', 100)], key: KEY, fetchImpl: f });
  const posts = f.calls.filter(c => c.init.method === 'POST');
  result(posts.length === 2 && Math.abs(r.spent - 0.002) < 1e-12 && r.calls === 2, 'run: two calls settled at usage.cost', JSON.stringify(r));
  result(posts.every(c => !('plugins' in JSON.parse(c.init.body)) && !('web_search_options' in JSON.parse(c.init.body))), 'run: what is SENT has no plugins / web search');
  result(f.calls.every(c => c.init.headers.Authorization === `Bearer ${KEY}`) && f.calls.every(c => !(c.init.body || '').includes(KEY) && !c.url.includes(KEY)), 'run: the key is only in the Authorization header (never the URL or body)');
}
{
  // The cap stops calls: each worst case is about 12000 x 0.5e-6 = $0.006; a $0.01 cap fits one.
  const f = stubFetch({ cost: null });
  const logs = [];
  const r = await run({ jobs: [mkJob('a', 10), mkJob('b', 10), mkJob('c', 10)], key: KEY, fetchImpl: f, cap: 0.01, log: s => logs.push(s) });
  const posts = f.calls.filter(c => c.init.method === 'POST').length;
  result(posts === 1 && r.unchecked === 2 && r.spent <= 0.01 && logs.some(l => l.startsWith('skip b')), 'run: a call whose worst case does not fit is NOT sent (no usage.cost: settled at the reservation)', `${posts} posts, ${JSON.stringify(r)}, ${logs.join(' | ')}`);
}
{
  const f = stubFetch({ priceList: { data: [] } });
  let msg = '';
  try { await run({ jobs: [mkJob('a', 10)], key: KEY, fetchImpl: f }); } catch (e) { msg = e.message; }
  result(/not listed/.test(msg) && f.calls.filter(c => c.init.method === 'POST').length === 0, 'run: no price, no call', msg);
}
{
  let msg = '';
  try { await run({ jobs: [mkJob('a', 10)], key: '', fetchImpl: stubFetch({}) }); } catch (e) { msg = e.message; }
  result(/OPENROUTER_API_KEY/.test(msg), 'run: no key in the environment, no run', msg);
}
{
  // A failing call's error text never echoes the key.
  const logs = [];
  const f = async (url) => { if (url.endsWith('/models')) return { ok: true, status: 200, json: async () => models }; throw new Error(`boom with ${KEY}`); };
  const r = await run({ jobs: [mkJob('a', 10)], key: KEY, fetchImpl: f, log: s => logs.push(s) });
  result(!logs.join('\n').includes(KEY) && r.unchecked === 1, 'run: an error mentioning the key is logged redacted', logs.join(' | '));
}

// ---- rendering: only disagreements, both labels, one line each
const md = renderDisagreements({ date: '2026-12-26', spent: 0.0123, calls: 3, checked: 5, unchecked: 1, disagreements: [...da.disagreements, ...dt.disagreements, ...dc.disagreements] });
result(md.includes('draft **anchor**, Muse **does not fit** — too narrow') && md.includes('`b1` → `probability`: draft **not expected**, Muse **about it** — odds') && md.includes('"Ch B" × `gt-ingredients`: draft **none**, Muse **partial**'), 'render: each line has both labels and the reason', md);
result(!md.includes('Game theory"') || !md.includes('sh85052941 "Game theory"'), 'render: agreeing entries are not listed');

// ---- cells-only mode (P3): its own output file, and Muse's repeats of decided cells kept apart
result(defaultOut('cells') === 'tests/fixtures/book-gold/DISAGREEMENTS-cells.md' && defaultOut(undefined) === 'tests/fixtures/book-gold/DISAGREEMENTS.md' && defaultOut('anchors') === 'tests/fixtures/book-gold/DISAGREEMENTS.md', 'cells only: writes DISAGREEMENTS-cells.md, never over the full run');
{
  const g = { books: [{ id: 'b1', relabel_2026_12_26: [
    { topic: 'game-theory', section: 'Ch A', concept: 'gt-nash', draft: 'none', muse: 'mentions', final: 'none', decision: 'kept_draft', reason: 'title-only' },
    { topic: 'game-theory', section: 'Ch B', concept: 'gt-nash', draft: 'partial', muse: 'none', final: 'none', decision: 'took_muse' },
    { topic: 'game-theory', section: 'Ch B', concept: 'gt-ingredients', draft: 'none', muse: 'covers', final: 'partial', decision: 'redrafted', reason: 'one of three' },
  ] }] };
  const dis = (section, concept, draft, muse) => ({ kind: 'cell', book: 'b1', slug: 'game-theory', section, concept, draft, muse, reason: 'r' });
  const same = classifyCell(g, dis('Ch A', 'gt-nash', 'none', 'mentions'));
  const changedMind = classifyCell(g, dis('Ch A', 'gt-nash', 'none', 'partial'));
  const tookMuse = classifyCell(g, dis('Ch B', 'gt-nash', 'none', 'partial'));
  const redrafted = classifyCell(g, dis('Ch B', 'gt-ingredients', 'partial', 'covers'));
  const unknown = classifyCell(g, dis('Ch C', 'gt-nash', 'none', 'mentions'));
  result(same.kind === 'decided' && redrafted.kind === 'decided', 'cells only: Muse repeating a label kept (or re-drafted) on purpose is "already decided"', JSON.stringify([same, redrafted]));
  result(changedMind.kind === 'new' && tookMuse.kind === 'new' && unknown.kind === 'new', 'cells only: a different Muse label, a cell where Muse was taken, or an undecided cell is NEW', JSON.stringify([changedMind, tookMuse, unknown]));
  const md2 = renderCellDisagreements({ date: '2026-12-27', spent: 0.01, calls: 8, checked: 8, unchecked: 0, disagreements: [dis('Ch A', 'gt-nash', 'none', 'mentions'), dis('Ch C', 'gt-nash', 'none', 'mentions'), { kind: 'anchor', slug: 'x', id: 'sh1', draft: 'anchor', muse: 'does not fit', reason: 'r' }] }, g);
  result(md2.includes('2 cell disagreement(s): 1 new, 0 settled by the operator, 1 already decided') && md2.includes('## New (1)') && md2.includes('"Ch C" × `gt-nash`: gold **none**, Muse **mentions**') && md2.includes('kept because: title-only') && !md2.includes('sh1'), 'cells only: the report splits new from decided and lists no anchors', md2);
}
{
  // The real gold set: every cell the re-label kept against Muse (or re-drafted) is recognised when Muse
  // repeats itself, so a rerun lists only what is genuinely new.
  const gold = JSON.parse(readFileSync(join(root, 'tests', 'fixtures', 'book-gold', 'gold.json'), 'utf8'));
  const recs = gold.books.flatMap(b => (b.relabel_2026_12_26 || []).map(r => ({ b, r })));
  const notTaken = recs.filter(x => x.r.decision !== 'took_muse');
  const repeats = notTaken.map(({ b, r }) => {
    const d = { kind: 'cell', book: b.id, slug: r.topic, section: r.section, concept: r.concept, draft: r.final, muse: r.muse };
    return { want: operatorDecision(gold, d) ? 'settled' : 'decided', got: classifyCell(gold, d).kind };
  });
  // A cell the operator later settled reads as settled (the operator's ruling comes first); the rest as decided.
  result(recs.length === 119 && notTaken.length === 55 && repeats.every(x => x.got === x.want) && repeats.filter(x => x.want === 'settled').length === 4,
    'cells only: all 119 decisions recorded; the 55 kept/re-drafted ones are recognised (4 of them settled by the operator since)', `${recs.length} records, ${notTaken.length} not taken, ${JSON.stringify(repeats.filter(x => x.got !== x.want))}, settled ${repeats.filter(x => x.want === 'settled').length}`);
  const finalOf = (b, r) => ((b.cells?.[r.topic] || []).find(c => c.section === r.section && c.concept === r.concept)?.verdict) || 'none';
  const wrong = recs.filter(({ b, r }) => finalOf(b, r) !== r.final);
  result(wrong.length === 0, 'cells only: every recorded decision is what the gold cells now say', JSON.stringify(wrong.slice(0, 3).map(x => x.r)));
  const jobs = plan({ crosswalk: { topics: {} }, gold, topics: gold.books.flatMap(b => b.expected_topics).map(slug => ({ slug, title: slug, concepts: [{ id: 'c', title: 't', takeaway: 'k' }] })), only: 'cells' });
  result(jobs.length > 0 && jobs.every(j => j.name.startsWith('cells ')), 'cells only: --only cells plans cell calls and nothing else', jobs.map(j => j.name).join(', '));
}

{
  // The 10 cells the OPERATOR settled by the title rule (design §8, §14.1; gold.json
  // book.operator_review_2026_12_26). A rerun where Muse repeats the label the operator ruled against
  // (kept_gold) or goes back to the old gold label (took_muse) must NOT list them as new: they are
  // "settled", in their own section, with the operator's reason. A settled cell whose gold label has
  // since changed is new again (the decision no longer describes it).
  const gold = JSON.parse(readFileSync(join(root, 'tests', 'fixtures', 'book-gold', 'gold.json'), 'utf8'));
  const settled = gold.books.flatMap(b => (b.operator_review_2026_12_26 || []).map(r => ({ b, r })));
  const finalOf = (b, r) => ((b.cells?.[r.topic] || []).find(c => c.section === r.section && c.concept === r.concept)?.verdict) || 'none';
  result(settled.length === 10 && settled.filter(x => x.r.decision === 'kept_gold').length === 8 && settled.every(({ b, r }) => finalOf(b, r) === r.final),
    'operator: the 10 settled cells are recorded (8 kept, 2 took Muse) and the gold cells say their final label', `${settled.length} records`);
  const dis = settled.map(({ b, r }) => ({ kind: 'cell', book: b.id, slug: r.topic, section: r.section, concept: r.concept, draft: r.final, muse: r.decision === 'kept_gold' ? r.muse : r.gold, reason: 'muse again' }));
  const kinds = dis.map(d => classifyCell(gold, d).kind);
  result(kinds.every(k => k === 'settled'), 'operator: Muse repeating a label the operator ruled on is "settled", never new', JSON.stringify(kinds));
  const md3 = renderCellDisagreements({ date: '2026-12-27', spent: 0.01, calls: 8, checked: 8, unchecked: 0, disagreements: dis }, gold);
  const kahneman = settled.find(x => x.r.section === 'Expert Intuition: When Can We Trust It?');
  result(md3.includes('10 cell disagreement(s): 0 new, 10 settled by the operator, 0 already decided') && md3.includes('## New (0)') && md3.includes('## Settled by the operator (10)')
    && md3.includes(`"Expert Intuition: When Can We Trust It?" × \`cb-shortcuts\`: gold **partial**, Muse **none** — settled (title rule, took_muse): ${kahneman.r.reason}`),
    'operator: the report lists them under "Settled by the operator", none under New', md3.split('\n').slice(0, 12).join('\n'));
  const drifted = classifyCell(gold, { ...dis[0], draft: dis[0].draft === 'none' ? 'mentions' : 'none' });
  result(drifted.kind === 'new', 'operator: a settled cell whose gold label changed since is new again', JSON.stringify(drifted));
}

// ---- the CLI: argv can never carry the key
const cli = spawnSync(process.execPath, [join(root, 'tools', 'crosscheck-books.mjs'), '--key', KEY], { encoding: 'utf8', env: { PATH: process.env.PATH } });
result(cli.status === 2 && !cli.stdout.includes(KEY) && !cli.stderr.includes(KEY), 'cli: a key-looking argument is refused and not echoed', `rc ${cli.status} ${cli.stderr}`);

process.exit(failed ? 1 : 0);
