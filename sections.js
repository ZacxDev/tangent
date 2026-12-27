/*
 * sections.js: the page for a side section (sections-data.js): its lessons and its claims.
 *
 * Addresses: #<section> opens the page, #<section>/<claim id> opens it at one claim, and
 * #<section>/<claim id>/ask opens that claim with its chat (chat-panel.js). An unknown claim leaves
 * you on the section. A section's lessons open through app.js openTopic like any lesson, so resume, review and the report all work.
 * Classic script after app.js, whose globals it uses. Every value from a claims file is escaped, and
 * only https links are rendered.
 */
(function () {
  'use strict';

  const view = document.querySelector('#section-view');
  const strip = document.querySelector('#side-sections');
  const VERDICTS = [
    ['supported', 'Supported', 'Two or more independent sources back it.'],
    ['single-source', 'One source', 'One source backs it and nothing found contradicts it.'],
    ['disputed', 'Disputed', 'Specialists disagree about it.'],
    ['unsupported', 'Not supported', 'The evidence does not back it.'],
    ['label', 'Not history', 'A simplification or an invention, labelled as one.'],
  ];
  const THREAD = 'claim--'; // + a claim's id = its chat thread (server/claim_chat.go claimThreadPrefix)
  const cache = {};
  let open = null; // the section on screen
  let asking = null; // the claim whose chat is on, as chat-panel.js shows it: { id, slug, title, label }

  const verdictOf = claim => (claim.kind === 'historical' ? claim.verdict || 'unsupported' : 'label');
  const labelOf = claim => VERDICTS.find(([id]) => id === verdictOf(claim))?.[1] || verdictOf(claim);
  const metOf = claim => (Number.isInteger(claim.met?.order) && claim.met.stop ? claim.met : null); // optional: where the game first shows it
  const metText = met => `${met.stop}${met.chapter ? ` (${met.chapter})` : ''}`;
  const https = url => (/^https:\/\//.test(url || '') ? escapeHTML(url) : '');
  const parse = () => {
    const [slug, claim = '', action = ''] = location.hash.slice(1).split('/');
    const section = window.sectionData.find(item => item.slug === slug);
    return section ? { section, claim, chat: action === 'ask' } : null;
  };

  strip.innerHTML = window.sectionData.map(section => `
    <button class="side-section-link" type="button" data-section="${escapeHTML(section.slug)}" data-testid="side-section">
      <span><span class="eyebrow">SIDE SECTION</span><strong>${escapeHTML(section.title)}</strong><span class="side-section-copy">${escapeHTML(section.description)}</span></span>
      <span aria-hidden="true">→</span>
    </button>`).join('');

  function sourceHTML(source) {
    const url = https(source.url), archive = https(source.archive);
    const title = escapeHTML(source.title);
    return `<li>${url ? `<a href="${url}" target="_blank" rel="noopener noreferrer">${title}</a>` : title}${archive ? ` · <a href="${archive}" target="_blank" rel="noopener noreferrer">archived copy</a>` : ''}
      ${(source.quotes || []).map(quote => `<q>${escapeHTML(quote)}</q>`).join('')}</li>`;
  }

  function claimHTML(section, claim) {
    const verdict = verdictOf(claim);
    const label = labelOf(claim);
    const where = [claim.period, claim.region].filter(Boolean).join(' · ');
    const met = metOf(claim), quests = met?.quests || [];
    const text = [claim.statement, where, claim.departs, ...(claim.usedBy || []), ...(claim.steps || []), ...(met ? [met.stop, met.chapter, ...quests] : [])].join(' ').toLowerCase();
    return `<details class="claim" id="${escapeHTML(`${section.slug}/${claim.id}`)}" data-claim="${escapeHTML(claim.id)}" data-verdict="${escapeHTML(verdict)}" data-text="${escapeHTML(text)}">
      <summary><span class="claim-statement">${escapeHTML(claim.statement)}</span><span class="claim-verdict">${escapeHTML(label)}</span></summary>
      <div class="claim-body">
        ${where ? `<p class="claim-where">${escapeHTML(where)}</p>` : ''}
        ${met ? `<p class="claim-met"><strong>First met</strong> · ${escapeHTML(metText(met))}${quests.length ? ` · ${quests.length === 1 ? 'Quest' : 'Quests'}: ${escapeHTML(quests.join(', '))}` : ''}</p>` : ''}
        ${claim.verdictReason ? `<p><strong>Evidence.</strong> ${escapeHTML(claim.verdictReason)}</p>` : ''}
        <p><strong>In the game.</strong> ${escapeHTML(claim.departs)}</p>
        ${claim.steps?.length ? `<p><strong>Steps it covers.</strong></p><ul class="claim-steps">${claim.steps.map(step => `<li>${escapeHTML(step)}</li>`).join('')}</ul>` : ''}
        ${claim.sources?.length ? `<ul class="claim-sources">${claim.sources.map(sourceHTML).join('')}</ul>` : ''}
        ${claim.note ? `<p><strong>Change requested.</strong> ${escapeHTML(claim.note)}</p>` : ''}
        <p class="claim-review">${claim.reviewed ? 'Approved in a personal review.' : 'Not personally reviewed yet.'}</p>
        <button class="button button-quiet claim-ask" type="button" data-ask-claim="${escapeHTML(claim.id)}">Ask about this claim</button>
      </div>
    </details>`;
  }

  async function claimsOf(section) {
    if (!cache[section.slug]) {
      const response = await fetch(section.claims);
      if (!response.ok) throw new Error(`Could not load the claims (${response.status})`);
      const data = await response.json();
      if (data.schema !== 1 || !Array.isArray(data.claims)) throw new Error('The claims file is not in a format this page can read');
      cache[section.slug] = data.claims;
    }
    return cache[section.slug];
  }

  function filter() {
    const verdict = view.querySelector('#claim-verdict').value;
    const words = view.querySelector('#claim-search').value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    let shown = 0;
    view.querySelectorAll('.claim').forEach(item => {
      item.hidden = !((!verdict || item.dataset.verdict === verdict) && words.every(word => item.dataset.text.includes(word)));
      if (!item.hidden) shown += 1;
    });
    // A stop's heading goes when none of its claims are left.
    view.querySelectorAll('.claim-stop').forEach(heading => {
      let next = heading.nextElementSibling;
      while (next?.matches('.claim[hidden]')) next = next.nextElementSibling;
      heading.hidden = !next?.matches('.claim');
    });
    view.querySelector('#claim-count').textContent = `${shown} ${shown === 1 ? 'claim' : 'claims'}`;
    view.querySelector('#claim-empty').hidden = shown > 0;
  }

  // The claims in the chosen order. The entries themselves are moved, so an open claim stays open and
  // its chat goes on.
  function arrange(claims) {
    const strength = VERDICTS.map(([id]) => id);
    const sorted = [...claims].sort((a, b) => strength.indexOf(verdictOf(a)) - strength.indexOf(verdictOf(b)));
    const items = new Map([...view.querySelectorAll('.claim')].map(item => [item.dataset.claim, item]));
    const list = [];
    if (view.querySelector('#claim-order')?.value === 'play') {
      const at = claim => metOf(claim)?.order ?? Infinity;
      sorted.sort((a, b) => (at(a) === at(b) ? 0 : at(a) - at(b)));
      let last = null;
      for (const claim of sorted) {
        const stop = metOf(claim) ? metText(metOf(claim)) : 'Throughout the game';
        if (stop !== last) {
          const heading = document.createElement('h3');
          heading.className = 'claim-stop';
          heading.textContent = last = stop;
          list.push(heading);
        }
        list.push(items.get(claim.id));
      }
    } else list.push(...sorted.map(claim => items.get(claim.id)));
    view.querySelector('#claim-list').replaceChildren(...list);
    filter();
  }

  const itemOf = id => [...view.querySelectorAll('.claim')].find(entry => entry.dataset.claim === id);

  function goTo(id, { chat = false } = {}) {
    const item = itemOf(id);
    if (!item) return;
    item.hidden = false;
    item.open = true;
    item.scrollIntoView({ block: 'center', behavior: 'instant' }); // html scrolls smoothly by default
    item.querySelector('summary').focus({ preventScroll: true });
    if (chat) ask(id);
  }

  // The claim's own chat thread. The server adds the claim itself to every question (claim_chat.go);
  // only the thread and what the panel's header says come from here.
  function ask(id, { scroll = true } = {}) {
    const claim = open && (cache[open.slug] || []).find(entry => entry.id === id);
    if (!claim) return false;
    asking = { id, slug: THREAD + claim.id, title: claim.statement, label: `${open.title} · ${labelOf(claim)}` };
    window.rhChat?.openClaim(asking); // not loaded yet: it reads claimChat() when it starts
    // The open panel narrows the page, or on a small screen covers its foot: keep the claim in sight.
    const panel = document.querySelector('#rh-chat')?.getBoundingClientRect();
    const foot = panel?.width >= window.innerWidth ? panel.top : window.innerHeight;
    const item = itemOf(id), line = item.querySelector('summary').getBoundingClientRect();
    if (scroll && (line.top < parseFloat(getComputedStyle(item).scrollMarginTop) || line.bottom > foot)) item.scrollIntoView({ block: 'start', behavior: 'instant' });
    return true;
  }

  // history: 'push' from a click, 'none' when the address is already right (load, back, forward).
  async function show(section, { claim = '', chat = false, history: mode = 'none' } = {}) {
    if (mode === 'push') history.pushState({ rhTopic: null, rhSection: section.slug, pushed: true }, '', `#${section.slug}`);
    window.narration?.stop?.();
    if (!topicView.hidden) showHome({ history: 'none' });
    homeView.hidden = true;
    view.hidden = false;
    open = section;
    asking = null;
    view.innerHTML = `
      <button class="back-button" type="button" id="section-back"><span aria-hidden="true">←</span> Tangent home</button>
      <header class="section-intro"><span class="eyebrow">SIDE SECTION</span><h1 id="section-title" tabindex="-1">${escapeHTML(section.title)}</h1><p>${escapeHTML(section.description)}</p></header>
      <div class="topic-grid section-lessons">${section.lessons.map(lesson => {
        const { st, due, html } = statusMarkup(lesson.slug);
        return `<button class="topic-card ${st.status === 'completed' ? 'is-read' : ''}" style="--card-accent:${colors[lesson.category]}" data-topic="${escapeHTML(lesson.slug)}" data-status="${st.status}" data-due="${due}" type="button">
          <span class="card-meta"><span>Lesson</span></span><span class="card-title">${escapeHTML(lesson.title)}</span><span class="card-statuses">${html}</span><span class="card-arrow" aria-hidden="true">↗</span></button>`;
      }).join('')}</div>
      <section aria-labelledby="claims-title"><div class="section-heading"><h2 id="claims-title">The claims</h2><span id="claim-count" class="section-aside" aria-live="polite"></span></div>
      <div id="claims-body"><p class="loading">Loading the claims…</p></div></section>`;
    window.scrollTo(0, 0);
    view.querySelector('#section-title').focus({ preventScroll: true });
    try {
      const claims = await claimsOf(section);
      if (open !== section) return;
      const counts = Object.fromEntries(VERDICTS.map(([id]) => [id, claims.filter(item => verdictOf(item) === id).length]));
      const present = VERDICTS.filter(([id]) => counts[id]);
      view.querySelector('#claims-body').innerHTML = `
        <dl class="verdict-key">${present.map(([, label, help]) => `<div><dt>${label}</dt><dd>${help}</dd></div>`).join('')}</dl>
        <div class="claim-tools">
          <label>Find <input id="claim-search" type="search" autocomplete="off" /></label>
          <label>Evidence <select id="claim-verdict"><option value="">All</option>${present.map(([id, label]) => `<option value="${id}">${label} (${counts[id]})</option>`).join('')}</select></label>
          ${claims.some(metOf) ? '<label>Order <select id="claim-order"><option value="">Strongest evidence first</option><option value="play">In play order</option></select></label>' : ''}
        </div>
        <div id="claim-list">${claims.map(item => claimHTML(section, item)).join('')}</div>
        <p id="claim-empty" class="empty-state" hidden>No claims match. Try another word.</p>`;
      view.querySelector('#claim-search').addEventListener('input', filter);
      view.querySelector('#claim-verdict').addEventListener('change', filter);
      view.querySelector('#claim-order')?.addEventListener('change', () => arrange(claims));
      arrange(claims);
      if (claim) goTo(claim, { chat });
    } catch (error) {
      if (open === section) view.querySelector('#claims-body').innerHTML = `<p class="report-error">${escapeHTML(error.message)}</p>`;
    }
  }

  function close() {
    view.hidden = true;
    open = null;
    asking = null;
  }

  // Runs after app.js's own popstate listener, which has already closed an open lesson.
  function follow() {
    const target = parse();
    if (target && open === target.section && target.claim) goTo(target.claim, target);
    else if (target && open !== target.section) show(target.section, { claim: target.claim, chat: target.chat });
    else if (!target && open) {
      close();
      if (topicView.hidden) showHome({ history: 'none' });
    }
  }

  document.addEventListener('click', event => {
    const link = event.target.closest('[data-section]');
    if (link) {
      const section = window.sectionData.find(item => item.slug === link.dataset.section);
      if (section) show(section, { history: 'push' });
    }
    const asked = event.target.closest('[data-ask-claim]');
    if (asked) ask(asked.dataset.askClaim);
    if (event.target.closest('#section-back')) {
      if (history.state?.pushed && history.state.rhSection) history.back();
      else { close(); showHome(); }
    }
  });
  window.addEventListener('popstate', follow);
  window.rhSections = { close, ask, claimChat: () => asking };
  follow();
}());
