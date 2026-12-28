/* Page behaviour shared by the whole site: menu, game list, search, contact form. */
(function () {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const EMAIL = 'contact@gamingmindlabs.com';

  // Mobile menu
  const menu = $('.menu'), nav = $('.nav');
  if (menu) {
    const set = open => { nav.classList.toggle('open', open); menu.setAttribute('aria-expanded', open); };
    menu.addEventListener('click', () => set(!nav.classList.contains('open')));
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && nav.classList.contains('open')) { set(false); menu.focus(); }
    });
  }

  $$('.year').forEach(el => { el.textContent = new Date().getFullYear(); });

  // Personal best on each game card
  const paintBests = () => $$('.card[data-slug]').forEach(card => {
    const best = +GML.store.get('gml-best-' + card.dataset.slug) || 0;
    if (best) $('small', card).textContent = 'Your best: ' + best;
  });
  paintBests();
  document.addEventListener('gml-best', paintBests);

  // Category menu closes on a click elsewhere or Escape
  const cats = $('.nav details');
  if (cats) {
    document.addEventListener('click', e => { if (!cats.contains(e.target)) cats.open = false; });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && cats.open) { cats.open = false; $('summary', cats).focus(); } });
  }

  // Games we are still making open a small panel: what the game will be, and one to play now.
  const root = document.currentScript.src.replace(/assets\/js\/site\.js.*$/, '');
  const box = (cls, label) => {
    const d = document.createElement('dialog');
    d.className = cls; d.setAttribute('aria-label', label);
    d.addEventListener('close', () => d.remove());
    d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-close]')) d.close(); });
    document.body.append(d);
    return d;
  };
  $$('[data-listed]').forEach(card => {
    card.addEventListener('click', () => {
      const { try: other, name: otherName, idea } = card.dataset, name = $('b', card).textContent, d = box('panel', name);
      const art = $('.art', card).cloneNode(true);
      $('.tag', art).remove(); art.style.cssText = card.style.cssText;
      const text = document.createElement('div');
      text.innerHTML = '<h2></h2><p></p><div class="row"><a class="btn"></a><button type="button" class="btn light" data-close>Close</button></div>';
      $('h2', text).textContent = name;
      $('p', text).textContent = idea + ' We are still making this one. ' + otherName + ' is ready to play now.';
      const go = $('a', text);
      go.textContent = 'Play ' + otherName; go.href = root + 'games/' + other + '.html'; go.dataset.play = other;
      go.addEventListener('click', () => d.close());
      d.append(art, text);
      d.showModal();
    });
  });

  // Pointing at a game (or tabbing to it) plays a short silent clip of it. The clip loads only then.
  // Phones have no pointer, so there the clips of the cards in view play one after the other, once scrolling stops.
  // The address of the clip comes from the game database (catalog.js). Data saver and reduced motion switch this off.
  const calm = matchMedia('(prefers-reduced-motion: reduce)'), saving = navigator.connection && navigator.connection.saveData;
  if (!saving) {
    let on = null, wait = 0;
    const stop = () => {
      clearTimeout(wait);
      const card = on; on = null;
      const v = card && $('video', card);
      if (v) { v.remove(); v.pause(); v.removeAttribute('src'); v.load(); }
    };
    const show = (card, ended) => {
      if (card === on) return;
      stop();
      if (!card || calm.matches || !card.dataset.clip || card.dataset.clip === 'no') return;
      on = card;
      wait = setTimeout(() => {
        const v = document.createElement('video');
        v.muted = v.playsInline = true; v.loop = !ended; v.setAttribute('playsinline', ''); if (ended) v.addEventListener('ended', ended); v.tabIndex = -1; v.setAttribute('aria-hidden', 'true');
        v.addEventListener('playing', () => v.classList.add('on'), { once: true });
        v.addEventListener('error', () => { v.remove(); if (ended && on === card) ended(); });
        v.src = card.dataset.clip;
        $('.art img', card).after(v);
        const p = v.play(); if (p) p.catch(() => {});
      }, 150);
    };
    const cardOf = e => e.target.closest && e.target.closest('.card[data-slug]');
    document.addEventListener('pointerover', e => { if (e.pointerType === 'mouse') show(cardOf(e)); });
    document.documentElement.addEventListener('pointerleave', stop);
    document.addEventListener('focusin', e => { const c = cardOf(e); if (c && c.matches(':focus-visible')) show(c); });
    document.addEventListener('focusout', stop);
    document.addEventListener('click', stop);
    document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
    if (matchMedia('(hover: none)').matches) {
      const slow = () => navigator.connection && /2g/.test(navigator.connection.effectiveType || '');
      const seen = new Set(); let rest = 0;
      const pick = () => {
        if (document.hidden || slow() || $('dialog[open]')) return stop();
        const inView = $$('.card[data-clip]:not([data-clip="no"])').map(c => { const r = $('.art', c).getBoundingClientRect(); return { c, r, far: Math.hypot(r.left + r.width / 2 - innerWidth / 2, r.top + r.height / 2 - innerHeight / 2) }; })
          .filter(({ r }) => r.width && r.top > 40 && r.bottom < innerHeight && r.left > -r.width * .1 && r.right < innerWidth + r.width * .1).sort((a, b) => a.far - b.far);
        if (!inView.length) return stop();
        let next = inView.find(x => !seen.has(x.c));
        if (!next) { seen.clear(); next = inView[0]; }
        seen.add(next.c); if (on === next.c) stop();
        show(next.c, pick);
      };
      const later = () => { clearTimeout(rest); rest = setTimeout(() => { seen.clear(); pick(); }, 250); };
      addEventListener('scroll', later, { passive: true, capture: true });
      addEventListener('resize', later);
      for (const t of ['gml-catalog', 'visibilitychange']) document.addEventListener(t, later);
      document.addEventListener('gml-game', e => { if (e.detail.type === 'exit') later(); });
    }
  }

  // Games page: search box and category buttons. games.html#puzzle opens with that filter on.
  // Cards and buttons are looked up each time, because catalog.js may add or remove some.
  const chips = $('.chips');
  if (chips) {
    const q = $('#q'), none = $('.none'), buttons = () => $$('[data-filter]', chips);
    let type = 'all';
    const apply = () => {
      const words = q.value.toLowerCase().split(/\s+/).filter(Boolean);
      let shown = 0;
      buttons().forEach(b => b.setAttribute('aria-pressed', b.dataset.filter === type));
      $$('.card[data-type]').forEach(c => {
        const text = (c.textContent + ' ' + (c.dataset.words || '')).toLowerCase();
        c.hidden = !((type === 'all' || c.dataset.type.split(' ').includes(type)) && words.every(w => text.includes(w)));
        if (!c.hidden) shown++;
      });
      none.hidden = shown > 0;
    };
    const fromHash = () => {
      const want = location.hash.slice(1);
      type = buttons().some(b => b.dataset.filter === want) ? want : 'all';
      apply();
    };
    chips.addEventListener('click', e => { const b = e.target.closest('[data-filter]'); if (!b) return; history.replaceState(null, '', '#' + b.dataset.filter); type = b.dataset.filter; apply(); });
    document.addEventListener('gml-catalog', fromHash);
    q.addEventListener('input', apply);
    addEventListener('hashchange', fromHash);
    fromHash();
  }

  // Copy the email address
  $$('[data-copy]').forEach(b => b.addEventListener('click', async () => {
    const label = b.textContent;
    try { await navigator.clipboard.writeText(EMAIL); b.textContent = 'Copied'; }
    catch (e) { b.textContent = EMAIL; }
    setTimeout(() => { b.textContent = label; }, 2500);
  }));

  // Contact form: there is no server, so it opens the visitor's email app with the message filled in
  const form = $('#contact-form');
  if (form) form.addEventListener('submit', e => {
    e.preventDefault();
    const f = new FormData(form);
    const body = f.get('message') + '\n\nFrom: ' + f.get('name');
    location.href = 'mailto:' + EMAIL +
      '?subject=' + encodeURIComponent(f.get('topic')) + '&body=' + encodeURIComponent(body);
    $('#form-status').textContent = 'Your email app should now be open with the message ready to send. If it isn\'t, write to ' + EMAIL + '.';
  });

  // Support page: clear saved scores
  const clear = $('#clear-scores');
  if (clear) clear.addEventListener('click', () => {
    try { Object.keys(localStorage).filter(k => k.startsWith('gml-best-')).forEach(k => localStorage.removeItem(k)); } catch (e) { /* storage blocked */ }
    clear.textContent = 'Scores cleared';
    clear.disabled = true;
  });

  // Published games from the database, player accounts, and visitor numbers. They do nothing until config.js is filled in.
  for (const name of ['config', 'catalog', 'countries', 'account', 'analytics']) {
    const s = document.createElement('script');
    s.src = root + 'assets/js/' + name + '.js'; s.async = false; // keeps them in this order
    document.head.append(s);
  }
})();
