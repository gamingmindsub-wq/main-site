/* Ferry Captain: steer passengers between island piers, read the harbor wind, dock gently, and upgrade your ferry! */
GML.register('ferry-captain', {
  title: 'Ferry Captain',
  hint: 'Left/right to steer, up for engine, down for reverse (or drag on touch). Stop gently inside the glowing yellow pier.',
  create(api) {
    // ---------- Shared theme: colours, shapes, text, FX, goals, choice cards ----------
    const K = GML.kit, TAU = Math.PI * 2, clamp = K.clamp, lerp = (a, b, k) => a + (b - a) * k;
    const tone = (hex, k) => { const n = parseInt(hex.slice(1), 16), to = k > 0 ? 255 : 0, m = Math.abs(k); return 'rgb(' + [n >> 16, n >> 8 & 255, n & 255].map(v => Math.round(v + (to - v) * m)).join(',') + ')'; };
    const grad = (c, x0, y0, x1, y1, ...cols) => { const g = c.createLinearGradient(x0, y0, x1, y1); cols.forEach((q, i) => g.addColorStop(i / (cols.length - 1), q)); return g; };
    const glow = (c, x, y, r, col, a = 1) => { const g = c.createRadialGradient(x, y, 0, x, y, r), n = parseInt(col.slice(1), 16), s = (n >> 16) + ',' + (n >> 8 & 255) + ',' + (n & 255); g.addColorStop(0, 'rgba(' + s + ',' + a + ')'); g.addColorStop(1, 'rgba(' + s + ',0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
    const rounded = (c, x, y, w, h, r) => { r = Math.max(0, Math.min(r, w / 2, h / 2)); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
    const box = (c, x, y, w, h, r, fill) => { rounded(c, x, y, w, h, r); c.fillStyle = fill; c.fill(); };
    const disc = (c, x, y, r, fill) => { c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU); c.fillStyle = fill; c.fill(); };
    const oval = (c, x, y, a, b, fill, turn = 0) => { c.beginPath(); c.ellipse(x, y, Math.max(0, a), Math.max(0, b), turn, 0, TAU); c.fillStyle = fill; c.fill(); };
    const poly = (c, pts, fill) => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.fillStyle = fill; c.fill(); };
    const line = (c, pts, w, col) => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.strokeStyle = col; c.stroke(); };
    const orb = (c, x, y, r, col) => { const g = c.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r); g.addColorStop(0, tone(col, .52)); g.addColorStop(.52, col); g.addColorStop(1, tone(col, -.28)); disc(c, x, y, r, g); };
    const star = (c, x, y, r, col, turn = 0) => poly(c, [...Array(10)].map((_, i) => { const a = i * Math.PI / 5 - Math.PI / 2 + turn, q = i % 2 ? r * .46 : r; return [x + Math.cos(a) * q, y + Math.sin(a) * q]; }), col);
    const slab = (c, x, y, w, h, r, col, deep = 4) => { box(c, x, y + deep, w, h, r, tone(col, -.35)); box(c, x, y, w, h, r, grad(c, x, y, x, y + h, tone(col, .22), col)); box(c, x + r * .5, y + 3, w - r, Math.min(h * .3, 13), 7, 'rgba(255,255,255,.2)'); };
    const txt = (c, s, x, y, size, col = '#fff', align = 'center', edge = null, max = 0) => {
      const font = q => '400 ' + q + 'px "Lilita One", "Arial Rounded MT Bold", sans-serif'; c.font = font(size);
      if (max) { const w = c.measureText(s).width; if (w > max) { size *= max / w; c.font = font(size); } }
      c.textAlign = align; c.textBaseline = 'middle'; if (edge) { c.lineJoin = 'round'; c.lineWidth = size * .24; c.strokeStyle = edge; c.strokeText(s, x, y + size * .05); } c.fillStyle = col; c.fillText(s, x, y);
    };
    const wrapTxt = (c, s, x, y, w, size, align) => { c.font = '400 ' + size + 'px "Lilita One", sans-serif'; let row = ''; const rows = []; for (const q of s.split(' ')) { if (c.measureText(row + ' ' + q).width > w && row) { rows.push(row); row = q; } else row += (row ? ' ' : '') + q; } rows.push(row); rows.forEach((r, i) => txt(c, r, x, y + i * size * 1.2, size, '#fff', align)); };
    const inside = (b, x, y) => x >= b.x && y >= b.y && x <= b.x + b.w && y <= b.y + b.h;
    const FX = {
      p: [], words: [], big: null, news: [], shake: 0,
      reset() { this.p = []; this.words = []; this.big = null; this.news = []; this.shake = 0; },
      burst(x, y, col, n = 12, v = 130) { for (let i = 0; i < n; i++) { const a = K.r(0, TAU), s = v * K.r(.3, 1); this.p.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 20, g: 110, r: K.r(2.5, 5), t: 0, all: K.r(.35, .75), col, k: 0 }); } },
      confetti(x, y, n = 36, v = 270) { for (let i = 0; i < n; i++) { const a = K.r(-2.8, -.34), s = v * K.r(.4, 1.1); this.p.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: 250, r: K.r(4, 8), t: 0, all: K.r(1, 1.8), col: K.pick(['#ffd43b', '#ff8fb8', '#74c0fc', '#69db7c', '#ffffff']), k: 1, a: K.r(0, 6), s: K.r(-9, 9) }); } },
      ring(x, y, col, r = 52) { this.p.push({ x, y, vx: 0, vy: 0, g: 0, r, t: 0, all: .45, col, k: 2 }); },
      say(x, y, s, col = '#fff', size = 21) { this.words.push({ x, y, s, col, size, t: 0 }); },
      shout(s, col = '#ffe066', time = 1.2) { this.big = { s, col, t: 0, all: time }; },
      tell(s) { this.news.push({ s, t: 0 }); },
      step(dt) {
        for (const p of this.p) { p.t += dt; p.vy += p.g * dt; if (p.k === 1) { p.vx *= 1 - dt * 1.4; p.vy *= 1 - dt * 1.4; p.a += p.s * dt; } p.x += p.vx * dt; p.y += p.vy * dt; }
        this.p = this.p.filter(p => p.t < p.all); if (this.p.length > 260) this.p.splice(0, this.p.length - 260);
        for (const w of this.words) w.t += dt; this.words = this.words.filter(w => w.t < 1.1); this.shake = Math.max(0, this.shake - dt * 24);
        if (this.big && (this.big.t += dt) > this.big.all) this.big = null; if (this.news[0] && (this.news[0].t += dt) > 2.4) this.news.shift();
      },
      jolt(c, t) { if (this.shake > 0) c.translate(Math.sin(t * 71) * this.shake, Math.cos(t * 83) * this.shake * .7); },
      draw(c) {
        for (const p of this.p) {
          const k = p.t / p.all; c.globalAlpha = 1 - k * k;
          if (p.k === 2) { c.beginPath(); c.arc(p.x, p.y, p.r * (1 - (1 - k) * (1 - k)), 0, TAU); c.lineWidth = 6 * (1 - k); c.strokeStyle = p.col; c.stroke(); }
          else if (p.k === 1) { c.save(); c.translate(p.x, p.y); c.rotate(p.a); c.scale(1, Math.cos(p.a * 2)); c.fillStyle = p.col; c.fillRect(-p.r / 2, -p.r / 2, p.r, p.r * 1.5); c.restore(); }
          else disc(c, p.x, p.y, p.r * (1 - k * .6), p.col);
        }
        for (const w of this.words) { c.globalAlpha = Math.min(1, (1.1 - w.t) * 3); const k = Math.min(1, w.t * 7); txt(c, w.s, clamp(w.x, 60, api.W - 60), w.y - w.t * 40, w.size * (k + Math.sin(k * 3.14) * .35), w.col, 'center', 'rgba(15,38,56,.85)'); }
        c.globalAlpha = 1;
        if (this.big) { const b = this.big, k = Math.min(1, b.t * 5), s = Math.min(40, api.W / 9.5) * (k + Math.sin(k * 3.14) * .4); c.globalAlpha = Math.min(1, (b.all - b.t) * 5); txt(c, b.s, api.W / 2, api.H * .28, s, b.col, 'center', 'rgba(15,38,56,.9)', api.W - 28); c.globalAlpha = 1; }
        if (this.news[0]) { const n = this.news[0], k = Math.min(1, n.t * 4, (2.4 - n.t) * 4), w = Math.min(api.W - 24, 330), x = api.W / 2, y = lerp(-56, 52, k); slab(c, x - w / 2, y, w, 38, 19, '#1f5f82'); star(c, x - w / 2 + 21, y + 19, 10, '#ffd43b', n.t * 2); txt(c, n.s, x + 12, y + 20, 16, '#fff', 'center', null, w - 54); }
      }
    };
    const goals = {
      open(id, list) { this.id = id; this.list = list; this.d = K.load(id, { goal: 0, best: 0 }) || {}; this.d.goal = this.d.goal || 0; this.d.best = this.d.best || 0; this.n = 0; },
      now() { const g = this.list[this.d.goal % this.list.length], x = 1 + Math.floor(this.d.goal / this.list.length); return { key: g[0], need: g[1] * x, s: g[2].replace('#', g[1] * x) }; },
      begin() { this.n = 0; FX.tell('Goal: ' + this.now().s); },
      hit(key, n = 1) { const g = this.now(); if (g.key !== key) return; this.n += n; if (this.n < g.need) return; this.d.goal++; this.n = 0; api.add(20); api.sfx('win'); FX.tell('Goal done! +20'); FX.confetti(api.W / 2, 110, 26); K.save(this.id, this.d); FX.tell('Next: ' + this.now().s); },
      best(v) { if (v > this.d.best) { this.d.best = v; K.save(this.id, this.d); } }
    };
    const deck = {
      on: false, open(head, list, pick) { this.on = true; this.head = head; this.list = list; this.pick = pick; this.t = 0; this.sel = -1; },
      spots() {
        const W = api.W, H = api.H, n = this.list.length, wide = W > H * 1.05, out = [];
        for (let i = 0; i < n; i++) {
          if (wide) { const w = Math.min(220, (W - 60) / n), h = Math.min(240, H - 190); out.push({ x: W / 2 + (i - n / 2) * w + 8, y: H / 2 - h / 2 + 22, w: w - 16, h }); }
          else { const h = Math.min(104, (H - 220) / n), w = Math.min(W - 32, 360); out.push({ x: (W - w) / 2, y: H / 2 - n * h / 2 + i * h + 16, w, h: h - 12 }); }
        }
        return out;
      },
      choose(i) { const q = this.list[i]; if (!q || this.t < .32) return; this.on = false; api.sfx('perfect'); FX.confetti(api.W / 2, api.H * .45, 30); this.pick(q); },
      tap(x, y) { const i = this.spots().findIndex(b => inside(b, x, y)); if (i >= 0) this.choose(i); },
      dir(d) { const n = this.list.length; this.sel = (this.sel + (d === 'left' || d === 'up' ? -1 : 1) + n * 2) % n; api.sfx('tap'); },
      key(k) { if (k >= '1' && k <= '3') this.choose(+k - 1); if (k === ' ' || k === 'Enter') this.choose(Math.max(0, this.sel)); },
      draw(c) {
        const W = api.W, H = api.H, B = this.spots(), wide = W > H * 1.05;
        c.fillStyle = 'rgba(14,34,52,' + Math.min(.78, this.t * 3) + ')'; c.fillRect(0, 0, W, H);
        txt(c, this.head, W / 2, B[0].y - 32, 28, '#ffe066', 'center', 'rgba(14,34,52,.92)', W - 24);
        this.list.forEach((q, i) => {
          const b = B[i], k = clamp(this.t * 5 - i * .5, 0, 1), y = b.y + (1 - k) * 55 + Math.sin(this.t * 2.4 + i) * 2;
          c.globalAlpha = k; if (this.sel === i) box(c, b.x - 5, y - 5, b.w + 10, b.h + 14, 22, '#ffd43b');
          slab(c, b.x, y, b.w, b.h, 18, q.col, 6);
          if (wide) { disc(c, b.x + b.w / 2, y + 64, 40, 'rgba(255,255,255,.26)'); q.icon(c, b.x + b.w / 2, y + 64, 26); txt(c, q.name, b.x + b.w / 2, y + 128, 21, '#fff', 'center', 'rgba(0,0,0,.28)', b.w - 16); wrapTxt(c, q.text, b.x + b.w / 2, y + 156, b.w - 24, 14.5, 'center'); }
          else { disc(c, b.x + 46, y + b.h / 2, 30, 'rgba(255,255,255,.26)'); q.icon(c, b.x + 46, y + b.h / 2, 20); txt(c, q.name, b.x + 90, y + 26, 20, '#fff', 'left', 'rgba(0,0,0,.28)', b.w - 104); wrapTxt(c, q.text, b.x + 90, y + 52, b.w - 104, 14, 'left'); }
          c.globalAlpha = 1;
        });
      }
    };

    const W = 1100, H = 760;
    const COLS = ['#ffd43b', '#4dabf7', '#59b36a', '#ff8fb8'];
    const D = [[150, 130, .6], [950, 150, 2.5], [930, 630, -2.4], [170, 620, -.6], [550, 90, 1.57]];
    const NAME = ['Fishmarket', 'Old Town', 'Lighthouse', 'Orchard', 'Station'];
    const UPGRADES = () => [
      { id: 'engine', name: 'Twin Propellers', text: 'Stronger thrust & faster braking', col: '#e5505a', icon: (c, x, y, s) => { star(c, x, y, s * .85, '#fff', t * 3); } },
      { id: 'rudder', name: 'Steady Rudder', text: 'Sharper turns & less wind drift', col: '#2b8a9e', icon: (c, x, y, s) => { disc(c, x, y, s * .72, '#fff'); disc(c, x, y, s * .32, '#2b8a9e'); } },
      { id: 'tour', name: 'Sun Deck', text: '+5 bonus points on every trip', col: '#d98a3c', icon: (c, x, y, s) => { orb(c, x, y, s * .72, '#ffd43b'); txt(c, '+5', x, y + 1, 16, '#6e470b'); } },
      { id: 'hull', name: 'Rubber Fenders', text: 'Restore 1 heart & tougher paint', col: '#2f9e6e', icon: (c, x, y, s) => { txt(c, '\u2665', x, y + 2, 28, '#ff6b8b'); } }
    ];
    let b, to, load, time, trips, t, wind, rocks, boats, wakes, puffs, hearts, m, safe, hold, skill;

    const view = () => {
      const z = Math.max(Math.min(api.W / W, api.H / H), Math.min(1, Math.min(api.W, api.H) / 470));
      const vw = api.W / z, vh = api.H / z;
      return [z, vw >= W ? (W - vw) / 2 : clamp(b.x - vw / 2, 0, W - vw), vh >= H ? (H - vh) / 2 : clamp(b.y - vh / 2, 0, H - vh)];
    };
    const scr = (x, y) => { const [z, a0, q0] = view(); return [(x - a0) * z, (y - q0) * z]; };

    const next = () => {
      const prev = to;
      do to = K.int(0, 4); while (to === prev);
      load = K.int(3, 6 + Math.min(12, trips));
      time = 35 + Math.hypot(D[to][0] - b.x, D[to][1] - b.y) / 16.5 - Math.min(19, trips * 1.15);
      const v = Math.min(17, trips * 2);
      wind = { a: K.r(0, TAU), v: trips < 2 ? 0 : v };
      hold = 0;
      if (trips === 2 || trips === 5 || trips === 9) {
        boats.push({ x: K.r(300, 800), y: K.r(250, 500), a: K.r(0, 6), c: K.pick(['#fff', '#ffd43b', '#ff8fa8']) });
      }
      FX.tell('Next pier: ' + NAME[to]);
    };

    return {
      get S() { return { b, to, D, rocks, boats, wind, trips }; },
      start() {
        b = { x: 300, y: 380, a: 0, v: 0, w: 0, dx: 0, dy: 0 };
        rocks = [[430, 300, 34], [690, 460, 38], [560, 610, 28], [330, 500, 24], [770, 250, 26]];
        boats = []; wakes = []; puffs = [];
        trips = 0; to = 3; hearts = 4; t = 0; m = {}; safe = 0;
        skill = { engine: 0, rudder: 0, tour: 0, hull: 0 };
        FX.reset(); deck.on = false;
        goals.open('ferry-captain', [['trip', 2, 'complete # trips'], ['soft', 1, 'dock gently # time'], ['pass', 15, 'carry # passengers']]);
        next(); goals.begin();
      },
      tap(x, y) { if (deck.on) deck.tap(x, y); },
      dir(d) { if (deck.on) deck.dir(d); },
      key(k) { if (deck.on) deck.key(k); },
      step(dt) {
        t += dt; FX.step(dt);
        if (deck.on) { deck.t += dt; return; }
        time -= dt; safe = Math.max(0, safe - dt);
        const h = api.held;
        let turn = (h.has('right') ? 1 : 0) - (h.has('left') ? 1 : 0);
        let push = (h.has('up') || h.has('space') ? 1 : 0) - (h.has('down') ? .65 : 0);
        if (api.fingers.size) {
          const s = K.stick(api, m), l = Math.hypot(s.x, s.y);
          if (l > .15) {
            const d = K.turn(b.a, Math.atan2(s.y, s.x));
            if (Math.abs(d) > 2.3) { push = -.65 * l; turn = 0; }
            else { turn = clamp(d * 1.8, -1, 1); push = l * Math.max(.15, Math.cos(d)); }
          }
        } else m.o = null;

        const thrust = 38 + skill.engine * 8;
        const steer = (1.12 + skill.rudder * .2) + Math.min(1, Math.abs(b.v) / 50);
        const windScale = Math.max(.4, 1 - skill.rudder * .18);
        b.v += push * thrust * dt;
        b.v *= 1 - (.3 + skill.engine * .04) * dt;
        b.w += turn * steer * dt;
        b.w *= 1 - 1.8 * dt;
        b.a += b.w * dt;
        b.dx += (Math.cos(wind.a) * wind.v * windScale - b.dx) * dt * .5;
        b.dy += (Math.sin(wind.a) * wind.v * windScale - b.dy) * dt * .5;
        b.x += (Math.cos(b.a) * b.v + b.dx) * dt;
        b.y += (Math.sin(b.a) * b.v + b.dy) * dt;

        if (b.x < 52 || b.x > W - 52 || b.y < 52 || b.y > H - 52) {
          b.x = clamp(b.x, 52, W - 52); b.y = clamp(b.y, 52, H - 52);
          b.v *= 1 - 2 * dt;
        }

        // Water wake & funnel steam puffs
        if (Math.abs(b.v) > 8 && Math.random() < dt * 16) {
          wakes.push({ x: b.x - Math.cos(b.a) * 34, y: b.y - Math.sin(b.a) * 34, r: 6, t: 0 });
        }
        if (push > .1 && Math.random() < dt * 10) {
          puffs.push({ x: b.x - Math.cos(b.a) * 10, y: b.y - Math.sin(b.a) * 10, r: 4, t: 0 });
        }
        for (const w of wakes) { w.t += dt; w.r += dt * 18; }
        wakes = wakes.filter(w => w.t < .9);
        for (const pf of puffs) { pf.t += dt; pf.r += dt * 11; pf.y -= dt * 14; }
        puffs = puffs.filter(pf => pf.t < .75);

        for (const o of boats) {
          o.a += Math.sin(t * .4 + o.x) * .3 * dt;
          o.x += Math.cos(o.a) * 26 * dt; o.y += Math.sin(o.a) * 26 * dt;
          if (o.x < 230 || o.x > W - 230 || o.y < 200 || o.y > H - 200) o.a = Math.atan2(H / 2 - o.y, W / 2 - o.x) + K.r(-.4, .4);
        }

        const bumpLim = 13 + skill.hull * 3;
        for (const o of [...rocks.map(r => ({ x: r[0], y: r[1], r: r[2] })), ...boats.map(q => ({ x: q.x, y: q.y, r: 16 }))]) {
          for (const k of [-22, 0, 22]) {
            const x = b.x + Math.cos(b.a) * k, y = b.y + Math.sin(b.a) * k, dx = x - o.x, dy = y - o.y, d = Math.hypot(dx, dy) || 1;
            if (d < o.r + 15) {
              b.x += dx / d * (o.r + 15 - d); b.y += dy / d * (o.r + 15 - d);
              if (Math.abs(b.v) > bumpLim && !safe) {
                hearts--; safe = 2; FX.shake = 7; api.sfx('bad');
                FX.say(...scr(b.x, b.y - 24), 'Clang! Watch the rocks', '#ffb3b3', 20);
              }
              b.v *= -.35;
              if (hearts <= 0) return api.over('The ferry needs a repair yard. You completed ' + trips + (trips === 1 ? ' trip.' : ' trips.'));
            }
          }
        }

        const [x, y] = D[to], d = Math.hypot(b.x - x, b.y - y), sp = Math.hypot(Math.cos(b.a) * b.v + b.dx, Math.sin(b.a) * b.v + b.dy);
        if (d < 48 && sp < 22 + wind.v) {
          hold += dt;
          if (hold > .88) {
            const soft = sp < 10 + wind.v;
            const p = load + Math.max(0, Math.round(time / 4)) + (soft ? 5 : 0) + skill.tour * 5;
            trips++; api.add(p); api.sfx('win');
            goals.hit('trip'); goals.hit('pass', load); if (soft) goals.hit('soft'); goals.best(trips);
            const [sx, sy] = scr(x, y);
            FX.confetti(sx, sy, soft ? 36 : 22, 240);
            FX.shout((soft ? 'Gentle Dock! +' : 'Docked! +') + p, '#ffe066', 1.4);
            if (trips % 3 === 0) {
              deck.open('Harbor Upgrade!', K.shuffle(UPGRADES()).slice(0, 3), q => {
                skill[q.id]++;
                if (q.id === 'hull') hearts = Math.min(4, hearts + 1);
                next();
              });
            } else {
              next();
            }
          }
        } else hold = Math.max(0, hold - dt);

        if (time <= 0) {
          hearts--; FX.shake = 6; api.sfx('bad');
          if (hearts <= 0) return api.over('Passengers took the bridge instead. You completed ' + trips + (trips === 1 ? ' trip.' : ' trips.'));
          FX.shout('Too late! Next pier', '#ffb3b3', 1.3);
          next();
        }
      },
      draw(c) {
        const [z, cx, cy] = view(), aw = api.W, ah = api.H;
        c.fillStyle = grad(c, 0, 0, 0, ah, '#2a85ad', '#1d698f'); c.fillRect(0, 0, aw, ah);
        c.save(); FX.jolt(c, t); c.scale(z, z); c.translate(-cx, -cy);

        // Sparkling harbor waves
        for (let i = 0; i < 72; i++) {
          const x = (i * 173 + t * 8) % (W + 80) - 40, y = (i * 97) % H;
          line(c, [[x, y], [x + 9, y - 4], [x + 18, y]], 2.4, 'rgba(255,255,255,.22)');
        }

        //Wake rings
        for (const w of wakes) {
          c.globalAlpha = (1 - w.t / .9) * .45;
          c.strokeStyle = '#fff'; c.lineWidth = 2;
          c.beginPath(); c.arc(w.x, w.y, w.r, 0, TAU); c.stroke();
        }
        c.globalAlpha = 1;

        // Green island shoreline & sandy beach rim
        c.fillStyle = '#e8d29d';
        for (const [a0, q0, w0, h0] of [[-300, -300, W + 600, 346], [-300, H - 46, W + 600, 346], [-300, -300, 346, H + 600], [W - 46, -300, 346, H + 600]]) c.fillRect(a0, q0, w0, h0);
        c.fillStyle = '#7cbd6a';
        for (const [a0, q0, w0, h0] of [[-300, -300, W + 600, 338], [-300, H - 38, W + 600, 338], [-300, -300, 338, H + 600], [W - 38, -300, 338, H + 600]]) c.fillRect(a0, q0, w0, h0);
        for (let i = 0; i < 28; i++) {
          const e = i % 4, x = e < 2 ? (i * 47) % W : e === 2 ? 18 : W - 18, y = e === 0 ? 14 : e === 1 ? H - 12 : (i * 61) % H;
          orb(c, x, y, 17, i % 3 ? '#559954' : '#72b368');
        }

        // Striped Lighthouse with rotating beam at Pier 2
        const lx = 975, ly = 675;
        c.save(); c.translate(lx, ly); c.rotate(t * .7);
        poly(c, [[0, 0], [190, -36], [190, 36]], 'rgba(255,244,170,.16)');
        c.restore();
        disc(c, lx, ly, 16, '#fff'); disc(c, lx, ly, 11, '#e5505a'); disc(c, lx, ly, 5, '#ffe066');

        // Piers & waiting passengers
        D.forEach(([x, y, a0], i) => {
          const on = i === to;
          if (on) glow(c, x, y, 72, '#ffe066', .32 + Math.sin(t * 5) * .12);
          c.save(); c.translate(x, y); c.rotate(a0);
          box(c, -128, -13, 92, 26, 5, '#9c6b43');
          for (let k = 0; k < 6; k++) line(c, [[-122 + k * 15, -13], [-122 + k * 15, 13]], 2, '#6e4729');
          if (on) {
            for (let p0 = 0; p0 < Math.min(6, load); p0++) {
              const bob = Math.sin(t * 8 + p0) * 2;
              disc(c, -110 + p0 * 11, -5 + (p0 % 2) * 10 + bob, 4.2, COLS[p0 % 4]);
            }
          }
          c.strokeStyle = on ? '#ffe066' : 'rgba(255,255,255,.35)';
          c.lineWidth = on ? 5 : 3;
          c.setLineDash([12, 9]);
          rounded(c, -44, -27, 88, 54, 16); c.stroke();
          c.setLineDash([]);
          if (on && hold > 0) box(c, -44, -27, 88 * Math.min(1, hold / .88), 54, 14, 'rgba(255,224,102,.4)');
          c.restore();
          const nx = x - Math.cos(a0) * 102, ny = y - Math.sin(a0) * 102;
          slab(c, nx - 48, ny - 13, 96, 25, 10, on ? '#f59f00' : '#4a6478', 2);
          txt(c, NAME[i], nx, ny, 13, '#fff');
        });

        // Harbor rocks & sailboats
        for (const [x, y, r] of rocks) {
          disc(c, x, y + 4, r + 6, 'rgba(255,255,255,.32)');
          orb(c, x, y, r, '#7b8591');
        }
        for (const o of boats) {
          c.save(); c.translate(o.x, o.y); c.rotate(o.a);
          oval(c, 0, 2, 21, 10, 'rgba(0,0,0,.22)');
          oval(c, 0, 0, 20, 9, '#a8683c');
          poly(c, [[-4, -2], [13, -2], [-4, -23]], o.c);
          c.restore();
        }

        // Ferry boat
        if (!(safe && Math.floor(safe * 9) % 2)) {
          c.save(); c.translate(b.x, b.y); c.rotate(b.a);
          poly(c, [[-40, -18], [22, -18], [43, 0], [22, 18], [-40, 18]], 'rgba(10,30,45,.32)');
          poly(c, [[-40, -20], [22, -20], [42, 0], [22, 20], [-40, 20]], '#1f4963');
          poly(c, [[-36, -16], [20, -16], [35, 0], [20, 16], [-36, 16]], '#fff8eb');
          slab(c, -26, -11, 34, 22, 5, '#e5505a', 2);
          box(c, 9, -9, 10, 18, 3, '#99e9f2');
          disc(c, -8, 0, 5, '#343a40');
          for (let i = 0; i < Math.min(8, load); i++) disc(c, -32 + (i % 2) * 5, -12 + Math.floor(i / 2) * 8, 3.2, COLS[i % 4]);
          c.restore();
        }
        for (const pf of puffs) {
          c.globalAlpha = (1 - pf.t / .75) * .65;
          disc(c, pf.x, pf.y, pf.r, '#ffffff');
        }
        c.globalAlpha = 1;
        c.restore();

        // Off-screen target pointer arrow
        const [dx, dy] = scr(D[to][0], D[to][1]);
        if (dx < 24 || dx > aw - 24 || dy < 54 || dy > ah - 24) {
          const px = clamp(dx, 32, aw - 32), py = clamp(dy, 74, ah - 32), ang = Math.atan2(dy - py, dx - px);
          c.save(); c.translate(px, py); c.rotate(ang);
          glow(c, 0, 0, 26, '#ffe066', .5);
          poly(c, [[18, 0], [-10, -12], [-10, 12]], '#ffe066');
          c.restore();
        }

        // Top Glossy 3D HUD
        K.hearts(c, hearts, 4);
        slab(c, aw / 2 - 110, 6, 220, 34, 17, time < 8 ? '#c92a2a' : '#1f5f82', 4);
        txt(c, NAME[to] + '  ' + Math.max(0, Math.ceil(time)) + 's', aw / 2, 24, 16, '#fff', 'center', 'rgba(10,25,40,.55)');

        if (wind.v) {
          slab(c, aw - 76, 6, 66, 36, 14, '#2b6a8a', 3);
          c.save(); c.translate(aw - 54, 24); c.rotate(wind.a);
          line(c, [[-9, 0], [8, 0]], 3.2, '#ffe066');
          poly(c, [[12, 0], [4, -6], [4, 6]], '#ffe066');
          c.restore();
          txt(c, 'W', aw - 24, 25, 13, '#d8f3ff');
        }

        FX.draw(c); if (deck.on) deck.draw(c); else K.drawStick(c, m);
      }
    };
  }
});
