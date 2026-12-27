#!/usr/bin/env node
// Independent cross-check of the book-mapping yardsticks (claudedocs/book-mapping-design.md §8 Q6):
// an agent drafted the crosswalk (lib/topic-anchors.json) and the gold set
// (tests/fixtures/book-gold/gold.json); this sends them to a second model, Muse Ember
// (meta/muse-ember-1.1 on OpenRouter), and writes ONLY the entries where it disagrees, each with
// both labels and a one-line reason, for the operator to spot-check.
//
//   OPENROUTER_API_KEY=… node tools/crosscheck-books.mjs                 # all three checks
//   OPENROUTER_API_KEY=… node tools/crosscheck-books.mjs --only cells    # the gold CELLS only (P3)
//   node tools/crosscheck-books.mjs --dry-run [--only cells]            # plan + worst case, no network
//   … --only anchors|topics|cells   … --out <file>
//   default --out: tests/fixtures/book-gold/DISAGREEMENTS.md, or DISAGREEMENTS-cells.md for --only cells
//   (a cells-only run never overwrites the full run's record of the crosswalk and topic checks).
//
// Cells-only mode (after the 2026-12-26 re-label): each remaining disagreement is matched against the
// decisions recorded in gold.json, the operator's first:
//   - book.operator_review_2026_12_26: cells the OPERATOR settled by the title rule (design §8, §14.1).
//     Any disagreement on one whose gold still carries the settled label is "Settled by the operator",
//     with the rule and reason, never new: the operator ruled on that cell, whatever Muse says now;
//   - book.relabel_2026_12_26: one Muse already raised, where the draft was kept or re-drafted with a
//     reason, is listed with that reason under "Already decided";
// anything else is NEW and listed first, for the operator to spot-check.
//
// What is asked:
//   anchors  per topic, each anchor: does a book catalogued under this heading usually treat this
//            topic? For a topic marked none: does an LCSH heading fit after all? (The model sees
//            the draft anchors: it judges them.)
//   topics   per gold book: which 0-3 topics is it about? (The model does NOT see the draft labels.)
//   cells    per gold book x expected topic: each chapter x concept, covers|partial|mentions|none
//            as visible from the chapter title. (Draft labels not shown.)
//
// 🔴 Guards:
//   - the key is read ONLY from the environment (OPENROUTER_API_KEY): no flag takes it, an argument
//     that looks like a key is refused, and it is never printed or written anywhere;
//   - a hard spend cap of $0.50 per run (CAP_USD). Before every call the worst case is reserved, as
//     server/budget.go does: input tokens <= the request's UTF-8 bytes + per-message overhead
//     (llmproxy.go estimateInputTokens), output <= max_tokens, at the model's HIGHEST listed prices,
//     plus any per-request price. A call whose worst case does not fit in what is left is not sent.
//     After the call, spend is settled at OpenRouter's usage.cost, or the full reservation if none;
//   - plugins / web_search_options are stripped from every body and an ":online" model suffix is
//     refused, so no call can opt into charges outside token pricing.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const MODEL = 'meta/muse-ember-1.1';
export const CAP_USD = 0.5;
export const UPSTREAM = 'https://openrouter.ai/api/v1';
export const MAX_TOKENS = 12000; // a reasoning model: reasoning counts against it (server/review.go)
const TOKENS_PER_REQUEST = 16; // server/llmproxy.go
const TOKENS_PER_MESSAGE = 8;
const ANCHOR_CHUNK = 8;
// Display only, for --dry-run (no network): the §6 prices read 2026-12-26. A real run reads /models.
const DRY_RUN_PRICE = { prompt: 0.07e-6, completion: 0.35e-6, request: 0 };

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

// ---------------------------------------------------------------- money (pure)

function priceNum(s) {
  const v = typeof s === 'string' ? Number(s) : NaN;
  return Number.isFinite(v) && v >= 0 ? v : null;
}

// modelPrice reads one model's price from GET /models, taking the HIGHEST of every listed tier
// (prompt / input_cache_write, completion / internal_reasoning, request, and overrides), as
// server/budget.go does. null: the model is not listed or has no usable price (fail closed).
export function modelPrice(models, id) {
  const d = (models?.data || []).find(m => m?.id === id);
  if (!d?.pricing) return null;
  const p = d.pricing;
  const prompt = priceNum(p.prompt);
  const completion = priceNum(p.completion);
  if (prompt === null || completion === null) return null;
  const out = { prompt, completion, request: priceNum(p.request) ?? 0 };
  const raise = (k, v) => { if (v !== null && v > out[k]) out[k] = v; };
  raise('prompt', priceNum(p.input_cache_write));
  raise('completion', priceNum(p.internal_reasoning));
  for (const o of p.overrides || []) {
    raise('prompt', priceNum(o?.prompt)); raise('prompt', priceNum(o?.input_cache_write));
    raise('completion', priceNum(o?.completion)); raise('completion', priceNum(o?.internal_reasoning));
    raise('request', priceNum(o?.request));
  }
  return out;
}

export function estimateInputTokens(body) {
  return Buffer.byteLength(JSON.stringify(body), 'utf8') + TOKENS_PER_REQUEST + TOKENS_PER_MESSAGE * (body.messages?.length || 0);
}

// worstCaseUSD: the reservation for one call (an upper bound on what it can cost).
export function worstCaseUSD(body, price) {
  return estimateInputTokens(body) * price.prompt + (body.max_tokens || 0) * price.completion + price.request;
}

// sanitizeBody: no plugins, no web search, no ":online" model (charges outside token pricing).
export function sanitizeBody(body) {
  const b = { ...body };
  delete b.plugins;
  delete b.web_search_options;
  delete b.tools;
  if (typeof b.model !== 'string' || b.model.includes(':online')) throw new Error(`refused model ${JSON.stringify(b.model)}: web-search variants are not allowed`);
  return b;
}

export class Budget {
  constructor(cap) { this.cap = cap; this.spent = 0; this.calls = 0; this.refused = 0; }
  // reserve returns false (and sends nothing) when the worst case does not fit in what is left.
  reserve(usd) {
    if (!(usd >= 0) || this.spent + usd > this.cap + 1e-12) { this.refused += 1; return false; }
    return true;
  }
  settle(reserved, reportedCost) {
    const c = Number.isFinite(reportedCost) && reportedCost >= 0 ? reportedCost : reserved;
    this.spent += c;
    this.calls += 1;
    return c;
  }
}

// ---------------------------------------------------------------- prompts (pure)

function schema(name, properties, required) {
  return { type: 'json_schema', json_schema: { name, strict: true, schema: { type: 'object', additionalProperties: false, properties, required } } };
}

const str = { type: 'string' };

export function topicLine(t) {
  return `${t.slug}: ${t.title} — ${t.concepts.map(c => `${c.id} "${c.title}"`).join('; ')}`;
}

export function anchorsRequest(chunk, topicsBySlug) {
  const items = chunk.map(([slug, e]) => ({
    slug, title: topicsBySlug[slug]?.title, concepts: (topicsBySlug[slug]?.concepts || []).map(c => c.title),
    ...(e.lcsh?.length ? { anchors: e.lcsh } : { none: e.none }),
  }));
  return {
    model: MODEL, temperature: 0, max_tokens: MAX_TOKENS, reasoning: { effort: 'medium' }, usage: { include: true },
    messages: [
      { role: 'system', content: 'You are a subject cataloguer who knows Library of Congress Subject Headings (LCSH). For each study topic you get either proposed LCSH anchors or "none" with a reason. For each anchor say "fits" if a book catalogued under that heading is usually substantially about the topic, else "does_not_fit". For a topic marked none, say "agree_none" unless you know an LCSH heading that fits, then "disagree_none" and give it. Every reason is ONE short line. Judge from your own knowledge; do not search.' },
      { role: 'user', content: JSON.stringify({ topics: items }) },
    ],
    response_format: schema('anchor_check', {
      topics: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['slug', 'anchors', 'none'], properties: {
        slug: str,
        anchors: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['id', 'verdict', 'reason'], properties: { id: str, verdict: { type: 'string', enum: ['fits', 'does_not_fit'] }, reason: str } } },
        none: { type: 'object', additionalProperties: false, required: ['verdict', 'heading', 'reason'], properties: { verdict: { type: 'string', enum: ['agree_none', 'disagree_none', 'not_applicable'] }, heading: str, reason: str } },
      } } },
    }, ['topics']),
  };
}

function bookCard(book) {
  return { title: book.title, authors: book.authors, year: book.year, lcsh: book.lcsh || [], chapters: book.chapters || [] };
}

export function topicsRequest(book, topics) {
  return {
    model: MODEL, temperature: 0, max_tokens: MAX_TOKENS, reasoning: { effort: 'medium' }, usage: { include: true },
    messages: [
      { role: 'system', content: 'You label books against a fixed list of study topics. Given one book (title, authors, its Library of Congress subject headings and chapter list) and the topics (slug: title — concepts), name the 0 to 3 topics the book is SUBSTANTIALLY about (a reader of the book would learn that topic). Return an empty list if none. Each reason is ONE short line. Use only the given slugs.' },
      { role: 'user', content: JSON.stringify({ book: bookCard(book), topics: topics.map(topicLine) }) },
    ],
    response_format: schema('topic_labels', {
      topics: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['slug', 'reason'], properties: { slug: str, reason: str } } },
    }, ['topics']),
  };
}

export function cellsRequest(book, topic) {
  return {
    model: MODEL, temperature: 0, max_tokens: MAX_TOKENS, reasoning: { effort: 'medium' }, usage: { include: true },
    messages: [
      { role: 'system', content: 'You label how a book\'s chapters cover a lesson\'s concepts, judging ONLY from the chapter title (and subtitle) and the concept text given. Verdicts: covers (the chapter is mainly about the concept), partial (a substantial part of it), mentions (touches it), none. Return ONLY the cells that are not none, each with a ONE-line reason. Use the exact chapter strings and concept ids given.' },
      { role: 'user', content: JSON.stringify({ book: { title: book.title, chapters: book.chapters || [] }, topic: { slug: topic.slug, title: topic.title, concepts: topic.concepts.map(c => ({ id: c.id, title: c.title, takeaway: c.takeaway })) } }) },
    ],
    response_format: schema('cell_labels', {
      cells: { type: 'array', items: { type: 'object', additionalProperties: false, required: ['section', 'concept', 'verdict', 'reason'], properties: { section: str, concept: str, verdict: { type: 'string', enum: ['covers', 'partial', 'mentions', 'none'] }, reason: str } } },
    }, ['cells']),
  };
}

// ---------------------------------------------------------------- answers (pure)

// content: the JSON object a chat completion returned, or null when it is not one.
export function content(response) {
  const c = response?.choices?.[0]?.message?.content;
  if (typeof c !== 'string') return null;
  const m = /```(?:json)?\s*([\s\S]*?)```/.exec(c);
  try {
    const v = JSON.parse(m ? m[1] : c);
    return v && typeof v === 'object' && !Array.isArray(v) ? v : null;
  } catch { return null; }
}

const oneLine = s => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, 240);

// diffAnchors: draft vs answer for one chunk. Returns {disagreements, checked, unchecked}.
export function diffAnchors(chunk, answer) {
  const out = { disagreements: [], checked: 0, unchecked: 0 };
  const bySlug = new Map((answer?.topics || []).filter(t => t && typeof t.slug === 'string').map(t => [t.slug, t]));
  for (const [slug, e] of chunk) {
    const a = bySlug.get(slug);
    if (e.lcsh?.length) {
      const verdicts = new Map((a?.anchors || []).filter(x => x && typeof x.id === 'string').map(x => [x.id, x]));
      for (const an of e.lcsh) {
        const v = verdicts.get(an.id);
        if (!v || !['fits', 'does_not_fit'].includes(v.verdict)) { out.unchecked += 1; continue; }
        out.checked += 1;
        if (v.verdict === 'does_not_fit') out.disagreements.push({ kind: 'anchor', slug, id: an.id, label: an.label, draft: 'anchor', muse: 'does not fit', reason: oneLine(v.reason) });
      }
    } else {
      const v = a?.none;
      if (!v || !['agree_none', 'disagree_none'].includes(v.verdict)) { out.unchecked += 1; continue; }
      out.checked += 1;
      if (v.verdict === 'disagree_none') out.disagreements.push({ kind: 'none', slug, draft: `none (${oneLine(e.none)})`, muse: `heading "${oneLine(v.heading)}"`, reason: oneLine(v.reason) });
    }
  }
  return out;
}

export function diffTopics(book, answer, slugs) {
  const known = new Set(slugs);
  const list = answer?.topics;
  if (!Array.isArray(list)) return { disagreements: [], checked: 0, unchecked: 1 };
  const muse = new Map(list.filter(t => t && known.has(t.slug)).slice(0, 3).map(t => [t.slug, t.reason]));
  const draft = new Set(book.expected_topics || []);
  const disagreements = [];
  for (const s of [...new Set([...draft, ...muse.keys()])].sort()) {
    if (draft.has(s) === muse.has(s)) continue;
    disagreements.push({ kind: 'topic', book: book.id, slug: s, draft: draft.has(s) ? 'expected' : 'not expected', muse: muse.has(s) ? 'about it' : 'not about it', reason: oneLine(muse.get(s) ?? 'not among its 0-3 topics') });
  }
  return { disagreements, checked: 1, unchecked: 0 };
}

const VERDICTS = ['covers', 'partial', 'mentions', 'none'];

export function diffCells(book, topic, answer) {
  const list = answer?.cells;
  if (!Array.isArray(list)) return { disagreements: [], checked: 0, unchecked: 1 };
  const sections = new Set(book.chapters || []);
  const concepts = new Set(topic.concepts.map(c => c.id));
  const key = (s, c) => `${s}\u0000${c}`;
  const draft = new Map((book.cells?.[topic.slug] || []).map(c => [key(c.section, c.concept), c.verdict]));
  const muse = new Map();
  for (const c of list) {
    if (c && sections.has(c.section) && concepts.has(c.concept) && VERDICTS.includes(c.verdict)) muse.set(key(c.section, c.concept), c);
  }
  const disagreements = [];
  for (const s of book.chapters || []) {
    for (const cid of topic.concepts.map(c => c.id)) {
      const d = draft.get(key(s, cid)) || 'none';
      const m = muse.get(key(s, cid));
      const mv = m?.verdict || 'none';
      if (d !== mv) disagreements.push({ kind: 'cell', book: book.id, slug: topic.slug, section: s, concept: cid, draft: d, muse: mv, reason: oneLine(m?.reason ?? 'not listed (none)') });
    }
  }
  return { disagreements, checked: 1, unchecked: 0 };
}

export function renderDisagreements(run) {
  const lines = [
    '# Muse Ember cross-check: disagreements only',
    '',
    `Run ${run.date}: model \`${MODEL}\`, spent $${run.spent.toFixed(4)} of the $${CAP_USD.toFixed(2)} cap in ${run.calls} call(s).`,
    `Checked ${run.checked} item(s); ${run.disagreements.length} disagreement(s); ${run.unchecked} item(s) unchecked (malformed answer, failed call or cap reached).`,
    'Each line: the draft label, Muse Ember\'s label, and its one-line reason. Entries where both agree are not listed.',
    '',
  ];
  const section = (title, kind, fmt) => {
    const rows = run.disagreements.filter(d => d.kind === kind || (kind === 'anchor' && d.kind === 'none'));
    lines.push(`## ${title} (${rows.length})`, '');
    for (const d of rows) lines.push(`- ${fmt(d)}: draft **${d.draft}**, Muse **${d.muse}** — ${d.reason}`);
    if (!rows.length) lines.push('(none)');
    lines.push('');
  };
  section('Crosswalk', 'anchor', d => (d.kind === 'none' ? `\`${d.slug}\` (marked none)` : `\`${d.slug}\` ${d.id} "${d.label}"`));
  section('Gold set: topics', 'topic', d => `\`${d.book}\` → \`${d.slug}\``);
  section('Gold set: cells', 'cell', d => `\`${d.book}\` / \`${d.slug}\` / "${d.section}" × \`${d.concept}\``);
  return lines.join('\n');
}

export function defaultOut(only) {
  return only === 'cells' ? 'tests/fixtures/book-gold/DISAGREEMENTS-cells.md' : 'tests/fixtures/book-gold/DISAGREEMENTS.md';
}

// relabelDecision: the 2026-12-26 decision recorded for one cell (gold.json book.relabel_2026_12_26),
// or null when the cell was never disagreed on.
export function relabelDecision(gold, d) {
  const b = (gold?.books || []).find(x => x.id === d.book);
  return (b?.relabel_2026_12_26 || []).find(r => r.topic === d.slug && r.section === d.section && r.concept === d.concept) || null;
}

// operatorDecision: the operator's ruling on one cell (gold.json book.operator_review_2026_12_26), or
// null.
export function operatorDecision(gold, d) {
  const b = (gold?.books || []).find(x => x.id === d.book);
  return (b?.operator_review_2026_12_26 || []).find(r => r.topic === d.slug && r.section === d.section && r.concept === d.concept) || null;
}

// classifyCell: 'settled' when the operator ruled on the cell and the gold still carries the label they
// settled on (whatever Muse now says); else 'decided' when Muse proposes the SAME label it proposed
// before and the draft was kept (or re-drafted) on purpose, with a reason; else 'new' (a label Muse
// never proposed for this cell, or a cell nobody decided).
export function classifyCell(gold, d) {
  const o = operatorDecision(gold, d);
  if (o && o.final === d.draft && o.reason) return { kind: 'settled', record: o };
  const r = relabelDecision(gold, d);
  if (r && r.decision !== 'took_muse' && r.muse === d.muse && r.final === d.draft && r.reason) return { kind: 'decided', record: r };
  return { kind: 'new', record: r };
}

export function renderCellDisagreements(run, gold) {
  const rows = run.disagreements.filter(d => d.kind === 'cell').map(d => ({ d, c: classifyCell(gold, d) }));
  const fresh = rows.filter(x => x.c.kind === 'new');
  const settled = rows.filter(x => x.c.kind === 'settled');
  const decided = rows.filter(x => x.c.kind === 'decided');
  const cell = d => `\`${d.book}\` / \`${d.slug}\` / "${d.section}" × \`${d.concept}\``;
  const lines = [
    '# Muse Ember cross-check of the gold CELLS (cells only)',
    '',
    `Run ${run.date}: model \`${MODEL}\`, spent $${run.spent.toFixed(4)} of the $${CAP_USD.toFixed(2)} cap in ${run.calls} call(s).`,
    `Checked ${run.checked} book x topic item(s); ${rows.length} cell disagreement(s): ${fresh.length} new, ${settled.length} settled by the operator, ${decided.length} already decided on 2026-12-26; ${run.unchecked} item(s) unchecked (malformed answer, failed call or cap reached).`,
    'Anchors and topics were not checked in this run (see DISAGREEMENTS.md for the full run).',
    '',
    `## New (${fresh.length}): spot-check these`,
    '',
  ];
  for (const { d, c } of fresh) {
    const before = c.record ? ` (on 2026-12-26 Muse said **${c.record.muse}**, decision ${c.record.decision}${c.record.reason ? `: ${c.record.reason}` : ''})` : '';
    lines.push(`- ${cell(d)}: gold **${d.draft}**, Muse **${d.muse}** — ${d.reason}${before}`);
  }
  if (!fresh.length) lines.push('(none)');
  lines.push('', `## Settled by the operator (${settled.length}): the title rule decided these; not for review again`, '');
  for (const { d, c } of settled) lines.push(`- ${cell(d)}: gold **${d.draft}**, Muse **${d.muse}** — settled (${c.record.rule} rule, ${c.record.decision}): ${c.record.reason}`);
  if (!settled.length) lines.push('(none)');
  lines.push('', `## Already decided (${decided.length}): Muse repeats a label the re-label kept the gold against`, '');
  for (const { d, c } of decided) lines.push(`- ${cell(d)}: gold **${d.draft}**, Muse **${d.muse}** — kept because: ${c.record.reason}`);
  if (!decided.length) lines.push('(none)');
  lines.push('');
  return lines.join('\n');
}

// ---------------------------------------------------------------- the run

function loadTopicsFor(root) {
  // The exporter's own topic records (titles, concepts), not a re-parse.
  return import(join(root, 'tools', 'export-study.mjs')).then(m => m.buildIndex(root).topics);
}

export function plan({ crosswalk, gold, topics, only }) {
  const bySlug = Object.fromEntries(topics.map(t => [t.slug, t]));
  const jobs = [];
  if (!only || only === 'anchors') {
    const entries = topics.map(t => [t.slug, crosswalk.topics[t.slug]]).filter(([, e]) => e);
    for (let i = 0; i < entries.length; i += ANCHOR_CHUNK) {
      const chunk = entries.slice(i, i + ANCHOR_CHUNK);
      jobs.push({ name: `anchors ${chunk[0][0]}…`, body: anchorsRequest(chunk, bySlug), diff: a => diffAnchors(chunk, a) });
    }
  }
  if (!only || only === 'topics') {
    for (const b of gold.books) jobs.push({ name: `topics ${b.id}`, body: topicsRequest(b, topics), diff: a => diffTopics(b, a, topics.map(t => t.slug)) });
  }
  if (!only || only === 'cells') {
    for (const b of gold.books) {
      for (const s of b.expected_topics || []) {
        if (!bySlug[s] || !(b.chapters || []).length) continue;
        jobs.push({ name: `cells ${b.id}/${s}`, body: cellsRequest(b, bySlug[s]), diff: a => diffCells(b, bySlug[s], a) });
      }
    }
  }
  return jobs;
}

// run executes the jobs under the cap. fetchImpl and key are injected (tests stub fetch).
export async function run({ jobs, key, fetchImpl, log = () => {}, cap = CAP_USD, upstream = UPSTREAM }) {
  if (!key) throw new Error('OPENROUTER_API_KEY is not set (the key is read from the environment only)');
  const headers = { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };
  const mres = await fetchImpl(`${upstream}/models`, { headers });
  if (!mres.ok) throw new Error(`GET /models: HTTP ${mres.status}`);
  const price = modelPrice(await mres.json(), MODEL);
  if (!price) throw new Error(`${MODEL} is not listed with a usable price on /models: refusing to spend without a price`);
  const budget = new Budget(cap);
  const result = { disagreements: [], checked: 0, unchecked: 0 };
  for (const job of jobs) {
    const body = sanitizeBody(job.body);
    const worst = worstCaseUSD(body, price);
    if (!budget.reserve(worst)) {
      log(`skip ${job.name}: its worst case $${worst.toFixed(4)} does not fit in the $${(cap - budget.spent).toFixed(4)} left`);
      result.unchecked += 1;
      continue;
    }
    let answer = null;
    let cost;
    try {
      const r = await fetchImpl(`${upstream}/chat/completions`, { method: 'POST', headers, body: JSON.stringify(body) });
      const j = await r.json().catch(() => null);
      cost = j?.usage?.cost;
      if (!r.ok) log(`${job.name}: HTTP ${r.status}`);
      else answer = content(j);
    } catch (err) {
      log(`${job.name}: ${String(err?.message || err).replaceAll(key, '[key]')}`);
    }
    const paid = budget.settle(worst, cost);
    const d = answer ? job.diff(answer) : { disagreements: [], checked: 0, unchecked: 1 };
    log(`${job.name}: $${paid.toFixed(4)}${answer ? '' : ' (no usable answer)'}; ${d.disagreements.length} disagreement(s)`);
    result.disagreements.push(...d.disagreements);
    result.checked += d.checked;
    result.unchecked += d.unchecked;
  }
  return { ...result, spent: budget.spent, calls: budget.calls };
}

async function main(argv, env) {
  for (const a of argv) {
    if (/sk-or-|^sk-|bearer/i.test(a)) {
      console.error('crosscheck: refused: an argument looks like an API key. The key is read from OPENROUTER_API_KEY only.');
      process.exit(2);
    }
  }
  const arg = n => { const i = argv.indexOf(n); return i > -1 ? argv[i + 1] : undefined; };
  const only = arg('--only');
  if (only && !['anchors', 'topics', 'cells'].includes(only)) { console.error('crosscheck: --only anchors|topics|cells'); process.exit(2); }
  const root = resolve(arg('--root') || ROOT);
  const out = resolve(root, arg('--out') || defaultOut(only));
  const crosswalk = JSON.parse(readFileSync(join(root, 'lib', 'topic-anchors.json'), 'utf8'));
  const gold = JSON.parse(readFileSync(join(root, 'tests', 'fixtures', 'book-gold', 'gold.json'), 'utf8'));
  const topics = await loadTopicsFor(root);
  const jobs = plan({ crosswalk, gold, topics, only });
  if (argv.includes('--dry-run')) {
    const worst = jobs.reduce((s, j) => s + worstCaseUSD(sanitizeBody(j.body), DRY_RUN_PRICE), 0);
    console.log(`crosscheck --dry-run: ${jobs.length} call(s); worst case about $${worst.toFixed(4)} at the 2026-12-26 list price (cap $${CAP_USD.toFixed(2)}). No request was made.`);
    for (const j of jobs) console.log(`  ${j.name}: ${estimateInputTokens(sanitizeBody(j.body))} input tokens max`);
    return;
  }
  const r = await run({ jobs, key: env.OPENROUTER_API_KEY, fetchImpl: globalThis.fetch, log: s => console.error(`crosscheck: ${s}`) });
  const date = new Date().toISOString().slice(0, 10);
  writeFileSync(out, (only === 'cells' ? renderCellDisagreements({ ...r, date }, gold) : renderDisagreements({ ...r, date })) + '\n');
  console.log(`crosscheck: ${r.disagreements.length} disagreement(s), ${r.unchecked} unchecked, $${r.spent.toFixed(4)} spent in ${r.calls} call(s) -> ${out}`);
}

if (resolve(process.argv[1] || '') === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2), process.env).catch(err => {
    console.error(`crosscheck: ${String(err?.message || err).replaceAll(process.env.OPENROUTER_API_KEY || '\u0000', '[key]')}`);
    process.exit(1);
  });
}
