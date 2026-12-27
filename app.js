const topics = [
  { slug: 'mimetic-desire', title: 'Mimetic desire', category: 'Wanting', related: ['psychology-of-status', 'how-advertising-creates-desire', 'the-art-of-persuasion'] },
  { slug: 'game-theory', title: 'Game theory', category: 'Systems', collections: ['Worldview Patch', 'Life Changing'], related: ['evolution-of-cooperation', 'incentive-design', 'psychology-of-risk', 'probability'] },
  { slug: 'psychology-of-status', title: 'The psychology of status', category: 'People', related: ['mimetic-desire', 'how-taste-develops', 'economics-of-attention'] },
  { slug: 'how-money-is-created', title: 'How money is created', category: 'Systems', related: ['incentive-design', 'game-theory', 'economics-of-attention'] },
  { slug: 'incentive-design', title: 'Incentive design', category: 'Systems', related: ['game-theory', 'evolution-of-cooperation', 'why-people-obey-authority'] },
  { slug: 'how-cults-gain-followers', title: 'How cults gain followers', category: 'People', related: ['why-people-obey-authority', 'psychology-of-crowds', 'the-art-of-persuasion'] },
  { slug: 'evolution-of-cooperation', title: 'The evolution of cooperation', category: 'Systems', related: ['game-theory', 'incentive-design', 'psychology-of-crowds'] },
  { slug: 'economics-of-attention', title: 'The economics of attention', category: 'Systems', related: ['how-advertising-creates-desire', 'psychology-of-status', 'power-laws', 'network-effects'] },
  { slug: 'power-laws', title: 'Power laws', category: 'Systems', related: ['economics-of-attention', 'how-money-is-created', 'how-cities-shape-behaviour', 'network-effects'] },
  { slug: 'why-civilizations-collapse', title: 'Why civilizations collapse', category: 'History', related: ['how-cities-shape-behaviour', 'evolution-of-cooperation', 'incentive-design'] },
  { slug: 'how-memory-rewrites-itself', title: 'How memory rewrites itself', category: 'Mind', related: ['psychology-of-crowds', 'the-art-of-persuasion', 'science-of-expertise', 'retrieval-and-spacing'] },
  { slug: 'psychology-of-crowds', title: 'The psychology of crowds', category: 'People', related: ['why-people-obey-authority', 'evolution-of-cooperation', 'history-of-propaganda', 'why-groups-polarize'] },
  { slug: 'science-of-expertise', title: 'The science of expertise', category: 'Mind', related: ['psychology-of-risk', 'psychology-of-status', 'the-art-of-persuasion'] },
  { slug: 'how-cities-shape-behaviour', title: 'How cities shape behaviour', category: 'History', related: ['why-civilizations-collapse', 'psychology-of-crowds', 'power-laws'] },
  { slug: 'history-of-propaganda', title: 'The history of propaganda', category: 'History', related: ['psychology-of-crowds', 'how-advertising-creates-desire', 'the-art-of-persuasion'] },
  { slug: 'how-advertising-creates-desire', title: 'How advertising creates desire', category: 'Wanting', related: ['mimetic-desire', 'economics-of-attention', 'psychology-of-status'] },
  { slug: 'why-people-obey-authority', title: 'Why people obey authority', category: 'People', related: ['how-cults-gain-followers', 'incentive-design', 'psychology-of-crowds'] },
  { slug: 'psychology-of-risk', title: 'The psychology of risk', category: 'Mind', related: ['science-of-expertise', 'game-theory', 'how-memory-rewrites-itself'] },
  { slug: 'how-taste-develops', title: 'How taste develops', category: 'Wanting', related: ['psychology-of-status', 'mimetic-desire', 'how-advertising-creates-desire'] },
  { slug: 'the-art-of-persuasion', title: 'The art of persuasion', category: 'Wanting', related: ['history-of-propaganda', 'how-advertising-creates-desire', 'how-memory-rewrites-itself'] },
  { slug: 'network-effects', title: 'Network effects', category: 'Systems', related: ['economics-of-attention', 'power-laws', 'game-theory', 'how-cities-shape-behaviour'] },
  { slug: 'why-groups-polarize', title: 'Why groups polarize', category: 'People', related: ['psychology-of-crowds', 'history-of-propaganda', 'economics-of-attention', 'psychology-of-status'] },
  { slug: 'neuroplasticity', title: 'Neuroplasticity', category: 'Mind', collections: ['Life Changing'], related: ['science-of-habits', 'deliberate-practice', 'science-of-sleep', 'how-exercise-changes-your-brain'] },
  { slug: 'behavioral-economics', title: 'Behavioral economics', category: 'Systems', collections: ['Life Changing'], related: ['cognitive-biases', 'loss-aversion', 'opportunity-cost', 'game-theory'] },
  { slug: 'cognitive-biases', title: 'Cognitive biases', category: 'Mind', collections: ['Life Changing'], related: ['probability', 'loss-aversion', 'psychology-of-risk', 'spotlight-effect'] },
  { slug: 'science-of-habits', title: 'The science of habits', category: 'Learning', collections: ['Life Changing'], related: ['science-of-motivation', 'deliberate-practice', 'neuroplasticity', 'science-of-sleep'] },
  { slug: 'science-of-sleep', title: 'The science of sleep', category: 'Health', collections: ['Life Changing'], related: ['how-memory-rewrites-itself', 'science-of-stress', 'how-exercise-changes-your-brain', 'science-of-habits'] },
  { slug: 'how-exercise-changes-your-brain', title: 'How exercise changes your brain', category: 'Health', collections: ['Life Changing'], related: ['neuroplasticity', 'science-of-sleep', 'science-of-stress', 'science-of-motivation'] },
  { slug: 'compound-interest', title: 'Compound interest', category: 'Finance', collections: ['Life Changing'], related: ['opportunity-cost', 'probability', 'how-money-is-created', 'behavioral-economics'] },
  { slug: 'spotlight-effect', title: 'The spotlight effect', category: 'Mind', collections: ['Life Changing'], related: ['psychology-of-status', 'psychology-of-influence', 'cognitive-biases', 'psychology-of-crowds'] },
  { slug: 'loss-aversion', title: 'Loss aversion', category: 'Mind', collections: ['Life Changing'], related: ['psychology-of-risk', 'behavioral-economics', 'psychology-of-regret', 'game-theory'] },
  { slug: 'hedonic-treadmill', title: 'The hedonic treadmill', category: 'Mind', collections: ['Life Changing'], related: ['harvard-happiness-study', 'psychology-of-regret', 'science-of-motivation', 'psychology-of-status'] },
  { slug: 'psychology-of-regret', title: 'The psychology of regret', category: 'Mind', collections: ['Life Changing'], related: ['loss-aversion', 'opportunity-cost', 'hedonic-treadmill', 'psychology-of-risk'] },
  { slug: 'harvard-happiness-study', title: 'The Harvard happiness study', category: 'People', collections: ['Life Changing'], related: ['science-of-stress', 'hedonic-treadmill', 'psychology-of-influence', 'psychology-of-status'] },
  { slug: 'deliberate-practice', title: 'Deliberate practice', category: 'Learning', collections: ['Life Changing'], related: ['science-of-expertise', 'science-of-habits', 'neuroplasticity', 'science-of-motivation', 'retrieval-and-spacing'] },
  { slug: 'probability', title: 'Probability', category: 'Systems', collections: ['Life Changing'], related: ['game-theory', 'psychology-of-risk', 'cognitive-biases', 'power-laws', 'regression-to-the-mean'] },
  { slug: 'systems-thinking', title: 'Systems thinking', category: 'Systems', collections: ['Life Changing'], related: ['how-cities-shape-behaviour', 'why-civilizations-collapse', 'incentive-design', 'evolution-of-cooperation'] },
  { slug: 'science-of-motivation', title: 'The science of motivation', category: 'Learning', collections: ['Life Changing'], related: ['science-of-habits', 'deliberate-practice', 'incentive-design', 'science-of-sleep'] },
  { slug: 'psychology-of-influence', title: 'The psychology of influence', category: 'People', collections: ['Life Changing'], related: ['the-art-of-persuasion', 'psychology-of-crowds', 'why-people-obey-authority', 'spotlight-effect'] },
  { slug: 'opportunity-cost', title: 'Opportunity cost', category: 'Systems', collections: ['Life Changing'], related: ['compound-interest', 'probability', 'psychology-of-regret', 'game-theory'] },
  { slug: 'science-of-stress', title: 'The science of stress', category: 'Health', collections: ['Life Changing'], related: ['science-of-sleep', 'how-exercise-changes-your-brain', 'psychology-of-risk', 'science-of-motivation', 'the-placebo-effect'] },
  { slug: 'regression-to-the-mean', title: 'Regression to the mean', category: 'Systems', collections: ['Life Changing'], related: ['probability', 'cognitive-biases', 'the-placebo-effect', 'science-of-expertise'] },
  { slug: 'the-placebo-effect', title: 'The placebo effect', category: 'Health', collections: ['Life Changing'], related: ['regression-to-the-mean', 'science-of-stress', 'cognitive-biases', 'how-memory-rewrites-itself'] },
  { slug: 'retrieval-and-spacing', title: 'How to make learning stick', category: 'Learning', collections: ['Life Changing'], related: ['how-memory-rewrites-itself', 'deliberate-practice', 'science-of-habits', 'science-of-sleep'] },
  { slug: 'evolution-of-tools', title: 'The evolution of tools', category: 'History', collections: ['Origins'], related: ['history-of-metallurgy', 'why-civilizations-collapse', 'evolution-of-cooperation', 'how-cities-shape-behaviour'] },
  { slug: 'history-of-metallurgy', title: 'How humans mastered metal', category: 'History', collections: ['Origins'], related: ['evolution-of-tools', 'why-civilizations-collapse', 'how-money-is-created', 'incentive-design'] },
];

const pathways = [
  { title: 'Why we want what we want', description: 'Follow desire from imitation to identity, taste, and advertising.', collections: ['Worldview Patch'], topics: ['mimetic-desire', 'psychology-of-status', 'how-taste-develops', 'how-advertising-creates-desire', 'the-art-of-persuasion'] },
  { title: 'How groups hold together', description: 'A trail through cooperation, incentives, authority, crowds, and polarization.', collections: ['Worldview Patch'], topics: ['game-theory', 'evolution-of-cooperation', 'incentive-design', 'why-people-obey-authority', 'psychology-of-crowds', 'why-groups-polarize'] },
  { title: 'Who gets heard—and believed?', description: 'Explore attention, networks, memory, expertise, and risk.', collections: ['Worldview Patch'], topics: ['economics-of-attention', 'network-effects', 'power-laws', 'science-of-expertise', 'how-memory-rewrites-itself', 'psychology-of-risk'] },
  { title: 'Build the conditions for learning', description: 'Connect practice, study methods, habits, motivation, sleep, and the brain.', collections: ['Life Changing'], topics: ['science-of-habits', 'deliberate-practice', 'retrieval-and-spacing', 'science-of-motivation', 'neuroplasticity', 'science-of-sleep', 'how-exercise-changes-your-brain'] },
  { title: 'Think more clearly about choices', description: 'Move from probability, regression, and biases to costs, regret, and compounding.', collections: ['Life Changing'], topics: ['probability', 'regression-to-the-mean', 'cognitive-biases', 'behavioral-economics', 'loss-aversion', 'opportunity-cost', 'psychology-of-regret', 'compound-interest'] },
  { title: 'Mind, body, and wellbeing', description: 'Explore stress, attention, adaptation, relationships, and expectation.', collections: ['Life Changing'], topics: ['science-of-stress', 'science-of-sleep', 'how-exercise-changes-your-brain', 'spotlight-effect', 'hedonic-treadmill', 'harvard-happiness-study', 'the-placebo-effect'] },
  { title: 'From stone to steel', description: 'Follow tools from knapped stone and fire to bronze, iron and modern steel.', collections: ['Origins'], topics: ['evolution-of-tools', 'history-of-metallurgy'] },
];

// Category accents are chart tokens from styles.css (light + dark), never literals.
const colors = { Wanting: 'var(--rh-chart-1)', Systems: 'var(--rh-chart-2)', People: 'var(--rh-chart-4)', History: 'var(--rh-chart-8)', Mind: 'var(--rh-chart-5)', Learning: 'var(--rh-chart-7)', Health: 'var(--rh-chart-6)', Finance: 'var(--rh-chart-3)', Mine: 'var(--rh-accent-2)' }; // Mine: the learner's own modules (modules.js)
// localStorage keys (unchanged names: devices and the sync bookkeeping already hold them).
//   readKey    the LEGACY "Mark as explored" set — kept and synced, shown as "explored (legacy)"
//   tutorKey   spaced-review state of Review mode (formerly "Tutor mode")
//   lessonKey  per-topic lesson records: resume place + completion (see "lesson records" below)
const readKey = 'rabbit-hole-field-guide-read-v1';
const readTopics = new Set(JSON.parse(localStorage.getItem(readKey) || '[]'));
const tutorKey = 'rabbit-hole-field-guide-tutor-v1';
const tutorState = JSON.parse(localStorage.getItem(tutorKey) || '{}');
const lessonKey = 'rabbit-hole-lessons-v1';
const lessonRecords = readLessonRecords();
// Lessons of the side sections (sections-data.js). They open like any lesson but are not in `topics`,
// so nothing that lists, counts, searches or recommends topics sees them.
const sectionLessons = (window.sectionData || []).flatMap(section => section.lessons);
const findTopic = slug => topics.find(topic => topic.slug === slug) || sectionLessons.find(topic => topic.slug === slug);
const nav = document.querySelector('#topic-nav');
const grid = document.querySelector('#topic-grid');
const search = document.querySelector('#search');
const homeView = document.querySelector('#home-view');
const topicView = document.querySelector('#topic-view');
const lessonPanel = document.querySelector('#lesson');
const tutorPanel = document.querySelector('#tutor-panel');
const reportPanel = document.querySelector('#report-panel');
let activeTopic = null;
let activeTrail = null;      // pathway index the open lesson was reached from, or null
let view = 'lesson';         // inside the topic view: 'lesson' | 'review' | 'report'
let openedRecordAt = 0;      // updatedAt of the open lesson's record as THIS tab last opened or saved it
let activeCollection = 'All';
let collectionOverviewLoaded = false;

function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
}

function inlineMarkdown(text) {
  let out = escapeHTML(text);
  out = out.replace(/\[([^\]]+)\]\(((?!https?:\/\/)[^)\s]+\.md(?:#[^)\s]*)?)\)/gi, (match, label, file) => {
    let name = file.split('/').pop().split('#')[0].replace(/\.md$/i, '').toLowerCase();
    try { name = decodeURIComponent(name); } catch {}
    const aliases = { cooperation: 'evolution-of-cooperation', status: 'psychology-of-status', attention: 'economics-of-attention' };
    const slug = aliases[name] || name;
    return topics.some(topic => topic.slug === slug) ? `<button class="inline-topic-link" data-topic="${slug}" type="button">${label} ↗</button>` : label;
  });
  out = out.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
  out = out.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\*(.+?)\*/g, '<em>$1</em>').replace(/`([^`]+)`/g, '<code>$1</code>');
  return out;
}

function markdownToHTML(markdown) {
  const lines = markdown.replace(/\r/g, '').split('\n');
  const blocks = [];
  let paragraph = [];
  let list = [];
  let listType = '';
  const flushParagraph = () => {
    if (paragraph.length) blocks.push(`<p>${inlineMarkdown(paragraph.join(' '))}</p>`);
    paragraph = [];
  };
  const flushList = () => {
    if (list.length) blocks.push(`<${listType}>${list.map(item => `<li>${inlineMarkdown(item)}</li>`).join('')}</${listType}>`);
    list = [];
    listType = '';
  };
  const renderTable = rows => {
    const cells = row => row.trim().replace(/^\||\|$/g, '').split('|').map(cell => cell.trim());
    const header = cells(rows[0]);
    const body = rows.slice(1).filter(row => !/^\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?$/.test(row.trim()));
    return `<div class="table-scroll"><table><thead><tr>${header.map(cell => `<th>${inlineMarkdown(cell)}</th>`).join('')}</tr></thead><tbody>${body.map(row => `<tr>${cells(row).map(cell => `<td>${inlineMarkdown(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  };
  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const trimmed = line.trim();
    const heading = /^(#{1,3})\s+(.+)$/.exec(trimmed);
    const bullet = /^[-*+]\s+(.+)$/.exec(trimmed);
    const numbered = /^\d+[.)]\s+(.+)$/.exec(trimmed);
    if (trimmed.startsWith('|')) {
      flushParagraph(); flushList();
      const rows = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) rows.push(lines[i++]);
      i -= 1;
      blocks.push(renderTable(rows));
      continue;
    }
    if (!trimmed) { flushParagraph(); flushList(); continue; }
    if (heading) {
      flushParagraph(); flushList();
      const level = Math.min(heading[1].length + 1, 4);
      blocks.push(`<h${level}>${inlineMarkdown(heading[2])}</h${level}>`);
    } else if (bullet || numbered) {
      flushParagraph();
      const nextType = bullet ? 'ul' : 'ol';
      if (list.length && listType !== nextType) flushList();
      listType = nextType;
      list.push((bullet || numbered)[1]);
    } else if (/^---+$/.test(trimmed)) {
      flushParagraph(); flushList(); blocks.push('<hr>');
    } else if (/^>\s?/.test(trimmed)) {
      flushParagraph(); flushList(); blocks.push(`<blockquote>${inlineMarkdown(trimmed.replace(/^>\s?/, ''))}</blockquote>`);
    } else {
      flushList(); paragraph.push(trimmed);
    }
  }
  flushParagraph(); flushList();
  return blocks.join('\n');
}

function markdownToSections(markdown) {
  const sections = [];
  let current = null;
  for (const line of markdown.replace(/\r/g, '').split('\n')) {
    const heading = /^##\s+(.+)$/.exec(line.trim());
    if (heading) {
      if (current) sections.push(current);
      current = { title: heading[1], lines: [] };
    } else if (/^#\s+/.test(line.trim()) && !current) {
      continue;
    } else {
      if (!current) current = { title: 'Start here', lines: [] };
      current.lines.push(line);
    }
  }
  if (current) sections.push(current);
  const useful = sections.filter(section => section.lines.join('').trim());
  if (!useful.length) return `<div class="section-content">${markdownToHTML(markdown)}</div>`;
  return useful.map((section, index) => `<details class="guide-section" ${index === 0 ? 'open' : ''}><summary>${inlineMarkdown(section.title)}</summary><div class="section-content">${markdownToHTML(section.lines.join('\n'))}</div></details>`).join('');
}

/* ---------- lesson records: where each lesson is, and whether it is completed ---------- */
/*
 * lessonRecords[slug] = { screen, index, updatedAt, completedAt, firstTry, state } (localStorage
 * `lessonKey`, synced through the progress document's `lessons` — see progress-merge.js):
 *   screen/index  the stable screen key to resume at (+ its index, a hint for when it is gone)
 *   state         the run's own state (checks, first-try ratings, guesses, activities)
 *   updatedAt     the last time the learner MOVED or ACTED in it (merge: latest wins)
 *   completedAt   the first time the recap was reached (merge: earliest wins; never cleared by
 *                 "Start over", only by "Reset lesson progress")
 *   firstTry      {correct, total} of the latest run that reached the recap
 * Completed = has completedAt. The old manual "Mark as explored" set (`readKey`) is kept and synced
 * untouched, and shown only as "explored (legacy)": it never counts as completed — reading the
 * report was not taking the lesson.
 */
const LESSON_STATE_BUDGET = 6000; // chars of JSON; the server refuses a lesson state over 8 KiB

function lessonRecord(slug) {
  return lessonRecords[slug] || null;
}

function isCompleted(slug) {
  return Boolean(lessonRecords[slug]?.completedAt);
}

const screensCache = {};
function screensFor(slug) {
  const lesson = lessonFor(slug);
  if (!lesson) return null;
  if (!screensCache[slug]) screensCache[slug] = buildLessonScreens(lesson);
  return screensCache[slug];
}

// {status: 'not-started'|'in-progress'|'completed', inProgress, place, ideaN, ideaCount, fraction, completedAt}
function lessonStatus(slug) {
  const record = lessonRecord(slug);
  const lesson = lessonFor(slug);
  const ideaCount = lesson ? lesson.concepts.length : 0;
  const out = { status: 'not-started', inProgress: false, place: '', ideaN: 0, ideaCount, fraction: 0, completedAt: record?.completedAt || null };
  if (!record || !lesson) return out;
  const screens = screensFor(slug);
  const index = resolveLessonScreen(screens, record);
  const screen = screens[index];
  out.fraction = index / (screens.length - 1);
  out.inProgress = screen.kind !== 'recap';
  out.ideaN = screen.ci != null ? screen.ci + 1 : screen.kind === 'intro' ? 1 : ideaCount;
  out.place = screen.kind === 'transfer' ? 'applying it' : `idea ${out.ideaN} of ${ideaCount}`;
  out.status = out.completedAt ? 'completed' : out.inProgress ? 'in-progress' : 'not-started';
  return out;
}

function formatDay(ms) {
  return new Date(ms).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

function persistLessonRecords() {
  localStorage.setItem(lessonKey, JSON.stringify(lessonRecords));
  announceProgressChange();
}

function saveLessonRecord(slug, patch) {
  const now = Date.now();
  const previous = lessonRecords[slug] || { screen: 'intro', index: 0, completedAt: null, firstTry: null, state: null };
  lessonRecords[slug] = { ...previous, ...patch, updatedAt: Math.max(now, (previous.updatedAt || 0) + 1) };
  persistLessonRecords();
  return lessonRecords[slug];
}

// After every render of the open lesson: header, and (unless it is the render that opened the
// lesson, which changes nothing) the saved place. Reaching the recap completes the lesson.
function onLessonRender(run, { initial }) {
  if (run !== lessonRun || run.slug !== activeTopic?.slug) return;
  const screen = run.screens[run.index];
  renderLessonHeader(run);
  const record = lessonRecord(run.slug);
  const atRecap = screen.kind === 'recap';
  const complete = atRecap && !record?.completedAt;
  if (initial && !complete) return;
  const snap = lessonSnapshot(run);
  if (JSON.stringify(snap.state).length > LESSON_STATE_BUDGET) delete snap.state.interactives;
  if (JSON.stringify(snap.state).length > LESSON_STATE_BUDGET) snap.state = null;
  const patch = { ...snap };
  const keys = [...run.lesson.concepts.map(concept => concept.id), 'transfer'];
  // The score of a run that answered every check; a recap reached without them keeps the saved one.
  if (atRecap && keys.every(key => key in run.firstTry)) {
    patch.firstTry = { correct: keys.filter(key => run.firstTry[key] === 'clear').length, total: keys.length };
  }
  if (complete) patch.completedAt = Date.now();
  saveLessonRecord(run.slug, patch); // updatedAt >= completedAt: both are "now", updatedAt taken later
  openedRecordAt = lessonRecords[run.slug].updatedAt;
  renderProgress();
}

/* ---------- home ---------- */

function statusMarkup(slug) {
  const st = lessonStatus(slug);
  const due = dueChecks(slug).length;
  const parts = [];
  if (st.status === 'completed') parts.push(`<span class="card-status is-completed">✓ Completed ${escapeHTML(formatDay(st.completedAt))}</span>`);
  if (st.inProgress && lessonRecord(slug)) parts.push(`<span class="card-status is-progress">In progress · ${escapeHTML(st.place)}</span>`);
  if (st.status === 'not-started') parts.push(`<span class="card-status">Not started${readTopics.has(slug) ? ' · explored (legacy)' : ''}</span>`);
  if (due) parts.push(`<span class="card-due">${due} review${due === 1 ? '' : 's'} due</span>`);
  return { st, due, html: parts.join('') };
}

function renderNav() {
  nav.innerHTML = topics.map((topic, index) => {
    const st = lessonStatus(topic.slug);
    const mark = st.status === 'completed'
      ? '<span class="nav-status is-completed" data-nav-status="completed"><span aria-hidden="true">✓</span><span class="visually-hidden">Completed</span></span>'
      : st.inProgress && lessonRecord(topic.slug)
        ? '<span class="nav-status is-progress" data-nav-status="in-progress"><span aria-hidden="true">●</span><span class="visually-hidden">In progress</span></span>'
        : '';
    return `
    <button class="nav-topic ${activeTopic?.slug === topic.slug ? 'active' : ''}" data-topic="${escapeHTML(topic.slug)}" type="button" ${activeTopic?.slug === topic.slug ? 'aria-current="page"' : ''}>
      <span class="nav-number">${String(index + 1).padStart(2, '0')}</span><span>${escapeHTML(topic.title)}</span>${mark}
    </button>`;
  }).join('');
}

function renderGrid(query = '') {
  const normalized = query.trim().toLowerCase();
  const shown = topics.filter(topic => {
    const collections = collectionsFor(topic);
    return (activeCollection === 'All' || collections.includes(activeCollection))
      && `${topic.title} ${topic.category} ${collections.join(' ')}`.toLowerCase().includes(normalized);
  });
  grid.innerHTML = shown.map(topic => {
    const { st, due, html } = statusMarkup(topic.slug);
    return `
    <button class="topic-card ${st.status === 'completed' ? 'is-read' : ''}" style="--card-accent:${colors[topic.category]}" data-topic="${escapeHTML(topic.slug)}" data-status="${st.status}" data-due="${due}" type="button">
      <span class="card-meta"><span>${escapeHTML(topic.category)}</span><span>${String(topics.indexOf(topic) + 1).padStart(2, '0')}</span></span>
      <span class="card-title">${escapeHTML(topic.title)}</span>
      <span class="card-collection">${escapeHTML(collectionsFor(topic).join(' · '))}</span>
      <span class="card-statuses" data-testid="card-status">${html}</span>
      <span class="card-arrow" aria-hidden="true">${st.status === 'completed' ? '✓' : '↗'}</span>
    </button>`;
  }).join('');
  document.querySelector('#result-count').textContent = `${shown.length} ${shown.length === 1 ? 'idea' : 'ideas'}`;
  document.querySelector('#empty-state').hidden = shown.length > 0;
  grid.hidden = shown.length === 0;
}

// The most recently updated lesson that is not sitting on its recap.
function continueLesson() {
  let best = null;
  for (const topic of topics) {
    const record = lessonRecord(topic.slug);
    if (!record || !lessonFor(topic.slug) || !lessonStatus(topic.slug).inProgress) continue;
    if (!best || record.updatedAt > best.record.updatedAt) best = { topic, record };
  }
  return best;
}

function renderContinue() {
  const card = document.querySelector('#continue-card');
  if (!card) return;
  const next = continueLesson();
  card.hidden = !next;
  if (!next) { card.innerHTML = ''; return; }
  const st = lessonStatus(next.topic.slug);
  card.innerHTML = `<button class="continue-button" type="button" data-topic="${escapeHTML(next.topic.slug)}" data-testid="continue-lesson">
      <span class="eyebrow"><span class="eyebrow-dot"></span> PICK UP WHERE YOU LEFT OFF</span>
      <span class="continue-title">Continue: ${escapeHTML(next.topic.title)} — ${escapeHTML(st.place)}</span>
      <span class="continue-meter" aria-hidden="true"><span style="width:${Math.round(st.fraction * 100)}%"></span></span>
      <span class="continue-arrow" aria-hidden="true">→</span>
    </button>`;
}

function renderCollectionTabs() {
  const collectionNames = [...new Set(topics.flatMap(collectionsFor))];
  if (!collectionNames.includes(activeCollection) && activeCollection !== 'All') activeCollection = 'All';
  const tabs = [{ name: 'All', count: topics.length }, ...collectionNames.map(name => ({ name, count: topics.filter(topic => collectionsFor(topic).includes(name)).length }))];
  document.querySelector('#collection-tabs').innerHTML = tabs.map(tab => `
    <button class="collection-tab ${activeCollection === tab.name ? 'active' : ''}" data-collection="${escapeHTML(tab.name)}" type="button" aria-pressed="${activeCollection === tab.name}">
      <span>${escapeHTML(tab.name === 'All' ? 'All collections' : tab.name)}</span><span class="collection-count">${tab.count}</span>
    </button>`).join('');
  document.querySelector('#guide-count').textContent = `${topics.length} LESSONS · ${collectionNames.length} COLLECTION${collectionNames.length === 1 ? '' : 'S'}`;
  document.querySelector('#collection-overview-teaser').hidden = activeCollection !== 'Life Changing';
  if (activeCollection !== 'Life Changing') document.querySelector('#collection-overview-panel').hidden = true;
  document.querySelectorAll('[data-collection]').forEach(button => button.addEventListener('click', () => {
    activeCollection = button.dataset.collection;
    renderCollectionTabs();
    renderGrid(search.value);
    renderPathways();
  }));
}

async function showCollectionOverview() {
  const panel = document.querySelector('#collection-overview-panel');
  const body = document.querySelector('#collection-overview-body');
  panel.hidden = false;
  if (!collectionOverviewLoaded) {
    body.innerHTML = '<p class="loading">Loading the collection map…</p>';
    try {
      const response = await fetch('reports/Life%20Changing%20Learning.md');
      if (!response.ok) throw new Error(`Could not load collection map (${response.status})`);
      body.innerHTML = markdownToSections(await response.text());
      collectionOverviewLoaded = true;
    } catch (error) {
      body.innerHTML = `<p class="report-error">${escapeHTML(error.message)}</p>`;
    }
  }
  panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function collectionsFor(topic) {
  return topic.collections || ['Worldview Patch'];
}

function renderPathways() {
  const visiblePaths = pathways.filter(path => activeCollection === 'All' || (path.collections || ['Worldview Patch']).includes(activeCollection));
  document.querySelector('#pathway-list').innerHTML = visiblePaths.map((path, index) => {
    const done = path.topics.filter(isCompleted).length;
    return `
    <button class="pathway-card" data-path="${pathways.indexOf(path)}" type="button">
      <span class="pathway-index">TRAIL 0${index + 1} · ${path.topics.length} IDEAS${done ? ` · ${done} DONE` : ''}</span>
      <span class="pathway-title">${escapeHTML(path.title)}</span>
      <span class="pathway-description">${escapeHTML(path.description)}</span>
    </button>`;
  }).join('');
}

/* ---------- spaced review state (Review mode) ---------- */

function getTutorProgress(slug) {
  // Older versions also stored a free-text `diagnostic` and checks keyed "<skill>-<check>".
  // Those are kept untouched (never wiped) but no longer read: only `lesson:` checks count.
  if (!tutorState[slug]) tutorState[slug] = { checks: {} };
  if (!tutorState[slug].checks) tutorState[slug].checks = {};
  return tutorState[slug];
}

function recordCheckRating(progress, checkKey, rating) {
  const previous = progress.checks[checkKey] || { streak: 0 };
  const streak = rating === 'clear' ? previous.streak + 1 : 0;
  const intervalDays = rating === 'clear' ? [1, 3, 7][Math.min(streak - 1, 2)] : 1;
  progress.checks[checkKey] = {
    rating,
    streak,
    reviewedAt: Date.now(),
    dueAt: Date.now() + intervalDays * 24 * 60 * 60 * 1000,
  };
}

// Due lesson checks only — legacy free-text checks are ignored so they can't leave a reminder
// pointing at a review that no longer exists.
function dueChecks(slug) {
  return lessonReviewItems(slug);
}

function persistTutorState() {
  localStorage.setItem(tutorKey, JSON.stringify(tutorState));
  renderReviewReminder();
  announceProgressChange();
}

// Progress sync (progress-sync.js) listens for this after every write of the progress keys, and
// pushes the change to the signed-in account.
function announceProgressChange() {
  document.dispatchEvent(new CustomEvent('rh:progress-changed'));
}

function readLessonRecords() {
  try {
    const value = JSON.parse(localStorage.getItem(lessonKey) || '{}');
    return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  } catch (error) {
    return {};
  }
}

// Called by progress-sync.js after it wrote MERGED progress into localStorage: re-read it into the
// in-memory state and re-render. Writes nothing and announces nothing (no sync loop).
function applyStoredProgress() {
  readTopics.clear();
  JSON.parse(localStorage.getItem(readKey) || '[]').forEach(slug => readTopics.add(slug));
  Object.keys(tutorState).forEach(slug => delete tutorState[slug]);
  Object.assign(tutorState, JSON.parse(localStorage.getItem(tutorKey) || '{}'));
  Object.keys(lessonRecords).forEach(slug => delete lessonRecords[slug]);
  Object.assign(lessonRecords, readLessonRecords());
  renderProgress();
  // Another device acted in the open lesson AFTER this tab's last save (or its opening): follow
  // that newer place, rather than leave it showing — and the next click saving over — an old one.
  const record = activeTopic && lessonRecord(activeTopic.slug);
  if (record && lessonRun?.slug === activeTopic.slug && record.updatedAt > openedRecordAt && view === 'lesson') {
    startTopicLesson(activeTopic);
  } else if (lessonRun && lessonRun.slug === activeTopic?.slug) {
    renderLessonHeader(lessonRun);
  }
}

function renderReviewReminder() {
  const dueTopics = topics.filter(topic => dueChecks(topic.slug).length > 0);
  const total = dueTopics.reduce((sum, topic) => sum + dueChecks(topic.slug).length, 0);
  const reminder = document.querySelector('#review-reminder');
  if (!reminder) return;
  reminder.hidden = dueTopics.length === 0;
  if (dueTopics.length) {
    document.querySelector('#review-reminder-copy').textContent = `${total} review${total === 1 ? '' : 's'} due · ${dueTopics.length} topic${dueTopics.length === 1 ? '' : 's'}`;
    document.querySelector('#review-due-button').onclick = () => { openTopic(dueTopics[0].slug); openReview(); };
  }
}

function renderProgress() {
  const count = topics.filter(topic => isCompleted(topic.slug)).length;
  document.querySelector('#progress-count').textContent = `${count} / ${topics.length}`;
  document.querySelector('#progress-bar').style.width = `${count / topics.length * 100}%`;
  renderNav();
  renderGrid(search.value);
  renderContinue();
  renderPathways();
  renderReviewReminder();
}

function updateProgress() {
  localStorage.setItem(readKey, JSON.stringify([...readTopics]));
  localStorage.setItem(lessonKey, JSON.stringify(lessonRecords));
  renderProgress();
  announceProgressChange();
}

/* ---------- the lesson view ---------- */

function renderLessonHeader(run) {
  if (!activeTopic) return;
  const topic = activeTopic;
  document.querySelector('#lesson-topic-title').textContent = topic.title;
  document.querySelector('#back-home').lastChild.textContent = topic.section ? ` ${collectionsFor(topic)[0]}` : ' All topics';
  document.querySelector('#lesson-topic-meta').textContent = `${topic.category} · ${collectionsFor(topic).join(' · ')}`;
  const progress = document.querySelector('#lesson-topbar-progress');
  const startOver = document.querySelector('#lesson-start-over');
  if (view === 'review') {
    progress.textContent = 'Review';
  } else if (view === 'report') {
    progress.textContent = 'Source report';
  } else if (run && run.slug === topic.slug) {
    const screen = run.screens[run.index];
    progress.textContent = `${lessonPlaceLabel(run.lesson, screen)} · ${run.index + 1}/${run.screens.length}`;
  } else {
    progress.textContent = '';
  }
  const record = lessonRecord(topic.slug);
  startOver.hidden = view !== 'lesson' || !run || !(run.index > 0 || record?.completedAt);
}

function startTopicLesson(topic) {
  const panel = lessonPanel;
  const record = lessonRecord(topic.slug);
  openedRecordAt = record?.updatedAt || 0;
  if (!lessonFor(topic.slug)) {
    lessonRun = null;
    panel.innerHTML = `<div class="report-error"><strong>This lesson isn’t ready yet.</strong></div>`;
    renderLessonHeader(null);
    return;
  }
  startLesson(panel, topic, { resume: record, onRender: onLessonRender });
}

function setView(next) {
  view = next;
  lessonPanel.hidden = next !== 'lesson';
  tutorPanel.hidden = next !== 'review';
  reportPanel.hidden = next !== 'report';
  if (next !== 'lesson') window.narration?.stop?.();
  renderLessonHeader(lessonRun);
}

// Opens a topic: ALWAYS straight into its lesson (resumed where the learner left it).
//   opts.trail     pathway index the learner came from (keeps "Next lesson" on that trail)
//   opts.history   'push' (default from home) | 'replace' | 'none' (popstate is already there)
function openTopic(slug, opts = {}) {
  const topic = findTopic(slug);
  if (!topic) return;
  window.rhSections?.close();
  const trail = Number.isInteger(opts.trail) && pathways[opts.trail]?.topics.includes(slug) ? opts.trail : null;
  const fromHome = topicView.hidden; // home or a side section
  activeTopic = topic;
  activeTrail = trail;
  homeView.hidden = true;
  topicView.hidden = false;
  document.body.classList.add('is-lesson');
  const mode = opts.history || (fromHome ? 'push' : 'replace');
  const state = { rhTopic: slug, trail, pushed: mode === 'push' || Boolean(history.state?.pushed && mode === 'replace') };
  if (mode === 'push') history.pushState(state, '', `#${slug}`);
  else if (mode === 'replace') history.replaceState(state, '', `#${slug}`);
  view = 'lesson';
  lessonPanel.hidden = false;
  tutorPanel.hidden = true;
  reportPanel.hidden = true;
  renderNav();
  window.rhModules?.renderActions(topic); // "Download as base topic" / "Delete module": user modules only
  window.rhBooks?.renderPanel(topic); // the lesson's Books panel (books.js): signed in only
  window.scrollTo(0, 0);
  startTopicLesson(topic);
}

function showHome({ history: mode = 'replace' } = {}) {
  window.narration?.stop?.();
  activeTopic = null;
  activeTrail = null;
  lessonRun = null;
  view = 'lesson';
  window.rhSections?.close();
  homeView.hidden = false;
  topicView.hidden = true;
  document.body.classList.remove('is-lesson');
  if (mode === 'replace') history.replaceState({ rhTopic: null }, '', '#home');
  renderProgress();
  window.scrollTo(0, 0);
  document.querySelector('#main').focus({ preventScroll: true });
}

// "← All topics" and Escape: undo our own push when there is one, so the browser's history stays
// [home, lesson] -> [home] rather than growing; a deep-linked lesson has nothing to go back to.
function leaveLesson() {
  if (history.state?.pushed) history.back();
  else if (activeTopic?.section) location.hash = activeTopic.section;
  else showHome();
}

function nextLessonFor(slug, trail) {
  if (Number.isInteger(trail)) {
    const path = pathways[trail];
    const i = path.topics.indexOf(slug);
    if (i >= 0 && i < path.topics.length - 1) return { slug: path.topics[i + 1], trail, why: `NEXT ON THE TRAIL · ${path.title.toUpperCase()}` };
  }
  const i = topics.findIndex(topic => topic.slug === slug);
  return { slug: topics[(i + 1) % topics.length].slug, trail: null, why: Number.isInteger(trail) ? 'TRAIL COMPLETE · NEXT IN ORDER' : 'NEXT IN ORDER' };
}

// The recap screen's hub (lesson-engine.js calls this while rendering the recap).
function recapHubHTML(run, { firstRight, answered, total }) {
  const topic = run.topic;
  // This run's score when it answered every check; otherwise (reopened without its answers, or
  // restarted) the score saved when the recap was last reached.
  const saved = lessonRecord(topic.slug)?.firstTry;
  const score = answered >= total || !saved ? { correct: firstRight, total } : saved;
  const due = dueChecks(topic.slug).length;
  const checks = Object.entries(tutorState[topic.slug]?.checks || {}).filter(([key]) => key.startsWith(LESSON_REVIEW_PREFIX));
  const soonest = checks.reduce((min, [, check]) => Math.min(min, Number(check.dueAt) || Infinity), Infinity);
  const days = Number.isFinite(soonest) ? Math.max(1, Math.ceil((soonest - Date.now()) / 86400000)) : null;
  const dueLine = due ? `${due} review${due === 1 ? '' : 's'} due now` : days ? `Next review in ${days} day${days === 1 ? '' : 's'}` : 'No reviews scheduled yet';
  const next = topic.section ? null : nextLessonFor(topic.slug, activeTrail);
  const nextTopic = next && topics.find(item => item.slug === next.slug);
  const related = topic.related.map(id => topics.find(item => item.slug === id)).filter(Boolean).filter(item => item.slug !== next?.slug).slice(0, 2);
  const status = slug => (isCompleted(slug) ? ' ✓' : '');
  const onward = next ? `<span class="eyebrow">${escapeHTML(next.why)}</span>
      <button type="button" class="button button-primary" id="recap-next-lesson" data-topic="${escapeHTML(nextTopic.slug)}" ${next.trail != null ? `data-trail="${next.trail}"` : ''}>Next lesson: ${escapeHTML(nextTopic.title)}${status(nextTopic.slug)} →</button>`
    : `<span class="eyebrow">THE EVIDENCE</span>
      <button type="button" class="button button-primary" id="recap-section" data-section="${escapeHTML(topic.section)}">See the claims behind this lesson →</button>`;
  return `<section class="recap-hub" data-testid="recap-hub" aria-label="What next">
    <div class="recap-hub-stats">
      <div class="recap-stat"><span class="eyebrow">RIGHT FIRST TIME</span><strong data-testid="recap-first-try">${score.correct} of ${score.total}</strong></div>
      <div class="recap-stat"><span class="eyebrow">SPACED REVIEW</span><strong data-testid="recap-due" data-due="${due}">${escapeHTML(dueLine)}</strong><span class="tutor-footnote">Each check comes back for a quick review; due ones show up on ${topic.section ? 'this lesson’s card' : 'the home screen'}.</span></div>
    </div>
    <div class="recap-next">
      ${onward}
    </div>
    ${related.length ? `<div class="recap-related"><span class="eyebrow">RELATED</span><div class="related-links">${related.map(item => `<button type="button" class="related-link" data-topic="${escapeHTML(item.slug)}" data-testid="recap-related">${escapeHTML(item.title)}${status(item.slug)} ↗</button>`).join('')}</div></div>` : ''}
    <div class="tutor-actions recap-actions">
      <button type="button" class="button button-quiet" id="recap-review">Review this topic →</button>
      <button type="button" class="button button-quiet" id="recap-report">Read the source report</button>
    </div>
  </section>`;
}

/* ---------- Review mode ---------- */

function openReview() {
  if (!activeTopic || !lessonFor(activeTopic.slug)) return;
  resetLessonTutor();
  setView('review');
  renderReview();
  window.scrollTo(0, 0);
  tutorPanel.querySelector('#review-heading')?.focus({ preventScroll: true });
}

function closeReview() {
  setView('lesson');
  if (lessonRun) renderLesson({ initial: true });
  // Back to the control that opened it (querySelector('a, b') would return the heading: DOM order).
  (lessonPanel.querySelector('#recap-review') || lessonPanel.querySelector('#lesson-heading'))?.focus();
}

function renderReview() {
  if (!activeTopic) return;
  const slug = activeTopic.slug;
  const practice = renderLessonTutor(slug);
  tutorPanel.innerHTML = `<div class="tutor-heading">
      <button class="back-button" id="review-back" type="button">← Back to the lesson</button>
      <div class="eyebrow"><span class="eyebrow-dot"></span> REVIEW · ${escapeHTML(activeTopic.title.toUpperCase())}</div>
      <h2 id="review-heading" tabindex="-1">Check what stuck.</h2>
      <p class="tutor-intro">Multiple-choice questions from this topic’s lesson. A wrong answer explains the trap, then gives you a second question on the same idea. Your first answer each time feeds spaced review.</p>
    </div>${renderLessonReviewSection(slug)}${practice}`;
  tutorPanel.querySelector('#review-back').addEventListener('click', closeReview);
  wireLessonTutor(slug, renderReview, closeReview);
  narrateLessonTutor(slug);
}

/* ---------- the source report ---------- */

async function openReport() {
  if (!activeTopic) return;
  const topic = activeTopic;
  setView('report');
  reportPanel.innerHTML = `<div class="report-head">
      <button class="back-button" id="report-back" type="button">← Back to the recap</button>
      <span class="eyebrow">SOURCE REPORT · THE RESEARCH THIS LESSON IS BUILT ON</span>
      <h2 id="report-heading" tabindex="-1">${escapeHTML(topic.title)}</h2>
    </div>
    <div class="article-body report-body" data-testid="report-body"><p class="loading">Loading the report…</p></div>`;
  reportPanel.querySelector('#report-back').addEventListener('click', closeReport);
  window.scrollTo(0, 0);
  reportPanel.querySelector('#report-heading').focus({ preventScroll: true });
  const body = reportPanel.querySelector('[data-testid="report-body"]');
  try {
    // A user module's report lives on the server (modules.js), not in reports/.
    const response = topic.userModule ? await window.rhModules.report(topic.slug) : await fetch(topic.report || `reports/${topic.slug}.md`);
    if (!response.ok) throw new Error(`Could not load the report (${response.status})`);
    const markdown = await response.text();
    if (activeTopic !== topic || view !== 'report') return;
    body.innerHTML = markdownToSections(markdown);
  } catch (error) {
    body.innerHTML = `<p class="report-error">${escapeHTML(error.message)}</p>`;
  }
}

function closeReport() {
  setView('lesson');
  if (lessonRun) renderLesson({ initial: true });
  // Back to the control that opened it (querySelector('a, b') would return the heading: DOM order).
  (lessonPanel.querySelector('#recap-report') || lessonPanel.querySelector('#lesson-heading'))?.focus();
}

/* ---------- confirm dialog ---------- */

function confirmDialog({ title, body, confirmLabel }) {
  const dialog = document.querySelector('#rh-confirm');
  dialog.querySelector('#rh-confirm-title').textContent = title;
  dialog.querySelector('#rh-confirm-body').textContent = body;
  dialog.querySelector('#rh-confirm-ok').textContent = confirmLabel;
  dialog.returnValue = '';
  const opener = document.activeElement;
  dialog.showModal();
  dialog.querySelector('#rh-confirm-cancel').focus();
  return new Promise(resolve => {
    dialog.addEventListener('close', () => {
      opener?.focus?.();
      resolve(dialog.returnValue === 'confirm');
    }, { once: true });
  });
}

async function startOver() {
  if (!activeTopic || !lessonRun) return;
  const topic = activeTopic;
  const ok = await confirmDialog({
    title: `Start “${topic.title}” over?`,
    body: 'You go back to the first screen and your answers in this run are cleared. Completion, your first-try score and spaced reviews are kept.',
    confirmLabel: 'Start over',
  });
  if (!ok || activeTopic !== topic) return;
  saveLessonRecord(topic.slug, { screen: 'intro', index: 0, state: null });
  startTopicLesson(topic); // its openedRecordAt is the reset's own updatedAt: the latest act here
}

/* ---------- wiring ---------- */

function openPath(index) {
  const path = pathways[index];
  const firstOpen = path.topics.find(slug => !isCompleted(slug));
  openTopic(firstOpen || path.topics[0], { trail: index });
}

document.addEventListener('click', event => {
  const topicButton = event.target.closest('[data-topic]');
  if (topicButton) {
    const trail = topicButton.dataset.trail != null ? Number(topicButton.dataset.trail) : null;
    openTopic(topicButton.dataset.topic, { trail });
  }
  const pathButton = event.target.closest('[data-path]');
  if (pathButton) openPath(Number(pathButton.dataset.path));
  if (event.target.closest('#recap-review')) openReview();
  if (event.target.closest('#recap-report')) openReport();
});
search.addEventListener('input', () => renderGrid(search.value));
search.addEventListener('keydown', event => { if (event.key === 'Escape') { search.value = ''; renderGrid(); } });
document.addEventListener('keydown', event => {
  if (event.key === '/' && document.activeElement !== search && !event.target.closest?.('input, textarea, [contenteditable="true"]')) { event.preventDefault(); search.focus(); }
  if (event.key !== 'Escape' || topicView.hidden || event.defaultPrevented) return;
  if (document.querySelector('dialog[open]') || event.target.closest?.('#rh-chat, dialog, input, textarea')) return;
  // Escape steps back one level: report/review -> the lesson -> all topics.
  if (view === 'report') closeReport();
  else if (view === 'review') closeReview();
  else leaveLesson();
});
window.addEventListener('popstate', () => {
  const slug = location.hash.slice(1);
  if (findTopic(slug)) {
    if (activeTopic?.slug !== slug) openTopic(slug, { history: 'none', trail: history.state?.trail ?? null });
  } else if (!topicView.hidden) {
    showHome({ history: 'none' });
  }
});
document.querySelector('#back-home').addEventListener('click', leaveLesson);
document.querySelector('#lesson-start-over').addEventListener('click', startOver);
document.querySelector('#show-collection-overview').addEventListener('click', showCollectionOverview);
document.querySelector('#close-collection-overview').addEventListener('click', () => {
  document.querySelector('#collection-overview-panel').hidden = true;
});
document.querySelector('#surprise-me').addEventListener('click', () => {
  const open = topics.filter(topic => !isCompleted(topic.slug));
  const options = open.length ? open : topics;
  openTopic(options[Math.floor(Math.random() * options.length)].slug);
});
document.querySelector('#reset-progress').addEventListener('click', async () => {
  const ok = await confirmDialog({
    title: 'Reset lesson progress?',
    body: 'Every lesson goes back to not started, on all your signed-in devices. Spaced reviews are kept.',
    confirmLabel: 'Reset progress',
  });
  if (!ok) return;
  readTopics.clear();
  Object.keys(lessonRecords).forEach(slug => delete lessonRecords[slug]);
  // A reset is a TIME for the merge, so it reaches the account's other devices too.
  document.dispatchEvent(new CustomEvent('rh:progress-reset'));
  updateProgress();
});

renderCollectionTabs();
renderProgress();
const initialSlug = location.hash.slice(1);
if (findTopic(initialSlug)) openTopic(initialSlug, { history: 'replace', trail: history.state?.trail ?? null });
else history.replaceState({ rhTopic: null }, '', location.hash || '#home');
