/* Mango Lane Cricket: chase the target in a lane full of mango trees. Time the ball, aim for the gap, run between the wickets,
   and never put a six through Auntie's open window! Between matches you pick a new skill. */
GML.register('mango-lane-cricket', {
  title: 'Mango Lane Cricket',
  hint: 'Tap as the ball reaches the bat: tap high to lift it, low to keep it down, left or right to aim. After a hit, tap to run.',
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
    const RAD = Math.PI / 180, LANE = 28, WALL = 34, G = 14, FROM = 14;
    const RIVALS = ['Banyan Row', 'Tin Roof Gang', 'Pump House', 'Kite Corner', 'Well Street', 'Tailor Lane', 'Clock Yard', 'Rail Side'], BOSSES = ['The Thunder Uncles', 'The Rooftop Royals', 'The Midnight Milkmen'];
    const SHIRTS = ['#e5505a', '#3f7de0', '#2fa58a', '#8a5bd6', '#f2762e', '#d94f9a'], SKIN = ['#a86b42', '#8d5533', '#c08552'];
    const LOOK = [
      { name: 'Golden evening', sky: ['#ff8a5c', '#ffd08a', '#fff0c4'], grass: ['#86bd58', '#5f9f43'], wall: '#c9785a', dark: 0 },
      { name: 'Blue morning', sky: ['#4fb4f0', '#a9e0fa', '#eafaff'], grass: ['#93d06a', '#62ac4a'], wall: '#d99a6a', dark: 0 },
      { name: 'Lantern night', sky: ['#141a4a', '#2d2f78', '#7a4f96'], grass: ['#4f8a5a', '#2f6545'], wall: '#8a4f5a', dark: .14, night: true },
      { name: 'Monsoon rain', sky: ['#5f7488', '#93a7b5', '#ccd6d8'], grass: ['#6fae62', '#47864c'], wall: '#a8654f', dark: .12, rain: true }
    ];
    let t, cam, level, target, need, balls, all, outs, wickets, aim, phase, clock, ball, swing, field, windowAt, mango, played, log, V, skill, power, runs, look, boss, lastLane, slow, streak;

    // ---------- Camera: x to the side, y up, z away from the batter ----------
    const view = () => { V = { f: Math.min(api.W * .95, api.H * .75), hy: api.H * .34, cx: api.W / 2 }; };
    const px = z => V.f / Math.max(.6, z - cam.z), at = (x, y, z) => { const s = px(z); return [V.cx + (x - cam.x) * s, V.hy + (4.6 - y) * s, s]; };
    const polar = (deg, r) => [Math.sin(deg * RAD) * r, Math.cos(deg * RAD) * r];
    const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');

    // ---------- Match ----------
    const timing = () => { const k = Math.min(1, (level - 1) / 12), m = 1 + skill.hands * .14; return { perfect: (.06 - k * .022) * m, good: (.13 - k * .045) * m, weak: (.21 - k * .06) * m }; };
    const rival = () => boss ? BOSSES[Math.floor(level / 5 - 1) % BOSSES.length] : RIVALS[(level - 1) % RIVALS.length];
    function newMatch() {
      boss = level % 5 === 0; look = LOOK[Math.floor((level - 1) / 2) % LOOK.length]; target = Math.round(7 + 58 * (1 - Math.exp(-level / 13))) + (boss ? 5 : 0);
      need = target; all = balls = 12 + skill.balls; outs = 0; wickets = 3 + skill.life; log = []; windowAt = null; mango = null; phase = 'intro'; clock = 2.2; ball = null; swing = 0; runs = null; streak = 0; power = Math.max(power, skill.fire * .35); setField();
    }
    function setField() {
      const n = Math.min(8, 3 + Math.floor(level / 2) + (boss ? 1 : 0)), gaps = [-1, 0, 1].filter(l => level < 3 || l !== lastLane), open = K.pick(gaps), lanes = K.shuffle([-1, 0, 1].filter(l => l !== open)), old = field || [], list = [];
      for (let i = 0; i < n; i++) {
        // One side stays empty early on. From match three it is never the side you scored on last.
        let lane = i < 4 ? lanes[i % 2] : i === 4 ? open : K.pick([-1, 0, 1]); if (level < 6 && lane === open) lane = lanes[i % 2];
        const deep = i === 4 || i < 2 || i > 5, [x, z] = polar(lane * LANE + K.r(-7, 7), deep ? K.r(28, 31.5) : K.r(14, 19)), was = old[i] || { x, z };
        list.push({ x: was.x, z: was.z, hx: x, hz: z, skin: SKIN[i % 3], run: 0 });
      }
      field = list; if ((all - balls) % 6 === 0) windowAt = level > 1 ? K.int(-1, 1) : null;
      mango = Math.random() < .35 + skill.mango * .25 ? K.pick([-1, 0, 1].filter(l => l !== windowAt)) : null;
    }
    function bowl() {
      const k = Math.min(1, (level - 1) / 14), kinds = ['good', 'good']; if (level > 1) kinds.push('slow', 'spin'); if (level > 2) kinds.push('yorker', 'yorker'); if (level > 3) kinds.push('bouncer', 'bouncer');
      const kind = K.pick(kinds), end = Math.random() < .3 + k * .4 ? K.r(-.12, .16) : K.r(.3, .7), turn = kind === 'spin' ? K.pick([-1, 1]) * K.r(.6, 1) : level > 1 ? K.r(-.2, .2) : 0;
      ball = { kind, time: (1.28 - k * .52) * (kind === 'slow' ? 1.38 : kind === 'spin' ? 1.2 : 1) * (boss ? .93 : 1) * K.r(.97, 1.03), u: 0, x0: .45, mid: end - turn, end, x: .45, y: 2.1, z: FROM, bounce: { yorker: .9, bouncer: .48 }[kind] || .68, rise: { yorker: .28, bouncer: 1.55 }[kind] || .85, trail: [], spin: 0 };
      phase = 'ball'; clock = 0;
    }
    // Where the delivery is, u going from 0 (let go) to 1 (at the bat)
    const deliver = u => { const b = ball.bounce, q = (u - b) / (1 - b), y = u < b ? 2.1 + .3 * Math.sin(u / b * 3.14) - 2 * (u / b) * (u / b) : .1 + (ball.rise - .1) * Math.sin(q * 1.35) / .976; return { x: u < b ? lerp(ball.x0, ball.mid, u / b) : lerp(ball.mid, ball.end, q), y, z: FROM * (1 - u) + .6 }; };

    function play(lift) {
      if (phase !== 'ball' || swing > 0 || clock < ball.time - .5) return;
      swing = .42; const err = clock - ball.time, w = timing(), e = Math.abs(err);
      if (e > w.weak) { api.sfx('flip'); if (err < 0) FX.say(api.W / 2, api.H * .45, 'Too early', '#fff'); return; }
      let how = e <= w.perfect ? 2 : e <= w.good ? 1 : 0; const wrong = (ball.kind === 'yorker' && lift) || (ball.kind === 'bouncer' && !lift); if (wrong && how) how--;
      const deg = clamp(aim * LANE + err / w.good * 9 + K.r(-3, 3), -42, 42), fire = lift && how && power >= 1; if (fire) power = 0; else power = Math.min(1, power + [.03, .1, .22][how]);
      const v = fire ? 30 : lift ? (how === 0 ? 14.5 : how === 1 ? 21 : 23.8 - e / w.good * 3) + skill.bat * .55 : [11, 19, 26][how] + skill.bat * .8, up = lift ? 40 * RAD : 0;
      Object.assign(ball, { hit: true, fire, how, lift, deg, vx: Math.sin(deg * RAD) * v * Math.cos(up), vz: Math.cos(deg * RAD) * v * Math.cos(up), vy: lift ? v * Math.sin(up) : 1.5, t: 0, bounced: !lift, y: Math.max(.5, ball.y), trail: [] });
      const [x, y] = at(ball.x, ball.y, ball.z); FX.burst(x, y, how === 2 ? '#ffd43b' : '#ffffff', how === 2 ? 22 : 8, how === 2 ? 260 : 150); FX.ring(x, y, fire ? '#ff922b' : how === 2 ? '#ffe066' : '#ffffff', how === 2 ? 90 : 45); FX.shake = [1, 3, 7][how]; api.sfx(['tap', 'good', 'perfect'][how]);
      if (how === 2) { slow = .22; goals.hit('perfect'); } FX.shout(fire ? 'FIRE SHOT!' : wrong ? (lift ? 'Yorker! Keep it low' : 'Bouncer! Lift it') : ['Off the edge', 'Good timing', 'Perfect!'][how], fire ? '#ff922b' : ['#ffd9c9', '#ffffff', '#ffe066'][how], .7);
      phase = 'hit'; clock = 0; runs = { n: 0, p: 0, go: false, more: 0, thrown: 0, all: 0 };
    }
    // ---------- Running between the wickets ----------
    const pace = () => .76 * (1 + skill.feet * .14), canRun = () => phase === 'hit' && ball.bounced && !ball.goal && clock > .25;
    function run() { if (!canRun()) return; if (!runs.go) { if (ball.held) return; runs.go = true; runs.p = 0; api.sfx('flip'); } else if (!runs.more && runs.n < 2) { runs.more = 1; api.sfx('tap'); } }
    function result(n, words, color) {
      if (phase === 'done') return; const out = n < 0 || words === 'Run out!'; balls--; played++; const got = Math.max(0, n);
      if (out) { outs++; streak = 0; api.sfx('bad'); FX.shake = 6; } if (got) { need -= got; api.add(got); streak = got >= 4 ? streak + 1 : 0; api.sfx(got >= 4 ? 'win' : 'good'); if (got >= 4) { power = Math.min(1, power + .12); goals.hit('four'); lastLane = clamp(Math.round(ball.deg / LANE), -1, 1); } if (got >= 6) { goals.hit('six'); FX.confetti(api.W / 2, api.H * .45, 40); FX.shake = 8; } if (streak > 2) { api.add(streak); FX.say(api.W / 2, api.H * .52, streak + ' in a row! +' + streak, '#7dffb0'); } }
      log.push(out ? 'W' : got); FX.shout(words, color || (out ? '#ff8f8f' : '#ffffff'), 1.3); phase = 'done'; clock = 1.15;
    }
    const SKILLS = () => [
      { id: 'bat', name: 'Heavy bat', text: 'Every shot goes further', col: '#d9772b', icon: (c, x, y, s) => { c.save(); c.translate(x, y); c.rotate(.6); box(c, -s * .22, -s * .3, s * .44, s * 1.15, s * .14, '#f2cd94'); box(c, -s * .09, -s * .95, s * .18, s * .7, 3, '#40304a'); c.restore(); } },
      { id: 'feet', name: 'Quick feet', text: 'Run faster between the wickets', col: '#2f9e6e', icon: (c, x, y, s) => { box(c, x - s * .7, y - s * .5, s * .6, s, s * .2, '#fff'); box(c, x - s * .7, y, s * 1.4, s * .5, s * .22, '#fff'); box(c, x - s * .7, y + s * .4, s * 1.4, s * .2, 3, '#e5505a'); } },
      { id: 'hands', name: 'Calm hands', text: 'More time to hit it well', col: '#3f7de0', icon: (c, x, y, s) => { disc(c, x, y, s * .8, '#fff'); line(c, [[x, y - s * .5], [x, y], [x + s * .35, y + s * .15]], s * .15, '#2b4f9a'); } },
      { id: 'balls', name: 'One more ball', text: 'Every match has an extra ball', col: '#c2417c', icon: (c, x, y, s) => { orb(c, x, y, s * .7, '#e03a46'); line(c, [[x - s * .4, y - s * .5], [x + s * .4, y + s * .5]], 3, '#fff'); } },
      { id: 'mango', name: 'Ripe season', text: 'Golden mangoes hang more often', col: '#e8a01e', icon: (c, x, y, s) => { oval(c, x, y + s * .1, s * .6, s * .75, '#ffd76a', .3); oval(c, x + s * .2, y - s * .75, s * .35, s * .16, '#4f9b4c', -.4); } },
      { id: 'fire', name: 'Hot start', text: 'Begin each match with some fire', col: '#d8433f', icon: (c, x, y, s) => { poly(c, [[x, y - s], [x + s * .6, y], [x + s * .4, y + s * .7], [x - s * .4, y + s * .7], [x - s * .6, y]], '#ffd43b'); poly(c, [[x, y - s * .3], [x + s * .3, y + s * .3], [x, y + s * .7], [x - s * .3, y + s * .3]], '#ff7a2e'); } },
      { id: 'life', name: 'Spare wicket', text: 'You can be out one more time', col: '#7a55c9', icon: (c, x, y, s) => { for (const i of [-.4, 0, .4]) line(c, [[x + i * s, y - s * .6], [x + i * s, y + s * .7]], s * .18, '#f7e3b0'); line(c, [[x - s * .5, y - s * .7], [x + s * .5, y - s * .7]], s * .16, '#ffb52e'); } }
    ].filter(q => skill[q.id] < (q.id === 'life' ? 2 : 4));
    function next() {
      if (need <= 0) { const bonus = balls * 2 + (boss ? 20 : 0); if (bonus) api.add(bonus); api.sfx('win'); FX.confetti(api.W * .3, api.H * .5, 40); FX.confetti(api.W * .7, api.H * .5, 40); FX.shout(boss ? 'Champions beaten!' : 'You won!', '#ffe066', 1.8); goals.hit('win'); goals.best(level); phase = 'won'; clock = 1.9; return; }
      if (outs >= wickets || balls <= 0) return api.over((outs >= wickets ? 'All out. ' : 'No balls left. ') + 'You needed ' + plural(need, 'more run') + ' against ' + rival() + ' in match ' + level + '.');
      setField(); ball = null; swing = 0; runs = null; phase = 'wait'; clock = .55;
    }

    // ---------- The ball after a hit ----------
    function fly(dt) {
      const b = ball; clock += dt; b.t += dt; b.spin += dt * 14; if (!b.held) { b.trail.push([b.x, b.y, b.z]); if (b.trail.length > 20) b.trail.shift(); }
      if (runs.go) { runs.p += pace() * dt; if (runs.p >= 1) { runs.n++; runs.p = 0; runs.go = false; api.sfx('tap'); if (runs.more) { runs.more = 0; if (!b.held || runs.thrown < .25) { runs.go = true; } } } }
      if (b.held) { // the throw comes in
        runs.thrown += dt / runs.all; const k = Math.min(1, runs.thrown), q = Math.max(0, (k - .22) / .78); b.x = lerp(b.from.x, 0, q); b.z = lerp(b.from.z, 0, q); b.y = 1.4 + Math.sin(q * 3.14) * 3;
        if (k >= 1) { FX.burst(...at(0, .6, 0).slice(0, 2), '#f7e3b0', 12); if (runs.go) return result(runs.n, 'Run out!', '#ff8f8f'); return result(runs.n, runs.n ? plural(runs.n, 'run') : 'No run'); }
        if (!runs.go) return result(runs.n, runs.n ? plural(runs.n, 'run') : 'Fielded, no run'); return;
      }
      if (b.goal) {
        b.k = Math.min(1, b.k + dt * 3.2); for (const a of ['x', 'y', 'z']) b[a] = lerp(b.from[a], b.goal[a], b.k);
        if (b.k >= 1) { const [x, y] = at(b.x, b.y, b.z); FX.burst(x, y, b.kind2 === 'window' ? '#cfefff' : '#ffb52e', 30, 240); if (b.kind2 === 'window') result(-1, 'Auntie\'s window! Out'); else { goals.hit('mango'); result(10, 'Mango six! 10', '#ffe066'); } } return;
      }
      b.x += b.vx * dt; b.z += b.vz * dt; b.y += b.vy * dt; b.vy -= G * dt;
      if (b.y < .14) { b.y = .14; if (b.vy < -2.5) { const [x, y] = at(b.x, 0, b.z); FX.burst(x, y, '#d9f0b8', 6, 70); b.vy *= -.42; b.vx *= .82; b.vz *= .82; } else b.vy = 0; b.bounced = true; }
      const v = Math.hypot(b.vx, b.vz); if (b.y < .3) { const k = Math.max(0, v - (look.rain ? 7.5 : 5.5) * dt) / (v || 1); b.vx *= k; b.vz *= k; }
      const r = Math.hypot(b.x, b.z);
      if (r > WALL) {
        if (b.bounced) { FX.burst(...at(b.x, .4, b.z).slice(0, 2), '#ffffff', 14); return result(4, 'Four!', '#7dffb0'); }
        const deg = Math.atan2(b.x, b.z) / RAD, lane = clamp(Math.round(deg / LANE), -1, 1), near = Math.abs(deg - lane * LANE) < 9;
        if (near && (lane === windowAt || lane === mango)) { const win = lane === windowAt, [x, z] = polar(lane * LANE, win ? 36.8 : 38); b.kind2 = win ? 'window' : 'mango'; b.from = { x: b.x, y: b.y, z: b.z }; b.goal = { x: win ? x : x + (lane > 0 ? -2.6 : 2.6), y: win ? 4.9 : 9.6, z }; b.k = 0; return; }
        return result(6, 'SIX!', '#ffe066');
      }
      // Fielders run to where the ball will pass them. Near the wall they jump for it.
      const sp = 4.7 + Math.min(3, level * .16) + (boss ? .5 : 0); let got = null; const chase = [...field].sort((p, q) => Math.hypot(p.x - b.x, p.z - b.z) - Math.hypot(q.x - b.x, q.z - b.z)).slice(0, 3);
      for (const f of field) {
        let gx = b.x, gz = b.z; if (v > 1) { const k = clamp(((f.x - b.x) * b.vx + (f.z - b.z) * b.vz) / (v * v), 0, b.bounced ? 2 : Math.max(.05, (b.vy + Math.sqrt(b.vy * b.vy + 2 * G * b.y)) / G)); gx += b.vx * k; gz += b.vz * k; }
        const far = Math.hypot(gx, gz); if (far > WALL - .5) { gx *= (WALL - .5) / far; gz *= (WALL - .5) / far; }
        const dx = gx - f.x, dz = gz - f.z, d = Math.hypot(dx, dz); if (b.t > .3 && d > .2 && (chase.includes(f) || d < 6)) { const m = Math.min(d, sp * dt); f.x += dx / d * m; f.z += dz / d * m; f.run += dt; }
        const gap = Math.hypot(f.x - b.x, f.z - b.z), reach = Math.hypot(f.x, f.z) > 27 ? 3.2 : 2.4; f.jump = !b.bounced && gap < 3 && b.y > 1.8 && b.y < 4 ? 1 : 0; if (b.t > .15 && b.y < reach && gap < 1.25) got = f;
      }
      if (got) { if (!b.bounced) { b.held = got; return result(-1, 'Caught!'); } b.held = got; b.from = { x: b.x, z: b.z }; runs.thrown = 0; runs.all = .5 + r / (24 + Math.min(6, level * .3)); if (runs.go) runs.more = runs.more && runs.p > .6 ? 1 : 0; return; }
      if (b.t > 6) result(runs.n, plural(runs.n, 'run'));
    }

    // ---------- Drawing: people ----------
    function person(c, x, y, s, o) { // feet at (x, y), s = pixels for one metre
      const w = o.run ? Math.sin(o.run * 13) * .3 : .1, hop = o.jump ? .7 * s : o.run ? Math.abs(Math.sin(o.run * 13)) * .06 * s : 0, big = s > 11; oval(c, x, y, .5 * s, .14 * s, 'rgba(30,25,30,.28)'); y -= hop;
      const L = (a, b, k, f) => line(c, [[x + a[0] * s, y - a[1] * s], [x + b[0] * s, y - b[1] * s]], k * s, f), pants = o.pants || '#2f3a5c';
      L([-.12, .78], [-.13 - w, .08], .21, pants); L([.12, .78], [.13 + w, .08], .21, tone(pants, -.12)); if (big) { oval(c, x + (-.16 - w) * s, y - .05 * s, .17 * s, .09 * s, '#fff'); oval(c, x + (.18 + w) * s, y - .05 * s, .17 * s, .09 * s, '#fff'); }
      const swingArm = o.run ? Math.sin(o.run * 13) * .25 : 0; L([-.25, 1.2], o.armL || [-.42 + swingArm, .8], .14, o.skin); L([.25, 1.2], o.armR || [.42 + swingArm, .8], .14, o.skin);
      box(c, x - .29 * s, y - 1.36 * s, .58 * s, .72 * s, .16 * s, big ? grad(c, x - .3 * s, 0, x + .3 * s, 0, tone(o.shirt, .22), o.shirt, tone(o.shirt, -.2)) : o.shirt); if (big) box(c, x - .29 * s, y - .98 * s, .58 * s, .1 * s, 0, 'rgba(255,255,255,.55)');
      if (o.back) { disc(c, x, y - 1.6 * s, .26 * s, o.skin); c.fillStyle = o.cap; c.beginPath(); c.arc(x, y - 1.63 * s, .29 * s, 2.8, 6.62); c.fill(); box(c, x - .29 * s, y - 1.68 * s, .58 * s, .12 * s, 2, tone(o.cap, -.2)); return; }
      if (big) orb(c, x, y - 1.6 * s, .27 * s, o.skin); else disc(c, x, y - 1.6 * s, .26 * s, o.skin); c.fillStyle = o.cap || '#2a1c1c'; c.beginPath(); c.arc(x, y - 1.65 * s, .29 * s, 3.1, 6.33); c.fill(); if (o.cap && big) oval(c, x, y - 1.66 * s, .34 * s, .07 * s, tone(o.cap, -.2));
      if (big) { for (const q of [-1, 1]) { disc(c, x + q * .1 * s, y - 1.56 * s, .045 * s, '#fff'); disc(c, x + q * .1 * s, y - 1.555 * s, .028 * s, '#22161a'); } c.beginPath(); c.arc(x, y - 1.49 * s, .08 * s, .3, 2.84); c.lineWidth = Math.max(1, .03 * s); c.strokeStyle = '#5a2a22'; c.stroke(); }
    }
    // ---------- Drawing: the lane ----------
    function tree(c, deg, r, h, big) {
      const [x, z] = polar(deg, r), [a, b, s] = at(x, 0, z), sway = Math.sin(t * .9 + deg) * .12 * s, d = look.night ? -.35 : look.rain ? -.12 : 0;
      line(c, [[a, b], [a + .3 * s, b - h * .7 * s]], .8 * s, tone('#7a4b33', d)); line(c, [[a + .1 * s, b - h * .4 * s], [a + 1.2 * s, b - h * .72 * s]], .4 * s, tone('#7a4b33', d));
      for (const [i, j, q, col] of [[-1.6, .78, 1.9, '#2f7a3d'], [1.7, .8, 1.9, '#2f7a3d'], [0, .98, 2.3, '#3f9247'], [-.6, .72, 1.8, '#3f9247'], [-.7, 1.06, 1.3, '#62b254'], [.9, .92, 1.1, '#62b254']]) disc(c, a + i * s * big + sway * j, b - h * j * s, q * s * big, tone(col, d));
      for (let i = 0; i < 6; i++) oval(c, a + Math.sin(i * 2.4 + deg) * 2 * s * big + sway, b - (h * .75 + Math.cos(i * 1.9) * .9) * s, .2 * s, .28 * s, '#ffb52e');
    }
    function house(c, deg, i, lane) {
      const [x, z] = polar(deg, 37), [a, b, s] = at(x, 0, z), w = 9.5 * s, h = 7.2 * s, d = look.night ? -.42 : look.rain ? -.15 : 0, wall = tone(['#f2b880', '#e79a8b', '#9fd0c8', '#f4d58a', '#c9b3e6'][i % 5], d), roof = ['#b8543f', '#7a4b7e', '#a84a4a'][i % 3];
      box(c, a - w / 2, b - h, w, h, 2, wall); c.fillStyle = 'rgba(0,0,0,.09)'; c.fillRect(a + w * .2, b - h, w * .3, h); poly(c, [[a - w * .56, b - h], [a - w * .42, b - h - 1.8 * s], [a + w * .42, b - h - 1.8 * s], [a + w * .56, b - h]], tone(roof, d)); for (let k = 1; k < 4; k++) line(c, [[a - w * (.55 - k * .035), b - h - k * .45 * s], [a + w * (.55 - k * .035), b - h - k * .45 * s]], .08 * s, 'rgba(255,255,255,.18)');
      for (const q of [-3, 0, 3]) {
        const live = q === 0 && lane === windowAt && lane != null, W = live ? 2.5 : 1.7, H = live ? 2.5 : 1.8, y = b - 4.9 * s; box(c, a + (q - W / 2 - .2) * s, y - (H / 2 + .2) * s, (W + .4) * s, (H + .4) * s, 2, tone('#fff6e2', d * .5)); box(c, a + (q - W / 2) * s, y - H / 2 * s, W * s, H * s, 1, live || (look.night && (i + q) % 2) ? '#ffe27a' : tone('#7fa0c4', d));
        if (!live) line(c, [[a + q * s, y - H / 2 * s], [a + q * s, y + H / 2 * s]], .1 * s, tone('#fff6e2', d * .5)); else { if (look.night) glow(c, a, y, 4 * s, '#ffe27a', .5); disc(c, a, y + .5 * s, .85 * s, '#c2417c'); disc(c, a, y - .35 * s, .5 * s, '#a86b42'); disc(c, a, y - .85 * s, .28 * s, '#4a3a44'); const bob = Math.sin(t * 5) * .12; box(c, a - 1.05 * s, y - (4.1 + bob) * s, 2.1 * s, 2.1 * s, .5 * s, '#d8323f'); txt(c, '!', a, y - (3 + bob) * s, 2 * s, '#fff'); }
      }
    }
    function bunch(c, lane) { const [x, z] = polar(lane * LANE, 38), [a, b, s] = at(x + (lane > 0 ? -2.6 : 2.6), 9.6, z), sway = Math.sin(t * 3) * .2; glow(c, a, b, (3.6 + Math.sin(t * 4) * .3) * s, '#fff096', .8); for (const [i, j] of [[-.6, 0], [.6, .1], [0, .75]]) { oval(c, a + (i + sway) * s, b + j * s, .62 * s, .82 * s, '#ff9d1e', .2); oval(c, a + (i + sway - .15) * s, b + (j - .2) * s, .22 * s, .32 * s, '#ffe08a', .2); } }
    const drawBall = (c, x, y, z) => { const g = at(x, 0, z), p = at(x, y, z), r = Math.max(4, .14 * p[2]); if (z < WALL + 1) oval(c, g[0], g[1], r * 1.1, r * .4, 'rgba(30,25,30,.35)'); if (ball.fire) glow(c, p[0], p[1], r * 5, '#ff922b', .9); disc(c, p[0], p[1], r + 1.5, 'rgba(255,255,255,.75)'); orb(c, p[0], p[1], r, '#d8323f'); const q = ball.spin || t * 9; line(c, [[p[0] - Math.cos(q) * r * .7, p[1] - Math.sin(q) * r * .7], [p[0] + Math.cos(q) * r * .7, p[1] + Math.sin(q) * r * .7]], Math.max(1, r * .16), '#fff'); };
    function stumps(c, z, broken) { const [a, b, s] = at(0, 0, z); for (const i of [-1, 0, 1]) line(c, [[a + i * .15 * s, b], [a + (i * .15 + (broken ? i * .35 + .1 : 0)) * s, b - (broken ? .72 : .95) * s]], .08 * s, '#f7e3b0'); if (!broken) line(c, [[a - .18 * s, b - .97 * s], [a + .18 * s, b - .97 * s]], .07 * s, '#ffb52e'); }
    function batter(c) {
      const [a, b, s] = at(-.62, 0, .35), k = swing > 0 ? 1 - swing / .42 : 0, q = swing > 0 ? Math.sin(Math.min(1, k * 1.7) * 1.57) : 0, lift = phase === 'ball' ? Math.min(1, clock / ball.time) : 0, hot = power >= 1;
      const ang = swing > 0 ? 1.9 - q * 3.9 : phase === 'hit' ? -2 : 2.75 - lift * .55 + Math.sin(t * 6) * .04, hx = .42 + q * .1, hy = 1.02 + q * .15; if (hot) glow(c, a + .3 * s, b - 1.1 * s, 1.7 * s, '#ff922b', .45 + Math.sin(t * 9) * .15);
      person(c, a, b, s, { shirt: '#ffcf2e', pants: '#f4f1e6', skin: '#a86b42', cap: '#2456b8', back: true, armL: [hx, hy], armR: [hx, hy] });
      c.save(); c.translate(a + hx * s, b - hy * s); c.rotate(swing > 0 || phase === 'hit' ? ang : -ang + 6.283); line(c, [[0, 0], [0, .3 * s]], .08 * s, '#40304a'); box(c, -.1 * s, .28 * s, .21 * s, .7 * s, .06 * s, hot ? '#ff8a2e' : '#d99f56'); box(c, -.1 * s, .28 * s, .08 * s, .7 * s, .03 * s, hot ? '#ffd43b' : '#f2cd94'); c.restore();
      txt(c, '7', a, b - 1.14 * s, .36 * s, '#2456b8');
    }
    function bowler(c) { const k = phase === 'wait' || phase === 'intro' ? 0 : phase === 'run' ? 1 - clock / .9 : 1, x = .9 - k * .3, z = FROM + 5 * (1 - k), [a, b, s] = at(x, 0, z), arm = phase === 'run' ? k * 9 : 2.6, q = s * (boss ? 1.55 : 1.25); person(c, a, b, q, { shirt: boss ? '#2a2140' : SHIRTS[(level + 1) % SHIRTS.length], cap: boss ? '#ffd43b' : null, skin: SKIN[1], run: phase === 'run' ? t : 0, armR: [.24 + Math.sin(arm) * .55, 1.2 - Math.cos(arm) * .55] }); if (phase === 'run') disc(c, a + (.24 + Math.sin(arm) * .6) * q, b - (1.2 - Math.cos(arm) * .6) * q, .1 * q, '#d8323f'); }
    function scene(c) {
      const W = api.W, H = api.H; c.fillStyle = grad(c, 0, 0, 0, V.hy + 60, ...look.sky); c.fillRect(0, 0, W, H); const sun = at(9, 17, 60);
      if (look.night) { for (let i = 0; i < 40; i++) { c.globalAlpha = .4 + Math.sin(t * 2 + i) * .3; disc(c, i * 197 % W, i * 61 % (H * .3), 1.4, '#fff'); } c.globalAlpha = 1; glow(c, sun[0], sun[1], 90, '#fff3c9', .4); orb(c, sun[0], sun[1], 24, '#f6efd2'); } else if (!look.rain) { glow(c, sun[0], sun[1], 150, '#fff6c9', .8); disc(c, sun[0], sun[1], 30, '#fffbe2'); }
      for (let i = 0; i < 4; i++) { const x = (i * 270 + t * 7) % (W + 240) - 120, y = 74 + i * 31 % 60; for (const [a, b, r] of [[0, 0, 19], [22, 5, 15], [-22, 6, 14]]) disc(c, x + a, y + b, r, look.night ? 'rgba(120,110,190,.25)' : look.rain ? 'rgba(80,95,110,.45)' : 'rgba(255,255,255,.6)'); }
      if (!look.rain) for (let i = 0; i < 3; i++) { const x = W * (.2 + i * .3) + Math.sin(t * .7 + i * 2) * 30, y = 84 + i * 17 + Math.cos(t + i) * 9, col = ['#ff5d73', '#3bc9db', '#ffd43b'][i]; line(c, [[x, y + 12], [x + Math.sin(t * 3 + i) * 5, y + 26], [x - 3, y + 38]], 1.5, col); poly(c, [[x, y - 14], [x + 10, y], [x, y + 13], [x - 10, y]], col); line(c, [[x, y - 14], [x, y + 13]], 1, 'rgba(255,255,255,.7)'); }
      for (const d of [-72, -28, 28, 72, 0]) tree(c, d + (d ? 0 : 4), 41, 11, 1.7); [-66, -47, 47, 66].forEach((d, i) => house(c, d, i + 3, null)); [-1, 1, 0].forEach(l => house(c, l * LANE, l + 1, l)); if (mango != null) bunch(c, mango); for (const d of [-57, -38, -14, 14, 38, 57]) tree(c, d, 35.6, 5.4, .8);
      const edge = []; for (let d = -84; d <= 84; d += 4) { const [x, z] = polar(d, WALL + .6); edge.push([x, z]); } const low = edge.map(e => at(e[0], 0, e[1])), up = edge.map(e => at(e[0], 1.3, e[1])), gy = low[21][1];
      c.fillStyle = grad(c, 0, gy, 0, H, ...look.grass); c.beginPath(); c.moveTo(-9999, H + 9); for (const p of low) c.lineTo(p[0], p[1]); c.lineTo(9999, H + 9); c.fill();
      for (let r = 6; r < WALL; r += 8) { const a = [], b = []; for (let d = -84; d <= 84; d += 6) { const p = polar(d, r), q = polar(d, r + 4); a.push(at(p[0], 0, p[1])); b.unshift(at(q[0], 0, q[1])); } poly(c, [...a, ...b], 'rgba(255,255,255,.08)'); }
      poly(c, [...low, ...[...up].reverse()], tone(look.wall, look.night ? -.2 : 0)); line(c, up, 4, tone(look.wall, .35)); up.forEach((p, i) => { if (i % 2) line(c, [[p[0], p[1] + 2], [low[i][0], low[i][1]]], 1, 'rgba(60,20,20,.25)'); });
      // Bunting, or lanterns at night, and the crowd on the wall
      for (let d = -40; d < 40; d += 8) { const [x, z] = polar(d, WALL + .4), [a, b, s] = at(x, 1.3, z), cheer = phase === 'done' || phase === 'won' ? Math.abs(Math.sin(t * 9 + d)) * .5 : Math.abs(Math.sin(t * 1.6 + d)) * .08; disc(c, a, b - (.55 + cheer) * s, .34 * s, SKIN[Math.abs(d) % 3]); box(c, a - .4 * s, b - (.3 + cheer) * s, .8 * s, .5 * s, .2 * s, SHIRTS[Math.abs(d / 8 | 0) % 6]); if (cheer > .2) for (const q of [-1, 1]) line(c, [[a + q * .35 * s, b - (.2 + cheer) * s], [a + q * .6 * s, b - (1 + cheer) * s]], .14 * s, SKIN[Math.abs(d) % 3]); }
      for (let i = 0; i <= 16; i++) { const d = -48 + i * 6, [x, z] = polar(d, WALL + 1.2), [a, b, s] = at(x, 5.6 - Math.sin(i / 2 * 3.14) * .1 - (i % 4 === 2 ? .7 : i % 2 ? .4 : 0), z), col = ['#ff5d73', '#ffd43b', '#3bc9db', '#69db7c'][i % 4]; if (look.night) { glow(c, a, b, 1.7 * s, '#ffcf6a', .7); disc(c, a, b, .28 * s, '#ffe9a8'); } else poly(c, [[a - .35 * s, b], [a + .35 * s, b], [a, b + .75 * s]], col); }
      if (!['hit', 'done', 'won'].includes(phase)) { const p = [polar(aim * LANE - 2, 3), polar(aim * LANE - 9, WALL - 1), polar(aim * LANE + 9, WALL - 1), polar(aim * LANE + 2, 3)].map(q => at(q[0], 0, q[1])); poly(c, p, grad(c, 0, H * .8, 0, gy, 'rgba(255,240,140,.05)', 'rgba(255,240,140,.5)')); }
      const strip = (a, b, w, f) => poly(c, [at(-w, 0, a), at(-w, 0, b), at(w, 0, b), at(w, 0, a)], f), front = Math.max(-3.5, cam.z + 1.2); strip(front, FROM + 1.7, 1.7, look.rain ? '#a8845e' : '#c99c66'); strip(front, FROM + 1.5, 1.45, look.rain ? '#b9956c' : '#e0b981'); if (front < 1.3) strip(1.25, 1.36, 1.5, '#fff'); strip(FROM - 1.4, FROM - 1.28, 1.5, '#fff');
      if (phase === 'ball' && ball.u < ball.bounce) { const [a, b, s] = at(ball.mid, 0, FROM * (1 - ball.bounce) + .6), col = { yorker: '#ff5d73', bouncer: '#4dabf7', spin: '#b197fc', slow: '#69db7c' }[ball.kind] || '#fff', q = 1 + Math.sin(t * 14) * .12; oval(c, a, b, .5 * s * q, .17 * s * q, col); oval(c, a, b, .3 * s * q, .1 * s * q, 'rgba(255,255,255,.7)'); }
    }
    function hud(c) {
      const W = api.W, w = Math.min(W - 16, 420), x = (W - w) / 2, y = 52; slab(c, x, y, w, 58, 16, '#3a2a5c'); txt(c, need > 0 ? 'Need ' + need : 'Won!', x + 14, y + 20, 23, '#ffe066', 'left'); txt(c, 'from ' + plural(balls, 'ball'), x + 14, y + 44, 14, '#fff', 'left');
      txt(c, (boss ? 'Boss ' : 'Match ') + level, x + w - 14, y + 17, 15, boss ? '#ff9f9f' : '#fff', 'right'); for (let i = 0; i < wickets; i++) { const q = x + w - 20 - i * 17, gone = i >= wickets - outs; for (const j of [-4, 0, 4]) line(c, [[q + j, y + 50], [q + j + (gone ? j * .5 : 0), y + (gone ? 43 : 33)]], 2.4, gone ? '#7a6a92' : '#f7e3b0'); }
      log.slice(-5).forEach((v, i, l) => { const q = x + w / 2 + 6 + (i - (l.length - 1) / 2) * 23; disc(c, q, y + 22, 10.5, v === 'W' ? '#d8323f' : v >= 6 ? '#e8a01e' : v >= 4 ? '#2f9e6e' : 'rgba(255,255,255,.22)'); txt(c, String(v), q, y + 23, 12, '#fff'); });
      const bw = w * .36, bx = x + w / 2 - bw / 2 + 6; box(c, bx, y + 41, bw, 9, 5, 'rgba(0,0,0,.4)'); if (power > .04) box(c, bx, y + 41, bw * power, 9, 5, power >= 1 ? (Math.sin(t * 14) > 0 ? '#ffd43b' : '#ff7a2e') : '#ff922b'); if (power >= 1) txt(c, 'FIRE! Lift the next one', W / 2, y + 74, 15, '#ffd43b', 'center', 'rgba(60,20,10,.85)');
    }
    function runPanel(c) { // two runners crossing, and the throw coming in
      if (!runs || !['hit', 'done'].includes(phase) || !ball || ball.goal || (!ball.bounced && !ball.held) || ball.fire) return; const W = api.W, H = api.H, w = Math.min(W - 32, 340), x = (W - w) / 2, y = H - 92, k = runs.go ? runs.p : 0, a = runs.n % 2 ? 1 - k : k;
      slab(c, x, y, w, 62, 18, '#2c2348'); box(c, x + 26, y + 24, w - 52, 20, 10, '#d9b27a'); for (const q of [26, w - 26]) for (const j of [-4, 0, 4]) line(c, [[x + q + j, y + 42], [x + q + j, y + 22]], 2.4, '#f7e3b0');
      const A = x + 40 + (w - 80) * a, B = x + 40 + (w - 80) * (1 - a); person(c, B, y + 38, 15, { shirt: '#ffcf2e', pants: '#f4f1e6', skin: SKIN[2], cap: '#2456b8', run: runs.go ? t : 0 }); person(c, A, y + 44, 17, { shirt: '#ffcf2e', pants: '#f4f1e6', skin: SKIN[0], cap: '#2456b8', run: runs.go ? t : 0 });
      txt(c, 'Runs ' + runs.n, x + w / 2, y + 12, 14, '#ffe066'); if (ball.held && phase === 'hit') { box(c, x + 14, y + 52, w - 28, 6, 3, 'rgba(255,255,255,.15)'); box(c, x + 14, y + 52, (w - 28) * Math.min(1, runs.thrown), 6, 3, '#ff5a5a'); }
      if (phase === 'hit' && !ball.held && (!runs.go || !runs.more)) { const q = 1 + Math.sin(t * 12) * .05; txt(c, runs.go ? 'Tap for one more' : api.touch ? 'TAP TO RUN!' : 'CLICK OR SPACE TO RUN!', W / 2, y - 20, 24 * q, '#7dffb0', 'center', 'rgba(20,50,35,.85)'); }
    }

    return {
      noSwipe: true,
      start() { t = 0; FX.reset(); deck.on = false; goals.open('mango-lane-cricket', [['four', 3, 'hit # fours or sixes'], ['perfect', 4, 'time # shots perfectly'], ['six', 3, 'hit # sixes'], ['win', 3, 'win # matches'], ['mango', 1, 'hit # golden mangoes'], ['four', 10, 'hit # fours or sixes']]); cam = { x: 0, z: -7 }; level = 1; played = 0; aim = 0; field = null; lastLane = null; power = 0; slow = 0; skill = { bat: 0, feet: 0, hands: 0, balls: 0, mango: 0, fire: 0, life: 0 }; view(); newMatch(); goals.begin(); },
      tap(x, y) { if (deck.on) return deck.tap(x, y); if (phase === 'hit') return run(); aim = x < api.W * .38 ? -1 : x > api.W * .62 ? 1 : 0; play(y < api.H * .5); },
      dir(d) { if (deck.on) return deck.dir(d); if (phase === 'hit') { if (d === 'up' || d === 'down') run(); return; } if (d === 'left') aim = Math.max(-1, aim - 1); if (d === 'right') aim = Math.min(1, aim + 1); if (d === 'up') play(true); if (d === 'down') play(false); },
      key(k) { if (deck.on) return deck.key(k); if (k === ' ') { if (phase === 'hit') run(); else play(false); } },
      step(dt) {
        t += dt; FX.step(dt); if (deck.on) { deck.t += dt; return; } if (slow > 0) { slow -= dt; dt *= .3; } if (swing > 0) swing = Math.max(0, swing - dt);
        const far = (phase === 'hit' || (phase === 'done' && ball && ball.hit)) && ball, gx = far ? ball.x * .55 : 0, gz = far ? clamp(ball.z * .45 - 7, -7, 7) : -7, k = Math.min(1, dt * 3.5); cam.x += (gx - cam.x) * k; cam.z += (gz - cam.z) * k;
        if (phase !== 'hit' && phase !== 'done') for (const f of field) { f.jump = 0; const dx = f.hx - f.x, dz = f.hz - f.z, d = Math.hypot(dx, dz); if (d > .15) { const m = Math.min(d, 13 * dt); f.x += dx / d * m; f.z += dz / d * m; f.run += dt; } else f.run = 0; }
        if (phase === 'ball') {
          clock += dt; ball.u = clock / ball.time; if (ball.u <= 1) Object.assign(ball, deliver(ball.u)); else { ball.z = .6 - (ball.u - 1) * FROM; ball.x = ball.end; }
          if (clock > ball.time + timing().weak + .02) { const bowled = Math.abs(ball.end) < .24 && ball.kind !== 'bouncer'; if (bowled) { ball.bowled = true; FX.burst(...at(0, .8, -.4).slice(0, 2), '#f7e3b0', 16); } result(bowled ? -1 : 0, bowled ? 'Bowled!' : 'Missed it'); } return;
        }
        if (phase === 'hit') return fly(dt); clock -= dt; if (clock > 0) return;
        if (phase === 'intro' || phase === 'wait') { phase = 'run'; clock = .9; } else if (phase === 'run') bowl(); else if (phase === 'done') next();
        else if (phase === 'won') deck.open('Pick a new skill', K.shuffle(SKILLS()).slice(0, 3), q => { skill[q.id]++; level++; newMatch(); });
      },
      draw(c) {
        view(); const W = api.W, H = api.H; c.save(); FX.jolt(c, t); scene(c);
        const list = field.map(f => ({ z: f.z, f() { const [x, y, s] = at(f.x, 0, f.z), up = f.jump || (ball && ball.held === f && !ball.bounced); person(c, x, y, s * 1.5, { ...f, shirt: boss ? '#2a2140' : SHIRTS[(level + 1) % SHIRTS.length], cap: boss ? '#ffd43b' : null, armL: up ? [-.3, 1.95] : null, armR: up ? [.3, 1.95] : null }); } })); list.push({ z: FROM, f: () => bowler(c) }, { z: FROM - .2, f: () => stumps(c, FROM) });
        if (ball && phase !== 'intro') list.push({ z: ball.z, f() { if (ball.hit && !ball.held) { ball.trail.forEach((q, i) => { const p = at(...q); disc(c, p[0], p[1], 1 + i * (ball.fire ? .5 : .25), (ball.fire ? 'rgba(255,146,43,' : 'rgba(255,255,255,') + i / 34 + ')'); }); } if (ball.z > cam.z + 1) drawBall(c, ball.x, ball.y, ball.z); } });
        if (cam.z < -1) list.push({ z: .35, f: () => batter(c) }); if (cam.z < -2) list.push({ z: -.4, f: () => stumps(c, -.4, ball && ball.bowled) }); list.sort((a, b) => b.z - a.z).forEach(a => a.f());
        if (phase === 'ball' && level < 5 && ball.u < 1.05) { const p = at(ball.end, ball.rise, .6), left = Math.max(0, ball.time - clock); c.globalAlpha = [1, .85, .65, .45][level - 1]; c.lineWidth = 5; c.strokeStyle = left < timing().good ? '#7dff9a' : '#fff'; c.beginPath(); c.arc(p[0], p[1], 15 + left * 95, 0, 7); c.stroke(); c.lineWidth = 2; c.beginPath(); c.arc(p[0], p[1], 15, 0, 7); c.stroke(); c.globalAlpha = 1; }
        if (look.dark) { c.fillStyle = 'rgba(20,20,60,' + look.dark + ')'; c.fillRect(-20, -20, W + 40, H + 40); } if (look.night && ball && ball.z > cam.z + 1 && !ball.held && phase !== 'intro') drawBall(c, ball.x, ball.y, ball.z);
        if (look.rain) { c.strokeStyle = 'rgba(220,235,255,.35)'; c.lineWidth = 1.5; c.beginPath(); for (let i = 0; i < 70; i++) { const x = (i * 97 + t * 90) % (W + 40) - 20, y = (i * 173 + t * 900) % (H + 40) - 20; c.moveTo(x, y); c.lineTo(x - 4, y + 16); } c.stroke(); } c.restore();
        hud(c); runPanel(c); const tip = (s, y, size, f) => txt(c, s, W / 2, y, size, f, 'center', 'rgba(40,25,60,.85)', W - 24);
        if (level === 1 && played < 3 && ['wait', 'run', 'ball'].includes(phase)) { c.setLineDash([8, 10]); line(c, [[14, H * .5], [W - 14, H * .5]], 2, 'rgba(255,255,255,.6)'); c.setLineDash([]); tip(api.touch ? 'Tap up here to lift it' : 'Click up here, or press up, to lift it', H * .5 - 20, 16, '#fff'); tip(api.touch ? 'Tap down here to hit low' : 'Click down here, or press space, to hit low', H - 26, 16, '#fff'); }
        if (phase === 'ball' && level < 9 && ball.u < .75 && (ball.kind === 'yorker' || ball.kind === 'bouncer')) tip(ball.kind === 'yorker' ? 'Yorker: hit it low' : 'Bouncer: lift it', H * .46, 20, ball.kind === 'yorker' ? '#ffb0bb' : '#b8dcff');
        if (phase === 'intro') { tip((boss ? 'BOSS! ' : 'Beat ') + rival(), H * .5, 30, '#ffe066'); tip(target + ' runs to win', H * .5 + 34, 22, '#fff'); tip(level === 1 ? 'Aim for the side with no fielders' : level === 2 ? 'No sixes through Auntie\'s window!' : look.name, H * .5 + 62, 16, '#d9f2ff'); } else if (phase === 'wait' && mango != null) tip('Lift it into the mangoes for 10', H * .5, 17, '#ffd76a');
        FX.draw(c); if (deck.on) deck.draw(c);
      }
    };
  }
});
