/*
 * progress-merge.js — the progress merge, browser side. The SAME rules as server/progress.go
 * (MergeProgress): read the comment there for why each one is what it is. Both are pinned to
 * tests/fixtures/progress-merge-vectors.json (Go: progress_test.go, JS: tests/progress-unit.mjs).
 *
 *   explored         slug -> exploredAt (ms): union, later time kept, entries <= exploredResetAt dropped
 *                    (the LEGACY "Mark as explored" set; kept, shown as "explored (legacy)")
 *   exploredResetAt  max — the time of the last "Reset lesson progress"; it resets lessons too
 *   tutor            slug -> fields; `checks` per key: later reviewedAt wins WHOLE; other fields: union
 *   narration        {prefs, updatedAt}: later updatedAt wins
 *   lessons          slug -> {screen, index, updatedAt, completedAt, firstTry, state}, per topic:
 *                      the PLACE (everything but completedAt) of the later updatedAt wins whole;
 *                      completedAt is sticky: the earliest non-null of either side;
 *                      a record whose updatedAt <= exploredResetAt is dropped, a completedAt
 *                      <= exploredResetAt is cleared
 *   ties             the larger canonical JSON wins (deterministic, so the merge commutes)
 *
 * Pure: no DOM, no storage. Exposes globalThis.RHProgressMerge = { merge, canonical, empty }.
 */
(function (root) {
  'use strict';

  // Sorted keys, no whitespace: equal values give equal strings (Go's json.Marshal does the same).
  function canonical(value) {
    if (value === null || typeof value !== 'object') return JSON.stringify(value);
    if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
    return `{${Object.keys(value).sort().map(k => `${JSON.stringify(k)}:${canonical(value[k])}`).join(',')}}`;
  }

  const empty = () => ({ explored: {}, exploredResetAt: 0, tutor: {}, narration: null, lessons: {} });
  const larger = (a, b) => (canonical(a) >= canonical(b) ? a : b);
  const isObject = v => v !== null && typeof v === 'object' && !Array.isArray(v);

  function laterCheck(a, b) {
    const ta = Number(a && a.reviewedAt) || 0;
    const tb = Number(b && b.reviewedAt) || 0;
    if (ta !== tb) return ta > tb ? a : b;
    return larger(a, b);
  }

  function mergeChecks(a, b) {
    if (!isObject(a)) return b;
    if (!isObject(b)) return a;
    const out = { ...a };
    for (const [k, v] of Object.entries(b)) out[k] = k in out ? laterCheck(out[k], v) : v;
    return out;
  }

  // One lesson record in its canonical shape (every field present), so both sides compare alike.
  function lessonShape(r) {
    const num = v => (Number.isFinite(Number(v)) ? Number(v) : 0);
    return {
      screen: typeof r.screen === 'string' ? r.screen : 'intro',
      index: num(r.index),
      updatedAt: num(r.updatedAt),
      completedAt: r.completedAt == null ? null : num(r.completedAt),
      firstTry: isObject(r.firstTry) ? { correct: num(r.firstTry.correct), total: num(r.firstTry.total) } : null,
      state: isObject(r.state) ? r.state : null,
    };
  }

  function place(r) {
    const { completedAt, ...rest } = r;
    return rest;
  }

  function mergeLesson(a, b) {
    let win;
    if (a.updatedAt !== b.updatedAt) win = a.updatedAt > b.updatedAt ? a : b;
    else win = canonical(place(a)) >= canonical(place(b)) ? a : b;
    const done = [a.completedAt, b.completedAt].filter(v => v != null);
    return { ...win, completedAt: done.length ? Math.min(...done) : null };
  }

  function merge(a, b) {
    a = { ...empty(), ...(a || {}) };
    b = { ...empty(), ...(b || {}) };
    const out = empty();
    out.exploredResetAt = Math.max(Number(a.exploredResetAt) || 0, Number(b.exploredResetAt) || 0);
    for (const src of [a.explored || {}, b.explored || {}]) {
      for (const [slug, at] of Object.entries(src)) {
        if (!(slug in out.explored) || at > out.explored[slug]) out.explored[slug] = at;
      }
    }
    for (const [slug, at] of Object.entries(out.explored)) {
      if (at <= out.exploredResetAt) delete out.explored[slug];
    }
    for (const src of [a.tutor || {}, b.tutor || {}]) {
      for (const [slug, fields] of Object.entries(src)) {
        if (!isObject(fields)) continue;
        const dst = out.tutor[slug] || (out.tutor[slug] = {});
        for (const [name, v] of Object.entries(fields)) {
          if (!(name in dst)) dst[name] = v;
          else if (name === 'checks') dst[name] = mergeChecks(dst[name], v);
          else dst[name] = larger(dst[name], v);
        }
      }
    }
    for (const src of [a.lessons || {}, b.lessons || {}]) {
      for (const [slug, raw] of Object.entries(src)) {
        if (!isObject(raw)) continue;
        const rec = lessonShape(raw);
        out.lessons[slug] = slug in out.lessons ? mergeLesson(out.lessons[slug], rec) : rec;
      }
    }
    for (const [slug, rec] of Object.entries(out.lessons)) {
      if (rec.updatedAt <= out.exploredResetAt) delete out.lessons[slug];
      else if (rec.completedAt != null && rec.completedAt <= out.exploredResetAt) rec.completedAt = null;
    }
    const na = a.narration, nb = b.narration;
    if (!na || !nb) out.narration = na || nb || null;
    else if (na.updatedAt !== nb.updatedAt) out.narration = na.updatedAt > nb.updatedAt ? na : nb;
    else out.narration = canonical(na.prefs) >= canonical(nb.prefs) ? na : nb;
    // A structural copy: the result never aliases an input.
    return JSON.parse(JSON.stringify(out));
  }

  root.RHProgressMerge = { merge, canonical, empty };
})(typeof window !== 'undefined' ? window : globalThis);
