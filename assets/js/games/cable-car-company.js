/* Cable Car Company: start with one car and one cable, end with the whole mountain, then take your fame to the next one. Your company is saved. */
GML.register('cable-car-company', {
  title: 'Cable Car Company',
  hint: 'Tap a car to give it a push. Spend coins on new lines, faster motors and bigger cabins. It keeps earning while you are away.',
  create(api) {
    // ---------- Shared tools: colours, shapes, text, particles, goals, choice cards ----------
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
    const orb = (c, x, y, r, col) => { const g = c.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r); g.addColorStop(0, tone(col, .55)); g.addColorStop(.5, col); g.addColorStop(1, tone(col, -.25)); disc(c, x, y, r, g); };
    const star = (c, x, y, r, col, turn = 0) => poly(c, [...Array(10)].map((_, i) => { const a = i * Math.PI / 5 - Math.PI / 2 + turn, q = i % 2 ? r * .46 : r; return [x + Math.cos(a) * q, y + Math.sin(a) * q]; }), col);
    const slab = (c, x, y, w, h, r, col, deep = 4) => { box(c, x, y + deep, w, h, r, tone(col, -.35)); box(c, x, y, w, h, r, grad(c, x, y, x, y + h, tone(col, .22), col)); box(c, x + r * .5, y + 3, w - r, Math.min(h * .3, 13), 7, 'rgba(255,255,255,.2)'); };
    const txt = (c, s, x, y, size, col = '#fff', align = 'center', edge = null, max = 0) => {
      const font = q => '400 ' + q + 'px "Lilita One", "Arial Rounded MT Bold", sans-serif'; c.font = font(size);
      if (max) { const w = c.measureText(s).width; if (w > max) { size *= max / w; c.font = font(size); } }
      c.textAlign = align; c.textBaseline = 'middle'; if (edge) { c.lineJoin = 'round'; c.lineWidth = size * .24; c.strokeStyle = edge; c.strokeText(s, x, y + size * .05); } c.fillStyle = col; c.fillText(s, x, y);
    };
    const inside = (b, x, y) => x >= b.x && y >= b.y && x <= b.x + b.w && y <= b.y + b.h;
    const button = (c, b, label, col, ink = '#fff', size = 17) => { slab(c, b.x, b.y, b.w, b.h, 13, col); txt(c, label, b.x + b.w / 2, b.y + b.h / 2 + 1, size, ink, 'center', null, b.w - 12); };
    const FX = {
      p: [], words: [], big: null, news: [], shake: 0, spot: () => [api.W / 2, 118, Math.min(api.W - 24, 340)],
      reset() { this.p = []; this.words = []; this.big = null; this.news = []; this.shake = 0; },
      burst(x, y, col, n = 14, v = 170) { for (let i = 0; i < n; i++) { const a = K.r(0, TAU), s = v * K.r(.3, 1); this.p.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - v * .3, g: 380, r: K.r(2, 5.5), t: 0, all: K.r(.35, .75), col, k: 0 }); } },
      confetti(x, y, n = 44, v = 330) { for (let i = 0; i < n; i++) { const a = K.r(-2.8, -.34), s = v * K.r(.4, 1.1); this.p.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: 330, r: K.r(4, 8), t: 0, all: K.r(1, 1.9), col: K.pick(['#ffd43b', '#ff6b8b', '#4dabf7', '#69db7c', '#b197fc', '#ffffff']), k: 1, a: K.r(0, 6), s: K.r(-9, 9) }); } },
      ring(x, y, col, r = 60) { this.p.push({ x, y, vx: 0, vy: 0, g: 0, r, t: 0, all: .45, col, k: 2 }); },
      say(x, y, s, col = '#fff', size = 22) { this.words.push({ x, y, s, col, size, t: 0 }); },
      shout(s, col = '#ffe066', time = 1.1) { this.big = { s, col, t: 0, all: time }; },
      tell(s) { this.news.push({ s, t: 0 }); },
      step(dt) {
        for (const p of this.p) { p.t += dt; p.vy += p.g * dt; if (p.k === 1) { p.vx *= 1 - dt * 1.4; p.vy *= 1 - dt * 1.4; p.a += p.s * dt; } p.x += p.vx * dt; p.y += p.vy * dt; }
        this.p = this.p.filter(p => p.t < p.all); if (this.p.length > 320) this.p.splice(0, this.p.length - 320);
        for (const w of this.words) w.t += dt; this.words = this.words.filter(w => w.t < 1.1); this.shake = Math.max(0, this.shake - dt * 26);
        if (this.big && (this.big.t += dt) > this.big.all) this.big = null; if (this.news[0] && (this.news[0].t += dt) > 2.4) this.news.shift();
      },
      jolt(c, t) { if (this.shake > 0) c.translate(Math.sin(t * 71) * this.shake, Math.cos(t * 83) * this.shake * .7); },
      draw(c) {
        for (const p of this.p) {
          const k = p.t / p.all; c.globalAlpha = 1 - k * k;
          if (p.k === 2) { c.beginPath(); c.arc(p.x, p.y, p.r * (1 - (1 - k) * (1 - k)), 0, TAU); c.lineWidth = 7 * (1 - k); c.strokeStyle = p.col; c.stroke(); }
          else if (p.k === 1) { c.save(); c.translate(p.x, p.y); c.rotate(p.a); c.scale(1, Math.cos(p.a * 2)); c.fillStyle = p.col; c.fillRect(-p.r / 2, -p.r / 2, p.r, p.r * 1.5); c.restore(); }
          else disc(c, p.x, p.y, p.r * (1 - k * .6), p.col);
        }
        for (const w of this.words) { c.globalAlpha = Math.min(1, (1.1 - w.t) * 3); const k = Math.min(1, w.t * 7); txt(c, w.s, clamp(w.x, 60, api.W - 60), w.y - w.t * 42, w.size * (k + Math.sin(k * 3.14) * .35), w.col, 'center', 'rgba(35,25,50,.75)'); }
        c.globalAlpha = 1;
        if (this.big) { const b = this.big, k = Math.min(1, b.t * 5), s = Math.min(46, api.W / 9) * (k + Math.sin(k * 3.14) * .4); c.globalAlpha = Math.min(1, (b.all - b.t) * 5); txt(c, b.s, api.W / 2, api.H * .36, s, b.col, 'center', 'rgba(35,25,50,.85)', api.W - 30); c.globalAlpha = 1; }
        if (this.news[0]) { const n = this.news[0], k = Math.min(1, n.t * 4, (2.4 - n.t) * 4), [x, y1, w] = this.spot(), y = lerp(-60, y1, k); slab(c, x - w / 2, y, w, 42, 20, '#5b3fa8'); star(c, x - w / 2 + 23, y + 21, 11, '#ffd43b', n.t * 2); txt(c, n.s, x + 14, y + 22, 18, '#fff', 'center', null, w - 58); }
      }
    };
    // Goals carry on between visits, one at a time
    const goals = {
      open(id, list) { this.id = id; this.list = list; this.d = K.load(id, { goal: 0, best: 0 }) || {}; this.d.goal = this.d.goal || 0; this.d.best = this.d.best || 0; this.n = 0; },
      now() { const g = this.list[this.d.goal % this.list.length], x = 1 + Math.floor(this.d.goal / this.list.length); return { key: g[0], need: g[1] * x, s: g[2].replace('#', g[1] * x) }; },
      begin() { this.n = 0; FX.tell('Goal: ' + this.now().s); },
      hit(key, n = 1) { const g = this.now(); if (g.key !== key) return; this.n += n; if (this.n < g.need) return; this.d.goal++; this.n = 0; const prize = this.pay ? this.pay() : 25; if (!this.pay) api.add(25); api.sfx('win'); FX.tell('Goal done! +' + prize); FX.confetti(api.W / 2, 130, 26); this.save(); FX.tell('Next: ' + this.now().s); },
      best(v) { if (v > this.d.best) { this.d.best = v; this.save(); } }, save() { K.save(this.id, this.d); }
    };
    // Three cards to choose from between levels
    const deck = {
      on: false, open(head, list, pick, skip) { this.on = true; this.head = head; this.list = list; this.pick = pick; this.skip = skip; this.t = 0; this.sel = -1; },
      spots() {
        const W = api.W, H = api.H, n = this.list.length, wide = W > H * 1.05, out = [];
        for (let i = 0; i < n; i++) { if (wide) { const w = Math.min(230, (W - 60) / n), h = Math.min(250, H - 230); out.push({ x: W / 2 + (i - n / 2) * w + 8, y: H / 2 - h / 2 + 20, w: w - 16, h }); } else { const h = Math.min(108, (H - 250) / n), w = Math.min(W - 32, 380); out.push({ x: (W - w) / 2, y: H / 2 - n * h / 2 + i * h + 10, w, h: h - 12 }); } }
        const last = out[n - 1]; this.no = { x: W / 2 - 80, y: last.y + last.h + 16, w: 160, h: 44 }; return out;
      },
      choose(i) { const q = this.list[i]; if (!q || this.t < .35) return; if (q.lock) { api.sfx('bad'); FX.say(api.W / 2, api.H * .25, 'Not enough coins', '#ffb3b3'); return; } this.on = false; api.sfx('perfect'); FX.confetti(api.W / 2, api.H * .45, 30); this.pick(q); },
      tap(x, y) { const i = this.spots().findIndex(b => inside(b, x, y)); if (i >= 0) this.choose(i); else if (this.skip && this.t > .35 && inside(this.no, x, y)) { this.on = false; api.sfx('tap'); this.skip(); } },
      dir(d) { const n = this.list.length; this.sel = (this.sel + (d === 'left' || d === 'up' ? -1 : 1) + n * 2) % n; api.sfx('tap'); },
      key(k) { if (k >= '1' && k <= '3') this.choose(+k - 1); if (k === ' ' || k === 'Enter') this.choose(Math.max(0, this.sel)); if (k === '0' && this.skip && this.t > .35) { this.on = false; this.skip(); } },
      draw(c) {
        const W = api.W, H = api.H, B = this.spots(), wide = W > H * 1.05; c.fillStyle = 'rgba(28,18,48,' + Math.min(.72, this.t * 3) + ')'; c.fillRect(0, 0, W, H); txt(c, this.head, W / 2, B[0].y - 34, 30, '#ffe066', 'center', 'rgba(30,20,50,.9)', W - 24);
        this.list.forEach((q, i) => {
          const b = B[i], k = clamp(this.t * 5 - i * .5, 0, 1), y = b.y + (1 - k) * 60 + Math.sin(this.t * 2.4 + i) * 2; c.globalAlpha = k * (q.lock ? .55 : 1); if (this.sel === i) box(c, b.x - 5, y - 5, b.w + 10, b.h + 14, 22, '#ffd43b'); slab(c, b.x, y, b.w, b.h, 18, q.col, 6);
          if (wide) { disc(c, b.x + b.w / 2, y + 66, 42, 'rgba(255,255,255,.28)'); q.icon(c, b.x + b.w / 2, y + 66, 30); txt(c, q.name, b.x + b.w / 2, y + 134, 22, '#fff', 'center', 'rgba(0,0,0,.25)', b.w - 16); K_wrap(c, q.text, b.x + b.w / 2, y + 162, b.w - 26, 15, 'center'); if (q.cost) txt(c, q.cost + ' coins', b.x + b.w / 2, y + b.h - 20, 17, '#fff3a8'); }
          else { disc(c, b.x + 48, y + b.h / 2, 33, 'rgba(255,255,255,.28)'); q.icon(c, b.x + 48, y + b.h / 2, 24); txt(c, q.name, b.x + 94, y + 27, 21, '#fff', 'left', 'rgba(0,0,0,.25)', b.w - 110); K_wrap(c, q.text + (q.cost ? '  ' + q.cost + ' coins' : ''), b.x + 94, y + 53, b.w - 108, 15, 'left'); } c.globalAlpha = 1;
        });
        if (this.skip) button(c, this.no, 'Not now', '#7a6a9a');
      }
    };
    const K_wrap = (c, s, x, y, w, size, align) => { c.font = '400 ' + size + 'px "Lilita One", sans-serif'; let row = ''; const rows = []; for (const q of s.split(' ')) { if (c.measureText(row + ' ' + q).width > w && row) { rows.push(row); row = q; } else row += (row ? ' ' : '') + q; } rows.push(row); rows.forEach((r, i) => txt(c, r, x, y + i * size * 1.2, size, '#fff', align)); };
    const KEY = 'cable-car', LINES = [['Meadow line', 0, 1], ['Pine line', 60, 6], ['Lake line', 600, 32], ['Glacier line', 6500, 170], ['Eagle line', 7e4, 900], ['Summit line', 8e5, 5200]], P = [[.07, .93], [.3, .74], [.52, .86], [.6, .55], [.86, .64], [.8, .3], [.53, .13]], COL = ['#e5383b', '#2f9e6e', '#ff922b', '#4c6ef5', '#9c36b5', '#f0b81e'], STEPS = [10, 25, 50, 80, 120];
    const PLACE = [
      { name: 'Mount Merry', sky: ['#4fa8ec', '#a9dbf8', '#eefaff'], far: '#a9c8e6', rock: '#7f9a86', dark: '#5f7d6c', snow: '#ffffff', tree: '#3f7f52', land: '#7cc06a' },
      { name: 'Mount Maple', sky: ['#ff9d6b', '#ffd3a0', '#fff3d6'], far: '#dba9a0', rock: '#a8806a', dark: '#86604f', snow: '#fff3e0', tree: '#d9702e', land: '#d9b25a' },
      { name: 'Mount Lilac', sky: ['#7a7be8', '#c5b2f7', '#ffe3ee'], far: '#b3a5e0', rock: '#8878b0', dark: '#695a94', snow: '#fdf2ff', tree: '#5a8f8a', land: '#8fc9a0' },
      { name: 'Mount Frost', sky: ['#3f8fc9', '#9fd6ee', '#f2fdff'], far: '#a5d3e6', rock: '#7fa3bd', dark: '#5f84a3', snow: '#ffffff', tree: '#5f9aa0', land: '#dff1f8' }];
    const HAIR = ['#6b3a22', '#2b2030', '#e8a14b', '#8a3a2a'], SKIN = ['#f0c39a', '#a8714a', '#ffd9b8', '#8a5a3c'];
    let s, t, L, cars, sel, saveT, gift, giftIn, rush, ice, iceIn, combo, comboT, pushed, away;
    const fmt = n => n < 1e3 ? String(Math.floor(n)) : n < 1e6 ? (n / 1e3).toFixed(n < 1e4 ? 2 : 1) + 'K' : n < 1e9 ? (n / 1e6).toFixed(2) + 'M' : n < 1e12 ? (n / 1e9).toFixed(2) + 'B' : (n / 1e12).toFixed(2) + 'T';
    const fresh = () => ({ coins: 0, all: 0, run: 0, own: [1, 0, 0, 0, 0, 0], m: [0, 0, 0, 0, 0, 0], c: [0, 0, 0, 0, 0, 0], stars: 0, hill: 0, at: 0 });
    const stage = i => STEPS.filter(q => s.c[i] >= q).length, spd = i => .13 * 1.12 ** Math.min(26, s.m[i]) * (1 + Math.max(0, s.m[i] - 26) * .02), pay = i => LINES[i][2] * (1 + s.c[i]) * 1.07 ** s.c[i] * 4 * 2 ** stage(i) * (1 + .15 * s.stars), rate = () => s.own.reduce((a, o, i) => a + (o ? pay(i) * spd(i) : 0), 0);
    const mc = i => Math.ceil((LINES[i][1] || 14) * .6 * 1.62 ** s.m[i] + 8), cc = i => Math.ceil((LINES[i][1] || 14) * .5 * 1.52 ** s.c[i] + 5), fame = () => Math.floor((s.run / 1.5e5) ** .42);
    const lay = () => {
      const W = api.W, H = api.H, wide = W > H * 1.1; if (wide) { const w = Math.min(340, W * .4), rh = (H - 62) / 6; L = { wide, x: W - w, y: 0, w, h: H, map: { x: 0, y: 96, w: W - w, h: H - 100 } }; L.rows = LINES.map((_, i) => ({ x: L.x + 8, y: 54 + i * rh, w: w - 16, h: rh - 7 })); L.b = L.rows.map(r => ({ m: { x: r.x + r.w - 166, y: r.y + 8, w: 78, h: r.h - 18 }, c: { x: r.x + r.w - 84, y: r.y + 8, w: 78, h: r.h - 18 } })); }
      else { const h = 182; L = { wide, x: 0, y: H - h, w: W, h, map: { x: 0, y: 98, w: W, h: H - h - 100 } }; const q = (W - 12) / 6; L.rows = LINES.map((_, i) => ({ x: 6 + i * q + 2, y: L.y + 9, w: q - 4, h: 54 })); const b = { m: { x: 12, y: H - 62, w: W / 2 - 18, h: 50 }, c: { x: W / 2 + 6, y: H - 62, w: W / 2 - 18, h: 50 } }; L.b = LINES.map(() => b); }
      L.move = { x: L.map.x + L.map.w - 134, y: 52, w: 124, h: 44 };
    };
    const pt = i => [L.map.x + P[i][0] * L.map.w, L.map.y + P[i][1] * L.map.h], at = (i, k) => { const a = pt(i), b = pt(i + 1); return [lerp(a[0], b[0], k), lerp(a[1], b[1], k) + Math.sin(k * 3.14) * 11]; }, big = () => clamp(Math.min(L.map.w / 400, L.map.h / 330), .85, 1.5);
    const save = () => { s.at = Date.now(); K.save(KEY, s); }, earn = n => { s.coins += n; s.all += n; s.run += n; api.score(Math.floor(s.all)); };
    function buy(n, f, x, y, col) { if (s.coins < n) { api.sfx('tap'); FX.say(x, y - 20, 'Needs ' + fmt(n - s.coins) + ' more', '#ffd9c9', 17); return; } s.coins -= n; f(); api.sfx('good'); FX.burst(x, y, col, 16, 190); save(); }
    function open(i) { const [x, y] = pt(i + 1), r = L.rows[i]; if (i && !s.own[i - 1]) { api.sfx('tap'); FX.say(r.x + r.w / 2, r.y - 4, 'Open the line before it first', '#fff', 16); return; } buy(LINES[i][1], () => { s.own[i] = 1; api.sfx('win'); FX.shout(LINES[i][0] + '!', '#ffe066', 1.5); FX.confetti(x, y, 40); goals.hit('line'); }, r.x + r.w / 2, r.y + r.h / 2, COL[i]); }
    function speed(i, b) { buy(mc(i), () => { s.m[i]++; goals.hit('up'); FX.say(b.x + b.w / 2, b.y, 'Faster!', '#7dffb0', 18); }, b.x + b.w / 2, b.y + b.h / 2, '#4dabf7'); }
    function seats(i, b) { const g = stage(i); buy(cc(i), () => { s.c[i]++; goals.hit('up'); if (stage(i) > g) { api.sfx('win'); FX.shout('Bigger cabin! Pay x2', '#ffe066', 1.5); FX.confetti(...at(i, cars[i].k), 40); FX.shake = 4; goals.hit('cabin'); } else FX.say(b.x + b.w / 2, b.y, 'More seats!', '#7dffb0', 18); }, b.x + b.w / 2, b.y + b.h / 2, '#69db7c'); }
    function push(i, n) { const o = cars[i], [x, y] = at(i, o.k); o.b = Math.min(3.2, o.b + n); o.sw = 1; api.sfx('tap'); FX.burst(x, y + 14, '#ffffff', 6, 110); combo = comboT > 0 ? combo + 1 : 1; comboT = 1.1; goals.hit('push'); pushed++; if (combo % 10 === 0) { const g = Math.max(5, Math.floor(rate() * 2)); earn(g); FX.say(x, y - 26, combo + ' pushes! +' + fmt(g), '#ffe066', 22); api.sfx('perfect'); } }
    function travel() { const g = fame(); if (g < 1) return; const next = PLACE[(s.hill + 1) % PLACE.length]; deck.open('Move to a new mountain?', [{ name: next.name, text: 'Start again with ' + g + (g === 1 ? ' new star.' : ' new stars.') + ' Every star adds 15% to all pay, for ever.', col: '#7a55c9', icon: (c, x, y, z) => star(c, x, y, z, '#ffd43b') }], () => { const n = fresh(); n.stars = s.stars + g; n.hill = s.hill + 1; n.all = s.all; s = n; cars = LINES.map(() => ({ k: 0, d: 1, b: 0, sw: 0 })); sel = 0; gift = ice = null; rush = 0; goals.hit('move'); FX.shout(next.name, '#ffe066', 1.8); save(); }, () => {}); }

    // ---------- Drawing ----------
    const q = (x, y) => [L.map.x + x * L.map.w, L.map.y + y * L.map.h];
    function hill(c) {
      const W = api.W, H = api.H, M = L.map, p = PLACE[s.hill % PLACE.length], end = M.y + M.h + 8; c.fillStyle = grad(c, 0, 0, 0, end, ...p.sky); c.fillRect(0, 0, W, H); const [sx, sy] = [M.x + M.w * .16, M.y + 24]; glow(c, sx, sy, 130, '#fff3b0', .9); disc(c, sx, sy, 24, '#fffbe6');
      for (let i = 0; i < 6; i++) { const x = M.x + (i * 197 + t * (5 + i % 3 * 3)) % (M.w + 200) - 100, y = M.y + 6 + i * 47 % (M.h * .42), r = 14 + i % 3 * 4; for (const [a, b, z] of [[0, 0, 1], [1.1, .3, .75], [-1.1, .35, .7]]) disc(c, x + a * r, y + b * r, r * z, 'rgba(255,255,255,.7)'); }
      poly(c, [q(-.1, 1.05), q(.02, .62), q(.13, .72), q(.3, .38), q(.44, .62), q(.66, .4), q(.86, .58), q(1.1, .34), q(1.1, 1.05)], p.far); poly(c, [q(.3, .38), q(.37, .51), q(.3, .47), q(.25, .52), q(.21, .52)], 'rgba(255,255,255,.75)');
      poly(c, [q(.12, 1.05), q(.3, .8), q(.36, .62), q(.44, .5), q(.5, .14), q(.56, .12), q(.68, .26), q(.76, .31), q(.88, .34), q(.92, .62), q(1.05, .8), q(1.1, 1.05)], p.rock); poly(c, [q(.56, .12), q(.68, .26), q(.76, .31), q(.88, .34), q(.92, .62), q(1.05, .8), q(1.1, 1.05), q(.7, 1.05), q(.66, .7), q(.72, .5), q(.6, .34)], p.dark);
      poly(c, [q(.5, .14), q(.56, .12), q(.68, .26), q(.76, .31), q(.88, .34), q(.89, .4), q(.8, .39), q(.73, .43), q(.68, .36), q(.61, .42), q(.57, .33), q(.51, .4), q(.47, .32)], p.snow); poly(c, [q(.56, .12), q(.68, .26), q(.76, .31), q(.88, .34), q(.89, .4), q(.8, .39), q(.73, .43), q(.68, .36), q(.61, .42), q(.59, .3)], 'rgba(120,150,200,.22)'); for (const [a, b, d, e] of [[.42, .6, .47, .72], [.52, .5, .5, .63], [.78, .52, .75, .64], [.86, .5, .88, .6]]) line(c, [q(a, b), q(d, e)], 3, 'rgba(255,255,255,.16)');
      c.beginPath(); c.moveTo(M.x - 10, end + 9); for (let i = 0; i <= 20; i++) c.lineTo(...q(i / 20, .9 + Math.sin(i * .7) * .025 - (i > 13 ? (i - 13) * .02 : 0))); c.lineTo(M.x + M.w + 10, end + 9); c.fillStyle = grad(c, 0, M.y + M.h * .8, 0, end, p.land, tone(p.land, -.2)); c.fill(); oval(c, ...q(.45, .97), M.w * .1, 8, '#7ccbee'); oval(c, ...q(.43, .965), M.w * .04, 2.5, 'rgba(255,255,255,.7)');
      const z = big(); for (let i = 0; i < 34; i++) { const a = (i * 37 % 100) / 100, b = .72 + (i * 23 % 27) / 100, [x, y] = q(a, b), h = (15 + i % 4 * 4) * z, w = Math.sin(t * 1.4 + i) * 1.2, f = i % 2 ? p.tree : tone(p.tree, .14); if (a < .34 && b < .8 - a * .1) continue; line(c, [[x, y], [x, y - h * .3]], 3, '#6b4a35'); for (let k = 0; k < 3; k++) poly(c, [[x - h * (.4 - k * .09), y - h * (.2 + k * .26)], [x + w * k * .5, y - h * (.62 + k * .24)], [x + h * (.4 - k * .09), y - h * (.2 + k * .26)]], tone(f.startsWith('#') ? f : p.tree, k * .09)); }
      if (s.hill % 4 === 3) for (let i = 0; i < 40; i++) disc(c, M.x + (i * 83 + Math.sin(t + i) * 14) % M.w, M.y + (i * 59 + t * (22 + i % 4 * 6)) % M.h, 1.8, '#fff');
    }
    function person(c, x, y, z, i) { const h = Math.abs(Math.sin(t * 3 + i * 1.7)) * 2.4; box(c, x - 3.6 * z, y - 9 * z - h, 7.2 * z, 9 * z, 3 * z, COL[(i * 5 + 1) % 6]); disc(c, x, y - 12 * z - h, 3.6 * z, SKIN[i % 4]); c.beginPath(); c.arc(x, y - 12.6 * z - h, 3.7 * z, Math.PI, TAU); c.fillStyle = HAIR[i % 4]; c.fill(); }
    function station(c, i) {
      if (i && !s.own[i - 1]) { if (i > 1 && !s.own[i - 2]) return; const [x, y] = pt(i), z = big(); c.globalAlpha = .55; box(c, x - 18 * z, y + 2 * z, 36 * z, 24 * z, 5, '#fff'); c.globalAlpha = 1; txt(c, '?', x, y + 14 * z, 20 * z, '#7a8aa5'); return; }
      const [x, y] = pt(i), z = big(), col = COL[i % 6]; oval(c, x, y + 27 * z, 30 * z, 6 * z, 'rgba(30,50,60,.25)'); box(c, x - 20 * z, y + 4 * z, 40 * z, 24 * z, 4 * z, grad(c, 0, y, 0, y + 28 * z, '#fff6e2', '#e8d2a8')); box(c, x - 5 * z, y + 13 * z, 10 * z, 15 * z, 3 * z, '#8a5a3c'); for (const a of [-13, 13]) box(c, x + a * z - 3.5 * z, y + 11 * z, 7 * z, 7 * z, 2, '#8fd0f0'); poly(c, [[x - 26 * z, y + 6 * z], [x - 15 * z, y - 9 * z], [x + 15 * z, y - 9 * z], [x + 26 * z, y + 6 * z]], col); poly(c, [[x, y - 9 * z], [x + 15 * z, y - 9 * z], [x + 26 * z, y + 6 * z], [x, y + 6 * z]], 'rgba(0,0,0,.12)'); line(c, [[x - 8 * z, y - 9 * z], [x - 8 * z, y - 25 * z]], 2, '#6b7280'); const f = Math.sin(t * 6 + i) * 2; poly(c, [[x - 8 * z, y - 25 * z], [x + 5 * z, y - 21 * z + f], [x - 8 * z, y - 16 * z]], '#fff'); disc(c, x, y, 6 * z, '#4a5568'); disc(c, x + Math.cos(t * 4) * 3 * z, y + Math.sin(t * 4) * 3 * z, 1.6 * z, '#fff'); for (let k = 0; k < 2 + i % 2; k++) person(c, x + (24 + k * 9) * z * (i % 2 ? -1 : 1), y + 28 * z, z, i * 3 + k);
    }
    function cabin(c, i, x, y, z, turn, col) { // z is the size
      const g = stage(i), w = 17 + Math.min(12, s.c[i] * .3) + g * 2; c.save(); c.translate(x, y); c.scale(z, z); disc(c, -5, 0, 3, '#39455c'); disc(c, 5, 0, 3, '#39455c'); c.rotate(turn); line(c, [[0, 0], [0, 12]], 3, '#4a5568'); box(c, -w, 11, w * 2, 28, 9, tone(col, -.3)); box(c, -w, 10, w * 2, 26, 9, grad(c, 0, 10, 0, 36, tone(col, .3), col)); const n = w > 23 ? 3 : 2, a = (w * 2 - 8) / n; for (let k = 0; k < n; k++) { const X = -w + 5 + k * a; box(c, X, 14, a - 2.5, 12, 3, '#d9f3ff'); const m = i * 2 + k; disc(c, X + a / 2 - 1, 21, 4, SKIN[m % 4]); c.beginPath(); c.arc(X + a / 2 - 1, 20.4, 4.1, Math.PI, TAU); c.fillStyle = HAIR[(m + 1) % 4]; c.fill(); box(c, X, 14, a - 2.5, 4, 2, 'rgba(255,255,255,.4)'); } c.fillStyle = 'rgba(255,255,255,.85)'; c.fillRect(-w + 1, 29, w * 2 - 2, 2.4); for (let k = 0; k < g; k++) star(c, (k - (g - 1) / 2) * 9, 8, 5, '#ffd43b'); c.restore();
    }
    function drawGift(c) { const z = big(), b = Math.sin(t * 2.4) * 7, x = gift.x, y = gift.y + b; glow(c, x, y + 14, 60 * z, '#ffe066', .5); line(c, [[x - 9 * z, y + 12 * z], [x - 6 * z, y + 32 * z]], 1.6, '#7a5236'); line(c, [[x + 9 * z, y + 12 * z], [x + 6 * z, y + 32 * z]], 1.6, '#7a5236'); orb(c, x, y, 19 * z, gift.k ? '#ff6b9d' : '#ffb52e'); oval(c, x, y, 7 * z, 19 * z, 'rgba(255,255,255,.4)'); slab(c, x - 11 * z, y + 30 * z, 22 * z, 17 * z, 4, '#e5505a', 3); box(c, x - 2 * z, y + 30 * z, 4 * z, 17 * z, 0, '#fff'); if (gift.t > 1) txt(c, 'Tap me!', x, y - 29 * z, 15, '#fff', 'center', 'rgba(50,40,80,.8)'); }
    function panel(c) {
      const W = api.W, H = api.H; if (L.wide) { c.fillStyle = grad(c, L.x, 0, L.x, H, '#fff6e2', '#f2dfbd'); c.fillRect(L.x, 0, L.w, H); c.fillStyle = 'rgba(90,60,30,.18)'; c.fillRect(L.x - 5, 0, 5, H); txt(c, PLACE[s.hill % 4].name, L.x + L.w / 2, 30, 21, '#7a5236'); } else { box(c, 0, L.y, W, L.h + 30, 22, grad(c, 0, L.y, 0, H, '#fff6e2', '#f2dfbd')); }
      LINES.forEach(([name, cost], i) => {
        const r = L.rows[i], own = s.own[i], can = !own && (!i || s.own[i - 1]), rich = can && s.coins >= cost;
        if (L.wide) { slab(c, r.x, r.y, r.w, r.h, 14, own ? '#fffdf7' : can ? rich ? '#ffd76a' : '#ffecb8' : '#dccfb4', 4); cabin(c, i, r.x + 32, r.y + r.h / 2 - 22, .82, 0, own || can ? COL[i] : '#a89c86'); if (!own) { txt(c, name, r.x + 66, r.y + r.h * .5, 18, own || can ? '#5a4030' : '#94876e', 'left'); txt(c, can ? 'Open ' + fmt(cost) : 'Later', r.x + r.w - 14, r.y + r.h * .5, 17, rich ? '#2f7a4a' : '#94876e', 'right'); return; } txt(c, name, r.x + 66, r.y + r.h * .27, 15, '#5a4030', 'left', null, r.w - 240); txt(c, fmt(pay(i)) + ' a trip', r.x + 66, r.y + r.h * .53, 13, '#8a7355', 'left', null, r.w - 240); bar(c, i, r.x + 66, r.y + r.h * .74, r.w - 240); buttons(c, i); }
        else { const on = sel === i; slab(c, r.x, r.y + (on ? -3 : 0), r.w, r.h, 12, on ? '#ffffff' : own ? '#f7ead0' : rich ? '#ffd76a' : can ? '#ffecb8' : '#dccfb4', on ? 6 : 3); if (on) { c.lineWidth = 3; c.strokeStyle = COL[i]; rounded(c, r.x, r.y - 3, r.w, r.h, 12); c.stroke(); } cabin(c, i, r.x + r.w / 2, r.y - (own ? 1 : 2), own ? .8 : .66, 0, own || can ? COL[i] : '#a89c86'); txt(c, own ? fmt(pay(i)) : can ? fmt(cost) : '?', r.x + r.w / 2, r.y + r.h - 11, 13, rich ? '#2f7a4a' : '#7a6045', 'center', null, r.w - 6); }
      });
      if (!L.wide) { const i = sel, y = L.y + 88; txt(c, LINES[i][0], 16, y, 19, '#5a4030', 'left'); if (s.own[i]) { txt(c, fmt(pay(i)) + ' a trip', W - 16, y - 8, 14, '#8a7355', 'right'); bar(c, i, W - 146, y + 6, 130); buttons(c, i); } else { const can = !i || s.own[i - 1], rich = can && s.coins >= LINES[i][1], b = { x: 12, y: H - 62, w: W - 24, h: 50 }; button(c, b, can ? 'Open this line: ' + fmt(LINES[i][1]) : 'Open the line before it first', rich ? '#2f9e6e' : '#b3a589', '#fff', 20); } }
    }
    function bar(c, i, x, y, w) { const n = STEPS.find(v => v > s.c[i]), p = [0, ...STEPS].filter(v => v <= s.c[i]).pop(); box(c, x, y, w, 8, 4, 'rgba(90,60,30,.2)'); box(c, x, y, w * (n ? (s.c[i] - p) / (n - p) : 1), 8, 4, '#ffb52e'); if (n) star(c, x + w, y + 4, 8, '#ffb52e'); }
    function buttons(c, i) { const b = L.b[i]; for (const [r, l, v, col] of [[b.m, 'Speed', mc(i), '#3f83ee'], [b.c, 'Seats', cc(i), '#2f9e6e']]) { const ok = s.coins >= v; slab(c, r.x, r.y, r.w, r.h, 11, ok ? col : '#c9bca0', 4); if (L.wide) { txt(c, l, r.x + r.w / 2, r.y + r.h * .33, 15, '#fff'); txt(c, fmt(v), r.x + r.w / 2, r.y + r.h * .7, 15, ok ? '#fff3a8' : '#fff'); } else { txt(c, l + ' ' + (l === 'Speed' ? s.m[i] : s.c[i]), r.x + 14, r.y + r.h / 2, 18, '#fff', 'left'); txt(c, fmt(v), r.x + r.w - 12, r.y + r.h / 2, 18, ok ? '#fff3a8' : '#fff', 'right'); } } }
    return {
      calm: true, noSwipe: true,
      start() {
        t = 0; FX.reset(); deck.on = false; const old = K.load(KEY, fresh()) || {}; s = { ...fresh(), ...old }; if (old.run == null) s.run = s.all; goals.open('cable-car-goals', [['push', 10, 'push the cars # times'], ['up', 5, 'buy # upgrades'], ['line', 1, 'open # new lines'], ['cabin', 1, 'fill # stars on a cabin'], ['gift', 2, 'catch # gift balloons'], ['up', 15, 'buy # upgrades'], ['move', 1, 'move to # new mountains'], ['line', 3, 'open # new lines']]); goals.pay = () => { const g = Math.max(30, Math.floor(rate() * 20)); earn(g); return fmt(g) + ' coins'; };
        cars = LINES.map(() => ({ k: 0, d: 1, b: 0, sw: 0 })); sel = 0; saveT = 0; gift = null; giftIn = 14; rush = 0; ice = null; iceIn = 40; combo = 0; comboT = 0; pushed = 0; lay(); FX.spot = () => [L.map.x + L.map.w / 2, 104, Math.min(L.map.w - 20, 340)]; const gone = s.at ? Math.min(8 * 3600, (Date.now() - s.at) / 1000) : 0; if (gone > 60) { const g = Math.floor(rate() * gone * .5); if (g > 0) { earn(g); FX.tell('While you were away: +' + fmt(g)); } } api.score(Math.floor(s.all)); goals.begin();
      },
      tap(x, y) {
        if (deck.on) return deck.tap(x, y); lay(); if (fame() > 0 && inside(L.move, x, y)) return travel(); if (gift && Math.hypot(gift.x - x, gift.y + 14 - y) < 46 * big()) { FX.burst(gift.x, gift.y + 14, '#ffd43b', 34, 300); FX.confetti(gift.x, gift.y, 30); api.sfx('win'); goals.hit('gift'); if (gift.k) { rush = 15; FX.shout('Rush hour! Pay x3', '#ff9fc0', 1.6); } else { const g = Math.max(25, Math.floor(rate() * 20)); earn(g); FX.say(gift.x, gift.y, '+' + fmt(g), '#ffe066', 30); } gift = null; giftIn = K.r(22, 38); return; }
        for (let i = 0; i < 6; i++) { if (L.wide) { if (!s.own[i]) { if (inside(L.rows[i], x, y)) return open(i); continue; } if (inside(L.b[i].m, x, y)) return speed(i, L.b[i].m); if (inside(L.b[i].c, x, y)) return seats(i, L.b[i].c); } else if (inside({ ...L.rows[i], h: 62 }, x, y)) { sel = i; api.sfx('tap'); return; } }
        if (!L.wide && y > H0()) { if (!s.own[sel]) return open(sel); if (inside(L.b[sel].m, x, y)) return speed(sel, L.b[sel].m); if (inside(L.b[sel].c, x, y)) return seats(sel, L.b[sel].c); return; }
        let best = null; cars.forEach((o, i) => { if (!s.own[i]) return; const [a, b] = at(i, o.k), d = Math.hypot(a - x, b + 20 - y); if (d < 50 && (!best || d < best[0])) best = [d, i]; }); if (best) { const i = best[1]; if (ice && ice.i === i) { ice.n--; const [a, b] = at(i, cars[i].k); FX.burst(a, b + 20, '#d6f6ff', 16, 200); api.sfx('flip'); if (ice.n <= 0) { const g = Math.max(10, Math.floor(rate() * 12)); earn(g); FX.say(a, b - 20, 'Ice gone! +' + fmt(g), '#c5f0ff', 22); api.sfx('good'); ice = null; iceIn = K.r(35, 60); } return; } push(i, 1.1); } else if (y > L.map.y && (!L.wide || x < L.x)) { cars.forEach((o, i) => { if (s.own[i]) o.b = Math.min(3, o.b + .25); }); api.sfx('tap'); FX.ring(x, y, '#ffffff', 34); }
      },
      dir(d) { if (deck.on) return deck.dir(d); sel = clamp(sel + (d === 'right' || d === 'down' ? 1 : -1), 0, 5); },
      key(k) { if (deck.on) return deck.key(k); lay(); if (k === ' ') { const i = s.own.map((o, n) => o ? n : -1).filter(n => n >= 0); push(K.pick(i), 1.1); } if (k >= '1' && k <= '6') { const i = k - 1; sel = i; if (!s.own[i]) open(i); else if (mc(i) < cc(i)) speed(i, L.b[i].m); else seats(i, L.b[i].c); } },
      step(dt) {
        t += dt; FX.step(dt); lay(); if (deck.on) deck.t += dt; comboT -= dt; rush = Math.max(0, rush - dt);
        cars.forEach((o, i) => { o.sw = Math.max(0, o.sw - dt); if (!s.own[i] || (ice && ice.i === i)) return; o.b = Math.max(0, o.b - dt * .9); o.k += o.d * spd(i) * (1 + o.b) * dt; if (o.k > 1 || o.k < 0) { o.k = clamp(o.k, 0, 1); o.d *= -1; const g = pay(i) * (rush ? 3 : 1), [x, y] = at(i, o.k); earn(g); if (spd(i) < 1.2 || Math.random() < .3) FX.say(x, y - 16, '+' + fmt(g), rush ? '#ffb0d0' : '#ffe066', 17); if (i === sel || s.own.reduce((a, b) => a + b) < 3) FX.burst(x, y + 10, '#ffd43b', 5, 90); } });
        if (gift) { gift.t += dt; gift.x += dt * gift.d * 26; if (gift.x < L.map.x - 40 || gift.x > L.map.x + L.map.w + 40) { gift = null; giftIn = K.r(18, 30); } } else if ((giftIn -= dt) <= 0) { const d = Math.random() < .5 ? 1 : -1; gift = { x: d > 0 ? L.map.x - 30 : L.map.x + L.map.w + 30, y: L.map.y + L.map.h * K.r(.08, .34), d, k: Math.random() < .4 ? 1 : 0, t: 0 }; }
        if (ice) { if ((ice.t -= dt) <= 0) { ice = null; iceIn = K.r(35, 60); } } else if ((iceIn -= dt) <= 0 && s.own[2]) { const l = s.own.map((o, n) => o ? n : -1).filter(n => n >= 0); ice = { i: K.pick(l), n: 3, t: 15 }; FX.tell('A cable froze. Tap the car!'); } if ((saveT += dt) > 4) { saveT = 0; save(); }
      },
      draw(c) {
        lay(); const M = L.map, z = big(); c.save(); FX.jolt(c, t); hill(c); for (let i = 0; i < 6; i++) if (s.own[i]) { const p = [...Array(13)].map((_, k) => at(i, k / 12)); line(c, p.map(([x, y]) => [x, y + 5]), 1.4, 'rgba(50,60,80,.45)'); line(c, p, 2.8, '#3f4a60'); for (const k of [.36, .7]) { const [x, y] = at(i, k); line(c, [[x, y], [x, y + 34 * z]], 4 * z, '#77839a'); line(c, [[x - 7 * z, y], [x + 7 * z, y]], 3, '#59657d'); } } else if (!i || s.own[i - 1]) { c.setLineDash([5, 8]); line(c, [pt(i), pt(i + 1)], 2.5, 'rgba(255,255,255,.8)'); c.setLineDash([]); } P.forEach((_, i) => station(c, i));
        cars.forEach((o, i) => { if (!s.own[i]) return; const [x, y] = at(i, o.k), r = Math.sin(t * 3 + i) * .06 * (1 + o.b) + Math.sin(o.sw * 20) * o.sw * .25; if (rush) glow(c, x, y + 20, 48 * z, '#ff8fc0', .6); if (o.b > .4) for (let k = 1; k < 4; k++) line(c, [[x - o.d * (24 + k * 9) * z, y + (12 + k * 6) * z], [x - o.d * (36 + k * 9 + o.b * 5) * z, y + (12 + k * 6) * z]], 2.5, 'rgba(255,255,255,.7)'); cabin(c, i, x, y, z, r, COL[i]); if (ice && ice.i === i) { box(c, x - 26 * z, y - 2, 52 * z, 46 * z, 9, 'rgba(195,240,255,.7)'); for (const k of [-14, 0, 14]) poly(c, [[x + (k - 5) * z, y + 43 * z], [x + (k + 5) * z, y + 43 * z], [x + k * z, y + 56 * z]], '#d6f6ff'); txt(c, 'Tap x' + ice.n, x, y - 14, 17, '#fff', 'center', 'rgba(40,90,130,.85)'); } });
        if (gift) drawGift(c); c.restore(); if (rush) { c.lineWidth = 8; c.strokeStyle = 'rgba(255,110,170,' + (.4 + Math.sin(t * 8) * .25) + ')'; c.strokeRect(M.x + 4, 4, M.w - 8, M.y + M.h - 4); txt(c, 'Rush hour x3   ' + Math.ceil(rush), M.x + M.w / 2, M.y + 60, 21, '#ffb0d0', 'center', 'rgba(70,20,60,.85)'); }
        panel(c); slab(c, M.x + 8, 52, Math.min(214, M.w - 156), 44, 15, '#33456e'); orb(c, M.x + 30, 74, 12, '#ffc02e'); txt(c, fmt(s.coins), M.x + 49, 67, 21, '#ffe99a', 'left'); txt(c, fmt(rate() * (rush ? 3 : 1)) + ' a second', M.x + 49, 86, 12, '#c9d8f5', 'left'); const g = fame(); if (g > 0) { button(c, L.move, 'New mountain', Math.sin(t * 5) > 0 ? '#9468e8' : '#7a55c9', '#fff', 15); star(c, L.move.x + 6, L.move.y + 2, 13, '#ffd43b', t); txt(c, '+' + g, L.move.x + 24, L.move.y - 1, 14, '#ffe066', 'left', 'rgba(50,30,90,.8)'); } else { slab(c, L.move.x + 40, 52, 84, 44, 15, '#33456e'); star(c, L.move.x + 60, 74, 12, '#ffd43b'); txt(c, String(s.stars), L.move.x + 92, 75, 20, '#fff'); }
        if (pushed < 3 && t > 2 && !deck.on) { const [x, y] = at(0, cars[0].k); txt(c, 'Tap the car!', x + 30, y - 24 + Math.sin(t * 5) * 4, 19, '#fff', 'center', 'rgba(40,50,90,.85)'); } FX.draw(c); if (deck.on) deck.draw(c);
      }
    };
    function H0() { return L.y + 66; }
  }
});
