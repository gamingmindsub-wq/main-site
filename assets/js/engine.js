/* Runs every game inside a large popup: wide on a computer, full screen on a phone.

   Opening a game: any link or button with  data-play="slug"  (or a .card with data-slug).
   Self-playing preview: an element with  data-demo="slug".

   A game file calls  GML.register('slug', { title, hint, create(api) })
   create() returns any of: start(), step(dt), draw(ctx), tap(x, y), move(x, y), key(k), dir('left'|'right'|'up'|'down'), poke() (a press without a swipe, for games with dir and no tap),
   up(x, y) (finger lifted), calm: true (no countdown)
   api gives it: stage, W, H, demo, held (directions and 'space' held down), fingers (where the screen is pressed),
   pad() and drawPad(ctx) (left, right and jump buttons for touch screens), score(n), add(n), over(text, title), sfx(name)
   W and H are the size of the playing area in game units. They follow the shape of the screen
   and are never smaller than 360 x 560.
   Games with draw() get a canvas; the others build their own HTML inside api.stage.

   The rest of the site can follow a game through the document event 'gml-game', with detail
   { type: 'open' | 'start' | 'pause' | 'resume' | 'over' | 'exit', slug, title, score, next }.
   GML.hidden(slug), when set, returns true for games that must not be offered as the next one.
   GML.source(slug), when set, returns the address of a game's script when it is not in the games folder.
   GML.store reads and writes scores and progress. account.js sets GML.keep and GML.ready to send them to the
   player's account and not to the browser. */
window.GML = (function () {
  'use strict';
  const BASE = document.currentScript.src.replace(/engine\.js.*$/, 'games/');
  const GAMES = [
    ['seabed-sprint', 'Seabed Sprint'], ['soup-wagon', 'Soup Wagon'], ['cloud-sheep', 'Cloud Sheep'], ['sneaky-castle', 'Sneaky Castle'], ['pizza-flip', 'Pizza Flip'],
    ['tea-cart-drift', 'Tea Cart Drift'], ['firefly-tunnel', 'Firefly Tunnel'], ['tipsy-cargo', 'Tipsy Cargo'], ['peckish-frog', 'Peckish Frog'], ['quilt-blocks', 'Quilt Blocks'], ['odd-little-riddles', 'Odd Little Riddles'], ['potion-pantry', 'Potion Pantry'], ['honeycomb-logic', 'Honeycomb Logic'], ['attic-tidy', 'Attic Tidy'],
    ['lantern-sort', 'Lantern Sort'], ['garden-mahjong', 'Snail Garden Mahjong'], ['moonlight-solitaire', 'Moonlight Solitaire'], ['nine-boards', 'Nine Boards'], ['fruit-splash', 'Fruit Splash'], ['sky-stack', 'Sky Stack'], ['wing-it', 'Wing It'], ['orbit-tap', 'Orbit Tap'], ['lane-rush', 'Lane Rush'],
    ['zig-zag-run', 'Zig Zag Run'], ['dash-hop', 'Dash Hop'], ['color-echo', 'Color Echo'], ['mole-bop', 'Mole Bop'],
    ['snack-snake', 'Snack Snake'], ['merge-2048', '2048'], ['memory-match', 'Memory Match'], ['tic-tac-toe', 'Tic-Tac-Toe'],
    ['brick-breaker', 'Brick Breaker'], ['minesweeper', 'Minesweeper'], ['four-in-a-row', 'Four in a Row'], ['sudoku', 'Sudoku'],
    ['night-market-dash', 'Night Market Dash'], ['beetle-derby', 'Beetle Derby'], ['moon-bowl-speedway', 'Moon Bowl Speedway'],
    ['yak-pass-delivery', 'Yak Pass Delivery'], ['rooftop-pedal', 'Rooftop Pedal'], ['paper-plane-prix', 'Paper Plane Prix'], ['mud-hippo-rally', 'Mud Hippo Rally'],
    ['lava-ledge', 'Lava Ledge'], ['signal-panic', 'Signal Panic'], ['snowball-citadel', 'Snowball Citadel'], ['pillow-fort-siege', 'Pillow Fort Siege'],
    ['jetpack-janitors', 'Jetpack Janitors'], ['balloon-brigade', 'Balloon Brigade'], ['spoon-knights', 'Spoon Knights'], ['noodle-boxers', 'Noodle Boxers'],
    ['shadow-puppets', 'Shadow Puppets'], ['goose-patrol', 'Goose Patrol'], ['weather-wizards', 'Weather Wizards'], ['umbrella-duel', 'Umbrella Duel'],
    ['canal-shove', 'Canal Shove'], ['hungry-pond', 'Hungry Pond'], ['moss-takeover', 'Moss Takeover'], ['teacup-rapids', 'Teacup Rapids'],
    ['burrow-town', 'Burrow Town'], ['island-quilt', 'Island Quilt'], ['ribbon-rumble', 'Ribbon Rumble'], ['glow-eels', 'Glow Eels'],
    ['sandcastle-kings', 'Sandcastle Kings'], ['beetle-brawl', 'Beetle Brawl'], ['marble-pilgrim', 'Marble Pilgrim'], ['stilt-walker', 'Stilt Walker'],
    ['candle-climb', 'Candle Climb'], ['laundry-line-leap', 'Laundry Line Leap'], ['vine-swinger', 'Vine Swinger'], ['museum-after-dark', 'Museum After Dark'],
    ['the-dusty-attic', 'The Dusty Attic'], ['last-mammoth', 'Last Mammoth'], ['slow-post', 'Slow Post'], ['bean-sprout', 'Bean Sprout'],
    ['comet-corner-shop', 'Comet Corner Shop'], ['treehouse-inn', 'Treehouse Inn'], ['cable-car-company', 'Cable Car Company'], ['ferry-captain', 'Ferry Captain'],
    ['tiny-harbor-town', 'Tiny Harbor Town'], ['burrow-makeover', 'Burrow Makeover'], ['soup-please', 'Soup Please'], ['clockwork-clinic', 'Clockwork Clinic'],
    ['balloon-depot', 'Balloon Depot'], ['fossil-diggers', 'Fossil Diggers'], ['two-line-touchdown', 'Two Line Touchdown'], ['rooftop-hoops', 'Rooftop Hoops'],
    ['courtyard-football', 'Courtyard Football'], ['penguin-penalties', 'Penguin Penalties'], ['wobble-cup', 'Wobble Cup'], ['midnight-billiards', 'Midnight Billiards'],
    ['curling-cats', 'Curling Cats'], ['kangaroo-court', 'Kangaroo Court'], ['pinfield', 'Pinfield'], ['snail-grand-prix', 'Snail Grand Prix'],
    ['pinata-pandemonium', 'Pinata Pandemonium'], ['number-caterpillar', 'Number Caterpillar'], ['woodpecker-works', 'Woodpecker Works'], ['nest-egg', 'Nest Egg'],
    ['candle-runes', 'Candle Runes'], ['chalk-garden', 'Chalk Garden'], ['jam-jar-match', 'Jam Jar Match'], ['sock-merge', 'Sock Merge'], ['magpie-run', 'Magpie Run'],
    ['orchard-worm', 'Orchard Worm'], ['scarecrow-style', 'Scarecrow Style'], ['moth-couture', 'Moth Couture'], ['swamp-spa', 'Swamp Spa'],
    ['lion-barber', 'Lion Barber'], ['dragon-claws', 'Dragon Claws'], ['lunchbox-maker', 'Lunchbox Maker'], ['cloud-bakery', 'Cloud Bakery'],
    ['class-hamster', 'Class Hamster'], ['pebble-village', 'Pebble Village'], ['glass-garden', 'Glass Garden']
  ];
  const defs = {}, loading = {}, TOUCH = matchMedia('(pointer: coarse)').matches;
  const store = {
    memo: new Map(), // what this page knows, when it is not kept in the browser
    get(k) { if (store.memo.has(k)) return store.memo.get(k); try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) {
      if (window.GML.keep && window.GML.keep(k, String(v))) return;
      try { localStorage.setItem(k, v); } catch (e) { /* storage blocked */ }
    }
  };
  const line = d => '<path d="' + d + '" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>';
  const icon = body => '<svg viewBox="0 0 24 24" aria-hidden="true">' + body + '</svg>';
  const SPEAKER = '<path d="M3 9v6h4l6 5V4L7 9z"/>';
  const ICON = {
    pause: icon('<rect x="4" y="3" width="6" height="18" rx="2"/><rect x="14" y="3" width="6" height="18" rx="2"/>'),
    on: icon(SPEAKER + line('M16 8a5 5 0 0 1 0 8M18.5 5a9 9 0 0 1 0 14')),
    off: icon(SPEAKER + line('M16.5 9.5l5 5M21.5 9.5l-5 5')),
    full: icon(line('M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5')),
    close: icon(line('M5 5l14 14M19 5L5 19'))
  };

  // Sound: short synth notes, no audio files
  let audio = null, muted = store.get('gml-muted') === '1';
  const NOTES = {
    tap: [[420, 0, .06]], good: [[620, 0, .08], [880, .07, .1]], perfect: [[700, 0, .07], [930, .06, .07], [1240, .12, .13]],
    bad: [[240, 0, .14], [150, .12, .24]], flip: [[520, 0, .05]], win: [[523, 0, .1], [659, .1, .1], [784, .2, .1], [1046, .3, .22]],
    p0: [[392, 0, .28]], p1: [[494, 0, .28]], p2: [[330, 0, .28]], p3: [[262, 0, .28]], p4: [[587, 0, .28]]
  };
  function sfx(name) {
    if (muted) return;
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      audio.resume();
      for (const [f, at, len] of NOTES[name]) {
        const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + at;
        o.type = 'triangle'; o.frequency.value = f;
        g.gain.setValueAtTime(.16, t); g.gain.exponentialRampToValueAtTime(.001, t + len);
        o.connect(g).connect(audio.destination); o.start(t); o.stop(t + len);
      }
    } catch (e) { /* no audio available */ }
  }

  // Each game's script is fetched the first time it is needed
  function load(slug) {
    if (defs[slug]) return Promise.resolve(defs[slug]);
    return loading[slug] = loading[slug] || new Promise((ok, fail) => {
      const s = document.createElement('script');
      s.src = (window.GML.source && window.GML.source(slug)) || BASE + slug + '.js';
      s.onload = () => { if (defs[slug]) return ok(defs[slug]); delete loading[slug]; fail(new Error(slug + ' did not register')); };
      s.onerror = () => { delete loading[slug]; fail(new Error('Could not load ' + slug)); };
      document.head.append(s);
    });
  }

  // Canvas that always fills its stage, plus the frame loop. Returns a stop function.
  function screen(stage, api, game, active) {
    const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
    canvas.setAttribute('aria-hidden', 'true');
    stage.prepend(canvas);
    let last = 0, raf = 0, ready = false;
    const fit = () => {
      const w = stage.clientWidth, h = stage.clientHeight;
      if (!w || !h) return;
      const k = Math.min(w / 360, h / 560), r = Math.min(devicePixelRatio || 1, 2);
      api.W = w / k; api.H = h / k;
      canvas.width = Math.round(w * r); canvas.height = Math.round(h * r);
      ctx.setTransform(k * r, 0, 0, k * r, 0, 0);
      if (ready) game.draw(ctx);
    };
    fit(); game.start(); ready = true; fit();
    const ro = new ResizeObserver(fit);
    ro.observe(stage);
    const frame = now => {
      const dt = Math.min((now - last) / 1000, .034); last = now;
      if (active()) { game.step(dt); game.draw(ctx); }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }

  let dialog = null, endGame = null, opener = null, pushed = false;
  const hidden = slug => !!(window.GML.hidden && window.GML.hidden(slug));

  // One play session inside the popup. Returns a function that ends it.
  function play(slug, def) {
    let at = GAMES.findIndex(g => g[0] === slug), next;
    for (let i = 0; i < GAMES.length; i++) { next = GAMES[at = (at + 1) % GAMES.length]; if (!hidden(next[0])) break; }
    dialog.setAttribute('aria-label', def.title);
    dialog.innerHTML =
      '<div class="arcade"><div class="hud"><strong>' + def.title + '</strong><span>Score<b>0</b></span><span>Best<b>0</b></span>' +
      '<button type="button" class="b-pause" aria-label="Pause">' + ICON.pause + '</button>' +
      '<button type="button" class="b-sound"></button>' +
      '<button type="button" class="b-full" aria-label="Full screen">' + ICON.full + '</button>' +
      '<button type="button" class="b-close" aria-label="Close game">' + ICON.close + '</button></div>' +
      '<div class="stage" tabindex="0" role="application" aria-label="' + def.title + ' game area. ' + def.hint + '">' +
      '<div class="over" hidden><strong></strong><p aria-live="polite"></p><div class="row">' +
      '<button type="button" class="btn b-go"></button><button type="button" class="btn light b-next">Try ' + next[1] + '</button></div></div></div></div>';
    const $ = s => dialog.querySelector(s);
    const arcade = $('.arcade'), stage = $('.stage'), over = $('.over'), go = $('.b-go'), nextBtn = $('.b-next');
    const heading = $('.over strong'), text = $('.over p'), [scoreEl, bestEl] = dialog.querySelectorAll('.hud b');
    const stop = new AbortController(), on = (el, type, fn) => el.addEventListener(type, fn, { signal: stop.signal });

    let state = 'ready', score = 0, best = +store.get('gml-best-' + slug) || 0, timer = 0;
    bestEl.textContent = best;

    const api = {
      stage, W: 360, H: 560, demo: false, held: new Set(), fingers: new Map(), touch: TOUCH,
      pad() {
        const p = { left: api.held.has('left'), right: api.held.has('right'), up: api.held.has('up') || api.held.has('space') };
        for (const { x, y } of api.fingers.values()) {
          if (y < api.H * .35) continue;
          if (x > api.W * .6) p.up = true; else if (x > 92) p.right = true; else p.left = true;
        }
        return p;
      },
      drawPad(c) {
        if (!TOUCH) return;
        const p = api.pad();
        for (const [x, on, turn] of [[50, p.left, Math.PI], [134, p.right, 0], [api.W - 56, p.up, -Math.PI / 2]]) {
          c.save(); c.translate(x, api.H - 52); c.fillStyle = on ? 'rgba(255,255,255,.75)' : 'rgba(255,255,255,.35)';
          c.beginPath(); c.arc(0, 0, 36, 0, 7); c.fill(); c.rotate(turn);
          c.fillStyle = '#1b122f'; c.beginPath(); c.moveTo(-9, -14); c.lineTo(15, 0); c.lineTo(-9, 14); c.closePath(); c.fill(); c.restore();
        }
      },
      sfx(name) { if (state !== 'closed') sfx(name); },
      score(n) { score = n; scoreEl.textContent = n; },
      add(n) { api.score(score + n); },
      over(message, title) {
        if (state !== 'run' && state !== 'pause') return;
        let say = message || 'You scored ' + score + '.';
        if (score > best) {
          best = score; bestEl.textContent = best; store.set('gml-best-' + slug, best); say += ' That is a new best!';
          document.dispatchEvent(new Event('gml-best'));
        }
        show('over', title || 'Game over', say, 'Play again');
        tell('over');
      }
    };
    const game = def.create(api);
    const tell = type => document.dispatchEvent(new CustomEvent('gml-game', { detail: { type, slug, title: def.title, score, next: next[0] } }));

    function show(to, title, say, label) {
      state = to; api.held.clear(); api.fingers.clear();
      stage.classList.remove('on');
      over.classList.remove('count');
      heading.textContent = title; text.textContent = say; go.textContent = label;
      over.hidden = false;
      // Short lock so a last frantic tap doesn't restart the game
      go.disabled = nextBtn.disabled = to === 'over';
      if (to === 'over') timer = setTimeout(() => { go.disabled = nextBtn.disabled = false; go.focus({ preventScroll: true }); }, 450);
      else go.focus({ preventScroll: true });
    }
    function resume() {
      if (state === 'pause') tell('resume');
      state = 'run'; over.hidden = true; stage.classList.add('on');
      stage.focus({ preventScroll: true });
    }
    function begin() {
      api.score(0); game.start(); tell('start');
      if (!game.draw || game.calm) return resume(); // puzzles need no countdown
      let n = 3;
      state = 'count'; over.hidden = false; over.classList.add('count');
      text.textContent = def.hint;
      stage.focus({ preventScroll: true });
      const tick = () => {
        if (!n) return resume();
        heading.textContent = n--;
        timer = setTimeout(tick, 600);
      };
      tick();
    }
    function pause() {
      if (state === 'count') clearTimeout(timer);
      else if (state !== 'run') return;
      show('pause', 'Paused', 'Your game is waiting.', 'Continue');
      tell('pause');
    }

    on(go, 'click', () => { state === 'pause' ? resume() : begin(); });
    on(nextBtn, 'click', () => open(next[0]));
    on($('.b-pause'), 'click', () => { state === 'pause' ? resume() : pause(); });
    on($('.b-close'), 'click', close);
    const soundBtn = $('.b-sound'), paintSound = () => {
      soundBtn.innerHTML = muted ? ICON.off : ICON.on;
      soundBtn.setAttribute('aria-label', muted ? 'Turn sound on' : 'Turn sound off');
    };
    on(soundBtn, 'click', () => { muted = !muted; store.set('gml-muted', muted ? '1' : '0'); paintSound(); });
    paintSound();
    const fullBtn = $('.b-full');
    fullBtn.hidden = !document.fullscreenEnabled;
    on(fullBtn, 'click', () => {
      const p = document.fullscreenElement ? document.exitFullscreen() : arcade.requestFullscreen();
      if (p) p.catch(() => {});
      if (state === 'run') stage.focus({ preventScroll: true });
    });
    on(window, 'blur', pause);
    on(document, 'visibilitychange', () => { if (document.hidden) pause(); });
    // Escape pauses first, then closes
    const escape = e => { e.preventDefault(); if (state === 'run' || state === 'count') pause(); else close(); };
    on(dialog, 'cancel', escape);
    on(dialog, 'keydown', e => { if (e.key === 'Escape') escape(e); }); // browsers may skip 'cancel', so catch the key too

    // Touch and mouse: a press is a tap, a drag is a direction
    let from = null, swiped = false;
    const spot = e => { const r = stage.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * api.W, y: (e.clientY - r.top) / r.height * api.H }; };
    on(stage, 'pointerdown', e => {
      if (state !== 'run') return;
      swiped = false; api.fingers.set(e.pointerId, spot(e));
      from = { x: e.clientX, y: e.clientY };
      if (game.tap) {
        const r = stage.getBoundingClientRect();
        game.tap((e.clientX - r.left) / r.width * api.W, (e.clientY - r.top) / r.height * api.H, true);
      }
    });
    on(window, 'pointermove', e => {
      if (api.fingers.has(e.pointerId)) api.fingers.set(e.pointerId, spot(e));
      if (state === 'run' && game.move) {
        const r = stage.getBoundingClientRect();
        game.move((e.clientX - r.left) / r.width * api.W, (e.clientY - r.top) / r.height * api.H);
      }
      if (!from || state !== 'run' || !game.dir || game.tap || game.noSwipe) return;
      const dx = e.clientX - from.x, dy = e.clientY - from.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 26) return;
      game.dir(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
      swiped = true;
      from = game.once ? null : { x: e.clientX, y: e.clientY };
    });
    for (const type of ['pointerup', 'pointercancel']) on(window, type, e => {
      if (type === 'pointerup' && from && !swiped && state === 'run' && game.poke) game.poke();
      if (state === 'run' && game.up && api.fingers.has(e.pointerId)) { const p = spot(e); game.up(p.x, p.y); }
      from = null; api.fingers.delete(e.pointerId);
    });

    // Keyboard
    const KEYS = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', a: 'left', d: 'right', w: 'up', s: 'down' };
    on(window, 'keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (key === 'p') { state === 'pause' ? resume() : pause(); return; }
      if (state !== 'run') return;
      if (key === ' ') api.held.add('space');
      if (KEYS[key]) api.held.add(KEYS[key]);
      if (game.key && !e.repeat) game.key(key);
      if (KEYS[key] && game.dir) { e.preventDefault(); game.dir(KEYS[key]); }
      else if ((key === ' ' || key === 'ArrowUp') && game.tap && !game.dir && e.target.tagName !== 'BUTTON') {
        e.preventDefault();
        if (!e.repeat) game.tap(api.W / 2, api.H / 2);
      }
    });

    on(window, 'keyup', e => { api.held.delete(e.key === ' ' ? 'space' : KEYS[e.key.length === 1 ? e.key.toLowerCase() : e.key]); });

    tell('open');
    const stopScreen = game.draw ? screen(stage, api, game, () => state === 'run') : null;
    begin();
    return () => {
      if (score > best) { store.set('gml-best-' + slug, score); document.dispatchEvent(new Event('gml-best')); } // closing a game keeps its score
      state = 'closed'; clearTimeout(timer); stop.abort(); if (stopScreen) stopScreen();
      tell('exit');
    };
  }

  async function open(slug) {
    let def;
    try { [def] = await Promise.all([load(slug), window.GML.ready]); } catch (e) { alert('This game could not be loaded. Check your connection and try again.'); return; }
    if (!dialog) {
      dialog = document.createElement('dialog');
      dialog.className = 'popup';
      document.body.append(dialog);
      dialog.addEventListener('close', () => { if (endGame) close(); });
    }
    if (endGame) endGame();
    if (!dialog.open) {
      opener = document.activeElement;
      dialog.showModal();
      // Lets the phone's back button close the game instead of leaving the page
      try { history.pushState({ gml: slug }, ''); pushed = true; } catch (e) { pushed = false; }
    }
    endGame = play(slug, def);
  }
  function shut() {
    if (!endGame) return;
    endGame(); endGame = null;
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    dialog.close(); dialog.innerHTML = '';
    if (opener) opener.focus({ preventScroll: true });
  }
  function close() {
    shut();
    if (pushed) { pushed = false; history.back(); }
  }
  addEventListener('popstate', () => { pushed = false; shut(); });

  // Links still work normally with ctrl-click, middle click or no JavaScript
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-play], .card[data-slug]');
    if (!el || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
    e.preventDefault();
    open(el.dataset.play || el.dataset.slug);
  });

  // Self-playing preview
  async function demo(el) {
    const def = await load(el.dataset.demo).catch(() => null);
    if (!def) return;
    let seen = true, game;
    const api = { stage: el, W: 360, H: 560, demo: true, held: new Set(), fingers: new Map(), touch: false, pad: () => ({}), drawPad() {}, sfx() {}, score() {}, add() {}, over() { game.start(); } };
    game = def.create(api);
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    new IntersectionObserver(list => { seen = list[0].isIntersecting; }).observe(el);
    screen(el, api, game, () => seen && !calm && !endGame);
  }
  document.addEventListener('DOMContentLoaded', () => document.querySelectorAll('[data-demo]').forEach(demo));

  // Lettering and buttons for games drawn on a canvas
  const ui = {
    text(c, s, x, y, size, color, align) { c.font = '400 ' + size + 'px "Lilita One", sans-serif'; c.fillStyle = color; c.textAlign = align || 'center'; c.textBaseline = 'middle'; c.fillText(s, x, y); },
    wrap(c, s, x, y, w, size, color) { c.font = '400 ' + size + 'px "Lilita One", sans-serif'; const lines = ['']; for (const t of s.split(' ')) { const n = lines.length - 1, q = lines[n] ? lines[n] + ' ' + t : t; if (c.measureText(q).width > w) lines.push(t); else lines[n] = q; } lines.forEach((l, i) => ui.text(c, l, x, y + (i - (lines.length - 1) / 2) * size * 1.2, size, color)); },
    box(c, x, y, w, h, r, f) { c.fillStyle = f; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); },
    btn(c, b, bg, fg) { ui.box(c, b.x, b.y + 3, b.w, b.h, 10, 'rgba(0,0,0,.25)'); ui.box(c, b.x, b.y, b.w, b.h, 10, bg || '#fff'); ui.text(c, b.t, b.x + b.w / 2, b.y + b.h / 2 + 1, b.s || 16, fg || '#1b122f'); },
    icon(c, s, x, y, size) { c.font = size + 'px "Segoe UI Emoji", "Apple Color Emoji", "Noto Color Emoji", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#000'; c.fillText(s, x, y + size * .06); },
    on(b, x, y) { return x >= b.x && y >= b.y && x <= b.x + b.w && y <= b.y + b.h; }
  };
  return { ui, store, register(slug, def) { defs[slug] = def; }, open };
})();
