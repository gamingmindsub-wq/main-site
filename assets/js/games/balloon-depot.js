/* Balloon Depot: patch, fill and send off hot air balloons. Catch the right wind for double coins, shoo the birds, and spend your coins between days. */
GML.register('balloon-depot', {
  title: 'Balloon Depot',
  hint: 'Tap the holes, hold the balloon to fill it, let go in the green, then tap the basket. Keys 1 to 3 work each pad.',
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
    const COL = [['#e5505a', '#ffd9a0'], ['#3f83ee', '#d6ecff'], ['#3fa85a', '#f5ffd0'], ['#8f68ee', '#f0e0ff'], ['#ff8a22', '#fff0c0'], ['#e0478a', '#ffe0ec']], GOLD = ['#f2b01e', '#fff6cf'];
    const SKY = [['#5fbdf2', '#bfe8ff', '#fff3d6'], ['#ff9a76', '#ffcf9a', '#fff0cf'], ['#6a7be8', '#b9b4f7', '#ffd9e2'], ['#46b8c4', '#b5ecdf', '#fdf8d2']];
    let t, pads, day, todo, sentDay, sent, hearts, maxHearts, coins, wind, L, own, bird, birdIn, flown, streak, dayPop, over, taught;

    const lay = () => { const w = api.W / 3, S = Math.min(w / 126, (api.H - 118) / 312, 1.45); L = { w, S, gy: api.H - Math.max(34, (api.H - 118 - 312 * S) * .4) }; };
    const px = i => (i + .5) * L.w, by = p => L.gy - 172 * L.S - p.y * L.S, size = b => .62 + b.f * .5, open = () => day < 2 ? 2 : 3;
    const burn = () => (.3 + Math.min(.16, sent * .004)) * (1 + own.burner * .16);
    function land(p) {
      todo--; const vip = day > 1 && Math.random() < .16, h = Math.min(5, K.int(1, 2 + Math.floor(day / 2))), holes = Array.from({ length: h }, (_, i) => { const a = i / h * TAU + K.r(0, .6), r = K.r(17, 34); return { x: Math.cos(a) * r, y: Math.sin(a) * r - 6 }; });
      const lo = K.r(.6, .8), hi = lo + Math.max(.09, .18 - day * .009) + own.gauge * .02; p.b = { c: vip ? GOLD : K.pick(COL), vip, holes, fixed: [], f: K.r(.1, .28), lo, hi, p: 1, sp: 1 / (Math.max(9, 36 - day * 2.2) * (vip ? .75 : 1) * (1 + own.tea * .18)), out: 0, way: day > 1 ? K.pick([-1, 1]) : 0, who: [K.int(0, 5), K.int(0, 5)], wob: 0, pat: K.int(0, 2) }; p.y = 420; p.hold = false;
    }
    function startDay() { day++; todo = Math.min(16, 4 + day * 2); dayPop = 2; sentDay = 0; bird = null; birdIn = K.r(6, 10); pads.forEach((p, i) => { p.b = null; p.hold = false; p.w = .1 + i * 1.6; }); if (day === 2) FX.tell('Match the wind for double coins'); if (day === 3) FX.tell('Tap cheeky birds to shoo them'); goals.best(day); }
    const say = (p, s, col) => FX.say(px(p.i), by(p) + 60 * L.S, s, col || '#fff', 19);
    function send(p) {
      const b = p.b, mid = (b.lo + b.hi) / 2, exact = Math.abs(b.f - mid) < (b.hi - b.lo) * .22, blow = b.way && b.way === wind.d; let q = 5 + Math.round(b.p * 5); if (b.vip) q *= 2; if (exact) { streak++; q += 3 + Math.min(6, streak); goals.hit('exact'); } else streak = 0; if (blow) { q *= 2; goals.hit('wind'); }
      b.out = 1; b.dir = b.way || K.pick([-1, 1]); p.hold = false; sent++; sentDay++; coins += q; api.add(q); goals.hit('send'); if (b.vip) goals.hit('vip'); api.sfx(exact || blow ? 'win' : 'good'); FX.say(px(p.i), by(p) - 10, '+' + q, '#ffe066', 30); FX.confetti(px(p.i), by(p) + 90 * L.S, exact ? 34 : 16); if (blow) say(p, 'With the wind! x2', '#bff3ff'); else if (exact) say(p, streak > 1 ? 'Perfect x' + streak : 'Perfect fill!', '#7dffb0');
    }
    function lose(p, s) { hearts--; const x = px(p.i), y = by(p); FX.burst(x, y, p.b.c[0], 34, 320); FX.ring(x, y, '#ffffff', 100); FX.shake = 10; FX.shout(s, '#ffb3b3', 1.3); p.b = null; p.w = 1.4; p.hold = false; streak = 0; api.sfx('bad'); if (bird && bird.p === p) bird = null; if (hearts <= 0) over = 1; }
    function patch(p, k) { const b = p.b, x = px(p.i), y = by(p); for (let n = 0; n < 1 + (own.glue ? 1 : 0) && b.holes.length; n++) { const h = b.holes.splice(n ? 0 : k, 1)[0]; b.fixed.push(h); FX.burst(x + h.x * size(b) * L.S, y + h.y * size(b) * L.S, '#ffe9b0', 9, 130); } b.wob = 1; api.sfx('good'); if (!b.holes.length && taught < 2) say(p, 'Now hold to fill'); }
    const shoo = () => { FX.burst(px(bird.p.i), by(bird.p) - 62 * L.S, '#ffffff', 10, 120); bird.gone = .01; api.add(2); coins += 2; api.sfx('flip'); goals.hit('bird'); };
    const ready = p => p.b && !p.b.out && p.y < 3;
    function basket(p) { const b = p.b; if (b.holes.length) { say(p, 'Patch the holes first'); api.sfx('tap'); } else if (b.f < b.lo) { say(p, 'Needs more hot air'); api.sfx('tap'); } else if (b.f <= b.hi) send(p); else { b.f = Math.max(b.lo + .01, b.f - .1); b.wob = 1; api.sfx('flip'); for (let i = 0; i < 8; i++) FX.p.push({ x: px(p.i) + K.r(-8, 8), y: by(p) - 56 * L.S, vx: K.r(-50, 50), vy: K.r(-130, -60), g: -40, r: K.r(4, 9), t: 0, all: .6, col: 'rgba(255,255,255,.8)', k: 0 }); say(p, 'Pssst!'); } }
    const ICON = {
      burner: (c, x, y, s) => { poly(c, [[x, y - s], [x + s * .6, y + s * .1], [x, y + s * .8], [x - s * .6, y + s * .1]], '#ffd43b'); poly(c, [[x, y - s * .2], [x + s * .3, y + s * .3], [x, y + s * .7], [x - s * .3, y + s * .3]], '#ff7a2e'); },
      glue: (c, x, y, s) => { box(c, x - s * .4, y - s * .3, s * .8, s * 1.1, s * .2, '#fff'); poly(c, [[x - s * .3, y - s * .3], [x, y - s], [x + s * .3, y - s * .3]], '#ff8a3c'); }, tea: (c, x, y, s) => { box(c, x - s * .6, y - s * .3, s, s * .9, s * .3, '#fff'); c.beginPath(); c.arc(x + s * .5, y + s * .1, s * .25, -1.6, 1.6); c.lineWidth = s * .16; c.strokeStyle = '#fff'; c.stroke(); for (const q of [-.3, .1]) line(c, [[x + q * s, y - s * .5], [x + q * s + 3, y - s * .9]], 3, '#fff'); },
      gauge: (c, x, y, s) => { box(c, x - s * .25, y - s * .9, s * .5, s * 1.8, s * .2, '#fff'); box(c, x - s * .25, y - s * .5, s * .5, s * .7, 2, '#3fd06a'); }, heart: (c, x, y, s) => { disc(c, x - s * .35, y - s * .2, s * .42, '#fff'); disc(c, x + s * .35, y - s * .2, s * .42, '#fff'); poly(c, [[x - s * .74, y], [x + s * .74, y], [x, y + s * .8]], '#fff'); }, flag: (c, x, y, s) => { line(c, [[x - s * .5, y - s * .8], [x - s * .5, y + s * .8]], s * .15, '#fff'); poly(c, [[x - s * .5, y - s * .8], [x + s * .8, y - s * .4], [x - s * .5, y]], '#ffd43b'); }
    };
    function shop() {
      const all = [['burner', 'Big burner', 'Balloons fill faster', '#e0623f', 25, 4], ['glue', 'Double glue', 'One tap patches two holes', '#3f9a58', 60, 1], ['tea', 'Free tea', 'Passengers wait longer', '#b0762e', 30, 4], ['gauge', 'Better gauge', 'A wider green band', '#3f7de0', 35, 4], ['flag', 'Wind watcher', 'The wind changes less often', '#2fa5a0', 30, 2]].filter(q => own[q[0]] < q[5]).map(q => ({ id: q[0], name: q[1], text: q[2], col: q[3], cost: Math.round(q[4] * (1 + own[q[0]] * .6)), icon: ICON[q[0]] }));
      const list = K.shuffle(all).slice(0, 2); list.push(hearts < maxHearts || own.heart >= 2 ? { id: 'mend', name: 'Rest day', text: 'Win back one heart', col: '#d9477a', cost: 20, icon: ICON.heart } : { id: 'heart', name: 'Extra heart', text: 'One more mistake allowed', col: '#d9477a', cost: 55, icon: ICON.heart }); list.forEach(q => { q.lock = q.cost > coins; });
      deck.open('Day ' + day + ' done! You have ' + coins + ' coins', list, q => { coins -= q.cost; if (q.id === 'mend') hearts = Math.min(maxHearts, hearts + 1); else { own[q.id]++; if (q.id === 'heart') { maxHearts++; hearts++; } } startDay(); }, startDay);
    }

    // ---------- Drawing ----------
    function face(c, x, y, r, k, mood) { // six kinds of passengers
      const col = ['#f0b58c', '#a8714a', '#f29a4a', '#b9c0cf', '#fff', '#8a5a3c'][k]; if (k === 2) for (const q of [-1, 1]) poly(c, [[x + q * r * .9, y - r * .4], [x + q * r * .75, y - r * 1.4], [x + q * r * .1, y - r * .8]], col); if (k === 3) for (const q of [-1, 1]) disc(c, x + q * r * .85, y - r * .6, r * .42, col); if (k === 4) for (const q of [-1, 1]) oval(c, x + q * r * .4, y - r * 1.4, r * .25, r * .7, col, q * .15); orb(c, x, y, r, col === '#fff' ? '#f4f0f5' : col);
      if (k < 2 || k === 5) { c.beginPath(); c.arc(x, y - r * .15, r * 1.03, 3.2, 6.22); c.fillStyle = ['#6b3a22', '#2b2030', 0, 0, 0, '#d8433f'][k]; c.fill(); } for (const q of [-1, 1]) disc(c, x + q * r * .36, y, r * .13, '#2a2030'); c.beginPath(); if (mood > .3) c.arc(x, y + r * .25, r * .32, .2, 2.94); else c.arc(x, y + r * .7, r * .3, 3.5, 5.9); c.lineWidth = r * .14; c.lineCap = 'round'; c.strokeStyle = '#5a2a2a'; c.stroke();
    }
    function balloon(c, x, y, S, b, o = {}) {
      const k = size(b), R = 56 * k * S, bk = 100 * S, lit = o.fire; c.save(); c.translate(x, y); const sq = 1 + Math.sin(t * 22) * .03 * (b.wob || 0); c.scale(sq, 2 - sq);
      for (const s of [-1, 1]) { line(c, [[s * R * .5, R * .85], [s * 17 * S, bk]], 2 * S, '#7a5236'); line(c, [[s * R * .2, R * 1.1], [s * 8 * S, bk]], 1.4 * S, '#7a5236'); } if (lit) glow(c, 0, R * .5, R * 1.5, '#ffb04a', .55);
      const shape = () => { c.beginPath(); c.moveTo(-10 * S, R * 1.32); c.bezierCurveTo(-R * 1.5, R * .3, -R * 1.1, -R * 1.12, 0, -R * 1.12); c.bezierCurveTo(R * 1.1, -R * 1.12, R * 1.5, R * .3, 10 * S, R * 1.32); c.closePath(); }; shape(); c.fillStyle = b.c[0]; c.fill(); c.save(); c.clip();
      if (b.pat === 1) { for (let j = -1; j < 2; j++) { c.fillStyle = b.c[1]; c.beginPath(); for (let i = -8; i <= 8; i++) c.lineTo(i * R * .16, j * R * .62 + (i % 2 ? -R * .13 : R * .13)); for (let i = 8; i >= -8; i--) c.lineTo(i * R * .16, j * R * .62 + R * .22 + (i % 2 ? -R * .13 : R * .13)); c.fill(); } } else for (const q of [-.66, 0, .66]) oval(c, q * R, 0, R * .17, R * 1.35, b.c[1]); if (b.pat === 2) { disc(c, 0, -R * .05, R * .42, b.c[1]); star(c, 0, -R * .05, R * .32, b.c[0]); }
      const g = c.createRadialGradient(-R * .4, -R * .5, R * .1, 0, 0, R * 1.5); g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(.4, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(40,10,60,.45)'); c.fillStyle = g; c.fillRect(-R * 1.5, -R * 1.5, R * 3, R * 3); if (lit) { c.fillStyle = 'rgba(255,200,90,.22)'; c.fillRect(-R * 1.5, -R * 1.5, R * 3, R * 3); } c.restore();
      for (const h of b.fixed || []) { c.save(); c.translate(h.x * k * S, h.y * k * S); c.rotate(h.x); box(c, -8 * S, -8 * S, 16 * S, 16 * S, 3 * S, '#ffe2a8'); c.setLineDash([3 * S, 3 * S]); c.lineWidth = 1.5 * S; c.strokeStyle = '#b5794a'; c.strokeRect(-6 * S, -6 * S, 12 * S, 12 * S); c.setLineDash([]); c.restore(); }
      for (const h of b.holes || []) { const hx = h.x * k * S, hy = h.y * k * S, q = 1 + Math.sin(t * 7 + h.x) * .08; poly(c, [...Array(12)].map((_, i) => [hx + Math.cos(i * .5236) * (i % 2 ? 7.5 : 14) * S * q, hy + Math.sin(i * .5236) * (i % 2 ? 7.5 : 14) * S * q]), '#fff'); poly(c, [...Array(12)].map((_, i) => [hx + Math.cos(i * .5236) * (i % 2 ? 5 : 11) * S * q, hy + Math.sin(i * .5236) * (i % 2 ? 5 : 11) * S * q]), '#3a2a45'); const v = (t * 1.4 + h.x) % 1; if (v >= 0) disc(c, hx + v * 16 * S, hy - v * 20 * S, (3 + v * 6) * S, 'rgba(255,255,255,' + .75 * (1 - v) + ')'); }
      if (lit) { const f = 18 + Math.sin(t * 40) * 5; oval(c, 0, bk - 24 * S, 8 * S, f * S, '#ff8a2e'); oval(c, 0, bk - 20 * S, 4.5 * S, f * .6 * S, '#ffe27a'); } const u = b.out ? Math.sin(t * 10) * 2 * S : 0; face(c, -9 * S, bk - 5 * S + u, 8 * S, b.who[0], b.p); face(c, 9 * S, bk - 5 * S - u, 8 * S, b.who[1], b.p); if (b.out) for (const q of [-1, 1]) line(c, [[q * 14 * S, bk], [q * (22 + Math.sin(t * 12) * 4) * S, bk - 15 * S]], 3.5 * S, '#f0b58c');
      const go = o.go; slab(c, -23 * S, bk, 46 * S, 32 * S, 7 * S, go ? '#ffcf2e' : o.hot ? '#4dabf7' : b.vip ? '#d9992e' : '#b5794a', 3 * S); if (go || o.hot) txt(c, go ? 'GO!' : 'VENT', 0, bk + 17 * S, (go ? 19 : 14) * S, go ? '#6b3a10' : '#fff'); else for (let i = 0; i < 3; i++) for (let j = 0; j < 5; j++) box(c, (-19 + j * 8 + i % 2 * 2) * S, bk + (6 + i * 8) * S, 6 * S, 4 * S, 1.5 * S, 'rgba(90,50,20,.28)'); c.restore();
    }
    function sky(c) {
      const W = api.W, H = api.H, gy = L.gy; c.fillStyle = grad(c, 0, 0, 0, gy, ...SKY[(Math.max(1, day) - 1) % SKY.length]); c.fillRect(0, 0, W, H); glow(c, W * .84, 90, 130, '#fff3b0', .9); disc(c, W * .84, 96, 26, '#fffae0');
      const peak = (x, y, w, h, col) => { poly(c, [[x - w, y], [x, y - h], [x + w, y]], col); poly(c, [[x - w * .3, y - h * .7], [x, y - h], [x + w * .3, y - h * .7], [x + w * .1, y - h * .62], [x - w * .06, y - h * .72]], 'rgba(255,255,255,.85)'); }; for (let i = 0; i < 5; i++) peak(W * (.02 + i * .25), gy - 20, 150, 130 + i * 53 % 70, i % 2 ? 'rgba(130,150,210,.55)' : 'rgba(150,170,225,.55)');
      for (const f of flown) { c.globalAlpha = Math.min(1, f.a); balloon(c, f.x, f.y, .2, f.b); c.globalAlpha = 1; } for (let i = 0; i < 6; i++) { const x = ((i * 211 + wind.x * (1 + i % 3 * .4)) % (W + 200) + W + 200) % (W + 200) - 100, y = 128 + i * 61 % 190; for (const [a, b, r] of [[0, 0, 21], [23, 6, 15], [-23, 7, 14], [6, -9, 14]]) disc(c, x + a, y + b, r, 'rgba(255,255,255,.72)'); }
      const hill = (y, a, len, col, o) => { c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W + 20; x += 20) c.lineTo(x, y + Math.sin(x / len + o) * a); c.lineTo(W + 20, H); c.fillStyle = col; c.fill(); }; hill(gy - 48, 16, 100, '#a9dba0', 1); hill(gy - 24, 9, 70, '#86cb78', 3); c.fillStyle = grad(c, 0, gy - 16, 0, H, '#74c062', '#4a9a4c'); c.fillRect(0, gy - 16, W, H);
      for (let i = 0; i < W / 60; i++) { const x = i * 60 + 12, y = gy - 22 - i * 7 % 10; line(c, [[x, y + 6], [x, y - 4]], 3, '#8a5a3c'); disc(c, x, y - 12, 10, i % 2 ? '#4f9b4c' : '#62b254'); }
    }
    function sock(c) { // the wind sock in the middle
      const x = api.W / 2, y = 128, d = wind.d, soon = wind.t < 1.5 && Math.sin(t * 12) > 0; box(c, x - 62, y - 21, 124, 42, 21, 'rgba(40,60,110,.55)'); txt(c, 'WIND', x - d * 26, y + 1, 15, '#fff'); const q = Math.sin(t * 7) * 3; c.globalAlpha = soon ? .4 : 1; poly(c, [[x + d * 2, y - 8], [x + d * 26, y - 7 + q * .4], [x + d * 26, y - 14], [x + d * 50, y + q * .5], [x + d * 26, y + 14], [x + d * 26, y + 7 + q * .4], [x + d * 2, y + 8]], '#ffd43b'); c.globalAlpha = 1; for (let i = 0; i < 6; i++) { const u = (t * .7 + i * .37) % 1, X = api.W / 2 + d * (u - .5) * api.W * 1.1, Y = 170 + i * 47 % (L.gy - 240); c.globalAlpha = Math.sin(u * 3.14) * .5; line(c, [[X, Y], [X + d * 40, Y + Math.sin(u * 9) * 4]], 2, '#fff'); c.globalAlpha = 1; }
    }
    function pad(c, p) {
      const S = L.S, x = px(p.i), on = p.i < open(); oval(c, x, L.gy + 4 * S, 60 * S, 15 * S, 'rgba(40,80,40,.3)'); oval(c, x, L.gy, 58 * S, 14 * S, on ? '#e9d9b4' : '#8fae7a'); oval(c, x, L.gy, 44 * S, 10 * S, on ? '#cdb88c' : '#86a572'); txt(c, on ? String(p.i + 1) : 'Opens tomorrow', x, L.gy + 1, 15 * S, on ? '#fff6dc' : '#f0ffe6', 'center', null, 84 * S); const b = p.b; if (!b) return;
      const y = by(p), calm = ready(p), ok = !b.holes.length && b.f >= b.lo && b.f <= b.hi, hot = !b.holes.length && b.f > b.hi; balloon(c, x + Math.sin(t * 2 + p.i) * 2 * S + (b.dx || 0), y, S, b, { fire: p.hold || (b.out && Math.sin(t * 9) > 0), go: ok && calm, hot: hot && calm }); if (bird && bird.p === p && calm) drawBird(c, x + Math.sin(t * 2 + p.i) * 2 * S, y - 56 * size(b) * S * 1.12, S); if (!calm) return;
      const gx = x + Math.min(L.w * .5 - 13, 60 * S), gh = 120 * S, gy = y + 56 * S; box(c, gx - 9, gy - gh - 3, 18, gh + 6, 9, 'rgba(30,40,70,.75)'); box(c, gx - 6, gy - gh * b.hi, 12, gh * (b.hi - b.lo), 3, '#3fd06a'); box(c, gx - 6, gy - gh * (b.lo + b.hi) / 2 - 3, 12, 6, 2, '#c5ffd6'); const f = Math.min(1, b.f); box(c, gx - 3, gy - gh * f, 6, gh * f, 3, f > b.hi ? '#ff5a5a' : '#ffb04a'); poly(c, [[gx - 8, gy - gh * f], [gx - 18, gy - gh * f - 7], [gx - 18, gy - gh * f + 7]], '#fff');
      box(c, x - 44 * S, L.gy + 15 * S, 88 * S, 9, 5, 'rgba(30,50,40,.5)'); box(c, x - 44 * S, L.gy + 15 * S, 88 * S * clamp(b.p, 0, 1), 9, 5, b.p < .3 ? (Math.sin(t * 12) > 0 ? '#ff5a5a' : '#ffb3b3') : '#7be08a');
      if (b.way) { const u = b.way === wind.d, X = x - Math.min(L.w * .5 - 20, 52 * S), Y = y + 84 * S; disc(c, X, Y, 17, u ? '#ffd43b' : '#fff'); const d = b.way; poly(c, [[X - d * 9, Y - 4], [X, Y - 4], [X, Y - 10], [X + d * 11, Y], [X, Y + 10], [X, Y + 4], [X - d * 9, Y + 4]], u ? '#a0540a' : '#7f8fb0'); if (u) txt(c, 'x2', X, Y + 26, 16, '#ffe066', 'center', 'rgba(60,40,20,.8)'); } if (b.vip) txt(c, 'VIP', x, y + 146 * S, 15 * S, '#ffe066', 'center', 'rgba(80,50,10,.8)');
      txt(c, b.holes.length ? 'Tap the holes' : b.f < b.lo ? 'Hold to fill' : ok ? (p.hold ? 'Let go!' : 'Tap the basket') : 'Tap to vent', x, Math.max(166, y - 84 * S), clamp(L.w / 8, 13, 18), ok ? '#c5ffd6' : '#fff', 'center', 'rgba(30,50,90,.75)', L.w - 8);
    }
    function drawBird(c, x, y, S) { const g = bird.gone || 0, X = x + g * 260, Y = y - 10 * S - g * 200 - (bird.in || 0) * 160, peck = !g && bird.t < .8 ? Math.abs(Math.sin(t * 16)) * 5 * S : 0, f = g || bird.in > 0 ? Math.sin(t * 26) : 0; line(c, [[X - 4 * S, Y + 6 * S], [X - 4 * S, Y + 13 * S]], 2 * S, '#ff9f2e'); line(c, [[X + 4 * S, Y + 6 * S], [X + 4 * S, Y + 13 * S]], 2 * S, '#ff9f2e'); oval(c, X, Y, 14 * S, 11 * S, '#4a4a78'); oval(c, X + 2 * S, Y + 3 * S, 9 * S, 7 * S, '#8f8fc0'); oval(c, X - 7 * S, Y - f * 8 * S, 10 * S, 5 * S, '#35355c', .5 - f); disc(c, X + 10 * S, Y - 8 * S + peck, 8 * S, '#4a4a78'); disc(c, X + 12 * S, Y - 10 * S + peck, 3 * S, '#fff'); disc(c, X + 13 * S, Y - 10 * S + peck, 1.6 * S, '#222'); poly(c, [[X + 16 * S, Y - 10 * S + peck], [X + 27 * S, Y - 4 * S + peck], [X + 15 * S, Y - 3 * S + peck]], '#ff9f2e'); if (!g && !bird.in) { const q = 1 + Math.sin(t * 10) * .1; txt(c, 'Shoo!', X, Y - 27 * S, 17 * q, '#ffe066', 'center', 'rgba(50,30,60,.85)'); } }

    return {
      noSwipe: true,
      start() { t = 0; FX.reset(); deck.on = false; goals.open('balloon-depot', [['send', 5, 'send off # balloons'], ['exact', 3, 'make # perfect fills'], ['wind', 3, 'send # with the wind'], ['bird', 3, 'shoo # birds'], ['vip', 2, 'send off # VIPs'], ['send', 20, 'send off # balloons']]); day = 0; sent = 0; hearts = maxHearts = 4; coins = 0; streak = 0; over = 0; taught = 0; flown = []; own = { burner: 0, glue: 0, tea: 0, gauge: 0, heart: 0, flag: 0 }; wind = { d: 1, t: 9, x: 0 }; pads = [0, 1, 2].map(i => ({ i, w: 0, y: 0, b: null, hold: false })); lay(); FX.spot = () => [api.W / 2, 52, Math.min(api.W - 16, 460)]; startDay(); pads[0].w = 0; land(pads[0]); pads[0].y = 60; goals.begin(); },
      tap(x, y) {
        if (deck.on) return deck.tap(x, y); if (over) return; lay(); const p = pads[clamp(Math.floor(x / L.w), 0, 2)], b = p.b; if (!ready(p)) return; const X = (x - px(p.i)) / L.S, Y = (y - by(p)) / L.S; if (bird && bird.p === p && !bird.gone && !bird.in && Y < 0) { const k = b.holes.some(h => Math.hypot(h.x * size(b) - X, h.y * size(b) - Y) < 16); if (!k) return shoo(); }
        if (Y > 78) return basket(p); if (b.holes.length) { let k = -1, d0 = 30; b.holes.forEach((h, i) => { const d = Math.hypot(h.x * size(b) - X, h.y * size(b) - Y); if (d < d0) { d0 = d; k = i; } }); if (k >= 0) patch(p, k); else api.sfx('tap'); } else { p.hold = true; taught++; api.sfx('tap'); }
      },
      up(x) { const held = pads.filter(p => p.hold && !p.key); if (held.length < 2) held.forEach(p => { p.hold = false; }); else { const q = held.sort((a, b) => Math.abs(px(a.i) - x) - Math.abs(px(b.i) - x))[0]; q.hold = false; } },
      dir(d) { if (deck.on) deck.dir(d); },
      key(k) { if (deck.on) return deck.key(k); if (over) return; if (k >= '1' && k <= '3') { const p = pads[k - 1]; if (!ready(p)) return; const b = p.b; if (p.hold) { p.hold = false; p.key = false; return; } if (bird && bird.p === p && !bird.gone && !bird.in) return shoo(); if (b.holes.length) return patch(p, 0); if (b.f < b.lo) { p.hold = true; p.key = true; api.sfx('tap'); } else basket(p); } if (k === ' ') pads.forEach(p => { p.hold = false; p.key = false; }); },
      step(dt) {
        t += dt; FX.step(dt); lay(); wind.x += wind.d * dt * 26; for (const f of flown) { f.x += f.d * dt * 9; f.y -= dt * 2.5; f.a -= dt * .025; } flown = flown.filter(f => f.a > 0 && f.x > -40 && f.x < api.W + 40); if (deck.on) { deck.t += dt; return; }
        if (over) { over += dt; if (over > 1.7) api.over('The depot closed on day ' + day + '. You sent off ' + sent + (sent === 1 ? ' balloon.' : ' balloons.')); return; } dayPop = Math.max(0, dayPop - dt); if ((wind.t -= dt) <= 0) { wind.d *= -1; wind.t = K.r(6, 10) * (1 + own.flag * .3); if (day > 1) api.sfx('flip'); }
        if (day > 2 && !bird && (birdIn -= dt) <= 0) { const o = pads.filter(p => ready(p) && p.b.p > .3); if (o.length) { bird = { p: K.pick(o), t: 3.2, in: 1, gone: 0 }; birdIn = Math.max(4, K.r(8, 13) - day * .5); } } if (bird) { if (bird.gone) { bird.gone += dt; if (bird.gone > 1) bird = null; } else if (bird.in > 0) bird.in = Math.max(0, bird.in - dt * 2); else { if (!ready(bird.p)) bird.gone = .01; else if ((bird.t -= dt) <= 0) { const h = { x: K.r(-22, 22), y: K.r(-34, 6) }; bird.p.b.holes.push(h); bird.p.hold = false; say(bird.p, 'Peck! A new hole', '#ffb3b3'); api.sfx('bad'); bird.gone = .01; } } }
        for (const p of pads) {
          const b = p.b; if (!b) { if (todo > 0 && p.i < open() && (p.w -= dt) <= 0) land(p); continue; } b.wob = Math.max(0, b.wob - dt * 3);
          if (b.out) { p.y += dt * (70 + p.y * 1.6); b.dx = (b.dx || 0) + b.dir * dt * (20 + p.y * .4); if (by(p) < -170 * L.S || p.y > 900) { flown.push({ b, x: clamp(px(p.i) + b.dx, 30, api.W - 30), y: K.r(150, 250), d: b.dir, a: 1.4 }); p.b = null; p.w = K.r(.3, 1.3) * Math.max(.3, 1 - day * .06); } continue; }
          if (p.y > 0) { p.y = Math.max(0, p.y - dt * Math.max(46, p.y * 2)); if (!p.y) { b.wob = 1; FX.burst(px(p.i), L.gy, '#e9d9b4', 10, 90); } continue; } b.p -= b.sp * dt;
          if (p.hold) { b.f += dt * burn(); if (Math.random() < dt * 14) FX.p.push({ x: px(p.i) + K.r(-8, 8), y: by(p) + 82 * L.S, vx: K.r(-20, 20), vy: -120, g: -60, r: K.r(2, 5), t: 0, all: .4, col: '#ffb04a', k: 0 }); if (b.f > 1.06) { lose(p, 'Pop! Too much air'); continue; } } else b.f = Math.max(.08, b.f - dt * (b.holes.length ? .02 : .009)); if (b.p <= 0) lose(p, 'They waited too long');
        }
        if (!over && todo <= 0 && pads.every(p => !p.b)) { api.add(day * 5); coins += day * 3; api.sfx('win'); FX.confetti(api.W / 2, api.H * .5, 60); goals.hit('day'); shop(); }
      },
      draw(c) {
        lay(); const W = api.W; c.save(); FX.jolt(c, t); sky(c); if (day > 1) sock(c); for (const p of pads) pad(c, p); c.restore();
        const w = Math.min(W - 16, 460), x = (W - w) / 2; slab(c, x, 52, w, 44, 16, '#2f5a94'); for (let i = 0; i < maxHearts; i++) { const X = x + 20 + i * 20, Y = 74, col = i < hearts ? '#ff5d7a' : 'rgba(0,0,0,.28)'; disc(c, X - 3.6, Y - 3, 4.8, col); disc(c, X + 3.6, Y - 3, 4.8, col); poly(c, [[X - 8, Y - 1], [X + 8, Y - 1], [X, Y + 8]], col); } txt(c, 'Day ' + day, x + w * .47, 68, 18, '#fff'); const n = Math.min(16, 4 + day * 2); box(c, x + w * .47 - 45, 81, 90, 8, 4, 'rgba(0,0,0,.3)'); box(c, x + w * .47 - 45, 81, 90 * Math.min(1, sentDay / n), 8, 4, '#7be08a'); orb(c, x + w - 78, 75, 11, '#ffc02e'); txt(c, String(coins), x + w - 60, 76, 21, '#ffe99a', 'left');
        if (dayPop > 0) { c.globalAlpha = Math.min(1, dayPop * 2); txt(c, 'Day ' + day, W / 2, api.H * .47, 52, '#ffe066', 'center', 'rgba(40,40,90,.85)'); c.globalAlpha = 1; } FX.draw(c); if (deck.on) deck.draw(c);
      }
    };
  }
});
