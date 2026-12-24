#!/usr/bin/env node
// Unit tests for tools/sidebar-loop-lib.mjs (+ one end-to-end run of tools/sidebar-loop.mjs over a
// fixture SQLite DB). Expectations are literal: real session ids, hand-labelled questions.
//   node tests/sidebar-loop-unit.mjs     — PASS/FAIL per test, exits 1 on any failure
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, existsSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildProposals, buildSessionIndex, classify, conceptsByWording, existingGlossaryTerms, findTerm,
  findTermConcepts, hubSessionID, lessonStrings, loadLessonSource, parseStepLabel, sessionIDFor,
  slugsFromAppJs, splitLeadingQuote, threadTangents, trailQuestion, userSessionID,
} from '../tools/sidebar-loop-lib.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
let failed = 0, passed = 0;
function test(name, fn) {
  try { fn(); console.log(`PASS ${name}`); passed += 1; } catch (error) { console.log(`FAIL ${name}: ${error.message}`); failed += 1; }
}
function eq(got, want, what = '') {
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g !== w) throw new Error(`${what}\n   got ${g}\n  want ${w}`);
}

// ── session ids ──────────────────────────────────────────────────────────────────────────────
const OPERATOR = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee'; // a fake legacy-owner id (the real one is deployment config)
test('unit[sidebar] sessionIDFor reproduces a REAL live session id (evolution-of-tools)', () => {
  // Read from the live opencode DB on 2026-12-23 (session_v2.id holding the 9 evolution-of-tools questions).
  eq(sessionIDFor('evolution-of-tools'), 'ses_rh413da295e766a4dcd77c5fee');
  eq(sessionIDFor('neuroplasticity'), 'ses_rhc1ee2e88af2698ea7d9fc8f3');
});
test('unit[sidebar] userSessionID matches server/opencode.go userSessionID', () => {
  // Vectors printed by the Go function itself (go test, 2026-12-23 and, for OPERATOR, 2026-12-24).
  eq(userSessionID(OPERATOR, 'evolution-of-tools'), 'ses_rh97caa146a48c4b4e870674bc');
  eq(userSessionID('00000000-0000-4000-8000-000000000001', 'game-theory'), 'ses_rhff986282400ed84736ba9360');
});
test('unit[sidebar] hub.sid: the legacy owner keeps the per-topic id, others get the per-user id', () => {
  eq(hubSessionID(OPERATOR, 'evolution-of-tools', OPERATOR), 'ses_rh413da295e766a4dcd77c5fee');
  eq(hubSessionID(OPERATOR, 'evolution-of-tools', ''), 'ses_rh97caa146a48c4b4e870674bc');
});
test('unit[sidebar] buildSessionIndex maps legacy + per-user ids back to (owner, slug)', () => {
  const other = '00000000-0000-4000-8000-000000000001';
  const idx = buildSessionIndex(['evolution-of-tools', 'game-theory'], { legacyOwner: OPERATOR, users: [OPERATOR, other] });
  eq(idx.get('ses_rh413da295e766a4dcd77c5fee'), { owner: 'legacy', slug: 'evolution-of-tools' });
  eq(idx.get('ses_rhff986282400ed84736ba9360'), { owner: other, slug: 'game-theory' });
  eq(idx.has('ses_rh97caa146a48c4b4e870674bc'), false, 'the legacy owner never has a per-user session');
  eq(idx.size, 4);
});
test('unit[sidebar] slugsFromAppJs reads every topic in app.js', () => {
  const slugs = slugsFromAppJs(readFileSync(join(ROOT, 'app.js'), 'utf8'));
  if (slugs.length < 40) throw new Error(`only ${slugs.length} slugs`);
  for (const s of ['evolution-of-tools', 'compound-interest', 'neuroplasticity', 'mimetic-desire']) if (!slugs.includes(s)) throw new Error(`missing ${s}`);
  eq(slugsFromAppJs("const topics = [\n  { slug: 'a-b', title: 'x' },\n  { slug: 'c', title: 'y' },\n];"), ['a-b', 'c']);
});

// ── classification ───────────────────────────────────────────────────────────────────────────
const LABELLED = [
  // measured live 2026-12-23
  ['whats sinew', { kind: 'define', term: 'sinew' }],
  ['What materials beyond obsidian, flint, and bone were used for tools?', { kind: 'tangent' }],
  ['where did plant gums come from', { kind: 'tangent' }],
  ['examples of plants used', { kind: 'tangent' }],
  ['what about in the americas', { kind: 'tangent' }],
  ['which insects?', { kind: 'tangent' }],
  ['how did they get it?', { kind: 'tangent' }],
  ['"Ochre-loaded plant resin" - whats ochre?', { kind: 'define', term: 'ochre', quote: 'Ochre-loaded plant resin' }],
  ['where did they get it', { kind: 'tangent' }],
  ['eli5', { kind: 'simplify' }],
  ['recent progress in this field', { kind: 'research' }],
  ['explain in simple terms', { kind: 'simplify' }],
  ['find new reserach in this field', { kind: 'research' }],
  ['Look up the current US 10-year Treasury yield (cite where you found it), then use Python to compute what $10,000 grows to.', { kind: 'research' }],
  ['In one short paragraph: what is opportunity cost? Use python to compute the 20-year opportunity cost.', { kind: 'other' }],
  // others
  ["What's a hammerstone?", { kind: 'define', term: 'hammerstone' }],
  ['what is the Levallois technique', { kind: 'define', term: 'levallois technique' }],
  ['define knapping', { kind: 'define', term: 'knapping' }],
  ['what does hafting mean?', { kind: 'define', term: 'hafting' }],
  ['what does this mean', { kind: 'simplify' }],
  ['birch tar?', { kind: 'define', term: 'birch tar' }],
  ['who was Ötzi', { kind: 'define', term: 'ötzi' }],
  ['whats that', { kind: 'other' }],
  ['what is the difference between bronze and brass', { kind: 'tangent' }],
  ['I don’t get this part', { kind: 'simplify' }],
  ['why did bronze come before iron?', { kind: 'tangent' }],
  ['are there examples from Australia?', { kind: 'tangent' }],
  ['any new studies on this?', { kind: 'research' }],
  ['cool', { kind: 'other' }],
  ['“Heat-treated silcrete” — what’s silcrete?', { kind: 'define', term: 'silcrete', quote: 'Heat-treated silcrete' }],
  ["'microliths'", { kind: 'define', term: 'microliths', quote: 'microliths' }],
];
for (const [q, want] of LABELLED) {
  test(`unit[sidebar] classify ${JSON.stringify(q).slice(0, 60)}`, () => eq(classify(q), want));
}
test('unit[sidebar] splitLeadingQuote keeps apostrophes inside a question intact', () => {
  eq(splitLeadingQuote("what's sinew"), null);
  eq(splitLeadingQuote('"Ochre-loaded plant resin" - whats ochre?'), { quote: 'Ochre-loaded plant resin', rest: 'whats ochre?' });
});

// ── threads ──────────────────────────────────────────────────────────────────────────────────
const T0 = Date.parse('2026-12-23T21:22:00Z');
const SES = 'ses_rh413da295e766a4dcd77c5fee';
const ETQ = [
  'whats sinew', 'What materials beyond obsidian, flint, and bone were used for tools?', 'where did plant gums come from',
  'examples of plants used', 'what about in the americas', 'which insects?', 'how did they get it?',
  '"Ochre-loaded plant resin" - whats ochre?', 'where did they get it',
].map((question, i) => ({ id: `msg_${i}`, sessionId: SES, seq: i + 1, time: T0 + i * 40_000, slug: 'evolution-of-tools', stepLabel: 'Idea 2 · Try it', highlight: '', question, ...classify(question) }));

test('unit[sidebar] threadTangents groups the live evolution-of-tools session into 2 threads', () => {
  const th = threadTangents(ETQ);
  eq(th.map(t => t.questions.map(q => q.id)), [['msg_1', 'msg_2', 'msg_3', 'msg_4', 'msg_5', 'msg_6'], ['msg_8']]);
  eq(th.map(t => t.context && t.context.id), ['msg_0', 'msg_7']);
});
test('unit[sidebar] threadTangents breaks a run on a new screen and on a long gap', () => {
  const qs = [
    { id: 'a', sessionId: 's', seq: 1, time: 0, stepLabel: 'Idea 1 · Try it', kind: 'tangent', question: 'which?' },
    { id: 'b', sessionId: 's', seq: 2, time: 1000, stepLabel: 'Idea 2 · Try it', kind: 'tangent', question: 'where?' },
    { id: 'c', sessionId: 's', seq: 3, time: 1000 + 31 * 60_000, stepLabel: 'Idea 2 · Try it', kind: 'tangent', question: 'how?' },
    { id: 'd', sessionId: 's', seq: 4, time: 1000 + 32 * 60_000, stepLabel: 'Idea 2 · Try it', kind: 'tangent', question: 'why?' },
  ];
  eq(threadTangents(qs).map(t => t.questions.map(q => q.id)), [['a'], ['b'], ['c', 'd']]);
});
test('unit[sidebar] trailQuestion: pronoun root gets its define context; plain root is kept', () => {
  const th = threadTangents(ETQ);
  eq(trailQuestion(th[0]), 'What materials beyond obsidian, flint, and bone were used for tools?');
  eq(trailQuestion(th[1]), 'Ochre: where did they get it?');
});
test('unit[sidebar] parseStepLabel', () => {
  eq(parseStepLabel('Idea 2 · Try it'), { conceptIndex: 1, stage: 'Try it' });
  eq(parseStepLabel('Idea 3 of 4 · Worked example'), { conceptIndex: 2, stage: 'Worked example' });
  eq(parseStepLabel('Finished · Recap'), { conceptIndex: null, stage: 'Recap' });
  eq(parseStepLabel(''), { conceptIndex: null, stage: '' });
});

// ── lesson cross-reference ───────────────────────────────────────────────────────────────────
const LESSON_SRC = `window.lessonData['fx'] = {
  title: 'Fixture',
  scenario: { name: 'Amara', setup: 'A curator builds a gallery.' },
  interactives: { 'fx-kit': { type: 'sorter', prompt: 'Sort the parts.', items: [{ id: 'sinew', text: 'Animal sinew lashing', why: 'It shrinks as it dries.' }] } },
  concepts: [
    { id: 'fx-stone', title: 'Stone', hook: 'A **flint** flake and an obsidian blade.', explain: ['Knappers struck a core with a hammerstone.'] },
    { id: 'fx-glue', title: 'Glue', activity: { id: 'fx-kit' }, hook: 'Plant gum mixed with red ochre.', explain: ['Mixed with ochre and dried near a fire, it holds a stone point.'],
      sources: [{ label: 'Wadley 2009', url: 'https://example.org/ochre' }] },
    { id: 'fx-ages', title: 'Ages', hook: 'Bronze, then iron, after stone.', explain: ['Wood and bone and fibre still dominate.'] },
  ],
  recap: { sentence: 'Tools are recipes.' },
};`;
const fx = loadLessonSource(LESSON_SRC, 'fx');
const FX_STRINGS = lessonStrings(fx.lesson);

test('unit[sidebar] lessonStrings attributes interactives to their concept and skips ids/urls', () => {
  const sinew = FX_STRINGS.find(s => s.text === 'Animal sinew lashing');
  eq({ path: sinew.path, concept: sinew.concept }, { path: 'interactives.fx-kit.items[0].text', concept: 'fx-glue' });
  if (FX_STRINGS.some(s => s.text.startsWith('https://') || s.text === 'sorter' || s.text === 'fx-stone')) throw new Error('ids/urls/types leaked into lesson text');
});
test('unit[sidebar] findTerm: whole word, plural-tolerant, markdown-insensitive', () => {
  eq(findTerm(FX_STRINGS, 'ochre').map(w => w.path), ['fx-glue.hook', 'fx-glue.explain[0]']);
  eq(findTerm(FX_STRINGS, 'flint').map(w => w.path), ['fx-stone.hook']);
  eq(findTerm(FX_STRINGS, 'gums').map(w => w.path), ['fx-glue.hook']);
  eq(findTerm(FX_STRINGS, 'one').length, 0, '"one" must not match inside "bone"/"stone"');
  eq(findTermConcepts(FX_STRINGS, 'sinew'), ['fx-glue']);
});
test('unit[sidebar] existingGlossaryTerms: none, lesson array, concept map, window registry', () => {
  eq(existingGlossaryTerms(fx.lesson, fx.window, 'fx'), []);
  eq(existingGlossaryTerms({ glossary: [{ term: 'Sinew', definition: 'x', aliases: ['tendon'] }, 'ochre'] }, {}, 'fx'), ['sinew', 'tendon', 'ochre']);
  eq(existingGlossaryTerms({ concepts: [{ id: 'c', glossary: { Knapping: 'shaping stone' } }] }, {}, 'fx'), ['knapping']);
  eq(existingGlossaryTerms({}, { glossaryData: { fx: [{ word: 'Flint' }] }, lessonData: {} }, 'fx'), ['flint']);
});
test('unit[sidebar] conceptsByWording ignores words most concepts share', () => {
  // "wood" is only in fx-ages; "ochre"/"gum" only in fx-glue; "stone" is in all three concepts.
  eq(conceptsByWording(FX_STRINGS, ['where did plant gums and ochre come from']), [{ concept: 'fx-glue', words: ['gum', 'ochre', 'plant'] }]);
  eq(conceptsByWording(FX_STRINGS, ['what about stone and wood']), [{ concept: 'fx-ages', words: ['wood'] }]);
});

// ── proposals ────────────────────────────────────────────────────────────────────────────────
function fxLessons(glossary = []) {
  return { 'evolution-of-tools': { strings: FX_STRINGS, glossary, concepts: ['fx-stone', 'fx-glue', 'fx-ages'], report: '## Hafting\nToolmakers at Sibudu mixed gum with ochre.' } };
}
test('unit[sidebar] buildProposals: glossary statuses, ids, old text, trails, counts', () => {
  const extra = { id: 'msg_9', sessionId: SES, seq: 10, time: T0 + 600_000, slug: 'evolution-of-tools', stepLabel: 'Idea 1 · How it works', highlight: 'mixed gum with ochre', question: 'whats bitumen', ...classify('whats bitumen') };
  const r = buildProposals([...ETQ, extra], fxLessons(['sinew']), {});
  const t = r.topics['evolution-of-tools'];
  eq(t.glossary.map(g => [g.id, g.status, g.concepts, g.triggers.length]), [
    ['gloss-evolution-of-tools-ochre', 'used-undefined', ['fx-glue'], 1],
    ['gloss-evolution-of-tools-bitumen', 'not-in-lesson', [], 1],
  ]);
  eq(t.alreadyInGlossary.map(g => g.term), ['sinew']);
  // "Ochre-loaded plant resin" is not in the lesson or report; the highlight IS in the report.
  eq(t.oldText.map(o => o.snippet), ['Ochre-loaded plant resin']);
  eq(t.trails.map(x => [x.id, x.candidate, x.concept, x.questions.length]), [
    ['trail-evolution-of-tools-116b88f1', 'What materials beyond obsidian, flint, and bone were used for tools?', 'fx-glue', 6],
    ['trail-evolution-of-tools-9a6fe714', 'Ochre: where did they get it?', 'fx-glue', 1],
  ]);
  eq(r.counts, { questions: 10, byKind: { define: 3, tangent: 7, simplify: 0, research: 0, other: 0 }, proposals: { glossary: 2, trail: 2, simplify: 0, refresh: 0 }, decided: 0 });
});
test('unit[sidebar] buildProposals: decided proposals are listed as decided, not re-proposed', () => {
  const r = buildProposals(ETQ, fxLessons(), { 'gloss-evolution-of-tools-sinew': { status: 'approved' }, 'trail-evolution-of-tools-9a6fe714': { status: 'rejected', note: 'too thin' } });
  const t = r.topics['evolution-of-tools'];
  eq(t.glossary.map(g => g.id), ['gloss-evolution-of-tools-ochre']);
  eq(t.trails.map(x => x.id), ['trail-evolution-of-tools-116b88f1']);
  eq(r.decided.map(d => [d.id, d.decision.status]), [['gloss-evolution-of-tools-sinew', 'approved'], ['trail-evolution-of-tools-9a6fe714', 'rejected']]);
  eq(r.counts.decided, 2);
});
test('unit[sidebar] buildProposals: simplify hits group by screen; research by topic', () => {
  const mk = (id, question, stepLabel, slug = 'neuroplasticity') => ({ id, sessionId: 'x', seq: Number(id.slice(1)), time: T0, slug, stepLabel, highlight: '', question, ...classify(question) });
  const r = buildProposals([mk('m1', 'eli5', 'Idea 1 · How it works'), mk('m2', 'explain in simple terms', 'Idea 1 · How it works'), mk('m3', 'eli5', 'Finished · Recap'), mk('m4', 'recent progress in this field', 'Idea 1 · How it works')], { neuroplasticity: { strings: [], glossary: [], concepts: ['np-a'], report: '' } });
  const t = r.topics.neuroplasticity;
  eq(t.fixes.map(f => [f.id, f.concept, f.questions.length]), [['fix-neuroplasticity-idea-1-how-it-works', 'np-a', 2], ['fix-neuroplasticity-finished-recap', null, 1]]);
  eq(t.research.map(x => [x.id, x.questions.length]), [['refresh-neuroplasticity', 1]]);
});

// ── end to end over a fixture DB (no cluster) ───────────────────────────────────────────────
test('unit[sidebar] e2e: CLI --db maps sessions, skips non-rh messages, reports unmapped, writes gitignored output', () => {
  const { DatabaseSync } = process.getBuiltinModule('node:sqlite');
  const dir = mkdtempSync(join(tmpdir(), 'sidebar-loop-test-'));
  try {
    const db = new DatabaseSync(join(dir, 'opencode.db'));
    db.exec(`CREATE TABLE session_v2 (id text PRIMARY KEY, title text, time_created integer);
             CREATE TABLE session_message (id text PRIMARY KEY, session_id text, type text, seq integer, time_created integer, time_updated integer, data text);`);
    const other = '00000000-0000-4000-8000-000000000001';
    const sessions = [SES, userSessionID(other, 'game-theory'), 'ses_rhdeadbeefdeadbeefdeadbeef'];
    for (const s of sessions) db.prepare('INSERT INTO session_v2 VALUES (?, ?, ?)').run(s, 't', T0);
    const ins = db.prepare('INSERT INTO session_message VALUES (?, ?, ?, ?, ?, ?, ?)');
    const rh = (question, stepLabel = 'Idea 2 · Try it') => JSON.stringify({ text: 'WRAPPED PROMPT', metadata: { rh: { question, highlight: '', stepLabel } } });
    ins.run('m1', SES, 'user', 1, T0, T0, rh('whats sinew'));
    ins.run('m2', SES, 'assistant', 2, T0, T0, JSON.stringify({ text: 'sinew is…' }));
    ins.run('m3', SES, 'user', 3, T0 + 1000, T0, rh('which insects?'));
    ins.run('m4', SES, 'user', 4, T0 + 2000, T0, JSON.stringify({ text: 'no metadata' }));
    ins.run('m5', sessions[1], 'user', 1, Date.parse('2026-12-01T00:00:00Z'), T0, rh('eli5', 'Idea 1 · How it works'));
    ins.run('m6', sessions[2], 'user', 1, T0, T0, rh('what is x'));
    // A made-up term no lesson or glossary will ever hold, so the proposal/decision path below does
    // not depend on live lesson content ("sinew" stopped being proposed once the glossary defined it).
    ins.run('m7', SES, 'user', 5, T0 + 3000, T0, rh('whats zorblax'));
    db.close();
    const out = join(dir, 'out');
    const run = extra => {
      const stdout = execFileSync(process.execPath, [join(ROOT, 'tools', 'sidebar-loop.mjs'), '--db', dir, '--out', out, '--legacy-user', OPERATOR, '--user', other, ...extra], { encoding: 'utf8', env: { ...process.env, RH_KUBECONFIG: '' } });
      return { stdout, report: JSON.parse(readFileSync(join(out, 'report.json'), 'utf8')) };
    };
    let { stdout, report } = run([]);
    eq(report.source.unmapped, [{ id: 'ses_rhdeadbeefdeadbeefdeadbeef', questions: 1 }]);
    eq(report.source.withoutMetadata, 1);
    // ORDER BY session_id, seq: ses_rh413… (legacy) before ses_rhff98… (per-user).
    eq(report.questions.map(q => [q.id, q.slug, q.owner, q.kind, q.term]), [
      ['m1', 'evolution-of-tools', 'legacy', 'define', 'sinew'],
      ['m3', 'evolution-of-tools', 'legacy', 'tangent', null],
      ['m7', 'evolution-of-tools', 'legacy', 'define', 'zorblax'],
      ['m5', 'game-theory', 'user', 'simplify', null],
    ]);
    if (report.questions.some(q => /WRAPPED PROMPT/.test(JSON.stringify(q)))) throw new Error('wrapped prompt text leaked into the report');
    if (!existsSync(join(out, 'report.md')) || !existsSync(join(out, 'decisions.json'))) throw new Error('report.md / decisions.json not written');
    if (!/1 unmapped session/.test(stdout)) throw new Error(`stdout lacks the unmapped count:\n${stdout}`);
    if (/which insects/.test(stdout)) throw new Error('stdout printed question text');
    if (/zorblax/.test(stdout)) throw new Error('stdout printed a term taken from a question (counts only)');
    ({ report } = run(['--since', '2026-12-20', '--topic', 'evolution-of-tools']));
    eq(report.questions.map(q => q.id), ['m1', 'm3', 'm7']);
    eq(report.topics['evolution-of-tools'].glossary.map(g => g.id).includes('gloss-evolution-of-tools-zorblax'), true);
    writeFileSync(join(out, 'decisions.json'), JSON.stringify({ 'gloss-evolution-of-tools-zorblax': { status: 'approved' } }));
    ({ report } = run([]));
    eq(report.decided.map(d => d.id), ['gloss-evolution-of-tools-zorblax']);
    eq(report.topics['evolution-of-tools'].glossary.map(g => g.id), []);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
test('unit[sidebar] CLI refuses an empty / missing kubeconfig instead of falling back to ~/.kube/config', () => {
  for (const kc of ['', '/nonexistent/kubeconfig']) {
    let err = null;
    try { execFileSync(process.execPath, [join(ROOT, 'tools', 'sidebar-loop.mjs'), '--out', join(tmpdir(), 'sidebar-loop-never')], { encoding: 'utf8', stdio: 'pipe', env: { ...process.env, RH_KUBECONFIG: kc } }); } catch (e) { err = e; }
    const want = kc ? /kubeconfig "\/nonexistent\/kubeconfig" is not an existing file/ : /set RH_KUBECONFIG \(or --kubeconfig\)/;
    if (!err || err.status !== 2 || !want.test(err.stderr)) throw new Error(`RH_KUBECONFIG=${JSON.stringify(kc)}: expected exit 2 + refusal, got ${err ? err.status + ' ' + err.stderr : 'success'}`);
  }
});
test('unit[sidebar] CLI --agent / --web take <namespace>/<deployment> and refuse anything else', () => {
  for (const [flag, bad] of [['--agent', 'Bad Name'], ['--agent', 'only-a-namespace'], ['--web', 'ns/deploy/extra'], ['--web', '../etc']]) {
    let err = null;
    // A real, existing kubeconfig path: the refusal must come from the flag check, not the kubeconfig one.
    try { execFileSync(process.execPath, [join(ROOT, 'tools', 'sidebar-loop.mjs'), flag, bad, '--out', join(tmpdir(), 'sidebar-loop-never')], { encoding: 'utf8', stdio: 'pipe', env: { ...process.env, RH_KUBECONFIG: join(ROOT, 'app.js') } }); } catch (e) { err = e; }
    if (!err || err.status !== 2 || !err.stderr.includes(`${flag} ${JSON.stringify(bad)} is not <namespace>/<deployment>`)) throw new Error(`${flag} ${bad}: expected exit 2 + refusal, got ${err ? err.status + ' ' + err.stderr : 'success'}`);
  }
});
test('unit[sidebar] .gitignore and .dockerignore keep the personal output dir out', () => {
  if (!/^\.sidebar-loop\/?$/m.test(readFileSync(join(ROOT, '.gitignore'), 'utf8'))) throw new Error('.sidebar-loop/ not in .gitignore');
  if (!/^\.sidebar-loop\/?$/m.test(readFileSync(join(ROOT, '.dockerignore'), 'utf8'))) throw new Error('.sidebar-loop not in .dockerignore');
});

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
