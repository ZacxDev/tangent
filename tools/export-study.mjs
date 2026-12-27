#!/usr/bin/env node
// Build-time exporter: every topic's study material as ONE JSON index (study-index.json), for the
// read-only MCP server in server/mcp.go. Go cannot run the lesson files, so this does, the same way
// tests/validate-lessons.mjs does: each file in a node:vm sandbox with a fake `window`. Zero deps.
//
//   node tools/export-study.mjs --out study-index.json    # write the index
//   node tools/export-study.mjs                           # print it to stdout
//   node tools/export-study.mjs --root <repo> --out <f>   # read a different checkout
//
// Inputs: app.js (`const topics = [...]`: slug, title, category, collections, related),
// lesson-data.js + lessons/<slug>.js (the lessons), infographic-data.js (the topic's `lede`), and
// reports/<slug>.md (the cited report, embedded whole), and lib/topic-anchors.json (each topic's
// LCSH anchors for the book mapper, lib/topic-anchors.mjs). Exits non-zero if a registered topic
// has no lesson or the crosswalk does not cover exactly the registered topics, so a broken index
// never reaches the image.
//
// Optional fields are passed through GENERICALLY when a lesson has them: topic `glossary` and
// per-concept `trails`. Their exact shape is owned by the lesson schema (lesson-data.js); this
// exporter only JSON-roundtrips them (functions dropped), so a new shape needs no change here.
import { readFileSync, readdirSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import vm from 'node:vm';
import { loadAnchors, indexEntry } from '../lib/topic-anchors.mjs';

export const SCHEMA = 1;

function arg(name) {
  const i = process.argv.indexOf(name);
  return i > -1 ? process.argv[i + 1] : undefined;
}

// Plain data only: functions (simulator `compute`) and undefined are dropped; cross-realm objects
// from the vm context become ordinary ones.
const plain = value => (value === undefined ? undefined : JSON.parse(JSON.stringify(value)));

// Glossary markers ([[display]] / [[display|key]]): the syntax has ONE definition, in lesson-engine.js
// (lessonTerms / stripLessonTerms). Run the engine's own code, as tests/validate-lessons.mjs does,
// so agents get the text the page shows (never raw markers) and each concept names the glossary keys
// its text uses — definitions are attached by KEY, not guessed from substrings.
let engineTerms = null;
function termTools(root) {
  if (engineTerms) return engineTerms;
  const app = readFileSync(join(root, 'app.js'), 'utf8');
  // escapeHTML is only used by the engine's HTML renderer, never by lessonTerms / stripLessonTerms;
  // a stub keeps a minimal fixture repo (no escapeHTML in its app.js) loadable.
  const escape = /function escapeHTML\(value\) \{[\s\S]*?\n\}/.exec(app)?.[0] || 'function escapeHTML(value) { return String(value); }';
  const context = vm.createContext({ window: {}, document: undefined });
  vm.runInContext(`${escape}\n${readFileSync(join(root, 'lesson-engine.js'), 'utf8')}\n;this.__terms = { lessonTerms, stripLessonTerms };`, context, { filename: 'lesson-engine.js' });
  engineTerms = context.__terms;
  return engineTerms;
}
let ROOT_FOR_TERMS = null;
const str = value => (typeof value === 'string' ? (ROOT_FOR_TERMS ? termTools(ROOT_FOR_TERMS).stripLessonTerms(value) : value) : '');
// Every glossary key a concept's raw text uses (sorted, unique).
const termKeys = raw => (ROOT_FOR_TERMS ? [...new Set(termTools(ROOT_FOR_TERMS).lessonTerms(JSON.stringify(raw)).map(t => t.key))].sort() : []);

export function loadTopics(root) {
  const app = readFileSync(join(root, 'app.js'), 'utf8');
  const block = /const topics = (\[[\s\S]*?\n\]);/.exec(app);
  if (!block) throw new Error('could not find `const topics = [...]` in app.js');
  // The block is a plain object literal; evaluate it alone, with nothing in scope.
  return plain(vm.runInNewContext(`(${block[1]})`, {}, { filename: 'app.js#topics' }));
}

export function loadInfographics(root) {
  const file = join(root, 'infographic-data.js');
  if (!existsSync(file)) return {};
  const sandbox = { window: {} };
  vm.runInNewContext(readFileSync(file, 'utf8'), sandbox, { filename: 'infographic-data.js' });
  return plain(sandbox.window.infographicData || {});
}

export function loadLessons(root) {
  const context = vm.createContext({ window: {} });
  vm.runInContext(readFileSync(join(root, 'lesson-data.js'), 'utf8'), context, { filename: 'lesson-data.js' });
  const dir = join(root, 'lessons');
  for (const file of readdirSync(dir).filter(f => f.endsWith('.js')).sort()) {
    vm.runInContext(readFileSync(join(dir, file), 'utf8'), context, { filename: `lessons/${file}` });
  }
  for (const section of loadSections(root)) {
    for (const { slug } of section.lessons) {
      const file = `sections/${section.slug}/${slug}.js`;
      vm.runInContext(readFileSync(join(root, file), 'utf8'), context, { filename: file });
    }
  }
  return context.window.lessonData || {};
}

// Side sections (sections-data.js). Read here, not through lib/: the image's study stage copies only
// what the exporter needs.
export function loadSections(root) {
  const file = join(root, 'sections-data.js');
  if (!existsSync(file)) return [];
  const sandbox = { window: {} };
  vm.runInNewContext(readFileSync(file, 'utf8'), sandbox, { filename: 'sections-data.js' });
  return plain(sandbox.window.sectionData || []);
}

function loadClaims(root, section) {
  if (!section.claims) return [];
  const data = JSON.parse(readFileSync(join(root, section.claims), 'utf8'));
  if (data.schema !== 1 || !Array.isArray(data.claims)) throw new Error(`${section.claims}: not a schema 1 claims file`);
  return data.claims;
}

// An MC question as what an agent needs: the right answer and why, and each wrong option's named
// misconception with the reason it is wrong.
function mc(question) {
  if (!question || !Array.isArray(question.options)) return null;
  const right = question.options.find(o => o.correct) || {};
  return {
    prompt: str(question.prompt),
    answer: str(right.text),
    why: str(right.feedback),
    misconceptions: question.options.filter(o => !o.correct).map(o => ({
      misconception: str(o.misconception),
      option: str(o.text),
      why: str(o.feedback),
    })),
  };
}

// A worked example's matrix is either inline or a reference to one of the lesson's interactives.
function matrix(ref, interactives) {
  if (!ref) return undefined;
  const base = ref.interactive ? interactives?.[ref.interactive] || {} : ref;
  const m = { players: base.players, moves: base.moves, payoffs: ref.payoffs || base.payoffs, unit: base.unit };
  return m.moves && m.payoffs ? plain(m) : undefined;
}

function concept(c, lesson) {
  const out = {
    id: c.id,
    title: str(c.title),
    takeaway: str(c.takeaway),
    hook: str(c.hook),
    explain: (c.explain || []).map(str),
    analogy: c.analogy ? str(c.analogy) : undefined,
    example: c.example ? {
      title: str(c.example.title),
      matrix: matrix(c.example.matrix, lesson.interactives),
      steps: (c.example.steps || []).map(s => str(typeof s === 'string' ? s : s.text)),
    } : undefined,
    checks: [mc(c.check), mc(c.retry)].filter(Boolean),
    sources: (c.sources || []).map(s => ({ label: str(s.label), url: str(s.url) })),
  };
  if ('trails' in c) out.trails = plain(c.trails);
  // The concept's activity (lesson.interactives[c.activity.id]) is part of it: its items are where
  // terms like "sinew" appear, so its markers count as the concept's.
  const keys = termKeys({ c, activity: c.activity?.id ? lesson.interactives?.[c.activity.id] : undefined });
  if (keys.length) out.terms = keys;
  return out;
}

export function buildIndex(root) {
  ROOT_FOR_TERMS = root;
  engineTerms = null;
  const topics = loadTopics(root);
  const lessons = loadLessons(root);
  const infographics = loadInfographics(root);
  const sections = loadSections(root);
  const missing = [...topics, ...sections.flatMap(section => section.lessons)].filter(t => !lessons[t.slug]).map(t => t.slug);
  if (missing.length) throw new Error(`topics with no lesson: ${missing.join(', ')}`);
  const anchors = loadAnchors(root, topics.map(t => t.slug));
  const topicRecord = t => {
    const lesson = lessons[t.slug];
    const report = join(root, t.report || `reports/${t.slug}.md`);
    const out = {
      slug: t.slug,
      title: str(t.title),
      lessonTitle: str(lesson.title),
      category: str(t.category),
      collections: t.collections || [],
      related: t.related || [],
      lede: str(infographics[t.slug]?.lede),
      minutes: lesson.minutes,
      scenario: lesson.scenario ? { name: str(lesson.scenario.name), setup: str(lesson.scenario.setup) } : undefined,
      recap: str(lesson.recap),
      concepts: (lesson.concepts || []).map(c => concept(c, lesson)),
      transfer: lesson.transfer ? {
        intro: str(lesson.transfer.intro),
        checks: [mc(lesson.transfer.check), mc(lesson.transfer.retry)].filter(Boolean),
      } : undefined,
      report: existsSync(report) ? readFileSync(report, 'utf8') : '',
    };
    if (t.claims) out.claims = t.claims; // section lessons: the claims it teaches (server/claim_chat.go)
    if (anchors[t.slug]) out.anchors = indexEntry(anchors[t.slug]); // built-in topics only (server/booklinks.go)
    if ('glossary' in lesson) out.glossary = plain(lesson.glossary);
    return plain(out);
  };
  return {
    schema: SCHEMA,
    topicCount: topics.length,
    topics: topics.map(topicRecord),
    // Beside the library, never in it: server/mcp.go keeps these out of list_topics and search.
    ...(sections.length ? { sections: sections.map(section => ({
      slug: section.slug,
      title: section.title,
      description: section.description,
      lessons: section.lessons.map(topicRecord),
      claims: loadClaims(root, section),
    })) } : {}),
  };
}

if (resolve(process.argv[1] || '') === fileURLToPath(import.meta.url)) {
  const root = resolve(arg('--root') || join(dirname(fileURLToPath(import.meta.url)), '..'));
  const out = arg('--out');
  try {
    const json = JSON.stringify(buildIndex(root));
    if (out) {
      mkdirSync(dirname(resolve(out)), { recursive: true });
      writeFileSync(out, json);
      console.error(`export-study: wrote ${out} (${json.length} bytes)`);
    } else {
      process.stdout.write(json);
    }
  } catch (err) {
    console.error(`export-study: ${err.message}`);
    process.exit(1);
  }
}
