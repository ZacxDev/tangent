/*
 * lesson-engine.js — the teach-first lesson flow for topics that have window.lessonData[slug].
 *
 * Flow per concept: hook (+ optional no-score prediction) → [activity] → explanation → worked
 * example (one step at a time) → [activity] → multiple-choice check. A missed check shows that
 * option's feedback and then requires a second, different check on the same concept before the
 * learner can advance. After all concepts: a transfer check (same mastery loop) and a recap.
 *
 * Spaced review: the FIRST answer to each concept's check is recorded with app.js's
 * recordCheckRating under the key `lesson:<conceptId>` ('clear' if right first time, else
 * 'revisit'), so the home-screen review reminder picks it up; Review mode then re-asks due lesson
 * checks as multiple choice, and lets the learner practise any idea (see the Review section).
 * (Review mode was called "Tutor mode"; the code keeps the tutor* names and storage key.)
 *
 * Resume: every screen has a STABLE key (`intro`, `<kind>:<conceptId>`, `transfer`, `recap`), so a
 * saved position survives lessons being re-authored. lessonSnapshot(run) is what app.js saves;
 * startLesson(panel, topic, { resume }) restores it, and resolveLessonScreen() falls back to the
 * nearest screen that still exists when the saved one does not.
 *
 * Depth without scope creep (see "Glossary" and "Dig-deeper trails" in lesson-data.js): [[term]]
 * markers render as tap-to-define buttons whose definition opens in a popover outside the narrated
 * text; concept.trails render as a collapsed "Dig deeper" drawer on the worked-example screen once
 * its last step is shown. Neither adds a screen, a narration block, a check or a recap line.
 *
 * Activities: payoff-matrix and pathway-lab live here; every other type is in lesson-kit.js
 * (LESSON_KIT). Narratable text is rendered via narr() — see "Narration" in lesson-data.js.
 *
 * Depends on app.js globals at call time: escapeHTML, inlineMarkdown, getTutorProgress,
 * recordCheckRating, persistTutorState, tutorState; and, when defined, recapHubHTML(run).
 */

const LESSON_STAGE_LABELS = {
  intro: 'The scenario', hook: 'The situation', explain: 'How it works', example: 'Worked example',
  activity: 'Try it', check: 'Check your understanding', transfer: 'A new situation', recap: 'Recap',
};
const LESSON_REVIEW_PREFIX = 'lesson:';

let lessonRun = null;

function lessonFor(slug) {
  return window.lessonData?.[slug] || null;
}

function buildLessonScreens(lesson) {
  const screens = [{ kind: 'intro', key: 'intro' }];
  lesson.concepts.forEach((concept, ci) => {
    const activity = concept.activity;
    const at = kind => ({ kind, ci, cid: concept.id, key: `${kind}:${concept.id}` });
    screens.push(at('hook'));
    if (activity && activity.placement === 'before-explain') screens.push(at('activity'));
    screens.push(at('explain'));
    screens.push(at('example'));
    if (activity && activity.placement !== 'before-explain') screens.push(at('activity'));
    screens.push(at('check'));
  });
  screens.push({ kind: 'transfer', key: 'transfer' });
  screens.push({ kind: 'recap', key: 'recap' });
  return screens;
}

// Teaching order inside one concept, for falling back from a screen that no longer exists.
const LESSON_KIND_RANK = { hook: 0, explain: 1, example: 2, activity: 3, check: 4 };

// The screen index to resume at, from a saved record ({screen: key, index: hint}). Pure.
//   - the saved key still exists                -> that screen;
//   - its concept exists, that screen does not  -> the concept's latest screen that comes before it
//                                                  in teaching order (else the concept's first);
//   - the concept is gone                       -> the saved index, clamped short of the recap
//                                                  (content changed: don't skip the learner to the end);
//   - nothing usable                            -> the intro.
function resolveLessonScreen(screens, saved) {
  if (!saved || typeof saved !== 'object' || typeof saved.screen !== 'string') return 0;
  const exact = screens.findIndex(screen => screen.key === saved.screen);
  if (exact >= 0) return exact;
  const [kind, cid] = saved.screen.split(':');
  if (cid) {
    const same = screens.map((screen, index) => ({ screen, index })).filter(entry => entry.screen.cid === cid);
    if (same.length) {
      const rank = LESSON_KIND_RANK[kind] ?? 0;
      const before = same.filter(entry => LESSON_KIND_RANK[entry.screen.kind] <= rank);
      return (before.length ? before[before.length - 1] : same[0]).index;
    }
  }
  const hint = Number(saved.index);
  if (!Number.isInteger(hint) || hint <= 0) return 0;
  return Math.min(hint, screens.length - 2);
}

const isPlainObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);

// Restores what the learner had done (checks, first-try ratings, guesses, example steps,
// activities) from a saved snapshot, keeping only what still fits the CURRENT lesson content.
function restoreLessonState(run, state) {
  if (!isPlainObject(state)) return;
  const { lesson } = run;
  const pairFor = key => (key === 'transfer' ? lesson.transfer : lesson.concepts.find(concept => concept.id === key));
  const validPicks = (picks, mc) => Array.isArray(picks) && picks.every(i => Number.isInteger(i) && i >= 0 && i < mc.options.length);
  for (const [key, saved] of Object.entries(isPlainObject(state.checks) ? state.checks : {})) {
    const pair = pairFor(key);
    if (!pair || !isPlainObject(saved) || !['check', 'retry'].includes(saved.stage) || !isPlainObject(saved.picks)) continue;
    if (!validPicks(saved.picks.check || [], pair.check) || !validPicks(saved.picks.retry || [], pair.retry)) continue;
    const picks = { check: [...(saved.picks.check || [])], retry: [...(saved.picks.retry || [])] };
    run.checks[key] = { stage: saved.stage, picks, done: ['check', 'retry'].some(stage => picks[stage].some(i => pair[stage].options[i].correct)) };
  }
  for (const [key, rating] of Object.entries(isPlainObject(state.firstTry) ? state.firstTry : {})) {
    if (pairFor(key) && (rating === 'clear' || rating === 'revisit')) run.firstTry[key] = rating;
  }
  lesson.concepts.forEach((concept, ci) => {
    const steps = Number((state.exampleRevealed || {})[concept.id]);
    if (Number.isInteger(steps) && steps >= 1) run.exampleRevealed[ci] = Math.min(steps, concept.example.steps.length);
    const guess = (state.predictions || {})[concept.id];
    if (concept.predict && Number.isInteger(guess) && guess >= 0 && guess < concept.predict.options.length) run.predictions[ci] = guess;
  });
  for (const [id, saved] of Object.entries(isPlainObject(state.interactives) ? state.interactives : {})) {
    if (lesson.interactives && lesson.interactives[id] && isPlainObject(saved)) run.interactives[id] = JSON.parse(JSON.stringify(saved));
  }
}

// What app.js saves to resume this run: the screen's stable key (+ its index as a hint) and the
// learner's state, keyed by concept id rather than position.
function lessonSnapshot(run) {
  const byId = map => Object.fromEntries(Object.entries(map).map(([ci, value]) => [run.lesson.concepts[ci]?.id, value]).filter(([id]) => id));
  return {
    screen: run.screens[run.index].key,
    index: run.index,
    state: JSON.parse(JSON.stringify({
      checks: run.checks,
      firstTry: run.firstTry,
      exampleRevealed: byId(run.exampleRevealed),
      predictions: byId(run.predictions),
      interactives: run.interactives,
    })),
  };
}

// "Idea 2 of 4" / "Start" / "Apply it" / "Finished" for a screen.
function lessonPlaceLabel(lesson, screen) {
  if (screen.ci != null) return `Idea ${screen.ci + 1} of ${lesson.concepts.length}`;
  return screen.kind === 'transfer' ? 'Apply it' : screen.kind === 'recap' ? 'Finished' : 'Start';
}

// opts.resume: a saved record ({screen, index, state}) to continue from; opts.onRender(run, {initial})
// runs after every render (initial = the render startLesson itself does).
function startLesson(panel, topic, opts = {}) {
  const lesson = lessonFor(topic.slug);
  if (!lesson) return;
  const fresh = () => ({
    slug: topic.slug,
    topic,
    lesson,
    panel,
    onRender: opts.onRender || null,
    screens: buildLessonScreens(lesson),
    index: 0,
    exampleRevealed: {},
    predictions: {},
    checks: {},
    interactives: {},
    firstTry: {},
  });
  lessonRun = fresh();
  if (opts.resume) {
    lessonRun.index = resolveLessonScreen(lessonRun.screens, opts.resume);
    restoreLessonState(lessonRun, opts.resume.state);
    try {
      renderLesson({ focus: true, initial: true });
      return;
    } catch (error) {
      // Saved activity state that no longer fits the lesson's content: keep the place, drop the state.
      console.warn('lesson resume: saved state did not render, starting this screen fresh', error);
      const index = lessonRun.index;
      lessonRun = fresh();
      lessonRun.index = index;
    }
  }
  renderLesson({ focus: true, initial: true });
}

/* ---------- shared helpers ---------- */

function md(text) {
  return lessonTermsHTML(inlineMarkdown(String(text ?? '')));
}

// Narratable text: escaped, glossary terms, whole-word **bold** / *italic* only (no links), so the
// element's textContent is exactly the authored text minus the markers. See "Narration" and
// "Glossary" in lesson-data.js. narration/lib/lines.mjs runs THIS function to derive spoken text.
function plainEmphasis(text) {
  return lessonTermsHTML(escapeHTML(String(text ?? ''))).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\*(.+?)\*/g, '<em>$1</em>');
}

/* ---------- glossary terms: [[display]] / [[display|key]] ---------- */
// The ONE definition of the marker syntax (tests/validate-lessons.mjs loads it from here). The display
// text is what the page shows and narration speaks; the key names an entry in lesson.glossary and
// defaults to the display text lower-cased with spaces as hyphens. `*`, `[`, `]` and `|` cannot appear
// in the display text, so a marker can never swallow emphasis markers or a neighbouring marker.
const LESSON_TERM_SOURCE = String.raw`\[\[([^\[\]|*]+)(?:\|([a-z0-9-]+))?\]\]`;

function lessonTermKey(display, key) {
  return key || String(display).trim().toLowerCase().replace(/\s+/g, '-');
}

// [{ display, key }] for every marker in `text`.
function lessonTerms(text) {
  return [...String(text ?? '').matchAll(new RegExp(LESSON_TERM_SOURCE, 'g'))].map(m => ({ display: m[1], key: lessonTermKey(m[1], m[2]) }));
}

// The text with every marker replaced by its display text (what is shown and spoken).
function stripLessonTerms(text) {
  return String(text ?? '').replace(new RegExp(LESSON_TERM_SOURCE, 'g'), (_, display) => display);
}

// Markers -> term buttons, on ALREADY-ESCAPED html. The button holds only the display text, so a
// narrated block's textContent is unchanged; the definition popover is never inside the block.
function lessonTermsHTML(escaped) {
  return escaped.replace(new RegExp(LESSON_TERM_SOURCE, 'g'), (_, display, key) => `<button type="button" class="rh-term" data-term="${lessonTermKey(display, key)}" aria-expanded="false" aria-haspopup="dialog">${display}</button>`);
}

function narrationId(slug, part) {
  return `${slug}.${part}`;
}

function narr(slug, part, text, { tag = 'span', attrs = '' } = {}) {
  return `<${tag} ${attrs} data-narration-id="${escapeHTML(narrationId(slug, part))}">${plainEmphasis(text)}</${tag}>`;
}

function resolveMatrix(ref, lesson) {
  if (!ref) return null;
  if (ref.interactive) {
    const base = lesson.interactives[ref.interactive];
    return { players: base.players, moves: base.moves, unit: base.unit, payoffs: ref.payoffs || base.payoffs };
  }
  return ref;
}

function formatPay(value) {
  return value < 0 ? `−${Math.abs(value)}` : String(value);
}

function matrixHTML(matrix, opts = {}) {
  const { highlight = [], interactive = false, selected = null, badges = {}, caption = '' } = opts;
  const isHighlighted = (r, c) => highlight.some(([hr, hc]) => hr === r && hc === c);
  const [rowName, colName] = matrix.players;
  const head = matrix.moves.map(move => `<th scope="col">${escapeHTML(colName)}: ${escapeHTML(move)}</th>`).join('');
  const rows = matrix.moves.map((rowMove, r) => {
    const cells = matrix.moves.map((colMove, c) => {
      const [a, b] = matrix.payoffs[r][c];
      const label = `${rowName} ${rowMove}, ${colName} ${colMove}: ${rowName} ${formatPay(a)}, ${colName} ${formatPay(b)}`;
      const badge = badges[`${r},${c}`];
      const inner = `<span class="pay pay-row">${formatPay(a)}</span><span class="pay-sep">,</span> <span class="pay pay-col">${formatPay(b)}</span>${badge ? `<span class="cell-badge ${badge.stable ? 'stable' : 'unstable'}">${badge.stable ? '✓ Stable' : '✗ Unstable'}</span>` : ''}`;
      const classes = `matrix-cell${isHighlighted(r, c) ? ' is-highlighted' : ''}${selected && selected[0] === r && selected[1] === c ? ' is-selected' : ''}`;
      return interactive
        ? `<td class="${classes}"><button type="button" class="matrix-cell-button" data-cell="${r},${c}" aria-pressed="${selected && selected[0] === r && selected[1] === c ? 'true' : 'false'}" aria-label="${escapeHTML(label)}${badge ? (badge.stable ? ' (stable)' : ' (unstable)') : ''}">${inner}</button></td>`
        : `<td class="${classes}" aria-label="${escapeHTML(label)}">${inner}</td>`;
    }).join('');
    return `<tr><th scope="row">${escapeHTML(rowName)}: ${escapeHTML(rowMove)}</th>${cells}</tr>`;
  }).join('');
  return `<div class="payoff-matrix" data-testid="payoff-matrix">
    <table>${caption ? `<caption>${md(caption)}</caption>` : ''}<thead><tr><td></td>${head}</tr></thead><tbody>${rows}</tbody></table>
    <p class="matrix-legend"><span class="pay pay-row">First number</span> = ${escapeHTML(rowName)} · <span class="pay pay-col">second</span> = ${escapeHTML(colName)}${matrix.unit ? ` · ${escapeHTML(matrix.unit)}` : ''}</p>
  </div>`;
}

function visualHTML(visual, slug) {
  if (!visual) return '';
  const info = window.infographicData?.[slug];
  if (!info) return '';
  return `<figure class="lesson-visual"><div class="visual-stage"><img src="assets/infographics/${escapeHTML(info.file)}" alt="${escapeHTML(visual.caption)}" style="object-position:center ${visual.panel * 50}%" /></div><figcaption>${md(visual.caption)}</figcaption></figure>`;
}

// A source link, or just its label when the URL is not http(s). The validator already requires
// http(s); this is defence in depth so a `javascript:` URL in lesson data can never become a link.
function sourceLinkHTML(source) {
  const url = String(source?.url ?? '');
  return /^https?:\/\//i.test(url)
    ? `<a href="${escapeHTML(url)}" target="_blank" rel="noopener noreferrer">${escapeHTML(source.label)}</a>`
    : escapeHTML(source?.label ?? '');
}

function sourcesHTML(sources) {
  if (!sources?.length) return '';
  return `<p class="lesson-sources">Source${sources.length > 1 ? 's' : ''}: ${sources.map(sourceLinkHTML).join(' · ')}</p>`;
}

/* ---------- dig-deeper trails ---------- */
// Optional tangents for a concept (concept.trails), shown on its worked-example screen once every step
// is revealed: a collapsed drawer of questions, each a collapsed short cited answer. Not narrated (no
// narr()), not checked, not recapped, and no screen of their own. "Ask more" hands the question to the
// study chat (chat-panel.js window.rhChat.ask) and is hidden whenever the chat is unavailable.
function lessonChatAvailable() {
  return window.rhChat?.state?.available === true && typeof window.rhChat.ask === 'function';
}

function trailsHTML(concept) {
  const trails = concept.trails;
  if (!trails?.length) return '';
  const hideAsk = !lessonChatAvailable();
  return `<details class="lesson-dig" data-testid="dig-deeper">
    <summary><span class="lesson-dig-title">Dig deeper</span> <span class="lesson-dig-count">${trails.length} side questions · optional, not in the check</span></summary>
    <div class="lesson-dig-list">${trails.map(trail => `<details class="lesson-trail" data-testid="trail" data-trail-id="${escapeHTML(trail.id)}">
      <summary>${escapeHTML(trail.q)}</summary>
      <div class="lesson-trail-body">
        <p>${md(trail.a)}</p>
        ${sourcesHTML(trail.sources)}
        <button type="button" class="button button-quiet lesson-trail-ask" data-trail-ask="${escapeHTML(trail.id)}" ${hideAsk ? 'hidden' : ''}>Ask more about this →</button>
      </div>
    </details>`).join('')}</div>
  </details>`;
}

if (typeof document !== 'undefined') {
  document.addEventListener('rh:chat-availability', () => {
    const ok = lessonChatAvailable();
    document.querySelectorAll('[data-trail-ask]').forEach(button => { button.hidden = !ok; });
  });
  document.addEventListener('click', event => {
    const button = event.target.closest?.('[data-trail-ask]');
    if (!button || !lessonRun) return;
    const concept = lessonRun.lesson.concepts.find(item => (item.trails || []).some(trail => trail.id === button.dataset.trailAsk));
    const trail = concept?.trails.find(item => item.id === button.dataset.trailAsk);
    if (trail && lessonChatAvailable()) window.rhChat.ask(trail.q, { anchor: button.closest('[data-trail-id]') });
  });
}

/* ---------- glossary popover ---------- */
// One definition open at a time, in a small non-modal dialog appended to the screen's root (the
// element carrying data-lesson-slug), NEVER inside a narrated block, so narration text and highlight
// are untouched. Opening moves focus into the dialog (its source link is reachable); Escape, the ✕,
// a click outside, or tabbing out closes it and returns focus to the term.
const TERM_POP_ID = 'rh-term-pop';
let openTerm = null; // the .rh-term button whose definition is showing

function closeTerm({ focus = false } = {}) {
  const button = openTerm;
  openTerm = null;
  document.getElementById(TERM_POP_ID)?.remove();
  if (!button) return;
  button.setAttribute('aria-expanded', 'false');
  button.removeAttribute('aria-controls');
  button.classList.remove('is-open');
  if (focus && button.isConnected) button.focus();
}

function positionTermPop(pop, button, host) {
  const hostBox = host.getBoundingClientRect();
  const box = button.getBoundingClientRect();
  const width = Math.min(320, hostBox.width);
  pop.style.width = `${width}px`;
  pop.style.left = `${Math.max(0, Math.min(box.left - hostBox.left, hostBox.width - width))}px`;
  pop.style.top = `${box.bottom - hostBox.top + 6}px`;
}

function openTermFor(button) {
  const host = button.closest('[data-lesson-slug]');
  const entry = host && lessonFor(host.dataset.lessonSlug)?.glossary?.[button.dataset.term];
  if (!entry) return;
  closeTerm();
  const pop = document.createElement('div');
  pop.id = TERM_POP_ID;
  pop.className = 'rh-term-pop';
  pop.dataset.testid = 'term-pop';
  pop.setAttribute('role', 'dialog');
  pop.setAttribute('aria-modal', 'false');
  pop.setAttribute('aria-labelledby', `${TERM_POP_ID}-title`);
  pop.tabIndex = -1;
  pop.innerHTML = `<div class="rh-term-pop-head"><strong id="${TERM_POP_ID}-title">${escapeHTML(entry.term)}</strong><button type="button" class="rh-term-close" aria-label="Close the definition of ${escapeHTML(entry.term)}">✕</button></div>
    <p class="rh-term-def">${escapeHTML(entry.def)}</p>
    <p class="rh-term-src">Source: ${sourceLinkHTML(entry.source)}</p>`;
  host.appendChild(pop);
  positionTermPop(pop, button, host);
  openTerm = button;
  button.setAttribute('aria-expanded', 'true');
  button.setAttribute('aria-controls', TERM_POP_ID);
  button.classList.add('is-open');
  pop.querySelector('.rh-term-close').addEventListener('click', () => closeTerm({ focus: true }));
  pop.addEventListener('keydown', event => {
    if (event.key !== 'Tab') return;
    const focusables = [...pop.querySelectorAll('button, a[href]')];
    const leaving = event.shiftKey ? document.activeElement === focusables[0] || document.activeElement === pop : document.activeElement === focusables[focusables.length - 1];
    if (leaving) { event.preventDefault(); closeTerm({ focus: true }); }
  });
  pop.focus({ preventScroll: true });
}

if (typeof document !== 'undefined') {
  document.addEventListener('click', event => {
    const term = event.target.closest?.('.rh-term');
    if (term) {
      event.preventDefault();
      if (openTerm === term) closeTerm({ focus: true }); else openTermFor(term);
      return;
    }
    if (openTerm && !event.target.closest?.(`#${TERM_POP_ID}`)) closeTerm();
  });
  // Capture phase on window, so it runs before app.js's document-level Escape ("leave the topic"),
  // which skips events that are already defaultPrevented. The study chat handles its own Escape.
  window.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !openTerm || event.target.closest?.('#rh-chat')) return;
    if (!openTerm.isConnected || !document.getElementById(TERM_POP_ID)) { closeTerm(); return; } // re-rendered away
    event.preventDefault();
    closeTerm({ focus: true });
  }, true);
  // Only a WIDTH change re-flows the text under the popover; mobile browsers fire resize for the URL bar
  // showing/hiding while scrolling, which must not close it.
  let termWidth = window.innerWidth;
  window.addEventListener('resize', () => { if (window.innerWidth !== termWidth) { termWidth = window.innerWidth; closeTerm(); } });
}

/* ---------- multiple choice ---------- */

// Display order for a question's options: a deterministic shuffle seeded by the prompt, so the
// correct answer's position isn't a pattern the learner can pick up from the authored order
// (authors tend to write the right answer first). Stable across renders and reloads.
function optionOrder(mc) {
  let seed = 2166136261;
  for (const char of mc.prompt) seed = Math.imul(seed ^ char.charCodeAt(0), 16777619) >>> 0;
  const random = () => {
    seed = (seed + 0x6D2B79F5) >>> 0;
    let t = seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const order = mc.options.map((_, index) => index);
  for (let i = order.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

function mcOptionsHTML(mc, picks, locked) {
  return optionOrder(mc).map((index, position) => {
    const option = mc.options[index];
    const picked = picks.includes(index);
    const state = picked ? (option.correct ? 'is-correct' : 'is-wrong') : '';
    const mark = picked ? (option.correct ? '✓' : '✗') : String.fromCharCode(65 + position);
    return `<button type="button" class="mc-option ${state}" data-option-index="${index}" ${locked || picked ? 'disabled' : ''} aria-describedby="mc-feedback"><span class="mc-mark" aria-hidden="true">${mark}</span><span class="mc-text">${md(option.text)}</span>${picked ? `<span class="visually-hidden">${option.correct ? ' (correct)' : ' (incorrect)'}</span>` : ''}</button>`;
  }).join('');
}

// `where` = { slug, key, stage, index }: key is the concept id or 'transfer', stage 'check'|'retry',
// index the AUTHORED option index — together they form the feedback's narration id.
function mcFeedbackHTML(option, where) {
  if (!option) return '';
  const feedback = narr(where.slug, `${where.key}.${where.stage}.${where.index}.feedback`, option.feedback);
  return option.correct
    ? `<div class="mc-feedback is-correct" data-testid="mc-feedback"><strong>✓ Correct.</strong> ${feedback}</div>`
    : `<div class="mc-feedback is-wrong" data-testid="mc-feedback"><strong>✗ Not quite.</strong> <span class="mc-trap">Common trap: ${escapeHTML(option.misconception)}.</span> ${feedback}</div>`;
}

function explainHTML(slug, concept) {
  return concept.explain.map((paragraph, n) => narr(slug, `${concept.id}.explain.${n}`, paragraph, { tag: 'p' })).join('');
}

function getCheckState(key) {
  if (!lessonRun.checks[key]) lessonRun.checks[key] = { stage: 'check', picks: { check: [], retry: [] }, done: false };
  return lessonRun.checks[key];
}

function masteryHTML(key, pair, concept) {
  const state = getCheckState(key);
  const mc = pair[state.stage];
  const picks = state.picks[state.stage];
  const solved = picks.some(index => mc.options[index].correct);
  const locked = state.stage === 'check' ? picks.length > 0 : solved;
  const last = picks.length ? mc.options[picks[picks.length - 1]] : null;
  let after = '';
  if (last && !last.correct) {
    after = state.stage === 'check'
      ? '<button type="button" class="button button-quiet" id="mc-retry">Try a different question on this idea →</button>'
      : '<p class="tutor-footnote">Read the feedback, then choose another answer.</p>';
  }
  const reread = state.stage === 'retry' && concept
    ? `<details class="lesson-reread"><summary>Re-read the explanation</summary>${explainHTML(lessonRun.slug, concept)}</details>`
    : '';
  const matrix = mc.matrix ? matrixHTML(resolveMatrix(mc.matrix, lessonRun.lesson)) : '';
  const where = { slug: lessonRun.slug, key, stage: state.stage, index: picks[picks.length - 1] };
  return `<div class="mc" data-testid="mc" data-mc-key="${escapeHTML(key)}" data-mc-stage="${state.stage}">
    ${state.stage === 'retry' ? '<p class="mc-retry-banner" data-testid="retry-banner">Second question, same idea. Answer this one correctly to move on.</p>' : ''}
    ${matrix}
    <p class="mc-prompt" id="mc-prompt" data-testid="mc-prompt">${md(mc.prompt)}</p>
    <div class="mc-options" role="group" aria-labelledby="mc-prompt">${mcOptionsHTML(mc, picks, locked)}</div>
    <div id="mc-feedback" class="mc-feedback-region" aria-live="polite" tabindex="-1">${mcFeedbackHTML(last, where)}${after}</div>
    ${reread}
  </div>`;
}

function handleMasteryPick(key, index) {
  const state = getCheckState(key);
  const screen = lessonRun.screens[lessonRun.index];
  const pair = screen.kind === 'transfer' ? lessonRun.lesson.transfer : lessonRun.lesson.concepts[screen.ci];
  const mc = pair[state.stage];
  state.picks[state.stage].push(index);
  const correct = Boolean(mc.options[index].correct);
  if (state.stage === 'check' && state.picks.check.length === 1 && !(key in lessonRun.firstTry)) {
    lessonRun.firstTry[key] = correct ? 'clear' : 'revisit';
    const progress = getTutorProgress(lessonRun.slug);
    recordCheckRating(progress, `${LESSON_REVIEW_PREFIX}${key}`, lessonRun.firstTry[key]);
    persistTutorState();
  }
  if (correct) state.done = true;
  renderLesson();
  lessonRun.panel.querySelector('#mc-feedback')?.focus();
}

/* ---------- payoff matrix interactive ---------- */

function bestSoloSwitch(payoffs, r, c, who) {
  const n = payoffs.length;
  let best = null;
  for (let alt = 0; alt < n; alt += 1) {
    if ((who === 0 && alt === r) || (who === 1 && alt === c)) continue;
    const value = who === 0 ? payoffs[alt][c][0] : payoffs[r][alt][1];
    if (!best || value > best.value) best = { move: alt, value };
  }
  const current = payoffs[r][c][who];
  return { move: best.move, from: current, to: best.value, gains: best.value > current };
}

function equilibriaOf(payoffs) {
  const cells = [];
  payoffs.forEach((row, r) => row.forEach((_, c) => {
    if (!bestSoloSwitch(payoffs, r, c, 0).gains && !bestSoloSwitch(payoffs, r, c, 1).gains) cells.push([r, c]);
  }));
  return cells;
}

function matrixState(id) {
  if (!lessonRun.interactives[id]) lessonRun.interactives[id] = { history: [], selected: null, tests: {} };
  return lessonRun.interactives[id];
}

// The column player's move for the next round: a fixed script, or tit-for-tat (open with
// opponentScript[0], then copy the learner's previous move).
function opponentMove(config, history) {
  if (config.opponentStrategy === 'tit-for-tat' && history.length) return history[history.length - 1].row;
  return config.opponentScript[history.length];
}

function playActivityHTML(config, state) {
  const rounds = config.opponentScript.length;
  const [you, them] = config.players;
  const verb = config.pastVerb || 'chose';
  const done = state.history.length >= rounds;
  const total = state.history.reduce((sum, item) => [sum[0] + item.pay[0], sum[1] + item.pay[1]], [0, 0]);
  const last = state.history[state.history.length - 1];
  const highlight = last ? [[last.row, last.col]] : [];
  const controls = done
    ? ''
    : `<p class="activity-prompt">${escapeHTML(config.roundLabel)} ${state.history.length + 1} of ${rounds}. ${escapeHTML(config.movePrompt || 'Your move:')}</p>
       <div class="activity-moves">${config.moves.map((move, index) => `<button type="button" class="button button-quiet" data-play-move="${index}">${escapeHTML(move)}</button>`).join('')}</div>`;
  const result = last
    ? `<p data-testid="play-result"><strong>${escapeHTML(config.roundLabel)} ${state.history.length}:</strong> you ${escapeHTML(verb)} ${escapeHTML(config.moves[last.row])}; ${escapeHTML(them)} ${escapeHTML(verb)} ${escapeHTML(config.moves[last.col])}. You earned <strong>${formatPay(last.pay[0])}</strong>, ${escapeHTML(them)} earned <strong>${formatPay(last.pay[1])}</strong>.</p>`
    : '';
  const hindsight = state.history.length
    ? `<div class="table-scroll"><table class="hindsight-table" data-testid="hindsight"><thead><tr><th scope="col">${escapeHTML(config.roundLabel)}</th><th scope="col">${escapeHTML(them)} ${escapeHTML(verb)}</th><th scope="col">You ${escapeHTML(verb)} → earned</th><th scope="col">${escapeHTML(config.altLabel || 'Other move would have earned')}</th></tr></thead><tbody>${state.history.map((item, i) => {
      const alt = bestSoloSwitch(config.payoffs, item.row, item.col, 0);
      return `<tr><td>${i + 1}</td><td>${escapeHTML(config.moves[item.col])}</td><td>${escapeHTML(config.moves[item.row])} → ${formatPay(item.pay[0])}</td><td>${escapeHTML(config.moves[alt.move])} → ${formatPay(alt.to)}${alt.gains ? ' <span class="gain">(more)</span>' : ''}</td></tr>`;
    }).join('')}</tbody></table></div>`
    : '';
  return `<div class="activity activity-play" data-testid="activity-play">
    <p class="tutor-footnote">${md(config.note)}</p>
    ${matrixHTML(config, { highlight })}
    ${controls}
    <div aria-live="polite" class="activity-live">${result}
      <p class="activity-totals" data-testid="play-totals">Running total: you <strong data-testid="total-you">${formatPay(total[0])}</strong> · ${escapeHTML(them)} <strong data-testid="total-them">${formatPay(total[1])}</strong></p>
      ${done ? `<p class="activity-done" data-testid="activity-done">That’s all ${rounds} ${escapeHTML(config.roundLabel.toLowerCase())}s. Look at the last column, then continue.</p>` : ''}
    </div>
    ${hindsight}
  </div>`;
}

function deviationActivityHTML(config, state) {
  const cells = config.payoffs.flatMap((row, r) => row.map((_, c) => [r, c]));
  const badges = {};
  cells.forEach(([r, c]) => {
    const test = state.tests[`${r},${c}`];
    if (test && test.row && test.col) {
      badges[`${r},${c}`] = { stable: !bestSoloSwitch(config.payoffs, r, c, 0).gains && !bestSoloSwitch(config.payoffs, r, c, 1).gains };
    }
  });
  const tested = Object.keys(badges).length;
  let detail = '<p class="activity-prompt">Pick a cell to test it.</p>';
  if (state.selected) {
    const [r, c] = state.selected;
    const test = state.tests[`${r},${c}`] || {};
    const [a, b] = config.payoffs[r][c];
    const line = who => {
      const name = config.players[who];
      const sw = bestSoloSwitch(config.payoffs, r, c, who);
      const other = config.players[1 - who];
      const others = `${other} ${other === 'You' ? 'stay' : 'stays'} on ${config.moves[who === 0 ? c : r]}`;
      return `<p class="deviation-result" data-testid="deviation-${who === 0 ? 'row' : 'col'}">${escapeHTML(name)} switching alone to ${escapeHTML(config.moves[sw.move])} (${escapeHTML(others)}): ${formatPay(sw.from)} → <strong>${formatPay(sw.to)}</strong>. ${sw.gains ? '<strong class="gain">Gains, so would switch.</strong>' : '<strong>No gain, so would stay.</strong>'}</p>`;
    };
    const badge = badges[`${r},${c}`];
    detail = `<div class="deviation-detail">
      <p><strong>Testing:</strong> ${escapeHTML(config.players[0])} ${escapeHTML(config.moves[r])}, ${escapeHTML(config.players[1])} ${escapeHTML(config.moves[c])}. Payoffs ${formatPay(a)}, ${formatPay(b)}.</p>
      <div class="activity-moves">
        <button type="button" class="button button-quiet" data-deviation="row" ${test.row ? 'disabled' : ''}>Test: ${escapeHTML(config.players[0])} switch${config.players[0] === 'You' ? '' : 'es'} alone</button>
        <button type="button" class="button button-quiet" data-deviation="col" ${test.col ? 'disabled' : ''}>Test: ${escapeHTML(config.players[1])} switch${config.players[1] === 'You' ? '' : 'es'} alone</button>
      </div>
      ${test.row ? line(0) : ''}${test.col ? line(1) : ''}
      ${badge ? `<p class="deviation-verdict ${badge.stable ? 'stable' : 'unstable'}" data-testid="deviation-verdict">${badge.stable ? '✓ Neither player gains by switching alone, so this cell is a Nash equilibrium.' : '✗ Someone gains by switching alone, so this cell is not an equilibrium.'}</p>` : ''}
    </div>`;
  }
  const complete = tested === cells.length;
  const equilibria = equilibriaOf(config.payoffs);
  const summary = complete
    ? `<p class="activity-done" data-testid="activity-done">You’ve tested all ${cells.length} cells. ${equilibria.length === 1 ? 'Only one survives' : `${equilibria.length} survive`}: ${equilibria.map(([r, c]) => `<strong>${escapeHTML(config.players[0])} ${escapeHTML(config.moves[r])}, ${escapeHTML(config.players[1])} ${escapeHTML(config.moves[c])}</strong> (${config.payoffs[r][c].map(formatPay).join(', ')})`).join(' and ')}. Compare that with the cell you’d both prefer.</p>`
    : `<p class="tutor-footnote" data-testid="deviation-count">${tested} of ${cells.length} cells tested.</p>`;
  return `<div class="activity activity-deviations" data-testid="activity-deviations">
    ${config.note ? `<p class="tutor-footnote">${md(config.note)}</p>` : ''}
    ${matrixHTML(config, { interactive: true, selected: state.selected, badges, highlight: state.selected ? [state.selected] : [] })}
    <div aria-live="polite" class="activity-live">${detail}${summary}</div>
  </div>`;
}

function matrixActivityComplete(config, activity, state) {
  if (activity.mode === 'play') return state.history.length >= config.opponentScript.length;
  const total = config.payoffs.length * config.payoffs[0].length;
  return Object.values(state.tests).filter(test => test.row && test.col).length >= total;
}

/* ---------- pathway lab interactive ---------- */

function labState(id, config) {
  if (!lessonRun.interactives[id]) {
    const levels = {};
    const idle = {};
    config.paths.forEach(path => { levels[path.id] = path.start; idle[path.id] = 0; });
    lessonRun.interactives[id] = { week: 0, levels, idle, goals: {}, last: '' };
  }
  return lessonRun.interactives[id];
}

function labGoalState(state, goalId) {
  if (!state.goals[goalId]) state.goals[goalId] = { startLevels: { ...state.levels }, practiced: {}, startWeek: state.week };
  return state.goals[goalId];
}

function labGoalComplete(state, goal, goalState) {
  const { path, atLeast, practicedTimes } = goal.done;
  if (atLeast != null) return state.levels[path] >= atLeast;
  return (goalState.practiced[path] || 0) >= practicedTimes;
}

function labPractise(config, state, goalState, pathId) {
  state.week += 1;
  const changes = [];
  config.paths.forEach(path => {
    const before = state.levels[path.id];
    if (path.id === pathId) {
      state.levels[path.id] = Math.min(config.max, before + 1);
      state.idle[path.id] = 0;
    } else {
      state.idle[path.id] += 1;
      if (state.idle[path.id] % config.decayEvery === 0) state.levels[path.id] = Math.max(0, before - 1);
    }
    if (state.levels[path.id] !== before) changes.push(`${path.label} ${before} → ${state.levels[path.id]}`);
  });
  goalState.practiced[pathId] = (goalState.practiced[pathId] || 0) + 1;
  const practised = config.paths.find(path => path.id === pathId);
  state.last = `Week ${state.week}: practised “${practised.label}”. ${changes.length ? `Changed: ${changes.join('; ')}.` : 'No change this week.'}`;
}

function labActivityHTML(config, activity, state) {
  const goal = config.goals[activity.goal];
  const goalState = labGoalState(state, activity.goal);
  const complete = labGoalComplete(state, goal, goalState);
  const bars = config.paths.map(path => {
    const level = state.levels[path.id];
    return `<div class="lab-path" data-testid="lab-path-${escapeHTML(path.id)}" data-level="${level}">
      <div class="lab-path-top"><span id="lab-label-${escapeHTML(path.id)}">${escapeHTML(path.label)}</span><span class="lab-level">${level}/${config.max} · ${escapeHTML(config.levelNames[level])}</span></div>
      <div class="lab-bar" role="meter" aria-valuemin="0" aria-valuemax="${config.max}" aria-valuenow="${level}" aria-valuetext="${level} of ${config.max}, ${escapeHTML(config.levelNames[level])}" aria-labelledby="lab-label-${escapeHTML(path.id)}"><span style="width:${level / config.max * 100}%"></span></div>
      <button type="button" class="button button-quiet lab-practise" data-practise="${escapeHTML(path.id)}" ${complete ? 'disabled' : ''}>Practise this for a week</button>
    </div>`;
  }).join('');
  const changes = config.paths
    .filter(path => goalState.startLevels[path.id] !== state.levels[path.id])
    .map(path => `${escapeHTML(path.label)}: ${goalState.startLevels[path.id]} → ${state.levels[path.id]}`);
  return `<div class="activity activity-lab" data-testid="activity-lab">
    <p class="activity-prompt">${md(goal.prompt)}</p>
    <p class="tutor-footnote">A toy model: every practised week adds one level, and a path left alone for ${config.decayEvery} weeks in a row loses one. Real change is gradual and varies from person to person, and these numbers are only illustrative.</p>
    <div class="lab-paths">${bars}</div>
    <div aria-live="polite" class="activity-live">
      <p class="lab-week" data-testid="lab-week">Week ${state.week}${state.last ? ` · ${escapeHTML(state.last.replace(/^Week \d+: /, ''))}` : ''}</p>
      ${complete ? `<div class="activity-done" data-testid="activity-done"><p><strong>Done in ${state.week - goalState.startWeek} week${state.week - goalState.startWeek === 1 ? '' : 's'}.</strong> Since this task started: ${changes.join(' · ') || 'no change'}.</p><p>${md(goal.observe)}</p></div>` : ''}
    </div>
  </div>`;
}

/* ---------- activity dispatch ---------- */

function kitState(id, kit, config) {
  if (!lessonRun.interactives[id]) lessonRun.interactives[id] = kit.init(config);
  return lessonRun.interactives[id];
}

// An unknown type is NOT complete: a typo in `type` must block the lesson visibly rather than
// silently waving the learner past an empty screen (the validator rejects it too).
function activityComplete(activity) {
  const config = lessonRun.lesson.interactives[activity.id];
  if (config.type === 'payoff-matrix') return matrixActivityComplete(config, activity, matrixState(activity.id));
  if (config.type === 'pathway-lab') {
    const state = labState(activity.id, config);
    return labGoalComplete(state, config.goals[activity.goal], labGoalState(state, activity.goal));
  }
  const kit = LESSON_KIT[config.type];
  return kit ? kit.complete(config, kitState(activity.id, kit, config)) : false;
}

function activityHTML(activity) {
  const config = lessonRun.lesson.interactives[activity.id];
  if (config.type === 'payoff-matrix') {
    const state = matrixState(activity.id);
    return activity.mode === 'play' ? playActivityHTML(config, state) : deviationActivityHTML(config, state);
  }
  if (config.type === 'pathway-lab') return labActivityHTML(config, activity, labState(activity.id, config));
  const kit = LESSON_KIT[config.type];
  return kit ? kit.html(config, kitState(activity.id, kit, config)) : `<p class="report-error">Unknown activity type “${escapeHTML(String(config.type))}”.</p>`;
}

function refreshLessonNav() {
  const screen = lessonRun.screens[lessonRun.index];
  const next = lessonNextState(screen);
  const button = lessonRun.panel.querySelector('#lesson-next');
  if (button && next) button.disabled = !next.enabled;
  if (openTerm && !openTerm.isConnected) closeTerm(); // a kit's live region re-rendered under it
}

function wireActivity(activity) {
  const panel = lessonRun.panel;
  const config = lessonRun.lesson.interactives[activity.id];
  const kit = LESSON_KIT[config.type];
  if (kit) {
    const state = kitState(activity.id, kit, config);
    const root = panel.querySelector(`[data-testid="activity-${config.type}"]`);
    if (!root) return;
    kit.wire(root, config, state, ({ full = false } = {}) => {
      const live = root.querySelector('[data-kit-live]');
      if (!full && kit.live && live) {
        live.innerHTML = kit.live(config, state);
        refreshLessonNav();
        return root;
      }
      renderLesson();
      return panel.querySelector(`[data-testid="activity-${config.type}"]`);
    });
    return;
  }
  if (config.type === 'payoff-matrix') {
    const state = matrixState(activity.id);
    panel.querySelectorAll('[data-play-move]').forEach(button => button.addEventListener('click', () => {
      const row = Number(button.dataset.playMove);
      const col = opponentMove(config, state.history);
      state.history.push({ row, col, pay: config.payoffs[row][col] });
      renderLesson();
      (panel.querySelector('[data-play-move]') || panel.querySelector('#lesson-next'))?.focus();
    }));
    panel.querySelectorAll('[data-cell]').forEach(button => button.addEventListener('click', () => {
      state.selected = button.dataset.cell.split(',').map(Number);
      renderLesson();
      panel.querySelector('[data-deviation]:not([disabled])')?.focus();
    }));
    panel.querySelectorAll('[data-deviation]').forEach(button => button.addEventListener('click', () => {
      const key = state.selected.join(',');
      state.tests[key] = { ...(state.tests[key] || {}), [button.dataset.deviation]: true };
      renderLesson();
      (panel.querySelector('[data-deviation]:not([disabled])') || panel.querySelector(`[data-cell="${key}"]`))?.focus();
    }));
  }
  if (config.type === 'pathway-lab') {
    const state = labState(activity.id, config);
    panel.querySelectorAll('[data-practise]').forEach(button => button.addEventListener('click', () => {
      labPractise(config, state, labGoalState(state, activity.goal), button.dataset.practise);
      renderLesson();
      const again = panel.querySelector(`[data-practise="${button.dataset.practise}"]:not([disabled])`);
      (again || panel.querySelector('#lesson-next'))?.focus();
    }));
  }
}

/* ---------- screens ---------- */

function screenBodyHTML(screen) {
  const { lesson, slug } = lessonRun;
  const concept = screen.ci != null ? lesson.concepts[screen.ci] : null;
  switch (screen.kind) {
    case 'intro':
      return `<p class="lesson-scenario-name">${escapeHTML(lesson.scenario.name)}</p>
        ${narr(slug, 'intro.setup', lesson.scenario.setup, { tag: 'p', attrs: 'class="lesson-lead"' })}
        <p class="tutor-footnote">About ${lesson.minutes} minutes. Each idea comes as a story, then an explanation, then a worked example, and only after that a quick check. If you miss a check you get a short re-explanation and a second question.</p>
        <ol class="lesson-roadmap">${lesson.concepts.map(item => `<li>${escapeHTML(item.title)}</li>`).join('')}<li>Apply it to a new situation</li></ol>`;
    case 'hook': {
      const prediction = lessonRun.predictions[screen.ci];
      const predict = concept.predict
        ? `<div class="lesson-predict" data-testid="predict"><p class="eyebrow">QUICK GUESS · NOT SCORED</p><p class="mc-prompt" id="predict-prompt">${md(concept.predict.prompt)}</p>
            <div class="mc-options" role="group" aria-labelledby="predict-prompt">${concept.predict.options.map((option, index) => `<button type="button" class="mc-option ${prediction === index ? 'is-chosen' : ''}" data-predict="${index}" ${prediction != null ? 'disabled' : ''}><span class="mc-mark" aria-hidden="true">${prediction === index ? '•' : String.fromCharCode(65 + index)}</span><span class="mc-text">${md(option)}</span></button>`).join('')}</div>
            <div aria-live="polite">${prediction != null ? `<div class="lesson-reveal" data-testid="predict-reveal"><strong>Here’s what happens:</strong> ${narr(slug, `${concept.id}.predict.reveal`, concept.predict.reveal)}</div>` : ''}</div></div>`
        : '';
      return `${narr(slug, `${concept.id}.hook`, concept.hook, { tag: 'p', attrs: 'class="lesson-lead" data-testid="hook"' })}${predict}`;
    }
    case 'explain':
      return `${visualHTML(concept.visual, slug)}<div class="lesson-explain" data-testid="explain">${explainHTML(slug, concept)}</div>
        ${concept.analogy ? `<p class="lesson-analogy"><span class="eyebrow">ANALOGY</span> ${narr(slug, `${concept.id}.analogy`, concept.analogy)}</p>` : ''}
        ${sourcesHTML(concept.sources)}`;
    case 'example': {
      const revealed = lessonRun.exampleRevealed[screen.ci] || 1;
      const steps = concept.example.steps.slice(0, revealed);
      const current = steps[steps.length - 1];
      const matrix = concept.example.matrix ? matrixHTML(resolveMatrix(concept.example.matrix, lesson), { highlight: current.highlight || [] }) : '';
      return `<p class="lesson-example-title">${md(concept.example.title)}</p>${matrix}
        <ol class="lesson-steps" data-testid="example-steps" aria-live="polite">${steps.map((step, index) => narr(slug, `${concept.id}.example.${index}`, step.text, { tag: 'li', attrs: `class="${index === steps.length - 1 ? 'is-current' : ''}"` })).join('')}</ol>
        <p class="tutor-footnote">Step ${revealed} of ${concept.example.steps.length}</p>
        ${revealed >= concept.example.steps.length ? trailsHTML(concept) : ''}`;
    }
    case 'activity':
      return activityHTML(concept.activity);
    case 'check':
      return masteryHTML(concept.id, concept, concept);
    case 'transfer':
      return `${narr(slug, 'transfer.intro', lesson.transfer.intro, { tag: 'p', attrs: 'class="lesson-lead"' })}${masteryHTML('transfer', lesson.transfer, null)}`;
    case 'recap': {
      const keys = [...lesson.concepts.map(item => item.id), 'transfer'];
      const firstRight = keys.filter(key => lessonRun.firstTry[key] === 'clear').length;
      return `<div class="lesson-one-sentence" data-testid="recap"><span class="eyebrow">IN ONE SENTENCE</span>${narr(slug, 'recap', lesson.recap, { tag: 'p' })}</div>
        <ol class="lesson-takeaways">${lesson.concepts.map(item => `<li><strong>${escapeHTML(item.title)}.</strong> ${narr(slug, `${item.id}.takeaway`, item.takeaway)}</li>`).join('')}</ol>
        ${typeof recapHubHTML === 'function'
    ? recapHubHTML(lessonRun, { firstRight, answered: keys.filter(key => key in lessonRun.firstTry).length, total: keys.length })
    : `<p class="tutor-footnote" data-testid="recap-score">Right first time: ${firstRight} of ${keys.length}. Every check is scheduled for a quick spaced review, which will show up on the home screen when it’s due.</p>`}`;
    }
    default:
      return '';
  }
}

function lessonNextState(screen) {
  const concept = screen.ci != null ? lessonRun.lesson.concepts[screen.ci] : null;
  if (screen.kind === 'recap') return null;
  if (screen.kind === 'example') {
    const revealed = lessonRun.exampleRevealed[screen.ci] || 1;
    if (revealed < concept.example.steps.length) return { label: 'Next step →', enabled: true };
  }
  if (screen.kind === 'activity') return { label: 'Continue →', enabled: activityComplete(concept.activity) };
  if (screen.kind === 'check') return { label: 'Continue →', enabled: getCheckState(concept.id).done };
  if (screen.kind === 'transfer') return { label: 'See the recap →', enabled: getCheckState('transfer').done };
  if (screen.kind === 'intro') return { label: 'Start →', enabled: true };
  if (screen.kind === 'example' && lessonRun.screens[lessonRun.index + 1]?.kind === 'check') return { label: 'Ready for a check →', enabled: true };
  return { label: 'Continue →', enabled: true };
}

function renderLesson({ focus = false, initial = false } = {}) {
  const run = lessonRun;
  if (!run) return;
  const screen = run.screens[run.index];
  const concept = screen.ci != null ? run.lesson.concepts[screen.ci] : null;
  const where = lessonPlaceLabel(run.lesson, screen);
  const heading = concept ? concept.title : screen.kind === 'intro' ? run.lesson.title : LESSON_STAGE_LABELS[screen.kind];
  const pct = Math.round((run.index + 1) / run.screens.length * 100);
  const next = lessonNextState(screen);
  closeTerm();
  const segments = [...run.lesson.concepts.map((item, ci) => ({ label: item.title, ci })), { label: 'Apply it', ci: 'transfer' }];
  const activeSegment = concept ? screen.ci : screen.kind === 'transfer' || screen.kind === 'recap' ? 'transfer' : -1;
  run.panel.innerHTML = `
    <div class="visual-lesson-header lesson-header">
      <div><span class="tutor-kicker" data-testid="lesson-stage">${escapeHTML(where)} · ${escapeHTML(LESSON_STAGE_LABELS[screen.kind])}</span>
      <h2 id="lesson-heading" tabindex="-1">${escapeHTML(heading)}</h2></div>
    </div>
    <div class="lesson-progress" role="progressbar" aria-label="Lesson progress" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-valuetext="Screen ${run.index + 1} of ${run.screens.length}"><span style="width:${pct}%"></span></div>
    <ol class="lesson-segments" aria-label="Lesson outline">${segments.map(segment => {
      const done = typeof segment.ci === 'number' ? (activeSegment === 'transfer' || (typeof activeSegment === 'number' && segment.ci < activeSegment)) : screen.kind === 'recap';
      const current = segment.ci === activeSegment;
      return `<li class="${current ? 'is-current' : ''} ${done ? 'is-done' : ''}" ${current ? 'aria-current="step"' : ''}>${escapeHTML(segment.label)}</li>`;
    }).join('')}</ol>
    <div class="lesson-screen" data-testid="lesson-screen" data-lesson-slug="${escapeHTML(run.slug)}" data-screen="${screen.kind}" ${concept ? `data-concept="${escapeHTML(concept.id)}"` : ''}>${screenBodyHTML(screen)}</div>
    <div class="lesson-nav">
      <button type="button" class="button button-quiet" id="lesson-back" ${run.index === 0 ? 'disabled' : ''}>← Back</button>
      ${next ? `<button type="button" class="button button-primary" id="lesson-next" ${next.enabled ? '' : 'disabled'}>${escapeHTML(next.label)}</button>` : ''}
    </div>`;
  wireLesson(screen, concept);
  if (focus) run.panel.querySelector('#lesson-heading')?.focus({ preventScroll: false });
  // Narration (narration-player.js): a new screen key stops audio; a re-render of the same screen keeps it.
  window.narration?.refresh(run.panel.querySelector('[data-testid="lesson-screen"]'), `${run.slug}:${run.index}`);
  run.onRender?.(run, { initial });
}

function goToLessonScreen(index) {
  lessonRun.index = Math.max(0, Math.min(lessonRun.screens.length - 1, index));
  renderLesson({ focus: true });
  lessonRun.panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function wireLesson(screen, concept) {
  const panel = lessonRun.panel;
  panel.querySelector('#lesson-back')?.addEventListener('click', () => goToLessonScreen(lessonRun.index - 1));
  panel.querySelector('#lesson-next')?.addEventListener('click', () => {
    if (screen.kind === 'example') {
      const revealed = lessonRun.exampleRevealed[screen.ci] || 1;
      if (revealed < concept.example.steps.length) {
        lessonRun.exampleRevealed[screen.ci] = revealed + 1;
        renderLesson();
        panel.querySelector('#lesson-next')?.focus();
        return;
      }
    }
    goToLessonScreen(lessonRun.index + 1);
  });
  panel.querySelectorAll('[data-predict]').forEach(button => button.addEventListener('click', () => {
    lessonRun.predictions[screen.ci] = Number(button.dataset.predict);
    renderLesson();
    panel.querySelector('#lesson-next')?.focus();
  }));
  if (screen.kind === 'check' || screen.kind === 'transfer') {
    const key = screen.kind === 'transfer' ? 'transfer' : concept.id;
    panel.querySelectorAll('[data-option-index]').forEach(button => button.addEventListener('click', () => handleMasteryPick(key, Number(button.dataset.optionIndex))));
    panel.querySelector('#mc-retry')?.addEventListener('click', () => {
      getCheckState(key).stage = 'retry';
      renderLesson();
      panel.querySelector('#mc-prompt')?.setAttribute('tabindex', '-1');
      panel.querySelector('#mc-prompt')?.focus();
    });
  }
  if (screen.kind === 'activity') wireActivity(concept.activity);
}

/* ---------- Review mode (formerly "Tutor mode"): the lesson's multiple-choice checks ---------- */
/*
 * Review mode never asks for free text and never quizzes on something the lesson hasn't taught:
 * it re-asks the lesson's own checks, with the same per-option feedback and the same mastery
 * gate (a miss → a different question on the same idea, which must be answered correctly).
 * Two entry points share one card (tutorMC):
 *   - spaced review: due `lesson:<key>` checks, shown first, one at a time;
 *   - practice: pick any idea from the list.
 * The FIRST answer of each card is recorded with recordCheckRating (clear/revisit), and
 * progress.lessonReviews[key] counts how often an item was reviewed so the starting question
 * alternates between the pair (the lesson itself opened with `check`, so review opens with `retry`).
 */

let tutorMC = null;

function lessonTutorItems(slug) {
  const lesson = lessonFor(slug);
  if (!lesson) return [];
  return [...lesson.concepts.map(concept => ({ key: `${LESSON_REVIEW_PREFIX}${concept.id}`, id: concept.id, title: concept.title, pair: concept, concept })),
    { key: `${LESSON_REVIEW_PREFIX}transfer`, id: 'transfer', title: 'Apply it to a new situation', pair: lesson.transfer, concept: null }];
}

function lessonReviewItems(slug, includeKey) {
  const progress = tutorState[slug];
  if (!progress?.checks) return [];
  return lessonTutorItems(slug).filter(item => {
    const check = progress.checks[item.key];
    return check && (check.dueAt <= Date.now() || item.key === includeKey);
  });
}

function resetLessonTutor() {
  tutorMC = null;
}

function isLessonTutorIdle() {
  return !tutorMC || tutorMC.mode !== 'practice';
}

function firstStageFor(progress, key) {
  return ((progress.lessonReviews || {})[key] || 0) % 2 === 0 ? 'retry' : 'check';
}

function startTutorMC(slug, key, mode) {
  const progress = getTutorProgress(slug);
  const first = firstStageFor(progress, key);
  tutorMC = { slug, key, mode, first, stage: first, picks: { check: [], retry: [] }, recorded: false };
}

function tutorMCHTML(slug, item, state, kicker) {
  const mc = item.pair[state.stage];
  const picks = state.picks[state.stage];
  const solved = picks.some(index => mc.options[index].correct);
  const locked = state.stage === state.first ? picks.length > 0 : solved;
  const lastIndex = picks[picks.length - 1];
  const last = picks.length ? mc.options[lastIndex] : null;
  const where = { slug, key: item.id, stage: state.stage, index: lastIndex };
  let after = '';
  if (last && !last.correct) {
    after = state.stage === state.first
      ? `<p class="tutor-footnote">Logged to revisit, so it comes back tomorrow.</p><button type="button" class="button button-quiet" id="tutor-mc-retry">Try a different question on this idea →</button>`
      : '<p class="tutor-footnote">Read the feedback, then choose another answer.</p>';
  } else if (solved) {
    const note = state.stage === state.first ? 'Logged as clear. Each correct review in a row lengthens the gap before the next one.' : 'Good. This idea stays scheduled for tomorrow because the first answer missed.';
    after = `<p class="tutor-footnote">${note}</p><button type="button" class="button button-primary" id="tutor-mc-done">${state.mode === 'review' ? 'Next →' : 'Back to the list'}</button>`;
  }
  const matrix = mc.matrix ? matrixHTML(resolveMatrix(mc.matrix, lessonFor(slug))) : '';
  const reread = state.stage !== state.first && item.concept
    ? `<details class="lesson-reread"><summary>Re-read the explanation</summary>${explainHTML(slug, item.concept)}</details>`
    : '';
  return `<section class="practice-card lesson-review" data-lesson-slug="${escapeHTML(slug)}" data-testid="${state.mode === 'review' ? 'lesson-review' : 'tutor-practice'}" data-mc-key="${escapeHTML(item.key)}" data-mc-stage="${state.stage}">
    <div class="tutor-kicker">${kicker}</div>
    ${state.mode === 'practice' ? '<button class="text-button practice-back" id="tutor-mc-back" type="button">← Back to the list</button>' : ''}
    <p class="diagnostic-skill">${escapeHTML(item.title)}</p>
    ${state.stage !== state.first ? '<p class="mc-retry-banner" data-testid="retry-banner">Second question, same idea. Answer this one correctly to move on.</p>' : ''}
    ${matrix}
    <p class="mc-prompt" id="review-prompt" data-testid="mc-prompt">${md(mc.prompt)}</p>
    <div class="mc-options" role="group" aria-labelledby="review-prompt">${mcOptionsHTML(mc, picks, locked)}</div>
    <div id="mc-feedback" class="mc-feedback-region" aria-live="polite" tabindex="-1">${mcFeedbackHTML(last, where)}${after}</div>
    ${reread}
  </section>`;
}

// Spaced review: shown above everything else while lesson checks are due.
function renderLessonReviewSection(slug) {
  if (tutorMC && tutorMC.slug !== slug) tutorMC = null;
  if (tutorMC?.mode === 'practice') return '';
  const items = lessonReviewItems(slug, tutorMC?.key);
  if (!items.length) { tutorMC = null; return ''; }
  if (!tutorMC) startTutorMC(slug, items[0].key, 'review');
  const item = items.find(entry => entry.key === tutorMC.key) || items[0];
  const due = items.filter(entry => entry.key !== item.key || !tutorMC.recorded).length;
  return tutorMCHTML(slug, item, tutorMC, `SPACED REVIEW · LESSON CHECK${due > 1 ? ` · ${due} DUE` : ''}`);
}

// Practice list (or the practice card while one is open).
function renderLessonTutor(slug) {
  const items = lessonTutorItems(slug);
  if (!items.length) return '';
  const progress = getTutorProgress(slug);
  if (tutorMC?.mode === 'practice') {
    const item = items.find(entry => entry.key === tutorMC.key);
    return tutorMCHTML(slug, item, tutorMC, 'PRACTICE · MULTIPLE CHOICE');
  }
  const tried = items.some(item => progress.checks[item.key]);
  const first = tried ? '' : `<section class="practice-card tutor-lesson-first" data-testid="tutor-lesson-first"><div class="tutor-kicker">START WITH THE LESSON</div><p>Review only asks about what the lesson teaches, so nothing is asked before it has been explained. Take the lesson first, then come back here.</p><button type="button" class="button button-primary" id="tutor-start-lesson">Go to the lesson →</button></section>`;
  const status = item => {
    const check = progress.checks[item.key];
    if (!check) return { label: 'Not answered yet', cls: '' };
    if (check.dueAt <= Date.now()) return { label: 'Review due', cls: 'due' };
    return check.rating === 'clear' ? { label: 'Clear', cls: 'clear' } : { label: 'To revisit', cls: 'due' };
  };
  return `${first}<section class="skill-map" data-testid="tutor-practice-list">
    <div class="section-heading"><div><span class="eyebrow">PRACTICE · ${items.length} IDEAS</span><h2>${tried ? 'Pick an idea to practise' : 'Or practise the questions now'}</h2></div></div>
    <div class="skill-grid">${items.map((item, index) => {
      const st = status(item);
      return `<button class="skill-card" data-lesson-practice="${escapeHTML(item.key)}" type="button"><span class="skill-card-top"><span>${item.id === 'transfer' ? 'APPLY IT' : `IDEA 0${index + 1}`}</span><span class="skill-status ${st.cls}" data-testid="practice-status">${st.label}</span></span><strong>${escapeHTML(item.title)}</strong><span class="skill-card-action">Practise →</span></button>`;
    }).join('')}</div>
  </section>`;
}

function wireLessonTutor(slug, rerender, startLessonFromTutor) {
  const panel = document.querySelector('#tutor-panel');
  panel.querySelector('#tutor-start-lesson')?.addEventListener('click', startLessonFromTutor);
  panel.querySelectorAll('[data-lesson-practice]').forEach(button => button.addEventListener('click', () => {
    startTutorMC(slug, button.dataset.lessonPractice, 'practice');
    rerender();
    panel.querySelector('#review-prompt')?.setAttribute('tabindex', '-1');
    document.querySelector('#review-prompt')?.focus();
  }));
  if (!tutorMC) return;
  const card = panel.querySelector('[data-mc-key]');
  if (!card) return;
  const item = lessonTutorItems(slug).find(entry => entry.key === tutorMC.key);
  card.querySelectorAll('[data-option-index]').forEach(button => button.addEventListener('click', () => {
    const state = tutorMC;
    const index = Number(button.dataset.optionIndex);
    const correct = Boolean(item.pair[state.stage].options[index].correct);
    state.picks[state.stage].push(index);
    if (!state.recorded) {
      const progress = getTutorProgress(slug);
      recordCheckRating(progress, state.key, correct ? 'clear' : 'revisit');
      progress.lessonReviews = progress.lessonReviews || {};
      progress.lessonReviews[state.key] = (progress.lessonReviews[state.key] || 0) + 1;
      state.recorded = true;
      persistTutorState();
    }
    rerender();
    document.querySelector('#mc-feedback')?.focus();
  }));
  card.querySelector('#tutor-mc-retry')?.addEventListener('click', () => {
    tutorMC.stage = tutorMC.first === 'check' ? 'retry' : 'check';
    rerender();
    document.querySelector('#review-prompt')?.setAttribute('tabindex', '-1');
    document.querySelector('#review-prompt')?.focus();
  });
  const close = () => { tutorMC = null; rerender(); };
  card.querySelector('#tutor-mc-done')?.addEventListener('click', close);
  card.querySelector('#tutor-mc-back')?.addEventListener('click', close);
}

// Review's feedback is the lesson's own (mcFeedbackHTML, with `where.index` = the AUTHORED option index),
// so it carries the lesson's narration id and plays the clip already baked for it: tap-to-play, word
// highlighting, and the autoplay setting, through the same player. Only the feedback region is handed to
// the player, so the question and options stay un-narrated. Which topics play is data-driven: the player
// only wraps ids that narration/manifest.json has a clip for. One player "screen" per card question
// (mode, item, stage): a new question stops the audio; the feedback appearing on it is "fresh" (autoplays).
function narrateLessonTutor(slug) {
  const region = tutorMC ? document.querySelector('#tutor-panel [data-mc-key] #mc-feedback') : null;
  if (!region) { window.narration?.stop(); return; }
  window.narration?.refresh(region, `review:${slug}:${tutorMC.mode}:${tutorMC.key}:${tutorMC.stage}`);
}
