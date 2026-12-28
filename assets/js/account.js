/* Player accounts (Supabase). Scores and progress of a signed-in player go to the database.
   While accounts are switched on in the dashboard, nothing a player does is kept in the browser: a guest's scores last
   until the page closes. Only the sign-in itself is remembered there, or people would have to log in on every page.
   While accounts are switched off, games keep saving in the browser as they always did. */
(() => {
  'use strict';
  const C = window.GML_CONFIG || {};
  if (!C.supabaseUrl || !C.supabaseKey || !window.GML) return;
  const root = document.currentScript.src.replace(/assets\/js\/account\.js.*$/, ''), store = GML.store, KEY = 'gml-player', SWITCHES = 'gml-switches';
  const $ = (s, el = document) => el.querySelector(s);
  const MINE = /^gml-(best|save)-/;
  // Five older games save under a short name
  const SHORT = { 'cable-car': 'cable-car-company', fossils: 'fossil-diggers', pebbles: 'pebble-village', 'harbor-town': 'tiny-harbor-town', woodpecker: 'woodpecker-works' };
  let on = false, switches = {}, session = null, db = null, open = null, loaded = false, closed = false;

  const h = (tag, props = {}, ...kids) => {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) { if (v === undefined || v === null || v === false) continue; if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else if (k in el) el[k] = v; else el.setAttribute(k, v); }
    el.append(...kids.flat().filter(k => k !== null && k !== undefined && k !== false));
    return el;
  };
  const PIC = { user: 'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 3.5-6.5 8-6.5s8 2.5 8 6.5', mail: 'M3 5.5h18v13H3zM3.5 6l8.5 7 8.5-7', lock: 'M5 11h14v9H5zM8 11V8a4 4 0 0 1 8 0v3', phone: 'M7 3h10v18H7zM11 18h2', pin: 'M12 21s7-6.200 7-11.500a7 7 0 0 0-14 0C5 14.800 12 21 12 21zM12 12a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5z', games: 'M7 7h10a5 5 0 0 1 5 5 5 5 0 0 1-8.500 3.600h-3A5 5 0 1 1 7 7zM7 9.500v5M4.500 12h5M16 11h.01M18.500 13h.01', out: 'M10 4H4v16h6M9 12h12M17 8l4 4-4 4', bin: 'M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13' };
  const pic = n => { const t = document.createElement('template'); t.innerHTML = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="' + PIC[n] + '"/></svg>'; return t.content.firstChild; };
  const say = e => {
    const m = String(e && e.message || e);
    for (const [re, t] of [[/invalid login/i, 'That email and password do not match.'], [/not confirmed/i, 'Please open the link in our email first. Then you can log in.'], [/already registered/i, 'This email already has an account. Log in with it.'],
      [/password.*(least|short|weak|characters)/i, 'Please choose a longer password, at least 8 characters.'], [/different from the old/i, 'That is already your password.'], [/rate limit|too many|security purposes/i, 'Too many tries. Please wait a few minutes.'],
      [/signups? not allowed|signup.*disabled/i, 'New accounts are closed at the moment.'], [/not enabled|unsupported provider/i, 'That way to sign in is not available right now.'], [/expired|invalid.*(link|token)/i, 'That link is no longer valid. Ask for a new one.'],
      [/sending|smtp/i, 'We could not send the email. Please try again later.'], [/fetch|network/i, 'No connection. Please try again.']]) if (re.test(m)) return t;
    return m;
  };

  // ---------- Connection ----------

  let library = null;
  const connect = () => library = library || new Promise((ok, fail) => {
    const s = document.createElement('script');
    s.src = root + 'assets/js/vendor/supabase.js'; s.onerror = () => { library = null; fail(new Error('network')); };
    s.onload = () => {
      db = supabase.createClient(C.supabaseUrl, C.supabaseKey, { auth: { storageKey: KEY } });
      db.auth.onAuthStateChange((event, now) => {
        const was = session; session = now;
        // Not awaited here: the library must finish its own work first
        if (event === 'PASSWORD_RECOVERY') setTimeout(() => document.dispatchEvent(new Event('gml-recovery')));
        if (now && (!was || was.user.id !== now.user.id) && event !== 'INITIAL_SESSION') setTimeout(entered);
        if (!now && was) setTimeout(left);
      });
      ok(db);
    };
    document.head.append(s);
  });
  const hasToken = () => { try { return !!localStorage.getItem(KEY); } catch (e) { return false; } };

  // ---------- Scores and progress ----------

  const rows = new Map(); // game -> { best, data } as the account knows it
  const waiting = new Set(); let timer = 0;
  const row = game => { if (!rows.has(game)) rows.set(game, { best: 0, data: {} }); return rows.get(game); };

  GML.keep = (k, v) => {
    if (!on || !MINE.test(k)) return false;
    const best = k.startsWith('gml-best-'), name = k.slice(9);
    if (best) { v = String(Math.max(+v || 0, +store.memo.get(k) || 0)); }
    store.memo.set(k, v);
    const game = best ? name : open || SHORT[name] || name;
    if (best) row(game).best = +v; else try { row(game).data = { ...row(game).data, [name]: JSON.parse(v) }; } catch (e) { return true; }
    if (session) { waiting.add(game); clearTimeout(timer); timer = setTimeout(flush, 4000); }
    return true;
  };

  async function flush(leaving) {
    clearTimeout(timer);
    if (!session || !waiting.size) return;
    if (!loaded) { if (leaving) return; try { await pull(); } catch (e) { timer = setTimeout(flush, 15000); return; } } // never write over progress we have not seen
    const games = [...waiting]; waiting.clear();
    const body = JSON.stringify(games.map(g => ({ user_id: session.user.id, game_key: g, best: row(g).best, data: row(g).data })));
    try {
      const r = await fetch(C.supabaseUrl + '/rest/v1/player_saves?on_conflict=user_id,game_key', { method: 'POST', keepalive: body.length < 60000, body,
        headers: { apikey: C.supabaseKey, authorization: 'Bearer ' + session.access_token, 'content-type': 'application/json', prefer: 'resolution=merge-duplicates,return=minimal' } });
      if (!r.ok) throw new Error('Database answered ' + r.status);
    } catch (e) { console.warn('Progress not saved yet:', e.message); games.forEach(g => waiting.add(g)); if (!leaving) timer = setTimeout(flush, 15000); }
  }

  // Reads the account's progress. What was played as a guest on this page is added, but never replaces a saved game.
  async function pull() {
    const { data, error } = await db.from('player_saves').select('game_key,best,data');
    if (error) throw error;
    const guest = new Map(rows); rows.clear(); loaded = true;
    let clash = false;
    for (const r of data) rows.set(r.game_key, { best: r.best, data: r.data });
    const add = (game, g) => {
      const mine = row(game), had = Object.keys(mine.data).length > 0;
      if (g.best > mine.best) { mine.best = g.best; waiting.add(game); }
      if (Object.keys(g.data).length) { if (had) { if (game === open) clash = true; } else { mine.data = g.data; waiting.add(game); } }
    };
    for (const [game, g] of guest) add(game, g);
    for (const [game, g] of old()) add(game, g);
    for (const [game, r] of rows) { if (r.best) store.memo.set('gml-best-' + game, String(r.best)); for (const [k, v] of Object.entries(r.data)) store.memo.set('gml-save-' + k, JSON.stringify(v)); }
    document.dispatchEvent(new Event('gml-best'));
    return clash;
  }
  // Progress saved in this browser before there were accounts. It moves to the account once, and is then removed here.
  function old() {
    const found = new Map(), get = g => { if (!found.has(g)) found.set(g, { best: 0, data: {} }); return found.get(g); };
    try {
      for (const k of Object.keys(localStorage)) {
        if (!MINE.test(k)) continue;
        const name = k.slice(9), v = localStorage.getItem(k);
        if (k.startsWith('gml-best-')) get(name).best = Math.max(0, +v || 0); else try { get(SHORT[name] || name).data[name] = JSON.parse(v); } catch (e) { /* not readable */ }
      }
    } catch (e) { /* storage blocked */ }
    return found;
  }
  const clearOld = () => { try { Object.keys(localStorage).filter(k => MINE.test(k)).forEach(k => localStorage.removeItem(k)); } catch (e) { /* storage blocked */ } };

  async function entered() {
    try {
      const clash = await pull();
      await flush();
      if (!waiting.size) clearOld();
      if (clash && open && $('.popup[open]')) GML.open(open); // the account already has this game further on: show that one
    } catch (e) { console.warn('Progress not loaded:', e.message); }
    paint(); document.dispatchEvent(new Event('gml-account'));
  }
  function left() { rows.clear(); waiting.clear(); store.memo.clear(); loaded = false; paint(); document.dispatchEvent(new Event('gml-best')); document.dispatchEvent(new Event('gml-account')); }

  document.addEventListener('gml-game', e => { const { type, slug } = e.detail; if (type === 'open') { open = slug; note(slug); } if (['pause', 'over', 'exit'].includes(type)) flush(); });
  addEventListener('pagehide', () => flush(true));
  document.addEventListener('visibilitychange', () => { if (document.hidden) flush(true); });

  // ---------- Log in, sign up ----------

  const LOGO = {
    google: ['Google', '<svg viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.2C12.4 13.7 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M47 24.6c0-1.6-.2-3.1-.4-4.6H24v9h12.9c-.6 3-2.3 5.5-4.8 7.2l7.7 6C44.4 38 47 31.8 47 24.6z"/><path fill="#FBBC05" d="M10.5 28.6a14.5 14.5 0 0 1 0-9.2l-7.9-6.2a24 24 0 0 0 0 21.6z"/><path fill="#34A853" d="M24 48c6.5 0 12-2.1 15.9-5.8l-7.7-6c-2.2 1.5-5 2.3-8.2 2.3-6.3 0-11.6-4.2-13.5-9.9l-7.9 6.2C6.5 42.6 14.6 48 24 48z"/></svg>'],
    linkedin_oidc: ['LinkedIn', '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#0A66C2" d="M22 0H2a2 2 0 0 0-2 2v20c0 1.100.9 2 2 2h20a2 2 0 0 0 2-2V2a2 2 0 0 0-2-2zM7.100 20.500H3.600V9h3.500zM5.300 7.400a2.100 2.100 0 1 1 0-4.100 2.100 2.100 0 0 1 0 4.100zM20.500 20.500h-3.600v-5.600c0-1.300 0-3-1.800-3-1.900 0-2.100 1.400-2.100 2.900v5.700H9.400V9h3.400v1.600h.1c.5-.9 1.600-1.900 3.400-1.900 3.600 0 4.200 2.400 4.200 5.500z"/></svg>'],
    facebook: ['Facebook', '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#1877F2" d="M24 12a12 12 0 1 0-13.900 11.900v-8.400H7.100V12h3V9.400c0-3 1.800-4.700 4.500-4.700 1.300 0 2.700.2 2.700.2v3h-1.500c-1.500 0-2 .9-2 1.900V12h3.400l-.5 3.500h-2.800v8.400A12 12 0 0 0 24 12z"/></svg>']
  };
  const back = root + 'account.html';

  const secret = props => {
    const pass = h('input', { type: 'password', required: true, ...props }), eye = h('button', { type: 'button', className: 'eye', 'aria-label': 'Show what I type', onclick: () => { const hide = pass.type === 'text'; pass.type = hide ? 'password' : 'text'; eye.textContent = hide ? 'Show' : 'Hide'; eye.setAttribute('aria-label', hide ? 'Show what I type' : 'Hide what I type'); } }, 'Show');
    return { pass, box: h('span', { className: 'box' }, pic('lock'), pass, eye) };
  };
  const G = window.GML_COUNTRIES;
  const land = (value, label, empty) => h('select', { 'aria-label': label }, h('option', { value: '' }, empty), G.all.map(c => h('option', { value: c.code, selected: c.code === value }, empty === 'Code' ? c.name + ' (+' + c.dial + ')' : c.name)));
  const phoneField = (code, phone) => {
    const c = land(code || G.here(), 'Country code', 'Code'), n = h('input', { type: 'tel', autocomplete: 'tel-national', required: true, maxLength: 24, value: phone ? G.local(code, phone) : '' }), dial = h('span', { className: 'dial', 'aria-hidden': 'true' });
    c.required = true;
    const show = () => { const x = G.find(c.value); dial.textContent = x ? '+' + x.dial : 'Code'; n.setCustomValidity(''); };
    c.addEventListener('change', show); n.addEventListener('input', () => n.setCustomValidity('')); show();
    return { box: h('div', { className: 'tel' }, h('span', { className: 'tel-code' }, dial, c), h('label', { className: 'box' }, h('span', { className: 'sr' }, 'Phone number'), pic('phone'), n)),
      // Returns the full number, or marks the field and returns ''
      read() { const f = G.full(c.value, n.value); if (!f) { n.setCustomValidity('This does not look like a phone number for the chosen country.'); n.reportValidity(); } return f; }, get code() { return c.value; } };
  };

  // One form for the pages and for the window inside a game. mode: login, signup or forgot
  function form(mode, done, inGame) {
    const box = h('div', { className: 'auth' });
    const show = m => {
      mode = m;
      const signup = m === 'signup', forgot = m === 'forgot', status = h('p', { className: 'auth-say', role: 'status' });
      const name = h('input', { autocomplete: 'name', maxLength: 40, required: true }), mail = h('input', { type: 'email', autocomplete: 'email', required: true }), { pass, box: passBox } = secret({ autocomplete: signup ? 'new-password' : 'current-password', minLength: signup ? 8 : 1 }), tel = signup && phoneField(), age = h('input', { type: 'checkbox', required: true });
      const go = h('button', { className: 'btn' }, signup ? 'Create account' : forgot ? 'Send me a link' : 'Log in');
      const work = async fn => { go.disabled = true; status.className = 'auth-say'; status.textContent = ''; try { await connect(); await fn(); } catch (e) { status.className = 'auth-say bad'; status.textContent = say(e); } go.disabled = false; };
      const ask = async call => { const { data, error } = await call; if (error) throw error; return data; };
      const others = forgot ? [] : Object.keys(LOGO).filter(p => switches['login_' + p.replace('_oidc', '')]).map(p => {
        const b = h('button', { type: 'button', className: 'with', onclick: () => {
          if (signup && !age.checked) { age.reportValidity(); return; }
          // Inside a game this opens a small window, so the game and its score stay where they are
          const win = inGame ? window.open('', 'gml-signin', 'width=520,height=680') : null;
          work(async () => { const { url } = await ask(db.auth.signInWithOAuth({ provider: p, options: { redirectTo: back + (win ? '?window=1' : ''), skipBrowserRedirect: true } })); if (win) win.location = url; else location.href = url; }).then(() => { if (win && status.classList.contains('bad')) win.close(); });
        } });
        b.innerHTML = LOGO[p][1]; b.append(LOGO[p][0]); b.setAttribute('aria-label', 'Continue with ' + LOGO[p][0]); return b;
      });
      const link = (text, to) => h('button', { type: 'button', className: 'textlink', onclick: () => show(to) }, text);
      box.replaceChildren(
        !forgot && h('div', { className: 'auth-tabs', role: 'group', 'aria-label': 'Log in or sign up' }, [['login', 'Log in'], ['signup', 'Sign up']].map(([to, text]) => h('button', { type: 'button', 'aria-pressed': String(m === to), onclick: () => { if (m !== to) show(to); } }, text))) || '',
        h(inGame ? 'h2' : 'h1', {}, signup ? 'Create your account' : forgot ? 'Forgot your password?' : 'Welcome back'),
        h('p', { className: 'auth-lead' }, signup ? 'It is free. Your best scores and progress are kept and follow you to any device.' : forgot ? 'Enter your email and we will send you a link to choose a new one.' : 'Log in to carry on where you stopped.'),
        ...others.length && !signup ? [h('div', { className: 'withs' }, others), h('p', { className: 'or' }, 'or use your email')] : [],
        h('form', { onsubmit: e => { e.preventDefault(); const phone = signup && tel.read(); if (signup && !phone) return; work(async () => {
          if (forgot) { await ask(db.auth.resetPasswordForEmail(mail.value, { redirectTo: back })); status.textContent = 'If that email has an account, a link is on its way. Check your spam folder too.'; return; }
          if (!signup) { await ask(db.auth.signInWithPassword({ email: mail.value, password: pass.value })); return done && done(); }
          const d = await ask(db.auth.signUp({ email: mail.value, password: pass.value, options: { data: { display_name: name.value.trim(), phone, phone_country: tel.code }, emailRedirectTo: back } }));
          if (d.session) { await db.auth.refreshSession(); return done && done(); } // the phone number is in the profile now, not in the login kept here
          if (d.user && d.user.identities && !d.user.identities.length) throw new Error('already registered');
          status.textContent = 'Almost there. We sent a link to ' + mail.value + '. Open it to finish.' + (inGame ? ' Keep this page open and your score is saved as soon as you do.' : '');
          pass.value = '';
        }); } },
          signup && h('label', {}, 'Name', h('span', { className: 'box' }, pic('user'), name)), h('label', {}, 'Email', h('span', { className: 'box' }, pic('mail'), mail)), signup && h('div', { className: 'group', role: 'group', 'aria-label': 'Phone' }, h('span', {}, 'Phone number'), tel.box), !forgot && h('label', {}, 'Password', passBox, signup && h('small', {}, 'At least 8 characters.')),
          signup && h('label', { className: 'tick' }, age, h('span', {}, 'I am at least 13, or 16 where my country asks for that, and I agree to the ', h('a', { href: root + 'terms.html', target: '_blank' }, 'terms'), ' and the ', h('a', { href: root + 'privacy.html', target: '_blank' }, 'privacy page'), '.')),
          go, ...others.length && signup ? [h('p', { className: 'or' }, 'or sign up with'), h('div', { className: 'withs' }, others)] : [], status),
        signup ? '' : h('p', { className: 'auth-swap' }, forgot ? link('Back to log in', 'login') : link('Forgot your password?', 'forgot')));
    };
    show(mode); return box;
  }

  function dialog(mode) {
    window.dispatchEvent(new Event('blur')); // pauses a running game
    const d = h('dialog', { className: 'auth-box', 'aria-label': 'Your account', onclose: () => d.remove() });
    for (const t of ['keydown', 'keyup']) d.addEventListener(t, e => e.stopPropagation()); // typing must not steer the game
    d.append(h('button', { type: 'button', className: 'auth-x', 'aria-label': 'Close', onclick: () => d.close() }, '\u00d7'), form(mode, () => d.close(), true));
    document.addEventListener('gml-account', () => { if (session) d.close(); }, { once: true });
    document.body.append(d); d.showModal();
  }

  // ---------- Messages to guests ----------

  const kids = slug => {
    const g = window.GML_CATALOG && window.GML_CATALOG.get(slug), c = $('.card[data-slug="' + slug + '"]'), crumb = $('.play .crumbs a:last-of-type');
    return g ? g.category === 'kids' : !!(c && /\bkids\b/.test(c.dataset.type || '')) || !!(crumb && /kids-games/.test(crumb.getAttribute('href') || ''));
  };
  function note(slug) {
    const old = $('.popup .guest'); if (old) old.remove();
    if (!on || session || closed || kids(slug)) return; // children are never asked for an email address
    const n = h('div', { className: 'guest' }, h('span', {}, 'You are playing as a guest. Sign up to keep your score and progress.'),
      h('button', { type: 'button', onclick: () => dialog('signup') }, 'Sign up free'), h('button', { type: 'button', onclick: () => dialog('login') }, 'Log in'),
      h('button', { type: 'button', className: 'guest-x', 'aria-label': 'Hide this message', onclick: () => { closed = true; n.remove(); const s = $('.popup .stage'); if (s) s.focus({ preventScroll: true }); } }, '\u00d7'));
    $('.popup .hud').after(n);
  }

  const childPage = () => { const p = $('.play [data-play]'); return /kids-games/.test(location.pathname) || !!(p && kids(p.dataset.play)); };
  async function logout() { try { await flush(); await db.auth.signOut({ scope: 'local' }); } finally { location.assign(root + 'index.html'); } }
  document.addEventListener('click', e => { const m = $('.nav details.me[open]'); if (m && (!m.contains(e.target) || e.target.closest('.mini a'))) m.open = false; });
  document.addEventListener('keydown', e => { const m = $('.nav details.me[open]'); if (m && e.key === 'Escape') { m.open = false; $('summary', m).focus(); } });
  function paint() {
    const nav = $('.nav'), solid = nav && $('.solid', nav);
    let a = $('.nav .me');
    const want = !on ? '' : session ? 'DETAILS' : 'A';
    if (a && a.tagName !== want) { a.remove(); a = null; }
    if (want && solid && !a) {
      const go = (to, icon, text) => h('a', { href: root + 'account.html#' + to }, pic(icon), text);
      a = session ? h('details', { className: 'me' }, h('summary', {}, pic('user'), 'My account'), h('div', { className: 'drop mini' }, go('profile', 'user', 'My profile'), go('games', 'games', 'My games'), go('password', 'lock', 'Change password'), h('button', { type: 'button', onclick: logout }, pic('out'), 'Log out')))
        : h('a', { className: 'me', href: root + 'login.html' }, pic('user'), 'Log in');
      solid.before(a);
    }
    // on, off: follows the switch. guest: someone who could sign up. player: everybody else.
    const guest = on && !session, state = { on, off: !on, guest, player: !guest };
    document.querySelectorAll('[data-accounts]').forEach(el => { el.hidden = !state[el.dataset.accounts]; });
    document.querySelectorAll('a.join').forEach(j => { j.href = root + (session ? 'account.html' : 'signup.html'); $('b', j).textContent = session ? 'My account' : 'Sign up free'; $('small', j).textContent = session ? 'Your scores and saved games' : 'Keep your scores and progress'; if (!session && childPage()) j.hidden = true; });
    if (session) { const n = $('.popup .guest'); if (n) n.remove(); }
    const info = $('.play .info'), poster = $('.play [data-play]'); let p = $('.play .guest-hint');
    if (p) p.remove();
    if (on && !session && info && poster && !kids(poster.dataset.play)) { p = h('p', { className: 'guest-hint' }, h('button', { type: 'button', className: 'textlink', onclick: () => dialog('signup') }, 'Sign up free'), ' before you play to keep your score and progress.'); info.append(p); }
  }

  // ---------- Pages ----------

  function pages() {
    const box = $('#auth');
    if (!box) return;
    const mode = box.dataset.mode;
    if (!on) return box.replaceChildren(h('div', { className: 'auth' }, h('h1', {}, 'Accounts are not open yet'), h('p', { className: 'auth-lead' }, 'You can play every game without one.'), h('a', { className: 'btn', href: root + 'games.html' }, 'See all games')));
    if (mode !== 'account') { if (session) return location.replace(back); return box.replaceChildren(form(mode, () => location.assign(back))); }
    const params = new URLSearchParams(location.search), hash = new URLSearchParams(location.hash.slice(1)), wrong = hash.get('error_description') || params.get('error_description');
    if (params.has('window') && session) { box.replaceChildren(h('div', { className: 'auth' }, h('h1', {}, 'You are logged in'), h('p', { className: 'auth-lead' }, 'You can close this window and go back to your game.'))); setTimeout(() => window.close(), 700); return; }
    if (!session) { box.replaceChildren(form('login', () => location.assign(back))); if (wrong) { const s = $('.auth-say', box); s.className = 'auth-say bad'; s.textContent = say(wrong); } return; }
    account(box);
  }
  const TABS = [['profile', 'user', 'My profile'], ['games', 'games', 'My games'], ['password', 'lock', 'Change password'], ['delete', 'bin', 'Delete account']];
  function account(box) {
    const u = session.user, meta = u.user_metadata || {}, called = () => (session && session.user.user_metadata || meta).display_name || meta.full_name || meta.name || '';
    const line = () => h('p', { className: 'auth-say', role: 'status' });
    const act = async (s, fn, text) => { s.className = 'auth-say'; s.textContent = ''; try { const { error } = await fn(); if (error) throw error; s.textContent = text; return true; } catch (e) { s.className = 'auth-say bad'; s.textContent = say(e); return false; } };
    const wrong = text => ({ error: new Error(text) });

    const gamesTab = () => {
      const map = window.GML_CATALOG, cards = [...rows].filter(([k, r]) => (r.best || Object.keys(r.data).length) && map && map.has(k)).sort((a, b) => a[0].localeCompare(b[0])).map(([k, r]) => { const g = map.get(k); return h('a', { className: 'card', 'data-slug': k, 'data-clip': g.preview_url || 'no', href: root + g.game_url }, h('span', { className: 'art' }, h('img', { src: /^https?:/.test(g.thumbnail_url) ? g.thumbnail_url : root + g.thumbnail_url, alt: '', width: 400, height: 300, loading: 'lazy' }), h('span', { className: 'tag' }, 'Play')), h('b', {}, g.name), h('small', {}, r.best ? 'Your best: ' + r.best : 'Progress saved')); });
      return [h('h2', {}, 'My games'), cards.length ? h('div', { className: 'cards' }, cards) : h('p', {}, 'Nothing here yet. Play a game and your best score shows up here. ', h('a', { href: root + 'games.html' }, 'See all games'))];
    };

    const profileTab = () => {
      const place = h('div', {}, h('p', {}, 'Loading your profile'));
      db.from('profiles').select('*').eq('user_id', u.id).then(({ data, error }) => {
        if (error) return place.replaceChildren(h('p', { className: 'auth-say bad' }, say(error)));
        const p = data[0] || {}, name = h('input', { value: called(), maxLength: 40, required: true, autocomplete: 'name' }), mail = h('input', { type: 'email', value: u.email || '', required: true, autocomplete: 'email' }), tel = phoneField(p.phone_country, p.phone);
        const text = (k, max, auto) => h('input', { value: p[k] || '', maxLength: max, autocomplete: auto }), f = { address_line1: text('address_line1', 120, 'address-line1'), address_line2: text('address_line2', 120, 'address-line2'), city: text('city', 80, 'address-level2'), region: text('region', 80, 'address-level1'), postal_code: text('postal_code', 20, 'postal-code'), country: land(p.country || p.phone_country, 'Country', 'Choose a country') };
        const s = line(), save = h('button', { className: 'btn' }, 'Save profile');
        place.replaceChildren(p.phone ? '' : h('p', { className: 'todo' }, 'Your profile is almost done. Please add your phone number.'), h('form', { className: 'auth-form profile', onsubmit: async e => {
          e.preventDefault(); const phone = tel.read(); if (!phone) return;
          save.disabled = true;
          const newMail = mail.value.trim().toLowerCase() !== (u.email || '').toLowerCase();
          const ok = await act(s, async () => {
            const row = { user_id: u.id, phone, phone_country: tel.code }; for (const k in f) row[k] = f[k].value.trim();
            const a = await db.from('profiles').upsert(row, { onConflict: 'user_id' }); if (a.error) return a;
            if (name.value.trim() !== called()) { const b = await db.auth.updateUser({ data: { display_name: name.value.trim() } }); if (b.error) return b; }
            return newMail ? db.auth.updateUser({ email: mail.value.trim() }, { emailRedirectTo: back }) : {};
          }, newMail ? 'Saved. To change your email, open the link we sent to ' + mail.value.trim() + '. Until then your old one stays.' : 'Your profile is saved.');
          save.disabled = false;
          if (ok) { $('.who h1', box).textContent = name.value.trim(); const t = $('.todo', place); if (t) t.remove(); }
        } },
          h('fieldset', {}, h('legend', {}, 'About you'), h('label', {}, 'Name', h('span', { className: 'box' }, pic('user'), name)), h('label', {}, 'Email', h('span', { className: 'box' }, pic('mail'), mail)), h('div', { className: 'group wide', role: 'group', 'aria-label': 'Phone' }, h('span', {}, 'Phone number'), tel.box)),
          h('fieldset', {}, h('legend', {}, 'Address ', h('small', {}, 'optional')), h('label', { className: 'wide' }, 'Street and house number', f.address_line1), h('label', { className: 'wide' }, 'Apartment, floor or area', f.address_line2), h('label', {}, 'City', f.city), h('label', {}, 'State or region', f.region), h('label', {}, 'Postal code', f.postal_code), h('label', {}, 'Country', f.country)),
          h('div', { className: 'row' }, save), s));
      });
      return [h('h2', {}, 'My profile'), place];
    };

    const passwordTab = () => {
      // Someone who joined with Google, LinkedIn or Facebook has no password yet and can set one here
      const ways = (u.app_metadata || {}).providers, has = !ways || ways.includes('email'), ask = has && !recovering, now = secret({ autocomplete: 'current-password' }), one = secret({ autocomplete: 'new-password', minLength: 8 }), two = secret({ autocomplete: 'new-password', minLength: 8 }), s = line();
      return [h('h2', {}, has ? 'Change password' : 'Set a password'), !has && h('p', {}, 'You log in with another service. With a password you can also log in with your email.'), h('form', { className: 'auth-form narrow', id: 'new-password', onsubmit: async e => {
        e.preventDefault();
        const ok = await act(s, async () => {
          if (one.pass.value !== two.pass.value) return wrong('The two new passwords are not the same.');
          if (ask) { const t = await db.auth.signInWithPassword({ email: u.email, password: now.pass.value }); if (t.error) return /invalid/i.test(t.error.message) ? wrong('Your current password is not right.') : t; }
          return db.auth.updateUser({ password: one.pass.value });
        }, 'Your new password is set.');
        if (ok) { recovering = false; e.target.reset(); }
      } }, ask && h('label', {}, 'Current password', now.box), h('label', {}, 'New password', one.box, h('small', {}, 'At least 8 characters.')), h('label', {}, 'New password again', two.box), h('div', { className: 'row' }, h('button', { className: 'btn' }, has ? 'Change password' : 'Set password')), s)];
    };

    const deleteTab = () => {
      const s = line();
      return [h('h2', {}, 'Delete account'), h('p', {}, 'This removes your account, your profile, your scores and your saved games for good.'), h('div', { className: 'row' }, h('button', { type: 'button', className: 'btn danger', onclick: async e => { const b = e.target; if (!b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Yes, delete everything'; return; } b.disabled = true; await act(s, async () => { const r = await db.rpc('delete_my_account'); if (!r.error) { waiting.clear(); await db.auth.signOut({ scope: 'local' }); location.assign(root + 'index.html'); } return r; }, 'Your account is deleted.'); b.disabled = false; } }, 'Delete my account')), s];
    };

    const make = { profile: profileTab, games: gamesTab, password: passwordTab, delete: deleteTab }, body = h('div', { className: 'mine-body' });
    const links = TABS.map(([id, icon, text]) => h('a', { href: '#' + id }, pic(icon), text));
    const show = () => { const id = recovering ? 'password' : make[location.hash.slice(1)] ? location.hash.slice(1) : 'profile'; links.forEach(a => { if (a.hash === '#' + id) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); }); body.replaceChildren(...make[id]().filter(Boolean)); };
    box.replaceChildren(h('div', { className: 'mine' }, h('aside', {}, h('div', { className: 'who' }, h('span', { className: 'face', 'aria-hidden': 'true' }, (called() || u.email || '?')[0].toUpperCase()), h('div', {}, h('h1', {}, called() || 'Player'), h('p', {}, u.email))), h('nav', { 'aria-label': 'My account' }, links, h('button', { type: 'button', onclick: logout }, pic('out'), 'Log out'))), body));
    removeEventListener('hashchange', account.show); account.show = show; addEventListener('hashchange', show); show();
  }
  let recovering = /type=recovery/.test(location.hash);
  document.addEventListener('gml-recovery', () => { recovering = true; pages(); });

  // ---------- Start ----------

  async function begin() {
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(SWITCHES)); } catch (e) { /* storage blocked */ }
    const use = s => { switches = s; on = s.accounts_on === true; };
    if (saved && saved.s) use(saved.s);
    if (!saved || !(Math.abs(Date.now() - saved.at) < 60000)) {
      const stop = new AbortController(), t = setTimeout(() => stop.abort(), 5000);
      try {
        const r = await fetch(C.supabaseUrl + '/rest/v1/site_settings?select=accounts_on,login_google,login_linkedin,login_facebook', { headers: { apikey: C.supabaseKey }, signal: stop.signal }), [s] = r.ok ? await r.json() : [];
        if (s) { use(s); try { localStorage.setItem(SWITCHES, JSON.stringify({ at: Date.now(), s })); } catch (e) { /* storage blocked */ } }
      } catch (e) { console.warn('Accounts not available:', e.message); } finally { clearTimeout(t); }
    }
    if (on && (hasToken() || /access_token=/.test(location.hash))) {
      try { await connect(); session = (await db.auth.getSession()).data.session; if (session && !loaded) { await pull(); await flush(); if (!waiting.size) clearOld(); } } catch (e) { console.warn('Account not loaded:', e.message); }
    }
    paint();
    if ($('#auth')) { if (session && !window.GML_CATALOG) await new Promise(ok => { document.addEventListener('gml-catalog', ok, { once: true }); setTimeout(ok, 3000); }); pages(); }
  }
  document.addEventListener('gml-catalog', paint);
  document.addEventListener('gml-account', () => { if ($('#auth')) pages(); });
  const started = begin();
  GML.ready = Promise.race([started, new Promise(ok => setTimeout(ok, 4000))]); // a game waits for its saved progress, but never for long
})();
