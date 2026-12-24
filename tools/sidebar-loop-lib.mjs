// Pure functions behind tools/sidebar-loop.mjs: session-id derivation, question classification,
// tangent threading, lesson cross-reference and proposal building. No I/O beyond what the caller
// passes in, so tests/sidebar-loop-unit.mjs can pin every rule with literal expectations.
import { createHash } from 'node:crypto';
import vm from 'node:vm';

// ── Session ids (mirror of server/opencode.go) ───────────────────────────────────────────────
// sessionIDFor(slug): the pre-accounts per-topic thread, owned by LEGACY_THREADS_USER (hub.sid).
// userSessionID(user, slug): every other user's thread.
function rhHash(preimage) {
  return 'ses_rh' + createHash('sha256').update(preimage).digest('hex').slice(0, 24);
}
export function sessionIDFor(slug) { return rhHash('rabbit-hole:' + slug); }
export function userSessionID(user, slug) { return rhHash('rabbit-hole:' + user + ':' + slug); }

// The id the hub uses for (user, slug) — hub.sid: the legacy owner keeps the per-topic id.
export function hubSessionID(user, slug, legacyOwner) {
  if (legacyOwner && user === legacyOwner) return sessionIDFor(slug);
  return userSessionID(user, slug);
}

// session id -> { owner: 'legacy' | user uuid, slug } for every slug × (legacy + each user).
export function buildSessionIndex(slugs, { legacyOwner = '', users = [] } = {}) {
  const index = new Map();
  for (const slug of slugs) {
    index.set(sessionIDFor(slug), { owner: 'legacy', slug });
    for (const user of users) {
      if (legacyOwner && user === legacyOwner) continue; // hub.sid gives the legacy owner the legacy id
      index.set(userSessionID(user, slug), { owner: user, slug });
    }
  }
  return index;
}

// Topic slugs registered in app.js `topics` (`{ slug: '<slug>', … }` entries).
export function slugsFromAppJs(source) {
  return [...new Set([...source.matchAll(/\{\s*slug:\s*'([a-z0-9-]+)'/g)].map(m => m[1]))];
}

// ── Classification ───────────────────────────────────────────────────────────────────────────
export const KINDS = ['define', 'tangent', 'simplify', 'research', 'other'];

const SIMPLIFY_RE = /\b(eli5|explain (it |this |that )?(like i'?m|to me like|in simple|in simpler|in plain|more simply|simply)|simple terms|simpler|plain (english|words|language)|dumb (it |this )?down|i don'?t (get|understand)|confus(ed|ing)|too (dense|complicated|complex)|what does (this|that) (even )?mean|what do you mean|break (it|this) down)\b/;
const RESEARCH_RE = /\b(look ?up|recent|latest|new(est)? (research|studies|study|findings|work)|current (research|state|science|evidence|estimate)|find (me )?(new|recent|real|a|some|studies|research|papers|sources)|research(es)? (on|in|about)|reser?ach|progress in|state of the (art|field)|papers? on|studies (on|about))\b/;
// Openers of follow-on curiosity. Checked AFTER define so "what is X" is not caught by "what".
const TANGENT_RE = /^(where|which|how|why|when|who (made|invented|discovered|used|came)|what about|what other|what else|what (kinds?|types?|sorts?) of|what materials|what happened|what(?:'?s| is| are| was)? the (difference|connection|link|relationship|origin|history)|what (did|do|does|were|was|are) (they|people|we|those|these)|examples?\b|any examples|give (me )?(an? )?examples?|tell me more|more (about|on)|and (what|how|why|where|who)|were there|was there|did (they|people|anyone)|do (they|people)|is there|are there|can (you|they|we)|could (they|we)|so (what|how|why|where))/;

const DEFINE_LEAD_RE = /^(?:what(?:'|’)?s|what is|what are|what was|what were|whats|wats|wat is|define|definition of|meaning of|who (?:was|is|were))\s+(.+)$/;
const DEFINE_MEAN_RE = /^what (?:does|do|did) (.+?) mean$/;
const INTERROGATIVE_RE = /^(where|which|how|why|when|who|what|is|are|was|were|do|does|did|can|could|should|would|will|and|so|but)\b/;
// A "term" that is really a pronoun/deictic or an abstract follow-up is not a glossary term.
const NOT_A_TERM_RE = /^(it|this|that|these|those|they|them|he|she|there|here|(the )?(point|purpose|reason|difference|deal|idea|catch|takeaway|answer|evidence)|happening|going on|(the )?difference between .*|(the )?(best|worst|most|least) .*|(an? |the )?example)$/;
const MAX_TERM_WORDS = 5;

// Lowercased, curly quotes straightened, whitespace collapsed, trailing ?.! stripped.
export function normalizeQuestion(q) {
  return String(q || '')
    .replace(/[‘’]/g, "'").replace(/[“”]/g, '"')
    .replace(/\s+/g, ' ').trim().toLowerCase()
    .replace(/[?.!]+$/, '').trim();
}

// A leading quotation of lesson text: `"Ochre-loaded plant resin" - whats ochre?` or
// `'X' — what's Y`. Returns { quote, rest } (rest = the question after the quote) or null.
export function splitLeadingQuote(question) {
  const s = String(question || '').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').trim();
  const m = s.match(/^(["'])(.{2,200}?)\1\s*[-–—:,]?\s*(.*)$/s);
  if (!m) return null;
  return { quote: m[2].trim(), rest: m[3].trim() };
}

function cleanTerm(raw) {
  let t = raw.trim()
    .replace(/^["']+|["']+$/g, '')
    .replace(/^(an?|the)\s+/, '')
    .replace(/\s+(exactly|again|here|there|anyway|though|then|now|mean|means|in this (context|lesson)|actually)$/, '')
    .replace(/[?.!,;:]+$/, '')
    .replace(/^["']+|["']+$/g, '')
    .trim();
  return t;
}

function termOrNull(raw) {
  const t = cleanTerm(raw);
  if (!t || NOT_A_TERM_RE.test(t)) return null;
  if (t.split(/\s+/).length > MAX_TERM_WORDS) return null;
  if (/[?]/.test(t)) return null;
  return t;
}

// classify(question) -> { kind, term?, quote? }. Deterministic; order of rules is the contract:
// simplify > research > define > tangent > other. A leading quotation is lifted out first and
// the remainder classified (with `quote` kept for the old-text check).
export function classify(question) {
  const split = splitLeadingQuote(question);
  const quote = split ? split.quote : undefined;
  const q = normalizeQuestion(split && split.rest ? split.rest : question);
  const withQuote = r => (quote ? { ...r, quote } : r);
  if (!q) return withQuote({ kind: 'other' });

  if (SIMPLIFY_RE.test(q)) return withQuote({ kind: 'simplify' });
  if (RESEARCH_RE.test(q)) return withQuote({ kind: 'research' });

  let m = q.match(DEFINE_MEAN_RE);
  if (m) {
    const term = termOrNull(m[1]);
    if (term) return withQuote({ kind: 'define', term });
    return withQuote({ kind: 'simplify' }); // "what does this mean"
  }
  m = q.match(DEFINE_LEAD_RE);
  if (m && !/^(about|other|else)\b/.test(m[1])) {
    const term = termOrNull(m[1]);
    if (term) return withQuote({ kind: 'define', term });
  }
  if (TANGENT_RE.test(q)) return withQuote({ kind: 'tangent' });
  // Bare "X?" — a short noun phrase with no interrogative opener.
  const raw = String(split && split.rest ? split.rest : question).trim();
  if (/\?\s*$/.test(raw) && !INTERROGATIVE_RE.test(q)) {
    const term = termOrNull(q);
    if (term && term.split(/\s+/).length <= 4) return withQuote({ kind: 'define', term });
  }
  // A bare quotation with nothing after it ("'Ochre-loaded plant resin'") asks what the quote means.
  if (quote && !(split && split.rest)) return { kind: 'define', term: cleanTerm(quote.toLowerCase()), quote };
  return withQuote({ kind: 'other' });
}

// ── Tangent threads ──────────────────────────────────────────────────────────────────────────
// Consecutive tangents in one session form a thread; the run breaks on any non-tangent question,
// a different screen (stepLabel) or a gap longer than maxGapMs. The non-tangent question just
// before the run (e.g. the `define` it grew out of) is kept as the thread's context.
export function threadTangents(questions, { maxGapMs = 30 * 60 * 1000 } = {}) {
  const threads = [];
  const bySession = new Map();
  for (const q of questions) {
    if (!bySession.has(q.sessionId)) bySession.set(q.sessionId, []);
    bySession.get(q.sessionId).push(q);
  }
  for (const list of bySession.values()) {
    list.sort((a, b) => a.seq - b.seq);
    let cur = null;
    let prev = null;
    for (const q of list) {
      const continues = cur && q.kind === 'tangent' && prev && prev.kind === 'tangent'
        && q.stepLabel === prev.stepLabel && q.time - prev.time <= maxGapMs;
      if (q.kind === 'tangent') {
        if (continues) cur.questions.push(q);
        else {
          cur = { sessionId: q.sessionId, slug: q.slug, stepLabel: q.stepLabel, root: q, context: prev && prev.kind !== 'tangent' ? prev : null, questions: [q] };
          threads.push(cur);
        }
      } else cur = null;
      prev = q;
    }
  }
  return threads;
}

// The candidate trail question: the root, re-capitalised; when the root leans on a pronoun and the
// thread grew out of a define, the defined term is prefixed so the question stands on its own.
export function trailQuestion(thread) {
  const root = String(thread.root.question).trim().replace(/\s+/g, ' ');
  let text = root.replace(/[?.!]*$/, '');
  if (/\b(it|they|them|this|that|those|these)\b/i.test(text) && thread.context && thread.context.term) {
    text = `${thread.context.term}: ${text}`;
  }
  return text.charAt(0).toUpperCase() + text.slice(1) + '?';
}

// ── Lesson cross-reference ───────────────────────────────────────────────────────────────────
const SKIP_KEYS = new Set(['id', 'type', 'url', 'bucket', 'icon', 'image', 'src', 'href', 'correct']);

// Evaluate a lessons/<slug>.js source in a sandbox; returns { lesson, window }.
export function loadLessonSource(source, slug) {
  const window = { lessonData: {} };
  vm.runInNewContext(source, { window, globalThis: window });
  return { lesson: window.lessonData[slug] || null, window };
}

// Every prose string in the lesson with a readable location: { path: "<conceptId>.explain[0]",
// where: concept id (or top-level key), concept: concept id or null }. An interactive's strings
// belong to the concept whose `activity.id` names it.
export function lessonStrings(lesson) {
  const out = [];
  const conceptOf = new Map();
  for (const c of (lesson && Array.isArray(lesson.concepts) ? lesson.concepts : [])) {
    const a = c && c.activity;
    const aid = typeof a === 'string' ? a : a && a.id;
    if (aid) conceptOf.set(aid, c.id);
  }
  const ids = new Set((lesson && Array.isArray(lesson.concepts) ? lesson.concepts : []).map(c => c && c.id));
  const walk = (value, path, where) => {
    if (typeof value === 'string') { out.push({ path, where, concept: ids.has(where) ? where : null, text: value }); return; }
    if (Array.isArray(value)) { value.forEach((v, i) => walk(v, `${path}[${i}]`, where)); return; }
    if (value && typeof value === 'object') {
      for (const [k, v] of Object.entries(value)) {
        if (SKIP_KEYS.has(k) || /^glossary$/i.test(k)) continue;
        walk(v, path ? `${path}.${k}` : k, where);
      }
    }
  };
  if (!lesson) return out;
  for (const [k, v] of Object.entries(lesson)) {
    if (k === 'concepts' && Array.isArray(v)) {
      v.forEach((c, i) => {
        for (const [ck, cv] of Object.entries(c || {})) {
          if (SKIP_KEYS.has(ck) || /^glossary$/i.test(ck)) continue;
          walk(cv, `${c.id || `concept${i}`}.${ck}`, c.id || `concept${i}`);
        }
      });
    } else if (k === 'interactives' && v && typeof v === 'object' && !Array.isArray(v)) {
      for (const [iid, iv] of Object.entries(v)) walk(iv, `interactives.${iid}`, conceptOf.get(iid) || 'interactives');
    } else if (!SKIP_KEYS.has(k) && !/^glossary$/i.test(k)) walk(v, k, k);
  }
  return out;
}

// Text for substring checks: markdown emphasis dropped, quotes/dashes straightened, lowercased.
export function flatten(text) {
  return String(text || '')
    .replace(/\*+/g, '').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/[–—]/g, '-')
    .replace(/\s+/g, ' ').trim().toLowerCase();
}

function escapeRe(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }

// Regex for a term as a whole word, allowing a plural on either side ("gum" ~ "gums").
export function termRegex(term) {
  let base = flatten(term);
  if (base.length > 3 && /[^s]s$/.test(base)) base = base.slice(0, -1);
  return new RegExp(`(^|[^a-z0-9])${escapeRe(base)}(s|es)?(?![a-z0-9])`, 'i');
}

// Concept ids whose strings use the term (interactives attributed via activity.id).
export function findTermConcepts(strings, term) {
  const re = termRegex(term);
  return strings.filter(s => s.concept && re.test(flatten(s.text))).map(s => s.concept);
}

// Where a term appears in the lesson: [{ path, where }] (all hits).
export function findTerm(strings, term) {
  const re = termRegex(term);
  return strings.filter(s => re.test(flatten(s.text))).map(({ path, where }) => ({ path, where }));
}

function termsOfGlossary(value) {
  const terms = [];
  const add = t => { if (typeof t === 'string' && t.trim()) terms.push(t.trim()); };
  if (Array.isArray(value)) {
    for (const item of value) {
      if (typeof item === 'string') add(item);
      else if (item && typeof item === 'object') {
        add(item.term ?? item.word ?? item.name ?? item.title ?? item.label);
        for (const a of item.aliases || item.alias || item.forms || []) add(a);
        if (typeof item.alias === 'string') add(item.alias);
      }
    }
  } else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      add(k);
      if (v && typeof v === 'object') for (const a of [].concat(v.aliases || [])) add(a);
    }
  }
  return terms;
}

// Glossary terms already defined for the topic, wherever a `glossary` key appears in the lesson
// (top level or per concept), plus any window.<…glossary…>[slug]. The glossary schema is not
// merged yet, so this is deliberately generic; no glossary anywhere = [].
export function existingGlossaryTerms(lesson, windowObj, slug) {
  const terms = [];
  const walk = value => {
    if (Array.isArray(value)) { value.forEach(walk); return; }
    if (value && typeof value === 'object') {
      for (const [k, v] of Object.entries(value)) {
        if (/^glossary$/i.test(k)) terms.push(...termsOfGlossary(v));
        else walk(v);
      }
    }
  };
  walk(lesson);
  for (const [k, v] of Object.entries(windowObj || {})) {
    if (/glossary/i.test(k) && v && typeof v === 'object' && v[slug]) terms.push(...termsOfGlossary(v[slug]));
  }
  return [...new Set(terms.map(t => flatten(t)))];
}

export function glossaryHas(glossaryTerms, term) {
  // Same word count + whole-word match (plural-tolerant): "gum" ~ "gums", but "gum" !~ "plant gum".
  const f = flatten(term);
  const re = termRegex(term);
  return glossaryTerms.some(t => t === f || (re.test(t) && t.split(' ').length === f.split(' ').length));
}

const STOPWORDS = new Set('about after again also another around because been came come example examples thing things kind kinds before being beyond between both could does doing done each even every from have here into just like made make many more most much must only other over same should since some such than that their them then there these they this those through used uses using very were what when where which while whom whose will with would your'.split(' '));

// Content words of a text (≥4 letters, not a stopword), lowercased, plural "s" dropped.
export function contentWords(text) {
  return [...new Set(flatten(text).split(/[^a-z]+/).filter(w => w.length >= 4 && !STOPWORDS.has(w)).map(w => (/[^s]s$/.test(w) ? w.slice(0, -1) : w)))];
}

// The concept(s) whose CURRENT text shares the most content words with the given texts — the
// screen a question was asked on (stepLabel "Idea N") can drift when a lesson is rewritten.
// Returns [{ concept, words }] sorted by number of shared words, top ties only; [] if none.
export function conceptsByWording(strings, texts) {
  const words = [...new Set(texts.flatMap(contentWords))];
  const byConcept = new Map();
  for (const s of strings) {
    if (!s.concept) continue; // concept-scoped strings only
    const flat = flatten(s.text);
    for (const w of words) {
      if (termRegex(w).test(flat)) {
        if (!byConcept.has(s.concept)) byConcept.set(s.concept, new Set());
        byConcept.get(s.concept).add(w);
      }
    }
  }
  // A word every concept uses ("tool" in a lesson on tools) says nothing about WHICH concept:
  // drop words found in more than half of the lesson's concepts.
  const nConcepts = new Set(strings.filter(s => s.concept).map(s => s.concept)).size;
  if (nConcepts >= 2) {
    const spread = new Map();
    for (const ws of byConcept.values()) for (const w of ws) spread.set(w, (spread.get(w) || 0) + 1);
    for (const [c, ws] of byConcept) {
      for (const w of [...ws]) if (spread.get(w) > nConcepts / 2) ws.delete(w);
      if (!ws.size) byConcept.delete(c);
    }
  }
  const ranked = [...byConcept].map(([concept, ws]) => ({ concept, words: [...ws].sort() })).sort((a, b) => b.words.length - a.words.length || a.concept.localeCompare(b.concept));
  return ranked.length ? ranked.filter(r => r.words.length === ranked[0].words.length) : [];
}

// "Idea 2 · Try it" -> { conceptIndex: 1, stage: 'Try it' }; "Finished · Recap" -> { stage: 'Recap' }.
export function parseStepLabel(label) {
  const s = String(label || '');
  const m = s.match(/^Idea (\d+)(?: of \d+)?\s*·\s*(.+)$/);
  if (m) return { conceptIndex: Number(m[1]) - 1, stage: m[2].trim() };
  const parts = s.split('·').map(x => x.trim()).filter(Boolean);
  return { conceptIndex: null, stage: parts.length ? parts[parts.length - 1] : '' };
}

export function slugify(s) {
  return flatten(s).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'x';
}

function shortHash(s) { return createHash('sha256').update(s).digest('hex').slice(0, 8); }

// ── Proposals ────────────────────────────────────────────────────────────────────────────────
// questions: [{ id, sessionId, seq, time(ms), slug, stepLabel, highlight, question, kind, term?, quote? }]
// lessons: { [slug]: { strings, glossary: [terms], concepts: [ids], report: string } }
// decisions: { [proposalId]: { status, note? } }
// Returns { topics: { [slug]: {…} }, counts, decided }.
export function buildProposals(questions, lessons, decisions = {}) {
  const topics = {};
  const topic = slug => (topics[slug] ||= { slug, questions: 0, byKind: Object.fromEntries(KINDS.map(k => [k, 0])), glossary: [], trails: [], fixes: [], research: [], other: [], oldText: [], alreadyInGlossary: [] });
  const decided = [];
  const place = (list, p) => {
    const d = decisions[p.id];
    if (d && d.status) decided.push({ ...p, decision: d });
    else list.push(p);
  };
  const ref = q => ({ id: q.id, time: new Date(q.time).toISOString(), stepLabel: q.stepLabel || '', question: q.question });

  for (const q of questions) {
    const t = topic(q.slug);
    t.questions += 1;
    t.byKind[q.kind] += 1;
    const L = lessons[q.slug];
    // Old text: the highlight or the quoted text no longer appears in the lesson or its report.
    for (const snippet of [q.highlight, q.quote].filter(Boolean)) {
      const f = flatten(snippet);
      const inLesson = L && L.strings.some(s => flatten(s.text).includes(f));
      const inReport = L && L.report && flatten(L.report).includes(f);
      if (!inLesson && !inReport) t.oldText.push({ ...ref(q), snippet });
    }
  }

  // Glossary: one proposal per (topic, term), all triggering questions attached.
  const gloss = new Map();
  for (const q of questions.filter(x => x.kind === 'define' && x.term)) {
    const key = `${q.slug}\u0000${flatten(q.term)}`;
    if (!gloss.has(key)) gloss.set(key, { slug: q.slug, term: flatten(q.term), questions: [] });
    gloss.get(key).questions.push(q);
  }
  for (const g of gloss.values()) {
    const L = lessons[g.slug];
    const t = topic(g.slug);
    const where = L ? findTerm(L.strings, g.term) : [];
    const inGlossary = L ? glossaryHas(L.glossary, g.term) : false;
    const proposal = {
      id: `gloss-${g.slug}-${slugify(g.term)}`,
      kind: 'glossary',
      slug: g.slug,
      term: g.term,
      status: !L ? 'no-lesson' : inGlossary ? 'in-glossary' : where.length ? 'used-undefined' : 'not-in-lesson',
      appearsIn: where,
      concepts: [...new Set(L ? findTermConcepts(L.strings, g.term) : [])],
      triggers: g.questions.map(ref),
    };
    if (inGlossary) t.alreadyInGlossary.push(proposal);
    else place(t.glossary, proposal);
  }
  for (const t of Object.values(topics)) {
    const rank = { 'used-undefined': 0, 'not-in-lesson': 1, 'no-lesson': 2 };
    t.glossary.sort((a, b) => rank[a.status] - rank[b.status] || b.triggers.length - a.triggers.length || a.term.localeCompare(b.term));
  }

  // Trails: one proposal per tangent thread, keyed by its root message id (immutable).
  for (const th of threadTangents(questions)) {
    const L = lessons[th.slug];
    const { conceptIndex, stage } = parseStepLabel(th.stepLabel);
    const conceptAtAsk = L && conceptIndex != null ? L.concepts[conceptIndex] || null : null;
    place(topic(th.slug).trails, {
      id: `trail-${th.slug}-${shortHash(th.root.id)}`,
      kind: 'trail',
      slug: th.slug,
      candidate: trailQuestion(th),
      concept: conceptAtAsk,
      conceptsByWording: L ? conceptsByWording(L.strings, [...th.questions, ...(th.context ? [th.context] : [])].map(q => q.term || q.question)) : [],
      screen: th.stepLabel || '',
      stage,
      context: th.context ? { question: th.context.question, kind: th.context.kind, term: th.context.term || null } : null,
      questions: th.questions.map(ref),
    });
  }

  // Lesson fixes: simplify hits grouped by screen.
  const fixes = new Map();
  for (const q of questions.filter(x => x.kind === 'simplify')) {
    const key = `${q.slug}\u0000${q.stepLabel || ''}`;
    if (!fixes.has(key)) fixes.set(key, { slug: q.slug, screen: q.stepLabel || '', questions: [] });
    fixes.get(key).questions.push(q);
  }
  for (const f of fixes.values()) {
    const L = lessons[f.slug];
    const { conceptIndex, stage } = parseStepLabel(f.screen);
    place(topic(f.slug).fixes, {
      id: `fix-${f.slug}-${slugify(f.screen || 'unknown-screen')}`,
      kind: 'simplify',
      slug: f.slug,
      screen: f.screen,
      stage,
      concept: L && conceptIndex != null ? L.concepts[conceptIndex] || null : null,
      questions: f.questions.map(ref),
    });
  }

  // Research requests: one refresh proposal per topic.
  const research = new Map();
  for (const q of questions.filter(x => x.kind === 'research')) {
    if (!research.has(q.slug)) research.set(q.slug, []);
    research.get(q.slug).push(q);
  }
  for (const [slug, qs] of research) {
    place(topic(slug).research, { id: `refresh-${slug}`, kind: 'refresh', slug, questions: qs.map(ref) });
  }
  for (const q of questions.filter(x => x.kind === 'other')) topic(q.slug).other.push(ref(q));

  const counts = { questions: questions.length, byKind: Object.fromEntries(KINDS.map(k => [k, 0])), proposals: { glossary: 0, trail: 0, simplify: 0, refresh: 0 }, decided: decided.length };
  for (const q of questions) counts.byKind[q.kind] += 1;
  for (const t of Object.values(topics)) {
    counts.proposals.glossary += t.glossary.length;
    counts.proposals.trail += t.trails.length;
    counts.proposals.simplify += t.fixes.length;
    counts.proposals.refresh += t.research.length;
  }
  return { topics, counts, decided };
}

// ── Markdown ─────────────────────────────────────────────────────────────────────────────────
const md = s => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
const quoteList = qs => qs.map(q => `    - ${q.time.slice(0, 16).replace('T', ' ')} · _${md(q.stepLabel || 'no screen')}_ · “${md(q.question)}”`).join('\n');

export function renderMarkdown(report) {
  const { counts, topics, decided, source, filters } = report;
  const lines = [];
  lines.push('# Sidebar loop — proposals from Ask About It questions', '');
  lines.push(`Generated ${report.generatedAt}. Nothing here is applied: record a decision per proposal id in \`decisions.json\` (see README, "Sidebar loop").`, '');
  lines.push(`Source: ${source.sessions} sessions, ${source.userMessages} user messages (${source.withoutMetadata} without \`metadata.rh\`, skipped), ${source.unmapped.length} unmapped session(s). Filters: since=${filters.since || '—'}, topic=${filters.topic || '—'}.`, '');
  if (source.unmapped.length) {
    lines.push('**Unmapped sessions** (no (user, slug) produced this id — pass `--user <uuid>` if it is a known account):', '');
    for (const u of source.unmapped) lines.push(`- \`${u.id}\` — ${u.questions} question(s)`);
    lines.push('');
  }
  lines.push('## Summary', '');
  lines.push('| topic | questions | define | tangent | simplify | research | other | glossary | trails | fixes | refresh |');
  lines.push('|---|---|---|---|---|---|---|---|---|---|---|');
  const slugs = Object.keys(topics).sort();
  for (const s of slugs) {
    const t = topics[s];
    lines.push(`| ${s} | ${t.questions} | ${t.byKind.define} | ${t.byKind.tangent} | ${t.byKind.simplify} | ${t.byKind.research} | ${t.byKind.other} | ${t.glossary.length} | ${t.trails.length} | ${t.fixes.length} | ${t.research.length} |`);
  }
  lines.push(`| **total** | ${counts.questions} | ${counts.byKind.define} | ${counts.byKind.tangent} | ${counts.byKind.simplify} | ${counts.byKind.research} | ${counts.byKind.other} | ${counts.proposals.glossary} | ${counts.proposals.trail} | ${counts.proposals.simplify} | ${counts.proposals.refresh} |`, '');
  if (decided.length) lines.push(`${decided.length} proposal(s) already decided — listed at the end, not re-proposed.`, '');

  for (const s of slugs) {
    const t = topics[s];
    lines.push(`## ${s}`, '');
    if (t.glossary.length) {
      lines.push('### Glossary terms', '');
      for (const g of t.glossary) {
        const status = { 'used-undefined': '**used in the lesson, not defined**', 'not-in-lesson': 'not in the current lesson text', 'no-lesson': 'no lesson file' }[g.status];
        lines.push(`- \`${g.id}\` — **${md(g.term)}** — ${status}${g.concepts.length ? ` (concepts: ${g.concepts.map(c => `\`${c}\``).join(', ')})` : ''}${g.appearsIn.length ? `; appears in ${g.appearsIn.slice(0, 6).map(w => `\`${w.path}\``).join(', ')}${g.appearsIn.length > 6 ? ` (+${g.appearsIn.length - 6} more)` : ''}` : ''}`);
        lines.push('  - asked:', quoteList(g.triggers));
      }
      lines.push('');
    }
    if (t.alreadyInGlossary.length) {
      lines.push(`_Already in the glossary (not proposed): ${t.alreadyInGlossary.map(g => md(g.term)).join(', ')}._`, '');
    }
    if (t.trails.length) {
      lines.push('### Dig-deeper trail candidates', '');
      for (const tr of t.trails) {
        lines.push(`- \`${tr.id}\` — candidate: **${md(tr.candidate)}** — asked at _${md(tr.screen || 'no screen')}_${tr.concept ? ` (concept at that index today: \`${tr.concept}\`)` : ''}${tr.conceptsByWording.length ? `; best wording match today: ${tr.conceptsByWording.map(c => `\`${c.concept}\` (${c.words.join(', ')})`).join(', ')}` : ''}; ${tr.questions.length} question(s)${tr.context ? `; grew out of “${md(tr.context.question)}” (${tr.context.kind})` : ''}`);
        lines.push('  - thread:', quoteList(tr.questions));
      }
      lines.push('');
    }
    if (t.fixes.length) {
      lines.push('### Lesson-fix candidates (asked to simplify)', '');
      for (const f of t.fixes) {
        lines.push(`- \`${f.id}\` — screen _${md(f.screen || 'unknown')}_${f.concept ? ` (concept \`${f.concept}\`)` : ''}: ${f.questions.length} request(s)`);
        lines.push(quoteList(f.questions));
      }
      lines.push('');
    }
    if (t.research.length) {
      lines.push('### Research / refresh requests', '');
      for (const r of t.research) {
        lines.push(`- \`${r.id}\` — ${r.questions.length} request(s)`);
        lines.push(quoteList(r.questions));
      }
      lines.push('');
    }
    if (t.oldText.length) {
      lines.push('### Asked about old text', '');
      lines.push('The quoted/highlighted text is no longer in the lesson or its report (a rewrite removed it) — check the questions above against the current wording.', '');
      for (const o of t.oldText) lines.push(`- “${md(o.snippet)}” — ${o.time.slice(0, 10)} · “${md(o.question)}”`);
      lines.push('');
    }
    if (t.other.length) {
      lines.push('### Unclassified', '');
      lines.push(quoteList(t.other).replace(/^ {4}/gm, ''), '');
    }
  }
  if (decided.length) {
    lines.push('## Already decided', '');
    for (const d of decided) lines.push(`- \`${d.id}\` — ${d.decision.status}${d.decision.note ? ` (${md(d.decision.note)})` : ''}`);
    lines.push('');
  }
  return lines.join('\n');
}
