#!/usr/bin/env node
// Unit tests for the glossary / term-marker / dig-deeper-trail rules in lib/lesson-validator.mjs
// (depthProblems). Each case breaks ONE thing in an otherwise valid fixture and expects exactly one
// problem carrying that rule's own message, so a case cannot pass on another rule's error; the first
// case is the positive control (the fixture itself is clean). Plain node, no deps.
//
//   node tests/depth-validator-unit.mjs
import { depthProblems } from '../lib/lesson-validator.mjs';

const src = { label: 'A source', url: 'https://example.org/a' };
const trail = (id, extra = {}) => ({ id, q: 'Where did it come from?', a: 'From somewhere. Two short sentences.', sources: [src], ...extra });
const mc = () => ({ prompt: 'Which?', options: [{ text: 'A', correct: true, feedback: 'Yes.' }, { text: 'B', misconception: 'm', feedback: 'No.' }, { text: 'C', misconception: 'm', feedback: 'No.' }] });

function fixture() {
  return {
    title: 'T', minutes: 1,
    scenario: { name: 'S', setup: 'A setup that mentions [[ochre]].' },
    interactives: {
      kit: { type: 'sorter', prompt: 'Sort.', observe: 'See.', buckets: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }], items: [{ id: 'i1', text: 'Animal [[sinew]] lashing', bucket: 'a', why: 'It binds.' }] },
    },
    glossary: {
      sinew: { term: 'Sinew', def: 'Tough tendon fibre.', source: src },
      ochre: { term: 'Ochre', def: 'Iron-rich earth pigment.', source: src },
      levallois: { term: 'Levallois', def: 'A prepared-core method.', source: src },
    },
    concepts: [{
      id: 'c1', title: 'Idea', takeaway: 'Take away.', hook: 'Hook.',
      explain: ['**[[Levallois|levallois]]** knappers plan ahead.'],
      example: { title: 'Ex', steps: [{ text: 'One.' }, { text: 'Two.' }] },
      check: mc(), retry: mc(),
      trails: [trail('t-one'), trail('t-two')],
    }],
    transfer: { intro: 'New.', check: mc(), retry: mc() },
    recap: 'Recap.',
  };
}

const cases = [
  ['positive control: the fixture is clean', () => {}, null],
  ['marker resolves to a glossary entry', l => { l.concepts[0].hook = 'A [[mystery]] word.'; }, 'glossary key "mystery" does not exist'],
  ['no unused glossary entries', l => { l.glossary.spare = { term: 'Spare', def: 'Unused.', source: src }; }, 'unused glossary entry'],
  ['definition word cap (40)', l => { l.glossary.sinew.def = Array(41).fill('word').join(' '); }, 'def is 41 words (cap 40)'],
  ['definition at the cap is fine (40)', l => { l.glossary.sinew.def = Array(40).fill('word').join(' '); }, null],
  ['glossary entry needs an http(s) source', l => { l.glossary.ochre.source = { label: 'x', url: 'ftp://example.org' }; }, 'needs one source { label, url } with an http(s) url'],
  ['glossary entry needs a source at all', l => { delete l.glossary.ochre.source; }, 'needs one source { label, url } with an http(s) url'],
  ['trail answer needs >= 1 source', l => { l.concepts[0].trails[0].sources = []; }, 'needs 1–2 sources'],
  ['trail source needs an http(s) url', l => { l.concepts[0].trails[1].sources = [{ label: 'x', url: 'example.org/no-scheme' }]; }, 'source needs a label and an http(s) url'],
  ['trails: at least 2 when present', l => { l.concepts[0].trails = [trail('t-one')]; }, 'needs 2–4 trails when present (has 1)'],
  ['trails: at most 4', l => { l.concepts[0].trails = ['a', 'b', 'c', 'd', 'e'].map(id => trail(`t-${id}`)); }, 'needs 2–4 trails when present (has 5)'],
  ['trail answer word cap (80)', l => { l.concepts[0].trails[0].a = Array(81).fill('word').join(' '); }, 'answer is 81 words (cap 80)'],
  ['trail ids unique', l => { l.concepts[0].trails[1].id = 't-one'; }, 'duplicate trail id "t-one"'],
  ['no marker inside an MC option', l => { l.concepts[0].check.options[1].text = 'Red [[ochre]]'; }, 'term marker not allowed here'],
  ['no marker in a takeaway (recap screen)', l => { l.concepts[0].takeaway = 'Red [[ochre]].'; }, 'term marker not allowed here'],
  ['no marker in a trail answer', l => { l.concepts[0].trails[0].a = 'Red [[ochre]] again.'; }, 'term marker not allowed here'],
  ['malformed marker is caught', l => { l.concepts[0].hook = 'An [[unclosed marker.'; }, 'malformed term marker'],
  ['display text the default key cannot express needs an explicit key', l => { l.concepts[0].hook = 'The [[prisoner’s dilemma]].'; }, 'needs an explicit key'],
];

let failed = 0;
for (const [name, mutate, want] of cases) {
  const lesson = fixture();
  mutate(lesson);
  const problems = depthProblems('fx', lesson).map(([at, message]) => `${at}: ${message}`);
  const ok = want == null ? problems.length === 0 : problems.length === 1 && problems[0].includes(want);
  if (!ok) failed += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'} depth[${name}]${ok ? '' : `: expected ${want == null ? 'no problems' : `exactly one problem containing "${want}"`}, got ${JSON.stringify(problems)}`}`);
}
console.log(`\n${cases.length - failed} passed, ${failed} failed, ${cases.length} total`);
process.exit(failed ? 1 : 0);
