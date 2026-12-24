/*
 * auth.js — sign-in for the Field Guide: a GoTrue account (optionally behind a single-sign-on gate in front of the host).
 *
 * GoTrue is reached only through this app's own server, at auth/v1/* (server/gotrue_proxy.go, an
 * allowlist: token, logout, user, recover, verify, otp, health). There is no public signup: an
 * account is created by the operator (README.md, "Adding / removing a user").
 *
 *   - email + password (POST auth/v1/token?grant_type=password)
 *   - "Email me a sign-in link" (POST auth/v1/otp, create_user:false) and "Forgot password?"
 *     (POST auth/v1/recover). The emailed link opens this app at ?token=<hash>&type=<kind>; the
 *     token is spent only when the learner presses Continue (POST auth/v1/verify), so a mail
 *     scanner that fetches the link cannot use it up. Recovery and invite links then ask for a
 *     new password (PUT auth/v1/user).
 *   - the session lives in localStorage (rabbit-hole-auth-v1), shared by every tab; it is refreshed
 *     a minute before the access token expires, under a Web Lock so two tabs never spend the same
 *     refresh token (GoTrue rotates them).
 *
 * window.RHAuth = { user, accessToken, fetch, stream, signOut, openSignIn, onChange, serverAvailable }
 * and a document event `rh:auth` ({detail: {user}}) on every sign-in / sign-out / account switch.
 */
(function () {
  'use strict';

  const STORE = 'rabbit-hole-auth-v1';
  const API = 'auth/v1';
  const REFRESH_EARLY_S = 60;
  const LINK_TYPES = ['magiclink', 'recovery', 'invite', 'signup', 'email_change', 'email'];
  const nowS = () => Math.floor(Date.now() / 1000);

  const state = { session: read(), refreshing: null, timer: null, lastUserId: null, pendingLink: null };
  state.lastUserId = state.session ? state.session.user.id : null;

  /* ---------- session ---------- */

  function read() {
    try {
      const s = JSON.parse(localStorage.getItem(STORE) || 'null');
      return s && s.access_token && s.refresh_token && s.user && s.user.id ? s : null;
    } catch (error) {
      return null;
    }
  }

  function notify() {
    const id = state.session ? state.session.user.id : null;
    if (id === state.lastUserId) { render(); return; }
    state.lastUserId = id;
    render();
    document.dispatchEvent(new CustomEvent('rh:auth', { detail: { user: user() } }));
  }

  function write(session) {
    state.session = session;
    try {
      if (session) localStorage.setItem(STORE, JSON.stringify(session));
      else localStorage.removeItem(STORE);
    } catch (error) { /* private mode: this tab only */ }
    schedule();
    notify();
  }

  function fromTokenResponse(data) {
    if (!data || !data.access_token || !data.refresh_token || !data.user) throw new Error('GoTrue returned no session');
    return {
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      expires_at: Number(data.expires_at) || nowS() + (Number(data.expires_in) || 3600),
      user: { id: data.user.id, email: data.user.email || '' },
    };
  }

  function user() {
    return state.session ? { ...state.session.user } : null;
  }

  function schedule() {
    clearTimeout(state.timer);
    if (!state.session) return;
    const wait = Math.max(5, state.session.expires_at - nowS() - REFRESH_EARLY_S);
    state.timer = setTimeout(() => refresh().catch(() => schedule()), wait * 1000);
  }

  async function call(path, { method = 'POST', body, token } = {}) {
    const headers = { Accept: 'application/json' };
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = `Bearer ${token}`;
    let response;
    try {
      response = await fetch(`${API}/${path}`, { method, headers, body: body === undefined ? undefined : JSON.stringify(body), cache: 'no-store' });
    } catch (error) {
      const offline = new Error('You appear to be offline.');
      offline.offline = true;
      throw offline;
    }
    const type = response.headers.get('content-type') || '';
    const data = type.includes('json') ? await response.json().catch(() => ({})) : {};
    if (!response.ok) {
      const error = new Error(data.msg || data.error_description || data.message || data.error || `HTTP ${response.status}`);
      error.status = response.status;
      error.code = data.error_code || data.error || '';
      throw error;
    }
    return data;
  }

  // Refresh the session once, for every caller and every tab. A refresh GoTrue REFUSES (the token
  // was revoked or already spent) signs this browser out; a network error or a 5xx does not.
  function refresh() {
    if (state.refreshing) return state.refreshing;
    const run = async () => {
      const latest = read();
      if (!latest) { write(null); return null; }
      // Another tab refreshed while we waited for the lock: take its session.
      if (state.session && latest.refresh_token !== state.session.refresh_token && latest.expires_at - nowS() > REFRESH_EARLY_S) {
        state.session = latest;
        schedule();
        notify();
        return latest;
      }
      try {
        const next = fromTokenResponse(await call('token?grant_type=refresh_token', { body: { refresh_token: latest.refresh_token } }));
        write(next);
        return next;
      } catch (error) {
        if (error.offline || error.status === 429 || (error.status || 0) >= 500) throw error;
        write(null);
        return null;
      }
    };
    state.refreshing = (navigator.locks ? navigator.locks.request('rabbit-hole-auth-refresh', run) : run())
      .finally(() => { state.refreshing = null; });
    return state.refreshing;
  }

  async function accessToken() {
    if (!state.session) return null;
    if (state.session.expires_at - nowS() <= REFRESH_EARLY_S) {
      try { await refresh(); } catch (error) { /* offline: try the token we have */ }
    }
    return state.session ? state.session.access_token : null;
  }

  function withAuth(opts, token) {
    const headers = new Headers(opts.headers || {});
    headers.set('Authorization', `Bearer ${token}`);
    return { cache: 'no-store', ...opts, headers };
  }

  // fetch with the access token; a 401 refreshes once and retries. Signed out: a synthetic 401,
  // so callers have ONE code path for "not signed in".
  async function authFetch(url, opts = {}) {
    const token = await accessToken();
    if (!token) return new Response(JSON.stringify({ error: 'sign in required' }), { status: 401, headers: { 'Content-Type': 'application/json' } });
    let response = await fetch(url, withAuth(opts, token));
    if (response.status === 401 && state.session) {
      const next = await refresh().catch(() => null);
      if (next) response = await fetch(url, withAuth(opts, next.access_token));
    }
    return response;
  }

  // Server-sent events over fetch (EventSource cannot send an Authorization header). Resolves when
  // the stream ends or `signal` aborts; onEvent gets each `data:` payload, parsed.
  async function stream(url, { onEvent, onOpen, signal } = {}) {
    const response = await authFetch(url, { headers: { Accept: 'text/event-stream' }, signal });
    if (!response.ok || !response.body) {
      const error = new Error(`stream ${response.status}`);
      error.status = response.status;
      throw error;
    }
    if (onOpen) onOpen();
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let cut;
      while ((cut = buffer.indexOf('\n\n')) >= 0) {
        const block = buffer.slice(0, cut);
        buffer = buffer.slice(cut + 2);
        const data = block.split('\n').filter(line => line.startsWith('data:')).map(line => line.slice(5).replace(/^ /, '')).join('\n');
        if (!data) continue;
        let ev;
        try { ev = JSON.parse(data); } catch (error) { continue; }
        if (onEvent) onEvent(ev);
      }
    }
  }

  async function serverAvailable() {
    try {
      const response = await fetch(`${API}/health`, { cache: 'no-store' });
      return response.ok && (response.headers.get('content-type') || '').includes('json');
    } catch (error) {
      return false;
    }
  }

  async function signInWithPassword(email, password) {
    write(fromTokenResponse(await call('token?grant_type=password', { body: { email, password } })));
  }

  async function signOut() {
    const token = state.session && state.session.access_token;
    write(null);
    if (token) {
      try { await call('logout', { token }); } catch (error) { /* the local sign-out stands */ }
    }
  }

  // Another tab signed in, out or refreshed.
  window.addEventListener('storage', event => {
    if (event.key !== STORE && event.key !== null) return;
    state.session = read();
    schedule();
    notify();
  });

  /* ---------- UI: account bar + sign-in dialog ---------- */

  const bar = document.createElement('div');
  bar.className = 'rh-account';
  bar.setAttribute('role', 'region');
  bar.setAttribute('aria-label', 'Account');
  bar.innerHTML = `
    <span class="rh-account-who" data-testid="account-who"></span>
    <span class="rh-sync-status" data-testid="sync-status" role="status" aria-live="polite"></span>
    <button type="button" class="text-button rh-account-password" data-testid="account-password" hidden>Set password</button>
    <button type="button" class="button button-quiet rh-account-action" data-testid="account-action"></button>`;

  const dialog = document.createElement('dialog');
  dialog.className = 'rh-auth';
  dialog.id = 'rh-auth-dialog';
  dialog.setAttribute('aria-labelledby', 'rh-auth-title');
  dialog.innerHTML = `
    <form method="dialog" class="rh-auth-close-form"><button class="text-button rh-auth-close" aria-label="Close sign-in">Close ✕</button></form>
    <h2 id="rh-auth-title" class="rh-auth-title">Sign in</h2>
    <p class="rh-auth-lede" id="rh-auth-lede">Your progress and study-chat threads follow you to every device you sign in on.</p>
    <form class="rh-auth-panel" data-panel="signin" novalidate>
      <label for="rh-auth-email">Email</label>
      <input id="rh-auth-email" name="email" type="email" autocomplete="username" required />
      <label for="rh-auth-password">Password</label>
      <input id="rh-auth-password" name="password" type="password" autocomplete="current-password" />
      <button type="submit" class="button button-primary" data-testid="auth-submit">Sign in</button>
      <div class="rh-auth-alt">
        <button type="button" class="text-button" data-action="magic" data-testid="auth-magic">Email me a sign-in link</button>
        <button type="button" class="text-button" data-action="recover" data-testid="auth-recover">Forgot password?</button>
      </div>
    </form>
    <div class="rh-auth-panel" data-panel="link" hidden>
      <p>Finish signing in on this device.</p>
      <button type="button" class="button button-primary" data-action="verify" data-testid="auth-verify">Continue</button>
    </div>
    <form class="rh-auth-panel" data-panel="password" novalidate hidden>
      <label for="rh-auth-new">New password</label>
      <input id="rh-auth-new" type="password" autocomplete="new-password" minlength="8" />
      <label for="rh-auth-new2">Repeat it</label>
      <input id="rh-auth-new2" type="password" autocomplete="new-password" minlength="8" />
      <button type="submit" class="button button-primary" data-testid="auth-save-password">Save password</button>
    </form>
    <p class="rh-auth-msg" id="rh-auth-msg" role="status" aria-live="polite" data-testid="auth-message"></p>`;

  const q = sel => dialog.querySelector(sel);
  const panels = () => dialog.querySelectorAll('.rh-auth-panel');
  const msg = (text, kind = 'info') => {
    const el = q('#rh-auth-msg');
    el.textContent = text || '';
    el.dataset.kind = kind;
    el.setAttribute('role', kind === 'error' ? 'alert' : 'status');
  };
  const busy = on => dialog.querySelectorAll('button, input').forEach(el => { if (!el.closest('.rh-auth-close-form')) el.disabled = on; });

  function showPanel(name, { title, lede } = {}) {
    panels().forEach(p => { p.hidden = p.dataset.panel !== name; });
    q('#rh-auth-title').textContent = title || 'Sign in';
    q('#rh-auth-lede').textContent = lede ?? 'Your progress and study-chat threads follow you to every device you sign in on.';
    msg('');
    if (!dialog.open) dialog.showModal();
    const first = dialog.querySelector(`[data-panel="${name}"] input, [data-panel="${name}"] button`);
    if (first) setTimeout(() => first.focus(), 0);
  }

  function openSignIn() { showPanel('signin'); }

  function friendly(error, fallback) {
    if (error.offline) return 'You appear to be offline. Try again once you are connected.';
    if (error.status === 429) return 'Too many attempts. Wait a minute and try again.';
    return fallback || error.message;
  }

  function render() {
    const u = user();
    bar.dataset.signedIn = String(Boolean(u));
    bar.querySelector('.rh-account-who').textContent = u ? u.email : '';
    bar.querySelector('.rh-account-password').hidden = !u;
    const action = bar.querySelector('.rh-account-action');
    action.textContent = u ? 'Sign out' : 'Sign in';
    action.setAttribute('aria-label', u ? `Sign out ${u.email}` : 'Sign in to sync your progress');
    if (!u) bar.querySelector('.rh-sync-status').textContent = 'Progress saved on this device only';
  }

  bar.querySelector('.rh-account-action').addEventListener('click', () => (state.session ? signOut() : openSignIn()));
  bar.querySelector('.rh-account-password').addEventListener('click', () => showPanel('password', { title: 'Set a password', lede: 'Choose a password for signing in with your email.' }));
  // Keys typed in the dialog stay in it (app.js has document-level shortcuts; Escape there would
  // leave the topic). The dialog's own Escape-to-close is the browser's default action, unaffected.
  dialog.addEventListener('keydown', event => event.stopPropagation());

  q('[data-panel="signin"]').addEventListener('submit', async event => {
    event.preventDefault();
    const email = q('#rh-auth-email').value.trim();
    const password = q('#rh-auth-password').value;
    if (!email || !password) { msg('Enter your email and password — or ask for a sign-in link.', 'error'); return; }
    busy(true);
    try {
      await signInWithPassword(email, password);
      q('#rh-auth-password').value = '';
      dialog.close();
    } catch (error) {
      msg(friendly(error, error.status === 400 ? 'That email and password do not match.' : `Could not sign in: ${error.message}`), 'error');
    } finally {
      busy(false);
    }
  });

  async function emailLink(kind) {
    const email = q('#rh-auth-email').value.trim();
    if (!email) { msg('Enter your email first.', 'error'); q('#rh-auth-email').focus(); return; }
    busy(true);
    try {
      if (kind === 'magic') await call('otp', { body: { email, create_user: false } });
      else await call('recover', { body: { email } });
      msg(kind === 'magic'
        ? `If ${email} has an account, a sign-in link is on its way. Open it in this browser.`
        : `If ${email} has an account, a password-reset link is on its way.`);
    } catch (error) {
      // An address with no account is not an error worth revealing.
      if (error.status === 422 || error.status === 400 || error.status === 404) {
        msg(`If ${email} has an account, a link is on its way.`);
      } else {
        msg(friendly(error, `Could not send the email: ${error.message}`), 'error');
      }
    } finally {
      busy(false);
    }
  }
  q('[data-action="magic"]').addEventListener('click', () => emailLink('magic'));
  q('[data-action="recover"]').addEventListener('click', () => emailLink('recover'));

  q('[data-action="verify"]').addEventListener('click', async () => {
    const link = state.pendingLink;
    if (!link) return;
    busy(true);
    try {
      const data = await call('verify', { body: { type: link.type, token_hash: link.token } });
      state.pendingLink = null;
      write(fromTokenResponse(data));
      if (link.type === 'recovery' || link.type === 'invite') {
        showPanel('password', { title: link.type === 'invite' ? 'Welcome — choose a password' : 'Choose a new password', lede: 'You are signed in. Set a password for next time.' });
      } else {
        dialog.close();
      }
    } catch (error) {
      msg(friendly(error, 'This link has expired or was already used. Ask for a new one below.'), 'error');
      state.pendingLink = null;
      setTimeout(() => showPanel('signin', { title: 'Sign in', lede: 'That link did not work. Sign in, or ask for a new link.' }), 1500);
    } finally {
      busy(false);
    }
  });

  q('[data-panel="password"]').addEventListener('submit', async event => {
    event.preventDefault();
    const a = q('#rh-auth-new').value, b = q('#rh-auth-new2').value;
    if (a.length < 8) { msg('Use at least 8 characters.', 'error'); return; }
    if (a !== b) { msg('The two passwords differ.', 'error'); return; }
    busy(true);
    try {
      const token = await accessToken();
      if (!token) throw new Error('You are signed out.');
      await call('user', { method: 'PUT', body: { password: a }, token });
      q('#rh-auth-new').value = q('#rh-auth-new2').value = '';
      msg('Password saved.');
      setTimeout(() => dialog.close(), 900);
    } catch (error) {
      msg(friendly(error, `Could not save the password: ${error.message}`), 'error');
    } finally {
      busy(false);
    }
  });

  // An emailed link: ?token=<hash>&type=<kind>. Taken out of the address bar at once (the hash,
  // which app.js routes on, is left alone); spent only on Continue.
  function takeLinkFromURL() {
    const params = new URLSearchParams(location.search);
    const token = params.get('token');
    const type = params.get('type');
    if (!token || !LINK_TYPES.includes(type)) return;
    ['token', 'type', 'redirect_to'].forEach(k => params.delete(k));
    const rest = params.toString();
    history.replaceState(history.state, '', `${location.pathname}${rest ? `?${rest}` : ''}${location.hash}`);
    state.pendingLink = { token, type: type === 'email' ? 'magiclink' : type };
    const titles = { recovery: 'Reset your password', invite: 'Accept your invitation', magiclink: 'Finish signing in', signup: 'Confirm your email', email_change: 'Confirm your new email' };
    showPanel('link', { title: titles[state.pendingLink.type] || 'Finish signing in', lede: '' });
  }

  function mount() {
    const main = document.getElementById('main') || document.body;
    main.prepend(bar);
    document.body.appendChild(dialog);
    render();
    takeLinkFromURL();
    schedule();
  }

  window.RHAuth = { user, accessToken, fetch: authFetch, stream, signOut, openSignIn, serverAvailable, refresh };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
}());
