/*
 * narration-player.js — plays the baked narration (narration/manifest.json) of the lesson screen on view
 * and highlights each word ON THE PAGE as it is spoken. No captions, no network beyond this site, no
 * synthesis: clips are made ahead of time by narration/pipeline.mjs.
 *
 * Integration: lesson-engine.js calls window.narration.refresh(screenEl, screenKey) after every render.
 *   - a NEW screenKey stops whatever was playing (leaving a screen always stops audio);
 *   - the same key re-rendered (an answer picked, an example step revealed) keeps playing, re-binds to
 *     the new DOM, and treats blocks that just appeared (feedback, a reveal, a new step) as FRESH: they
 *     auto-play when autoplay is on, and are where "Listen" starts when it is off.
 * Each [data-narration-id] block with an up-to-date clip has its words wrapped in <span class="narr-w">
 * at the character spans in its timing file; the wrapped text is checked to be identical to the block's
 * textContent first (a block whose text no longer matches its clip is left alone and never played).
 *
 * Controls (one bar per screen, before the screen body): Listen/Pause, speed 1× / 1.25× / 1.5×
 * (playbackRate with preservesPitch), Autoplay (remembered in localStorage with the speed). Click a word
 * to play from it (a double-click or a drag selects text instead, for study chat's highlight-to-ask). Keyboard: the bar's buttons; ← / → on the bar jump to the previous / next block.
 * The highlight is driven by audio.currentTime on every animation frame, so it follows any playbackRate
 * and any seek. Under prefers-reduced-motion the highlight changes without a transition (styles.css).
 */
(() => {
  const PREFS_KEY = 'rabbit-hole-narration-v1';
  const RATES = [1, 1.25, 1.5];
  const MANIFEST_URL = 'narration/manifest.json';
  const supported = typeof Audio !== 'undefined' && Boolean(new Audio().canPlayType('audio/webm; codecs=opus'));

  const prefs = (() => {
    try { return { autoplay: false, rate: 1, ...JSON.parse(localStorage.getItem(PREFS_KEY) || '{}') }; } catch { return { autoplay: false, rate: 1 }; }
  })();
  if (!RATES.includes(prefs.rate)) prefs.rate = 1;
  const savePrefs = () => {
    try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch { /* private mode: not remembered */ }
    document.dispatchEvent(new CustomEvent('rh:progress-changed')); // progress-sync.js
  };

  let manifest = null;
  const manifestReady = supported
    ? fetch(MANIFEST_URL).then(r => (r.ok ? r.json() : null)).catch(() => null).then(m => { manifest = m && m.clips ? m : { clips: {} }; })
    : Promise.resolve().then(() => { manifest = { clips: {} }; });
  const timings = new Map();
  const timingOf = id => {
    if (!timings.has(id)) timings.set(id, fetch(manifest.clips[id].timing).then(r => (r.ok ? r.json() : null)).catch(() => null));
    return timings.get(id);
  };

  // Clips are fetched whole into Blob URLs: a blob is always seekable, whereas a plain static server
  // without HTTP Range support (python -m http.server, which start.sh uses) makes a streamed WebM
  // unseekable, and click-to-seek would silently restart from 0. Clips are small (~20-60 KB).
  const blobs = new Map();
  const blobOf = id => {
    if (!blobs.has(id)) {
      blobs.set(id, fetch(manifest.clips[id].audio).then(r => (r.ok ? r.blob() : null)).then(b => (b && b.size >= 1000 ? URL.createObjectURL(b) : null)).catch(() => null));
    }
    return blobs.get(id);
  };

  const audio = supported ? new Audio() : null;
  if (audio) { audio.preload = 'auto'; audio.preservesPitch = true; }

  const state = {
    root: null, key: null, seen: new Set(), fresh: [],
    queue: [], qi: -1, id: null, words: null, spans: [], wordIndex: -1,
    status: 'idle', // idle | playing | paused
    raf: 0, renderToken: 0,
  };

  const blocksIn = root => [...root.querySelectorAll('[data-narration-id]')].filter(el => el.dataset.narrReady === '1');
  const visible = el => el.isConnected && (el.checkVisibility ? el.checkVisibility() : el.offsetParent !== null);
  const blockEl = id => (state.root ? blocksIn(state.root).find(el => el.dataset.narrationId === id) : null);

  /* ---------- wrapping ---------- */

  function wrap(el, timing) {
    if (el.dataset.narrReady === '1') return true;
    if (!timing || el.textContent !== timing.text) return false;
    const words = timing.words;
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    const nodes = [];
    for (let n = walker.nextNode(); n; n = walker.nextNode()) nodes.push(n);
    let offset = 0;
    let wi = 0;
    for (const node of nodes) {
      const text = node.nodeValue;
      const start = offset;
      const end = offset + text.length;
      offset = end;
      while (wi < words.length && words[wi].charEnd <= start) wi += 1;
      if (wi >= words.length || words[wi].charStart >= end) continue;
      const frag = document.createDocumentFragment();
      let at = start;
      for (let k = wi; k < words.length && words[k].charStart < end; k += 1) {
        const a = Math.max(words[k].charStart, start);
        const b = Math.min(words[k].charEnd, end);
        if (a > at) frag.appendChild(document.createTextNode(text.slice(at - start, a - start)));
        const span = document.createElement('span');
        span.className = 'narr-w';
        span.dataset.w = String(k);
        span.textContent = text.slice(a - start, b - start);
        frag.appendChild(span);
        at = b;
      }
      if (at < end) frag.appendChild(document.createTextNode(text.slice(at - start)));
      node.parentNode.replaceChild(frag, node);
    }
    el.dataset.narrReady = '1';
    el.classList.add('narr-block');
    return true;
  }

  /* ---------- highlight ---------- */

  function setWord(index) {
    if (index === state.wordIndex) return;
    state.spans.forEach(s => s.classList.remove('is-current'));
    state.wordIndex = index;
    const el = blockEl(state.id);
    if (!el || index < 0) { state.spans = []; return; }
    state.spans = [...el.querySelectorAll(`.narr-w[data-w="${index}"]`)];
    state.spans.forEach(s => s.classList.add('is-current'));
  }

  function wordAt(t) {
    const w = state.words;
    if (!w || !w.length) return -1;
    if (t < w[0].start) return 0; // the breath before the first word: show where it starts
    let lo = 0, hi = w.length - 1;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (w[mid].start <= t) lo = mid; else hi = mid - 1; }
    return lo;
  }

  function tick() {
    state.raf = 0;
    if (state.status !== 'playing') return;
    const el = blockEl(state.id);
    if (!el || !visible(el)) { stop(); return; } // the block left the page (screen changed, lesson closed)
    setWord(wordAt(audio.currentTime));
    state.raf = requestAnimationFrame(tick);
  }

  /* ---------- playback ---------- */

  function clearBlockClass() {
    state.root?.querySelectorAll('.narr-block.is-speaking').forEach(el => el.classList.remove('is-speaking'));
  }

  async function playBlock(qi, seekTo = 0) {
    const id = state.queue[qi];
    const el = id && blockEl(id);
    if (!el) { finish(); return; }
    const token = ++state.renderToken;
    const [timing, src] = await Promise.all([timingOf(id), blobOf(id)]);
    if (token !== state.renderToken) return;
    if (!timing || !src) { finish(); return; }
    state.qi = qi; state.id = id; state.words = timing.words; state.wordIndex = -1; state.spans = [];
    clearBlockClass();
    el.classList.add('is-speaking');
    state.fresh = state.fresh.filter(f => f !== id);
    if (audio.src !== src) { audio.src = src; }
    audio.defaultPlaybackRate = prefs.rate;
    audio.playbackRate = prefs.rate;
    audio.preservesPitch = true;
    const start = () => { try { audio.currentTime = seekTo; } catch { /* not seekable yet */ } };
    if (audio.readyState >= 1) start(); else audio.addEventListener('loadedmetadata', start, { once: true });
    state.status = 'playing';
    renderBar();
    try { await audio.play(); } catch { if (token === state.renderToken) { state.status = 'idle'; renderBar(); } return; }
    if (!state.raf) state.raf = requestAnimationFrame(tick);
  }

  function finish() {
    setWord(-1);
    clearBlockClass();
    state.status = 'idle'; state.id = null; state.words = null; state.qi = -1; state.queue = [];
    renderBar();
  }

  function stop() {
    state.renderToken += 1;
    if (audio) { audio.pause(); }
    if (state.raf) cancelAnimationFrame(state.raf);
    state.raf = 0;
    finish();
  }

  function readingOrder() {
    return state.root ? blocksIn(state.root).filter(visible).map(el => el.dataset.narrationId) : [];
  }

  function playFrom(id, seekTo = 0) {
    state.queue = readingOrder();
    const qi = Math.max(0, state.queue.indexOf(id));
    playBlock(qi, seekTo);
  }

  function toggle() {
    if (state.status === 'playing') { audio.pause(); state.status = 'paused'; renderBar(); return; }
    if (state.status === 'paused') {
      state.status = 'playing';
      audio.play().then(() => { if (!state.raf) state.raf = requestAnimationFrame(tick); }).catch(() => { state.status = 'paused'; renderBar(); });
      renderBar();
      return;
    }
    const order = readingOrder();
    if (!order.length) return;
    const fresh = state.fresh.find(id => order.includes(id));
    playFrom(fresh || order[0]);
  }

  function step(delta) {
    const order = readingOrder();
    if (!order.length) return;
    const at = state.id ? order.indexOf(state.id) : -1;
    const next = order[Math.min(order.length - 1, Math.max(0, at + delta))];
    if (next) playFrom(next);
  }

  if (audio) {
    audio.addEventListener('ended', () => {
      if (state.status !== 'playing') return;
      if (state.qi + 1 < state.queue.length) playBlock(state.qi + 1); else finish();
    });
  }

  /* ---------- controls ---------- */

  function renderBar() {
    const root = state.root;
    if (!root || !root.isConnected) return;
    let bar = root.parentNode.querySelector(':scope > .narration-bar');
    const any = blocksIn(root).length > 0;
    if (!any) { bar?.remove(); return; }
    if (!bar) {
      bar = document.createElement('div');
      bar.className = 'narration-bar';
      bar.setAttribute('role', 'group');
      bar.setAttribute('aria-label', 'Narration');
      bar.dataset.testid = 'narration-bar';
      bar.innerHTML = `<button type="button" class="button button-quiet narr-play" data-narr="play"></button>
        <button type="button" class="button button-quiet narr-rate" data-narr="rate"></button>
        <button type="button" class="button button-quiet narr-auto" data-narr="autoplay"></button>`;
      bar.querySelector('[data-narr="play"]').addEventListener('click', toggle);
      bar.querySelector('[data-narr="rate"]').addEventListener('click', () => {
        prefs.rate = RATES[(RATES.indexOf(prefs.rate) + 1) % RATES.length];
        savePrefs();
        if (audio) { audio.defaultPlaybackRate = prefs.rate; audio.playbackRate = prefs.rate; }
        renderBar();
      });
      bar.querySelector('[data-narr="autoplay"]').addEventListener('click', () => { prefs.autoplay = !prefs.autoplay; savePrefs(); renderBar(); });
      bar.addEventListener('keydown', event => {
        if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') { event.preventDefault(); step(event.key === 'ArrowRight' ? 1 : -1); }
      });
      root.parentNode.insertBefore(bar, root);
    }
    const play = bar.querySelector('[data-narr="play"]');
    const playing = state.status === 'playing';
    play.textContent = playing ? '❚❚ Pause' : state.status === 'paused' ? '▶ Resume' : '▶ Listen';
    play.setAttribute('aria-label', playing ? 'Pause narration' : state.status === 'paused' ? 'Resume narration' : 'Listen to this screen');
    bar.dataset.status = state.status;
    const rate = bar.querySelector('[data-narr="rate"]');
    rate.textContent = `${prefs.rate}×`;
    rate.setAttribute('aria-label', `Narration speed ${prefs.rate}×, change`);
    const auto = bar.querySelector('[data-narr="autoplay"]');
    auto.textContent = `Autoplay ${prefs.autoplay ? 'on' : 'off'}`;
    auto.setAttribute('aria-pressed', String(prefs.autoplay));
  }

  /* ---------- render hook ---------- */

  async function refresh(root, key) {
    if (!root) return;
    const call = (refresh.calls = (refresh.calls || 0) + 1);
    await manifestReady;
    if (call !== refresh.calls) return; // a newer render superseded this one
    const newScreen = key !== state.key;
    if (newScreen) { stop(); state.key = key; state.seen = new Set(); state.fresh = []; }
    state.root = root;
    const candidates = [...root.querySelectorAll('[data-narration-id]')].filter(el => manifest.clips[el.dataset.narrationId]);
    const loaded = await Promise.all(candidates.map(el => timingOf(el.dataset.narrationId)));
    if (call !== refresh.calls) return;
    candidates.forEach((el, i) => wrap(el, loaded[i]));
    const present = blocksIn(root).map(el => el.dataset.narrationId);
    const appeared = present.filter(id => !state.seen.has(id));
    present.forEach(id => state.seen.add(id));
    state.fresh = state.fresh.filter(id => present.includes(id));
    if (!newScreen) state.fresh.push(...appeared.filter(id => !state.fresh.includes(id)));
    // The block being spoken was replaced by this render: keep going on the new element, or stop.
    if (state.id && !present.includes(state.id)) stop();
    else if (state.id) { const index = state.wordIndex; state.wordIndex = -2; setWord(index); blockEl(state.id)?.classList.add('is-speaking'); }
    renderBar();
    if (!prefs.autoplay || !present.length) return;
    if (newScreen) { if (state.status === 'idle') playFrom(readingOrder()[0]); return; }
    const freshVisible = appeared.filter(id => readingOrder().includes(id));
    if (!freshVisible.length) return;
    if (state.status === 'playing') { for (const id of freshVisible) if (!state.queue.includes(id)) state.queue.push(id); }
    else playFrom(freshVisible[0]);
  }

  // Click a word = play from it. But the words are also what a learner SELECTS (study chat's highlight-to-ask):
  // a double-click selects a word and a drag selects a phrase, and neither may start the narration. So a click
  // waits SELECT_GRACE_MS and is dropped if a second click came or the selection is no longer empty.
  const SELECT_GRACE_MS = 250;
  let pendingSeek = 0;
  document.addEventListener('dblclick', () => { clearTimeout(pendingSeek); pendingSeek = 0; });
  document.addEventListener('click', event => {
    const span = event.target.closest?.('.narr-block .narr-w');
    if (!span || !state.root?.contains(span) || span.closest('.rh-term')) return; // a glossary term opens its definition instead
    clearTimeout(pendingSeek);
    if (event.detail > 1) { pendingSeek = 0; return; }
    pendingSeek = setTimeout(() => { pendingSeek = 0; if (window.getSelection()?.isCollapsed !== false) seekToWord(span); }, SELECT_GRACE_MS);
  });

  function seekToWord(span) {
    if (!span.isConnected) return;
    const el = span.closest('[data-narration-id]');
    const id = el.dataset.narrationId;
    timingOf(id).then(timing => {
      const word = timing?.words[Number(span.dataset.w)];
      if (!word) return;
      if (state.id === id && state.status !== 'idle') {
        audio.currentTime = word.start;
        if (state.status === 'paused') toggle();
      } else playFrom(id, word.start);
    });
  }

  let lastRefresh = Promise.resolve();
  window.narration = {
    refresh: (root, key) => (lastRefresh = refresh(root, key)),
    /** Resolves once the latest render's blocks are wrapped and its bar is drawn (tests wait on it). */
    settled: () => lastRefresh,
    stop,
    ready: () => manifestReady,
    /** For tests and debugging: what is playing and where. */
    debug: () => ({ status: state.status, id: state.id, word: state.wordIndex, time: audio ? audio.currentTime : null, rate: audio ? audio.playbackRate : null, preservesPitch: audio ? audio.preservesPitch : null, paused: audio ? audio.paused : null, src: audio ? audio.src : null, prefs: { ...prefs }, fresh: [...state.fresh], queue: [...state.queue] }),
  };
})();
