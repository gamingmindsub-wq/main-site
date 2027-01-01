/* Courtyard Football: three a side in a sunlit yard of terracotta flower pots. First to three wins the match, then pick a glossy upgrade card. */
GML.register('courtyard-football', {
  title: 'Courtyard Football',
  hint: 'Drag, or use arrows/WASD, to run. Lift or press Space to kick or pass. First to three goals.',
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
    const orb = (c, x, y, r, col) => { const g = c.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r); g.addColorStop(0, tone(col, .55)); g.addColorStop(.5, col); g.addColorStop(1, tone(col, -.25)); disc(c, x, y, r, g); };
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
      burst(x, y, col, n = 14, v = 170) { for (let i = 0; i < n; i++) { const a = K.r(0, TAU), s = v * K.r(.3, 1); this.p.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - v * .2, g: 240, r: K.r(2.5, 5.5), t: 0, all: K.r(.35, .75), col, k: 0 }); } },
      confetti(x, y, n = 42, v = 300) { for (let i = 0; i < n; i++) { const a = K.r(-2.8, -.34), s = v * K.r(.4, 1.1); this.p.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: 310, r: K.r(4, 8), t: 0, all: K.r(1, 1.8), col: K.pick(['#ffd43b', '#ff6b8b', '#4dabf7', '#69db7c', '#b197fc', '#ffffff']), k: 1, a: K.r(0, 6), s: K.r(-9, 9) }); } },
      ring(x, y, col, r = 56) { this.p.push({ x, y, vx: 0, vy: 0, g: 0, r, t: 0, all: .42, col, k: 2 }); },
      say(x, y, s, col = '#fff', size = 22) { this.words.push({ x, y, s, col, size, t: 0 }); },
      shout(s, col = '#ffe066', time = 1.2) { this.big = { s, col, t: 0, all: time }; },
      tell(s) { this.news.push({ s, t: 0 }); },
      step(dt) {
        for (const p of this.p) { p.t += dt; p.vy += p.g * dt; if (p.k === 1) { p.vx *= 1 - dt * 1.4; p.vy *= 1 - dt * 1.4; p.a += p.s * dt; } p.x += p.vx * dt; p.y += p.vy * dt; }
        this.p = this.p.filter(p => p.t < p.all); if (this.p.length > 300) this.p.splice(0, this.p.length - 300);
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
        for (const w of this.words) { c.globalAlpha = Math.min(1, (1.1 - w.t) * 3); const k = Math.min(1, w.t * 7); txt(c, w.s, clamp(w.x, 60, api.W - 60), w.y - w.t * 42, w.size * (k + Math.sin(k * 3.14) * .35), w.col, 'center', 'rgba(45,22,18,.8)'); }
        c.globalAlpha = 1;
        if (this.big) { const b = this.big, k = Math.min(1, b.t * 5), s = Math.min(44, api.W / 9) * (k + Math.sin(k * 3.14) * .4); c.globalAlpha = Math.min(1, (b.all - b.t) * 5); txt(c, b.s, api.W / 2, api.H * .38, s, b.col, 'center', 'rgba(45,22,18,.88)', api.W - 30); c.globalAlpha = 1; }
        if (this.news[0]) { const n = this.news[0], k = Math.min(1, n.t * 4, (2.4 - n.t) * 4), w = Math.min(api.W - 24, 340), x = api.W / 2, y = lerp(-56, 52, k); slab(c, x - w / 2, y, w, 38, 19, '#854e3d'); star(c, x - w / 2 + 21, y + 19, 10, '#ffd43b', n.t * 2); txt(c, n.s, x + 12, y + 20, 16, '#fff', 'center', null, w - 54); }
      }
    };
    const goals = {
      open(id, list) { this.id = id; this.list = list; this.d = K.load(id, { goal: 0, best: 0 }) || {}; this.d.goal = this.d.goal || 0; this.d.best = this.d.best || 0; this.n = 0; },
      now() { const g = this.list[this.d.goal % this.list.length], x = 1 + Math.floor(this.d.goal / this.list.length); return { key: g[0], need: g[1] * x, s: g[2].replace('#', g[1] * x) }; },
      begin() { this.n = 0; FX.tell('Goal: ' + this.now().s); },
      hit(key, n = 1) { const g = this.now(); if (g.key !== key) return; this.n += n; if (this.n < g.need) return; this.d.goal++; this.n = 0; api.add(25); api.sfx('win'); FX.tell('Goal done! +25'); FX.confetti(api.W / 2, 110, 26); K.save(this.id, this.d); FX.tell('Next: ' + this.now().s); },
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
        c.fillStyle = 'rgba(42,20,14,' + Math.min(.76, this.t * 3) + ')'; c.fillRect(0, 0, W, H);
        txt(c, this.head, W / 2, B[0].y - 32, 28, '#ffe066', 'center', 'rgba(42,20,14,.92)', W - 24);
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

    const GW = 720, GOAL_H = 132, MAX_R = 12, BALL_R = 9;
    const POT_COLORS = ['#ff7eb6', '#ffd43b', '#fff5f0', '#b197fc', '#ff9f43'];
    const SKIN = ['#f0b58c', '#a8714a', '#d99a6c'], HAIR = ['#3a2418', '#c98f3f', '#1f1a28'];
    let H, tall, z, men, ball, pots, sc, round, t, m, wait, note, netRip, goalGlow, petals, charge, charging, lastHit, lastOwner, skill;

    const UPGRADES = () => [
      { id: 'boots', name: 'Turbo Boots', text: 'Run faster across the yard', col: '#2f9e6e', icon: (c, x, y, s) => { for (const q of [-.45, .15]) poly(c, [[x + q * s - s * .25, y - s * .55], [x + q * s + s * .35, y], [x + q * s - s * .25, y + s * .55], [x + q * s, y]], '#fff'); } },
      { id: 'power', name: 'Rocket Shot', text: 'Harder kicks & passes', col: '#e8590c', icon: (c, x, y, s) => { star(c, x, y, s * .95, '#ffe066', t * 2); disc(c, x, y, s * .38, '#fff'); } },
      { id: 'keeper', name: 'Safe Hands', text: 'Quicker home goalkeeper', col: '#3f83ee', icon: (c, x, y, s) => { orb(c, x, y, s * .7, '#fff'); disc(c, x, y, s * .32, '#3f83ee'); } },
      { id: 'gold', name: 'Golden Touch', text: 'Double bonus from gold pots', col: '#d98a3c', icon: (c, x, y, s) => { disc(c, x, y, s * .75, '#ffd43b'); star(c, x, y, s * .42, '#fff', .2); } }
    ];

    const lay = () => {
      tall = api.H > api.W;
      const aw = Math.max(300, api.W), ah = Math.max(400, api.H - 54);
      H = clamp(GW * (tall ? aw / ah : ah / aw), 330, 470);
      z = tall ? Math.min(ah / (GW + 34), aw / (H + 14)) : Math.min(aw / (GW + 34), ah / (H + 14));
    };
    const toScreen = (px, py) => {
      const aw = api.W, ah = api.H, cy = (ah + 46) / 2;
      return tall ? [aw / 2 + (py - H / 2) * z, cy - (px - GW / 2) * z] : [aw / 2 + (px - GW / 2) * z, cy + (py - H / 2) * z];
    };
    const spawnPetals = (px, py, c) => { for (let i = 0; i < 7; i++) { const a = K.r(0, TAU), v = K.r(40, 105); petals.push({ x: px, y: py, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: K.r(.45, .85), max: .85, c, r: K.r(2.8, 4.8), a: K.r(0, TAU) }); } };
    const kickoff = () => {
      men = [];
      for (let s = 0; s < 2; s++) for (let i = 0; i < 3; i++) { const fx0 = [.085, .29, .39][i], fy0 = [.5, .28, .72][i], hx = (s ? 1 - fx0 : fx0) * GW, hy = fy0 * H; men.push({ s, i, hx, hy, x: hx, y: hy, w: 0, a: s ? Math.PI : 0, cd: 0, dive: 0, sq: 0 }); }
      ball = { x: GW / 2, y: H / 2, vx: 0, vy: 0, a: 0, h: 0, vz: 0 };
      lastHit = null; lastOwner = null; charge = 0; charging = false;
    };
    const setup = () => {
      lay(); pots = [];
      const count = 2 + Math.min(4, round);
      for (let i = 0; i < count; i++) {
        let px = GW / 2, py = H / 2, ok = false;
        for (let tries = 0; tries < 30 && !ok; tries++) {
          px = GW * K.r(.22, .78); py = H * (i % 2 ? K.r(.11, .28) : K.r(.72, .89));
          ok = Math.hypot(px - GW / 2, py - H / 2) > 78 && pots.every(q => Math.hypot(q.x - px, q.y - py) > 58);
        }
        pots.push({ x: px, y: py, r: 17, c: i, shake: 0, gold: i === count - 1 && round >= 1 });
      }
      sc = [0, 0]; netRip = [0, 0]; goalGlow = 0; petals = []; kickoff(); wait = .75;
      FX.shout('Match ' + (round + 1), '#ffe066', 1.1);
      goals.best(round + 1);
    };
    const kick = (o, tx, ty, v, lift = 0) => {
      const a = Math.atan2(ty - ball.y, tx - ball.x);
      ball.vx = Math.cos(a) * v; ball.vy = Math.sin(a) * v; if (lift > 0) ball.vz = lift;
      o.cd = .36; o.sq = 1; lastOwner = o.s;
      FX.ring(...toScreen(ball.x, ball.y), o.s ? '#b197fc' : '#ffe066', 34 * z);
      api.sfx('tap');
    };
    const mine = () => men.filter(o => !o.s && o.i).reduce((a, b) => Math.hypot(a.x - ball.x, a.y - ball.y) - (a.me ? 36 : 0) < Math.hypot(b.x - ball.x, b.y - ball.y) - (b.me ? 36 : 0) ? a : b);
    const shoot = (power = .6) => {
      const o = men.find(q => q.me); if (!o || Math.hypot(o.x - ball.x, o.y - ball.y) > 46) return;
      const boost = 1 + skill.power * .12, mate = men.find(q => !q.s && q.i && q !== o), dx = Math.cos(o.a), dy = Math.sin(o.a);
      if (mate && Math.abs(K.turn(o.a, Math.atan2(mate.y - o.y, mate.x - o.x))) < .48 && mate.x > o.x - 50) {
        kick(o, mate.x + 28, mate.y, (380 + power * 60) * boost, 75);
        FX.say(...toScreen(o.x, o.y - 22), 'Pass!', '#fff3b0', 20);
      } else if (o.x > GW * .38 && dx > -.15) {
        const y = H / 2 + K.clamp((o.y + dy * (GW - o.x)) - H / 2, -GOAL_H * .4, GOAL_H * .4);
        kick(o, GW, y, (490 + power * 115) * boost, 135 + power * 60);
        if (power > .6) FX.say(...toScreen(o.x, o.y - 22), 'Boom!', '#ffd43b', 22);
      } else kick(o, o.x + dx * 120, o.y + dy * 120, (425 + power * 90) * boost, 95);
    };

    return {
      get S() { return { men, ball, W: GW, H, tall, goalH: GOAL_H }; },
      start() {
        lay(); round = 0; t = 0; m = {}; note = null; petals = []; netRip = [0, 0]; goalGlow = 0; charge = 0; charging = false;
        skill = { boots: 0, power: 0, keeper: 0, gold: 0 }; FX.reset(); deck.on = false;
        goals.open('courtyard-football', [['goal', 3, 'score # goals'], ['match', 1, 'win # match'], ['pot', 2, 'hit # gold pots'], ['goal', 9, 'score # goals']]);
        setup(); goals.begin();
      },
      tap(x, y) { if (deck.on) deck.tap(x, y); },
      dir(d) { if (deck.on) deck.dir(d); },
      key(k) { if (deck.on) return deck.key(k); if (k === ' ') { shoot(Math.max(.45, charge)); charge = 0; charging = false; } },
      up() { if (deck.on) return; shoot(charging ? Math.max(.45, charge) : .55); charge = 0; charging = false; },
      step(dt) {
        lay(); t += dt; FX.step(dt); if (deck.on) { deck.t += dt; return; }
        goalGlow = Math.max(0, goalGlow - dt * 1.4); netRip[0] = Math.max(0, netRip[0] - dt * 2.5); netRip[1] = Math.max(0, netRip[1] - dt * 2.5);
        for (const p of pots) p.shake = Math.max(0, p.shake - dt * 4);
        for (let i = petals.length - 1; i >= 0; i--) { const p = petals[i]; p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 1 - 1.8 * dt; p.vy *= 1 - 1.8 * dt; p.a += dt * 5; if (p.life <= 0) petals.splice(i, 1); }
        if (note && (note.t -= dt) <= 0) {
          const e = note.end; note = null;
          if (e === 'win') { deck.open('Match ' + (round + 1) + ' Won!', K.shuffle(UPGRADES()).slice(0, 3), q => { skill[q.id]++; round++; setup(); }); return; }
          if (e === 'lose') { api.over('Full time. You won ' + round + (round === 1 ? ' match.' : ' matches.')); return; }
          kickoff(); wait = .55;
        }
        if (note?.end) return; if (wait > 0) { wait -= dt; return; }
        if (api.held.has('space')) { charging = true; charge = Math.min(1, charge + dt * 1.8); }
        let s = K.stick(api, m); if (tall) s = { x: -s.y, y: s.x };
        const me = mine(); men.forEach(o => { o.me = o === me; o.cd = Math.max(0, o.cd - dt); o.dive = Math.max(0, o.dive - dt * 2.8); o.sq = Math.max(0, o.sq - dt * 5); });
        const aiSkill = Math.min(1, .28 + round * .11);
        const foe = men.filter(o => o.s && o.i).reduce((a, b) => Math.hypot(a.x - ball.x, a.y - ball.y) < Math.hypot(b.x - ball.x, b.y - ball.y) ? a : b);
        for (const o of men) {
          let tx, ty, v;
          if (o.me) {
            const l = Math.hypot(s.x, s.y);
            if (l > .1) { const spd = 178 + skill.boots * 22; o.a = Math.atan2(s.y, s.x); o.x += s.x * spd * dt; o.y += s.y * spd * dt; o.w += dt * 12; }
          } else {
            if (!o.i) { tx = o.s ? GW - 26 : 26; ty = clamp(ball.y, H / 2 - GOAL_H / 2 + 12, H / 2 + GOAL_H / 2 - 12); v = o.s ? 72 + aiSkill * 62 : 124 + skill.keeper * 26; if (Math.hypot(ball.x - o.x, ball.y - o.y) < 52) { tx = ball.x; ty = ball.y; if (Math.hypot(ball.vx, ball.vy) > 220) o.dive = 1; } }
            else if (o === foe) { tx = ball.x + 8; ty = ball.y; v = 96 + aiSkill * 60; }
            else if (o.s) { tx = clamp(ball.x + (ball.x > GW / 2 ? 95 : -45), GW * .2, GW * .86); ty = o.hy; v = 98; }
            else { tx = clamp(ball.x + 115, GW * .2, GW * .88); ty = clamp(o.hy + (ball.y - H / 2) * .25, 42, H - 42); v = 142; }
            const d = Math.hypot(tx - o.x, ty - o.y); if (d > 4) { const st = Math.min(d, v * dt); o.x += (tx - o.x) / d * st; o.y += (ty - o.y) / d * st; o.a = Math.atan2(ty - o.y, tx - o.x); o.w += dt * 10; }
          }
          for (const p of pots) { const dx = o.x - p.x, dy = o.y - p.y, d = Math.hypot(dx, dy) || 1; if (d < p.r + MAX_R) { o.x = p.x + dx / d * (p.r + MAX_R); o.y = p.y + dy / d * (p.r + MAX_R); } }
          for (const q of men) if (q !== o) { const dx = o.x - q.x, dy = o.y - q.y, d = Math.hypot(dx, dy) || 1; if (d < 24) { o.x += dx / d * (24 - d) * .5; o.y += dy / d * (24 - d) * .5; } }
          o.x = clamp(o.x, MAX_R, GW - MAX_R); o.y = clamp(o.y, MAX_R, H - MAX_R);
          const d = Math.hypot(ball.x - o.x, ball.y - o.y);
          if (d < 23 && !o.cd) {
            const a = o.a;
            if (o.me) { ball.vx = (o.x + Math.cos(a) * 19 - ball.x) * 13 + Math.cos(a) * 65; ball.vy = (o.y + Math.sin(a) * 19 - ball.y) * 13 + Math.sin(a) * 65; lastOwner = 0; }
            else if (!o.i) { kick(o, o.s ? GW * .35 : GW * .65, K.r(.18, .82) * H, 400, 110); if (o.s) o.dive = .8; }
            else if (o.s) { if (o.x < GW * (.36 + aiSkill * .14) && Math.random() < dt * (1.5 + aiSkill * 5)) kick(o, 0, H / 2 + K.r(-1, 1) * GOAL_H * (.9 - aiSkill * .48), 335 + aiSkill * 155, 90); else { ball.vx = -85 - aiSkill * 42; ball.vy = (H / 2 - ball.y) * .55; lastOwner = 1; } }
            else kick(o, GW, H / 2 + K.r(-46, 46), 345, 75);
          }
        }
        ball.x += ball.vx * dt; ball.y += ball.vy * dt; ball.vx *= 1 - .82 * dt; ball.vy *= 1 - .82 * dt; ball.a += (Math.abs(ball.vx) + Math.abs(ball.vy)) * dt * .03;
        if (ball.h > 0 || ball.vz > 0) { ball.vz -= 520 * dt; ball.h += ball.vz * dt; if (ball.h <= 0) { ball.h = 0; ball.vz = Math.abs(ball.vz) > 65 ? -ball.vz * .42 : 0; } }
        if (ball.y < BALL_R || ball.y > H - BALL_R) { ball.y = clamp(ball.y, BALL_R, H - BALL_R); ball.vy *= -.76; api.sfx('tap'); }
        for (const p of pots) {
          const dx = ball.x - p.x, dy = ball.y - p.y, d = Math.hypot(dx, dy) || 1;
          if (d < p.r + BALL_R) {
            const q = (ball.vx * dx + ball.vy * dy) / d; ball.x = p.x + dx / d * (p.r + BALL_R); ball.y = p.y + dy / d * (p.r + BALL_R);
            if (q < 0) {
              ball.vx -= 1.72 * q * dx / d; ball.vy -= 1.72 * q * dy / d; p.shake = 1;
              spawnPetals(p.x, p.y, p.gold ? '#ffd43b' : POT_COLORS[p.c % POT_COLORS.length]);
              if (p.gold && lastOwner === 0 && lastHit !== p) { lastHit = p; const pts = 2 * (1 + skill.gold); api.add(pts); api.sfx('good'); FX.say(...toScreen(p.x, p.y - 16), '+' + pts + ' Gold!', '#ffe066', 21); goals.hit('pot'); }
              else api.sfx('tap');
            }
          }
        }
        if (Math.hypot(ball.vx, ball.vy) < 18 && (ball.x < 28 || ball.x > GW - 28) && (ball.y < 28 || ball.y > H - 28)) { ball.vx += (GW / 2 - ball.x) * .12; ball.vy += (H / 2 - ball.y) * .12; }
        if (ball.x < BALL_R || ball.x > GW - BALL_R) {
          if (Math.abs(ball.y - H / 2) < GOAL_H / 2) {
            const us = ball.x > GW / 2 ? 0 : 1; sc[us]++; netRip[us ? 0 : 1] = 1; goalGlow = 1; FX.shake = us ? 6 : 11;
            const [gx, gy] = toScreen(us ? 24 : GW - 24, H / 2);
            FX.confetti(gx, gy, us ? 18 : 42, 260); api.sfx(us ? 'bad' : 'win');
            if (!us) { api.add(5); goals.hit('goal'); }
            const over = sc[us] >= 3; if (over && !us) { api.add(20); goals.hit('match'); }
            FX.shout(over ? (us ? 'They win' : 'Match Won!') : us ? 'They score!' : 'GOAL! +5', us ? '#ffb3b3' : '#ffe066', over ? 1.8 : 1.15);
            note = { t: over ? 1.85 : 1.15, end: over ? (us ? 'lose' : 'win') : 'go' };
          } else { ball.x = clamp(ball.x, BALL_R, GW - BALL_R); ball.vx *= -.76; api.sfx('tap'); }
        }
      },
      draw(c) {
        lay(); const aw = api.W, ah = api.H;
        c.fillStyle = grad(c, 0, 0, aw, ah, '#c98055', '#96543c'); c.fillRect(0, 0, aw, ah);
        c.save(); FX.jolt(c, t); c.translate(aw / 2, (ah + 46) / 2); if (tall) c.rotate(-Math.PI / 2); c.scale(z, z); c.translate(-GW / 2, -H / 2);
        box(c, -18, -8, GW + 36, H + 16, 14, 'rgba(40,16,10,.34)'); slab(c, -16, -6, GW + 32, H + 12, 12, '#8a503e', 5);
        for (let i = 0; i < GW / 48; i++) for (let j = 0; j < H / 48; j++) { c.fillStyle = (i + j) % 2 ? '#ecc99c' : '#e0bb8c'; c.fillRect(i * 48, j * 48, Math.min(48, GW - i * 48), Math.min(48, H - j * 48)); }
        c.fillStyle = grad(c, 0, 0, GW, H, 'rgba(255,248,215,.18)', 'rgba(255,248,215,0)', 'rgba(110,50,25,.14)'); c.fillRect(0, 0, GW, H);
        if (goalGlow > 0) { c.fillStyle = 'rgba(255,230,120,' + goalGlow * .24 + ')'; c.fillRect(0, 0, GW, H); }
        c.strokeStyle = 'rgba(255,255,255,.86)'; c.lineWidth = 4; c.strokeRect(2, 2, GW - 4, H - 4);
        line(c, [[GW / 2, 0], [GW / 2, H]], 4, 'rgba(255,255,255,.86)'); c.beginPath(); c.arc(GW / 2, H / 2, 54, 0, TAU); c.stroke(); disc(c, GW / 2, H / 2, 5, '#fff');
        c.strokeRect(2, H / 2 - 96, 86, 192); c.strokeRect(GW - 88, H / 2 - 96, 86, 192);
        for (let s = 0; s < 2; s++) { const gx = s === 0 ? -16 : GW, rip = netRip[s] * Math.sin(t * 28) * 5; box(c, gx + (s === 0 ? -rip : 0), H / 2 - GOAL_H / 2, 16 + Math.abs(rip), GOAL_H, 3, 'rgba(255,255,255,.35)'); for (let y = H / 2 - GOAL_H / 2 + 14; y < H / 2 + GOAL_H / 2; y += 16) line(c, [[gx, y], [gx + 16, y]], 1.4, 'rgba(255,255,255,.72)'); c.strokeStyle = '#fff'; c.lineWidth = 4; c.strokeRect(gx, H / 2 - GOAL_H / 2, 16, GOAL_H); }
        for (const p of pots) {
          const px = p.x + Math.sin(t * 45) * p.shake * 3, py = p.y;
          disc(c, px + 4, py + 5, p.r, 'rgba(40,16,10,.26)');
          if (p.gold) glow(c, px, py, p.r + 22, '#ffd43b', .55 + Math.sin(t * 6) * .2);
          orb(c, px, py, p.r, '#b5562f'); disc(c, px, py, p.r - 3.2, '#73341d');
          const fc = p.gold ? '#ffd43b' : POT_COLORS[p.c % POT_COLORS.length];
          for (let i = 0; i < 6; i++) { const ang = i * 1.047 + Math.sin(t * 1.8 + p.c) * .06; disc(c, px + Math.cos(ang) * 8.5, py + Math.sin(ang) * 8.5, 6.2, fc); }
          orb(c, px, py, 6, '#59b34f');
        }
        for (const o of men) {
          oval(c, o.x + 3, o.y + 5, 13, 10, 'rgba(40,18,8,.25)');
          if (o.me) { c.strokeStyle = '#fff8d6'; c.lineWidth = 3.2; c.beginPath(); c.arc(o.x, o.y, 19 + Math.sin(t * 8) * 1.5, 0, TAU); c.stroke(); if (Math.hypot(o.x - ball.x, o.y - ball.y) < 46) { const ax = o.x + Math.cos(o.a) * 32, ay = o.y + Math.sin(o.a) * 32; line(c, [[o.x + Math.cos(o.a) * 20, o.y + Math.sin(o.a) * 20], [ax, ay]], 3.2, '#ffe066'); disc(c, ax, ay, 4, '#fff'); } }
          c.save(); c.translate(o.x, o.y); c.rotate(o.a); const st = 1 + o.sq * .22; c.scale(st, 1 / Math.sqrt(st)); const q = Math.sin(o.w) * 6;
          oval(c, q, -5.5, 6, 3.8, '#2a2220'); oval(c, -q, 5.5, 6, 3.8, '#2a2220');
          if (!o.i && o.dive > .1) { oval(c, 5, -15, 4, 7, '#fff'); oval(c, 5, 15, 4, 7, '#fff'); }
          oval(c, 0, 0, 8.5, 13.5, grad(c, 0, -13, 0, 13, o.s ? '#8a78f2' : '#ff9457', o.s ? '#5844b8' : '#e05819'));
          box(c, -2, -10, 4, 20, 2, 'rgba(255,255,255,.32)'); disc(c, 1.2, 0, 7.6, SKIN[o.i]); disc(c, -1.6, 0, 6.6, HAIR[o.i]); c.restore();
        }
        const bs = 1 + ball.h * .018; disc(c, ball.x + 2 + ball.h * .2, ball.y + 3 + ball.h * .25, BALL_R * (1 - ball.h * .005), 'rgba(40,18,8,.28)');
        c.save(); c.translate(ball.x, ball.y - ball.h * .55); c.scale(bs, bs); orb(c, 0, 0, BALL_R, '#ffffff');
        for (let i = 0; i < 3; i++) disc(c, Math.cos(ball.a + i * 2.094) * 4.5, Math.sin(ball.a + i * 2.094) * 4.5, 2.3, '#2f2933');
        c.restore();
        for (const p of petals) { c.save(); c.globalAlpha = Math.max(0, p.life / p.max); c.translate(p.x, p.y); c.rotate(p.a); oval(c, 0, 0, p.r, p.r * .6, p.c); c.restore(); }
        for (let side = 0; side < 2; side++) { const y = side === 0 ? -2 : H + 2; line(c, [[GW * .06, y], [GW * .94, y]], 2, '#6b4a3a'); for (let i = 0; i < 9; i++) { const bx = GW * .09 + i * GW * .092, sw = Math.sin(t * 2.5 + i + side * 2) * 3; poly(c, [[bx, y], [bx + 24, y], [bx + 12 + sw, y + (side === 0 ? 13 : -13)]], ['#ff8fa8', '#8fd0ff', '#fff5e6', '#ffd98a'][i % 4]); } }
        c.restore();
        // Glossy 3D scoreboard pill in top 50px
        slab(c, aw / 2 - 126, 6, 252, 34, 17, '#6b3f33', 4);
        disc(c, aw / 2 - 58, 23, 6.5, '#ff7a3d'); disc(c, aw / 2 + 58, 23, 6.5, '#8b7cf8');
        txt(c, 'M' + (round + 1) + '   ' + sc[0] + ' : ' + sc[1], aw / 2, 24, 17, '#fff', 'center', 'rgba(40,18,12,.6)');
        FX.draw(c); if (deck.on) deck.draw(c); else K.drawStick(c, m);
      }
    };
  }
});
