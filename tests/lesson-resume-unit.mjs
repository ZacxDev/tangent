#!/usr/bin/env node
// Unit tests for lesson resume (lesson-engine.js): stable screen keys, the fallback when a saved screen
// no longer exists, and snapshot -> restore. Expectations are LITERAL, worked out by hand from the
// fixture below (not from the engine).
//   node tests/lesson-resume-unit.mjs     — PASS/FAIL per test, exits 1 on any failure
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const ctx = { window: {}, console };
vm.createContext(ctx);
vm.runInContext(readFileSync(join(ROOT, 'lesson-engine.js'), 'utf8'), ctx);
const { buildLessonScreens, resolveLessonScreen, restoreLessonState, lessonSnapshot } = ctx;

const mc = n => ({ prompt: `q${n}`, options: [{ text: 'right', correct: true, feedback: 'f' }, { text: 'wrong', feedback: 'f', misconception: 'm' }] });
// a: activity after the example; b: activity before the explanation; c: no activity.
const LESSON = {
  concepts: [
    { id: 'a', activity: { id: 'act-a' }, example: { steps: [{}, {}, {}] }, check: mc(1), retry: mc(2) },
    { id: 'b', activity: { id: 'act-b', placement: 'before-explain' }, predict: { options: ['x', 'y'] }, example: { steps: [{}] }, check: mc(3), retry: mc(4) },
    { id: 'c', example: { steps: [{}, {}] }, check: mc(5), retry: mc(6) },
  ],
  transfer: { check: mc(7), retry: mc(8) },
  interactives: { 'act-a': {}, 'act-b': {} },
};
const KEYS = ['intro',
  'hook:a', 'explain:a', 'example:a', 'activity:a', 'check:a',
  'hook:b', 'activity:b', 'explain:b', 'example:b', 'check:b',
  'hook:c', 'explain:c', 'example:c', 'check:c',
  'transfer', 'recap'];

let failed = 0, passed = 0;
function test(name, fn) {
  try { fn(); console.log(`PASS ${name}`); passed += 1; } catch (error) { console.log(`FAIL ${name}: ${error.message}`); failed += 1; }
}
function eq(got, want, what) {
  if (JSON.stringify(got) !== JSON.stringify(want)) throw new Error(`${what}: got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);
}

const screens = buildLessonScreens(LESSON);

test('unit[resume] every screen has a stable key: intro, <kind>:<concept id>, transfer, recap', () => {
  eq(screens.map(s => s.key), KEYS, 'keys');
});
test('unit[resume] a saved screen that exists resumes exactly there', () => {
  eq(resolveLessonScreen(screens, { screen: 'example:b', index: 0 }), 9, 'example:b');
  eq(resolveLessonScreen(screens, { screen: 'recap', index: 3 }), 16, 'recap (the index hint is ignored when the key matches)');
  eq(resolveLessonScreen(screens, { screen: 'intro' }), 0, 'intro');
});
test('unit[resume] a removed screen of a concept that still exists falls back to that concept\'s nearest earlier screen', () => {
  // c has no activity: activity ranks after example, so example:c (13).
  eq(resolveLessonScreen(screens, { screen: 'activity:c', index: 2 }), 13, 'activity:c');
  // a screen kind that ranks first (or is unknown) -> the concept's first screen.
  eq(resolveLessonScreen(screens, { screen: 'predict:b', index: 2 }), 6, 'unknown kind -> hook:b');
});
test('unit[resume] a removed concept falls back to the saved index, never onto the recap', () => {
  eq(resolveLessonScreen(screens, { screen: 'check:gone', index: 7 }), 7, 'index hint');
  eq(resolveLessonScreen(screens, { screen: 'check:gone', index: 99 }), 15, 'clamped to the transfer');
});
test('unit[resume] nothing usable starts at the intro', () => {
  for (const saved of [null, undefined, {}, { screen: 5 }, { screen: 'check:gone' }, { screen: 'check:gone', index: -3 }, 'hook:a']) {
    eq(resolveLessonScreen(screens, saved), 0, JSON.stringify(saved));
  }
});
test('unit[resume] snapshot -> restore keeps checks, first tries, guesses, example steps and activities by id', () => {
  const run = { lesson: LESSON, screens, index: 9, checks: { a: { stage: 'retry', picks: { check: [1], retry: [0] }, done: true } },
    firstTry: { a: 'revisit' }, exampleRevealed: { 0: 3 }, predictions: { 1: 1 }, interactives: { 'act-a': { n: 2 } } };
  const snap = lessonSnapshot(run);
  eq(snap.screen, 'example:b', 'screen key');
  eq(snap.index, 9, 'index hint');
  eq(snap.state.exampleRevealed, { a: 3 }, 'example steps keyed by concept id');
  eq(snap.state.predictions, { b: 1 }, 'guesses keyed by concept id');
  const back = { lesson: LESSON, checks: {}, firstTry: {}, exampleRevealed: {}, predictions: {}, interactives: {} };
  restoreLessonState(back, JSON.parse(JSON.stringify(snap.state)));
  eq(back.checks, { a: { stage: 'retry', picks: { check: [1], retry: [0] }, done: true } }, 'checks');
  eq(back.firstTry, { a: 'revisit' }, 'firstTry');
  eq(back.exampleRevealed, { 0: 3 }, 'exampleRevealed');
  eq(back.predictions, { 1: 1 }, 'predictions');
  eq(back.interactives, { 'act-a': { n: 2 } }, 'interactives');
});
test('unit[resume] restore drops what no longer fits the lesson (removed concept, bad picks, extra steps)', () => {
  const back = { lesson: LESSON, checks: {}, firstTry: {}, exampleRevealed: {}, predictions: {}, interactives: {} };
  restoreLessonState(back, {
    checks: { gone: { stage: 'check', picks: { check: [0], retry: [] } }, b: { stage: 'check', picks: { check: [5], retry: [] } }, c: { stage: 'check', picks: { check: [1], retry: [] } } },
    firstTry: { gone: 'clear', c: 'revisit', transfer: 'maybe' },
    exampleRevealed: { a: 9, c: 0 },
    predictions: { a: 0, b: 7 },
    interactives: { 'act-gone': { n: 1 } },
  });
  eq(back.checks, { c: { stage: 'check', picks: { check: [1], retry: [] }, done: false } }, 'checks');
  eq(back.firstTry, { c: 'revisit' }, 'firstTry');
  eq(back.exampleRevealed, { 0: 3 }, 'example steps clamped to the example (c: 0 dropped)');
  eq(back.predictions, {}, 'a has no predict; b\'s guess is out of range');
  eq(back.interactives, {}, 'interactives of a removed activity');
});

console.log(`\n${passed} passed, ${failed} failed, ${passed + failed} total`);
process.exit(failed ? 1 : 0);
