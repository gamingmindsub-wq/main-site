/* Island Quilt: stitch cozy floating land patches together! Build synergies, complete 2x2 squares & pick Quilt Charms every 10 patches! */
GML.register('island-quilt', {
  title: 'Island Quilt',
  hint: 'Tap a dashed square to stitch the next patch! Place neighbors they love for bonus points, or tap Swap.',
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
      p: [], words: [], big: null, news: [],
      reset() { this.p = []; this.words = []; this.big = null; this.news = []; },
      burst(x, y, col, n = 12, v = 145) { for (let i = 0; i < n; i++) { const a = K.r(0, TAU), s = v * K.r(.3, 1); this.p.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 25, g: 180, r: K.r(2.5, 5), t: 0, all: K.r(.35, .75), col, k: 0 }); } },
      confetti(x, y, n = 38, v = 280) { for (let i = 0; i < n; i++) { const a = K.r(-2.8, -.34), s = v * K.r(.4, 1.1); this.p.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: 260, r: K.r(4, 8), t: 0, all: K.r(1, 1.8), col: K.pick(['#ffd43b', '#ff8fb8', '#74c0fc', '#69db7c', '#b197fc', '#ffffff']), k: 1, a: K.r(0, 6), s: K.r(-9, 9) }); } },
      ring(x, y, col, r = 52) { this.p.push({ x, y, vx: 0, vy: 0, g: 0, r, t: 0, all: .44, col, k: 2 }); },
      say(x, y, s, col = '#fff', size = 21) { this.words.push({ x, y, s, col, size, t: 0 }); },
      shout(s, col = '#ffe066', time = 1.3) { this.big = { s, col, t: 0, all: time }; },
      tell(s) { this.news.push({ s, t: 0 }); },
      step(dt) {
        for (const p of this.p) { p.t += dt; p.vy += p.g * dt; if (p.k === 1) { p.vx *= 1 - dt * 1.4; p.vy *= 1 - dt * 1.4; p.a += p.s * dt; } p.x += p.vx * dt; p.y += p.vy * dt; }
        this.p = this.p.filter(p => p.t < p.all); if (this.p.length > 260) this.p.splice(0, this.p.length - 260);
        for (const w of this.words) w.t += dt; this.words = this.words.filter(w => w.t < 1.1);
        if (this.big && (this.big.t += dt) > this.big.all) this.big = null; if (this.news[0] && (this.news[0].t += dt) > 2.4) this.news.shift();
      },
      draw(c) {
        for (const p of this.p) {
          const k = p.t / p.all; c.globalAlpha = 1 - k * k;
          if (p.k === 2) { c.beginPath(); c.arc(p.x, p.y, p.r * (1 - (1 - k) * (1 - k)), 0, TAU); c.lineWidth = 6 * (1 - k); c.strokeStyle = p.col; c.stroke(); }
          else if (p.k === 1) { c.save(); c.translate(p.x, p.y); c.rotate(p.a); c.scale(1, Math.cos(p.a * 2)); c.fillStyle = p.col; c.fillRect(-p.r / 2, -p.r / 2, p.r, p.r * 1.5); c.restore(); }
          else disc(c, p.x, p.y, p.r * (1 - k * .6), p.col);
        }
        for (const w of this.words) { c.globalAlpha = Math.min(1, (1.1 - w.t) * 3); const k = Math.min(1, w.t * 7); txt(c, w.s, clamp(w.x, 60, api.W - 60), w.y - w.t * 40, w.size * (k + Math.sin(k * 3.14) * .35), w.col, 'center', 'rgba(48,34,56,.85)'); }
        c.globalAlpha = 1;
        if (this.big) { const b = this.big, k = Math.min(1, b.t * 5), s = Math.min(40, api.W / 9.5) * (k + Math.sin(k * 3.14) * .4); c.globalAlpha = Math.min(1, (b.all - b.t) * 5); txt(c, b.s, api.W / 2, api.H * .34, s, b.col, 'center', 'rgba(48,34,56,.9)', api.W - 28); c.globalAlpha = 1; }
        if (this.news[0]) { const n = this.news[0], k = Math.min(1, n.t * 4, (2.4 - n.t) * 4), w = Math.min(api.W - 24, 340), x = api.W / 2, y = lerp(-56, 52, k); slab(c, x - w / 2, y, w, 38, 19, '#67508a'); star(c, x - w / 2 + 21, y + 19, 10, '#ffd43b', n.t * 2); txt(c, n.s, x + 12, y + 20, 16, '#fff', 'center', null, w - 54); }
      }
    };
    const goals = {
      open(id, list) { this.id = id; this.list = list; this.d = K.load(id, { goal: 0, best: 0 }) || {}; this.d.goal = this.d.goal || 0; this.d.best = this.d.best || 0; this.n = 0; },
      now() { const g = this.list[this.d.goal % this.list.length], x = 1 + Math.floor(this.d.goal / this.list.length); return { key: g[0], need: g[1] * x, s: g[2].replace('#', g[1] * x) }; },
      begin() { this.n = 0; FX.tell('Goal: ' + this.now().s); },
      hit(key, n = 1) { const g = this.now(); if (g.key !== key) return; this.n += n; if (this.n < g.need) return; this.d.goal++; this.n = 0; s.pts += 15; api.score(s.pts); api.sfx('win'); FX.tell('Goal done! +15'); FX.confetti(api.W / 2, 110, 26); K.save(this.id, this.d); FX.tell('Next: ' + this.now().s); }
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
        c.fillStyle = 'rgba(38,30,54,' + Math.min(.78, this.t * 3) + ')'; c.fillRect(0, 0, W, H);
        txt(c, this.head, W / 2, B[0].y - 32, 28, '#ffe066', 'center', 'rgba(38,30,54,.92)', W - 24);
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

    const KEY = 'island-quilt';
    const NM = ['Meadow', 'Forest', 'Pond', 'Field', 'Cottage', 'Hill', 'Garden', 'Windmill'];
    const BG = ['#9bd67c', '#5fa85a', '#6fc4e8', '#f2d06b', '#b9e08f', '#a9b58f', '#f5b5d0', '#d9e8a0'];
    const ED = ['#7fbf62', '#4a8f48', '#4fa5cc', '#d9b04f', '#98c76f', '#8a9a72', '#e08fb0', '#b9cc7a'];
    const LIKE = [{ 0: 1, 2: 1 }, { 1: 3, 5: 2 }, { 2: 3, 0: 1, 1: 1 }, { 3: 2, 4: 2, 7: 4 }, { 3: 3, 6: 3, 4: 1, 2: 2 }, { 5: 2, 1: 2, 7: 3 }, { 4: 3, 2: 2, 6: 1 }, { 3: 4, 5: 3 }];
    const WHY = ['Meadows love ponds', 'Forests love forests & hills', 'Ponds love ponds', 'Fields love cottages & windmills', 'Cottages love fields & gardens', 'Hills love forests & windmills', 'Gardens love cottages', 'Windmills love fields & hills'];
    const CHARMS = () => [
      { id: 'needle', name: 'Golden Needle', text: '+1 extra point on every good stitch', col: '#d98a3c', icon: (c, x, y, s0) => { star(c, x, y, s0 * .85, '#ffe066', t * 2); } },
      { id: 'spools', name: 'Thread Basket', text: '+3 extra Swaps right away', col: '#2f9e6e', icon: (c, x, y, s0) => { txt(c, '+3', x, y, 22, '#fff'); } },
      { id: 'rare', name: 'Village Charm', text: 'More Cottages, Gardens & Windmills', col: '#8b5fd0', icon: (c, x, y, s0) => { poly(c, [[x - 14, y + 6], [x, y - 12], [x + 14, y + 6]], '#ff6b8b'); box(c, x - 10, y + 5, 20, 12, 2, '#fff'); } }
    ];
    const D = [[1, 0], [-1, 0], [0, 1], [0, -1]], key = (i, j) => i + ',' + j;
    let s, t, cam, drag, L, cur, sure, op, opN, eM, eN, eL, popAnim;

    const roll = () => {
      const rareBoost = (s && s.rare) || 0;
      const w = [4, 4, 3, 4, 3 + rareBoost, 2, 2 + rareBoost, 1 + rareBoost];
      let r = K.r(0, w.reduce((a, b) => a + b));
      return w.findIndex(v => (r -= v) < 0);
    };
    const open = () => {
      const n = s.n;
      if (op && opN === s.m && op.n === n) return op;
      const o = {};
      for (const k in s.m) {
        const [i, j] = k.split(',').map(Number);
        for (const [a, b] of D) { const q = key(i + a, j + b); if (!(q in s.m)) o[q] = [i + a, j + b]; }
      }
      op = Object.values(o); op.n = n; opN = s.m;
      return op;
    };
    const worth = (k, i, j) => {
      let n = 1;
      for (const [a, b] of D) {
        const v = s.m[key(i + a, j + b)];
        if (v != null) n += (LIKE[k][v] || 0);
      }
      if (n > 1 && s.needle) n += s.needle;
      return n;
    };
    const fresh = () => {
      s = { m: { '0,0': 0 }, next: [4, 3, 7], pts: 0, swap: 5, n: 1, needle: 0, rare: 0 };
      s.next = [roll(), roll(), roll()];
    };

    const lay = () => {
      const T = Math.max(48, Math.min(78, Math.min(api.W, api.H) / 6.2));
      L = {
        T,
        x: api.W / 2 + cam.x,
        y: (api.H - 70) / 2 + 8 + cam.y,
        swap: { x: api.W - 110, y: api.H - 60, w: 100, h: 48 },
        newBtn: { x: api.W - 216, y: api.H - 60, w: 98, h: 48 },
        homeBtn: { x: api.W - 86, y: 7, w: 76, h: 34 }
      };
    };

    const sew = (i, j) => {
      if (deck.on || key(i, j) in s.m) return;
      if (!open().some(o => o[0] === i && o[1] === j)) return;
      lay();
      const k = s.next.shift(), w = worth(k, i, j);
      const x = L.x + (i + .5) * L.T, y = L.y + (j + .5) * L.T;
      s.m[key(i, j)] = k;
      s.next.push(roll());
      s.pts += w; s.n++;
      popAnim[key(i, j)] = 1;
      api.score(s.pts);
      api.sfx(w >= 5 ? 'perfect' : 'good');
      FX.ring(x, y, w >= 5 ? '#ffd43b' : '#ffffff', L.T * .78);
      FX.burst(x, y, BG[k], w >= 5 ? 16 : 9, 145);
      FX.say(x, y - 14, '+' + w + (w >= 6 ? ' Great!' : ''), w >= 5 ? '#ffe066' : '#fff', w >= 5 ? 23 : 20);
      goals.hit('sew');
      if (w >= 5) goals.hit('combo');

      for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
        let same = true;
        const v = s.m[key(i - a, j - b)];
        for (const [e, f] of [[0, 0], [1, 0], [0, 1], [1, 1]]) if (s.m[key(i - a + e, j - b + f)] !== v) same = false;
        if (same && v != null) {
          s.pts += 12; api.score(s.pts); api.sfx('win');
          FX.confetti(x, y, 36, 260);
          FX.shout('2x2 ' + NM[v] + ' Square! +12', '#ffe066', 1.45);
          goals.hit('square');
          break;
        }
      }

      if (s.n % 10 === 0) {
        s.swap++;
        deck.open(s.n + ' Patches Sewn! Pick a Charm', K.shuffle(CHARMS()), q => {
          if (q.id === 'needle') s.needle = (s.needle || 0) + 1;
          else if (q.id === 'spools') s.swap += 3;
          else s.rare = (s.rare || 0) + 1;
          K.save(KEY, s);
        });
      }
      K.save(KEY, s);
    };

    const doSwap = () => {
      if (deck.on) return;
      if (s.swap < 1) { api.sfx('bad'); FX.say(L.swap.x + 50, L.swap.y - 12, 'More every 10 patches', '#ffb3b3', 17); return; }
      s.swap--;
      const o = s.next[0];
      do s.next[0] = roll(); while (s.next[0] === o);
      api.sfx('flip');
      FX.ring(40, api.H - 38, '#ffe066', 36);
      K.save(KEY, s);
    };

    const patch = (c, k, x, y, T, i = 0, j = 0) => {
      const u = T / 60;
      box(c, x + 1.5 * u, y + 1.5 * u, T - 3 * u, T - 3 * u, 11 * u, ED[k]);
      box(c, x + 3 * u, y + 3 * u, T - 6 * u, T - 8 * u, 9 * u, BG[k]);
      c.save(); c.translate(x + T / 2, y + T / 2); c.scale(u, u);
      const r = Math.abs(i * 7 + j * 3) % 4;
      if (k === 0) {
        for (let q = 0; q < 5; q++) disc(c, -16 + q * 8, (q * 13 + r * 7) % 26 - 13, 2.8, ['#fff', '#ffd43b', '#ff8fb8'][(q + r) % 3]);
      } else if (k === 1) {
        for (const [a, b] of [[-13, -4], [3, -11], [13, 5], [-5, 10]]) {
          poly(c, [[a - 10, b + 9], [a, b - 13], [a + 10, b + 9]], '#3b7a42');
          poly(c, [[a - 7, b + 1], [a, b - 15], [a + 7, b + 1]], '#58a353');
        }
      } else if (k === 2) {
        for (let q = 0; q < 3; q++) line(c, [[-14 + q * 10, -9 + q * 9], [-9 + q * 10, -12 + q * 9], [-4 + q * 10, -9 + q * 9]], 2.2, 'rgba(255,255,255,.85)');
        if (r < 2) {
          const dx = Math.sin(t * 1.1 + i) * 7;
          oval(c, dx, 9, 8, 5, '#ffffff');
          disc(c, dx + 6, 4, 4, '#ffffff');
          poly(c, [[dx + 9, 3], [dx + 14, 4.5], [dx + 9, 6]], '#ff922b');
        }
      } else if (k === 3) {
        for (let q = 0; q < 5; q++) line(c, [[-20 + q * 10, -17], [-20 + q * 10, 15]], 4.2, q % 2 ? '#d9aa3c' : '#ecc354');
      } else if (k === 4) {
        box(c, -13, -3, 26, 18, 3, '#fff5e0');
        poly(c, [[-18, -1], [0, -18], [18, -1]], ['#e5505a', '#4c8ef5', '#e8863c', '#7a5ac0'][r]);
        box(c, -4, 4, 8, 11, 2, '#8a5f42');
        disc(c, 11, -17 - ((t * 6 + r * 3) % 8), 3.2, 'rgba(255,255,255,.75)');
      } else if (k === 5) {
        poly(c, [[-23, 14], [-7, -17], [5, 1], [12, -9], [23, 14]], '#8c8c7d');
        poly(c, [[-12, -7], [-7, -17], [-2, -8], [-7, -4]], '#ffffff');
      } else if (k === 6) {
        for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) {
          for (let e = 0; e < 4; e++) disc(c, a * 14 + Math.cos(e * 1.57) * 3.4, b * 13 - 1 + Math.sin(e * 1.57) * 3.4, 3, ['#fff', '#ff6b8b', '#9775fa'][(a + b + 2 + r) % 3]);
          disc(c, a * 14, b * 13 - 1, 2.2, '#ffd43b');
        }
      } else if (k === 7) {
        poly(c, [[-9, 16], [-5, -8], [5, -8], [9, 16]], '#ffffff');
        c.save(); c.translate(0, -8); c.rotate(t * 1.1 + i);
        for (let q = 0; q < 4; q++) { c.rotate(1.571); box(c, -2.5, -20, 6, 19, 2, '#e8863c'); }
        c.restore();
        disc(c, 0, -8, 3, '#7a4a20');
      }
      c.restore();
    };

    return {
      calm: true, noSwipe: true,
      get S() { return { s, L, open, worth, sew, doSwap }; },
      start() {
        s = K.load(KEY, { m: null }) || { m: null };
        if (!s.m || !s.next) fresh();
        s.needle = s.needle || 0; s.rare = s.rare || 0;
        cam = { x: 0, y: 0 }; t = 0; sure = 0; cur = null; popAnim = {};
        FX.reset(); deck.on = false; lay();
        goals.open('island-quilt-goals', [['sew', 5, 'stitch # patches'], ['combo', 2, 'make # +5 stitches'], ['square', 1, 'complete # 2x2 square']]);
        goals.begin();
        api.score(s.pts);
      },
      tap(x, y) {
        lay(); if (deck.on) return deck.tap(x, y);
        if (inside(L.homeBtn, x, y)) { cam.x = 0; cam.y = 0; api.sfx('tap'); return; }
        if (inside(L.swap, x, y)) return doSwap();
        if (inside(L.newBtn, x, y)) {
          if (sure > t) { api.score(0); fresh(); K.save(KEY, s); cam = { x: 0, y: 0 }; sure = 0; api.sfx('win'); FX.shout('Fresh Quilt!', '#ffe066', 1.1); }
          else { sure = t + 3; api.sfx('tap'); }
          return;
        }
        if (y < api.H - 72) drag = { x, y, cx: cam.x, cy: cam.y, m: 0 };
      },
      move(x, y) {
        if (!drag || deck.on) return;
        if (Math.hypot(x - drag.x, y - drag.y) > 10) drag.m = 1;
        if (drag.m) {
          const I = Object.keys(s.m).map(k => k.split(',').map(Number)), T = L.T;
          const xs = I.map(q => q[0]), ys = I.map(q => q[1]);
          cam.x = clamp(drag.cx + x - drag.x, -(Math.max(...xs) + 1) * T, -Math.min(...xs) * T);
          cam.y = clamp(drag.cy + y - drag.y, -(Math.max(...ys) + 1) * T, -Math.min(...ys) * T);
        }
      },
      up() {
        if (drag && !drag.m && !deck.on) {
          lay();
          sew(Math.floor((drag.x - L.x) / L.T), Math.floor((drag.y - L.y) / L.T));
        }
        drag = null;
      },
      dir(d) {
        if (deck.on) return deck.dir(d);
        const o = open();
        if (!cur) cur = o[0];
        else {
          const v = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[d];
          const c = o.filter(q => (q[0] - cur[0]) * v[0] + (q[1] - cur[1]) * v[1] > 0)
            .sort((a, b) => Math.hypot(a[0] - cur[0], a[1] - cur[1]) - Math.hypot(b[0] - cur[0], b[1] - cur[1]));
          if (c[0]) cur = c[0];
        }
        lay();
        cam.x = -(cur[0] + .5) * L.T * .8;
        cam.y = -(cur[1] + .5) * L.T * .8;
      },
      key(k) {
        if (deck.on) return deck.key(k);
        if (k === ' ' && cur) {
          lay(); sew(...cur);
          const o = open();
          cur = o.sort((a, b) => Math.hypot(a[0] - cur[0], a[1] - cur[1]) - Math.hypot(b[0] - cur[0], b[1] - cur[1]))[0];
        }
        if (k === 's' || k === 'S') doSwap();
      },
      step(dt) {
        t += dt; FX.step(dt);
        if (deck.on) { deck.t += dt; return; }
        for (const k in popAnim) {
          popAnim[k] -= dt * 4;
          if (popAnim[k] <= 0) delete popAnim[k];
        }
      },
      draw(c) {
        lay(); const W = api.W, H = api.H, T = L.T;
        c.fillStyle = grad(c, 0, 0, 0, H, '#94d5f7', '#fcebf4'); c.fillRect(0, 0, W, H);

        // Fluffy drifting clouds
        for (let i = 0; i < 9; i++) {
          const x = (((i * 157 + t * (7 + (i % 3) * 3) + cam.x * .3) % (W + 160)) + W + 160) % (W + 160) - 80;
          const y = 52 + (i * 71) % (H - 120) + cam.y * .1;
          for (const [a, b, r] of [[0, 0, 22], [22, 6, 16], [-22, 6, 15]]) disc(c, x + a, y + b, r, 'rgba(255,255,255,.65)');
        }

        const E = (eM === s.m && eN === s.n ? eL : (eM = s.m, eN = s.n, eL = Object.entries(s.m).map(([k, v]) => [...k.split(',').map(Number), v])))
          .filter(([i, j]) => L.x + i * T < W + 8 && L.x + i * T > -T - 8 && L.y + j * T < H && L.y + j * T > -T * 1.4);

        // Floating earthy roots beneath bottom-edge patches
        for (const [i, j] of E) {
          const x = L.x + i * T, y = L.y + j * T;
          if (!(key(i, j + 1) in s.m)) {
            poly(c, [[x + 5, y + T - 5], [x + T - 5, y + T - 5], [x + T * .66, y + T * 1.28], [x + T * .38, y + T * 1.18]], '#a37148');
            poly(c, [[x + 5, y + T - 5], [x + T - 5, y + T - 5], [x + T * .8, y + T * 1.08], [x + T * .2, y + T * 1.05]], '#bf8d60');
          }
        }

        // Sewn patches + pop bounce
        for (const [i, j, v] of E) {
          const pk = popAnim[key(i, j)] || 0;
          const px = L.x + i * T, py = L.y + j * T;
          if (pk > 0) {
            c.save(); c.translate(px + T / 2, py + T / 2); c.scale(1 + pk * .14, 1 + pk * .14); c.translate(-(px + T / 2), -(py + T / 2));
            patch(c, v, px, py, T, i, j);
            c.restore();
          } else {
            patch(c, v, px, py, T, i, j);
          }
        }

        // Crisp white yarn stitches between adjacent patches
        for (const [i, j] of E) {
          for (const [a, b] of [[1, 0], [0, 1]]) {
            if (key(i + a, j + b) in s.m) {
              const x = L.x + (i + (a ? 1 : .5)) * T, y = L.y + (j + (b ? 1 : .5)) * T;
              for (let q = -1; q < 2; q++) {
                if (a) line(c, [[x - 5, y + q * T * .24], [x + 5, y + q * T * .24]], 2.8, '#ffffff');
                else line(c, [[x + q * T * .24, y - 5], [x + q * T * .24, y + 5]], 2.8, '#ffffff');
              }
            }
          }
        }

        // Open dashed stitch squares with live synergy badges
        for (const [i, j] of open()) {
          const x = L.x + i * T, y = L.y + j * T;
          if (x < -T || x > W || y < -T || y > H - 72) continue;
          const w = worth(s.next[0], i, j), on = cur && cur[0] === i && cur[1] === j;
          if (w >= 5) glow(c, x + T / 2, y + T / 2, T * .7, '#ffd43b', .35);
          box(c, x + 6, y + 6, T - 12, T - 12, 10, on ? 'rgba(255,255,255,.8)' : 'rgba(255,255,255,.32)');
          c.strokeStyle = w >= 5 ? '#f59f00' : '#ffffff';
          c.lineWidth = w >= 5 ? 3 : 2.4;
          c.setLineDash([7, 6]);
          c.strokeRect(x + 7, y + 7, T - 14, T - 14);
          c.setLineDash([]);
          if (w > 1) txt(c, '+' + w, x + T / 2, y + T / 2, T * .28, w >= 5 ? '#d9480f' : '#3b6b8c');
        }

        // Bottom Cozy Sewing Tray
        slab(c, 6, H - 72, W - 12, 66, 18, '#fff5e4', 4);
        patch(c, s.next[0], 14, H - 67, 56);
        const small = W < 500;
        txt(c, NM[s.next[0]], 78, H - 48, 17, '#5c3d52', 'left');
        if (!small) {
          txt(c, WHY[s.next[0]], 78, H - 26, 13, '#8f7585', 'left');
          for (const q of [1, 2]) patch(c, s.next[q], 290 + q * 44, H - 58, 38);
        } else {
          for (const q of [1, 2]) patch(c, s.next[q], 52 + q * 28, H - 35, 25);
        }

        slab(c, L.swap.x, L.swap.y, L.swap.w, L.swap.h, 13, s.swap ? '#2f9e6e' : '#adb5bd', 3);
        txt(c, 'Swap ' + s.swap, L.swap.x + L.swap.w / 2, L.swap.y + 25, 16, '#fff');

        slab(c, L.newBtn.x, L.newBtn.y, L.newBtn.w, L.newBtn.h, 13, sure > t ? '#e5505a' : '#8d6e63', 3);
        txt(c, sure > t ? 'Sure?' : 'New', L.newBtn.x + L.newBtn.w / 2, L.newBtn.y + 25, 16, '#fff');

        // Top Glossy 3D HUD Pills
        slab(c, 10, 7, 198, 34, 17, '#67508a', 3);
        txt(c, s.pts + ' pts  \u00b7  ' + s.n + ' patches', 109, 25, 15, '#fff');

        slab(c, L.homeBtn.x, L.homeBtn.y, L.homeBtn.w, L.homeBtn.h, 17, '#4c6ef5', 3);
        txt(c, 'Center', L.homeBtn.x + L.homeBtn.w / 2, L.homeBtn.y + 18, 14, '#fff');

        FX.draw(c); if (deck.on) deck.draw(c);
      }
    };
  }
});
