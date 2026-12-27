/*
 * books.js — the lesson's "Books" panel (claudedocs/book-mapping-design.md §1 F1/F2, §7 P2).
 *
 * app.js openTopic calls window.rhBooks.renderPanel(topic). Signed in, the panel (#book-panel, a
 * closed <details> under the lesson) lists the books on the learner's shelf that the server linked to
 * this topic (GET api/books?topic=<slug>: strong or ambiguous links, with the subject headings and
 * chapters behind each), and "Find books" asks GET api/books/discover?topic=<slug> for candidates
 * (each naming the subject heading it matched). "Add to shelf" sends POST api/books {ol: <work>}.
 * Signed out, or when the server has no books (401/403/503), the panel stays hidden.
 *
 * P3: each shelf book has "Coverage", which asks GET api/books/<id>/gaps?topic=<slug>&kind=<kind> and
 * draws the chapter x concept matrix (covers / unclear / none, each cell's evidence in its title) with
 * the two coverage numbers, and names the concepts no chapter shows in the server's own words ("not
 * visible in the table of contents": a chapter list cannot show that a book lacks something, so this
 * panel never says "not covered"). A link to a module that was deleted, or whose name now belongs to a
 * different module, is shown as gone; the topic's own band always comes from its LIVE link, never a
 * gone one with the same slug.
 *
 * P4: under the matrix, when the server has unclear chapters to judge (GET api/books/<id>/judge: a
 * plan, nothing spent), "Resolve unclear matches" shows the cost first (about / at most, and the cap)
 * and only a CLICK sends POST api/books/<id>/judge (billed, design §8 Q1: on request only). The matrix
 * is then read again; judged cells say "judge" and carry the two verbatim quotes in their title. The
 * cost line counts calls ("questions"): a chapter may get two (its unclear cells, then its closest
 * cells the scorer left at none, §17). A run already going for the book answers 409 (shown as is).
 *
 * P6: each shelf book carries the server's attribution line (book.attribution.line: "Data: Open
 * Library, Library of Congress", the catalogues its shown data came from).
 *
 * §18: a book with no table of contents may carry book.hint, the server's one line saying that another
 * edition of the work has a Library of Congress record ("add it with ol=<work id> for chapters").
 *
 * P5: each shelf book has "Missing modules", which asks GET api/books/candidates?book=<id>: the
 * candidates the server merged across the shelf (a subject heading of the book's own record that no
 * topic is anchored to, or a chapter nothing covers), each labelled in the catalogue's words, with how
 * many shelf books carry it. "Build a module from these chapters" POSTs api/books/candidates/<id>/build
 * (and, under a coverage matrix, api/books/<id>/build {section_ids} for the chapters beyond this
 * topic): the server starts a studio build seeded from the book, and the module studio opens on it.
 * "Dismiss" POSTs api/books/candidates/<id>/dismiss. A built candidate names its module.
 *
 * Catalogue data is untrusted text (design §1: book titles from the catalogues are as untrusted as
 * module titles were in #38): everything reaches the page through textContent, never innerHTML.
 */
(function () {
  'use strict';

  const panel = document.querySelector('#book-panel');
  if (!panel) return;
  const shelf = panel.querySelector('#book-panel-shelf');
  const found = panel.querySelector('#book-panel-found');
  const findButton = panel.querySelector('#book-find');
  const status = panel.querySelector('#book-panel-status');
  const POST_HEADERS = { 'Content-Type': 'application/json', 'X-RH-Chat': '1' };
  let current = null;
  let generation = 0;

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function say(message) {
    status.textContent = message || '';
    status.hidden = !message;
  }

  function byline(authors, year) {
    const names = Array.isArray(authors) ? authors.filter(a => typeof a === 'string').join(', ') : '';
    return [names, year ? String(year) : ''].filter(Boolean).join(' · ');
  }

  // Why the book is linked to this topic, in words: the anchor headings it carries, else the
  // chapters that matched the lesson's words.
  function linkReason(link) {
    const m = link && link.method && typeof link.method === 'object' ? link.method : {};
    const hits = (m.anchor && Array.isArray(m.anchor.hits) ? m.anchor.hits : []).map(h => String(h.heading || h.label || '')).filter(Boolean);
    if (hits.length) return `Subject heading: ${hits.join('; ')}`;
    const top = (m.lexical && Array.isArray(m.lexical.top) ? m.lexical.top : []).map(t => String(t.section || '')).filter(Boolean);
    return top.length ? `Matching chapters: ${top.join('; ')}` : '';
  }

  const VERDICT_LABEL = { covers: 'Covers', partial: 'Partly', mentions: 'Mentions', ambiguous: 'Unclear', none: '—' };

  function cellTitle(cell) {
    const ev = cell && cell.evidence && typeof cell.evidence === 'object' ? cell.evidence : {};
    const parts = [`${VERDICT_LABEL[cell.verdict] || String(cell.verdict || '')} (${String(cell.basis || '')})`];
    if (typeof ev.lexical === 'number') parts.push(`words ${ev.lexical.toFixed(2)}`);
    if (typeof ev.cosine === 'number') parts.push(`meaning ${ev.cosine.toFixed(2)}`);
    if (ev.section_quote) parts.push(`chapter: “${String(ev.section_quote)}”`);
    const judge = ev.judge && typeof ev.judge === 'object' ? ev.judge : null;
    if (judge && judge.section_quote) parts.push(`judge: “${String(judge.section_quote)}” ↔ “${String(judge.concept_quote || '')}”`);
    return parts.join(' · ');
  }

  // startBuild asks the server to start a seeded studio build, then opens the studio on it. The seed is
  // chosen by the server from the learner's own shelf; this only names the candidate or the chapters.
  async function startBuild(url, body, button, note) {
    button.disabled = true;
    note.textContent = 'Starting a module build…';
    note.hidden = false;
    let response;
    try {
      response = await window.RHAuth.fetch(url, { method: 'POST', headers: POST_HEADERS, body: JSON.stringify(body) });
    } catch (error) {
      note.textContent = 'Could not reach the server.';
      button.disabled = false;
      return;
    }
    let res = {};
    try { res = await response.json(); } catch (error) { /* not JSON */ }
    if (!response.ok) {
      note.textContent = `Could not start the build (${response.status}): ${String(res.error || '')}`;
      button.disabled = false;
      return;
    }
    note.textContent = 'Build started in the module studio.';
    // The studio lives on the home screen (an open lesson takes the chat panel back to its topic), so
    // leave the lesson first, then open the studio on the running build.
    const chat = window.rhChat;
    if (chat && typeof chat.openStudio === 'function' && chat.state && chat.state.available === true) {
      if (typeof window.showHome === 'function') window.showHome();
      chat.openStudio();
    }
  }

  // renderGaps draws one link's matrix into box (text nodes only: chapter titles are catalogue text).
  function renderGaps(box, gap, book) {
    const wrap = el('div', 'book-gaps');
    wrap.dataset.testid = 'book-gaps';
    const title = String(gap.title || gap.topic || '');
    const sections = Array.isArray(gap.sections) ? gap.sections : [];
    const concepts = Array.isArray(gap.concepts) ? gap.concepts : [];
    const head = `${title}: ${gap.sections_covered || 0} of ${sections.length} chapters covered · ${gap.concepts_visible || 0} of ${concepts.length} concepts visible (from the ${String(gap.evidence || 'table of contents')})`;
    wrap.append(el('p', 'book-gaps-head', head));
    if (gap.state === 'topic_gone') {
      const gone = el('p', 'book-gone', String(gap.note || 'This module is gone; its old coverage is kept for reference.'));
      gone.dataset.testid = 'book-gaps-gone';
      wrap.append(gone);
    }
    const table = el('table', 'book-gaps-table');
    const hrow = el('tr');
    hrow.append(el('th', '', 'Chapter'));
    for (const c of concepts) {
      const th = el('th', '', String(c.title || c.id || ''));
      th.scope = 'col';
      hrow.append(th);
    }
    const thead = el('thead');
    thead.append(hrow);
    const tbody = el('tbody');
    const byKey = new Map((Array.isArray(gap.cells) ? gap.cells : []).map(c => [`${c.section_id}\u0000${c.concept_id}`, c]));
    for (const s of sections) {
      const tr = el('tr');
      const th = el('th', '', String(s.title || ''));
      th.scope = 'row';
      if (s.origin === 'operator') th.append(el('span', 'book-origin', ' (your pasted list)'));
      tr.append(th);
      for (const c of concepts) {
        const cell = byKey.get(`${s.id}\u0000${c.id}`) || { verdict: 'none' };
        const verdict = VERDICT_LABEL[cell.verdict] ? cell.verdict : 'none';
        const td = el('td', `book-cell book-cell-${verdict}`, VERDICT_LABEL[verdict]);
        td.title = cellTitle(cell);
        tr.append(td);
      }
      tbody.append(tr);
    }
    table.append(thead, tbody);
    const scroll = el('div', 'book-gaps-scroll');
    scroll.append(table);
    wrap.append(scroll);
    const unvisited = Array.isArray(gap.concepts_unvisited) ? gap.concepts_unvisited : [];
    if (unvisited.length) {
      const ul = el('ul', 'book-unvisited');
      ul.dataset.testid = 'book-unvisited';
      for (const c of unvisited) ul.append(el('li', '', `${String(c.title || c.id || '')}: ${String(c.status || '')}`));
      wrap.append(el('p', 'book-gaps-sub', 'Concepts of this lesson the chapter list does not show:'), ul);
    }
    const uncovered = Array.isArray(gap.sections_uncovered) ? gap.sections_uncovered.slice(0, 30) : [];
    if (book && gap.state === 'live' && uncovered.length) {
      const row = el('div', 'book-build');
      row.dataset.testid = 'book-gaps-build-row';
      const titles = sections.filter(s => uncovered.includes(s.id)).map(s => String(s.title || ''));
      row.append(el('p', 'book-gaps-sub', `Chapters beyond this lesson: ${titles.join('; ')}`));
      const go = el('button', 'text-button book-build-run', 'Build a module from these chapters');
      go.type = 'button';
      go.dataset.testid = 'book-gaps-build';
      const note = el('span', 'book-build-note');
      note.dataset.testid = 'book-build-note';
      note.hidden = true;
      go.addEventListener('click', () => startBuild(`api/books/${encodeURIComponent(book.id)}/build`, { section_ids: uncovered }, go, note));
      row.append(go, note);
      wrap.append(row);
    }
    box.append(wrap);
  }

  const CANDIDATE_STATUS = { open: '', dismissed: 'Dismissed', built: 'Built' };

  // showCandidates lists the missing-module candidates this book supports (merged across the shelf).
  async function showCandidates(book, button, box) {
    const gen = generation;
    button.disabled = true;
    box.replaceChildren(el('p', 'book-gaps-sub', 'Reading the missing-module candidates…'));
    let response;
    try {
      response = await window.RHAuth.fetch(`api/books/candidates?book=${encodeURIComponent(book.id)}`);
    } catch (error) {
      if (gen === generation) { box.replaceChildren(el('p', 'book-gaps-sub', 'Could not read the candidates: the server is unreachable.')); button.disabled = false; }
      return;
    }
    if (gen !== generation) return;
    button.disabled = false;
    let body = {};
    try { body = await response.json(); } catch (error) { /* not JSON */ }
    if (gen !== generation) return;
    box.replaceChildren();
    if (!response.ok) { box.append(el('p', 'book-gaps-sub', `Could not read the candidates (${response.status}).`)); return; }
    const list = Array.isArray(body.candidates) ? body.candidates : [];
    if (!list.length) { box.append(el('p', 'book-gaps-sub', 'No missing-module candidates from this book.')); return; }
    const ul = el('ul', 'book-list book-candidates');
    for (const c of list) {
      const li = el('li', 'book-item');
      li.dataset.testid = 'book-module-candidate';
      li.dataset.key = String(c.key || '');
      const src = c.label_source && typeof c.label_source === 'object' ? c.label_source : {};
      li.append(el('span', 'book-title', String(c.label || '')));
      li.append(el('span', 'book-reason', src.kind === 'lcsh' ? 'Subject heading of the catalogue record' : 'Chapter title'));
      const support = Number(c.support) || 0;
      const supportText = el('span', 'book-reason', support > 1 ? `${support} books on your shelf carry it, and no module covers it` : 'No module covers it yet');
      supportText.dataset.testid = 'book-candidate-support';
      li.append(supportText);
      for (const b of (Array.isArray(c.books) ? c.books : [])) {
        const secs = (Array.isArray(b.sections) ? b.sections : []).map(s => String(s.title || '')).filter(Boolean);
        li.append(el('span', 'book-byline', `${String(b.title || '')}${secs.length ? `: ${secs.join('; ')}` : ''}`));
      }
      const note = el('span', 'book-build-note');
      note.dataset.testid = 'book-build-note';
      note.hidden = true;
      if (c.status === 'built') {
        const built = el('span', 'book-reason', `Built: ${String(c.built_slug || '')}`);
        built.dataset.testid = 'book-candidate-built';
        li.append(built);
      } else if (c.building) {
        li.append(el('span', 'book-reason', 'A build from it is running in the module studio.'));
      } else if (c.status === 'open') {
        const go = el('button', 'text-button book-build-run', 'Build a module from these chapters');
        go.type = 'button';
        go.dataset.testid = 'book-candidate-build';
        go.addEventListener('click', () => startBuild(`api/books/candidates/${encodeURIComponent(c.id)}/build`, {}, go, note));
        const dismiss = el('button', 'text-button', 'Dismiss');
        dismiss.type = 'button';
        dismiss.dataset.testid = 'book-candidate-dismiss';
        dismiss.addEventListener('click', async () => {
          dismiss.disabled = true;
          let r;
          try {
            r = await window.RHAuth.fetch(`api/books/candidates/${encodeURIComponent(c.id)}/dismiss`, { method: 'POST', headers: POST_HEADERS, body: '{}' });
          } catch (error) { dismiss.disabled = false; return; }
          if (r.ok) showCandidates(book, button, box);
          else dismiss.disabled = false;
        });
        li.append(go, dismiss);
      } else if (CANDIDATE_STATUS[c.status]) {
        li.append(el('span', 'book-reason', CANDIDATE_STATUS[c.status]));
      }
      li.append(note);
      ul.append(li);
    }
    box.append(ul);
  }

  const usd = v => (typeof v === 'number' && Number.isFinite(v) ? `$${v.toFixed(v < 0.01 ? 4 : 3)}` : '$?');

  // renderJudge: the "Resolve unclear matches" row, only when the plan has calls to make. Asking for
  // the plan spends nothing; only the click POSTs.
  async function renderJudge(book, link, button, box) {
    const gen = generation;
    const url = `api/books/${encodeURIComponent(book.id)}/judge`;
    let response;
    try {
      response = await window.RHAuth.fetch(url);
    } catch (error) {
      return;
    }
    if (gen !== generation || !response.ok) return;
    let plan = {};
    try { plan = await response.json(); } catch (error) { return; }
    if (gen !== generation || !plan.available || !(plan.calls > 0)) return;
    const row = el('div', 'book-judge');
    row.dataset.testid = 'book-judge';
    const run = el('button', 'text-button book-judge-run', 'Resolve unclear matches');
    const worst = Math.min(Number(plan.worst_usd), Number(plan.cap_usd));
    const cost = el('span', 'book-judge-cost',
      ` — ${plan.calls} question${plan.calls === 1 ? '' : 's'} to an AI judge: about ${usd(plan.about_usd)}, at most ${usd(worst)} (cap ${usd(plan.cap_usd)})`);
    cost.dataset.testid = 'book-judge-cost';
    run.addEventListener('click', async () => {
      run.disabled = true;
      cost.textContent = ' — judging… this can take a minute.';
      let r;
      try {
        r = await window.RHAuth.fetch(url, { method: 'POST', headers: POST_HEADERS, body: '{}' });
      } catch (error) {
        cost.textContent = ' — could not reach the server.';
        run.disabled = false;
        return;
      }
      let res = {};
      try { res = await r.json(); } catch (error) { /* not JSON */ }
      if (!r.ok) {
        cost.textContent = ` — could not judge (${r.status}): ${String(res.error || '')}`;
        run.disabled = false;
        return;
      }
      const spent = res.job && typeof res.job.spent_usd === 'number' ? `, ${usd(res.job.spent_usd)} spent` : '';
      const stop = res.status === 'over_budget' ? ' The cap was reached: the rest stay unclear.' : '';
      showGaps(book, link, button, box, `Judged ${Number(res.judged) || 0} chapter${res.judged === 1 ? '' : 's'}${spent}; ${Number(res.dropped) || 0} answer${res.dropped === 1 ? '' : 's'} dropped (quotes not verbatim).${stop}`);
    });
    row.append(run, cost);
    box.append(row);
  }

  async function showGaps(book, link, button, box, note) {
    const gen = generation;
    button.disabled = true;
    box.replaceChildren(el('p', 'book-gaps-sub', 'Reading the chapter matrix…'));
    let response;
    try {
      response = await window.RHAuth.fetch(`api/books/${encodeURIComponent(book.id)}/gaps?topic=${encodeURIComponent(link.topic)}&kind=${encodeURIComponent(link.kind || 'builtin')}`);
    } catch (error) {
      if (gen === generation) { box.replaceChildren(el('p', 'book-gaps-sub', 'Could not read the matrix: the server is unreachable.')); button.disabled = false; }
      return;
    }
    if (gen !== generation) return;
    button.disabled = false;
    let body = {};
    try { body = await response.json(); } catch (error) { /* not JSON */ }
    if (gen !== generation) return;
    box.replaceChildren();
    if (!response.ok) { box.append(el('p', 'book-gaps-sub', `Could not read the matrix (${response.status}).`)); return; }
    const gaps = (Array.isArray(body.gaps) ? body.gaps : []).filter(g => g.state === 'live');
    if (!gaps.length) {
      box.append(el('p', 'book-gaps-sub', String(body.note || 'No chapter matrix for this topic yet.')));
      return;
    }
    if (note) {
      const p = el('p', 'book-gaps-sub', String(note));
      p.dataset.testid = 'book-judge-note';
      box.append(p);
    }
    renderGaps(box, gaps[0], book);
    renderJudge(book, link, button, box);
  }

  function renderShelf(books, slug) {
    shelf.replaceChildren();
    if (!books.length) {
      shelf.append(el('li', 'book-empty', 'No book on your shelf is linked to this topic yet.'));
      return;
    }
    for (const book of books) {
      const links = Array.isArray(book.links) ? book.links : [];
      // The topic's LIVE link: a gone link may carry the same slug (a deleted module whose name was
      // reused) and must never stand in for the current one.
      const link = links.find(l => l.topic === slug && l.state === 'live') || {};
      const li = el('li', 'book-item');
      li.dataset.testid = 'book-shelf-item';
      li.append(el('span', 'book-title', String(book.title || '')));
      const by = byline(book.authors, book.year);
      if (by) li.append(el('span', 'book-byline', by));
      // P6: the catalogues this book's data came from, as the server names them ("Data: Open Library, …").
      const credit = book.attribution && typeof book.attribution.line === 'string' ? book.attribution.line : '';
      if (credit) {
        const c = el('span', 'book-attribution', credit);
        c.dataset.testid = 'book-attribution';
        li.append(c);
      }
      li.append(el('span', `book-band book-band-${link.band === 'strong' ? 'strong' : 'ambiguous'}`, link.band === 'strong' ? 'Strong match' : 'Possible match'));
      const why = linkReason(link);
      if (why) li.append(el('span', 'book-reason', why));
      for (const g of links.filter(l => l.state === 'topic_gone')) {
        const gone = el('span', 'book-gone', `Module “${String(g.title || g.topic || '')}” is gone (deleted, or its name now belongs to another module); its old coverage is kept for reference.`);
        gone.dataset.testid = 'book-gone';
        li.append(gone);
      }
      if (book.toc === 'ok' && link.topic) {
        const box = el('div', 'book-gaps-box');
        const btn = el('button', 'text-button book-coverage', 'Coverage');
        btn.type = 'button';
        btn.addEventListener('click', () => showGaps(book, link, btn, box));
        li.append(btn, box);
      } else if (book.toc && book.toc !== 'ok') {
        li.append(el('span', 'book-reason', 'No table of contents was found: matched by subject only.'));
        // §18: the server's hint when another edition of the work has a Library of Congress record
        // ("add it with ol=<work id> for chapters"), shown as the server words it, as text.
        if (typeof book.hint === 'string' && book.hint) {
          const h = el('span', 'book-reason book-hint', book.hint);
          h.dataset.testid = 'book-hint';
          li.append(h);
        }
      }
      const cbox = el('div', 'book-candidates-box');
      const cbtn = el('button', 'text-button book-candidates-open', 'Missing modules');
      cbtn.type = 'button';
      cbtn.dataset.testid = 'book-candidates-open';
      cbtn.addEventListener('click', () => showCandidates(book, cbtn, cbox));
      li.append(cbtn, cbox);
      shelf.append(li);
    }
  }

  async function loadShelf(topic, gen) {
    let response;
    try {
      response = await window.RHAuth.fetch(`api/books?topic=${encodeURIComponent(topic.slug)}`);
    } catch (error) {
      if (gen === generation) panel.hidden = true;
      return;
    }
    if (gen !== generation) return;
    if (!response.ok) { panel.hidden = true; return; } // signed out, chat closed, or no books here
    let body = {};
    try { body = await response.json(); } catch (error) { /* not ours */ }
    if (gen !== generation) return;
    panel.hidden = false;
    renderShelf(Array.isArray(body.books) ? body.books : [], topic.slug);
  }

  function renderPanel(topic) {
    generation += 1;
    current = topic && window.RHAuth && window.RHAuth.user() ? topic : null;
    found.replaceChildren();
    shelf.replaceChildren();
    say('');
    findButton.disabled = false;
    panel.open = false; // each topic's panel starts closed
    if (!current) { panel.hidden = true; return; }
    panel.hidden = true; // until the shelf answers
    loadShelf(current, generation);
  }

  async function addBook(candidate, button) {
    const topic = current;
    const gen = generation;
    button.disabled = true;
    say(`Adding “${candidate.title}”… (the catalogues are asked slowly; this can take a minute)`);
    let response;
    try {
      response = await window.RHAuth.fetch('api/books', { method: 'POST', headers: POST_HEADERS, body: JSON.stringify({ ol: candidate.ol_work }) });
    } catch (error) {
      if (gen === generation) { say('Could not add the book: the server is unreachable.'); button.disabled = false; }
      return;
    }
    if (gen !== generation) return;
    if (!response.ok) {
      let detail = '';
      try { detail = String((await response.json()).error || ''); } catch (error) { /* not JSON */ }
      say(`Could not add the book (${response.status})${detail ? `: ${detail}` : ''}.`);
      button.disabled = false;
      return;
    }
    button.textContent = 'On your shelf';
    say(`Added “${candidate.title}”.`);
    loadShelf(topic, gen);
  }

  findButton.addEventListener('click', async () => {
    const topic = current;
    if (!topic) return;
    const gen = generation;
    findButton.disabled = true;
    found.replaceChildren();
    say('Searching Open Library…');
    let response;
    try {
      response = await window.RHAuth.fetch(`api/books/discover?topic=${encodeURIComponent(topic.slug)}`);
    } catch (error) {
      if (gen === generation) { say('Could not search: the server is unreachable.'); findButton.disabled = false; }
      return;
    }
    if (gen !== generation) return;
    findButton.disabled = false;
    let body = {};
    try { body = await response.json(); } catch (error) { /* not JSON */ }
    if (!response.ok) { say(`Could not search (${response.status})${body.error ? `: ${body.error}` : ''}.`); return; }
    const list = Array.isArray(body.candidates) ? body.candidates : [];
    say(list.length ? `${list.length} candidate book(s). Candidates are not on your shelf until you add them.` : 'No candidate books found.');
    for (const c of list) {
      const li = el('li', 'book-item');
      li.dataset.testid = 'book-candidate';
      li.append(el('span', 'book-title', String(c.title || '')));
      const by = byline(c.authors, c.year);
      if (by) li.append(el('span', 'book-byline', by));
      if (c.reason) li.append(el('span', 'book-reason', String(c.reason)));
      const add = el('button', 'text-button book-add', c.on_shelf ? 'On your shelf' : 'Add to shelf');
      add.type = 'button';
      add.disabled = Boolean(c.on_shelf);
      add.addEventListener('click', () => addBook(c, add));
      li.append(add);
      found.append(li);
    }
  });

  window.rhBooks = { renderPanel };
  // A deep link opens its topic before this file has loaded, and the session may arrive later still:
  // render for whatever is open now, and again on every sign-in / sign-out / account switch.
  const refresh = () => { if (activeTopic) renderPanel(activeTopic); };
  document.addEventListener('rh:auth', refresh);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', refresh);
  else refresh();
}());
