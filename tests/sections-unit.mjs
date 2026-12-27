#!/usr/bin/env node
// Side sections (sections-data.js): they stay out of the library, and what they say is backed.
//   1. no section or section lesson is a topic, and their files sit outside lessons/ and reports/;
//   2. every section lesson passes the ordinary lesson rules, and index.html loads it;
//   3. every claims file is sound: known verdicts, quotes and https links on historical claims;
//   4. a lesson rests only on supported claims, and cites only those claims' sources;
//   5. the study index keeps them apart from `topics`.
// Prints PASS/FAIL lines; exits 1 on failure. Zero deps.
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { loadBuiltinSlugs, loadKitTypes, loadSections, loadTopicSlugs, validateLesson } from '../lib/lesson-validator.mjs';
import { RESERVED_PREFIX } from '../lib/validate-module.mjs';
import { buildIndex } from '../tools/export-study.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
let failed = 0;
const result = (ok, name, why = '') => { console.log(ok ? `PASS ${name}` : `FAIL ${name}: ${why}`); if (!ok) failed += 1; };
const read = file => readFileSync(join(root, file), 'utf8');

/** Every problem in one claims file, as readable lines. */
export function claimProblems(data) {
  const out = [];
  if (data?.schema !== 1 || !Array.isArray(data.claims) || !data.claims.length) return ['not a schema 1 claims file with claims'];
  const seen = new Set();
  for (const c of data.claims) {
    if (!/^[a-z0-9-]+$/.test(c.id || '') || seen.has(c.id)) out.push(`${c.id}: missing, malformed or repeated id`);
    seen.add(c.id);
    if (!c.statement?.trim() || !c.departs?.trim()) out.push(`${c.id}: no statement or no note on the game`);
    if (typeof c.reviewed !== 'boolean') out.push(`${c.id}: reviewed must be true or false`);
    if (c.met !== undefined && !(Number.isInteger(c.met?.order) && c.met.order >= 1 && c.met.stop?.trim() && c.met.chapter?.trim()
      && Array.isArray(c.met.quests ?? []) && (c.met.quests ?? []).every(q => typeof q === 'string' && q.trim()))) out.push(`${c.id}: malformed "met"`);
    if (!['historical', 'abstraction', 'fiction'].includes(c.kind)) { out.push(`${c.id}: unknown kind ${c.kind}`); continue; }
    if (c.kind !== 'historical') {
      if (c.sources?.length || c.verdict) out.push(`${c.id}: is ${c.kind} but carries evidence like history`);
      continue;
    }
    if (!['supported', 'single-source', 'disputed'].includes(c.verdict)) out.push(`${c.id}: verdict ${c.verdict} may not be published`);
    if (!c.sources?.length) out.push(`${c.id}: has no source`);
    if (c.verdict === 'supported' && c.sources?.length < 2) out.push(`${c.id}: is called supported on one source`);
    for (const s of c.sources || []) {
      if (!s.title || !/^https:\/\//.test(s.url || '')) out.push(`${c.id}: a source has no title or https link`);
      if (s.archive && !/^https:\/\/web\.archive\.org\/web\//.test(s.archive)) out.push(`${c.id}: odd archive link`);
      if (!s.quotes?.length || !s.quotes.every(q => q.trim())) out.push(`${c.id}: a source has no quote`);
    }
  }
  return out;
}

const topics = loadTopicSlugs();
const sections = loadSections();
const html = read('index.html');
const kitTypes = Object.keys(loadKitTypes());
const index = buildIndex(root);
result(sections.length > 0, 'sections[list] at least one side section', 'none found');
const builtin = loadBuiltinSlugs();
// A claim's chat thread is `claim--<id>` (server/claim_chat.go): the page, the server and the module
// validator must agree on the prefix, and every thread must be a slug the server accepts.
const prefix = /claimThreadPrefix = "([^"]+)"/.exec(read('server/claim_chat.go'))?.[1];
result(prefix === 'claim--' && /const THREAD = '([^']+)'/.exec(read('sections.js'))?.[1] === prefix && RESERVED_PREFIX === prefix, 'sections[threads] the page, the server and the validator use one thread prefix', String(prefix));
result(!builtin.some(slug => slug.startsWith(prefix)), 'sections[threads] no topic takes a claim thread', 'a topic slug has the prefix');
result(new Set(builtin).size === builtin.length && builtin.length > topics.length, 'sections[slugs] topics, sections and section lessons never share a slug', 'duplicate slug');

for (const section of sections) {
  const at = `sections[${section.slug}]`;
  const claims = JSON.parse(read(section.claims));
  const problems = claimProblems(claims);
  result(!problems.length, `${at} all ${claims.claims?.length} claims are sound`, problems.slice(0, 5).join('; '));
  const long = claims.claims.filter(c => !/^[a-z0-9][a-z0-9-]{0,63}$/.test(prefix + c.id)).map(c => c.id);
  result(!long.length, `${at} every claim has a usable chat thread`, long.join(', '));
  const byId = new Map(claims.claims.map(c => [c.id, c]));
  for (const lesson of section.lessons) {
    const name = `${at}[${lesson.slug}]`;
    const file = `sections/${section.slug}/${lesson.slug}.js`;
    result(!topics.includes(lesson.slug) && !existsSync(join(root, 'lessons', `${lesson.slug}.js`)) && lesson.section === section.slug, `${name} is not in the library`, 'found among the topics, or its section is wrong');
    result(html.includes(`<script src="${file}" defer></script>`), `${name} index.html loads it`, file);
    result(lesson.related.every(slug => topics.includes(slug)), `${name} related lessons exist`, lesson.related.join(', '));
    const context = vm.createContext({ window: { lessonData: {} } });
    vm.runInContext(read(file), context, { filename: file });
    const data = context.window.lessonData[lesson.slug];
    const errors = validateLesson(lesson.slug, data, { kitTypes });
    result(!errors.length, `${name} passes the lesson rules`, errors.slice(0, 8).map(e => `${e.path}: ${e.message}`).join('\n    '));
    const weak = lesson.claims.filter(id => byId.get(id)?.verdict !== 'supported');
    result(lesson.claims.length > 0 && !weak.length, `${name} rests on ${lesson.claims.length} supported claims`, `not supported: ${weak.join(', ') || 'no claims listed'}`);
    const urls = new Set(lesson.claims.flatMap(id => byId.get(id)?.sources || []).map(s => s.url));
    const cited = [...data.concepts.flatMap(c => c.sources || []).map(s => s.url), ...[...read(lesson.report).matchAll(/\]\((https?:\/\/[^)\s]+)\)/g)].map(m => m[1])];
    const stray = cited.filter(url => !urls.has(url));
    result(cited.length > 0 && !stray.length, `${name} cites only its claims' sources (${cited.length} links)`, stray.join(', '));
    const unused = lesson.claims.filter(id => !byId.get(id)?.sources.some(s => read(lesson.report).includes(s.url)));
    result(!unused.length, `${name} the report covers every claim it lists`, unused.join(', '));
  }
  result(section.lessons.every(l => l.claims.join() === index.sections.find(s => s.slug === section.slug)?.lessons.find(e => e.slug === l.slug)?.claims?.join()), `${at} the study index says which claims each lesson teaches`, 'lesson.claims is missing');
  const exported = index.sections.find(s => s.slug === section.slug);
  result(exported?.claims.length === claims.claims.length && exported.lessons.every(l => l.concepts.length && l.report) && !index.topics.some(t => exported.lessons.some(l => l.slug === t.slug)), `${at} is in the study index, apart from its topics`, JSON.stringify(exported)?.slice(0, 120));
}

// The checks above can fail: each spoiled copy must be caught.
const good = () => ({ schema: 1, claims: [{ id: 'a', kind: 'historical', statement: 'S', departs: 'D', reviewed: false, verdict: 'supported', sources: [1, 2].map(n => ({ title: 'T', url: `https://example.org/${n}`, quotes: ['q'] })) }] });
result(!claimProblems(good()).length, 'claims[control] a sound file passes');
const met = good();
met.claims[0].met = { order: 14, stop: 'Furnace', chapter: 'From stone to bronze', quests: ['Fire and stone'] };
result(!claimProblems(met).length, 'claims[control] a file that says where claims are met passes', claimProblems(met).join('; '));
const spoil = {
  'an unsupported claim': c => { c.verdict = 'unsupported'; },
  'support from one source': c => { c.sources.pop(); },
  'a script link': c => { c.sources[0].url = 'javascript:alert(1)'; },
  'a missing quote': c => { c.sources[0].quotes = []; },
  'fiction with a verdict': c => { c.kind = 'fiction'; },
  'a stop with no name': c => { c.met = { order: 1, stop: '', chapter: 'C', quests: [] }; },
  'a play order below 1': c => { c.met = { order: 0, stop: 'S', chapter: 'C', quests: [] }; },
  'a missing review mark': c => { delete c.reviewed; },
};
for (const [name, change] of Object.entries(spoil)) {
  const data = good();
  change(data.claims[0]);
  result(claimProblems(data).length > 0, `claims[control] ${name} is caught`, 'it passed');
}
process.exit(failed ? 1 : 0);
