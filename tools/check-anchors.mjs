#!/usr/bin/env node
// Does every anchor id in the book crosswalk (lib/topic-anchors.json) still resolve on id.loc.gov?
// (claudedocs/book-mapping-design.md §4 step 2, §7 P6, §17.) The crosswalk is curated data, so it can go
// stale: LoC renames, merges and cancels subject headings. This reports every DRIFTED anchor id:
//   - the label no longer names a heading (404);
//   - the label now resolves to a DIFFERENT id (the heading was replaced or merged);
//   - id.loc.gov's preferred label for the id is no longer the label the crosswalk carries.
//
//   node tools/check-anchors.mjs                      # OFFLINE (default): against the recorded answers in
//                                                     # lib/topic-anchors.verification.json; no network
//   node tools/check-anchors.mjs --answers <file>     # OFFLINE against another answers file (tests)
//   node tools/check-anchors.mjs --online [--write-answers <file>]
//                                                     # asks id.loc.gov, once per distinct anchor id
//
// Online, each anchor's PREFERRED label is looked up as the verification file records it was:
// HEAD https://id.loc.gov/authorities/subjects/label/<label>, redirects NOT followed; a heading answers
// 302 with X-Uri (its id) and X-PrefLabel (its preferred label), a non-heading 404. One request every
// 6 s (the LoC group's spacing in server/bookclient.go), with the book client's anonymous User-Agent
// and no contact details (operator decision Q3, design §8). Nothing else is sent.
//
// Exit: 0 no drift; 1 drifted ids (listed); 2 some anchors could not be checked (no answer, or an
// answer that is neither 302 nor 404), none drifted; 3 usage.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ANCHORS_FILE, VERIFICATION_FILE, LCSH_ID } from '../lib/topic-anchors.mjs';

export const USER_AGENT = 'Tangent-book-client/1'; // server/bookclient.go bookClientUA: no contact, no email
export const SPACING_MS = 6000;
export const LABEL_URL = 'https://id.loc.gov/authorities/subjects/label/';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');

const idOf = uri => {
  const id = String(uri || '').split('/').at(-1);
  return LCSH_ID.test(id) ? id : '';
};

// anchorsToCheck: every distinct anchor id with its label and the topics that use it, sorted by id.
export function anchorsToCheck(data) {
  const byId = new Map();
  for (const [slug, e] of Object.entries(data?.topics || {})) {
    for (const a of e.lcsh || []) {
      const x = byId.get(a.id) || { id: a.id, label: a.label, slugs: [] };
      x.slugs.push(slug);
      byId.set(a.id, x);
    }
  }
  return [...byId.values()].sort((p, q) => p.id.localeCompare(q.id));
}

// answerFor: the recorded lookup of exactly this label; offline only, else the recorded lookup that
// resolved to this id (the verification file sometimes asked with a variant label).
function answerFor(a, answers, byIdFallback) {
  const exact = answers.find(r => r?.label === a.label);
  if (exact || !byIdFallback) return exact || null;
  return answers.find(r => r?.status === 302 && idOf(r.uri) === a.id) || null;
}

// compare: each anchor against its answer. drifted: [{id, label, slugs, why}]; unchecked likewise.
export function compare(anchors, answers, { byIdFallback = false } = {}) {
  const out = { ok: 0, drifted: [], unchecked: [] };
  for (const a of anchors) {
    const r = answerFor(a, answers, byIdFallback);
    const row = why => ({ id: a.id, label: a.label, slugs: a.slugs, why });
    if (!r) { out.unchecked.push(row('no answer recorded for this label or id')); continue; }
    if (r.status === 404) { out.drifted.push(row(`"${a.label}" no longer names a heading (404)`)); continue; }
    if (r.status !== 302) { out.unchecked.push(row(`HTTP ${r.status}${r.error ? ` (${r.error})` : ''}`)); continue; }
    const id = idOf(r.uri);
    if (id !== a.id) { out.drifted.push(row(`"${a.label}" now resolves to ${id || JSON.stringify(r.uri)}, not ${a.id}`)); continue; }
    if (r.preflabel !== a.label) { out.drifted.push(row(`${a.id}'s preferred label is now "${r.preflabel}", not "${a.label}"`)); continue; }
    out.ok += 1;
  }
  return out;
}

// lookup: one HEAD, redirects not followed. fetchImpl is injected (tests stub it).
export async function lookup(label, fetchImpl) {
  const url = LABEL_URL + encodeURIComponent(label);
  try {
    const r = await fetchImpl(url, { method: 'HEAD', redirect: 'manual', headers: { 'User-Agent': USER_AGENT, Accept: '*/*' } });
    const uri = r.headers.get('x-uri');
    const pref = r.headers.get('x-preflabel');
    return { label, status: r.status, uri: uri || null, preflabel: pref === null ? null : decodePref(pref) };
  } catch (err) {
    return { label, status: 0, uri: null, preflabel: null, error: String(err?.message || err) };
  }
}

// decodePref: X-PrefLabel as text. A header's bytes arrive as latin-1 (so UTF-8 is re-decoded), and
// the value may also be percent-encoded.
export function decodePref(s) {
  let t = s;
  try { t = decodeURIComponent(escape(s)); } catch { /* not UTF-8 bytes: keep */ }
  if (/%[0-9A-Fa-f]{2}/.test(t)) {
    try { t = decodeURIComponent(t); } catch { /* a literal % */ }
  }
  return t;
}

// lookupAll: every anchor's label, one request at a time, SPACING_MS apart.
export async function lookupAll(anchors, fetchImpl, sleep = ms => new Promise(r => setTimeout(r, ms)), log = () => {}) {
  const answers = [];
  for (const [i, a] of anchors.entries()) {
    if (i > 0) await sleep(SPACING_MS);
    const r = await lookup(a.label, fetchImpl);
    log(`${i + 1}/${anchors.length} ${a.id} "${a.label}": ${r.status}${r.uri ? ` ${idOf(r.uri)}` : ''}${r.preflabel && r.preflabel !== a.label ? ` "${r.preflabel}"` : ''}`);
    answers.push(r);
  }
  return answers;
}

export function report(res, total, mode) {
  const lines = [`check-anchors (${mode}): ${total} anchor id(s): ${res.ok} ok, ${res.drifted.length} drifted, ${res.unchecked.length} unchecked`];
  for (const d of res.drifted) lines.push(`  DRIFTED ${d.id} "${d.label}" (${d.slugs.join(', ')}): ${d.why}`);
  for (const d of res.unchecked) lines.push(`  UNCHECKED ${d.id} "${d.label}" (${d.slugs.join(', ')}): ${d.why}`);
  return lines.join('\n');
}

async function main(argv) {
  const arg = n => { const i = argv.indexOf(n); return i > -1 ? argv[i + 1] : undefined; };
  const known = new Set(['--online', '--answers', '--write-answers', '--root']);
  for (const [i, a] of argv.entries()) {
    if (a.startsWith('--') && !known.has(a)) { console.error(`check-anchors: unknown option ${a}`); return 3; }
    if (!a.startsWith('--') && !known.has(argv[i - 1])) { console.error(`check-anchors: unexpected ${a}`); return 3; }
  }
  const root = resolve(arg('--root') || ROOT);
  const data = JSON.parse(readFileSync(join(root, ANCHORS_FILE), 'utf8'));
  const anchors = anchorsToCheck(data);
  let answers;
  let mode;
  if (argv.includes('--online')) {
    mode = `online, ${new Date().toISOString().slice(0, 10)}`;
    console.error(`check-anchors: asking id.loc.gov about ${anchors.length} anchor(s), one every ${SPACING_MS / 1000} s (about ${Math.ceil(anchors.length * SPACING_MS / 60000)} min)`);
    answers = await lookupAll(anchors, globalThis.fetch, undefined, s => console.error(`  ${s}`));
    const out = arg('--write-answers');
    if (out) writeFileSync(resolve(out), JSON.stringify({ checked: new Date().toISOString(), method: `HEAD ${LABEL_URL}<label>, redirects not followed, User-Agent ${USER_AGENT}`, lookups: answers }, null, 1) + '\n');
  } else {
    const file = resolve(root, arg('--answers') || VERIFICATION_FILE);
    mode = `offline, ${file.startsWith(root) ? file.slice(root.length + 1) : file}`;
    const v = JSON.parse(readFileSync(file, 'utf8'));
    answers = [...(v.lookups || []), ...(v.rechecks || [])];
  }
  const res = compare(anchors, answers, { byIdFallback: !argv.includes('--online') });
  console.log(report(res, anchors.length, mode));
  if (res.drifted.length) return 1;
  return res.unchecked.length ? 2 : 0;
}

if (resolve(process.argv[1] || '') === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2)).then(code => process.exit(code), err => { console.error(`check-anchors: ${err?.message || err}`); process.exit(3); });
}
