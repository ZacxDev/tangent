#!/usr/bin/env node
// Unit test for tools/check-anchors.mjs, OFFLINE: recorded answers and a stubbed fetch; no request
// leaves the process. Covers: every anchor id is checked once; the three kinds of drift (404, a label
// that now resolves to another id, a changed preferred label) are reported with the id and the topics
// using it, and an unreachable lookup is "unchecked", never "ok"; the committed crosswalk is clean
// against its committed answers; the online lookup is a HEAD with redirects not followed, the
// anonymous User-Agent and nothing identifying, one request every 6 s; the CLI's exit codes.
// Prints PASS/FAIL; exits 1 on failure.
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync, cpSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { anchorsToCheck, compare, lookup, lookupAll, decodePref, USER_AGENT, SPACING_MS, LABEL_URL } from '../tools/check-anchors.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
let failed = 0;
const result = (ok, name, why = '') => { console.log(ok ? `PASS ${name}` : `FAIL ${name}: ${why}`); if (!ok) failed += 1; };

const crosswalk = { schema: 1, topics: {
  'game-theory': { lcsh: [{ id: 'sh85052941', label: 'Game theory', role: 'core' }, { id: 'sh85106969', label: "Prisoner's dilemma game", role: 'core' }] },
  'evolution-of-cooperation': { lcsh: [{ id: 'sh85106969', label: "Prisoner's dilemma game", role: 'core' }, { id: 'sh85032227', label: 'Cooperativeness', role: 'core' }] },
  'neuroplasticity': { lcsh: [{ id: 'sh85091160', label: 'Neuroplasticity', role: 'core' }] },
  'regression-to-the-mean': { none: 'no heading' },
} };
const anchors = anchorsToCheck(crosswalk);
result(anchors.length === 4 && anchors.map(a => a.id).join(',') === 'sh85032227,sh85052941,sh85091160,sh85106969'
  && anchors.find(a => a.id === 'sh85106969').slugs.join(',') === 'game-theory,evolution-of-cooperation',
  'anchors: each distinct id once, with every topic that uses it; none entries have no id', JSON.stringify(anchors));

const ok = (label, id, pref = label) => ({ label, status: 302, uri: `http://id.loc.gov/authorities/subjects/${id}`, preflabel: pref });
const clean = [ok('Game theory', 'sh85052941'), ok("Prisoner's dilemma game", 'sh85106969'), ok('Cooperativeness', 'sh85032227'), ok('Neuroplasticity', 'sh85091160')];
const c0 = compare(anchors, clean);
result(c0.ok === 4 && c0.drifted.length === 0 && c0.unchecked.length === 0, 'compare: all four resolve to their id and label: 0 drifted', JSON.stringify(c0));

const drifted = [
  { label: 'Game theory', status: 404, uri: null, preflabel: null },                       // no heading any more
  ok("Prisoner's dilemma game", 'sh2099000001'),                                           // now another id
  ok('Cooperativeness', 'sh85032227', 'Cooperativeness (Psychology)'),                      // renamed
  { label: 'Neuroplasticity', status: 0, uri: null, preflabel: null, error: 'timeout' },    // unreachable
];
const c1 = compare(anchors, drifted);
const why = Object.fromEntries(c1.drifted.map(d => [d.id, d.why]));
result(c1.ok === 0 && c1.drifted.length === 3 && c1.unchecked.length === 1 && c1.unchecked[0].id === 'sh85091160',
  'compare: a 404, a new id and a new label are DRIFTED; an unreachable lookup is unchecked, never ok', JSON.stringify(c1));
result(why.sh85052941 === '"Game theory" no longer names a heading (404)'
  && why.sh85106969 === `"Prisoner's dilemma game" now resolves to sh2099000001, not sh85106969`
  && why.sh85032227 === `sh85032227's preferred label is now "Cooperativeness (Psychology)", not "Cooperativeness"`
  && c1.drifted.find(d => d.id === 'sh85106969').slugs.join(',') === 'game-theory,evolution-of-cooperation',
  'compare: each drift names the id, what changed, and the topics to fix', JSON.stringify(why));
// Offline only: a recorded variant-label lookup that resolved to the id counts (as checkVerification).
const variant = [{ label: 'Neuronal plasticity', status: 302, uri: 'http://id.loc.gov/authorities/subjects/sh85091160', preflabel: 'Neuroplasticity' }];
const neuro = anchors.filter(a => a.id === 'sh85091160');
result(compare(neuro, variant, { byIdFallback: true }).ok === 1 && compare(neuro, variant).unchecked.length === 1,
  'compare: offline, a recorded lookup by a variant label resolving to the id counts; online it must be the label itself');

// The committed crosswalk against its committed answers: clean (the offline mode the suite runs).
{
  const r = spawnSync(process.execPath, [join(root, 'tools', 'check-anchors.mjs')], { encoding: 'utf8' });
  result(r.status === 0 && /111 anchor id\(s\): 111 ok, 0 drifted, 0 unchecked/.test(r.stdout), 'cli offline: the committed crosswalk has 0 drifted ids (111 checked)', `rc ${r.status} ${r.stdout}${r.stderr}`);
}
// The CLI on a fixture with drift: exit 1, the drifted ids listed.
{
  const dir = mkdtempSync(join(tmpdir(), 'check-anchors-'));
  mkdirSync(join(dir, 'lib'));
  writeFileSync(join(dir, 'lib', 'topic-anchors.json'), JSON.stringify(crosswalk));
  writeFileSync(join(dir, 'answers.json'), JSON.stringify({ lookups: drifted }));
  const r = spawnSync(process.execPath, [join(root, 'tools', 'check-anchors.mjs'), '--root', dir, '--answers', join(dir, 'answers.json')], { encoding: 'utf8' });
  result(r.status === 1 && r.stdout.includes('4 anchor id(s): 0 ok, 3 drifted, 1 unchecked') && r.stdout.includes('DRIFTED sh85052941 "Game theory" (game-theory)')
    && r.stdout.includes('UNCHECKED sh85091160'), 'cli offline: drift exits 1 and lists every drifted id', `rc ${r.status} ${r.stdout}${r.stderr}`);
  writeFileSync(join(dir, 'answers.json'), JSON.stringify({ lookups: clean.slice(0, 3) }));
  const u = spawnSync(process.execPath, [join(root, 'tools', 'check-anchors.mjs'), '--root', dir, '--answers', join(dir, 'answers.json')], { encoding: 'utf8' });
  result(u.status === 2 && u.stdout.includes('3 ok, 0 drifted, 1 unchecked'), 'cli offline: an anchor with no answer exits 2 (never a silent ok)', `rc ${u.status} ${u.stdout}`);
  const bad = spawnSync(process.execPath, [join(root, 'tools', 'check-anchors.mjs'), '--onlin'], { encoding: 'utf8' });
  result(bad.status === 3, 'cli: an unknown option exits 3 (a typo never runs a check it did not mean)', `rc ${bad.status}`);
}

// ---- online, with a stubbed fetch
{
  const calls = [];
  const headers = h => ({ get: k => (k.toLowerCase() in h ? h[k.toLowerCase()] : null) });
  const fetchImpl = async (url, init) => {
    calls.push({ url, init });
    const label = decodeURIComponent(url.slice(LABEL_URL.length));
    if (label === 'Game theory') return { status: 302, headers: headers({ 'x-uri': 'http://id.loc.gov/authorities/subjects/sh85052941', 'x-preflabel': 'Game theory' }) };
    if (label === "Prisoner's dilemma game") return { status: 302, headers: headers({ 'x-uri': 'http://id.loc.gov/authorities/subjects/sh85106969', 'x-preflabel': "Prisoner's dilemma game" }) };
    if (label === 'Cooperativeness') return { status: 404, headers: headers({}) };
    throw new Error('network down');
  };
  const sleeps = [];
  const answers = await lookupAll(anchors, fetchImpl, async ms => { sleeps.push(ms); });
  result(calls.length === 4 && calls.every(c => c.init.method === 'HEAD' && c.init.redirect === 'manual' && c.url.startsWith('https://id.loc.gov/authorities/subjects/label/')),
    'online: one HEAD per anchor id to id.loc.gov, redirects not followed', JSON.stringify(calls.map(c => [c.url, c.init.method, c.init.redirect])));
  result(calls[1].url === `${LABEL_URL}Game%20theory` && calls[3].url === `${LABEL_URL}Prisoner's%20dilemma%20game`, 'online: the label is URL-encoded', calls.map(c => c.url).join(' '));
  const sent = calls.map(c => JSON.stringify(c.init.headers));
  result(calls.every(c => c.init.headers['User-Agent'] === USER_AGENT && USER_AGENT === 'Tangent-book-client/1' && Object.keys(c.init.headers).sort().join(',') === 'Accept,User-Agent')
    && sent.every(h => !h.includes('@') && !/mailto|from|contact/i.test(h)),
    'online: the anonymous User-Agent only; no email, From or contact header', sent[0]);
  result(sleeps.length === 3 && sleeps.every(ms => ms === SPACING_MS) && SPACING_MS === 6000, 'online: one request every 6 s (never two at once)', JSON.stringify(sleeps));
  const c = compare(anchors, answers);
  result(c.ok === 2 && c.drifted.length === 1 && c.drifted[0].id === 'sh85032227' && c.unchecked.length === 1 && c.unchecked[0].why.includes('network down'),
    'online: answers are compared the same way (404 drifted; a failed lookup unchecked)', JSON.stringify(c));
  const one = await lookup('Neuroplasticity', async () => ({ status: 302, headers: headers({ 'x-uri': 'http://id.loc.gov/authorities/subjects/sh85091160', 'x-preflabel': 'Neuroplasticity' }) }));
  result(one.status === 302 && one.uri.endsWith('sh85091160') && one.preflabel === 'Neuroplasticity', 'online: a lookup reads X-Uri and X-PrefLabel', JSON.stringify(one));
}
result(decodePref('Ã\u0089conomie') === 'Économie' && decodePref('Prisoner%27s dilemma game') === "Prisoner's dilemma game" && decodePref('Game theory') === 'Game theory',
  'online: X-PrefLabel is read as text (UTF-8 bytes, percent-encoding)');

process.exit(failed ? 1 : 0);
