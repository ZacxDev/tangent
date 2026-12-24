/*
 * chat-panel.js — the agentic study chat: an always-available panel on topic pages,
 * highlight-to-ask, dictation, streamed answers with a live activity line and sources.
 *
 * Talks only to this app's own server (server/main.go): /api/health, /api/chat,
 * /api/stream (SSE), /api/stop, /api/threads, /api/stt — every call with the signed-in
 * account's token (auth.js RHAuth.fetch / RHAuth.stream; the stream is SSE over fetch because
 * EventSource cannot send a header). Threads are per account and topic. Signed out, the panel
 * asks to sign in. Served statically (start.sh) there is no /api, so the panel says the chat is
 * unavailable and nothing else changes.
 *
 * Context comes from window.studyContext() (study-context.js). Model output is rendered
 * by renderMarkdown below, which ESCAPES everything first and only then builds a fixed
 * set of tags; no model text is ever assigned as HTML unescaped.
 */
(function () {
  const STEP_MS = 400;
  const MAX_RECORD_MS = 5 * 60 * 1000;
  const POST_HEADERS = { 'Content-Type': 'application/json', 'X-RH-Chat': '1' };

  const state = {
    available: null,   // null = checking, false = unavailable, true = ready
    reason: '',        // when unavailable: 'signed-out' | 'no-server'
    dictation: false,
    open: false,
    slug: null,
    stream: null,
    retryTimer: null,
    live: null,        // { id, el, answer, tools: Map, sources: [] } for the run in progress
    quote: '',
    anchor: null,
    recorder: null,
    lastLabel: '',
  };

  /* ---------- safe markdown ---------- */

  function esc(value) {
    return String(value ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function safeURL(raw) {
    try {
      const url = new URL(raw.replace(/&amp;/g, '&'), location.href);
      return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null;
    } catch (error) {
      return null;
    }
  }

  function inline(escaped) {
    // Input is ALREADY escaped. Code spans are lifted out first so their content is not
    // re-interpreted; links accept http(s) only.
    // Links are lifted out too, BEFORE emphasis runs, so a `*` or `_` inside a URL
    // can never be turned into <em> inside the href (PR #3 audit); the link's own text
    // gets emphasis on its own.
    const codes = [];
    const links = [];
    const emphasis = text => text.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>').replace(/(^|[^*\w])\*([^*\n]+)\*(?!\w)/g, '$1<em>$2</em>');
    let out = escaped.replace(/`([^`\n]+)`/g, (_, code) => `\u0000${codes.push(code) - 1}\u0000`);
    out = out.replace(/\[([^\]\n]+)\]\(([^)\s]+)\)/g, (match, text, href) => {
      const url = safeURL(href);
      return url ? `\u0001${links.push(`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer nofollow">${emphasis(text)}</a>`) - 1}\u0001` : match;
    });
    out = emphasis(out).replace(/\u0001(\d+)\u0001/g, (_, i) => links[Number(i)]);
    return out.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${codes[Number(i)]}</code>`);
  }

  function renderMarkdown(text) {
    const parts = String(text ?? '').split(/^```[^\n]*\n?/m);
    let html = '';
    parts.forEach((part, index) => {
      if (index % 2 === 1) {
        html += `<pre><code>${esc(part.replace(/\n$/, ''))}</code></pre>`;
        return;
      }
      let list = null;
      let para = [];
      const flushPara = () => { if (para.length) { html += `<p>${para.join('<br>')}</p>`; para = []; } };
      const flushList = () => { if (list) { html += `<${list.type}>${list.items.map(item => `<li>${item}</li>`).join('')}</${list.type}>`; list = null; } };
      for (const raw of part.split('\n')) {
        const line = raw.trimEnd();
        const bullet = /^\s*[-*+]\s+(.*)$/.exec(line);
        const numbered = /^\s*\d+[.)]\s+(.*)$/.exec(line);
        const heading = /^(#{1,4})\s+(.*)$/.exec(line);
        if (!line.trim()) { flushPara(); flushList(); continue; }
        if (heading) { flushPara(); flushList(); html += `<p class="rh-md-h"><strong>${inline(esc(heading[2]))}</strong></p>`; continue; }
        if (bullet || numbered) {
          flushPara();
          const type = bullet ? 'ul' : 'ol';
          if (!list || list.type !== type) { flushList(); list = { type, items: [] }; }
          list.items.push(inline(esc((bullet || numbered)[1])));
          continue;
        }
        flushList();
        para.push(inline(esc(line)));
      }
      flushPara();
      flushList();
    });
    return html;
  }

  /* ---------- DOM ---------- */

  const root = document.createElement('div');
  root.innerHTML = `
    <button type="button" id="rh-chat-launcher" class="rh-chat-launcher" aria-controls="rh-chat" aria-expanded="false" hidden>
      <span aria-hidden="true">✦</span> Ask about this topic
    </button>
    <button type="button" id="rh-ask-selection" class="rh-ask-selection" hidden>Ask about this</button>
    <aside id="rh-chat" class="rh-chat" aria-label="Tangent study chat" hidden>
      <header class="rh-chat-head">
        <div class="rh-chat-titles">
          <span class="eyebrow">ASK TANGENT · STUDY CHAT</span>
          <h2 id="rh-chat-title">Ask anything</h2>
          <p class="rh-chat-context" data-testid="chat-context-label">Context: <span id="rh-chat-context"></span></p>
        </div>
        <button type="button" class="text-button rh-chat-close" id="rh-chat-close" aria-label="Collapse the study chat">Collapse ✕</button>
      </header>
      <div id="rh-chat-status" class="rh-chat-status" role="status"></div>
      <button type="button" id="rh-chat-signin" class="button button-primary rh-chat-signin" data-testid="chat-signin" hidden>Sign in to ask</button>
      <div id="rh-chat-log" class="rh-chat-log" role="log" aria-live="polite" aria-relevant="additions text" data-testid="chat-log"></div>
      <form id="rh-chat-form" class="rh-chat-form">
        <div id="rh-chat-quote" class="rh-chat-quote" data-testid="chat-quote" hidden>
          <span class="rh-quote-text" id="rh-chat-quote-text"></span>
          <button type="button" class="rh-quote-remove" id="rh-chat-quote-remove" aria-label="Remove the highlighted passage">✕</button>
        </div>
        <label class="visually-hidden" for="rh-chat-input">Your question</label>
        <textarea id="rh-chat-input" rows="3" placeholder="Ask about what you're reading — or highlight text and press “Ask about this”."></textarea>
        <div class="rh-chat-actions">
          <button type="button" id="rh-chat-mic" class="button button-quiet rh-chat-mic" aria-pressed="false" title="Dictate">🎙 Dictate</button>
          <span id="rh-chat-mic-status" class="rh-chat-mic-status" role="status"></span>
          <button type="button" id="rh-chat-stop" class="button button-quiet" hidden>■ Stop</button>
          <button type="submit" id="rh-chat-send" class="button button-primary">Send</button>
        </div>
      </form>
    </aside>`;
  document.body.appendChild(root);

  const $ = id => document.getElementById(id);
  const launcher = $('rh-chat-launcher');
  const askButton = $('rh-ask-selection');
  const panel = $('rh-chat');
  const log = $('rh-chat-log');
  const input = $('rh-chat-input');
  const sendButton = $('rh-chat-send');
  const stopButton = $('rh-chat-stop');
  const micButton = $('rh-chat-mic');
  const micStatus = $('rh-chat-mic-status');
  const statusEl = $('rh-chat-status');
  const quoteBox = $('rh-chat-quote');

  function setStatus(text) { statusEl.textContent = text || ''; }

  function context(anchor) {
    try {
      return typeof window.studyContext === 'function' ? window.studyContext(anchor ? { anchor } : {}) : null;
    } catch (error) {
      return null;
    }
  }

  function applyAvailability() {
    const ok = state.available === true;
    input.disabled = !ok;
    sendButton.disabled = !ok || Boolean(state.live);
    micButton.hidden = !(ok && state.dictation && window.MediaRecorder && navigator.mediaDevices);
    panel.dataset.available = state.available === null ? 'checking' : String(ok);
    panel.dataset.reason = state.available === false ? state.reason : '';
    $('rh-chat-signin').hidden = !(state.available === false && state.reason === 'signed-out');
    if (state.available === false && state.reason === 'signed-out') setStatus('Sign in to use the study chat. Your questions and answers are kept with your account.');
    else if (state.available === false) setStatus('Chat unavailable — this copy of the app is running without its server, so the study agent can’t be reached. Everything else works as usual.');
    else if (state.available === null) setStatus('Connecting…');
    else if (!state.live) setStatus('');
    // Lesson UI that hands questions to the chat (lesson-engine.js "Ask more") shows itself only when ok.
    document.dispatchEvent(new CustomEvent('rh:chat-availability', { detail: { available: ok } }));
  }

  /* ---------- rendering turns ---------- */

  function userBubble(question, highlight, stepLabel) {
    const el = document.createElement('div');
    el.className = 'rh-msg rh-msg-user';
    el.dataset.testid = 'chat-user';
    el.innerHTML = `${highlight ? `<blockquote class="rh-msg-quote" data-testid="chat-user-quote">${esc(highlight)}</blockquote>` : ''}
      <div class="rh-msg-text">${esc(question).replace(/\n/g, '<br>')}</div>
      ${stepLabel ? `<div class="rh-msg-meta" data-testid="chat-asked-at">Asked at: ${esc(stepLabel)}</div>` : ''}`;
    log.appendChild(el);
    return el;
  }

  function assistantBubble() {
    const el = document.createElement('div');
    el.className = 'rh-msg rh-msg-agent';
    el.dataset.testid = 'chat-agent';
    el.innerHTML = `<div class="rh-msg-activity" data-testid="chat-activity" aria-live="off"></div>
      <div class="rh-msg-answer" data-testid="chat-answer"></div>
      <details class="rh-msg-steps" hidden><summary></summary><ol></ol></details>
      <div class="rh-msg-sources" data-testid="chat-sources" hidden><span class="eyebrow">SOURCES READ</span><ul></ul></div>
      <div class="rh-msg-note" hidden></div>`;
    log.appendChild(el);
    return el;
  }

  function renderTools(el, tools) {
    const steps = el.querySelector('.rh-msg-steps');
    const list = [...tools.values()].filter(tool => tool.label);
    steps.hidden = list.length === 0;
    steps.querySelector('summary').textContent = `${list.length} research step${list.length === 1 ? '' : 's'}`;
    steps.querySelector('ol').innerHTML = list.map(tool => `<li class="is-${esc(tool.status || 'running')}">${esc(tool.label)}${tool.status === 'failed' || tool.status === 'error' ? ' <span class="rh-step-failed">(failed)</span>' : ''}</li>`).join('');
  }

  function renderSources(el, sources) {
    const box = el.querySelector('.rh-msg-sources');
    box.hidden = sources.length === 0;
    box.querySelector('ul').innerHTML = sources.map(src => {
      const url = safeURL(src);
      return url ? `<li><a href="${esc(url)}" target="_blank" rel="noopener noreferrer nofollow">${esc(new URL(url).hostname + new URL(url).pathname)}</a></li>` : '';
    }).join('');
  }

  function noteOn(el, text) {
    const note = el.querySelector('.rh-msg-note');
    note.hidden = !text;
    note.textContent = text || '';
  }

  function renderHistoryTurn(turn) {
    userBubble(turn.question, turn.highlight, turn.stepLabel);
    const el = assistantBubble();
    el.querySelector('.rh-msg-answer').innerHTML = renderMarkdown(turn.answer || '');
    const tools = new Map((turn.tools || []).map((tool, i) => [String(i), { label: tool.label, status: tool.status }]));
    renderTools(el, tools);
    renderSources(el, turn.sources || []);
    if (turn.error) noteOn(el, turn.error);
  }

  function startLive(id, el) {
    state.live = { id: id || null, el: el || assistantBubble(), answer: '', tools: new Map(), sources: [] };
    state.live.el.classList.add('is-live');
    stopButton.hidden = false;
    applyAvailability();
    setStatus('The agent is working…');
    return state.live;
  }

  function resetLive(live) {
    live.answer = '';
    live.tools = new Map();
    live.sources = [];
    live.el.querySelector('.rh-msg-answer').innerHTML = '';
    renderTools(live.el, live.tools);
    renderSources(live.el, live.sources);
  }

  function endLive(outcome, message) {
    const live = state.live;
    if (!live) return;
    live.el.classList.remove('is-live');
    live.el.querySelector('.rh-msg-activity').textContent = '';
    const notes = { interrupted: 'Stopped.', deadline: message || 'Stopped at the turn time limit.', failed: message || 'The agent ran into an error.', ended: '' };
    noteOn(live.el, outcome && outcome !== 'succeeded' ? (notes[outcome] ?? message ?? '') : '');
    if (!live.answer && outcome === 'succeeded') noteOn(live.el, 'The agent finished without a written answer.');
    state.live = null;
    stopButton.hidden = true;
    applyAvailability();
    setStatus('');
  }

  function onEvent(ev) {
    if (ev.type === 'hello') {
      if (ev.running) {
        const live = state.live || startLive(ev.turn);
        resetLive(live); // the server replays the run from its start next
        if (ev.turn) live.id = ev.turn;
      } else if (state.live && state.live.id) {
        // The run ended while we were disconnected: show the stored answer instead.
        endLive('ended');
        loadThread(state.slug);
      }
      return;
    }
    if (ev.type === 'status') {
      if (!state.live) startLive(ev.turn);
      else if (!state.live.id) state.live.id = ev.turn;
      return;
    }
    const live = state.live;
    if (!live) return;
    if (ev.turn && live.id && ev.turn !== live.id) return;
    if (ev.type === 'delta') {
      live.answer += ev.text || '';
      live.el.querySelector('.rh-msg-answer').innerHTML = renderMarkdown(live.answer);
      live.el.querySelector('.rh-msg-activity').textContent = 'Writing…';
    } else if (ev.type === 'tool') {
      const prior = live.tools.get(ev.id) || {};
      const tool = { label: ev.label || prior.label || '', status: ev.phase };
      live.tools.set(ev.id, tool);
      if (ev.phase === 'started' || ev.phase === 'running') live.el.querySelector('.rh-msg-activity').textContent = tool.label || 'Working…';
      renderTools(live.el, live.tools);
    } else if (ev.type === 'source') {
      if (ev.url && !live.sources.includes(ev.url)) live.sources.push(ev.url);
      renderSources(live.el, live.sources);
    } else if (ev.type === 'done') {
      endLive(ev.outcome, ev.message);
    }
  }

  /* ---------- server I/O ---------- */

  const auth = window.RHAuth;

  async function checkHealth() {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      if (!auth || !auth.user()) {
        state.available = false;
        state.reason = auth && await auth.serverAvailable() ? 'signed-out' : 'no-server';
        return;
      }
      const response = await auth.fetch('api/health', { signal: controller.signal });
      const type = response.headers.get('content-type') || '';
      if (response.status === 401) { state.available = false; state.reason = 'signed-out'; return; }
      if (!response.ok || !type.includes('json')) throw new Error(`health ${response.status}`);
      const body = await response.json();
      state.available = Boolean(body.chat);
      state.reason = body.chat ? '' : 'no-server';
      state.dictation = Boolean(body.dictation);
      if (!body.chat) setTimeout(checkHealth, 15000); // the agent may still be starting
    } catch (error) {
      state.available = false;
      state.reason = 'no-server';
    } finally {
      clearTimeout(timer);
      applyAvailability();
      if (state.available && state.open && state.slug) {
        connect(state.slug);
        if (log.dataset.loaded !== state.slug) loadThread(state.slug);
      }
    }
  }

  async function loadThread(slug) {
    if (state.available !== true || !slug) return;
    try {
      const response = await auth.fetch(`api/threads?slug=${encodeURIComponent(slug)}`);
      if (!response.ok) throw new Error(String(response.status));
      const thread = await response.json();
      if (slug !== state.slug) return;
      const keepLive = state.live;
      log.innerHTML = '';
      (thread.turns || []).forEach(renderHistoryTurn);
      if (!thread.turns || !thread.turns.length) log.innerHTML = '<p class="rh-chat-empty" data-testid="chat-empty">No questions on this topic yet. Ask about anything you’re reading; the agent can search the web and run calculations.</p>';
      if (thread.pending) {
        userBubble(thread.pending.question, thread.pending.highlight, thread.pending.stepLabel);
        if (keepLive) log.appendChild(keepLive.el);
        else startLive(thread.pending.id);
      } else if (keepLive) {
        log.appendChild(keepLive.el);
      }
      log.dataset.loaded = slug;
      log.scrollTop = log.scrollHeight;
    } catch (error) {
      setStatus('Could not load this topic’s history.');
    }
  }

  function disconnect() {
    clearTimeout(state.retryTimer);
    if (state.stream) state.stream.abort();
    state.stream = null;
  }

  // The thread's live events: SSE over an authenticated fetch. When the stream ends or breaks it
  // reconnects after 3 s, for as long as this is still the open topic.
  function connect(slug) {
    disconnect();
    if (state.available !== true || !slug) return;
    const controller = new AbortController();
    state.stream = controller;
    const onEvent_ = ev => {
      if (slug === state.slug) onEvent(ev);
      if (ev.type === 'delta' || ev.type === 'tool') log.scrollTop = log.scrollHeight;
    };
    auth.stream(`api/stream?slug=${encodeURIComponent(slug)}`, { onEvent: onEvent_, signal: controller.signal })
      .catch(error => error)
      .then(error => {
        if (controller.signal.aborted || state.stream !== controller) return;
        if (error && error.status === 401) { state.stream = null; checkHealth(); return; }
        state.retryTimer = setTimeout(() => { if (state.stream === controller) connect(slug); }, 3000);
      });
  }

  async function send(question) {
    const slug = state.slug;
    const anchor = state.anchor;
    const ctx = context(anchor);
    if (!slug || !ctx) return;
    const highlight = state.quote;
    log.querySelector('.rh-chat-empty')?.remove();
    userBubble(question, highlight, ctx.stepLabel);
    const live = startLive(null);
    live.el.querySelector('.rh-msg-activity').textContent = 'Sending…';
    log.scrollTop = log.scrollHeight;
    input.value = '';
    setQuote('', null);
    try {
      const response = await auth.fetch('api/chat', { method: 'POST', headers: POST_HEADERS, body: JSON.stringify({ slug, question, highlight, context: ctx }) });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(body.error || `HTTP ${response.status}`);
      if (state.live === live && !live.id) live.id = body.turn;
    } catch (error) {
      if (state.live === live) endLive('failed', `Not sent: ${error.message}`);
    }
  }

  async function stop() {
    if (!state.slug) return;
    stopButton.disabled = true;
    try {
      await auth.fetch('api/stop', { method: 'POST', headers: POST_HEADERS, body: JSON.stringify({ slug: state.slug }) });
      setStatus('Stopping…');
    } finally {
      stopButton.disabled = false;
    }
  }

  /* ---------- quote / highlight ---------- */

  function setQuote(text, anchor) {
    state.quote = text;
    state.anchor = anchor;
    quoteBox.hidden = !text;
    $('rh-chat-quote-text').textContent = text ? `“${text}”` : '';
  }

  function selectionInfo() {
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed || !selection.rangeCount) return null;
    const text = selection.toString().replace(/\s+/g, ' ').trim();
    if (text.length < 2) return null;
    const range = selection.getRangeAt(0);
    const node = range.commonAncestorContainer;
    const el = node.nodeType === 1 ? node : node.parentElement;
    const main = document.getElementById('topic-view');
    if (!el || !main || main.hidden || !main.contains(el) || panel.contains(el)) return null;
    return { text, range, anchor: el };
  }

  let selectionTimer = null;
  function onSelectionChange() {
    clearTimeout(selectionTimer);
    selectionTimer = setTimeout(() => {
      const info = state.slug ? selectionInfo() : null;
      if (!info) { askButton.hidden = true; return; }
      const box = info.range.getBoundingClientRect();
      askButton.hidden = false;
      const width = askButton.offsetWidth || 120;
      askButton.style.top = `${Math.max(8, window.scrollY + box.bottom + 8)}px`;
      askButton.style.left = `${Math.min(window.scrollX + document.documentElement.clientWidth - width - 8, Math.max(8, window.scrollX + box.left))}px`;
      askButton._selection = info;
    }, 120);
  }

  // Programmatic entry point (lesson-engine.js dig-deeper "Ask more"): the same panel the highlight-to-ask
  // button opens, with the question typed in for the learner to edit or send. `anchor` (an element on the
  // lesson screen) scopes the study context the way a highlight's anchor does. Nothing is sent.
  function ask(question, { anchor = null } = {}) {
    if (state.available !== true || !state.slug) return false;
    setQuote('', anchor);
    input.value = String(question || '');
    setOpen(true);
    return true;
  }

  /* ---------- open / close / topic tracking ---------- */

  function setOpen(open, { focus = true } = {}) {
    state.open = open;
    panel.hidden = !open;
    launcher.setAttribute('aria-expanded', String(open));
    document.body.classList.toggle('rh-chat-is-open', open);
    if (open) {
      if (state.available === true && !state.stream) {
        connect(state.slug);
        loadThread(state.slug);
      }
      if (focus) setTimeout(() => (input.disabled ? $('rh-chat-close') : input).focus(), 0);
    } else if (focus) {
      launcher.focus();
    }
  }

  function tick() {
    const ctx = context(state.anchor);
    const slug = ctx ? ctx.slug : null;
    launcher.hidden = !slug;
    if (slug !== state.slug) {
      state.slug = slug;
      disconnect();
      state.live = null;
      stopButton.hidden = true;
      setQuote('', null);
      log.innerHTML = '';
      delete log.dataset.loaded;
      applyAvailability();
      if (!slug) { setOpen(false, { focus: false }); }
      else {
        $('rh-chat-title').textContent = ctx.topicTitle;
        if (state.open && state.available === true) { connect(slug); loadThread(slug); }
      }
    }
    const label = ctx ? ctx.stepLabel : '';
    if (label !== state.lastLabel) {
      state.lastLabel = label;
      $('rh-chat-context').textContent = label;
    }
  }

  /* ---------- dictation ---------- */

  async function toggleMic() {
    if (state.recorder) { state.recorder.stop(); return; }
    let media;
    try {
      media = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (error) {
      micStatus.textContent = 'Microphone permission was refused.';
      return;
    }
    const type = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus'].find(t => window.MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || '';
    const recorder = new MediaRecorder(media, type ? { mimeType: type } : undefined);
    const chunks = [];
    recorder.ondataavailable = event => { if (event.data && event.data.size) chunks.push(event.data); };
    recorder.onstop = async () => {
      media.getTracks().forEach(track => track.stop());
      clearTimeout(recorder._limit);
      state.recorder = null;
      micButton.setAttribute('aria-pressed', 'false');
      micButton.textContent = '🎙 Dictate';
      const blob = new Blob(chunks, { type: recorder.mimeType || type || 'audio/webm' });
      if (!blob.size) { micStatus.textContent = 'Nothing was recorded.'; return; }
      micStatus.textContent = 'Transcribing…';
      const form = new FormData();
      form.append('audio', blob, `dictation.${(blob.type.split('/')[1] || 'webm').split(';')[0]}`);
      try {
        const response = await auth.fetch('api/stt', { method: 'POST', headers: { 'X-RH-Chat': '1' }, body: form });
        const body = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(body.error || `HTTP ${response.status}`);
        const text = String(body.text || '').trim();
        if (!text) { micStatus.textContent = 'No speech was recognised.'; return; }
        const start = input.selectionStart ?? input.value.length;
        const end = input.selectionEnd ?? input.value.length;
        const before = input.value.slice(0, start);
        const glue = before && !/\s$/.test(before) ? ' ' : '';
        input.value = before + glue + text + input.value.slice(end);
        input.focus();
        micStatus.textContent = 'Inserted — review, then send.';
      } catch (error) {
        micStatus.textContent = `Dictation failed: ${error.message}`;
      }
    };
    state.recorder = recorder;
    recorder.start();
    recorder._limit = setTimeout(() => recorder.state !== 'inactive' && recorder.stop(), MAX_RECORD_MS);
    micButton.setAttribute('aria-pressed', 'true');
    micButton.textContent = '■ Stop recording';
    micStatus.textContent = 'Recording…';
  }

  /* ---------- wiring ---------- */

  launcher.addEventListener('click', () => setOpen(!state.open));
  $('rh-chat-close').addEventListener('click', () => setOpen(false));
  // Keys typed in the panel stay in the panel: app.js has document-level shortcuts
  // ('/' focuses the search box, Escape leaves the topic) that would otherwise fire
  // while the learner types a question.
  panel.addEventListener('keydown', event => {
    event.stopPropagation();
    if (event.key === 'Escape') { event.preventDefault(); setOpen(false); }
  });
  $('rh-chat-quote-remove').addEventListener('click', () => { setQuote('', null); input.focus(); });
  stopButton.addEventListener('click', stop);
  $('rh-chat-signin').addEventListener('click', () => auth && auth.openSignIn());
  // Signed in, out, or as someone else: this panel's thread is per account, so start over.
  document.addEventListener('rh:auth', () => {
    disconnect();
    state.live = null;
    stopButton.hidden = true;
    log.innerHTML = '';
    delete log.dataset.loaded;
    state.available = null;
    applyAvailability();
    checkHealth();
  });
  micButton.addEventListener('click', toggleMic);
  $('rh-chat-form').addEventListener('submit', event => {
    event.preventDefault();
    const question = input.value.trim();
    if (!question || state.available !== true || state.live) return;
    send(question);
  });
  input.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      $('rh-chat-form').requestSubmit();
    }
  });
  // mousedown would collapse the selection before click: keep it.
  askButton.addEventListener('mousedown', event => event.preventDefault());
  askButton.addEventListener('click', () => {
    const info = askButton._selection || selectionInfo();
    askButton.hidden = true;
    if (!info) return;
    setQuote(info.text, info.anchor);
    setOpen(true);
  });
  document.addEventListener('selectionchange', onSelectionChange);
  window.addEventListener('scroll', () => { if (!askButton.hidden) onSelectionChange(); }, { passive: true });

  new MutationObserver(() => requestAnimationFrame(tick)).observe(document.getElementById('main') || document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden'] });
  window.addEventListener('hashchange', tick);
  setInterval(tick, STEP_MS * 5);

  window.rhChat = { renderMarkdown, open: () => setOpen(true), ask, state };
  tick();
  applyAvailability();
  checkHealth();
}());
