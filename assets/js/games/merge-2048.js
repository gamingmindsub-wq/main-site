/* 2048: every tile is a building. Join two of the same to build a bigger one, and watch your kingdom grow behind the board. */
GML.register('merge-2048', {
  title: '2048',
  hint: 'Swipe or use the arrow keys. Two matching buildings join into a bigger one. Join next to ice to break it.',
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
      hit(key, n = 1) { const g = this.now(); if (g.key !== key) return; this.n += n; if (this.n < g.need) return; this.d.goal++; this.n = 0; api.add(25); api.sfx('win'); FX.tell('Goal done! +25'); FX.confetti(api.W / 2, 130, 26); this.save(); FX.tell('Next: ' + this.now().s); },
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
    const NAME = ['', 'Tent', 'Hut', 'Cottage', 'Barn', 'Windmill', 'Bell Tower', 'Market', 'Fort', 'Castle', 'Palace', 'Sky Castle', 'Star Tower', 'Sun Tower', 'Moon Gate'];
    const COL = ['', '#fff0cf', '#ffdf8f', '#ffc247', '#ff9f6b', '#ff7d92', '#e65fa8', '#a877f0', '#6f86f5', '#3f9df0', '#22b8b0', '#2fa863', '#2b2f77', '#d9482f', '#4a2a6b'];
    const HELP = [{ id: 'undo', t: 'Undo', col: '#4d7fe0' }, { id: 'smash', t: 'Smash', col: '#e0623f' }, { id: 'mix', t: 'Mix', col: '#8b5fd0' }];
    let t, cells, gone, L, help, back, best, moves, chain, aimSmash, from, stuckAt, high, won, ice;
    const lv = v => Math.round(Math.log2(v)), pickCol = v => COL[Math.min(COL.length - 1, lv(v))], title = v => NAME[Math.min(NAME.length - 1, lv(v))];

    const lay = () => {
      const W = api.W, H = api.H, wide = W > H * 1.1; let B;
      if (wide) { B = Math.min(H - 76, W * .56); L = { B, x: W - B - Math.max(18, (W * .52 - B) / 2), y: 58 + (H - 76 - B) / 2 }; L.px = 18; L.pw = L.x - 36; } else { B = Math.min(W - 20, H - 226); L = { B, x: (W - B) / 2, y: H - B - 78 }; L.px = 12; L.pw = W - 24; }
      L.wide = wide; L.g = B * .025; L.s = (B - L.g * 5) / 4; const w = Math.min(112, (L.pw - 16) / 3), bx = L.px + (L.pw - w * 3 - 16) / 2, y = wide ? H - 66 : H - 60; L.btn = HELP.map((h, i) => ({ ...h, x: bx + i * (w + 8), y, w, h: 46 })); L.end = { x: L.x + B / 2 - 80, y: L.y + B / 2 + 24, w: 160, h: 48 };
      L.ground = wide ? H - 86 : L.y - 8;
    };
    const spot = i => [L.x + L.g + (i % 4 + .5) * (L.s + L.g) - L.g / 2, L.y + L.g + (Math.floor(i / 4) + .5) * (L.s + L.g) - L.g / 2];
    const free = () => cells.map((q, i) => q ? -1 : i).filter(i => i >= 0);
    const spawn = (v, cold) => { const o = free(); if (!o.length) return; const i = K.pick(o); cells[i] = { v: v || (Math.random() < .9 ? 2 : 4), cx: i % 4, cy: Math.floor(i / 4), k: 0, pop: 0, cold }; };

    // Slide everything one way. Ice stays where it is and acts as a wall. Returns null when nothing moves.
    function slide(d, list) {
      const next = Array(16).fill(null), dead = [], joined = []; let moved = false;
      for (let k = 0; k < 4; k++) {
        const row = [0, 1, 2, 3].map(n => d === 'left' || d === 'right' ? k * 4 + n : n * 4 + k); if (d === 'right' || d === 'down') row.reverse(); let at = 0, last = null;
        row.forEach((i, n) => {
          const q = list[i]; if (!q) return; if (q.cold) { next[i] = q; at = n + 1; last = null; return; }
          if (last && last.q.v === q.v && !last.done) { dead.push({ q, to: last.i }); joined.push(last.i); last.done = true; moved = true; return; }
          const to = row[at++]; next[to] = q; if (to !== i) moved = true; last = { q, i: to, done: false };
        });
      }
      return moved ? { next, dead, joined } : null;
    }
    const stuck = () => !['left', 'right', 'up', 'down'].some(d => slide(d, cells));
    const snap = () => back.push({ cells: cells.map(q => q && { v: q.v, cold: q.cold }), chain, moves }) > 12 && back.shift();
    function build(v, x, y) {
      if (v <= high) return; high = v; goals.best(v); FX.confetti(x, y, 30); if (v >= 8) { FX.shout(title(v) + '!', '#ffe066', 1.2); api.sfx('win'); } if (v === 2048 && !won) { won = true; api.add(500); FX.tell('2048! Keep building'); }
      if (v >= 64) { const id = K.pick(['undo', 'smash', 'mix']); help[id]++; FX.tell('Gift: one more ' + id); }
    }
    function dirGo(d) {
      if (stuckAt) return; lay(); const r = slide(d, cells); if (!r) { FX.shake = 3; api.sfx('tap'); return; } snap(); cells = r.next; moves++; let gain = 0;
      for (const o of r.dead) { o.q.tx = o.to % 4; o.q.ty = Math.floor(o.to / 4); o.q.t = 0; gone.push(o.q); }
      for (const i of r.joined) {
        const q = cells[i], [x, y] = spot(i); q.v *= 2; q.pop = 1; gain += q.v; goals.hit('v' + q.v); goals.hit('join'); FX.burst(x, y, pickCol(q.v), 10 + lv(q.v) * 2, 130 + lv(q.v) * 14); FX.say(x, y - 10, '+' + q.v, '#fff', 17 + lv(q.v)); build(q.v, x, y);
        for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const cx = i % 4 + a, cy = Math.floor(i / 4) + b, j = cy * 4 + cx; if (cx >= 0 && cx < 4 && cy >= 0 && cy < 4 && cells[j] && cells[j].cold) { cells[j].cold = false; const [u, w] = spot(j); FX.burst(u, w, '#c5f0ff', 22, 220); FX.say(u, w, 'Ice broken! +20', '#c5f0ff'); api.add(20); goals.hit('ice'); } }
      }
      chain = r.joined.length ? chain + 1 : 0; if (r.joined.length > 1) { gain += r.joined.length * 5; FX.say(L.x + L.B / 2, L.y + 20, r.joined.length + ' joins at once!', '#7dffb0', 24); goals.hit('double'); FX.shake = 4; }
      if (gain) { api.add(gain); api.sfx(r.joined.length > 1 ? 'perfect' : 'good'); } else api.sfx('flip');
      const cold = high >= 32 && moves - ice > 15 && free().length > 4 && cells.filter(q => q && q.cold).length < 3; if (cold) { ice = moves; FX.tell('Brr! An icy building'); } spawn(cold ? K.pick([2, 4, 8]) : 0, cold); check();
    }
    function check() { if (!stuck()) { stuckAt = 0; return; } if (help.smash || help.mix || (help.undo && back.length)) { stuckAt = .001; api.sfx('bad'); } else { stuckAt = .001; api.sfx('bad'); FX.shout('No moves left', '#ff9f9f', 1.4); } }
    const finish = () => api.over('Your kingdom grew as far as the ' + title(Math.max(...cells.filter(Boolean).map(q => q.v))) + '.');
    const helpless = () => !help.smash && !help.mix && !(help.undo && back.length);
    function use(id) {
      if (id !== 'smash') aimSmash = false; if (!help[id] || (id === 'undo' && !back.length)) { api.sfx('bad'); FX.tell(id === 'undo' && help.undo ? 'Nothing to undo' : 'None left. Build bigger for more'); return; }
      if (id === 'undo') { const b = back.pop(); cells = b.cells.map((q, i) => q && { ...q, cx: i % 4, cy: Math.floor(i / 4), k: 1, pop: .6 }); chain = b.chain; help.undo--; gone = []; api.sfx('flip'); stuckAt = 0; }
      if (id === 'mix') { snap(); const q = K.shuffle(cells); cells = q; q.forEach(o => { if (o) o.pop = .8; }); help.mix--; api.sfx('flip'); FX.ring(L.x + L.B / 2, L.y + L.B / 2, '#b197fc', L.B * .6); check(); }
      if (id === 'smash') { aimSmash = !aimSmash; api.sfx('tap'); }
    }
    function smash(i) { const q = cells[i]; if (!q) return; snap(); cells[i] = null; help.smash--; aimSmash = false; const [x, y] = spot(i); FX.burst(x, y, pickCol(q.v), 30, 300); FX.ring(x, y, '#ffd43b', 80); FX.shake = 9; api.sfx('perfect'); if (!cells.some(Boolean)) spawn(); check(); }

    // ---------- Buildings: x is the middle, y the ground, s the height ----------
    function building(c, n, x, y, s) {
      const R = (a, b, w, h, col) => { c.fillStyle = grad(c, x + a * s, 0, x + (a + w) * s, 0, tone(col, .14), tone(col, -.1)); c.fillRect(x + a * s, y - (b + h) * s, w * s + .5, h * s + .5); }, T = (a, b, w, h, col) => { poly(c, [[x + a * s, y - b * s], [x + (a + w / 2) * s, y - (b + h) * s], [x + (a + w) * s, y - b * s]], col); poly(c, [[x + (a + w / 2) * s, y - b * s], [x + (a + w / 2) * s, y - (b + h) * s], [x + (a + w) * s, y - b * s]], 'rgba(0,0,0,.13)'); };
      const D = (a, w, h, b = 0) => { box(c, x + (a - w / 2) * s, y - (h + b) * s, w * s, h * s, w * s * .5, '#6b4030'); c.fillStyle = '#6b4030'; c.fillRect(x + (a - w / 2) * s, y - (h * .5 + b) * s, w * s, h * .5 * s); }, O = (a, b, r = .05) => { box(c, x + (a - r) * s, y - (b + r * 1.3) * s, r * 2 * s, r * 2.6 * s, r * s * .6, '#fff2a8'); }, F = (a, b, col) => { line(c, [[x + a * s, y - b * s], [x + a * s, y - (b + .2) * s]], Math.max(1, s * .02), '#7a5a48'); const f = Math.sin(t * 6 + a * 9) * .02; poly(c, [[x + a * s, y - (b + .2) * s], [x + (a + .17) * s, y - (b + .15 + f) * s], [x + a * s, y - (b + .09) * s]], col); };
      const C = (a, b, w, col, m = 4) => { for (let i = 0; i < m; i++) R(a + i * w / (m - .5), b, w / (m - .5) * .55, .07, col); };
      if (n === 1) { T(-.42, 0, .84, .72, '#f2762e'); T(-.13, 0, .26, .42, '#7a3a1e'); F(0, .7, '#e5505a'); }
      else if (n === 2) { R(-.3, 0, .6, .36, '#d9a066'); T(-.44, .32, .88, .46, '#c9a13f'); D(0, .19, .28); }
      else if (n === 3) { R(.14, .5, .11, .34, '#a85a48'); R(-.36, 0, .72, .42, '#fff3dc'); T(-.48, .4, .96, .42, '#d8433f'); D(-.12, .18, .3); O(.19, .22, .07); }
      else if (n === 4) { R(-.38, 0, .76, .46, '#c93f3a'); poly(c, [[x - .46 * s, y - .44 * s], [x - .3 * s, y - .74 * s], [x, y - .9 * s], [x + .3 * s, y - .74 * s], [x + .46 * s, y - .44 * s]], '#5a4a5c'); R(-.17, 0, .34, .34, '#fff0dc'); line(c, [[x - .17 * s, y], [x + .17 * s, y - .34 * s]], s * .03, '#c93f3a'); line(c, [[x + .17 * s, y], [x - .17 * s, y - .34 * s]], s * .03, '#c93f3a'); disc(c, x, y - .6 * s, .08 * s, '#fff2a8'); }
      else if (n === 5) { poly(c, [[x - .26 * s, y], [x - .16 * s, y - .62 * s], [x + .16 * s, y - .62 * s], [x + .26 * s, y]], '#fff3dc'); T(-.2, .6, .4, .22, '#3f7de0'); D(0, .15, .24); O(0, .42); c.save(); c.translate(x, y - .64 * s); c.rotate(t * .9); for (let i = 0; i < 4; i++) { c.rotate(TAU / 4); box(c, -.03 * s, -.44 * s, .13 * s, .36 * s, 2, '#ffe2a8'); line(c, [[0, 0], [0, -.44 * s]], s * .03, '#8a5a3c'); } c.restore(); disc(c, x, y - .64 * s, .05 * s, '#8a5a3c'); }
      else if (n === 6) { R(-.2, 0, .4, .68, '#e9d3b4'); R(-.24, .64, .48, .05, '#b98f6a'); T(-.25, .68, .5, .3, '#2fa58a'); disc(c, x, y - .52 * s, .1 * s, '#fff'); line(c, [[x, y - .59 * s], [x, y - .52 * s], [x + .05 * s, y - .5 * s]], s * .025, '#444'); D(0, .16, .26); F(0, .96, '#ffd43b'); }
      else if (n === 7) { R(-.42, 0, .84, .4, '#ffe9c4'); for (let i = 0; i < 6; i++) poly(c, [[x + (-.3 + i * .1) * s, y - .72 * s], [x + (-.2 + i * .1) * s, y - .72 * s], [x + (-.32 + i * .16 + .16) * s - .16 * s, y - .38 * s], [x + (-.48 + i * .16) * s, y - .38 * s]], i % 2 ? '#fff' : '#e5505a'); D(0, .2, .27); for (const q of [-.28, .28]) O(q, .18, .06); F(-.2, .7, '#3bc9db'); F(.2, .7, '#ffd43b'); }
      else if (n === 8) { R(-.32, 0, .64, .44, '#a9b4c6'); C(-.32, .44, .64, '#a9b4c6', 5); for (const q of [-.46, .28]) { R(q, 0, .19, .62, '#8f9cb3'); C(q, .62, .2, '#8f9cb3', 3); O(q + .095, .42, .035); } D(0, .2, .28); F(0, .5, '#e5505a'); }
      else if (n === 9) { R(-.3, 0, .6, .4, '#c4cede'); C(-.3, .4, .6, '#c4cede', 5); R(-.1, .3, .2, .42, '#b0bdd2'); T(-.14, .72, .28, .24, '#3f5fd8'); for (const q of [-.46, .28]) { R(q, 0, .18, .56, '#b0bdd2'); T(q - .04, .56, .26, .26, '#3f5fd8'); O(q + .09, .4, .035); } D(0, .18, .26); O(0, .56, .035); F(0, .94, '#ffd43b'); }
      else if (n === 10) { R(-.4, 0, .8, .38, '#fff0dc'); for (let i = 0; i < 5; i++) R(-.36 + i * .17, 0, .045, .34, '#e8c79a'); R(-.44, .36, .88, .05, '#e8b04a'); for (const [q, r, b] of [[-.28, .11, .5], [.28, .11, .5], [0, .19, .52]]) { R(q - r * .8, .4, r * 1.6, .1, '#fff0dc'); disc(c, x + q * s, y - b * s, r * s, '#2fb8a8'); oval(c, x + (q - r * .3) * s, y - (b + r * .3) * s, r * .3 * s, r * .4 * s, 'rgba(255,255,255,.4)'); T(q - .025, b + r * .9, .05, .12, '#e8b04a'); } D(0, .17, .26); }
      else { const f = Math.sin(t * 1.6) * .02; if (n === 11) { c.lineWidth = s * .035; ['#ff6b8b', '#ffd43b', '#69db7c', '#4dabf7'].forEach((q, i) => { c.beginPath(); c.arc(x, y - .22 * s, (.5 - i * .035) * s, Math.PI, TAU); c.strokeStyle = q; c.stroke(); }); } y -= f * s; for (const [q, r] of [[-.25, .15], [0, .19], [.25, .15]]) disc(c, x + q * s, y - .12 * s, r * s, '#fff'); const w = n === 11 ? '#fff3dc' : ['#c9b3ff', '#ffd9a0', '#d8c4f0'][(n - 12) % 3], r = n === 11 ? '#e65fa8' : ['#ffd43b', '#ff7a2e', '#8fd8ff'][(n - 12) % 3]; R(-.2, .16, .4, .28, w); for (const [q, h] of [[-.3, .34], [.17, .34], [-.075, .5]]) { R(q, .16, .14, h, w); T(q - .03, .16 + h, .2, .2, r); O(q + .07, .1 + h, .028); } D(0, .11, .16, .16); if (n > 11) star(c, x, y - .94 * s, .1 * s, '#ffd43b', t); }
    }
    function tile(c, x, y, s, q) {
      const n = lv(q.v), k = q.k < 1 ? q.k * (1.25 - .25 * q.k) : 1 + Math.sin(q.pop * 3.14) * .16, z = s * k, col = pickCol(q.v), dark = n > 11 || n === 8 || n === 14; x -= z / 2; y -= z / 2; if (n > 7) glow(c, x + z / 2, y + z / 2, z * .82, col, .5);
      slab(c, x, y, z, z * .95, z * .17, col, z * .05); oval(c, x + z / 2, y + z * .66, z * .36, z * .07, 'rgba(0,0,0,.16)'); building(c, n, x + z / 2, y + z * .67, z * .6); txt(c, String(q.v), x + z / 2, y + z * .82, z * (q.v > 999 ? .23 : .27), dark ? '#fff' : n > 3 ? '#fff' : '#6b4226', 'center', n > 3 ? 'rgba(40,20,50,.45)' : null);
      if (q.cold) { box(c, x, y, z, z * .97, z * .17, 'rgba(190,236,255,.62)'); for (const [a, b, d, e] of [[.15, .2, .45, .5], [.45, .5, .3, .8], [.45, .5, .85, .45]]) line(c, [[x + a * z, y + b * z], [x + d * z, y + e * z]], 2, 'rgba(255,255,255,.9)'); }
    }
    function land(c) { // sky, hills and one building for every size reached so far
      const W = api.W, H = api.H, gy = L.ground; c.fillStyle = grad(c, 0, 0, 0, H, '#63c5f5', '#c5ecff', '#fff3d1'); c.fillRect(0, 0, W, H); glow(c, W * .82, 60, 120, '#fff3b0', .9); disc(c, W * .82, 66, 24, '#fff8d6');
      for (let i = 0; i < 5; i++) { const x = (i * 231 + t * 9) % (W + 200) - 100, y = 66 + i * 37 % 90; for (const [a, b, r] of [[0, 0, 18], [20, 5, 14], [-20, 6, 13]]) disc(c, x + a, y + b, r, 'rgba(255,255,255,.75)'); }
      const hill = (y, a, len, col, o) => { c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W + 20; x += 20) c.lineTo(x, y + Math.sin(x / len + o) * a); c.lineTo(W + 20, H); c.fillStyle = col; c.fill(); }; hill(gy - 42, 14, 90, '#a9dba0', 1); hill(gy - 20, 9, 70, '#86c97a', 3); c.fillStyle = grad(c, 0, gy - 12, 0, H, '#6cb85f', '#3f8f52'); c.fillRect(0, gy - 6, W, H); for (let i = 0; i < W / 26; i++) { const x = i * 26 + 8, y = gy - 6; line(c, [[x, y], [x - 3, y - 7]], 2, '#6cb85f'); line(c, [[x, y], [x + 3, y - 8]], 2, '#6cb85f'); }
      const n = lv(high), show = Math.min(n, L.wide ? 6 : 7), x0 = L.px + 14, w = (L.pw - 28) / show, room = gy - (L.wide ? 178 : 108); for (let i = 0; i < show; i++) { const q = n - show + i + 1, s = clamp(Math.min(w * 1.05, room * .95) * (.72 + .28 * i / Math.max(1, show - 1)), 20, 150); oval(c, x0 + (i + .5) * w, gy - 4, s * .45, s * .06, 'rgba(0,0,0,.18)'); building(c, q, x0 + (i + .5) * w, gy - 4, s); }
    }
    return {
      calm: true, noSwipe: true,
      start() { t = 0; FX.reset(); goals.open('merge-2048', [['join', 15, 'join # pairs'], ['v64', 1, 'build # Bell Tower'], ['double', 5, 'join two pairs at once, # times'], ['ice', 2, 'break # icy tiles'], ['v128', 1, 'build # Market'], ['v256', 1, 'build # Fort'], ['v512', 1, 'build # Castle'], ['v1024', 1, 'build # Palace']]); cells = Array(16).fill(null); gone = []; back = []; help = { undo: 3, smash: 1, mix: 1 }; moves = 0; chain = 0; high = 2; won = false; aimSmash = false; from = null; stuckAt = 0; ice = 0; spawn(2); spawn(2); lay(); FX.spot = () => L.wide ? [L.px + L.pw / 2, 106, L.pw] : [api.W / 2, 52, api.W - 24]; goals.begin(); },
      tap(x, y) {
        lay(); const b = L.btn.find(q => inside(q, x, y)); if (stuckAt > .5 && inside(L.end, x, y)) return finish(); if (b) return use(b.id);
        if (aimSmash) { const i = cells.findIndex((q, i) => q && Math.abs(spot(i)[0] - x) < L.s / 2 && Math.abs(spot(i)[1] - y) < L.s / 2); if (i >= 0) smash(i); else aimSmash = false; return; } from = [x, y];
      },
      move(x, y) { if (!from) return; const dx = x - from[0], dy = y - from[1]; if (Math.max(Math.abs(dx), Math.abs(dy)) < 26) return; from = null; dirGo(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up'); }, up() { from = null; },
      dir(d) { aimSmash = false; dirGo(d); },
      key(k) { if (k === '1' || k === 'u') use('undo'); if (k === '3' || k === 'm') use('mix'); if ((k === '2' || k === 'h') && help.smash) { const o = cells.map((q, i) => ({ q, i })).filter(e => e.q).sort((a, b) => a.q.v - b.q.v)[0]; lay(); if (o) smash(o.i); } if (k === 'Enter' && stuckAt) finish(); },
      step(dt) {
        t += dt; FX.step(dt); const f = 1 - Math.pow(.0000001, dt); cells.forEach((q, i) => { if (!q) return; q.cx += (i % 4 - q.cx) * f; q.cy += (Math.floor(i / 4) - q.cy) * f; q.k = Math.min(1, q.k + dt * 6); q.pop = Math.max(0, q.pop - dt * 5); });
        for (const q of gone) { q.t += dt; q.cx += (q.tx - q.cx) * f; q.cy += (q.ty - q.cy) * f; } gone = gone.filter(q => q.t < .12); if (stuckAt) { stuckAt += dt; if (stuckAt > 1.5 && helpless()) finish(); }
      },
      draw(c) {
        lay(); const W = api.W; land(c); const hx = L.wide ? L.px : 12, hw = L.wide ? L.pw : W - 24; slab(c, hx, 52, hw, 46, 15, '#4a3a86'); building(c, lv(high), hx + 30, 92, 34); txt(c, title(high), hx + 56, 68, 18, '#ffe066', 'left', null, hw * .42); txt(c, 'biggest: ' + high, hx + 56, 86, 13, '#d9ceff', 'left'); const nx = high * 2; txt(c, 'Next: ' + title(nx), hx + hw - 14, 68, 15, '#fff', 'right', null, hw * .4); txt(c, high + ' + ' + high, hx + hw - 14, 86, 13, '#d9ceff', 'right');
        c.save(); FX.jolt(c, t); slab(c, L.x, L.y, L.B, L.B, L.B * .05, '#8a6248', 6); box(c, L.x + 3, L.y + 3, L.B - 6, L.B - 6, L.B * .045, '#7a5440'); for (let i = 0; i < 16; i++) { const [x, y] = spot(i); box(c, x - L.s / 2, y - L.s / 2, L.s, L.s, L.s * .17, 'rgba(255,226,190,.2)'); }
        const pos = q => [L.x + L.g / 2 + (q.cx + .5) * (L.s + L.g) + 0, L.y + L.g / 2 + (q.cy + .5) * (L.s + L.g)]; for (const q of gone) tile(c, ...pos(q), L.s, { ...q, k: 1, pop: 0 }); for (const q of cells) if (q) tile(c, ...pos(q), L.s, q);
        if (aimSmash) { c.lineWidth = 4; c.strokeStyle = Math.sin(t * 8) > 0 ? '#ffd43b' : '#ff7a2e'; rounded(c, L.x, L.y, L.B, L.B, L.B * .05); c.stroke(); txt(c, 'Tap a building to smash it', L.x + L.B / 2, L.y + L.B / 2, 24, '#ffe066', 'center', 'rgba(40,20,30,.9)', L.B - 20); } c.restore();
        if (stuckAt) { box(c, L.x, L.y, L.B, L.B, L.B * .05, 'rgba(40,24,50,' + Math.min(.6, stuckAt) + ')'); if (!helpless()) { txt(c, 'No moves!', L.x + L.B / 2, L.y + L.B / 2 - 44, 38, '#ffb3b3', 'center', 'rgba(40,20,30,.9)'); txt(c, 'Use a helper to carry on', L.x + L.B / 2, L.y + L.B / 2 - 8, 19, '#fff', 'center', 'rgba(40,20,30,.9)'); button(c, L.end, 'Finish here', '#6b5a94'); } }
        for (const b of L.btn) { const n = help[b.id], hot = stuckAt && n && Math.sin(t * 8) > 0; button(c, b, b.t, n ? hot ? '#ffb52e' : b.col : '#8d8a9c', '#fff', 18); disc(c, b.x + b.w - 6, b.y + 2, 12, '#fff'); txt(c, String(n), b.x + b.w - 6, b.y + 3, 15, '#4a3a86'); }
        FX.draw(c);
      }
    };
  }
});
