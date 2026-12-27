#!/usr/bin/env node
// Schema validator for the lessons: lesson-data.js (registry) + lessons/<slug>.js (one per topic).
// Zero dependencies. The rules themselves live in lib/lesson-validator.mjs (pure functions, shared with
// the user-module validator lib/validate-module.mjs); this file is the repo CLI over them.
//
//   node tests/validate-lessons.mjs                 — everything; exits non-zero listing every violation
//   node tests/validate-lessons.mjs --only a,b      — just those topics' files (skips the "every topic
//                                                     has a lesson" and index.html completeness checks)
import { readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, resolve } from 'node:path';
import {
  ROOT as root, PILOTS, BUILTIN_TYPES, KIT_VALIDATORS,
  loadTopicSlugs, loadInfographics, loadKitTypes, loadLessons,
  validateLesson, validateIndexHtml, validateTopicCompleteness, narrationBlocks,
} from '../lib/lesson-validator.mjs';

// Back-compat re-exports for code that still imports the rules from here.
export { loadLessons, depthProblems, narrationBlocks } from '../lib/lesson-validator.mjs';

// Importable: the checks run only when executed directly.
if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) main();

function main() {

const errors = [];
const fail = (where, message) => errors.push(`${where}: ${message}`);
const report = problems => { for (const { path, message } of problems) fail(path, message); };
const onlyArg = process.argv.indexOf('--only');
const only = onlyArg > -1 ? new Set((process.argv[onlyArg + 1] || '').split(',').filter(Boolean)) : null;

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
  lessonData = loadLessons(files, { errors });
} catch (error) {
  console.error(`FAIL ${error.message}`);
  process.exit(1);
}
if (!only) {
  for (const slug of slugs) if (!lessonData[slug]) fail(`lessons/${slug}.js`, 'missing: every topic needs a lesson');
  for (const pilot of PILOTS) if (!lessonData[pilot]) fail(`lessonData["${pilot}"]`, 'pilot topic missing');
  report(validateIndexHtml(slugs));
  const { errors: completeness, counts } = validateTopicCompleteness(slugs, allFiles, infographics);
  report(completeness);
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
  report(validateLesson(slug, lesson, { slugs, infographics, kitTypes }));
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
