/*
 * progress-sync.js — local-first progress sync to the signed-in account (PUT /api/progress).
 *
 * localStorage stays the app's source of truth exactly as before (app.js and narration-player.js
 * read and write the same four keys: explored (legacy), tutor, lessons, narration). This file only:
 *   1. builds a progress DOCUMENT from those keys (+ its own bookkeeping in rabbit-hole-sync-v1:
 *      when each topic was first seen explored, when progress was last reset, when the narration
 *      prefs last changed — the merge needs times the app never stored);
 *   2. PUTs it — debounced after every change, and on sign-in, focus, `online` and once a minute —
 *      and writes the MERGED answer back (progress-merge.js, the server's rules), then asks app.js
 *      to re-read storage (applyStoredProgress). One PUT is both the push and the pull;
 *   3. offline or failing: keeps working locally and retries with backoff. Nothing is lost, because
 *      the next PUT carries the device's whole state and the server merges, never replaces.
 *
 * First sign-in on a device imports its existing progress (a merge: an empty device never erases
 * the account). A device whose progress belongs to ANOTHER account is not uploaded into this one:
 * its local progress is replaced by this account's.
 */
(function () {
  'use strict';

  const READ_KEY = 'rabbit-hole-field-guide-read-v1';
  const TUTOR_KEY = 'rabbit-hole-field-guide-tutor-v1';
  const NARR_KEY = 'rabbit-hole-narration-v1';
  const LESSON_KEY = 'rabbit-hole-lessons-v1'; // app.js lessonRecords: resume place + completion
  const META_KEY = 'rabbit-hole-sync-v1';
  const SLUG = /^[a-z0-9][a-z0-9-]{0,63}$/;
  const DEBOUNCE_MS = 800;
  const PERIOD_MS = 60 * 1000;
  const { merge, canonical } = window.RHProgressMerge;

  const st = { debounce: null, retry: null, retryMs: 0, inflight: null, again: false, applying: false, count: 0 };

  function getJSON(key, fallback) {
    try {
      const v = JSON.parse(localStorage.getItem(key) || 'null');
      return v === null ? fallback : v;
    } catch (error) {
      return fallback;
    }
  }

  function meta() {
    const m = getJSON(META_KEY, {});
    return { user: m.user || null, exploredAt: m.exploredAt || {}, resetAt: Number(m.resetAt) || 0, narration: m.narration || null };
  }

  function saveMeta(m) {
    try { localStorage.setItem(META_KEY, JSON.stringify(m)); } catch (error) { /* full / private mode */ }
  }

  const isObject = v => v !== null && typeof v === 'object' && !Array.isArray(v);

  // The device's progress as a document; records first-seen times into `m` (the caller saves it).
  function localDoc(m) {
    const now = Date.now();
    const explored = {};
    for (const slug of [].concat(getJSON(READ_KEY, []))) {
      if (typeof slug === 'string' && SLUG.test(slug)) explored[slug] = Number(m.exploredAt[slug]) || now;
    }
    m.exploredAt = { ...explored }; // a topic no longer explored (a reset) is forgotten here
    const tutor = {};
    for (const [slug, fields] of Object.entries(getJSON(TUTOR_KEY, {}))) {
      if (SLUG.test(slug) && isObject(fields)) tutor[slug] = fields;
    }
    const lessons = {};
    for (const [slug, rec] of Object.entries(getJSON(LESSON_KEY, {}))) {
      if (SLUG.test(slug) && isObject(rec)) lessons[slug] = rec;
    }
    let narration = null;
    const raw = localStorage.getItem(NARR_KEY);
    const prefs = raw ? getJSON(NARR_KEY, null) : null;
    if (isObject(prefs)) {
      // Prefs that predate this bookkeeping get time 1: any account value is newer than them.
      if (!m.narration || m.narration.json !== raw) m.narration = { json: raw, updatedAt: m.narration ? now : 1 };
      narration = { prefs, updatedAt: m.narration.updatedAt };
    }
    return { explored, exploredResetAt: m.resetAt, tutor, narration, lessons };
  }

  function applyDoc(doc, m) {
    st.applying = true;
    try {
      const order = Object.entries(doc.explored).sort((a, b) => a[1] - b[1]).map(([slug]) => slug);
      localStorage.setItem(READ_KEY, JSON.stringify(order));
      localStorage.setItem(TUTOR_KEY, JSON.stringify(doc.tutor));
      localStorage.setItem(LESSON_KEY, JSON.stringify(doc.lessons || {}));
      m.exploredAt = { ...doc.explored };
      m.resetAt = doc.exploredResetAt;
      if (doc.narration) {
        const json = JSON.stringify(doc.narration.prefs);
        if (canonical(getJSON(NARR_KEY, null)) !== canonical(doc.narration.prefs)) localStorage.setItem(NARR_KEY, json);
        m.narration = { json: localStorage.getItem(NARR_KEY), updatedAt: doc.narration.updatedAt };
      }
      if (typeof applyStoredProgress === 'function') applyStoredProgress(); // app.js re-reads storage
    } finally {
      st.applying = false;
    }
  }

  const LABELS = {
    local: 'Progress saved on this device only',
    syncing: 'Syncing…',
    synced: 'Progress synced',
    offline: 'Offline — your progress will sync when you reconnect',
    error: 'Sync failed — retrying',
    refused: 'Sync refused this device’s data — it stays saved here',
  };

  function setStatus(name) {
    const bar = document.querySelector('.rh-account');
    if (!bar) return;
    bar.dataset.sync = name;
    bar.dataset.syncCount = String(st.count);
    const el = bar.querySelector('.rh-sync-status');
    if (el && el.textContent !== LABELS[name]) el.textContent = LABELS[name];
  }

  function scheduleRetry() {
    clearTimeout(st.retry);
    st.retryMs = Math.min(st.retryMs ? st.retryMs * 2 : 3000, 60000);
    st.retry = setTimeout(() => sync('retry'), st.retryMs);
  }

  function soon(delay = DEBOUNCE_MS) {
    clearTimeout(st.debounce);
    st.debounce = setTimeout(() => sync('change'), delay);
  }

  async function sync(reason) {
    const user = window.RHAuth && window.RHAuth.user();
    if (!user) { setStatus('local'); return; }
    if (st.inflight) { st.again = true; return; }
    clearTimeout(st.debounce);
    clearTimeout(st.retry);
    st.inflight = (async () => {
      const m = meta();
      let body;
      if (m.user && m.user !== user.id) {
        // This device's progress is another account's: never upload it into this one.
        st.applying = true;
        try {
          localStorage.removeItem(READ_KEY);
          localStorage.removeItem(TUTOR_KEY);
          localStorage.removeItem(LESSON_KEY);
          if (typeof applyStoredProgress === 'function') applyStoredProgress();
        } finally {
          st.applying = false;
        }
        m.exploredAt = {};
        m.resetAt = 0;
        body = { explored: {}, exploredResetAt: 0, tutor: {}, narration: null, lessons: {} };
      } else {
        body = localDoc(m);
      }
      m.user = user.id;
      saveMeta(m);
      setStatus('syncing');
      const response = await window.RHAuth.fetch('api/progress', {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      });
      if (response.status === 401) { await response.text().catch(() => ''); setStatus('local'); return; }
      if (response.status === 400 || response.status === 413) {
        const err = await response.json().catch(() => ({}));
        console.warn('progress sync refused:', err.error || response.status);
        setStatus('refused');
        return;
      }
      if (!response.ok) {
        await response.text().catch(() => ''); // drain it: an unread body keeps the request open
        throw new Error(`HTTP ${response.status}`);
      }
      const server = await response.json();
      if (!window.RHAuth.user() || window.RHAuth.user().id !== user.id) return; // signed out / switched meanwhile
      const m2 = meta();
      const current = localDoc(m2); // what the device has NOW (it may have changed during the request)
      const changedMeanwhile = canonical(current) !== canonical(body);
      // The server bounds a reset by ITS clock (server/progress.go clampTimes): unless this device
      // reset again meanwhile, its answer is the truth, or a device whose clock runs ahead would keep
      // its future reset locally and drop every other device's later progress.
      if (current.exploredResetAt === body.exploredResetAt) current.exploredResetAt = server.exploredResetAt;
      const merged = merge(current, server);
      applyDoc(merged, m2);
      saveMeta(m2);
      st.retryMs = 0;
      st.count += 1;
      // The device changed mid-flight: send that too. (Not "merged differs from the answer": the
      // server clamps clock-skewed times, so that would resend for ever.)
      if (changedMeanwhile) st.again = true;
      setStatus('synced');
    })().catch(error => {
      setStatus(navigator.onLine === false || error instanceof TypeError ? 'offline' : 'error');
      scheduleRetry();
    }).finally(() => {
      st.inflight = null;
      if (st.again) { st.again = false; soon(50); }
    });
    return st.inflight;
  }

  /* ---------- triggers ---------- */

  document.addEventListener('rh:progress-reset', () => {
    const m = meta();
    m.resetAt = Date.now();
    saveMeta(m);
  });
  document.addEventListener('rh:progress-changed', () => {
    if (st.applying) return;
    const m = meta();
    localDoc(m); // timestamp what changed, signed in or not
    saveMeta(m);
    if (window.RHAuth && window.RHAuth.user()) { setStatus(navigator.onLine === false ? 'offline' : 'syncing'); soon(); }
  });
  document.addEventListener('rh:auth', event => {
    clearTimeout(st.retry);
    st.retryMs = 0;
    if (event.detail && event.detail.user) sync('signin');
    else setStatus('local');
  });
  window.addEventListener('online', () => sync('online'));
  window.addEventListener('focus', () => sync('focus'));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') sync('visible'); });
  setInterval(() => { if (document.visibilityState === 'visible') sync('periodic'); }, PERIOD_MS);

  window.RHProgressSync = { sync, localDoc: () => localDoc(meta()), state: st };
  const start = () => { setStatus(window.RHAuth && window.RHAuth.user() ? 'syncing' : 'local'); sync('load'); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
}());
