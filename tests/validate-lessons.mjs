#!/usr/bin/env node
// Schema validator for the lessons: lesson-data.js (registry) + lessons/<slug>.js (one per topic).
// Zero dependencies.
//
//   node tests/validate-lessons.mjs                 — everything; exits non-zero listing every violation
//   node tests/validate-lessons.mjs --only a,b      — just those topics' files (skips the "every topic
//                                                     has a lesson" and index.html completeness checks)
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import vm from 'node:vm';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const PILOTS = ['neuroplasticity', 'game-theory'];
const BUILTIN_TYPES = ['payoff-matrix', 'pathway-lab'];
// Word caps keep each screen short (the operator flagged "too much reading" on the old flow).
const CAPS = { definition: 40, trailAnswer: 80, trailQuestion: 20, hook: 50, explainParagraph: 55, explainTotal: 130, explainParagraphs: 3, step: 45, feedback: 50, analogy: 45, recap: 50, takeaway: 30, setup: 60, prompt: 50, option: 32 };
const errors = [];
const fail = (where, message) => errors.push(`${where}: ${message}`);
const nonEmpty = value => typeof value === 'string' && value.trim().length > 0;
const words = text => String(text ?? '').split(/\s+/).filter(Boolean).length;
const onlyArg = process.argv.indexOf('--only');
const only = onlyArg > -1 ? new Set((process.argv[onlyArg + 1] || '').split(',').filter(Boolean)) : null;

function loadTopicSlugs() {
  const app = readFileSync(join(root, 'app.js'), 'utf8');
  const block = /const topics = \[([\s\S]*?)\n\];/.exec(app);
  if (!block) throw new Error('could not find `const topics = [...]` in app.js');
  return [...block[1].matchAll(/slug:\s*'([^']+)'/g)].map(match => match[1]);
}

function loadInfographics() {
  const sandbox = { window: {} };
  vm.runInNewContext(readFileSync(join(root, 'infographic-data.js'), 'utf8'), sandbox);
  return sandbox.window.infographicData || {};
}

function loadKitTypes() {
  const context = vm.createContext({ window: {} });
  vm.runInContext(`${readFileSync(join(root, 'lesson-kit.js'), 'utf8')}\n;this.__kit = LESSON_KIT;`, context, { filename: 'lesson-kit.js' });
  return context.__kit;
}

// Runs lesson-data.js, then each lesson file in its own step so we can see exactly which slug(s)
// each file registered.
export function loadLessons(files) {
  const context = vm.createContext({ window: {} });
  vm.runInContext(readFileSync(join(root, 'lesson-data.js'), 'utf8'), context, { filename: 'lesson-data.js' });
  if (!context.window.lessonData || typeof context.window.lessonData !== 'object') throw new Error('lesson-data.js must initialise window.lessonData');
  if (Object.keys(context.window.lessonData).length) fail('lesson-data.js', 'must not contain lesson content (it belongs in lessons/<slug>.js)');
  for (const file of files) {
    const slug = file.replace(/\.js$/, '');
    const before = new Set(Object.keys(context.window.lessonData));
    try {
      vm.runInContext(readFileSync(join(root, 'lessons', file), 'utf8'), context, { filename: `lessons/${file}` });
    } catch (error) {
      fail(`lessons/${file}`, `did not load: ${error.message}`);
      continue;
    }
    const added = Object.keys(context.window.lessonData).filter(key => !before.has(key));
    if (added.length !== 1 || added[0] !== slug) fail(`lessons/${file}`, `must register exactly window.lessonData['${slug}'] (registered: ${added.join(', ') || 'nothing'})`);
  }
  return context.window.lessonData;
}

/* ---------- glossary terms + dig-deeper trails ---------- */

// The marker syntax lives in lesson-engine.js (lessonTerms / stripLessonTerms / LESSON_TERM_SOURCE); run
// the engine's own code rather than re-implementing it (as narration/lib/lines.mjs does for plainEmphasis).
let engineTerms = null;
function termTools() {
  if (engineTerms) return engineTerms;
  const app = readFileSync(join(root, 'app.js'), 'utf8');
  const escape = /function escapeHTML\(value\) \{[\s\S]*?\n\}/.exec(app);
  if (!escape) throw new Error('could not find function escapeHTML in app.js');
  const context = vm.createContext({ window: {}, document: undefined });
  vm.runInContext(`${escape[0]}\n${readFileSync(join(root, 'lesson-engine.js'), 'utf8')}\n;this.__terms = { lessonTerms, stripLessonTerms };`, context, { filename: 'lesson-engine.js' });
  engineTerms = context.__terms;
  return engineTerms;
}

// Fields whose rendering takes [[term]] markers: narrated prose (rendered via plainEmphasis) and the kit
// text rendered with md() OUTSIDE a button. Everything else is refused: MC prompts/options/feedback (checks
// carry no definitions, and options are buttons — a term button inside one is invalid HTML), predict
// options (buttons), titles, takeaways and the recap (the recap screen never shows definitions), visual
// captions (also an alt attribute), labels (rendered as escaped button/heading text), trails and sources.
const TERM_FIELDS = [
  ['scenario', 'setup'],
  ['concepts', '#', 'hook'], ['concepts', '#', 'analogy'], ['concepts', '#', 'explain', '#'],
  ['concepts', '#', 'example', 'steps', '#', 'text'], ['concepts', '#', 'predict', 'reveal'],
  ['transfer', 'intro'],
  ['interactives', '*', 'items', '#', 'text'], ['interactives', '*', 'items', '#', 'why'],
  ['interactives', '*', 'scenarios', '#', 'values', '*'], ['interactives', '*', 'nodes', '*', 'text'],
  ['interactives', '*', 'observe'], ['interactives', '*', 'note'],
];
const termFieldAllowed = path => TERM_FIELDS.some(pattern => pattern.length === path.length
  && pattern.every((part, i) => part === '*' || (part === '#' ? Number.isInteger(path[i]) : part === path[i])));

// Every string in the lesson (not the glossary itself), with its path.
function lessonStrings(value, path = [], out = []) {
  if (typeof value === 'string') out.push([path, value]);
  else if (Array.isArray(value)) value.forEach((item, i) => lessonStrings(item, [...path, i], out));
  else if (value && typeof value === 'object') for (const [key, item] of Object.entries(value)) if (!(path.length === 0 && key === 'glossary')) lessonStrings(item, [...path, key], out);
  return out;
}

const httpURL = url => /^https?:\/\/[^\s]+$/.test(String(url || ''));

// Returns [where, message][] for the lesson's glossary, term markers and trails (exported for
// tests/depth-validator-unit.mjs, which feeds it broken fixtures and checks each rule fires).
export function depthProblems(slug, lesson) {
  const out = [];
  const bad = (at, message) => out.push([at, message]);
  const where = `lessonData["${slug}"]`;
  const { lessonTerms, stripLessonTerms } = termTools();
  const glossary = lesson.glossary;
  if (glossary != null && (typeof glossary !== 'object' || Array.isArray(glossary))) bad(`${where}.glossary`, 'must be an object { key: { term, def, source } }');
  const entries = glossary && typeof glossary === 'object' && !Array.isArray(glossary) ? glossary : {};
  const used = new Set();
  for (const [path, text] of lessonStrings(lesson)) {
    const at = `${where}.${path.join('.')}`;
    const terms = lessonTerms(text);
    if (/\[\[|\]\]/.test(stripLessonTerms(text))) bad(at, 'malformed term marker (use [[display]] or [[display|key]]; no *, [, ] or | in the display text)');
    if (!terms.length) continue;
    if (!termFieldAllowed(path)) { bad(at, 'term marker not allowed here (terms go in narrated prose and kit item/scenario/node text, never in checks, options, titles, takeaways, the recap, captions, labels or trails)'); continue; }
    for (const term of terms) {
      if (!/^[a-z0-9-]+$/.test(term.key)) bad(at, `term "${term.display}" needs an explicit key: [[${term.display}|some-key]]`);
      else if (!entries[term.key]) bad(at, `term "${term.display}" → glossary key "${term.key}" does not exist`);
      used.add(term.key);
    }
  }
  for (const [key, entry] of Object.entries(entries)) {
    const at = `${where}.glossary.${key}`;
    if (!/^[a-z0-9-]+$/.test(key)) bad(at, 'glossary key must be lowercase letters, digits and hyphens');
    if (!used.has(key)) bad(at, 'unused glossary entry (no [[term]] marker resolves to it)');
    if (!nonEmpty(entry?.term)) bad(at, 'term (display name) is empty');
    if (!nonEmpty(entry?.def)) bad(at, 'def is empty');
    else if (words(entry.def) > CAPS.definition) bad(at, `def is ${words(entry.def)} words (cap ${CAPS.definition}) — one or two plain sentences`);
    if (/\[\[|\]\]|\]\(|<[a-z/]/i.test(`${entry?.term} ${entry?.def}`)) bad(at, 'term/def must be plain text (no markers, links or HTML)');
    if (!nonEmpty(entry?.source?.label) || !httpURL(entry?.source?.url)) bad(at, 'needs one source { label, url } with an http(s) url');
  }
  const trailIds = new Set();
  (lesson.concepts || []).forEach((concept, ci) => {
    if (concept?.trails == null) return;
    const at = `${where}.concepts[${ci}]${concept.id ? ` (${concept.id})` : ''}.trails`;
    if (!Array.isArray(concept.trails) || concept.trails.length < 2 || concept.trails.length > 4) return bad(at, `needs 2–4 trails when present (has ${Array.isArray(concept.trails) ? concept.trails.length : 'none'})`);
    concept.trails.forEach((trail, ti) => {
      const tat = `${at}[${ti}]`;
      if (!nonEmpty(trail?.id) || !/^[a-z0-9-]+$/.test(trail.id)) bad(tat, 'id must be lowercase letters, digits and hyphens');
      else if (trailIds.has(trail.id)) bad(tat, `duplicate trail id "${trail.id}"`);
      trailIds.add(trail?.id);
      if (!nonEmpty(trail?.q)) bad(tat, 'q (the question) is empty');
      else if (words(trail.q) > CAPS.trailQuestion) bad(tat, `q is ${words(trail.q)} words (cap ${CAPS.trailQuestion})`);
      if (!nonEmpty(trail?.a)) bad(tat, 'a (the answer) is empty');
      else if (words(trail.a) > CAPS.trailAnswer) bad(tat, `answer is ${words(trail.a)} words (cap ${CAPS.trailAnswer}) — 2–4 sentences`);
      const sources = trail?.sources;
      if (!Array.isArray(sources) || sources.length < 1 || sources.length > 2) bad(tat, 'needs 1–2 sources');
      else sources.forEach((source, si) => { if (!nonEmpty(source?.label) || !httpURL(source?.url)) bad(`${tat}.sources[${si}]`, 'source needs a label and an http(s) url'); });
    });
  });
  return out;
}

/* ---------- narration ---------- */

// Plain text with optional whole-word **bold** / *italic*. Returns a reason string or ''.
function narrationProblem(text) {
  const value = String(text ?? '');
  if (/\[[^\]]*\]\([^)]*\)/.test(value)) return 'contains a markdown link';
  if (value.includes('`')) return 'contains a backtick';
  if (/<[a-z/!]/i.test(value)) return 'contains HTML';
  let rest = value;
  for (const pattern of [/\*\*(.+?)\*\*/g, /\*(.+?)\*/g]) {
    let bad = '';
    rest = rest.replace(pattern, (match, inner, offset, whole) => {
      const before = whole[offset - 1];
      const after = whole[offset + match.length];
      if (/^\s|\s$/.test(inner)) bad = `emphasis "${match}" has inner padding`;
      if ((before && /[\p{L}\p{N}]/u.test(before)) || (after && /[\p{L}\p{N}]/u.test(after))) bad = `emphasis "${match}" splits a word`;
      return inner;
    });
    if (bad) return bad;
  }
  if (rest.includes('*')) return 'has an unpaired * marker';
  return '';
}

// Every narratable block of a lesson as [id, text] — the scheme documented in lesson-data.js.
export function narrationBlocks(slug, lesson) {
  const blocks = [[`${slug}.intro.setup`, lesson.scenario?.setup]];
  const mcBlocks = (key, pair) => ['check', 'retry'].flatMap(stage => (pair?.[stage]?.options || []).map((option, i) => [`${slug}.${key}.${stage}.${i}.feedback`, option.feedback]));
  for (const concept of lesson.concepts || []) {
    const id = concept.id;
    blocks.push([`${slug}.${id}.hook`, concept.hook]);
    if (concept.predict) blocks.push([`${slug}.${id}.predict.reveal`, concept.predict.reveal]);
    (concept.explain || []).forEach((paragraph, n) => blocks.push([`${slug}.${id}.explain.${n}`, paragraph]));
    if (concept.analogy) blocks.push([`${slug}.${id}.analogy`, concept.analogy]);
    (concept.example?.steps || []).forEach((step, n) => blocks.push([`${slug}.${id}.example.${n}`, step.text]));
    blocks.push(...mcBlocks(id, concept));
    blocks.push([`${slug}.${id}.takeaway`, concept.takeaway]);
  }
  blocks.push([`${slug}.transfer.intro`, lesson.transfer?.intro]);
  blocks.push(...mcBlocks('transfer', lesson.transfer));
  blocks.push([`${slug}.recap`, lesson.recap]);
  return blocks;
}

/* ---------- structure ---------- */

function cap(where, label, text, limit) {
  const n = words(text);
  if (n > limit) fail(where, `${label} is ${n} words (cap ${limit}) — keep screens short`);
}

function validatePayoffs(where, payoffs, moveCount) {
  if (!Array.isArray(payoffs) || payoffs.length !== moveCount) return fail(where, `payoffs must have ${moveCount} rows`);
  payoffs.forEach((row, r) => {
    if (!Array.isArray(row) || row.length !== moveCount) return fail(where, `payoffs row ${r} must have ${moveCount} cells`);
    row.forEach((cell, c) => {
      if (!Array.isArray(cell) || cell.length !== 2 || !cell.every(Number.isFinite)) fail(where, `payoffs[${r}][${c}] must be [rowPayoff, colPayoff] numbers`);
    });
  });
}

function validateMatrixRef(where, ref, lesson) {
  if (ref == null) return;
  if (ref.interactive) {
    const base = lesson.interactives?.[ref.interactive];
    if (!base || base.type !== 'payoff-matrix') return fail(where, `matrix.interactive "${ref.interactive}" is not a payoff-matrix interactive`);
    if (ref.payoffs) validatePayoffs(`${where}.matrix`, ref.payoffs, base.moves.length);
    return;
  }
  if (!Array.isArray(ref.players) || ref.players.length !== 2) fail(where, 'inline matrix needs players: [row, col]');
  if (!Array.isArray(ref.moves) || ref.moves.length < 2) return fail(where, 'inline matrix needs >= 2 moves');
  validatePayoffs(`${where}.matrix`, ref.payoffs, ref.moves.length);
}

function validateMC(where, mc, lesson) {
  if (!mc || typeof mc !== 'object') return fail(where, 'missing multiple-choice check');
  if (!nonEmpty(mc.prompt)) fail(where, 'prompt is empty');
  cap(where, 'prompt', mc.prompt, CAPS.prompt);
  validateMatrixRef(where, mc.matrix, lesson);
  const options = mc.options;
  if (!Array.isArray(options) || options.length < 3 || options.length > 4) {
    return fail(where, `must have 3–4 options (has ${Array.isArray(options) ? options.length : 'none'})`);
  }
  const correct = options.filter(option => option.correct === true).length;
  if (correct !== 1) fail(where, `must have exactly one correct option (has ${correct})`);
  const seen = new Set();
  options.forEach((option, index) => {
    const at = `${where}.options[${index}]`;
    if (!nonEmpty(option.text)) fail(at, 'option text is empty');
    cap(at, 'option text', option.text, CAPS.option);
    cap(at, 'feedback', option.feedback, CAPS.feedback);
    const normalized = String(option.text || '').trim().toLowerCase();
    if (seen.has(normalized)) fail(at, `duplicate option text "${option.text}"`);
    seen.add(normalized);
    if (!nonEmpty(option.feedback)) fail(at, 'feedback is empty (every option needs its own feedback)');
    if (option.correct !== true && !nonEmpty(option.misconception)) fail(at, 'wrong option must name its misconception');
    if ('correct' in option && option.correct !== true) fail(at, 'use `correct: true` only on the right answer; omit it elsewhere');
  });
}

function validatePredict(at, predict) {
  if (predict == null) return;
  if (!nonEmpty(predict.prompt) || !Array.isArray(predict.options) || predict.options.length < 2 || !predict.options.every(nonEmpty)) fail(at, 'predict needs a prompt and >= 2 options');
}

function onStep(input, value) {
  const steps = (value - input.min) / input.step;
  return Math.abs(steps - Math.round(steps)) < 1e-6;
}

function validateSimulator(at, config) {
  if (!Array.isArray(config.inputs) || !config.inputs.length) return fail(at, 'simulator needs inputs');
  if (!Array.isArray(config.outputs) || !config.outputs.length) return fail(at, 'simulator needs outputs');
  if (typeof config.compute !== 'function') return fail(at, 'simulator needs compute(values)');
  const inputIds = new Set();
  for (const input of config.inputs) {
    if (!nonEmpty(input.id) || !nonEmpty(input.label)) fail(at, 'every input needs id and label');
    inputIds.add(input.id);
    if (![input.min, input.max, input.step, input.value].every(Number.isFinite) || input.step <= 0 || input.min >= input.max) fail(at, `input ${input.id}: min < max, step > 0 and value must be numbers`);
    else if (input.value < input.min || input.value > input.max || !onStep(input, input.value)) fail(at, `input ${input.id}: start value must be in range and on a step`);
  }
  const start = Object.fromEntries(config.inputs.map(input => [input.id, input.value]));
  const check = (values, label) => {
    let result;
    try { result = config.compute({ ...values }); } catch (error) { return fail(at, `compute threw at ${label}: ${error.message}`); }
    for (const output of config.outputs) {
      const value = result?.[output.id];
      if (config.chart?.output === output.id) {
        if (!Array.isArray(value) || !value.length || !value.every(Number.isFinite)) fail(at, `chart output ${output.id} must be a non-empty number[] at ${label}`);
      } else if (!Number.isFinite(value)) fail(at, `output ${output.id} is not a finite number at ${label}`);
    }
    return result;
  };
  check(start, 'the start values');
  if (config.chart) {
    if (!config.outputs.some(output => output.id === config.chart.output)) fail(at, 'chart.output must be one of outputs');
    if (!nonEmpty(config.chart.label)) fail(at, 'chart needs a label');
    if (config.chart.labels && typeof config.chart.labels !== 'function') fail(at, 'chart.labels must be a function of the values');
  }
  const goal = config.goal || {};
  const solution = { ...start, ...(config.solution || {}) };
  for (const [id, value] of Object.entries(config.solution || {})) {
    const input = config.inputs.find(item => item.id === id);
    if (!input) fail(at, `solution names unknown input ${id}`);
    else if (value < input.min || value > input.max || !onStep(input, value)) fail(at, `solution ${id}=${value} is out of range or off-step`);
  }
  if (goal.explore != null) {
    if (!Number.isInteger(goal.explore) || goal.explore < 1) fail(at, 'goal.explore must be a positive integer');
  } else {
    if (!config.outputs.some(output => output.id === goal.output)) return fail(at, 'goal.output must name an output (or use { explore: n })');
    if (goal.atLeast == null && goal.atMost == null) return fail(at, 'goal needs atLeast and/or atMost');
    const met = values => {
      const value = config.compute({ ...values })[goal.output];
      return (goal.atLeast == null || value >= goal.atLeast) && (goal.atMost == null || value <= goal.atMost);
    };
    if (!config.solution) fail(at, 'goal needs a `solution` that meets it');
    else {
      check(solution, 'the solution');
      if (!met(solution)) fail(at, 'the solution does not meet the goal');
    }
    if (met(start)) fail(at, 'the goal is already met at the start values (nothing to do)');
  }
}

function validateSorter(at, config) {
  const buckets = new Set((config.buckets || []).map(bucket => bucket.id));
  if (buckets.size < 2) fail(at, 'sorter needs >= 2 buckets with distinct ids');
  if (!Array.isArray(config.items) || config.items.length < 3) return fail(at, 'sorter needs >= 3 items');
  const ids = new Set();
  for (const item of config.items) {
    if (!nonEmpty(item.id) || ids.has(item.id)) fail(at, `item id "${item.id}" missing or duplicated`);
    ids.add(item.id);
    if (!nonEmpty(item.text) || !nonEmpty(item.why)) fail(at, `item ${item.id} needs text and why`);
    if (!buckets.has(item.bucket)) fail(at, `item ${item.id} has unknown bucket "${item.bucket}"`);
  }
  if (new Set(config.items.map(item => item.bucket)).size < 2) fail(at, 'items must use at least 2 buckets');
}

function validateStepper(at, config) {
  const nodes = config.nodes || {};
  if (!nodes[config.start]) return fail(at, `start "${config.start}" is not a node`);
  for (const [id, node] of Object.entries(nodes)) {
    if (!nonEmpty(node.text)) fail(at, `node ${id} needs text`);
    for (const choice of node.choices || []) {
      if (!nonEmpty(choice.label)) fail(at, `node ${id} has a choice without a label`);
      if (!nodes[choice.to]) fail(at, `node ${id} → "${choice.to}" does not exist`);
    }
  }
  const reached = new Set();
  const endings = new Set();
  const visit = (id, stack) => {
    if (stack.includes(id)) return fail(at, `cycle through ${[...stack, id].join(' → ')}`);
    reached.add(id);
    const node = nodes[id];
    if (!node) return;
    if (!node.choices?.length) endings.add(id);
    for (const choice of node.choices || []) if (nodes[choice.to]) visit(choice.to, [...stack, id]);
  };
  visit(config.start, []);
  for (const id of Object.keys(nodes)) if (!reached.has(id)) fail(at, `node ${id} is unreachable from start`);
  const need = config.minEndings || 1;
  if (endings.size < need) fail(at, `only ${endings.size} reachable ending(s), minEndings is ${need}`);
  if (!nodes[config.start].choices?.length) fail(at, 'start must offer choices');
}

function validateCompare(at, config) {
  const facts = config.facts || [];
  const scenarios = config.scenarios || [];
  if (facts.length < 2) fail(at, 'compare needs >= 2 facts');
  if (scenarios.length < 2) return fail(at, 'compare needs >= 2 scenarios');
  if (new Set(scenarios.map(s => s.id)).size !== scenarios.length) fail(at, 'scenario ids must be distinct');
  for (const scenario of scenarios) {
    if (!nonEmpty(scenario.label)) fail(at, `scenario ${scenario.id} needs a label`);
    for (const fact of facts) if (!nonEmpty(scenario.values?.[fact.id])) fail(at, `scenario ${scenario.id} is missing fact ${fact.id}`);
  }
  if (!facts.some(fact => new Set(scenarios.map(s => s.values?.[fact.id])).size > 1)) fail(at, 'no fact differs between scenarios');
}

function validateSampler(at, config) {
  if (!Array.isArray(config.outcomes) || config.outcomes.length < 2 || !config.outcomes.every(o => nonEmpty(o.label) && Number.isFinite(o.weight) && o.weight > 0)) fail(at, 'sampler needs >= 2 outcomes with labels and positive weights');
  if (!Array.isArray(config.batches) || !config.batches.length || !config.batches.every(n => Number.isInteger(n) && n > 0)) fail(at, 'batches must be positive integers');
  if (!Number.isInteger(config.target) || config.target < 1) fail(at, 'target must be a positive integer');
  if (!Number.isInteger(config.seed)) fail(at, 'seed must be an integer');
  if (!nonEmpty(config.trialLabel)) fail(at, 'trialLabel is empty');
}

const KIT_VALIDATORS = { simulator: validateSimulator, sorter: validateSorter, stepper: validateStepper, compare: validateCompare, sampler: validateSampler };

function validateInteractives(where, lesson, kitTypes) {
  const interactives = lesson.interactives || {};
  for (const [id, config] of Object.entries(interactives)) {
    const at = `${where}.interactives.${id}`;
    if (config.type === 'payoff-matrix') {
      if (!Array.isArray(config.players) || config.players.length !== 2) fail(at, 'players must be [row, col]');
      if (!Array.isArray(config.moves) || config.moves.length < 2) { fail(at, 'needs >= 2 moves'); continue; }
      validatePayoffs(at, config.payoffs, config.moves.length);
      if (!Array.isArray(config.opponentScript) || !config.opponentScript.length) fail(at, 'opponentScript must list the column player’s moves');
      else config.opponentScript.forEach((move, i) => { if (!Number.isInteger(move) || move < 0 || move >= config.moves.length) fail(at, `opponentScript[${i}] is not a valid move index`); });
      if (!nonEmpty(config.roundLabel)) fail(at, 'roundLabel is empty');
      if (config.opponentStrategy != null && !['script', 'tit-for-tat'].includes(config.opponentStrategy)) fail(at, 'opponentStrategy must be script|tit-for-tat');
    } else if (config.type === 'pathway-lab') {
      const ids = new Set((config.paths || []).map(path => path.id));
      if (!config.paths?.length) fail(at, 'needs paths');
      if (!Number.isInteger(config.max) || config.max < 1) fail(at, 'max must be a positive integer');
      if (!Array.isArray(config.levelNames) || config.levelNames.length !== config.max + 1) fail(at, 'levelNames must have max + 1 entries');
      if (!Number.isInteger(config.decayEvery) || config.decayEvery < 1) fail(at, 'decayEvery must be a positive integer');
      (config.paths || []).forEach(path => { if (!(path.start >= 0 && path.start <= config.max)) fail(at, `path ${path.id} start out of range`); });
      for (const [goalId, goal] of Object.entries(config.goals || {})) {
        if (!nonEmpty(goal.prompt) || !nonEmpty(goal.observe)) fail(`${at}.goals.${goalId}`, 'needs prompt and observe text');
        if (!ids.has(goal.done?.path)) fail(`${at}.goals.${goalId}`, `done.path "${goal.done?.path}" is not a path`);
        if (goal.done?.atLeast == null && goal.done?.practicedTimes == null) fail(`${at}.goals.${goalId}`, 'done needs atLeast or practicedTimes');
        if (goal.done?.atLeast > config.max) fail(`${at}.goals.${goalId}`, 'done.atLeast exceeds max (unreachable)');
      }
    } else if (kitTypes.includes(config.type)) {
      if (!nonEmpty(config.prompt) || !nonEmpty(config.observe)) fail(at, `${config.type} needs prompt and observe text`);
      validatePredict(at, config.predict);
      if (KIT_VALIDATORS[config.type]) KIT_VALIDATORS[config.type](at, config);
      else fail(at, `no validator for kit type ${config.type}`);
    } else {
      fail(at, `unknown interactive type "${config.type}" (known: ${[...BUILTIN_TYPES, ...kitTypes].join(', ')})`);
    }
  }
}

function validateLesson(slug, lesson, slugs, infographics, kitTypes) {
  const where = `lessonData["${slug}"]`;
  if (!slugs.includes(slug)) fail(where, 'slug does not exist in the topics list in app.js');
  if (!nonEmpty(lesson.title)) fail(where, 'title is empty');
  if (!Number.isFinite(lesson.minutes)) fail(where, 'minutes must be a number');
  if (!nonEmpty(lesson.scenario?.name) || !nonEmpty(lesson.scenario?.setup)) fail(where, 'scenario needs name and setup (one running scenario)');
  cap(where, 'scenario.setup', lesson.scenario?.setup, CAPS.setup);
  if (!nonEmpty(lesson.recap)) fail(where, 'recap ("in one sentence") is empty');
  cap(where, 'recap', lesson.recap, CAPS.recap);
  validateInteractives(where, lesson, kitTypes);
  const concepts = lesson.concepts;
  if (!Array.isArray(concepts) || concepts.length < 3 || concepts.length > 4) fail(where, `needs 3–4 concepts (has ${concepts?.length ?? 0})`);
  const ids = new Set();
  const used = new Set();
  let activities = 0;
  (concepts || []).forEach((concept, ci) => {
    const at = `${where}.concepts[${ci}]${concept?.id ? ` (${concept.id})` : ''}`;
    if (!nonEmpty(concept.id)) fail(at, 'id is empty');
    else if (!/^[a-z0-9-]+$/.test(concept.id)) fail(at, 'id must be lowercase letters, digits and hyphens (it is part of narration ids)');
    else if (ids.has(concept.id) || ['transfer', 'intro', 'recap'].includes(concept.id)) fail(at, `duplicate or reserved concept id "${concept.id}"`);
    ids.add(concept.id);
    for (const field of ['title', 'takeaway', 'hook']) if (!nonEmpty(concept[field])) fail(at, `${field} is empty`);
    cap(at, 'hook', concept.hook, CAPS.hook);
    cap(at, 'takeaway', concept.takeaway, CAPS.takeaway);
    if (concept.analogy) cap(at, 'analogy', concept.analogy, CAPS.analogy);
    if (!Array.isArray(concept.explain) || !concept.explain.length || !concept.explain.every(nonEmpty)) fail(at, 'explain must be a non-empty list of paragraphs');
    else {
      if (concept.explain.length > CAPS.explainParagraphs) fail(at, `explain has ${concept.explain.length} paragraphs (cap ${CAPS.explainParagraphs})`);
      concept.explain.forEach((paragraph, n) => cap(at, `explain[${n}]`, paragraph, CAPS.explainParagraph));
      cap(at, 'explain (total)', concept.explain.join(' '), CAPS.explainTotal);
    }
    if (!concept.example || !nonEmpty(concept.example.title) || !Array.isArray(concept.example.steps) || concept.example.steps.length < 2 || !concept.example.steps.every(step => nonEmpty(step.text))) {
      fail(at, 'example needs a title and >= 2 steps with text (worked example)');
    } else {
      concept.example.steps.forEach((step, n) => cap(at, `example step ${n}`, step.text, CAPS.step));
      validateMatrixRef(`${at}.example`, concept.example.matrix, lesson);
    }
    if (concept.predict) {
      if (!nonEmpty(concept.predict.prompt) || !nonEmpty(concept.predict.reveal) || !Array.isArray(concept.predict.options) || concept.predict.options.length < 2) fail(at, 'predict needs prompt, >= 2 options and a reveal');
    }
    if (concept.visual) {
      if (![0, 1, 2].includes(concept.visual.panel) || !nonEmpty(concept.visual.caption)) fail(at, 'visual needs panel 0–2 and a caption');
      if (!infographics[slug]) fail(at, 'visual used but topic has no infographic');
      else if (!existsSync(join(root, 'assets', 'infographics', infographics[slug].file || ''))) fail(at, `visual used but assets/infographics/${infographics[slug].file} does not exist`);
    }
    for (const source of concept.sources || []) if (!nonEmpty(source.label) || !/^https:\/\//.test(source.url || '')) fail(at, `source needs a label and an https url (${source.url})`);
    if (concept.activity) {
      activities += 1;
      used.add(concept.activity.id);
      const config = lesson.interactives?.[concept.activity.id];
      if (!config) fail(at, `activity.id "${concept.activity.id}" is not in interactives`);
      else if (config.type === 'payoff-matrix' && !['play', 'deviations'].includes(concept.activity.mode)) fail(at, 'payoff-matrix activity needs mode play|deviations');
      else if (config.type === 'pathway-lab' && !config.goals?.[concept.activity.goal]) fail(at, `pathway-lab activity goal "${concept.activity.goal}" not defined`);
      if (concept.activity.placement && !['before-explain', 'after-example'].includes(concept.activity.placement)) fail(at, 'activity.placement must be before-explain|after-example');
    }
    validateMC(`${at}.check`, concept.check, lesson);
    validateMC(`${at}.retry`, concept.retry, lesson);
    if (concept.check?.prompt && concept.check.prompt === concept.retry?.prompt) fail(at, 'retry must be a DIFFERENT question from check');
  });
  if (!activities) fail(where, 'needs at least one hands-on activity');
  for (const id of Object.keys(lesson.interactives || {})) {
    const usedByMatrix = JSON.stringify(lesson).includes(`"interactive":"${id}"`);
    if (!used.has(id) && !usedByMatrix) fail(`${where}.interactives.${id}`, 'is never used by an activity (dead data)');
  }
  if (!lesson.transfer) fail(where, 'transfer is missing');
  else {
    if (!nonEmpty(lesson.transfer.intro)) fail(`${where}.transfer`, 'intro is empty');
    validateMC(`${where}.transfer.check`, lesson.transfer.check, lesson);
    validateMC(`${where}.transfer.retry`, lesson.transfer.retry, lesson);
    if (lesson.transfer.check?.prompt && lesson.transfer.check.prompt === lesson.transfer.retry?.prompt) fail(`${where}.transfer`, 'retry must differ from check');
  }
  // "Pick the longest answer" must not be a winning strategy: with 3–4 options chance is ~25–33%,
  // so cap the share of questions whose correct option is strictly the longest at half.
  const allMC = [...(concepts || []).flatMap(c => [c.check, c.retry]), lesson.transfer?.check, lesson.transfer?.retry].filter(mc => mc?.options?.length);
  const longest = allMC.filter(mc => {
    const right = mc.options.find(option => option.correct);
    return right && mc.options.every(option => option === right || String(option.text).length < String(right.text).length);
  });
  if (longest.length > allMC.length / 2) fail(where, `the correct option is the longest in ${longest.length} of ${allMC.length} questions (max ${Math.floor(allMC.length / 2)}) — "pick the longest" would win; rebalance wording. Worst: ${longest.slice(0, 3).map(mc => `"${mc.prompt.slice(0, 40)}…"`).join(', ')}`);
  for (const [at, message] of depthProblems(slug, lesson)) fail(at, message);
  for (const [id, text] of narrationBlocks(slug, lesson)) {
    if (!nonEmpty(text)) continue; // emptiness is reported by the structure checks
    const problem = narrationProblem(text);
    if (problem) fail(`${where} narration ${id}`, `${problem} (narratable text must be plain; whole-word emphasis only)`);
  }
}

function validateIndexHtml(slugs) {
  const html = readFileSync(join(root, 'index.html'), 'utf8');
  const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map(match => match[1]);
  const lessonScripts = scripts.filter(src => src.startsWith('lessons/'));
  const expected = slugs.map(slug => `lessons/${slug}.js`);
  for (const src of expected) if (!lessonScripts.includes(src)) fail('index.html', `does not load ${src}`);
  for (const src of lessonScripts) {
    if (!expected.includes(src)) fail('index.html', `loads ${src}, which is not a topic in app.js`);
    if (!existsSync(join(root, src))) fail('index.html', `loads ${src}, which does not exist`);
  }
  const at = name => scripts.indexOf(name);
  const firstLesson = scripts.findIndex(src => src.startsWith('lessons/'));
  const lastLesson = scripts.length - 1 - [...scripts].reverse().findIndex(src => src.startsWith('lessons/'));
  if (!(at('lesson-data.js') > -1 && at('lesson-data.js') < firstLesson)) fail('index.html', 'lesson-data.js must load before lessons/*.js');
  if (!(at('lesson-kit.js') > lastLesson && at('lesson-kit.js') < at('lesson-engine.js') && at('lesson-engine.js') < at('app.js'))) fail('index.html', 'order must be lessons/*.js → lesson-kit.js → lesson-engine.js → app.js');
}

// Every topic in app.js is a complete set: report, research note, lesson, infographic entry — and the
// four collections are the SAME set (an orphan on either side fails, and so does a count mismatch).
function validateTopicCompleteness(slugs, lessonFiles, infographics) {
  const notesRoot = join(root, 'research_notes');
  const noteDirs = existsSync(notesRoot) ? readdirSync(notesRoot, { withFileTypes: true }).filter(d => d.isDirectory()).map(d => d.name) : [];
  const reportSlugs = readdirSync(join(root, 'reports')).filter(f => f.endsWith('.md')).map(f => f.replace(/\.md$/, '')).filter(s => /^[a-z0-9-]+$/.test(s));
  const noteSlugs = noteDirs.flatMap(dir => readdirSync(join(notesRoot, dir)).filter(f => /^[a-z0-9-]+\.md$/.test(f)).map(f => f.replace(/\.md$/, '')));
  const lessonSlugs = lessonFiles.map(f => f.replace(/\.js$/, ''));
  const infoSlugs = Object.keys(infographics);
  const sets = { 'reports/<slug>.md': reportSlugs, 'research_notes/*/<slug>.md': noteSlugs, 'lessons/<slug>.js': lessonSlugs, 'infographic-data.js entry': infoSlugs };
  for (const slug of slugs) {
    for (const [label, list] of Object.entries(sets)) if (!list.includes(slug)) fail(`topic ${slug}`, `missing ${label.replace('<slug>', slug)} (every topic in app.js needs a report, a research note, a lesson and an infographic entry)`);
  }
  for (const [label, list] of Object.entries(sets)) {
    for (const slug of list) if (!slugs.includes(slug)) fail(`${label.replace('<slug>', slug)}`, 'is not a topic in app.js (orphan)');
    const unique = new Set(list);
    if (unique.size !== list.length) fail(label, `has duplicates (${list.length} files for ${unique.size} slugs)`);
    if (unique.size !== slugs.length) fail(label, `count ${unique.size} does not match the ${slugs.length} topics in app.js`);
  }
  for (const [slug, info] of Object.entries(infographics)) {
    if (!/^[a-z0-9-]+-\d+\.jpg$/.test(info.file || '')) fail(`infographic ${slug}`, `file "${info.file}" is not <slug>-<n>.jpg`);
    for (const field of ['prompt', 'alt', 'lede']) if (!nonEmpty(info[field])) fail(`infographic ${slug}`, `${field} is empty`);
    if (!Array.isArray(info.points) || info.points.length !== 3) fail(`infographic ${slug}`, 'needs exactly 3 points (one per panel)');
  }
  return { reports: reportSlugs.length, notes: noteSlugs.length, lessons: lessonSlugs.length, infographics: infoSlugs.length };
}

/* ---------- main ---------- */

// Importable (narration/ reuses loadLessons + narrationBlocks): the checks run only when executed directly.
if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) main();

function main() {

const slugs = loadTopicSlugs();
const infographics = loadInfographics();
let kitTypes;
try {
  kitTypes = Object.keys(loadKitTypes());
} catch (error) {
  console.error(`FAIL lesson-kit.js did not load: ${error.message}`);
  process.exit(1);
}
for (const type of kitTypes) if (!KIT_VALIDATORS[type]) fail('lesson-kit.js', `kit type "${type}" has no validator in tests/validate-lessons.mjs`);
const allFiles = existsSync(join(root, 'lessons')) ? readdirSync(join(root, 'lessons')).filter(file => file.endsWith('.js')).sort() : [];
const files = only ? allFiles.filter(file => only.has(file.replace(/\.js$/, ''))) : allFiles;
if (only) for (const slug of only) if (!allFiles.includes(`${slug}.js`)) fail(`lessons/${slug}.js`, 'does not exist');
let lessonData;
try {
  lessonData = loadLessons(files);
} catch (error) {
  console.error(`FAIL ${error.message}`);
  process.exit(1);
}
if (!only) {
  for (const slug of slugs) if (!lessonData[slug]) fail(`lessons/${slug}.js`, 'missing: every topic needs a lesson');
  for (const pilot of PILOTS) if (!lessonData[pilot]) fail(`lessonData["${pilot}"]`, 'pilot topic missing');
  validateIndexHtml(slugs);
  const counts = validateTopicCompleteness(slugs, allFiles, infographics);
  console.log(`topics: ${slugs.length} in app.js; ${counts.reports} reports, ${counts.notes} research notes, ${counts.lessons} lessons, ${counts.infographics} infographic entries`);
}
const gt = lessonData['game-theory'];
if (gt) {
  const modes = (gt.concepts || []).filter(c => c.activity && gt.interactives?.[c.activity.id]?.type === 'payoff-matrix').map(c => c.activity.mode);
  if (!modes.includes('play') || !modes.includes('deviations')) fail('lessonData["game-theory"]', 'needs a playable payoff matrix (mode "play") AND an equilibrium-discovery step (mode "deviations")');
}
const narrationSeen = new Map();
const usage = {};
const checked = [];
for (const [slug, lesson] of Object.entries(lessonData)) {
  const before = errors.length;
  validateLesson(slug, lesson, slugs, infographics, kitTypes);
  for (const [id] of narrationBlocks(slug, lesson)) {
    if (narrationSeen.has(id)) fail(`narration id ${id}`, `duplicated (also in ${narrationSeen.get(id)})`);
    narrationSeen.set(id, slug);
  }
  const types = [...new Set((lesson.concepts || []).filter(c => c.activity).map(c => lesson.interactives?.[c.activity.id]?.type))];
  types.forEach(type => { (usage[type] = usage[type] || []).push(slug); });
  const mcCount = (lesson.concepts || []).length * 2 + 2;
  const depth = `${Object.keys(lesson.glossary || {}).length} terms, ${(lesson.concepts || []).reduce((n, c) => n + (c.trails?.length || 0), 0)} trails`;
  console.log(`${errors.length === before ? 'ok  ' : 'FAIL'} ${slug} (${(lesson.concepts || []).length} concepts, ${mcCount} MC checks, activities: ${types.join(', ')}; ${depth})`);
  checked.push(slug);
}
if (!only) for (const type of [...BUILTIN_TYPES, ...kitTypes]) if (!usage[type]) fail(`interactive type ${type}`, 'is not used by any lesson');
if (errors.length) {
  console.error(`\n${errors.length} violation(s):`);
  for (const error of errors) console.error(`  - ${error}`);
  process.exit(1);
}
console.log(`\nAll ${checked.length} lesson(s) valid; ${narrationSeen.size} narration ids, all unique.`);
for (const [type, list] of Object.entries(usage)) console.log(`  ${type}: ${list.length} topic(s)`);
}
