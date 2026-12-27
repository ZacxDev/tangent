/*
 * claims.js — the operator's review of their grounded claims (claims.html; server/ground_web.go,
 * claudedocs/grounding-design.md §3 rule 6). The ONLY place the review mark is set: under the signed-in
 * user's own session (auth.js RHAuth.fetch), never over MCP.
 *
 * On load and on every `rh:auth` it fetches GET api/ground/claims and lists the claims by domain:
 * statement, kind, verdict, version, the grounds (module, path, quote, status) and cites (url, quote).
 * Each claim has a Reviewed checkbox, a Note and Save, which POSTs api/ground/review
 * {domain, id, reviewed, note?, if_version: the version DISPLAYED} with X-RH-Chat. A 409 (the claim
 * changed since it was shown) is shown with the server's words and a Reload; nothing is retried.
 * Every server string is rendered as text.
 *
 * Deep links (how the Amberstory Atlas sends the operator to review one claim):
 *   claims.html?claim=<domain>/<id>   open scrolled to that claim, highlighted (data-focus, aria-current)
 *                                     and focused; its review form works as on any card.
 *   claims.html?domain=<domain>       list only that domain (GET api/ground/claims?domain=<domain>).
 * Both may be combined. A value that is not a domain / <domain>/<id> is ignored; a claim that is not in
 * the list is named in the message.
 */
(function () {
  'use strict';

  const root = document.getElementById('claims-root');
  const message = document.querySelector('[data-testid="claims-message"]');
  let generation = 0;

  function el(tag, attrs, ...children) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (k === 'text') node.textContent = v;
      else node.setAttribute(k, v);
    }
    for (const c of children) if (c) node.append(c);
    return node;
  }

  function say(text) { message.textContent = text; }

  // ground.NameRE: a domain or an id.
  const NAME = /^[a-z0-9][a-z0-9-]{0,62}$/;

  // The deep-link parameters, validated; anything malformed is dropped.
  function linkParams() {
    const q = new URLSearchParams(window.location.search);
    const domain = (q.get('domain') || '').trim();
    const claim = (q.get('claim') || '').trim();
    const parts = claim.split('/');
    return {
      domain: NAME.test(domain) ? domain : '',
      claim: parts.length === 2 && NAME.test(parts[0]) && NAME.test(parts[1]) ? claim : '',
    };
  }

  function evidence(claim) {
    const list = el('ul', { class: 'claim-evidence', 'data-testid': 'claim-evidence' });
    for (const g of claim.grounds || []) {
      list.append(el('li', { 'data-testid': 'claim-ground', 'data-status': g.status || '' },
        el('span', { class: 'claim-src', text: `${g.module} · ${g.path}${g.status === 'missing' ? ' · MISSING' : ''}` }),
        el('q', { text: g.quote })));
    }
    for (const c of claim.cites || []) {
      const link = el('a', { href: /^https?:\/\//.test(c.url) ? c.url : '#', rel: 'noopener noreferrer', target: '_blank', text: c.title || c.url });
      list.append(el('li', { 'data-testid': 'claim-cite' }, el('span', { class: 'claim-src' }, link, document.createTextNode(` · ${c.url}`)), el('q', { text: c.quote })));
    }
    if (!list.children.length) list.append(el('li', { text: 'No evidence (a fiction or abstraction claim).' }));
    return list;
  }

  function claimCard(claim) {
    const full = `${claim.domain}/${claim.id}`;
    const card = el('article', { class: 'claim-card', 'data-testid': 'claim', 'data-id': full });
    const meta = el('p', { class: 'claim-meta', 'data-testid': 'claim-meta' });
    const status = el('p', { class: 'claim-status', 'data-testid': 'claim-status', role: 'status' });
    const box = el('input', { type: 'checkbox', 'data-testid': 'claim-reviewed' });
    const note = el('textarea', { rows: '2', 'data-testid': 'claim-note', 'aria-label': `Note on ${full}` });
    const save = el('button', { type: 'button', class: 'button', 'data-testid': 'claim-save', text: 'Save review' });
    function show() {
      meta.textContent = `${full} · ${claim.kind}${claim.verdict ? ` · ${claim.verdict}` : ''} · version ${claim.version}${claim.reviewed ? ' · reviewed' : ''}`;
      box.checked = !!claim.reviewed;
      note.value = claim.note || '';
    }
    save.addEventListener('click', async () => {
      const body = { domain: claim.domain, id: claim.id, reviewed: box.checked, if_version: claim.version };
      if (note.value !== (claim.note || '')) body.note = note.value;
      save.disabled = true;
      status.textContent = 'Saving…';
      try {
        const response = await window.RHAuth.fetch('api/ground/review', {
          method: 'POST', headers: { 'Content-Type': 'application/json', 'X-RH-Chat': '1' }, body: JSON.stringify(body),
        });
        const data = await response.json().catch(() => ({}));
        if (response.ok) {
          claim.version = data.version;
          claim.reviewed = data.reviewed;
          if (body.note !== undefined) claim.note = body.note;
          show();
          status.textContent = `Saved: ${data.reviewed ? 'reviewed' : 'not reviewed'} at version ${data.version}.`;
        } else if (response.status === 409) {
          status.textContent = `Not saved: ${data.error || 'the claim changed since it was shown'}`;
          status.append(' ', el('button', { type: 'button', class: 'text-button', 'data-testid': 'claims-reload', text: 'Reload' }));
          status.querySelector('[data-testid="claims-reload"]').addEventListener('click', load);
        } else {
          status.textContent = `Not saved: ${data.error || `HTTP ${response.status}`}`;
        }
      } catch (e) {
        status.textContent = 'Not saved: the server did not answer.';
      } finally {
        save.disabled = false;
      }
    });
    show();
    card.append(
      el('p', { class: 'claim-statement', 'data-testid': 'claim-statement', text: claim.statement }),
      meta, evidence(claim),
      el('div', { class: 'claim-review' }, el('label', {}, box, document.createTextNode(' Reviewed')), note, save),
      status);
    return card;
  }

  async function load() {
    const gen = ++generation;
    root.textContent = '';
    if (!window.RHAuth || !window.RHAuth.user()) {
      say('Sign in to review your claims.');
      return;
    }
    say('Loading…');
    const link = linkParams();
    let data;
    try {
      const response = await window.RHAuth.fetch(link.domain ? `api/ground/claims?domain=${encodeURIComponent(link.domain)}` : 'api/ground/claims');
      data = await response.json().catch(() => ({}));
      if (gen !== generation) return;
      if (!response.ok) {
        say(response.status === 401 ? 'Sign in to review your claims.' : `Could not load the claims: ${data.error || `HTTP ${response.status}`}`);
        return;
      }
    } catch (e) {
      if (gen === generation) say('Could not load the claims: the server did not answer.');
      return;
    }
    const claims = Array.isArray(data.claims) ? data.claims : [];
    let said = claims.length ? `${claims.length} claim${claims.length === 1 ? '' : 's'}${link.domain ? ` in ${link.domain}` : ''}.` : (link.domain ? `No grounded claims in ${link.domain}.` : 'No grounded claims yet.');
    const byDomain = new Map();
    for (const c of claims) {
      if (!byDomain.has(c.domain)) byDomain.set(c.domain, []);
      byDomain.get(c.domain).push(c);
    }
    for (const domain of [...byDomain.keys()].sort()) {
      const section = el('section', { class: 'claims-domain', 'data-testid': 'claims-domain', 'data-domain': domain }, el('h2', { text: domain }));
      for (const c of byDomain.get(domain)) section.append(claimCard(c));
      root.append(section);
    }
    const target = link.claim ? [...root.querySelectorAll('[data-testid="claim"]')].find(node => node.dataset.id === link.claim) : null;
    if (link.claim && !target) said += ` ${link.claim} is not among them.`;
    // The jump is instant: styles.css sets `scroll-behavior: smooth` on html, which scrollIntoView inherits,
    // and the smooth scroll stopped short of the card. It was left below the fold in Firefox and WebKit on
    // every run, and in Chromium in 17 of 60 runs under load. The instant jump alone is the fix: moving the
    // message back after the scroll still passes, because it is one line either way. It is set first only so
    // the scroll measures the final layout.
    say(said);
    if (target) {
      target.dataset.focus = 'true';
      target.setAttribute('aria-current', 'true');
      target.setAttribute('tabindex', '-1');
      target.scrollIntoView({ block: 'center', behavior: 'instant' });
      target.focus({ preventScroll: true });
    }
  }

  document.addEventListener('rh:auth', load);
  load();
}());
