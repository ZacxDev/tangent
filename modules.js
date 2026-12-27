/*
 * modules.js — the signed-in learner's own modules ("My modules"): lessons built for them by the study
 * chat and stored on the server (server/modules.go, claudedocs/module-builder-design.md).
 *
 * On page load (when signed in) and on every `rh:auth` (auth.js: sign-in, sign-out, account switch) it
 * fetches GET api/modules and, for each published module:
 *   window.lessonData[slug] = module.lesson
 *   topics.push({ slug, title, category: 'Mine', collections: ['My modules'], related: [], userModule: true })
 * then re-renders the tabs, grid, nav and progress (app.js globals). A deep link (#<slug>) naming a module
 * opens once the modules are in. openReport (app.js) fetches a module's report from the API.
 *
 * Signed out, no server, chat gate closed, or no modules: `topics` and `lessonData` are exactly the static
 * ones — this file adds nothing and removes only what it added. A module never shadows a static topic.
 * Lessons are data (JSON): the engine renders them through its own escaping; no infographic, no narration.
 *
 * An open module (signed in) shows #module-actions under the lesson topbar (app.js openTopic calls
 * rhModules.renderActions): "Download as base topic" fetches GET api/modules/<slug>/export with the
 * bearer and saves it as <slug>-tangent-topic.zip; "Delete module" confirms, sends DELETE
 * api/modules/<slug>, and removes the module from this tab. Refusals (404/409/503…) show inline.
 */
(function () {
  'use strict';

  const CATEGORY = 'Mine';
  const COLLECTION = 'My modules';
  const SLUG_RE = /^[a-z0-9][a-z0-9-]{0,63}$/;
  const staticSlugs = new Set([...topics.filter(topic => !topic.userModule), ...sectionLessons].map(topic => topic.slug));
  let generation = 0;

  function moduleTopics() {
    return topics.filter(topic => topic.userModule);
  }

  function usable(module) {
    return module && typeof module.slug === 'string' && SLUG_RE.test(module.slug) && !staticSlugs.has(module.slug)
      && typeof module.title === 'string' && module.title.trim() !== ''
      && module.lesson && typeof module.lesson === 'object' && !Array.isArray(module.lesson) && Array.isArray(module.lesson.concepts);
  }

  // Make the user-module set exactly `list` (topic objects are reused per slug, so an open lesson's
  // activeTopic stays the object in `topics`).
  function apply(list) {
    const keep = new Map();
    for (const module of list) if (usable(module) && !keep.has(module.slug)) keep.set(module.slug, module);
    for (let i = topics.length - 1; i >= 0; i -= 1) {
      const topic = topics[i];
      if (!topic.userModule || keep.has(topic.slug)) continue;
      topics.splice(i, 1);
      delete window.lessonData[topic.slug];
      delete screensCache[topic.slug];
    }
    for (const [slug, module] of keep) {
      const existing = topics.find(topic => topic.userModule && topic.slug === slug);
      if (window.lessonData[slug] !== module.lesson) delete screensCache[slug];
      window.lessonData[slug] = module.lesson;
      if (existing) existing.title = module.title;
      else topics.push({ slug, title: module.title, category: CATEGORY, collections: [COLLECTION], related: [], userModule: true });
    }
  }

  function render() {
    renderCollectionTabs();
    renderProgress();
    if (activeTopic && activeTopic.userModule && !topics.includes(activeTopic)) showHome();
  }

  // A deep link to a module: app.js could not open it at load (the module was not there yet).
  function openDeepLink() {
    const slug = location.hash.slice(1);
    if (!topicView.hidden || !moduleTopics().some(topic => topic.slug === slug)) return;
    openTopic(slug, { history: 'replace' });
  }

  async function load() {
    const gen = ++generation;
    const user = window.RHAuth && window.RHAuth.user();
    let list = [];
    if (user) {
      try {
        const response = await window.RHAuth.fetch('api/modules');
        if (response.ok) list = (await response.json()).modules || [];
      } catch (error) {
        if (gen !== generation) return;
        if (moduleTopics().length) return; // offline: keep what this tab already shows
      }
    }
    if (gen !== generation) return; // a newer load (sign-out / switch) started meanwhile
    const before = moduleTopics().map(topic => `${topic.slug}\u0000${topic.title}`).join('\u0001');
    apply(Array.isArray(list) ? list : []);
    const after = moduleTopics().map(topic => `${topic.slug}\u0000${topic.title}`).join('\u0001');
    if (before !== after) render();
    openDeepLink();
    document.documentElement.dataset.modulesLoaded = String(moduleTopics().length);
    document.dispatchEvent(new CustomEvent('rh:modules', { detail: { count: moduleTopics().length } }));
  }

  // Take one module out of My modules in this tab (after the server deleted it): no reload, no refetch.
  function remove(slug) {
    generation += 1; // an in-flight load started before the delete must not put it back
    apply(moduleTopics().filter(topic => topic.slug !== slug).map(topic => ({ slug: topic.slug, title: topic.title, lesson: window.lessonData[topic.slug] })));
    render();
    document.documentElement.dataset.modulesLoaded = String(moduleTopics().length);
    document.dispatchEvent(new CustomEvent('rh:modules', { detail: { count: moduleTopics().length } }));
  }

  /* ---------- the open module's actions (#module-actions, index.html) ---------- */
  // Every module-derived string reaches the page through textContent (the confirm dialog too), never
  // innerHTML. The download goes through RHAuth.fetch: a plain <a href> would not carry the bearer.
  const actions = document.querySelector('#module-actions');
  const exportButton = document.querySelector('#module-export');
  const deleteButton = document.querySelector('#module-delete');
  const errorLine = document.querySelector('#module-actions-error');
  let actionTopic = null;

  function showError(message) {
    errorLine.textContent = message;
    errorLine.hidden = !message;
  }

  // "Could not <what> (409): <the server's own error>" — or a plain fallback when the body is not ours.
  async function failure(what, response) {
    let detail = '';
    try { detail = String((await response.json()).error || ''); } catch (error) { /* not JSON (a proxy page) */ }
    const fallback = { 401: 'sign in again', 404: 'this module no longer exists', 409: 'this module is not published', 503: 'the module service is unavailable' }[response.status] || 'the server refused';
    return `Could not ${what} (${response.status}): ${detail || fallback}.`;
  }

  function renderActions(topic) {
    actionTopic = topic && topic.userModule && window.RHAuth && window.RHAuth.user() ? topic : null;
    actions.hidden = !actionTopic;
    exportButton.disabled = false;
    deleteButton.disabled = false;
    showError('');
  }

  async function busy(run) {
    exportButton.disabled = true;
    deleteButton.disabled = true;
    try { await run(); } finally { exportButton.disabled = false; deleteButton.disabled = false; }
  }

  exportButton.addEventListener('click', () => busy(async () => {
    const topic = actionTopic;
    if (!topic) return;
    showError('');
    let response;
    try {
      response = await window.RHAuth.fetch(`api/modules/${encodeURIComponent(topic.slug)}/export`);
    } catch (error) {
      showError('Could not download the module: the server is unreachable.');
      return;
    }
    if (!response.ok) { showError(await failure('download the module', response)); return; }
    const url = URL.createObjectURL(await response.blob());
    const link = document.createElement('a');
    link.href = url;
    link.download = `${topic.slug}-tangent-topic.zip`;
    link.hidden = true;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000); // after the browser has taken the download
  }));

  deleteButton.addEventListener('click', () => busy(async () => {
    const topic = actionTopic;
    if (!topic) return;
    showError('');
    const ok = await confirmDialog({
      title: `Delete “${topic.title}”?`,
      body: 'The module, its lesson and its source report are removed from your account for good. Download it as a base topic first if you want to keep a copy.',
      confirmLabel: 'Delete module',
    });
    if (!ok || actionTopic !== topic) return;
    let response;
    try {
      response = await window.RHAuth.fetch(`api/modules/${encodeURIComponent(topic.slug)}`, { method: 'DELETE' });
    } catch (error) {
      showError('Could not delete the module: the server is unreachable.');
      return;
    }
    if (!response.ok) { showError(await failure('delete the module', response)); return; }
    remove(topic.slug); // the open module is gone: render() takes the learner home
  }));

  // The report of a module (app.js openReport calls this for a topic with userModule).
  window.rhModules = {
    report(slug) {
      return window.RHAuth.fetch(`api/modules/${encodeURIComponent(slug)}/report`);
    },
    reload: load,
    renderActions,
  };

  document.addEventListener('rh:auth', () => { load(); });
  // The module studio (chat-panel.js) published a module: load it, so its "Open module" button works.
  document.addEventListener('rh:module-built', () => { load(); });
  const start = () => {
    if (window.RHAuth && window.RHAuth.user()) load();
    else document.documentElement.dataset.modulesLoaded = '0';
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
}());
