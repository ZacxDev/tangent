#!/usr/bin/env node
// Unit test for tools/import-module.mjs (module export → base topic). Zero deps.
//
// Input: tests/fixtures/module-export.zip — the GOLDEN export of tests/fixtures/module-lesson.json made by
// the real Go exporter (server/module_export.go; TestModuleExportGolden fails when it is stale). Every
// import goes into a TEMP COPY of this checkout, never the working tree.
//   1. the zip reads back as exactly one module's entries;
//   2. import (CLI, --category/--collection) → tests/validate-lessons.mjs of the copy passes, including
//      validateTopicCompleteness, with the new topic counted; the lesson round-trips value for value;
//   3. importing the same export again refuses and changes nothing;
//   4. a slug colliding with a static topic refuses and changes nothing;
//   5. controls: a broken lesson imports but the validator run goes red (exit 1); an export with an
//      extra entry is refused; without --category the TODO markers land and are printed.
// Prints PASS/FAIL lines; exits 1 on failure.
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { readExport, exportEntries } from '../tools/import-module.mjs';
import { loadLessons, loadTopicSlugs, loadInfographics } from '../lib/lesson-validator.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const golden = join(root, 'tests', 'fixtures', 'module-export.zip');
const fixture = JSON.parse(readFileSync(join(root, 'tests', 'fixtures', 'module-lesson.json'), 'utf8'));
const tool = join(root, 'tools', 'import-module.mjs');
const SLUG = 'tide-pools';
let failed = 0;
const result = (ok, name, why = '') => { console.log(ok ? `PASS ${name}` : `FAIL ${name}: ${why}`); if (!ok) failed += 1; };
const temps = [];

// A copy of the checkout without what the lesson validator never reads (git, audio, Go server).
const SKIP = new Set(['.git', 'narration', 'server', 'node_modules', 'claudedocs']);
function tempRepo() {
  const dir = mkdtempSync(join(tmpdir(), 'rh-import-'));
  temps.push(dir);
  cpSync(root, dir, { recursive: true, filter: src => !SKIP.has(relative(root, src).split(/[\\/]/)[0]) });
  return dir;
}
const run = (...args) => spawnSync(process.execPath, [tool, ...args], { encoding: 'utf8' });
const validate = repo => spawnSync(process.execPath, [join(repo, 'tests', 'validate-lessons.mjs')], { cwd: repo, encoding: 'utf8' });
const SHARED = ['app.js', 'index.html', 'infographic-data.js'];
const snapshot = repo => Object.fromEntries([...SHARED, 'lessons', 'reports'].map(p => [p,
  p.includes('.') ? readFileSync(join(repo, p), 'utf8') : readdirSync(join(repo, p)).sort().join(',')]));

try {
  // 1. The golden export.
  const exp = readExport(golden);
  result(exp.slug === SLUG && isDeepStrictEqual([...exp.files.keys()], exportEntries(SLUG)), 'export[read] the golden zip is exactly the module entries', `${exp.slug}: ${[...exp.files.keys()]}`);

  // 2. Import into a temp copy, then validate that copy.
  const repo = tempRepo();
  const before = loadTopicSlugs(repo);
  const out = run(golden, '--repo', repo, '--category', 'Nature', '--collection', 'Origins');
  result(out.status === 0 && /OK: the topic validates/.test(out.stdout), 'import[cli] exit 0 and the validator passes', `${out.status}\n${out.stdout}${out.stderr}`);
  const v = validate(repo);
  const n = before.length + 1;
  const counts = `topics: ${n} in app.js; ${n} reports, ${n} research notes, ${n} lessons, ${n} infographic entries`;
  result(v.status === 0, 'import[validate] tests/validate-lessons.mjs passes on the imported copy', `${v.status}\n${v.stdout.slice(-1500)}${v.stderr.slice(-1500)}`);
  result(v.stdout.includes(counts), 'import[validate] completeness counts include the new topic', `want "${counts}"\n${v.stdout.split('\n').find(l => l.startsWith('topics:'))}`);
  result(new RegExp(`^ok {3}${SLUG} \\(`, 'm').test(v.stdout), `import[validate] the lesson itself is checked and ok ("ok   ${SLUG}")`, v.stdout.slice(0, 600));
  const after = loadTopicSlugs(repo);
  result(isDeepStrictEqual(after, [...before, SLUG]), 'import[app.js] the topic is appended to `const topics`', after.slice(-3).join(','));
  const app = readFileSync(join(repo, 'app.js'), 'utf8');
  result(app.includes(`{ slug: '${SLUG}', title: 'Tide pools, briefly', category: 'Nature', collections: ['Origins'], related: [] },\n];`), 'import[app.js] --category/--collection replace the TODO markers', app.slice(app.indexOf(`slug: '${SLUG}'`) - 4, app.indexOf(`slug: '${SLUG}'`) + 140));
  const lessons = loadLessons(readdirSync(join(repo, 'lessons')).filter(f => f.endsWith('.js')), { root: repo });
  result(isDeepStrictEqual(JSON.parse(JSON.stringify(lessons[SLUG])), fixture), 'import[round-trip] lessonData in the copy equals tests/fixtures/module-lesson.json');
  const info = loadInfographics(repo)[SLUG];
  result(info?.file === `${SLUG}-1.jpg` && info.points?.length === 3, 'import[infographic] an entry with file + 3 points is inserted', JSON.stringify(info));
  result(existsSync(join(repo, 'research_notes', 'modules', `${SLUG}.md`)) && readFileSync(join(repo, 'reports', `${SLUG}.md`), 'utf8') === exp.files.get(`reports/${SLUG}.md`), 'import[files] report + research note written verbatim');
  result(/TODO:[\s\S]*assets\/infographics\/tide-pools-1\.jpg/.test(out.stdout), 'import[todo] the infographic image is printed as a TODO', out.stdout.slice(-600));
  result(!existsSync(join(root, 'lessons', `${SLUG}.js`)), 'import[isolation] the working tree is untouched');

  // 3. Twice: refused, nothing changes.
  const snap = snapshot(repo);
  const twice = run(golden, '--repo', repo);
  result(twice.status === 2 && twice.stdout.includes(`app.js already has a topic "${SLUG}"`), 'import[twice] the second import is refused', `${twice.status} ${twice.stdout}`);
  result(isDeepStrictEqual(snapshot(repo), snap), 'import[twice] the refused import wrote nothing');

  // 4. A slug colliding with a static topic (the golden export, renamed to game-theory), as a directory.
  const clash = mkdtempSync(join(tmpdir(), 'rh-export-clash-'));
  temps.push(clash);
  for (const [name, content] of exp.files) {
    const target = join(clash, name.replaceAll(SLUG, 'game-theory'));
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, content.replaceAll(SLUG, 'game-theory'));
  }
  const fresh = tempRepo();
  const freshSnap = snapshot(fresh);
  const collide = run(clash, '--repo', fresh);
  result(collide.status === 2 && collide.stdout.includes('app.js already has a topic "game-theory"'), 'import[static] a slug equal to a static topic is refused', `${collide.status} ${collide.stdout}`);
  result(isDeepStrictEqual(snapshot(fresh), freshSnap), 'import[static] the refused import wrote nothing');

  // 5. Controls.
  // 5a. The validator run is real: a lesson the validator rejects imports (exit 1, FAIL printed).
  const broken = mkdtempSync(join(tmpdir(), 'rh-export-broken-'));
  temps.push(broken);
  for (const [name, content] of exp.files) {
    mkdirSync(dirname(join(broken, name)), { recursive: true });
    writeFileSync(join(broken, name), name === `lessons/${SLUG}.js` ? content.replace(/"recap": "[^"]*"/, '"recap": ""') : content);
  }
  const red = run(broken, '--repo', fresh);
  result(red.status === 1 && /recap \("in one sentence"\) is empty/.test(red.stdout) && /FAIL: the validator found problems/.test(red.stdout), 'control[validator] a broken lesson makes the import exit 1 with the validator\'s error', `${red.status}\n${red.stdout.slice(-800)}`);
  // 5b. Anything but exactly the module's entries is refused.
  const extra = mkdtempSync(join(tmpdir(), 'rh-export-extra-'));
  temps.push(extra);
  for (const [name, content] of exp.files) {
    mkdirSync(dirname(join(extra, name)), { recursive: true });
    writeFileSync(join(extra, name), content);
  }
  writeFileSync(join(extra, 'lessons', 'evil.mjs'), 'x');
  const ex = run(extra, '--repo', tempRepo());
  result(ex.status === 2 && ex.stdout.includes('unexpected: lessons/evil.mjs'), 'control[entries] an export with an extra entry is refused', `${ex.status} ${ex.stdout}`);
  // 5c. Without --category/--collection the markers land and are printed as TODOs.
  const plain = tempRepo();
  const p = run(golden, '--repo', plain);
  const plainApp = readFileSync(join(plain, 'app.js'), 'utf8');
  result(p.status === 0 && plainApp.includes("category: 'TODO-category', collections: ['TODO-collection']") && /replace TODO-category/.test(p.stdout), 'import[todo] no --category: markers inserted and printed', `${p.status} ${p.stdout.slice(-600)}`);
} finally {
  for (const dir of temps) rmSync(dir, { recursive: true, force: true });
}

if (failed) {
  console.log(`\n${failed} failure(s)`);
  process.exit(1);
}
console.log('\nimport-module: all checks passed');
