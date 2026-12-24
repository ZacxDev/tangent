/*
 * study-context.js — "where is the learner right now?" for the study chat.
 *
 * INTERFACE (the contract chat-panel.js and the server rely on; server/prompt.go's
 * StudyContext mirrors it field for field):
 *
 *   window.studyContext(opts?) -> null | {
 *     slug,          // topic slug, e.g. 'game-theory'
 *     topicTitle,    // 'Game theory'
 *     lessonTitle,   // the lesson's title
 *     scenario,      // the lesson's running scenario, '<name>: <setup>'
 *     conceptIndex,  // 0-based index of the current idea, or null
 *     conceptTitle,  // the current idea's title, or ''
 *     screenKind,    // lesson: intro|hook|explain|example|activity|check|transfer|recap;
 *                    // otherwise: tutor (Review mode — the wire value keeps its old name) | report
 *                    // (the source report opened from the recap)
 *     screenText,    // what the current screen says (see screenTextOf)
 *     activityState, // on an activity screen: {activity, type, mode, goal, prompt,
 *                    //   complete, state, readout}; otherwise null
 *     answers,       // [{concept, pickedOption, correct, misconception}] — every pick so far
 *                    //   (lesson checks, or the Review card's picks in Review mode)
 *     stepLabel,     // human label: 'Idea 2 · Worked example, step 3 of 5'
 *   }
 *   opts.anchor: an Element the question is about (the highlight's node). On the source
 *   report it picks which section is "the screen".
 * Returns null when no topic is open.
 *
 * window.studyContextHighlightIds(range) -> the data-narration-id values ("<slug>.<part>",
 * scheme at the top of lesson-data.js) of the narratable blocks a selection touches.
 *
 * PROVIDER: reads lesson-engine.js's own state — `lessonRun` (screens, index,
 * exampleRevealed, predictions, checks, interactives), `LESSON_KIT[type].complete`,
 * `tutorMC` and `lessonTutorItems` — and app.js's `activeTopic`. Classic scripts share one
 * global lexical scope, so these are readable here by name. Screen text is built from the
 * LESSON DATA for the screen the engine is on (so it is exact, and includes questions and
 * options, which are not narrated); the DOM is read only for what the engine does not keep:
 * a kit activity's computed readout ([data-kit-live]), the Review panel's text, and the
 * report section in view. Nothing in app.js or the engine calls into this file.
 */
(function () {
  const MAX_TEXT = 6000;

  // `typeof` of an undeclared name does not throw, so a page without these (or a refactor
  // that renames one) degrades to "no lesson" rather than an error. No eval/Function: the
  // server's CSP forbids it.
  /* global activeTopic, lessonRun, LESSON_STAGE_LABELS, LESSON_KIT, tutorMC, lessonTutorItems, stripLessonTerms */
  const GLOBALS = {
    activeTopic: () => (typeof activeTopic === 'undefined' ? undefined : activeTopic),
    lessonRun: () => (typeof lessonRun === 'undefined' ? undefined : lessonRun),
    LESSON_STAGE_LABELS: () => (typeof LESSON_STAGE_LABELS === 'undefined' ? undefined : LESSON_STAGE_LABELS),
    LESSON_KIT: () => (typeof LESSON_KIT === 'undefined' ? undefined : LESSON_KIT),
    tutorMC: () => (typeof tutorMC === 'undefined' ? undefined : tutorMC),
    lessonTutorItems: () => (typeof lessonTutorItems === 'undefined' ? undefined : lessonTutorItems),
    stripLessonTerms: () => (typeof stripLessonTerms === 'undefined' ? undefined : stripLessonTerms),
  };

  function g(name) {
    try {
      return GLOBALS[name]();
    } catch (error) {
      return undefined; // still in its temporal dead zone
    }
  }

  function clean(text) {
    return String(text || '').replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim().slice(0, MAX_TEXT);
  }

  // Lesson data is markdown-lite (**bold**, *italic*, `code`, [text](url), and glossary [[term]]
  // markers, parsed by the engine's own stripLessonTerms); the prompt wants the words.
  function plain(text) {
    const strip = g('stripLessonTerms');
    return String(typeof strip === 'function' ? strip(text) : text ?? '').replace(/\*\*(.+?)\*\*/g, '$1').replace(/\*(.+?)\*/g, '$1').replace(/`([^`]+)`/g, '$1')
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
  }

  function visible(el) {
    return Boolean(el && !el.hidden && el.closest('[hidden]') === null && el.getClientRects().length);
  }

  function mcText(mc, picks) {
    if (!mc) return [];
    const lines = [`Question: ${plain(mc.prompt)}`];
    (mc.options || []).forEach((option, index) => lines.push(`- Option: ${plain(option.text)}`));
    (picks || []).forEach(index => {
      const option = mc.options[index];
      if (option) lines.push(`Learner picked "${plain(option.text)}" — ${option.correct ? 'correct' : 'incorrect'}. Feedback shown: ${plain(option.feedback)}`);
    });
    return lines;
  }

  function pickAnswers(title, pair, picksByStage) {
    const out = [];
    for (const stage of ['check', 'retry']) {
      const mc = pair && pair[stage];
      for (const index of (picksByStage && picksByStage[stage]) || []) {
        const option = mc && mc.options && mc.options[index];
        if (!option) continue;
        out.push({ concept: title, pickedOption: plain(option.text), correct: Boolean(option.correct), misconception: option.correct ? '' : String(option.misconception || '') });
      }
    }
    return out;
  }

  function lessonAnswers(run) {
    const out = [];
    for (const [key, state] of Object.entries(run.checks || {})) {
      const isTransfer = key === 'transfer';
      const concept = isTransfer ? null : (run.lesson.concepts || []).find(item => item.id === key);
      const pair = isTransfer ? run.lesson.transfer : concept;
      if (pair) out.push(...pickAnswers(isTransfer ? 'Apply it to a new situation' : concept.title, pair, state.picks));
    }
    return out;
  }

  function screenTextOf(run, screen, concept) {
    const lesson = run.lesson;
    const lines = [];
    switch (screen.kind) {
      case 'intro':
        lines.push(`Scenario: ${plain(lesson.scenario && lesson.scenario.name)}`, plain(lesson.scenario && lesson.scenario.setup));
        lines.push(`Ideas in this lesson: ${lesson.concepts.map(item => item.title).join('; ')}`);
        break;
      case 'hook': {
        lines.push(plain(concept.hook));
        if (concept.predict) {
          lines.push(`Quick guess (not scored): ${plain(concept.predict.prompt)}`);
          concept.predict.options.forEach(option => lines.push(`- ${plain(option)}`));
          const guess = (run.predictions || {})[screen.ci];
          if (guess != null) lines.push(`Learner guessed "${plain(concept.predict.options[guess])}". Reveal: ${plain(concept.predict.reveal)}`);
        }
        break;
      }
      case 'explain':
        lines.push(...concept.explain.map(plain));
        if (concept.analogy) lines.push(`Analogy: ${plain(concept.analogy)}`);
        break;
      case 'example': {
        const revealed = (run.exampleRevealed || {})[screen.ci] || 1;
        lines.push(`Worked example: ${plain(concept.example.title)}`);
        concept.example.steps.slice(0, revealed).forEach((step, index) => lines.push(`Step ${index + 1}: ${plain(step.text)}`));
        break;
      }
      case 'activity': {
        const config = (lesson.interactives || {})[concept.activity.id] || {};
        if (config.prompt) lines.push(plain(config.prompt));
        if (config.note) lines.push(plain(config.note));
        break;
      }
      case 'check': {
        const state = (run.checks || {})[concept.id];
        const stage = state ? state.stage : 'check';
        lines.push(...mcText(concept[stage], state && state.picks[stage]));
        break;
      }
      case 'transfer': {
        const state = (run.checks || {}).transfer;
        const stage = state ? state.stage : 'check';
        lines.push(plain(lesson.transfer.intro), ...mcText(lesson.transfer[stage], state && state.picks[stage]));
        break;
      }
      case 'recap':
        lines.push(`In one sentence: ${plain(lesson.recap)}`);
        lesson.concepts.forEach(item => lines.push(`- ${item.title}: ${plain(item.takeaway)}`));
        break;
      default:
        break;
    }
    return clean(lines.filter(Boolean).join('\n'));
  }

  function activityStateOf(run, concept) {
    const activity = concept.activity;
    const config = (run.lesson.interactives || {})[activity.id] || {};
    const state = (run.interactives || {})[activity.id] || {};
    const kit = (g('LESSON_KIT') || {})[config.type];
    let complete = null;
    try { complete = kit ? Boolean(kit.complete(config, state)) : null; } catch (error) { complete = null; }
    const live = run.panel && run.panel.querySelector('[data-kit-live], .activity-live');
    return {
      activity: activity.id,
      type: config.type || null,
      mode: activity.mode || null,
      goal: activity.goal || null,
      prompt: config.prompt ? plain(config.prompt) : null,
      complete,
      state: JSON.parse(JSON.stringify(state)),
      readout: live ? clean(live.textContent).slice(0, 1500) : null,
    };
  }

  function lessonContext(run, topic) {
    const screen = run.screens[run.index];
    const lesson = run.lesson;
    const concept = screen.ci != null ? lesson.concepts[screen.ci] : null;
    const stage = (g('LESSON_STAGE_LABELS') || {})[screen.kind] || screen.kind;
    let label;
    if (concept) {
      label = `Idea ${screen.ci + 1} · ${stage}`;
      if (screen.kind === 'example') {
        label += `, step ${(run.exampleRevealed || {})[screen.ci] || 1} of ${concept.example.steps.length}`;
      }
      if (screen.kind === 'check' && run.checks[concept.id] && run.checks[concept.id].stage === 'retry') label += ' (second question)';
    } else if (screen.kind === 'transfer') {
      label = `Apply it · ${stage}`;
    } else if (screen.kind === 'recap') {
      label = `Finished · ${stage}`;
    } else {
      label = `Start · ${stage}`;
    }
    const scenario = lesson.scenario ? [lesson.scenario.name, plain(lesson.scenario.setup)].filter(Boolean).join(': ') : '';
    return {
      slug: topic.slug,
      topicTitle: topic.title,
      lessonTitle: String(lesson.title || ''),
      scenario: clean(scenario).slice(0, 600),
      conceptIndex: concept ? screen.ci : null,
      conceptTitle: concept ? String(concept.title) : '',
      screenKind: screen.kind,
      screenText: screenTextOf(run, screen, concept),
      activityState: screen.kind === 'activity' && concept && concept.activity ? activityStateOf(run, concept) : null,
      answers: lessonAnswers(run),
      stepLabel: label,
    };
  }

  function tutorContext(base, topic, panel) {
    const mc = g('tutorMC');
    const items = g('lessonTutorItems');
    const item = mc && mc.slug === topic.slug && typeof items === 'function' ? items(topic.slug).find(entry => entry.key === mc.key) : null;
    const lessonTitle = ((window.lessonData || {})[topic.slug] || {}).title || '';
    if (!item) return { ...base, lessonTitle, screenKind: 'tutor', screenText: clean(panel.innerText), stepLabel: 'Review' };
    const concepts = (((window.lessonData || {})[topic.slug] || {}).concepts) || [];
    const ci = item.concept ? concepts.indexOf(item.concept) : -1;
    return {
      ...base,
      lessonTitle,
      conceptIndex: ci >= 0 ? ci : null,
      conceptTitle: item.title,
      screenKind: 'tutor',
      screenText: clean(mcText(item.pair[mc.stage], mc.picks[mc.stage]).join('\n')),
      answers: pickAnswers(item.title, item.pair, mc.picks),
      stepLabel: `Review · ${mc.mode === 'practice' ? 'Practice' : 'Spaced review'} · ${item.title}`,
    };
  }

  function sectionFor(anchor) {
    const article = document.querySelector('#report-panel');
    if (!article) return null;
    if (anchor) {
      const el = anchor.nodeType === 1 ? anchor : anchor.parentElement;
      const section = el && el.closest('.guide-section');
      if (section && article.contains(section)) return section;
    }
    const sections = [...article.querySelectorAll('.guide-section[open]')];
    const middle = window.innerHeight / 2;
    return sections.find(section => {
      const box = section.getBoundingClientRect();
      return box.top <= middle && box.bottom >= middle;
    }) || sections.find(section => section.getBoundingClientRect().bottom > 0) || null;
  }

  function studyContext(opts = {}) {
    const topicView = document.querySelector('#topic-view');
    const topic = g('activeTopic');
    if (!topic || !topicView || topicView.hidden) return null;
    const lessonTitle = String(((window.lessonData || {})[topic.slug] || {}).title || '');
    const base = {
      slug: topic.slug, topicTitle: topic.title, lessonTitle, scenario: '', conceptIndex: null,
      conceptTitle: '', screenKind: 'intro', screenText: '', activityState: null, answers: [], stepLabel: '',
    };
    const run = g('lessonRun');
    if (run && run.slug === topic.slug && visible(run.panel)) return lessonContext(run, topic);

    const tutor = document.querySelector('#tutor-panel');
    if (visible(tutor)) return tutorContext(base, topic, tutor);

    const report = document.querySelector('#report-panel');
    if (visible(report)) {
      const section = sectionFor(opts.anchor);
      const title = section ? clean(section.querySelector('summary') && section.querySelector('summary').textContent) : '';
      const text = section ? clean(section.innerText) : clean(report.innerText);
      return { ...base, screenKind: 'report', screenText: text, stepLabel: title ? `Source report · ${title}` : 'Source report' };
    }
    return { ...base, stepLabel: 'Lesson' };
  }

  function highlightNarrationIds(range) {
    if (!range) return [];
    const root = range.commonAncestorContainer.nodeType === 1 ? range.commonAncestorContainer : range.commonAncestorContainer.parentElement;
    const own = root && root.closest('[data-narration-id]');
    const ids = own ? [own.dataset.narrationId] : [];
    if (root) root.querySelectorAll('[data-narration-id]').forEach(el => { if (range.intersectsNode(el)) ids.push(el.dataset.narrationId); });
    return [...new Set(ids)];
  }

  window.studyContext = studyContext;
  window.studyContextHighlightIds = highlightNarrationIds;
}());
