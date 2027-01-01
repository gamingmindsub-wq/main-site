/* Minesweeper: clear every safe meadow tile! First tap is always safe. Toggle Flag (or hold), chord numbers & unlock gadgets! */
GML.register('minesweeper', {
  title: 'Minesweeper',
  hint: 'Tap to dig safe tiles! Toggle Flag Mode (or press F / hold) to mark mines. Tap solved numbers to chord.',
  create(api) {
    // ---------- Shared theme: colours, shapes, text, FX, goals, choice cards ----------
    const K = GML.kit, TAU = Math.PI * 2, clamp = K.clamp, lerp = (a, b, k) => a + (b - a) * k;
    const tone = (hex, k) => { const n = parseInt(hex.slice(1), 16), to = k > 0 ? 255 : 0, m = Math.abs(k); return 'rgb(' + [n >> 16, n >> 8 & 255, n & 255].map(v => Math.round(v + (to - v) * m)).join(',') + ')'; };
    const grad = (c, x0, y0, x1, y1, ...cols) => { const g = c.createLinearGradient(x0, y0, x1, y1); cols.forEach((q, i) => g.addColorStop(i / (cols.length - 1), q)); return g; };
    const glow = (c, x, y, r, col, a = 1) => { const g = c.createRadialGradient(x, y, 0, x, y, r), n = parseInt(col.slice(1), 16), s = (n >> 16) + ',' + (n >> 8 & 255) + ',' + (n & 255); g.addColorStop(0, 'rgba(' + s + ',' + a + ')'); g.addColorStop(1, 'rgba(' + s + ',0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
    const rounded = (c, x, y, w, h, r) => { r = Math.max(0, Math.min(r, w / 2, h / 2)); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
    const box = (c, x, y, w, h, r, fill) => { rounded(c, x, y, w, h, r); c.fillStyle = fill; c.fill(); };
    const disc = (c, x, y, r, fill) => { c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU); c.fillStyle = fill; c.fill(); };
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
      burst(x, y, col, n = 12, v = 150) { for (let i = 0; i < n; i++) { const a = K.r(0, TAU), s = v * K.r(.3, 1); this.p.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 25, g: 240, r: K.r(2.5, 5), t: 0, all: K.r(.35, .75), col, k: 0 }); } },
      confetti(x, y, n = 42, v = 290) { for (let i = 0; i < n; i++) { const a = K.r(-2.8, -.34), s = v * K.r(.4, 1.1); this.p.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: 270, r: K.r(4, 8), t: 0, all: K.r(1, 1.8), col: K.pick(['#ffd43b', '#ff6b8b', '#51cf66', '#4dabf7', '#ffffff']), k: 1, a: K.r(0, 6), s: K.r(-9, 9) }); } },
      ring(x, y, col, r = 44) { this.p.push({ x, y, vx: 0, vy: 0, g: 0, r, t: 0, all: .4, col, k: 2 }); },
      say(x, y, s, col = '#fff', size = 20) { this.words.push({ x, y, s, col, size, t: 0 }); },
      shout(s, col = '#ffe066', time = 1.3) { this.big = { s, col, t: 0, all: time }; },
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
        for (const w of this.words) { c.globalAlpha = Math.min(1, (1.1 - w.t) * 3); const k = Math.min(1, w.t * 7); txt(c, w.s, clamp(w.x, 60, api.W - 60), w.y - w.t * 40, w.size * (k + Math.sin(k * 3.14) * .35), w.col, 'center', 'rgba(20,35,28,.88)'); }
        c.globalAlpha = 1;
        if (this.big) { const b = this.big, k = Math.min(1, b.t * 5), s = Math.min(40, api.W / 9.5) * (k + Math.sin(k * 3.14) * .4); c.globalAlpha = Math.min(1, (b.all - b.t) * 5); txt(c, b.s, api.W / 2, api.H * .44, s, b.col, 'center', 'rgba(20,35,28,.92)', api.W - 28); c.globalAlpha = 1; }
        if (this.news[0]) { const n = this.news[0], k = Math.min(1, n.t * 4, (2.4 - n.t) * 4), w = Math.min(api.W - 24, 330), x = api.W / 2, y = lerp(-56, 52, k); slab(c, x - w / 2, y, w, 38, 19, '#2b7a4b'); star(c, x - w / 2 + 21, y + 19, 10, '#ffd43b', n.t * 2); txt(c, n.s, x + 12, y + 20, 16, '#fff', 'center', null, w - 54); }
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
        c.fillStyle = 'rgba(18,32,26,' + Math.min(.8, this.t * 3) + ')'; c.fillRect(0, 0, W, H);
        txt(c, this.head, W / 2, B[0].y - 32, 28, '#ffe066', 'center', 'rgba(18,32,26,.92)', W - 24);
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

    const NUM_COL = ['', '#2563eb', '#16a34a', '#dc2626', '#7c3aed', '#b45309', '#0891b2', '#1e293b', '#be123c'];
    const GADGETS = () => [
      { id: 'shield', name: 'Blast Shield', text: '+1 Defuse Kit if you tap a mine', col: '#2f9e6e', icon: (c, x, y, s) => { orb(c, x, y, s * .72, '#74c0fc'); } },
      { id: 'radar', name: 'Sonar Ping', text: '+1 Radar button to auto-flag a mine', col: '#3b82f6', icon: (c, x, y, s) => { star(c, x, y, s * .85, '#ffe066', t * 2); } },
      { id: 'gold', name: 'Gold Detector', text: 'Bonus +15 points on every clear', col: '#d98a3c', icon: (c, x, y, s) => { txt(c, '+15', x, y, 18, '#fff'); } }
    ];
    let C, R, N, mines, near, openSet, flags, boomAt, live, flagging, wins, t, cur, press, endTimer, endState, perks, B, flagBtn, radarBtn;

    const around = i => {
      const out = [], x = i % C, y = Math.floor(i / C);
      for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) {
        const p = x + a, q = y + b;
        if ((a || b) && p >= 0 && q >= 0 && p < C && q < R) out.push(q * C + p);
      }
      return out;
    };

    const lay = () => {
      const W = api.W, H = api.H;
      const cell = Math.floor(Math.min((W - 24) / C, (H - 122) / R, 52));
      const bw = cell * C + 12, bh = cell * R + 12;
      const bx = Math.round((W - bw) / 2), by = Math.round(52 + (H - 110 - bh) / 2);
      B = { bx, by, bw, bh, cell };
      const btnW = 132;
      flagBtn = { x: W / 2 - btnW - 6, y: H - 52, w: btnW, h: 42 };
      radarBtn = { x: W / 2 + 6, y: H - 52, w: btnW, h: 42 };
    };
    const cellCenter = i => [B.bx + 6 + (i % C + .5) * B.cell, B.by + 6 + (Math.floor(i / C) + .5) * B.cell];

    const placeMines = first => {
      const keep = new Set([first, ...around(first)]), free = [...Array(C * R).keys()].filter(i => !keep.has(i));
      mines = new Set();
      while (mines.size < N && free.length) mines.add(free.splice(Math.floor(Math.random() * free.length), 1)[0]);
      near = [...Array(C * R).keys()].map(i => around(i).filter(j => mines.has(j)).length);
    };

    const newBoard = () => {
      const wide = api.W > api.H;
      C = wide ? 11 : 8;
      R = wide ? 7 : 10;
      N = Math.min(wide ? 18 : 16, (wide ? 10 : 9) + wins * 2);
      mines = null; near = null;
      openSet = new Set(); flags = new Set();
      boomAt = -1; live = true; flagging = false;
      cur = Math.floor((C * R) / 2); press = null;
      endTimer = 0; endState = null;
      lay();
      FX.shout('Field ' + (wins + 1), '#ffe066', 1.05);
    };

    const mark = i => {
      if (!live || openSet.has(i)) return;
      const [cx, cy] = cellCenter(i);
      if (flags.delete(i)) { api.sfx('tap'); }
      else { flags.add(i); api.sfx('flip'); FX.ring(cx, cy, '#ff4d6d', B.cell * .65); goals.hit('flag'); }
    };

    const checkWin = () => {
      if (openSet.size === C * R - N) {
        live = false; wins++;
        const pts = 40 + perks.gold * 15;
        api.add(pts); api.sfx('win');
        goals.hit('win'); goals.best(wins);
        FX.confetti(api.W / 2, api.H * .42, 46, 300);
        FX.shout('Field Clear! +' + pts, '#ffe066', 1.55);
        endState = 'win'; endTimer = 1.65;
      }
    };

    const dig = i => {
      if (!live || flags.has(i)) return;
      // Smart Chording on already-open number!
      if (openSet.has(i)) {
        if (near && near[i] > 0) {
          const nb = around(i);
          const fCnt = nb.filter(j => flags.has(j)).length;
          if (fCnt === near[i]) {
            for (const j of nb) if (!openSet.has(j) && !flags.has(j)) dig(j);
          }
        }
        return;
      }
      if (!mines) placeMines(i);
      const [cx, cy] = cellCenter(i);
      if (mines.has(i)) {
        if (perks.shield > 0) {
          perks.shield--;
          flags.add(i);
          api.sfx('perfect'); FX.shake = 5;
          FX.ring(cx, cy, '#74c0fc', 56);
          FX.say(cx, cy - 18, 'Defused!', '#74c0fc', 21);
          return;
        }
        live = false; boomAt = i;
        FX.shake = 10; api.sfx('bad');
        FX.burst(cx, cy, '#ff6b6b', 22, 210);
        FX.shout('BOOM!', '#ffb3b3', 1.35);
        endState = 'lose'; endTimer = 1.45;
        return;
      }
      const todo = [i]; let n = 0;
      while (todo.length) {
        const k = todo.pop();
        if (openSet.has(k) || flags.has(k)) continue;
        openSet.add(k); n++;
        if (n <= 8) {
          const [kx, ky] = cellCenter(k);
          FX.burst(kx, ky, '#a8e6a3', 4, 90);
        }
        if (!near[k]) todo.push(...around(k));
      }
      api.add(n); goals.hit('safe', n);
      api.sfx(n > 2 ? 'good' : 'tap');
      checkWin();
    };

    const useRadar = () => {
      if (!live) return;
      if (perks.radar <= 0) { api.sfx('bad'); FX.say(radarBtn.x + 60, radarBtn.y - 12, 'Win to earn Radar', '#ffb3b3', 17); return; }
      if (!mines) { dig(Math.floor(C * R / 2)); return; }
      const unflagged = [...mines].filter(m => !flags.has(m));
      if (unflagged.length) {
        perks.radar--;
        const pick = K.pick(unflagged);
        flags.add(pick);
        const [cx, cy] = cellCenter(pick);
        api.sfx('perfect');
        FX.ring(cx, cy, '#ffe066', 54);
        FX.say(cx, cy - 18, 'Mine Found!', '#ffe066', 20);
        goals.hit('flag');
      }
    };

    const drawFlag = (c, x, y, s) => {
      line(c, [[x - s * .22, y + s * .34], [x - s * .22, y - s * .34]], 2.8, '#25224f');
      poly(c, [[x - s * .2, y - s * .34], [x + s * .34, y - s * .14], [x - s * .2, y + s * .06]], '#ff3b5c');
    };
    const drawMine = (c, x, y, s) => {
      for (let a = 0; a < 4; a++) {
        const ang = a * Math.PI / 4;
        line(c, [[x - Math.cos(ang) * s * .36, y - Math.sin(ang) * s * .36], [x + Math.cos(ang) * s * .36, y + Math.sin(ang) * s * .36]], 2.4, '#1e1b38');
      }
      orb(c, x, y, s * .27, '#2b2848');
      disc(c, x - s * .09, y - s * .09, s * .07, '#fff');
    };

    return {
      calm: true,
      get S() { return { C, R, N, mines, near, openSet, flags, B, dig, mark, useRadar }; },
      start() {
        t = 0; wins = 0;
        perks = { shield: 1, radar: 1, gold: 0 };
        FX.reset(); deck.on = false;
        goals.open('minesweeper', [['safe', 25, 'uncover # safe tiles'], ['flag', 5, 'flag # mines'], ['win', 1, 'clear # minefield']]);
        newBoard(); goals.begin();
      },
      tap(x, y) {
        lay(); if (deck.on) return deck.tap(x, y);
        if (inside(flagBtn, x, y)) { flagging = !flagging; api.sfx('tap'); return; }
        if (inside(radarBtn, x, y)) { useRadar(); return; }
        const cx = Math.floor((x - (B.bx + 6)) / B.cell), cy = Math.floor((y - (B.by + 6)) / B.cell);
        if (cx >= 0 && cx < C && cy >= 0 && cy < R) {
          const idx = cy * C + cx;
          cur = idx;
          press = { idx, t: 0, done: false };
        }
      },
      up() {
        if (press && !press.done && !deck.on) {
          if (flagging) mark(press.idx);
          else dig(press.idx);
        }
        press = null;
      },
      dir(d) {
        if (deck.on) return deck.dir(d);
        const x = cur % C, y = Math.floor(cur / C);
        if (d === 'left' && x > 0) cur--;
        if (d === 'right' && x < C - 1) cur++;
        if (d === 'up' && y > 0) cur -= C;
        if (d === 'down' && y < R - 1) cur += C;
        api.sfx('tap');
      },
      key(k) {
        if (deck.on) return deck.key(k);
        if (k === 'f' || k === 'F') { flagging = !flagging; api.sfx('tap'); }
        else if (k === 'r' || k === 'R') useRadar();
        else if (k === ' ' || k === 'Enter') { flagging ? mark(cur) : dig(cur); }
      },
      step(dt) {
        lay(); t += dt; FX.step(dt);
        if (deck.on) { deck.t += dt; return; }
        if (press && !press.done) {
          press.t += dt;
          if (press.t > .32) {
            press.done = true;
            mark(press.idx);
          }
        }
        if (endTimer > 0 && (endTimer -= dt) <= 0) {
          endTimer = 0;
          if (endState === 'lose') {
            return api.over('You uncovered ' + openSet.size + ' safe tiles and cleared ' + wins + (wins === 1 ? ' field.' : ' fields.'));
          }
          deck.open('Field Cleared! Pick Gear', K.shuffle(GADGETS()), q => {
            perks[q.id]++; newBoard();
          });
        }
      },
      draw(c) {
        lay(); const W = api.W, H = api.H;
        c.fillStyle = grad(c, 0, 0, 0, H, '#1f4037', '#2f5d4e'); c.fillRect(0, 0, W, H);
        c.save(); FX.jolt(c, t);

        // Glossy 3D Stone & Meadow Board Frame
        slab(c, B.bx, B.by, B.bw, B.bh, 16, '#52796f', 6);

        for (let i = 0; i < C * R; i++) {
          const col = i % C, row = Math.floor(i / C);
          const tx = B.bx + 6 + col * B.cell, ty = B.by + 6 + row * B.cell, s = B.cell;
          const isOpen = openSet.has(i), isMine = mines && mines.has(i), showMine = !live && isMine;
          if (isOpen || showMine) {
            const bg = i === boomAt ? '#ff8787' : ((col + row) % 2 ? '#f1e8d2' : '#e6dbc2');
            box(c, tx + 1, ty + 1, s - 2, s - 2, 6, bg);
            if (showMine) drawMine(c, tx + s / 2, ty + s / 2, s);
            else if (near && near[i] > 0) {
              txt(c, String(near[i]), tx + s / 2, ty + s / 2 + 1, s * .56, NUM_COL[near[i]]);
            }
          } else {
            const grass = (col + row) % 2 ? '#74c668' : '#63b558';
            slab(c, tx + 1.5, ty + 1.5, s - 3, s - 5, 7, grass, 2.5);
            if (flags.has(i)) drawFlag(c, tx + s / 2, ty + s / 2, s);
          }
          if (!api.touch && i === cur && live) {
            c.strokeStyle = '#ffe066'; c.lineWidth = 2.5;
            rounded(c, tx + 1, ty + 1, s - 2, s - 2, 6); c.stroke();
          }
        }
        c.restore();

        // Top Glossy 3D HUD Pills
        const left = Math.max(0, N - flags.size);
        slab(c, 12, 7, 134, 34, 17, '#264a3e', 3);
        drawFlag(c, 32, 24, 22);
        txt(c, 'Mines ' + left, 86, 25, 15.5, '#ffe066');

        if (perks.shield > 0) {
          slab(c, W / 2 - 54, 7, 108, 34, 17, '#2b6cb0', 3);
          txt(c, 'Shield x' + perks.shield, W / 2, 25, 14.5, '#d0ebff');
        }

        slab(c, W - 120, 7, 108, 34, 17, '#264a3e', 3);
        txt(c, 'Wins ' + wins, W - 66, 25, 15.5, '#fff');

        // Bottom Flag Toggle & Radar Buttons
        slab(c, flagBtn.x, flagBtn.y, flagBtn.w, flagBtn.h, 14, flagging ? '#e03131' : '#495057', 4);
        txt(c, flagging ? 'Flag: ON' : 'Flag: OFF', flagBtn.x + flagBtn.w / 2, flagBtn.y + 22, 16, '#fff');

        slab(c, radarBtn.x, radarBtn.y, radarBtn.w, radarBtn.h, 14, perks.radar > 0 ? '#2b8a3e' : '#495057', 4);
        txt(c, 'Radar (' + perks.radar + ')', radarBtn.x + radarBtn.w / 2, radarBtn.y + 22, 16, '#fff');

        FX.draw(c); if (deck.on) deck.draw(c);
      }
    };
  }
});
