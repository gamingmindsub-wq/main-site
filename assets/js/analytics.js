/* Google Analytics 4, loaded through Google Tag Manager. Listens to the engine's 'gml-game' event, so no game script knows about it.
   - Nothing is loaded or sent before the visitor says yes. A Global Privacy Control signal counts as no.
   - Never used for the kids' games, on their pages or anywhere else (children's privacy rules).
   - Only game facts are sent: no names, emails or typed text. Any failure here is ignored, never shown to a player.
   To watch events live in GA4 > Admin > DebugView, open the site with ?ga_debug=1 */
(() => {
  'use strict';
  const { ga4Id: ID, gtmId: BOX } = window.GML_CONFIG || {};
  if (!/^G-[A-Z0-9]+$/.test(ID || '')) return;
  const root = document.currentScript.src.replace(/assets\/js\/analytics\.js.*$/, '');
  // The shared game page learns its category from the database, so there this waits for it
  if (document.querySelector('main[data-game-page]') && !window.GML_CATALOG) document.addEventListener('gml-catalog', run, { once: true }); else run();

  function run() {
  const PAGES = { 'arcade-games': 'arcade', 'racing-car-games': 'racing', 'shooting-action-games': 'action', 'multiplayer-io-games': 'io', 'puzzle-brain-games': 'puzzle', 'adventure-platformer-games': 'adventure', 'simulation-management-games': 'sim', 'sports-games': 'sports', 'casual-clicker-games': 'casual', 'dress-up-creative-kids-games': 'kids' };
  const pageCategory = path => PAGES[(path || '').split('/').pop().replace('.html', '')] || '';
  const crumb = document.querySelector('.play .crumbs a:last-of-type'), poster = document.querySelector('.play [data-play]');
  if ((pageCategory(location.pathname) || (crumb && pageCategory(crumb.getAttribute('href')))) === 'kids') return;
  if (/\/(login|signup|account)(\.html)?$/.test(location.pathname)) return; // never on pages where people type an email address

  const KEY = 'gml-consent', gpc = navigator.globalPrivacyControl === true;
  const choice = () => { try { return localStorage.getItem(KEY); } catch (e) { return null; } };
  const debug = new URLSearchParams(location.search).has('ga_debug') ? { debug_mode: true } : {};
  let on = false, started = false;

  function start() {
    window['ga-disable-' + ID] = false; on = true;
    if (started) return;
    started = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
    // Only campaign labels are kept from the address, in case a link ever carries something personal
    const here = new URL(location.href), keep = new URLSearchParams([...here.searchParams].filter(([k]) => /^utm_[a-z]+$/.test(k))).toString();
    const config = { page_location: here.origin + here.pathname + (keep && '?' + keep), allow_google_signals: false, allow_ad_personalization_signals: false, ...debug };
    gtag('set', config); // comes first: the Tag Manager container sends its page_view as soon as it reads the next line
    gtag('js', new Date());
    gtag('config', ID, config); // sends page_view, once
    const s = document.createElement('script');
    s.async = true; s.src = 'https://www.googletagmanager.com/' + (BOX ? 'gtm.js?id=' + BOX : 'gtag/js?id=' + ID);
    document.head.append(s);
  }
  function stop() {
    on = false; window['ga-disable-' + ID] = true;
    const host = location.hostname.split('.');
    for (const c of document.cookie.split('; ')) {
      const name = c.split('=')[0];
      if (name === '_ga' || name.startsWith('_ga_')) for (let i = 0; i < host.length; i++) document.cookie = name + '=; Max-Age=0; path=/; domain=' + host.slice(i).join('.');
    }
  }

  // ---------- Events ----------

  const device = () => matchMedia('(pointer: coarse)').matches ? (Math.min(screen.width, screen.height) < 600 ? 'mobile' : 'tablet') : 'desktop';
  function facts(slug, title) {
    const g = window.GML_CATALOG && window.GML_CATALOG.get(slug), c = document.querySelector('.card[data-slug="' + slug + '"]');
    const category = g ? g.category : poster && poster.dataset.play === slug && crumb ? pageCategory(crumb.getAttribute('href')) : c ? c.dataset.type.split(' ')[0] : '';
    return { game_id: slug, game_name: g ? g.name : title || (c && c.querySelector('b').textContent) || slug, game_category: category || 'unknown', device_type: device() };
  }
  const skip = f => f.game_category === 'kids' || f.game_category === 'unknown'; // when unsure, send nothing
  const send = (name, f, more) => { try { if (on && !skip(f)) gtag('event', name, { ...f, ...more, ...debug }); } catch (e) { /* counting must never get in the way */ } };

  document.addEventListener('click', e => {
    const c = e.target.closest && e.target.closest('.card[data-slug]');
    if (c) send('game_card_click', facts(c.dataset.slug));
  }, true);

  let play = null; // the game that is open now
  const secs = ms => Math.round(ms / 1000);
  const settle = now => { if (play.since) { play.round += now - play.since; play.total += now - play.since; play.since = 0; } }; // time in pause is not counted
  document.addEventListener('gml-game', e => {
    const { type, slug, title, score } = e.detail, now = performance.now();
    if (type === 'open') {
      play = { f: { ...facts(slug, title), play_session_id: Math.random().toString(36).slice(2, 12) }, round: 0, total: 0, since: 0, score: 0 };
      return send('game_open', play.f);
    }
    if (!play) return;
    play.score = score;
    if (type === 'start') { settle(now); play.round = 0; play.since = now; send('game_start', play.f); }
    if (type === 'resume') { play.since = now; send('game_resume', play.f); }
    if (type === 'pause') { settle(now); send('game_pause', play.f, { duration_seconds: secs(play.round), score }); }
    if (type === 'over') { settle(now); send('game_over', play.f, { duration_seconds: secs(play.round), score }); }
    if (type === 'exit') { settle(now); send('game_exit', play.f, { duration_seconds: secs(play.total), score }); play = null; }
  });
  // Leaving the page in the middle of a game also counts as leaving the game
  addEventListener('pagehide', () => { if (play) { settle(performance.now()); send('game_exit', play.f, { duration_seconds: secs(play.total), score: play.score, transport_type: 'beacon' }); play = null; } });

  // ---------- Asking ----------

  function ask() {
    if (document.querySelector('.consent')) return;
    const box = document.createElement('section');
    box.className = 'consent'; box.setAttribute('aria-label', 'Cookies');
    box.innerHTML = '<p>Please enable cookies for a better experience. They help us see which games get played. <a>Read more</a></p><div class="row"><button type="button" class="btn">Enable cookies</button><button type="button" class="btn">No thanks</button></div>';
    box.querySelector('a').href = root + 'privacy.html';
    box.querySelectorAll('button').forEach((b, i) => b.addEventListener('click', () => {
      try { localStorage.setItem(KEY, i ? 'no' : 'yes'); } catch (e) { /* storage blocked: asked again on the next page */ }
      box.remove(); if (i) stop(); else start();
    }));
    document.body.append(box);
  }
  const legal = document.querySelector('.legal'), own = document.getElementById('choice');
  if (legal && !gpc) { const b = document.createElement('button'); b.type = 'button'; b.dataset.consent = ''; b.textContent = 'Cookie choice'; legal.append(b); }
  if (own && !gpc) own.hidden = false;
  document.addEventListener('click', e => { if (e.target.closest && e.target.closest('[data-consent]')) ask(); });

  if (gpc || choice() === 'no') return;
  if (choice() === 'yes') start(); else ask();
  }
})();
