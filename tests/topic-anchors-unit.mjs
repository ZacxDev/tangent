#!/usr/bin/env node
// Unit test for the subject-heading crosswalk (lib/topic-anchors.json, lib/topic-anchors.mjs):
//   1. the REAL file: every built-in topic (app.js) is covered exactly once — LCSH anchors or an
//      explicit none with a reason — every id is well-formed, and every anchor agrees with the
//      recorded id.loc.gov answer (lib/topic-anchors.verification.json), offline;
//   2. the validator refuses each way the file can be wrong (unknown slug, missing slug, both /
//      neither, bad id, empty label, duplicate id, extra field);
//   3. the exporter refuses an index built from a bad crosswalk, and writes `anchors` per topic.
// Prints PASS/FAIL lines; exits 1 on failure.
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkVerification, readAnchors, validateAnchors, VERIFICATION_FILE } from '../lib/topic-anchors.mjs';
import { buildIndex, loadTopics } from '../tools/export-study.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
let failed = 0;
const result = (ok, name, why = '') => { console.log(ok ? `PASS ${name}` : `FAIL ${name}: ${why}`); if (!ok) failed += 1; };

// 1. The real crosswalk.
const slugs = loadTopics(root).map(t => t.slug);
const data = readAnchors(root);
const problems = validateAnchors(data, slugs);
result(slugs.length === 46, 'anchors[real] app.js has the 46 built-in topics', String(slugs.length));
result(problems.length === 0, 'anchors[real] lib/topic-anchors.json is valid for every built-in topic', problems.join('; '));
const entries = Object.entries(data.topics);
const anchored = entries.filter(([, e]) => e.lcsh?.length).length;
const none = entries.filter(([, e]) => e.none).length;
result(anchored + none === 46 && entries.length === 46, `anchors[real] 46 entries: ${anchored} anchored + ${none} explicitly none`, `${anchored} + ${none} of ${entries.length}`);
const ids = entries.flatMap(([, e]) => (e.lcsh || []).map(a => a.id));
const verification = JSON.parse(readFileSync(join(root, VERIFICATION_FILE), 'utf8'));
const vProblems = checkVerification(data, verification);
result(vProblems.length === 0, `anchors[verified] all ${ids.length} anchor uses (${new Set(ids).size} distinct ids) match their recorded id.loc.gov lookup`, vProblems.join('; '));
result(/^\d{4}-\d{2}-\d{2}$/.test(verification.checked || '') && /id\.loc\.gov/.test(verification.method || ''), 'anchors[verified] the record says when and how it was checked', JSON.stringify({ checked: verification.checked, method: verification.method }));
// Design §8 / §9.1 pins: Prisoner's dilemma is listed EXPLICITLY for game-theory (its LCSH broader
// terms are not Game theory); neuroplasticity is anchored on sh85091160.
const has = (slug, id) => (data.topics[slug]?.lcsh || []).some(a => a.id === id);
result(has('game-theory', 'sh85052941') && has('game-theory', 'sh85106969') && has('evolution-of-cooperation', 'sh85032227') && has('neuroplasticity', 'sh85091160'), 'anchors[design] the §9 anchors are present');
// The verification check itself can fail (positive control for the instrument): a wrong label, and an
// id with no lookup, are both reported.
const tampered = JSON.parse(JSON.stringify(data));
tampered.topics['game-theory'].lcsh[0].label = 'Game theory (Mathematics)';
tampered.topics.neuroplasticity.lcsh.push({ id: 'sh99999999', label: 'Invented' });
const tp = checkVerification(tampered, verification);
result(tp.length === 2 && tp.some(p => p.includes('not "Game theory (Mathematics)"')) && tp.some(p => p.includes('sh99999999')), 'anchors[verified] control: a wrong label and an unverified id are both caught', tp.join('; '));

// 2. The validator's refusals, on a two-topic fixture.
const two = ['a-topic', 'b-topic'];
const good = { schema: 1, topics: { 'a-topic': { lcsh: [{ id: 'sh85052941', label: 'Game theory', role: 'core' }, { id: 'sh85106969', label: "Prisoner's dilemma game", role: 'related', 'muse_ember_2026-12-26': 'one game, not the theory' }] }, 'b-topic': { none: 'no heading fits' } } };
const withAnchor = a => ({ ...good, topics: { ...good.topics, 'a-topic': { lcsh: [a] } } });
result(validateAnchors(good, two).length === 0, 'validate: a good crosswalk passes', validateAnchors(good, two).join('; '));
const cases = {
  'unknown slug': [{ ...good, topics: { ...good.topics, 'c-topic': { none: 'x' } } }, /c-topic: not a built-in topic/],
  'missing slug': [{ ...good, topics: { 'a-topic': good.topics['a-topic'] } }, /b-topic: no entry/],
  'both anchors and none': [{ ...good, topics: { ...good.topics, 'b-topic': { none: 'x', lcsh: [{ id: 'sh85052941', label: 'Game theory', role: 'core' }] } } }, /b-topic: give exactly one/],
  'a missing role': [withAnchor({ id: 'sh85052941', label: 'Game theory' }), /sh85052941 needs a role/],
  'an unknown role': [withAnchor({ id: 'sh85052941', label: 'Game theory', role: 'primary' }), /sh85052941 needs a role/],
  'a related anchor with no reason': [withAnchor({ id: 'sh85052941', label: 'Game theory', role: 'related' }), /related but records no reason/],
  'neither': [{ ...good, topics: { ...good.topics, 'b-topic': {} } }, /b-topic: give exactly one/],
  'empty none reason': [{ ...good, topics: { ...good.topics, 'b-topic': { none: '  ' } } }, /b-topic: give exactly one/],
  'empty lcsh list': [{ ...good, topics: { ...good.topics, 'a-topic': { lcsh: [] } } }, /a-topic: give exactly one/],
  'bad id': [withAnchor({ id: 'n79021164', label: 'x', role: 'core' }), /not an LCSH subject id/],
  'empty label': [withAnchor({ id: 'sh85052941', label: '', role: 'core' }), /no usable label/],
  'duplicate id': [{ ...good, topics: { ...good.topics, 'a-topic': { lcsh: [{ id: 'sh85052941', label: 'Game theory', role: 'core' }, { id: 'sh85052941', label: 'Game theory', role: 'core' }] } } }, /listed twice/],
  'extra field': [withAnchor({ id: 'sh85052941', label: 'Game theory', role: 'core', broader: true }), /fields other than id, label, role/],
  'wrong schema': [{ topics: good.topics }, /schema 1/],
};
for (const [name, [bad, re]] of Object.entries(cases)) {
  const p = validateAnchors(bad, two);
  result(p.some(x => re.test(x)), `validate: refuses ${name}`, p.join('; ') || 'accepted');
}

// 3. The exporter: anchors pass through, and a bad crosswalk fails the export.
const index = buildIndex(root);
const gt = index.topics.find(t => t.slug === 'game-theory');
result(Array.isArray(gt?.anchors?.lcsh) && gt.anchors.lcsh.every(a => Object.keys(a).join() === 'id,label,role'), 'export: each topic carries anchors {lcsh:[{id,label,role}]} (no reasons)', JSON.stringify(gt?.anchors));
// The cross-check's verdicts (DISAGREEMENTS.md): every anchor Muse Ember said does not fit is
// related, with its reason; every other anchor is core.
{
  const md = readFileSync(join(root, 'tests', 'fixtures', 'book-gold', 'DISAGREEMENTS.md'), 'utf8');
  const misfit = new Map([...md.matchAll(/^- `([^`]+)` (sh\d+) ".*?": draft \*\*anchor\*\*, Muse \*\*does not fit\*\* — (.*)$/gm)].map(m => [`${m[1]} ${m[2]}`, m[3].trim()]));
  const wrong = [];
  for (const [slug, e] of Object.entries(data.topics)) for (const a of e.lcsh || []) {
    const r = misfit.get(`${slug} ${a.id}`);
    if (r ? (a.role !== 'related' || a['muse_ember_2026-12-26'] !== r) : a.role !== 'core') wrong.push(`${slug} ${a.id} ${a.role}`);
  }
  result(misfit.size === 57 && wrong.length === 0, `anchors[roles] the ${misfit.size} anchors Muse Ember rejected are related (with its reason), the rest core`, wrong.join('; '));
}
result(index.topics.every(t => t.anchors && (t.anchors.lcsh?.length > 0) !== Boolean(t.anchors.none)), 'export: every exported topic has exactly one of lcsh / none');
const tmp = mkdtempSync(join(tmpdir(), 'rh-anchors-'));
try {
  for (const f of ['app.js', 'lesson-data.js', 'lesson-engine.js', 'infographic-data.js', 'sections-data.js', 'lessons', 'reports', 'sections', 'lib']) cpSync(join(root, f), join(tmp, f), { recursive: true });
  const broken = JSON.parse(JSON.stringify(data));
  delete broken.topics['game-theory'];
  broken.topics['not-a-topic'] = { none: 'x' };
  writeFileSync(join(tmp, 'lib', 'topic-anchors.json'), JSON.stringify(broken));
  let threw = '';
  try { buildIndex(tmp); } catch (err) { threw = err.message; }
  result(/not-a-topic: not a built-in topic/.test(threw) && /game-theory: no entry/.test(threw), 'export: a crosswalk with an unknown slug and a missing one fails the export', threw || 'no error');
} finally {
  rmSync(tmp, { recursive: true, force: true });
}

process.exit(failed ? 1 : 0);
