#!/usr/bin/env node
// Unit test for tools/export-study.mjs (the MCP server's study index). Zero deps.
//   1. the real repo: every topic registered in app.js is exported exactly once (at least the 46
//      topics that exist today), and a known concept carries every field the MCP tools serve;
//   2. a fixture checkout: optional `glossary` (topic) and `trails` (concept) pass through as-is,
//      functions are dropped, and a topic without a lesson fails the export.
// Prints PASS/FAIL lines; exits 1 on failure.
import { copyFileSync, cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildIndex, loadTopics } from '../tools/export-study.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
let failed = 0;
const result = (ok, name, why = '') => { console.log(ok ? `PASS ${name}` : `FAIL ${name}: ${why}`); if (!ok) failed += 1; };
const filled = s => typeof s === 'string' && s.trim().length > 0;

// 1. The real repo.
const index = buildIndex(root);
const registered = loadTopics(root).map(t => t.slug);
const exported = index.topics.map(t => t.slug);
result(registered.length >= 46 && index.topicCount === registered.length, `export[coverage] topicCount = ${index.topicCount} = app.js topics (>= 46)`, `app.js ${registered.length}, exported ${index.topicCount}`);
result(JSON.stringify(exported) === JSON.stringify(registered) && new Set(exported).size === exported.length, 'export[coverage] every app.js topic exactly once, in app.js order', `missing: ${registered.filter(s => !exported.includes(s)).join(', ')}`);
const empty = index.topics.filter(t => !filled(t.title) || !filled(t.recap) || !t.concepts.length || !filled(t.report)).map(t => t.slug);
result(!empty.length, 'export[coverage] every topic has a title, recap, concepts and its report', empty.join(', '));

const metal = index.topics.find(t => t.slug === 'history-of-metallurgy');
result(metal?.title === 'How humans mastered metal' && metal?.category === 'History', 'export[metallurgy] title + category', JSON.stringify({ title: metal?.title, category: metal?.category }));
result(JSON.stringify(metal?.concepts.map(c => c.id)) === '["hm-ore","hm-alloy","hm-iron","hm-scale"]', 'export[metallurgy] concept ids', JSON.stringify(metal?.concepts.map(c => c.id)));
const scale = metal?.concepts.find(c => c.id === 'hm-scale');
result(scale?.title === 'From batch to blast', 'export[hm-scale] title', scale?.title);
result(filled(scale?.takeaway) && scale.takeaway.startsWith('Industrial steel came from removing carbon fast'), 'export[hm-scale] takeaway', scale?.takeaway);
result(scale?.explain.length >= 1 && scale.explain.every(filled), 'export[hm-scale] explain paragraphs', JSON.stringify(scale?.explain));
result(scale?.example?.title === 'Tara reads a Bessemer blow' && scale.example.steps.length === 4 && scale.example.steps.every(filled), 'export[hm-scale] worked example (title + 4 steps)', JSON.stringify(scale?.example));
const check = scale?.checks[0];
result(check?.answer === 'It took carbon out of tonnes of molten iron in minutes, without fuel.' && filled(check.why), 'export[hm-scale] check: correct answer + why', JSON.stringify(check));
result(JSON.stringify(check?.misconceptions.map(m => m.misconception)) === '["Bessemer added carbon","Bessemer invented steel","Purer iron is stronger"]' && check.misconceptions.every(m => filled(m.why) && filled(m.option)), 'export[hm-scale] check: named misconceptions with reasons', JSON.stringify(check?.misconceptions));
result(scale?.checks.length === 2, 'export[hm-scale] check + retry both exported', String(scale?.checks.length));
result(scale?.sources.length === 5 && scale.sources.every(s => /^https:\/\//.test(s.url) && filled(s.label)), 'export[hm-scale] 5 sources with URLs', JSON.stringify(scale?.sources));
result(filled(metal?.transfer?.intro) && metal.transfer.checks[0]?.misconceptions.length >= 2, 'export[metallurgy] transfer question', JSON.stringify(metal?.transfer).slice(0, 200));
result(metal?.report.startsWith('# How Humans Mastered Metal'), 'export[metallurgy] report embedded', metal?.report.slice(0, 40));
const gt = index.topics.find(t => t.slug === 'game-theory');
const gtMatrix = gt?.concepts.map(c => c.example?.matrix).find(Boolean);
result(Array.isArray(gtMatrix?.moves) && Array.isArray(gtMatrix?.payoffs), 'export[game-theory] example matrix resolved from its interactive', JSON.stringify(gtMatrix));
result(!JSON.stringify(index).includes('"compute"'), 'export[plain] simulator functions are not exported');

// 2. A fixture checkout with the optional fields.
const tmp = mkdtempSync(join(tmpdir(), 'rh-export-study-'));
try {
  mkdirSync(join(tmp, 'lessons'));
  mkdirSync(join(tmp, 'reports'));
  mkdirSync(join(tmp, 'lib'));
  // The crosswalk must cover every topic (lib/topic-anchors.mjs; tests/topic-anchors-unit.mjs).
  writeFileSync(join(tmp, 'lib', 'topic-anchors.json'), JSON.stringify({ schema: 1, topics: { fx: { none: 'fixture topic' } } }));
  writeFileSync(join(tmp, 'app.js'), "const topics = [\n  { slug: 'fx', title: 'Fixture', category: 'Systems' },\n];\n");
  writeFileSync(join(tmp, 'lesson-data.js'), 'window.lessonData = window.lessonData || {};\n');
  // The REAL engine: the marker syntax ([[display]] / [[display|key]]) has one definition, there.
  copyFileSync(join(root, 'lesson-engine.js'), join(tmp, 'lesson-engine.js'));
  writeFileSync(join(tmp, 'reports', 'fx.md'), '# Fixture report\n');
  const glossary = [{ term: 'Bloom', def: 'A spongy mass of iron and slag.' }];
  const trails = [{ id: 'fx-t1', q: 'Why charcoal?', a: 'It makes carbon monoxide.', sources: [{ label: 'S', url: 'https://example.org/s' }] }];
  writeFileSync(join(tmp, 'lessons', 'fx.js'), `window.lessonData['fx'] = { title: 'Fixture', recap: 'R.', glossary: ${JSON.stringify(glossary)},
    interactives: { sim: { type: 'simulator', compute: v => ({ y: v.x }) } },
    concepts: [{ id: 'fx-a', title: 'A', takeaway: 'T', hook: 'H', explain: ['E with a [[Bloom|bloom]] and [[slag]]'], example: { title: 'X', steps: [{ text: 'S1' }] },
      check: { prompt: 'P', options: [{ text: 'yes', correct: true, feedback: 'F' }, { text: 'no', misconception: 'M', feedback: 'G' }] },
      retry: { prompt: 'P2', options: [{ text: 'y', correct: true, feedback: 'F' }, { text: 'n', misconception: 'M2', feedback: 'G' }] },
      trails: ${JSON.stringify(trails)} }],
    transfer: { intro: 'I', check: { prompt: 'Q', options: [{ text: 'a', correct: true, feedback: 'f' }] } } };\n`);
  const fx = buildIndex(tmp);
  result(JSON.stringify(fx.topics[0].glossary) === JSON.stringify(glossary), 'export[passthrough] topic glossary passes through unchanged', JSON.stringify(fx.topics[0].glossary));
  result(JSON.stringify(fx.topics[0].concepts[0].trails) === JSON.stringify(trails), 'export[passthrough] concept trails pass through unchanged', JSON.stringify(fx.topics[0].concepts[0].trails));
  result(fx.topics[0].concepts[0].explain[0] === 'E with a Bloom and slag', 'export[terms] markers become their display text', fx.topics[0].concepts[0].explain[0]);
  result(JSON.stringify(fx.topics[0].concepts[0].terms) === JSON.stringify(['bloom', 'slag']), 'export[terms] each concept lists the glossary keys its text uses', JSON.stringify(fx.topics[0].concepts[0].terms));
  // Walk STRINGS only: '[[' in the serialised JSON also matches nested arrays (payoff matrices).
  const markerStrings = [];
  const walk = v => { if (typeof v === 'string') { if (/\[\[[^\]]+\]\]/.test(v)) markerStrings.push(v.slice(0, 80)); } else if (v && typeof v === 'object') Object.values(v).forEach(walk); };
  walk(index);
  result(markerStrings.length === 0, 'export[terms] the real index carries no raw [[markers]] in any string', JSON.stringify(markerStrings.slice(0, 3)));
  result(!('glossary' in buildIndexWithout(tmp)), 'export[passthrough] no glossary key when the lesson has none');
  writeFileSync(join(tmp, 'app.js'), "const topics = [\n  { slug: 'fx', title: 'Fixture', category: 'Systems' },\n  { slug: 'nolesson', title: 'Gap', category: 'Systems' },\n];\n");
  let threw = '';
  try { buildIndex(tmp); } catch (err) { threw = err.message; }
  result(threw === 'topics with no lesson: nolesson', 'export[guard] a topic with no lesson fails the export', threw || 'no error');
} finally {
  rmSync(tmp, { recursive: true, force: true });
}

// 3. The Docker study stage: replay server/Dockerfile's `FROM … AS study` COPY set into an empty dir
//    and run the real exporter there. A file the exporter reads but the stage does not copy fails
//    HERE, not in the image build (PR #21 review: lesson-engine.js was missing from the stage).
{
  const dockerfile = readFileSync(join(root, 'server', 'Dockerfile'), 'utf8');
  const stage = /FROM [^\n]+ AS study\n([\s\S]*?)\n(?=FROM )/.exec(dockerfile)?.[1] || '';
  const copies = [...stage.matchAll(/^COPY (.+)$/gm)].map(m => m[1].trim().split(/\s+/));
  const stageDir = mkdtempSync(join(tmpdir(), 'rh-study-stage-'));
  try {
    for (const parts of copies) {
      const dest = parts.at(-1);
      for (const src of parts.slice(0, -1)) {
        const target = dest.endsWith('/') ? join(stageDir, dest, src === '.' ? '' : src.split('/').at(-1)) : join(stageDir, dest);
        cpSync(join(root, src), dest === './' ? join(stageDir, src) : target, { recursive: true });
      }
    }
    const run = spawnSync(process.execPath, [join(stageDir, 'tools', 'export-study.mjs'), '--root', stageDir, '--out', join(stageDir, 'out.json')], { encoding: 'utf8' });
    result(copies.length >= 3 && run.status === 0, `export[docker] the study stage's COPY set (${copies.length} lines) is enough for the exporter`, `rc ${run.status}: ${(run.stderr || '').trim().split('\n').slice(-1)[0]}`);
  } finally {
    rmSync(stageDir, { recursive: true, force: true });
  }
}

function buildIndexWithout(dir) {
  writeFileSync(join(dir, 'lessons', 'fx.js'), "window.lessonData['fx'] = { title: 'Fixture', recap: 'R.', concepts: [] };\n");
  return buildIndex(dir).topics[0];
}

process.exit(failed ? 1 : 0);
