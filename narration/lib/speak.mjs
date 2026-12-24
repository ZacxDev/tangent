// On-page text -> (a) the tokens the player highlights, (b) the text the voice is given, and
// (c) the words QA and alignment compare. ONE normaliser for all three, so a token's spoken form,
// its QA words and its timing can never disagree.
//
//   tokenize(text)    on-page tokens [{ w, charStart, charEnd }]: whitespace-separated chunks that
//                     carry a letter, digit or a spoken symbol (= × ÷ ≈ → + − ½ % $ £ €). A chunk of
//                     pure punctuation ("—", "…") is not a token and is never highlighted.
//   speakToken(w)     the spoken form of one chunk ("$4" -> "four dollars", "31%." -> "thirty-one percent.")
//   spokenText(text)  what the TTS reads: every token spoken, joined by single spaces
//   compareWords(s)   lower-case, accent-free, punctuation-free words ("$4" -> ["four", "dollars"])
//
// Why respell at all: in the 2026-12-12 sample bake voice D read "keep it at $4 or cut to $3" as
// "keep four or or cut" — it dropped "dollars" and doubled "or". Spelling the symbol out removes
// the model's guess. Plain words are left alone; the respelled text is hashed into the clip key.

const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve',
  'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const SCALES = [[1e9, 'billion'], [1e6, 'million'], [1e3, 'thousand']];

/** A non-negative integer in words (American, no "and"): 1102 -> "one thousand one hundred two". */
export function intWords(n) {
  if (!Number.isInteger(n) || n < 0) throw new Error(`intWords: ${n}`);
  if (n < 20) return ONES[n];
  if (n < 100) return TENS[Math.floor(n / 10)] + (n % 10 ? `-${ONES[n % 10]}` : '');
  if (n < 1000) return `${ONES[Math.floor(n / 100)]} hundred${n % 100 ? ` ${intWords(n % 100)}` : ''}`;
  for (const [size, name] of SCALES) {
    if (n >= size) return `${intWords(Math.floor(n / size))} ${name}${n % size ? ` ${intWords(n % size)}` : ''}`;
  }
  throw new Error('unreachable');
}

/** "1,000.25" -> "one thousand point two five". */
export function numberWords(raw) {
  const [int, frac] = raw.replace(/,/g, '').split('.');
  const head = intWords(Number(int || '0'));
  return frac ? `${head} point ${[...frac].map(d => ONES[Number(d)]).join(' ')}` : head;
}

/** 1938 -> "nineteen thirty-eight", 2024 -> "twenty twenty-four", 2005 -> "two thousand five". */
export function yearWords(y) {
  const hi = Math.floor(y / 100);
  const lo = y % 100;
  if (y >= 2000 && y < 2010) return intWords(y);
  if (lo === 0) return `${intWords(hi)} hundred`;
  return `${intWords(hi)} ${lo < 10 ? `oh ${ONES[lo]}` : intWords(lo)}`;
}

const ORDINAL_FIX = { one: 'first', two: 'second', three: 'third', five: 'fifth', eight: 'eighth', nine: 'ninth', twelve: 'twelfth' };
function ordinalWords(n) {
  const words = intWords(n).split(/([ -])/);
  const last = words.pop();
  const ord = ORDINAL_FIX[last] || (last.endsWith('y') ? `${last.slice(0, -1)}ieth` : `${last}th`);
  return [...words, ord].join('');
}

const CURRENCY = { $: ['dollar', 'dollars', 'cent', 'cents'], '£': ['pound', 'pounds', 'penny', 'pence'], '€': ['euro', 'euros', 'cent', 'cents'] };
const SIGN = { '+': 'plus ', '−': 'minus ', '-': 'minus ' };
const SYMBOL = { '=': 'equals', '×': 'times', '÷': 'divided by', '≈': 'is about', '→': 'to', '+': 'plus', '−': 'minus', '½': 'a half', '–': 'to' };
// Letter sequences the voice should not guess at (whole core only).
const WORDS = { NREM: 'non-REM', WHO: 'W.H.O.', US: 'U.S.', CE: 'C.E.' };
const WORD_RE = new RegExp(`^(${Object.keys(WORDS).join('|')})([’']s|-.*)?$`);

const LEAD = /^[“"‘'(\[]+/;
const TRAIL = /[”"’'),.;:!?…\]]+$/;

function money(sign, cur, int, frac) {
  const [one, many, subOne, subMany] = CURRENCY[cur];
  const n = Number(int.replace(/,/g, ''));
  let out = `${SIGN[sign] || ''}${intWords(n)} ${n === 1 ? one : many}`;
  if (frac && Number(frac)) {
    const c = Number(frac.padEnd(2, '0').slice(0, 2));
    out += ` and ${intWords(c)} ${c === 1 ? subOne : subMany}`;
  }
  return out;
}

/** The spoken form of a chunk's core (no surrounding punctuation). */
function speakCore(core) {
  let m;
  if ((m = WORD_RE.exec(core))) return `${WORDS[m[1]]}${m[2] ? (m[2][0] === '-' ? ` ${speakCore(m[2].slice(1))}` : m[2]) : ''}`;
  if (SYMBOL[core]) return SYMBOL[core];
  if ((m = /^([+−-])?([$£€])(\d[\d,]*)(?:\.(\d+))?$/.exec(core))) return money(m[1], m[2], m[3], m[4]);
  if ((m = /^([+−-])?(\d[\d,]*(?:\.\d+)?)%$/.exec(core))) return `${SIGN[m[1]] || ''}${numberWords(m[2])} percent`;
  if ((m = /^(\d[\d,]*(?:\.\d+)?)×$/.exec(core))) return `${numberWords(m[1])} times`;
  if ((m = /^(\d{2})(\d0)s$/.exec(core))) return `${yearWords(Number(m[1] + m[2])).replace(/y$/, 'ie')}s`;
  if ((m = /^(\d0)s$/.exec(core))) return `${intWords(Number(m[1])).replace(/y$/, 'ie')}s`;
  if ((m = /^(\d+)(st|nd|rd|th)$/.exec(core))) return ordinalWords(Number(m[1]));
  if ((m = /^(\d{1,2}):(\d{2})$/.exec(core))) return `${intWords(Number(m[1]))} ${m[2] === '00' ? "o'clock" : Number(m[2]) < 10 ? `oh ${ONES[Number(m[2])]}` : intWords(Number(m[2]))}`;
  if ((m = /^(\d+)°C$/.exec(core))) return `${numberWords(m[1])} degrees Celsius`;
  if (/^(1[1-9]|20)\d\d$/.test(core)) return yearWords(Number(core));
  if ((m = /^([+−-])?(\d[\d,]*(?:\.\d+)?)$/.exec(core)) && /^\d{1,3}(,\d{3})*(\.\d+)?$|^\d+(\.\d+)?$/.test(m[2])) return `${SIGN[m[1]] || ''}${numberWords(m[2])}`;
  if (core === '50/50') return 'fifty-fifty';
  if ((m = /^([A-Za-z]+)\/([A-Za-z]+)$/.exec(core))) return `${m[1]} or ${m[2]}`;
  if ((m = /^([A-Z]+)(\d+)$/.exec(core))) return `${m[1]} ${numberWords(m[2])}`;
  if ((m = /^(\d[\d,.]*)–(\d[\d,.]*)$/.exec(core))) return `${speakCore(m[1])} to ${speakCore(m[2])}`;
  if (core.includes('–')) return core.split('–').map(speakCore).join('-');
  if (/\d/.test(core) && core.includes('-')) return core.split('-').map(part => (part ? speakCore(part) : part)).join(' ');
  if (core.length > 1 && /½$/.test(core)) return `${speakCore(core.slice(0, -1))} and a half`;
  return core;
}

/** The spoken form of one whitespace chunk, its surrounding punctuation kept (prosody). */
export function speakToken(chunk) {
  const lead = (LEAD.exec(chunk) || [''])[0];
  const rest = chunk.slice(lead.length);
  // A trailing "." belongs to the number in "0.5" but not in "3." — TRAIL only takes it at the end.
  const trail = (TRAIL.exec(rest) || [''])[0];
  const core = rest.slice(0, rest.length - trail.length);
  if (!core) return chunk;
  return `${lead}${speakCore(core)}${trail}`;
}

const SPOKEN_SYMBOL = /[=×÷≈→+−½%$£€]/;
/** On-page tokens with their character spans in `text`. */
export function tokenize(text) {
  const out = [];
  for (const m of String(text).matchAll(/\S+/g)) {
    if (!/[\p{L}\p{N}]/u.test(m[0]) && !SPOKEN_SYMBOL.test(m[0])) continue;
    out.push({ w: m[0], charStart: m.index, charEnd: m.index + m[0].length });
  }
  return out;
}

/** What the voice reads for an on-page text. */
export function spokenText(text) {
  return tokenize(text).map(t => speakToken(t.w)).join(' ');
}

// British and American spellings of one spoken word compare equal (applied to BOTH sides, so it can only
// merge spellings, never make two different-sounding words match): localised/localized, licence/license.
const SPELLING = [[/practis(e|es|ed|ing)$/, 'practic$1'], [/is(e|es|ed|ing|ation|ations|er|ers)$/, 'iz$1'], [/yse(s|d)?$/, 'yze$1'], [/our(s|ed|ing|ite|ites)?$/, 'or$1'],
  [/^(licen|defen|offen|preten)ce(s|d)?$/, '$1se$2'], [/^(cent|met|theat|lit|fib)re(s|d)?$/, '$1er$2'], [/ll(ed|ing)$/, 'l$1'], [/^programme(s)?$/, 'program$1']];
const SPELLING_MIN = 6; // "four", "your", "rise", "wise" are left alone
function spelling(w) {
  return w.length < SPELLING_MIN ? w : SPELLING.reduce((x, [re, to]) => x.replace(re, to), w);
}

/** Comparison words of an already-spoken string or of raw text (ASR output goes through speakToken too). */
export function compareWords(text) {
  const out = [];
  for (const chunk of String(text).split(/\s+/).filter(Boolean)) {
    const spoken = speakToken(chunk);
    // Any non-letter glyph BETWEEN two letters is an apostrophe ("Ben’s", whisper's mojibake "Ben†s"),
    // except the hyphen and slash, which separate words, and the period of "U.S.".
    const plain = spoken.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
      .replace(/(?<=[a-z])[^a-z0-9\s\-/.,;:!?()"“”]+(?=[a-z])/g, '');
    for (const w of plain.split(/[^a-z0-9]+/)) {
      if (!w) continue;
      if (!/\d/.test(w)) { out.push(spelling(w)); continue; }
      // A word with digits: speak it once, then turn any digit run still left into words. NO recursion:
      // numberWords never emits a digit. (It used to recurse on compareWords(speakCore(w)), and a token
      // speakCore leaves alone — whisper's "3pm", "11pm" — recursed until the stack overflowed: batch 8, 2026-12-13.)
      const said = speakCore(w).replace(/\d+(\.\d+)?/g, d => ` ${numberWords(d)} `).toLowerCase();
      out.push(...said.split(/[^a-z]+/).filter(Boolean).map(spelling));
    }
  }
  return out.flatMap(w => w.split(' '));
}

/** Per on-page token: its comparison words (what alignment matches ASR words against). */
export function tokenCompareWords(text) {
  return tokenize(text).map(t => ({ ...t, cw: compareWords(speakToken(t.w)) }));
}
