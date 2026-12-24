#!/usr/bin/env node
// Unit tests for progress-merge.js against the SAME literal vectors server/progress_test.go reads
// (tests/fixtures/progress-merge-vectors.json), so the browser's merge and the server's cannot drift.
//   node tests/progress-unit.mjs     — PASS/FAIL per test, exits 1 on any failure
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const sandbox = {};
vm.runInNewContext(readFileSync(join(ROOT, 'progress-merge.js'), 'utf8'), { globalThis: sandbox, window: sandbox });
const { merge, canonical } = sandbox.RHProgressMerge;
const { cases } = JSON.parse(readFileSync(join(ROOT, 'tests', 'fixtures', 'progress-merge-vectors.json'), 'utf8'));

let failed = 0, passed = 0;
function test(name, fn) {
  try { fn(); console.log(`PASS ${name}`); passed += 1; } catch (error) { console.log(`FAIL ${name}: ${error.message}`); failed += 1; }
}

test('unit[progress] vectors load', () => {
  if (cases.length < 9) throw new Error(`only ${cases.length} vectors`);
});
for (const c of cases) {
  test(`unit[progress] ${c.name}`, () => {
    const want = canonical(c.want);
    const ab = canonical(merge(c.a, c.b));
    const ba = canonical(merge(c.b, c.a));
    if (ab !== want) throw new Error(`merge(a,b)\n got ${ab}\nwant ${want}`);
    if (ba !== want) throw new Error(`merge(b,a)\n got ${ba}\nwant ${want}`);
  });
}
test('unit[progress] the merge is a join (idempotent, commutative, associative) over the vectors', () => {
  const docs = cases.flatMap(c => [c.a, c.b]);
  for (const x of docs) {
    if (canonical(merge(x, x)) !== canonical(merge(x, {}))) throw new Error(`not idempotent: ${canonical(x)}`);
    for (const y of docs) {
      if (canonical(merge(x, y)) !== canonical(merge(y, x))) throw new Error('not commutative');
      for (const z of docs) {
        if (canonical(merge(merge(x, y), z)) !== canonical(merge(x, merge(y, z)))) throw new Error('not associative');
      }
    }
  }
});
test('unit[progress] merge never mutates or aliases its inputs', () => {
  const a = { explored: { 'game-theory': 1 }, tutor: { 'game-theory': { checks: { k: { reviewedAt: 1 } } } } };
  const before = canonical(a);
  const out = merge(a, { tutor: { 'game-theory': { checks: { j: { reviewedAt: 2 } } } } });
  out.tutor['game-theory'].checks.k.reviewedAt = 99;
  if (canonical(a) !== before) throw new Error(`input changed: ${canonical(a)}`);
});

console.log(`\n${passed} passed, ${failed} failed, ${passed + failed} total`);
process.exit(failed ? 1 : 0);
