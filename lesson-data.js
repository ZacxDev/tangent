/*
 * lesson-data.js — the lesson registry and its schema. Content lives in one file per topic,
 * lessons/<slug>.js, which does `window.lessonData['<slug>'] = { … };`. index.html loads this
 * file first, then every lessons/*.js, then lesson-kit.js and lesson-engine.js (the renderer).
 * Every topic in app.js `topics` must have a lesson; tests/validate-lessons.mjs enforces that,
 * that each file registers exactly its own slug, and that index.html loads every file.
 *
 * ── Writing style ────────────────────────────────────────────────────────────────────────────
 * Keep screens short (enforced word caps in the validator): hook ≤ 50 words, explain ≤ 3
 * paragraphs of ≤ 55 words (≤ 130 total), each example step ≤ 45, each option feedback ≤ 50,
 * analogy ≤ 45, recap ≤ 50, takeaway ≤ 30. Ground every claim in reports/<slug>.md or
 * research_notes/**\/<slug>.md; label made-up people and numbers as illustrative.
 *
 * ── Narration (text-to-speech with word highlighting, next phase) ───────────────────────────
 * NARRATABLE blocks: scenario setup, hook, predict reveal, explain paragraphs, analogy, example
 * steps, every MC option's feedback, transfer intro, recap sentence and takeaways. They must be
 * PLAIN text: no links, no backticks, no HTML. Emphasis is allowed only as **bold** or *italic*
 * around whole words (markers must sit at word boundaries). Questions, option text, activity UI
 * and sources are NOT narrated.
 *
 * The renderer puts each narratable block in its own element carrying
 *   data-narration-id="<slug>.<part>"
 * whose textContent is exactly the block's text with the emphasis markers removed. <part> is:
 *   intro.setup                         scenario setup (intro screen)
 *   <conceptId>.hook                    hook
 *   <conceptId>.predict.reveal          the no-score prediction's reveal
 *   <conceptId>.explain.<n>             explain paragraph n (0-based)
 *   <conceptId>.analogy                 analogy
 *   <conceptId>.example.<n>             worked-example step n (0-based)
 *   <conceptId>.<check|retry>.<i>.feedback   feedback of AUTHORED option i (0-based, not the
 *                                       shuffled display position)
 *   <conceptId>.takeaway                takeaway (listed on the recap screen)
 *   transfer.intro                      transfer intro
 *   transfer.<check|retry>.<i>.feedback
 *   recap                               the "in one sentence" recap
 * Ids are therefore stable across reloads and unique across all lessons (concept ids are unique
 * within a lesson and 'transfer'/'intro'/'recap' are reserved). The validator checks uniqueness.
 * Changing a concept id or reordering options/steps changes ids, so do it before audio exists.
 *
 * ── Glossary (tap-to-define) ─────────────────────────────────────────────────────────────────
 * Depth WITHOUT scope creep: a word the learner may not know is marked in the text and defined on
 * tap, in a small popover; the lesson flow, narration, checks and recap are unchanged.
 *   marker   [[display]] or [[display|key]] inside a string. `display` is exactly the words shown (and
 *            spoken); `key` names the glossary entry and defaults to display lower-cased with spaces
 *            as hyphens (give it explicitly for plurals, capitals mid-sentence, or any character
 *            outside a-z 0-9 - space: `[[hominins|hominin]]`, `[[prisoner’s dilemma|prisoners-dilemma]]`).
 *            No *, [, ] or | inside `display`; emphasis may wrap a whole marker: **[[Levallois|levallois]]**.
 *   where    narrated prose (scenario.setup, hook, explain, analogy, example steps, predict.reveal,
 *            transfer.intro) and kit text rendered outside buttons (sorter item text/why, compare values,
 *            stepper node text, observe, note). NOT in questions, options, feedback, titles, takeaways,
 *            the recap, captions, labels or trails: checks carry no definitions, the recap screen shows
 *            none, and options/labels are buttons (a term button inside one is invalid HTML).
 *   render   a <button class="rh-term"> holding only the display text, so a narrated block's
 *            textContent (and its clip key, narration/lib/lines.mjs) is unchanged; the definition opens
 *            in a non-modal dialog appended to the screen root, outside every narrated block.
 * Lesson.glossary = { [key]: { term, def, source: { label, url } } } — on the lesson itself, beside the
 * text that uses it, so one file holds a topic and the validator sees both sides. `def` is 1–2 plain
 * sentences (≤ 40 words), with exactly one http(s) source. Every marker must resolve and every entry must
 * be used (tests/validate-lessons.mjs).
 *
 * ── Dig-deeper trails ────────────────────────────────────────────────────────────────────────
 * Concept.trails?: { id, q, a, sources: { label, url }[] }[] — 2–4 optional tangent questions (the kind a
 * learner asks the study chat), each a short cited answer: q ≤ 20 words, a 2–4 sentences (≤ 80 words,
 * **bold** and *italic* allowed, no markers), 1–2 http(s) sources; ids unique within the lesson. Rendered as a
 * collapsed "Dig deeper" drawer on the concept's WORKED-EXAMPLE screen, once its last step is shown: the
 * idea has been explained and worked through, and the check comes next, so a tangent there neither
 * interrupts the explanation nor blocks the check. Not narrated, not checked, not recapped, no screen of
 * its own (screen keys and resume are unchanged). Each answer has "Ask more", which opens the study chat
 * pre-filled with the question (chat-panel.js window.rhChat.ask) and is hidden while the chat is
 * unavailable (signed out, no server).
 *
 * ── Lesson ───────────────────────────────────────────────────────────────────────────────────
 * Lesson {
 *   title:        string                     — shown in the lesson header
 *   minutes:      number                     — rough time estimate for the intro screen
 *   scenario:     { name, setup }            — ONE running story threaded through every concept
 *   interactives: { [id]: Interactive }      — hands-on pieces; state persists across concepts
 *   concepts:     Concept[]                  — 3–4, sequenced simple → subtle
 *   transfer:     { intro, check: MC, retry: MC } — apply everything to a NEW situation
 *   recap:        string                     — the "in one sentence" summary shown at the end
 *   glossary?:    { [key]: { term, def, source } } — see "Glossary" above
 * }
 *
 * Concept {                                  — screens render in this order:
 *   id:        string (unique within the lesson, not intro/transfer/recap; becomes the spaced-
 *              review key `lesson:<id>`; use a short topic prefix, e.g. 'gt-nash')
 *   title:     string
 *   takeaway:  string                        — one line, listed on the recap screen
 *   hook:      string                        — 1) the concrete situation, inside the running scenario
 *   predict?:  { prompt, options: string[], reveal }
 *                                             — optional low-stakes guess on the hook screen; never
 *                                               scored, resolved immediately by `reveal`
 *   activity?: { id, placement?: 'before-explain'|'after-example', mode?, goal? }
 *                                             — 2) hands-on screen; `id` keys `interactives`.
 *                                               Default placement is after the worked example.
 *   explain:   string[]                      — 3) 1–3 short paragraphs told through the scenario
 *   analogy?:  string                        —    shown as a callout under the explanation
 *   visual?:   { panel: 0|1|2, caption }     —    crop of the topic's existing 3-panel infographic
 *   sources?:  { label, url }[]               —    only sources cited in the topic's report/notes
 *   example:   { title, matrix?: MatrixRef, steps: { text, highlight?: [row, col][] }[] }
 *                                             — 4) worked example revealed one step at a time
 *   check:     MC                            — 5) retrieval check, only AFTER all of the above
 *   retry:     MC                            —    a DIFFERENT check on the same idea; required
 *                                               before advancing whenever `check` is missed
 *   trails?:   { id, q, a, sources }[]       — optional "Dig deeper" tangents; see above
 * }
 *
 * MC {
 *   prompt:   string
 *   matrix?:  MatrixRef                      — optional payoff table shown with the question
 *   options:  3–4 × { text, correct?: true, misconception?: string, feedback: string }
 *             exactly one `correct: true`. Every wrong option names a real misconception and its
 *             feedback says why it is tempting and why it is wrong (this IS the re-explanation
 *             shown after a miss). The correct option's feedback reinforces why.
 * }
 *
 * ── Interactives (by `type`) ─────────────────────────────────────────────────────────────────
 * Every lesson needs at least one concept with an `activity`. "Next" stays disabled until the
 * activity is complete. Kit types (lesson-kit.js) take an optional
 *   predict?: { prompt, options: string[] }  — an unscored guess the learner must make before the
 *                                              controls unlock; the guess is echoed next to
 *                                              `observe` when the task is done.
 * and always end by showing `observe` (what the learner should notice). `note` is an optional
 * small-print line (use it to say numbers are illustrative / a toy model).
 *
 *   'payoff-matrix' { players: [rowName, colName], moves: string[], payoffs: [r][c] = [rowPay, colPay],
 *                     unit, note, roundLabel, opponentScript: colMoveIndex[],
 *                     opponentStrategy?: 'script' | 'tit-for-tat',
 *                     movePrompt?: 'Your move:', pastVerb?: 'chose', altLabel?: column heading }
 *       activity.mode 'play'       — learner picks a row each round vs the column player. With
 *                                    'tit-for-tat' the column player opens with opponentScript[0]
 *                                    and then copies the learner's previous move; the number of
 *                                    rounds is always opponentScript.length.
 *       activity.mode 'deviations' — learner tests every cell for unilateral deviations
 *   'pathway-lab'   { max, decayEvery, levelNames: string[], paths: { id, label, start }[],
 *                     goals: { [goalId]: { prompt, done: { path, atLeast? | practicedTimes? }, observe } } }
 *       activity.goal names the goal for that screen. A toy model, labelled as such in the UI.
 *
 *   'simulator'  predict-then-play with sliders driven by a formula.
 *       { prompt, inputs: { id, label, min, max, step, value, unit?, format? }[],
 *         outputs: { id, label, format?, decimals?, max? }[],
 *         compute: (values) => ({ [outputId]: number }),   — pure function of the input values
 *         chart?: { output, label, labels: (values) => string[] }  — `output` returns number[];
 *                                                     drawn as a bar chart
 *         goal: { output, atLeast?, atMost? } | { explore: n },
 *         solution: { [inputId]: value },           — a setting that meets the goal (validator
 *                                                     checks it does, and that the start doesn't)
 *         predict?, observe, note? }
 *       format: 'number' | 'money' | 'percent' (value already ×100) | 'x' (multiplier) | 'years'
 *       { explore: n } completes after the learner has tried n distinct settings.
 *   'sorter'     classify items into buckets, one item at a time, with a reason per item.
 *       { prompt, buckets: { id, label }[], items: { id, text, bucket, why }[], predict?, observe, note? }
 *       A wrong bucket shows `why` and keeps the item until it is placed correctly.
 *   'stepper'    step-through chooser / branching decision tree.
 *       { prompt, start: nodeId, nodes: { [id]: { text, choices?: { label, to }[] } },
 *         minEndings?: number (default 1), predict?, observe, note? }
 *       A node without choices is an ending. Completes after `minEndings` distinct endings;
 *       "Start again" returns to `start`. The graph must be acyclic.
 *   'compare'    toggle between scenarios and see what changes.
 *       { prompt, facts: { id, label }[], scenarios: { id, label, values: { [factId]: string } }[],
 *         predict?, observe, note? }
 *       Rows whose value differs between scenarios are flagged. Completes once every scenario
 *       has been viewed.
 *   'sampler'    repeat a chance event and watch frequencies settle (seeded, so reproducible).
 *       { prompt, trialLabel, outcomes: { label, weight }[], batches: number[], target, seed,
 *         predict?, observe, note? }
 *       Completes after `target` total trials. Shows observed % beside the expected %.
 *
 * MatrixRef = { interactive: id, payoffs?: override } | { players, moves, payoffs, unit? }
 */
window.lessonData = window.lessonData || {};
