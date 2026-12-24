// QA scoring and word alignment of one clip's ASR words against its on-page text. Pure.
//
//   score(text, asrWords)  how much of the line the voice demonstrably SAID:
//                          { rate, matched, total, dropped: [content words missing with nothing heard in
//                            their place], repeated: [heard words that repeat their neighbour],
//                            diffs: [[op, refWords, heardWords]] }
//   passes(score)          rate >= MIN_RATE, nothing dropped, nothing repeated
//   verdict(text, unprompted, prompted?)  passes(), or — when ONLY substitutions failed it — a prompted
//                          re-decode reaching MIN_RATE (homophones / spellings / names)
//   align(text, asrWords, duration)
//                          one timing per ON-PAGE token (tokenize): { w, start, end, charStart, charEnd }.
//                          Like the bake runner's caption aligner: an LCS pairs the line's comparison
//                          words with the heard ones; ASR supplies TIMING ONLY (the word shown is the
//                          page's); a token nothing was matched to takes the span between its matched
//                          neighbours, split by character count. Times are then made monotonic and
//                          clamped into [0, duration].
import { compareWords, tokenCompareWords } from './speak.mjs';

export const MIN_RATE = 0.97;
const STOP = new Set(('a an the and or but of to in on at by for from with as is are was were be been it its this that these ' +
  'those he she they we you i his her their our your my me him them us so if then than not no do does did has have had ' +
  'will would can could just also very too s').split(' '));

/** ASR words -> comparison words, each with a time span (a word that expands, "$4", splits its span). */
function heard(asrWords) {
  // Whisper sometimes emits a clitic as its own word ("Ben" + "'s"), and splits numbers into tokens
  // ("$1" + ",050", "1" + ".2", "90" + "%"): glue them back on, or "$1,050" reads as "one dollar" + junk.
  const asr = [];
  for (const a of asrWords) {
    const glue = asr.length && (/^['’]/.test(a.w) || (/\d$/.test(asr.at(-1).w) && /^([,.]\d|%)/.test(a.w)));
    if (glue) asr[asr.length - 1] = { ...asr.at(-1), w: asr.at(-1).w + a.w, end: a.end };
    else asr.push(a);
  }
  const out = [];
  for (const a of asr) {
    const cw = compareWords(a.w);
    cw.forEach((w, i) => {
      const d = (a.end - a.start) / cw.length;
      out.push({ w, start: a.start + d * i, end: a.start + d * (i + 1) });
    });
  }
  return out;
}

/** LCS pairing of A (strings) with B (strings): pair[i] = j or -1. */
function lcsPairs(A, B) {
  const L = Array.from({ length: A.length + 1 }, () => new Int32Array(B.length + 1));
  for (let i = A.length - 1; i >= 0; i--) for (let j = B.length - 1; j >= 0; j--) L[i][j] = A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const pair = new Array(A.length).fill(-1);
  for (let i = 0, j = 0; i < A.length && j < B.length;) {
    if (A[i] === B[j]) { pair[i] = j; i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) i++; else j++;
  }
  return pair;
}

export function score(text, asr) {
  const ref = tokenCompareWords(text).flatMap(t => t.cw);
  const hyp = heard(asr).map(h => h.w);
  const pair = lcsPairs(ref, hyp);
  const matched = pair.filter(p => p >= 0).length;
  const diffs = [];
  const dropped = [];
  const repeated = [];
  // Walk the gaps between consecutive matches.
  let pi = -1, pj = -1;
  const anchors = pair.map((j, i) => [i, j]).filter(([, j]) => j >= 0).concat([[ref.length, hyp.length]]);
  for (const [i, j] of anchors) {
    const R = ref.slice(pi + 1, i), H = hyp.slice(pj + 1, j);
    if (R.length || H.length) {
      diffs.push([R.length && H.length ? 'replace' : R.length ? 'delete' : 'insert', R.join(' '), H.join(' ')]);
      if (!H.length) dropped.push(...R.filter(w => !STOP.has(w)));
      if (!R.length) {
        // "or or": an inserted word equal to the word heard just before or just after it.
        const before = hyp[pj], after = hyp[j];
        if (H.some(w => w === before || w === after)) repeated.push(H.join(' '));
      }
    }
    pi = i; pj = j;
  }
  return { rate: ref.length ? matched / ref.length : 0, matched, total: ref.length, dropped, repeated, diffs };
}

export const passes = s => s.rate >= MIN_RATE && !s.dropped.length && !s.repeated.length;

/** Only substitutions stand between this clip and a pass: a prompted second opinion may settle them. */
export const onlySubstitutions = s => !passes(s) && !s.dropped.length && !s.repeated.length && s.diffs.every(([op]) => op === 'replace');

/**
 * The verdict with a prompted second opinion. The UNPROMPTED transcript alone decides dropped and repeated
 * words (the voice's failure signatures — a prompt could hallucinate the missing word back in); the
 * prompted one may only raise the match rate, i.e. settle what the unprompted decoder misheard.
 */
export function verdict(text, unprompted, prompted = null) {
  const u = score(text, unprompted);
  if (passes(u) || !prompted || !onlySubstitutions(u)) return { ...u, pass: passes(u), by: 'unprompted' };
  const p = score(text, prompted);
  const pass = p.rate >= MIN_RATE;
  return { ...u, pass, by: pass ? 'prompted second opinion' : 'unprompted', promptedRate: p.rate, promptedDiffs: p.diffs };
}

export function align(text, asr, duration) {
  const tokens = tokenCompareWords(text);
  const flat = tokens.flatMap((t, ti) => t.cw.map(w => ({ w, ti })));
  const H = heard(asr);
  const pair = lcsPairs(flat.map(f => f.w), H.map(h => h.w));
  const times = tokens.map(() => null);
  flat.forEach((f, k) => {
    if (pair[k] < 0) return;
    const h = H[pair[k]];
    const t = times[f.ti];
    times[f.ti] = t ? { start: Math.min(t.start, h.start), end: Math.max(t.end, h.end), j0: Math.min(t.j0, pair[k]), j1: Math.max(t.j1, pair[k]) } : { start: h.start, end: h.end, j0: pair[k], j1: pair[k] };
  });
  for (let i = 0; i < tokens.length;) {
    if (times[i]) { i++; continue; }
    let k = i; while (k < tokens.length && !times[k]) k++;
    const prev = i > 0 ? times[i - 1] : null, next = k < tokens.length ? times[k] : null;
    const between = H.slice(prev ? prev.j1 + 1 : 0, next ? next.j0 : H.length);
    const t0 = between.length ? between[0].start : prev ? prev.end : (H[0]?.start ?? 0);
    const t1 = between.length ? between.at(-1).end : next ? next.start : (H.at(-1)?.end ?? duration);
    const chars = tokens.slice(i, k).reduce((s, t) => s + t.w.length, 0) || 1;
    let at = t0;
    for (let m = i; m < k; m++) { const d = (Math.max(t1, t0) - t0) * tokens[m].w.length / chars; times[m] = { start: at, end: at + d, j0: prev ? prev.j1 : -1, j1: prev ? prev.j1 : -1 }; at += d; }
    i = k;
  }
  const r3 = x => Math.round(x * 1000) / 1000;
  let last = 0;
  return tokens.map((t, i) => {
    const start = Math.min(duration, Math.max(last, times[i].start));
    const end = Math.min(duration, Math.max(start, times[i].end));
    last = start;
    return { w: t.w, start: r3(start), end: r3(end), charStart: t.charStart, charEnd: t.charEnd };
  });
}
