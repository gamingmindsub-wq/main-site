/* Fossil Diggers: tap soil layers & golden amber veins to unearth dinosaur skeletons for your museum. */
GML.register('fossil-diggers', {
  title: 'Fossil Diggers',
  hint: 'Tap the dig site (or glow-amber spots for 3x crits!) to unearth bones. Buy upgrades to dig deeper.',
  create(api) {
    // ---------- Shared theme: colours, shapes, text, FX, goals ----------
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
    const inside = (b, x, y) => x >= b.x && y >= b.y && x <= b.x + b.w && y <= b.y + b.h;
    const FX = {
      p: [], words: [], big: null, news: [], shake: 0,
      reset() { this.p = []; this.words = []; this.big = null; this.news = []; this.shake = 0; },
      burst(x, y, col, n = 14, v = 160) { for (let i = 0; i < n; i++) { const a = K.r(0, TAU), s = v * K.r(.3, 1); this.p.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, g: 260, r: K.r(2.5, 5.5), t: 0, all: K.r(.35, .75), col, k: 0 }); } },
      confetti(x, y, n = 38, v = 290) { for (let i = 0; i < n; i++) { const a = K.r(-2.8, -.34), s = v * K.r(.4, 1.1); this.p.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: 290, r: K.r(4, 8), t: 0, all: K.r(1, 1.8), col: K.pick(['#ffd43b', '#ff8fb8', '#74c0fc', '#69db7c', '#b197fc', '#ffffff']), k: 1, a: K.r(0, 6), s: K.r(-9, 9) }); } },
      ring(x, y, col, r = 52) { this.p.push({ x, y, vx: 0, vy: 0, g: 0, r, t: 0, all: .42, col, k: 2 }); },
      say(x, y, s, col = '#fff', size = 20) { this.words.push({ x, y, s, col, size, t: 0 }); },
      shout(s, col = '#ffe066', time = 1.3) { this.big = { s, col, t: 0, all: time }; },
      tell(s) { this.news.push({ s, t: 0 }); },
      step(dt) {
        for (const p of this.p) { p.t += dt; p.vy += p.g * dt; if (p.k === 1) { p.vx *= 1 - dt * 1.4; p.vy *= 1 - dt * 1.4; p.a += p.s * dt; } p.x += p.vx * dt; p.y += p.vy * dt; }
        this.p = this.p.filter(p => p.t < p.all); if (this.p.length > 260) this.p.splice(0, this.p.length - 260);
        for (const w of this.words) w.t += dt; this.words = this.words.filter(w => w.t < 1.1); this.shake = Math.max(0, this.shake - dt * 26);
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
        for (const w of this.words) { c.globalAlpha = Math.min(1, (1.1 - w.t) * 3); const k = Math.min(1, w.t * 7); txt(c, w.s, clamp(w.x, 60, api.W - 60), w.y - w.t * 40, w.size * (k + Math.sin(k * 3.14) * .35), w.col, 'center', 'rgba(35,24,20,.85)'); }
        c.globalAlpha = 1;
        if (this.big) { const b = this.big, k = Math.min(1, b.t * 5), s = Math.min(40, api.W / 9.5) * (k + Math.sin(k * 3.14) * .4); c.globalAlpha = Math.min(1, (b.all - b.t) * 5); txt(c, b.s, api.W / 2, api.H * .38, s, b.col, 'center', 'rgba(35,24,20,.9)', api.W - 28); c.globalAlpha = 1; }
        if (this.news[0]) { const n = this.news[0], k = Math.min(1, n.t * 4, (2.4 - n.t) * 4), w = Math.min(api.W - 24, 330), x = api.W / 2, y = lerp(-56, 52, k); slab(c, x - w / 2, y, w, 38, 19, '#7a5236'); star(c, x - w / 2 + 21, y + 19, 10, '#ffd43b', n.t * 2); txt(c, n.s, x + 12, y + 20, 16, '#fff', 'center', null, w - 54); }
      }
    };
    const goals = {
      open(id, list) { this.id = id; this.list = list; this.d = K.load(id, { goal: 0, best: 0 }) || {}; this.d.goal = this.d.goal || 0; this.d.best = this.d.best || 0; this.n = 0; },
      now() { const g = this.list[this.d.goal % this.list.length], x = 1 + Math.floor(this.d.goal / this.list.length); return { key: g[0], need: g[1] * x, s: g[2].replace('#', g[1] * x) }; },
      begin() { this.n = 0; FX.tell('Goal: ' + this.now().s); },
      hit(key, n = 1) { const g = this.now(); if (g.key !== key) return; this.n += n; if (this.n < g.need) return; this.d.goal++; this.n = 0; s.coins += 25; s.all += 25; api.sfx('win'); FX.tell('Goal done! +25c'); FX.confetti(api.W / 2, 110, 26); K.save(this.id, this.d); FX.tell('Next: ' + this.now().s); }
    };

    const KEY = 'fossils';
    const BEAST = [['Ammonite Shell', 3], ['Ancient Fish', 4], ['Long-Neck Dino', 6], ['Three-Horn', 6], ['Sky Flyer', 6], ['Woolly Mammoth', 7], ['Sea Serpent', 8], ['Royal Rex', 9]];
    const SOIL = [['#c99a62', '#b5854f'], ['#b07a4c', '#9c6a40'], ['#8f6a5a', '#7d5a4c'], ['#77708a', '#666078'], ['#5a6a8a', '#4c5a78'], ['#4a5a5f', '#3d4b50']];
    const UP = [['Shovel', 'Dig harder', '#2f9e6e'], ['Dig Team', 'Auto-diggers', '#3f83ee'], ['Museum', 'Ticket boost', '#8b5fd0']];
    let s, t, L, crack, saveT, show, hitT, amber, camFlash;

    const fmt = n => n < 1e3 ? String(Math.floor(n)) : n < 1e6 ? (n / 1e3).toFixed(n < 1e4 ? 2 : 1) + 'K' : n < 1e9 ? (n / 1e6).toFixed(2) + 'M' : (n / 1e9).toFixed(2) + 'B';
    const hp = () => 7 * 1.32 ** s.d;
    const pow = () => 1.56 ** s.up[0];
    const auto = () => s.up[1] * 1.25 * 1.36 ** s.up[1];
    const bones = () => { let n = s.b, i = 0; while (i < 8 && n >= BEAST[i][1]) n -= BEAST[i++][1]; return [i, n]; };
    const rate = () => { const [i] = bones(); return (s.b * .38 * 1.24 ** s.b ** .82 + i * 2.4) * 1.4 ** s.up[2]; };
    const cost = i => Math.ceil([12, 30, 40][i] * [2.05, 2.15, 2.35][i] ** s.up[i]);

    const spawnAmber = () => {
      if (!L) return;
      const D = L.dig;
      amber = { fx: K.r(.24, .76), fy: K.r(.34, .74), active: Math.random() < .75 };
      if (D.w <= 0) amber.active = false;
    };

    const lay = () => {
      const aw = api.W, ah = api.H, wide = aw > ah, w = wide ? aw / 2 : aw, bh = 64;
      const musH = wide ? ah - 46 - bh - 14 : (ah - 46 - bh - 14) * .46;
      const bw = Math.min(220, (aw - 20) / 3);
      const up = UP.map((_, i) => ({
        i,
        x: (aw - bw * 3) / 2 + i * bw + 3,
        y: ah - bh - 8,
        w: bw - 6,
        h: bh
      }));
      const mus = { x: 0, y: 46, w, h: musH };
      const dig = wide ? { x: w, y: 46, w, h: musH } : { x: 0, y: 46 + musH, w, h: ah - 46 - bh - 14 - musH };
      L = { wide, mus, dig, up };
    };

    const digHit = (p, x, y, crit = false) => {
      crack += p;
      if (crit) {
        const bonus = Math.ceil(1.5 * 1.25 ** s.d);
        s.coins += bonus; s.all += bonus;
        FX.ring(x, y, '#ffd43b', 46);
        FX.say(x, y - 18, 'AMBER x3! +' + fmt(bonus), '#ffe066', 20);
        goals.hit('amber');
      }
      if (crack >= hp()) {
        crack = 0; s.d++;
        const g = Math.ceil(2.2 * 1.27 ** s.d);
        s.coins += g; s.all += g;
        goals.hit('layer');
        const cx = L.dig.x + L.dig.w / 2, cy = L.dig.y + L.dig.h * .52;
        if (s.d % 2 === 0 || s.d < 3) {
          s.b++;
          const [i, n] = bones();
          api.sfx('perfect');
          FX.shake = 6;
          goals.hit('bone');
          if (!n && i) {
            FX.confetti(L.mus.x + L.mus.w / 2, L.mus.y + L.mus.h * .5, 42, 280);
            FX.shout(BEAST[i - 1][0] + ' Complete!', '#ffe066', 1.6);
          } else {
            FX.burst(cx, cy, '#fff3d6', 22, 190);
            FX.say(cx, cy - 20, 'Fossil Bone! ' + (i < 8 ? n + '/' + BEAST[i][1] : '+1'), '#ffe066', 22);
          }
        } else {
          api.sfx('good');
          FX.burst(cx, cy, '#ffe0a8', 12, 140);
          FX.say(cx, cy - 16, '+' + fmt(g) + 'c', '#ffe066', 19);
        }
        spawnAmber();
        api.score(Math.floor(s.all));
        K.save(KEY, s);
      }
    };

    const buy = i => {
      const c = cost(i);
      if (s.coins < c) { api.sfx('bad'); FX.say(L.up[i].x + L.up[i].w / 2, L.up[i].y - 12, 'Need ' + fmt(c) + 'c', '#ffb3b3', 17); return; }
      s.coins -= c; s.up[i]++;
      api.sfx('win');
      FX.confetti(L.up[i].x + L.up[i].w / 2, L.up[i].y, 20, 200);
      FX.say(L.up[i].x + L.up[i].w / 2, L.up[i].y - 16, UP[i][0] + ' Lv.' + (s.up[i] + 1) + '!', '#a8ffcf', 19);
      K.save(KEY, s);
    };

    const drawHelper = (c, x, y, idx) => {
      const bob = Math.abs(Math.sin(t * 7 + idx)) * 3, sw = Math.sin(t * 9 + idx * 2) * .55;
      c.save(); c.translate(x, y - bob);
      oval(c, 0, bob + 2, 15, 4, 'rgba(20,12,8,.28)');
      // Cute mole digger body
      oval(c, 0, -11, 13, 12, ['#9c6b49', '#6c6582', '#b87a4b'][idx % 3]);
      oval(c, 2, -8, 8, 7, '#f5e1c0');
      disc(c, 2, -21, 10, ['#9c6b49', '#6c6582', '#b87a4b'][idx % 3]);
      disc(c, 9, -19, 3.5, '#ff9fb0');
      disc(c, 5, -22, 1.8, '#221824');
      // Yellow hard hat
      c.beginPath(); c.arc(1, -24, 10.5, Math.PI, TAU); c.fillStyle = '#ffd43b'; c.fill();
      box(c, -11, -25, 25, 3.5, 2, '#f59f00');
      // Swinging pickaxe
      c.translate(10, -12); c.rotate(sw);
      line(c, [[0, 4], [14, -12]], 3.2, '#6b4226');
      line(c, [[9, -15], [19, -7]], 3.6, '#ced4da');
      c.restore();
    };

    const skel = (c, k, n, x, y, z) => {
      const B = (i, f) => { c.globalAlpha = i < n ? 1 : .16; f(); c.globalAlpha = 1; };
      const l = (i, p, w = 6) => B(i, () => line(c, p, w, '#fff5de'));
      const d = (i, a, b, r, e) => B(i, () => oval(c, a, b, r, e || r, '#fff5de'));
      c.save(); c.translate(x, y); c.scale(z, z);
      if (k === 0) {
        for (let i = 0; i < 3; i++) B(i, () => { c.strokeStyle = '#fff5de'; c.lineWidth = 7; c.beginPath(); c.arc(0, -26, 24 - i * 8, i, i + 4.6); c.stroke(); });
      } else if (k === 1) {
        d(0, 36, -30, 13, 10); B(0, () => disc(c, 40, -32, 3, '#5c4b3c')); l(1, [[24, -30], [-34, -30]], 4);
        B(2, () => { for (let i = 0; i < 6; i++) line(c, [[18 - i * 9, -44 + i], [15 - i * 9, -16 - i]], 3, '#fff5de'); });
        l(3, [[-48, -46], [-34, -30], [-48, -14]], 5);
      } else {
        const neck = k === 2 ? [[34, -40], [50, -70], [58, -98]] : k === 6 ? [[34, -40], [52, -52], [62, -40]] : [[34, -42], [46, -50]], hd = neck[neck.length - 1];
        l(0, [[-36, -42], [0, -48], [34, -42]], 7);
        B(1, () => { for (let i = 0; i < 6; i++) line(c, [[-22 + i * 9, -46], [-20 + i * 9, -22]], 4, '#fff5de'); });
        if (k === 4) { l(2, [[10, -46], [40, -84], [82, -70]], 5); l(3, [[-10, -46], [-40, -84], [-82, -70]], 5); }
        else if (k === 6) { l(2, [[20, -40], [30, -16]], 6); l(3, [[-20, -40], [-30, -16]], 6); }
        else { l(2, [[24, -40], [22, -20], [26, 0]], 7); l(3, [[-26, -40], [-28, -20], [-24, 0]], 7); }
        l(4, neck, 6);
        B(5, () => {
          oval(c, hd[0] + 9, hd[1], 15, 10, '#fff5de'); disc(c, hd[0] + 11, hd[1] - 2, 3, '#5c4b3c');
          if (k === 3) { line(c, [[hd[0] + 12, hd[1] - 8], [hd[0] + 24, hd[1] - 26]], 5, '#fff'); line(c, [[hd[0] + 2, hd[1] - 9], [hd[0] + 8, hd[1] - 28]], 5, '#fff'); line(c, [[hd[0] + 22, hd[1] - 3], [hd[0] + 32, hd[1] - 11]], 5, '#fff'); }
          if (k === 5) line(c, [[hd[0] + 16, hd[1] + 6], [hd[0] + 36, hd[1] + 14], [hd[0] + 44, hd[1] - 6]], 6, '#fff');
        });
        if (k > 4) l(6, [[-36, -42], [-60, -34], [-80, -46]], 5);
        else B(5, () => line(c, [[-36, -42], [-58, -30], [-78, -20]], 5, '#fff5de'));
        if (k > 5) l(7, [[-80, -46], [-96, -34]], 5);
        if (k > 6) B(8, () => { for (let i = 0; i < 7; i++) poly(c, [[-34 + i * 10, -48], [-29 + i * 10, -66 - i % 3 * 5], [-24 + i * 10, -48]], '#fff5de'); });
      }
      c.restore();
    };

    return {
      calm: true, noSwipe: true,
      get S() { return { s, L, cost, amber }; },
      start() {
        s = K.load(KEY, { coins: 0, all: 0, d: 0, b: 0, up: [0, 0, 0], at: 0 }) || { coins: 0, all: 0, d: 0, b: 0, up: [0, 0, 0], at: 0 };
        if (!Array.isArray(s.up)) s.up = [0, 0, 0];
        crack = 0; t = 0; saveT = 0; hitT = 0; camFlash = null;
        FX.reset(); lay();
        show = Math.min(7, bones()[0]);
        spawnAmber();
        goals.open('fossil-diggers-goals', [['bone', 2, 'unearth # bones'], ['amber', 2, 'crack # amber veins'], ['layer', 5, 'dig # layers'], ['bone', 6, 'unearth # bones']]);
        goals.begin();
        const away = s.at ? Math.min(8 * 3600, (Date.now() - s.at) / 1000) : 0;
        if (away > 60) {
          const g = Math.floor(rate() * away * .5);
          if (g > 0) { s.coins += g; s.all += g; FX.tell('Museum tickets away: +' + fmt(g)); }
        }
        api.score(Math.floor(s.all));
      },
      tap(x, y) {
        lay();
        const b = L.up.find(q => inside(q, x, y));
        if (b) return buy(b.i);
        const D = L.dig;
        if (x > D.x && y > D.y && y < D.y + D.h) {
          hitT = 1;
          let crit = false;
          if (amber && amber.active) {
            const ax = D.x + D.w * amber.fx, ay = D.y + D.h * amber.fy;
            if (Math.hypot(x - ax, y - ay) < 34) {
              crit = true; amber.active = false;
              api.sfx('perfect');
            }
          }
          if (!crit) api.sfx('tap');
          FX.burst(x, y, crit ? '#ffd43b' : SOIL[Math.min(5, Math.floor(s.d / 6))][0], crit ? 14 : 7, 145);
          digHit(pow() * (crit ? 3 : 1), x, y, crit);
        } else if (y > 46 && y < L.mus.y + L.mus.h) {
          const m = Math.min(7, bones()[0]);
          show = (show + 1) % (m + 1);
          api.sfx('flip');
        }
      },
      key(k) {
        lay();
        if (k === ' ') { hitT = 1; api.sfx('tap'); digHit(pow(), L.dig.x + L.dig.w / 2, L.dig.y + L.dig.h * .52); }
        if (k >= '1' && k <= '3') buy(+k - 1);
      },
      dir() {},
      step(dt) {
        lay(); t += dt; FX.step(dt);
        hitT = Math.max(0, hitT - dt * 7);
        if (camFlash && (camFlash.t -= dt) <= 0) camFlash = null;
        const r = rate() * dt;
        s.coins += r; s.all += r;
        if (s.up[1]) digHit(auto() * dt, L.dig.x + L.dig.w / 2, L.dig.y + L.dig.h * .52);
        const vis = Math.min(9, Math.floor(s.b / 2));
        if (vis > 0 && !camFlash && Math.random() < dt * .7) {
          camFlash = { x: L.mus.x + K.r(.2, .8) * L.mus.w, y: L.mus.y + L.mus.h - 32, t: .28 };
        }
        const i = bones()[0];
        if (this.last !== i) { this.last = i; show = Math.min(7, i); }
        if ((saveT += dt) > 3) { saveT = 0; s.at = Date.now(); K.save(KEY, s); api.score(Math.floor(s.all)); }
      },
      draw(c) {
        lay(); const W = api.W, H = api.H, M = L.mus, D = L.dig;
        c.fillStyle = '#2b2640'; c.fillRect(0, 0, W, H);
        c.save(); FX.jolt(c, t);

        // Museum Hall
        c.save(); c.beginPath(); c.rect(M.x, M.y, M.w, M.h); c.clip();
        c.fillStyle = grad(c, M.x, M.y, M.x, M.y + M.h, '#f3e7d0', '#dfd0b4'); c.fillRect(M.x, M.y, M.w, M.h);
        for (let i = 0; i < M.w / 88 + 1; i++) { c.fillStyle = 'rgba(185,160,125,.32)'; c.fillRect(M.x + i * 88, M.y, 14, M.h); }
        const fy = M.y + M.h - 26;
        c.fillStyle = grad(c, 0, fy, 0, fy + 36, '#b07e52', '#825936'); c.fillRect(M.x, fy, M.w, 40);
        const [k, n] = bones(), z = Math.min(M.w / 265, (M.h - 62) / 130, 1.65), mx = M.x + M.w / 2;
        glow(c, mx, M.y + M.h * .46, 130 * z, '#fff4c2', .45);
        box(c, mx - 102 * z, M.y + 34, 204 * z, fy - M.y - 48, 12, 'rgba(70,52,44,.32)');
        slab(c, mx - 96 * z, fy - 14, 192 * z, 16, 6, '#7952b3', 3);
        skel(c, show, show < k ? 99 : n, mx - 4 * z, fy - 18, z);
        slab(c, mx - 98, M.y + 6, 196, 24, 12, '#6b4a35', 2);
        txt(c, BEAST[show][0] + (show < k ? ' \u2605' : ' ' + n + '/' + BEAST[show][1]), mx, M.y + 18, 13.5, '#ffe8b8', 'center', null, 182);

        const vis = Math.min(9, Math.floor(s.b / 2));
        for (let i = 0; i < vis; i++) {
          const vx = M.x + ((i * 97 + t * (14 + i % 3 * 6) * (i % 2 ? 1 : -1)) % M.w + M.w * 4) % M.w;
          disc(c, vx, fy - 13, 7, ['#f0b58c', '#a8714a', '#ffd9b8'][i % 3]);
          box(c, vx - 7, fy - 6, 14, 22, 6, ['#4c6ef5', '#e5786a', '#59b36a', '#e8b02e'][i % 4]);
        }
        if (camFlash) glow(c, camFlash.x, camFlash.y, 44, '#ffffff', camFlash.t * 3);
        c.restore();

        // Dig Site
        c.save(); c.beginPath(); c.rect(D.x, D.y, D.w, D.h); c.clip();
        const so = SOIL[Math.min(5, Math.floor(s.d / 6))];
        c.fillStyle = grad(c, D.x, D.y, D.x, D.y + D.h, so[0], so[1]); c.fillRect(D.x, D.y, D.w, D.h);
        for (let i = 0; i < 42; i++) oval(c, D.x + (i * 71 + s.d * 37) % D.w, D.y + (i * 53 + s.d * 91) % D.h, 9 + i % 4 * 4, 5 + i % 3 * 2, 'rgba(0,0,0,.11)', i);
        for (let i = 0; i < 8; i++) orb(c, D.x + (i * 131 + s.d * 57) % D.w, D.y + (i * 89 + s.d * 23) % D.h, 6, '#d9d0c0');

        const cx = D.x + D.w / 2, cy = D.y + D.h * .54, v = Math.min(1, crack / hp()), rr = Math.min(D.w, D.h) * .3;
        oval(c, cx, cy, rr * (.5 + v * .7), rr * (.35 + v * .5), 'rgba(35,20,14,.36)');
        if ((s.d + 1) % 2 === 0 || s.d < 2) {
          c.globalAlpha = .18 + v * .82;
          line(c, [[cx - rr * .48, cy + 8], [cx + rr * .48, cy - 8]], 14, '#fff5de');
          for (const q of [-1, 1]) for (const e of [-1, 1]) disc(c, cx + q * rr * .48, cy - q * 8 + e * 8, 9.5, '#fff5de');
          c.globalAlpha = 1;
        }
        for (let i = 0; i < 8; i++) if (v > i / 9) { const a = i * 2.4; line(c, [[cx + Math.cos(a) * rr * .28, cy + Math.sin(a) * rr * .24], [cx + Math.cos(a + .2) * rr * .82, cy + Math.sin(a + .2) * rr * .62]], 3, 'rgba(35,20,14,.5)'); }

        // Glowing Golden Amber Crit Node
        if (amber && amber.active) {
          const ax = D.x + D.w * amber.fx, ay = D.y + D.h * amber.fy;
          glow(c, ax, ay, 32, '#ffd43b', .55 + Math.sin(t * 7) * .25);
          orb(c, ax, ay, 12 + Math.sin(t * 7) * 1.5, '#ffb703');
          star(c, ax - 3, ay - 3, 5, '#fff8d6', t * 2);
        }

        // Cute Hard-Hat Mole Helpers
        const hn = Math.min(5, s.up[1]);
        for (let i = 0; i < hn; i++) drawHelper(c, D.x + D.w * (.14 + i * .18), D.y + D.h - 6, i);

        // Animated Shiny Shovel
        c.save(); c.translate(cx + rr * .88, cy - rr * .48); c.rotate(-.7 + hitT * .85);
        line(c, [[0, 0], [0, -50]], 7, '#a8683c');
        box(c, -9, -56, 18, 8, 4, '#7a4928');
        poly(c, [[-12, 0], [12, 0], [9, 27], [0, 35], [-9, 27]], grad(c, -12, 0, 12, 35, '#e9ecef', '#868e96'));
        c.restore();

        // Depth & Layer HP bar
        K.bar(c, D.x + D.w / 2 - 78, D.y + 10, 156, v, '#ffd43b');
        txt(c, 'Depth ' + (s.d + 1) * 2 + ' m', D.x + D.w / 2, D.y + 32, 15, '#fff', 'center', 'rgba(35,20,14,.65)');
        c.restore();
        c.restore();

        // Top HUD in top 46px
        slab(c, 10, 6, 146, 34, 15, '#5b3fa8', 3);
        orb(c, 28, 23, 8, '#ffd43b');
        txt(c, fmt(s.coins) + 'c', 44, 24, 17, '#ffe066', 'left', 'rgba(20,14,40,.55)');
        slab(c, W - 150, 6, 140, 34, 15, '#3a3f78', 3);
        txt(c, '+' + fmt(rate()) + '/s', W - 80, 24, 15, '#e0d8f5', 'center');

        // Glossy 3D Bottom Upgrade Buttons
        for (const b of L.up) {
          const v0 = cost(b.i), ok = s.coins >= v0;
          slab(c, b.x, b.y, b.w, b.h, 14, ok ? UP[b.i][2] : '#524c6e', 4);
          txt(c, UP[b.i][0] + ' ' + (s.up[b.i] + 1), b.x + b.w / 2, b.y + 16, Math.min(16, b.w / 6.8), '#fff', 'center', 'rgba(0,0,0,.35)');
          txt(c, UP[b.i][1], b.x + b.w / 2, b.y + 34, Math.min(12, b.w / 9), 'rgba(255,255,255,.88)');
          txt(c, fmt(v0) + 'c', b.x + b.w / 2, b.y + 51, 14.5, ok ? '#ffe066' : '#ccc');
        }
        FX.draw(c);
      }
    };
  }
});
