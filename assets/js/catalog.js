/* Keeps the pages in step with the game database (Supabase).
   The pages are complete without it: every card is already in the HTML. This file takes away games that are not
   published, adds new ones and updates names, pictures and text. If the database cannot be reached, the last list
   this browser saw is used, and without one the page simply stays as it was built. */
(() => {
  'use strict';
  const C = window.GML_CONFIG || {};
  if (!C.supabaseUrl || !C.supabaseKey || !window.GML) return;
  const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const root = document.currentScript.src.replace(/assets\/js\/catalog\.js.*$/, ''), file = location.pathname.split('/').pop() || 'index.html';
  const STORE = 'gml-catalog', FRESH = 60000; // a list younger than a minute is not asked for again
  const PICTURE = /^(assets\/img\/[a-z0-9-]+\.(jpe?g|png|webp|svg)|https?:\/\/[a-z0-9.:-]+\/storage\/v1\/object\/public\/game-thumbnails\/[a-z0-9-]+\.(jpg|png|webp))$/;
  const LIST = 'name,card_label,thumbnail_url,category,second_category,game_url,script_path,preview_url,is_featured,sort_order';

  const ask = async path => {
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), 6000);
    try {
      const r = await fetch(C.supabaseUrl + '/rest/v1/' + path, { headers: { apikey: C.supabaseKey }, signal: stop.signal });
      if (!r.ok) throw new Error('Database answered ' + r.status);
      return await r.json();
    } finally { clearTimeout(t); }
  };
  // The engine knows a game by its script name, so that is its key here as well.
  // Scripts uploaded in the dashboard are named key.version.js and only accepted from our own storage.
  const UPLOADS = C.supabaseUrl + '/storage/v1/object/public/game-scripts/', uploaded = path => path.startsWith(UPLOADS) && /^[a-z0-9-]+\.[0-9a-f]{8}\.js$/.test(path.slice(UPLOADS.length));
  const keyOf = g => g.script_path.split('/').pop().split('.')[0];
  const good = g => g && typeof g.name === 'string' && /^games\/[a-z0-9-]+\.html$/.test(g.game_url) && (/^assets\/js\/games\/[a-z0-9-]+\.js$/.test(g.script_path) || uploaded(g.script_path)) && PICTURE.test(g.thumbnail_url);
  // Preview clips are kept in the storage of our own project, and managed in the dashboard
  const CLIPS = C.supabaseUrl + '/storage/v1/object/public/game-previews/', clipOf = g => g.preview_url && g.preview_url.startsWith(CLIPS) && /^[a-z0-9-]+\.[0-9a-f]{8}\.(mp4|webm)$/.test(g.preview_url.slice(CLIPS.length)) ? g.preview_url : 'no';
  const full = path => /^https?:/.test(path) ? path : root + path;
  const put = (el, text) => { if (el && el.textContent !== text) el.textContent = text; };
  const attr = (el, name, value) => { if (el && el.getAttribute(name) !== value) el.setAttribute(name, value); };

  // ---------- Lists of games ----------

  // What each list on this page is for, and the cards it was built with
  const grids = $$('main .cards').map(el => {
    const box = el.closest('section'), more = $('a.more', box);
    const kind = $('#q') ? 'all' : box.classList.contains('strip') ? 'strip' : $('h2.sr', box) ? 'category' : file === 'index.html' ? 'featured' : 'related';
    return { el, box, kind: el.closest('[data-game-page]') ? 'none' : kind, page: kind === 'strip' ? more.getAttribute('href') : file, cards: new Map($$('.card[data-slug]', el).map((c, i) => [c.dataset.slug, { c, i }])) };
  });

  function card(g, key, old) {
    let c = old && old.c;
    if (!c) {
      c = document.createElement('a'); c.className = 'card'; c.dataset.slug = key;
      c.innerHTML = '<span class="art"><img alt="" width="400" height="300" loading="lazy"><span class="tag">Play</span></span><b></b><small></small>';
    }
    attr(c, 'data-clip', clipOf(g));
    const img = $('.art img', c), pic = full(g.thumbnail_url);
    if (img && img.src !== pic) img.src = pic;
    if (c.href !== root + g.game_url) c.href = root + g.game_url;
    attr(c, 'data-type', [g.category, g.second_category].filter(Boolean).join(' '));
    put($('b', c), g.name);
    c.dataset.words = g.card_label + ' ' + g.group; // for the search box, also when the card shows a best score
    if (!$('small', c).textContent.startsWith('Your best')) put($('small', c), g.card_label || g.group);
    return c;
  }

  function lists(map, cats) {
    for (const grid of grids) {
      if (grid.kind === 'none') continue; // filled by fillPage
      const cat = cats.find(c => c.page_url === grid.page);
      if ((grid.kind === 'strip' || grid.kind === 'category') && !cat) continue;
      const wanted = ([key, g]) => grid.kind === 'all' || (grid.kind === 'related' ? grid.cards.has(key) : grid.kind === 'featured' ? g.is_featured : g.category === cat.slug || g.second_category === cat.slug);
      const place = key => grid.cards.has(key) ? grid.cards.get(key).i : 1e6;
      let show = [...map].filter(wanted).sort(([a, x], [b, y]) => (grid.kind === 'related' ? 0 : x.sort_order - y.sort_order) || place(a) - place(b) || x.name.localeCompare(y.name));
      const more = grid.kind === 'strip' && $('a.more', grid.box);
      if (more && /^See all \d+ /.test(more.firstChild.data)) more.firstChild.data = 'See all ' + show.length + ' ';
      if (grid.kind === 'strip') show = show.slice(0, 6);
      const cards = show.map(([key, g]) => card(g, key, grid.cards.get(key)));
      const now = [...grid.el.children];
      if (cards.length !== now.length || cards.some((c, i) => c !== now[i])) grid.el.replaceChildren(...cards);
      if (grid.kind !== 'all' && grid.kind !== 'category') grid.box.hidden = !cards.length;
    }
    // The number of games, where the page mentions it
    for (const el of $$('main a.more, main .lead')) { const t = el.firstChild; if (t && t.nodeType === 3) { const s = t.data.replace(/^(All )?\d+ games\b/, (m, all) => (all || '') + map.size + ' games'); if (s !== t.data) t.data = s; } }
  }

  function categories(cats) {
    const chips = $('.chips');
    for (const c of cats) {
      if (chips) {
        let b = $$('[data-filter]', chips).find(x => x.dataset.filter === c.slug);
        if (!b) { b = document.createElement('button'); b.type = 'button'; b.dataset.filter = c.slug; b.setAttribute('aria-pressed', 'false'); chips.append(b); }
        put(b, c.short_name);
      }
      if (!c.page_url) continue;
      for (const a of $$('.drop a, .crumbs a')) if (a.getAttribute('href').split('/').pop() === c.page_url && a.lastChild.nodeType === 3 && a.lastChild.data !== c.name) a.lastChild.data = c.name;
      for (const g of grids) if (g.kind === 'strip' && g.page === c.page_url) { put($('h2', g.box), c.name); put($('.more .sr', g.box), c.name); }
      if (file === c.page_url) put($('main h1'), c.name);
    }
  }

  // ---------- Game page and home page ----------

  // game.html is the page of every game that has no page file of its own. It finds its game by the address.
  const blank = $('main[data-game-page]'), poster = $('.play .poster');
  let pageKey = poster && poster.dataset.play;
  function gone() {
    if ($('.gone')) return;
    const main = $('main'), box = document.createElement('section'), robots = $('meta[name="robots"]');
    box.className = 'band gone';
    box.innerHTML = '<div class="wrap"><h1>This game is not available right now</h1><p class="lead">It has been taken off the site for the moment. There are plenty of others to play.</p><a class="btn">See all games</a></div>';
    $('a', box).href = root + 'games.html';
    // The rest is put away, not deleted, so a game that comes back shows up again
    [...main.children].forEach(el => { el.dataset.was = el.hidden ? 'hidden' : ''; el.hidden = true; el.style.display = 'none'; });
    main.prepend(box);
    if (robots) { robots.dataset.was = robots.content; robots.content = 'noindex'; }
  }
  function back() {
    const box = $('.gone'), robots = $('meta[name="robots"]');
    if (!box) return;
    box.remove();
    $$('main > [data-was]').forEach(el => { el.hidden = el.dataset.was === 'hidden'; el.style.removeProperty('display'); delete el.dataset.was; });
    if (robots && robots.dataset.was) robots.content = robots.dataset.was;
  }
  function fillPage(map, cats) {
    const found = [...map].find(([, g]) => g.game_url === 'games/' + file.replace(/(\.html)?$/, '.html'));
    if (!found) return gone();
    const [key, g] = found, cat = cats.find(c => c.slug === g.category), link = $('.crumbs a:last-of-type'), at = 'https://www.gamingmindlabs.com/' + g.game_url;
    pageKey = key; poster.dataset.play = key;
    link.href = root + (cat && cat.page_url || 'games.html#' + g.category); put(link, g.group);
    for (const [s, a] of [['link[rel="canonical"]', 'href'], ['meta[property="og:url"]', 'content']]) attr($(s), a, at);
    if (document.title.startsWith('Free online game')) document.title = g.name + ' | Gaming Mind Labs';
    const near = $('.cards', blank), same = [...map].filter(([k, x]) => k !== key && x.category === g.category);
    near.replaceChildren(...(same.length ? same : [...map].filter(([k]) => k !== key)).slice(0, 5).map(([k, x]) => card(x, k)));
  }
  function gamePage(map, cats) {
    if (blank) fillPage(map, cats);
    if (!pageKey) return;
    const g = map.get(pageKey);
    if (!g) return gone();
    back();
    put($('.play h1'), g.name);
    const img = $('img', poster), pic = full(g.thumbnail_url);
    if (img.src !== pic) img.src = pic;
    attr(poster, 'aria-label', 'Play ' + g.name);
    const v = $('video.clip'), clip = clipOf(g);
    if (v) {
      v.closest('section').hidden = clip === 'no'; put($('h2', v.closest('section')), 'See ' + g.name + ' in action'); attr(v, 'aria-label', 'Short video of ' + g.name + ' being played');
      if (v.poster !== pic) v.poster = pic;
      if (clip === 'no') v.removeAttribute('src'); else attr(v, 'src', clip);
    }
  }
  async function gameText() {
    if (!pageKey || !window.GML_CATALOG.has(pageKey)) return;
    const [g] = await ask('games?select=description,seo_title,seo_description&script_path=eq.' + encodeURIComponent(window.GML_CATALOG.get(pageKey).script_path));
    if (!g) return;
    if (g.description) put($('.play .lead'), g.description);
    if (g.seo_title) { if (document.title !== g.seo_title) document.title = g.seo_title; attr($('meta[property="og:title"]'), 'content', g.seo_title); }
    if (g.seo_description) for (const s of ['meta[name="description"]', 'meta[property="og:description"]']) attr($(s), 'content', g.seo_description);
  }
  // The game playing itself on the home page gives its place to another one when it is not published
  function hero(map) {
    const el = $('.screen[data-play]');
    if (!el || map.has(el.dataset.play)) return;
    const [key, g] = [...map].find(([, x]) => x.is_featured) || [...map][0];
    el.dataset.play = key;
    const img = document.createElement('img'), b = document.createElement('button');
    img.src = full(g.thumbnail_url); img.alt = ''; b.type = 'button'; b.className = 'btn'; b.textContent = 'Play ' + g.name;
    el.replaceChildren(img, b);
  }

  // ---------- Putting it together ----------

  function apply({ games, cats }) {
    const name = Object.fromEntries(cats.map(c => [c.slug, c.name]));
    const map = new Map(games.filter(good).map(g => [keyOf(g), { ...g, card_label: g.card_label || '', group: name[g.category] || '' }]));
    if (!map.size) throw new Error('The database has no published games'); // more likely a setup mistake than an empty site
    window.GML_CATALOG = map;
    GML.hidden = key => !map.has(key);
    GML.source = key => { const g = map.get(key); return g && uploaded(g.script_path) ? g.script_path : ''; };
    categories(cats); lists(map, cats); gamePage(map, cats); hero(map);
    document.dispatchEvent(new Event('gml-best')); // new cards get their best score too
    document.dispatchEvent(new Event('gml-catalog'));
  }
  // A game shown under its current name, also inside the popup
  document.addEventListener('gml-game', e => {
    const map = window.GML_CATALOG, { type, slug, next } = e.detail;
    if (type !== 'open' || !map) return;
    if (map.has(slug)) put($('.popup .hud strong'), map.get(slug).name);
    if (map.has(next)) put($('.popup .b-next'), 'Try ' + map.get(next).name);
  });

  (async () => {
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(STORE)); if (saved && saved.from !== C.supabaseUrl) saved = null; if (saved) apply(saved); } catch (e) { saved = null; }
    try {
      if (!saved || !(Math.abs(Date.now() - saved.at) < FRESH)) {
        const [games, cats] = await Promise.all([ask('games?select=' + LIST + '&order=sort_order,name'), ask('categories?select=slug,name,short_name,page_url&order=sort_order,name')]);
        apply({ games, cats });
        try { localStorage.setItem(STORE, JSON.stringify({ from: C.supabaseUrl, at: Date.now(), games, cats })); } catch (e) { /* storage blocked */ }
      }
      await gameText();
    } catch (e) { console.warn('Game list not updated:', e.message); }
  })();
})();
