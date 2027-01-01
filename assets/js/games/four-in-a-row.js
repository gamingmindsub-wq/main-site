/* Four in a Row: drop plum discs to line up four before your mint rival. Win streaks unlock helpful perks! */
GML.register('four-in-a-row', {
  title: 'Four in a Row',
  hint: 'Tap a column, or press 1 to 7, to drop a plum disc. Line up four in a row before mint does.',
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
      burst(x, y, col, n = 14, v = 160) { for (let i = 0; i < n; i++) { const a = K.r(0, TAU), s = v * K.r(.3, 1); this.p.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 30, g: 240, r: K.r(2.5, 5), t: 0, all: K.r(.35, .75), col, k: 0 }); } },
      confetti(x, y, n = 40, v = 290) { for (let i = 0; i < n; i++) { const a = K.r(-2.8, -.34), s = v * K.r(.4, 1.1); this.p.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: 280, r: K.r(4, 8), t: 0, all: K.r(1, 1.8), col: K.pick(['#ffd43b', '#e64980', '#38d9a9', '#4dabf7', '#b197fc', '#ffffff']), k: 1, a: K.r(0, 6), s: K.r(-9, 9) }); } },
      ring(x, y, col, r = 46) { this.p.push({ x, y, vx: 0, vy: 0, g: 0, r, t: 0, all: .42, col, k: 2 }); },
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
        for (const w of this.words) { c.globalAlpha = Math.min(1, (1.1 - w.t) * 3); const k = Math.min(1, w.t * 7); txt(c, w.s, clamp(w.x, 60, api.W - 60), w.y - w.t * 40, w.size * (k + Math.sin(k * 3.14) * .35), w.col, 'center', 'rgba(25,18,48,.85)'); }
        c.globalAlpha = 1;
        if (this.big) { const b = this.big, k = Math.min(1, b.t * 5), s = Math.min(42, api.W / 9) * (k + Math.sin(k * 3.14) * .4); c.globalAlpha = Math.min(1, (b.all - b.t) * 5); txt(c, b.s, api.W / 2, api.H * .22, s, b.col, 'center', 'rgba(25,18,48,.9)', api.W - 28); c.globalAlpha = 1; }
        if (this.news[0]) { const n = this.news[0], k = Math.min(1, n.t * 4, (2.4 - n.t) * 4), w = Math.min(api.W - 24, 330), x = api.W / 2, y = lerp(-56, 52, k); slab(c, x - w / 2, y, w, 38, 19, '#5b3fa8'); star(c, x - w / 2 + 21, y + 19, 10, '#ffd43b', n.t * 2); txt(c, n.s, x + 12, y + 20, 16, '#fff', 'center', null, w - 54); }
      }
    };
    const goals = {
      open(id, list) { this.id = id; this.list = list; this.d = K.load(id, { goal: 0, best: 0 }) || {}; this.d.goal = this.d.goal || 0; this.d.best = this.d.best || 0; this.n = 0; },
      now() { const g = this.list[this.d.goal % this.list.length], x = 1 + Math.floor(this.d.goal / this.list.length); return { key: g[0], need: g[1] * x, s: g[2].replace('#', g[1] * x) }; },
      begin() { this.n = 0; FX.tell('Goal: ' + this.now().s); },
      hit(key, n = 1) { const g = this.now(); if (g.key !== key) return; this.n += n; if (this.n < g.need) return; this.d.goal++; this.n = 0; api.add(5); api.sfx('win'); FX.tell('Goal done! +5'); FX.confetti(api.W / 2, 110, 26); K.save(this.id, this.d); FX.tell('Next: ' + this.now().s); },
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
        c.fillStyle = 'rgba(22,16,44,' + Math.min(.78, this.t * 3) + ')'; c.fillRect(0, 0, W, H);
        txt(c, this.head, W / 2, B[0].y - 32, 28, '#ffe066', 'center', 'rgba(22,16,44,.92)', W - 24);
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

    const C = 7, R = 6, ORDER = [3, 2, 4, 1, 5, 0, 6], LINES = [];
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) for (const [a, b] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) {
      const x = c + a * 3, y = r + b * 3;
      if (x >= 0 && x < C && y < R) LINES.push([0, 1, 2, 3].map(k => (r + b * k) * C + c + a * k));
    }
    const PLUM = '#d64592', MINT = '#2cc99d';
    let g, anims, mine, wins, first, t, hoverCol, aiTimer, endTimer, endState, winLine, history, perks, hintCol, moves, B, undoBtn;

    const PERKS = () => [
      { id: 'undo', name: 'Mulligan Token', text: '+1 Undo button to take back a slip', col: '#d64592', icon: (c, x, y, s) => { txt(c, 'UNDO', x, y, 16, '#fff'); } },
      { id: 'hint', name: 'Grandmaster Eye', text: 'Gold star marks your strongest column', col: '#3b82f6', icon: (c, x, y, s) => { star(c, x, y, s * .85, '#ffe066', t * 2); } },
      { id: 'bonus', name: 'Trophy Boost', text: '+2 extra points for every win', col: '#2f9e6e', icon: (c, x, y, s) => { orb(c, x, y, s * .72, '#ffd43b'); txt(c, '+2', x, y + 1, 16, '#6e470b'); } }
    ];

    const lay = () => {
      const W = api.W, H = api.H;
      const maxW = W - 28, maxH = H - 158;
      const cell = Math.floor(Math.min(maxW / C, maxH / R, 68));
      const bw = cell * C + 20, bh = cell * R + 20;
      const bx = Math.round((W - bw) / 2), by = Math.round(92 + (H - 116 - bh) / 2);
      B = { bx, by, bw, bh, cell, r: cell * .39 };
      undoBtn = { x: W - 104, y: 8, w: 92, h: 34 };
    };
    const cellXY = (idx) => {
      const c = idx % C, r = Math.floor(idx / C);
      return [B.bx + 10 + (c + .5) * B.cell, B.by + 10 + (r + .5) * B.cell];
    };
    const land = (b, c) => { for (let r = R - 1; r >= 0; r--) if (!b[r * C + c]) return r * C + c; return -1; };
    const won = b => LINES.find(l => b[l[0]] && l.every(i => b[i] === b[l[0]]));
    const value = b => {
      let s = 0;
      for (const l of LINES) {
        let me = 0, you = 0;
        for (const i of l) { if (b[i] === 2) me++; else if (b[i] === 1) you++; }
        if (me && you) continue;
        s += [0, 1, 6, 30, 10000][me] - [0, 1, 6, 34, 10000][you];
      }
      return s;
    };
    const search = (b, depth, lo, hi, who) => {
      const v = value(b);
      if (Math.abs(v) > 5000) return v + (v > 0 ? depth : -depth);
      if (!depth) return v;
      let best = who === 2 ? -1e9 : 1e9, any = false;
      for (const c of ORDER) {
        const i = land(b, c); if (i < 0) continue;
        any = true; b[i] = who; const s = search(b, depth - 1, lo, hi, 3 - who); b[i] = 0;
        if (who === 2) { best = Math.max(best, s); lo = Math.max(lo, s); } else { best = Math.min(best, s); hi = Math.min(hi, s); }
        if (lo >= hi) break;
      }
      return any ? best : 0;
    };
    const bestForPlayer = () => {
      let best = 1e9, col = 3;
      for (const c of ORDER) {
        const i = land(g, c); if (i < 0) continue;
        g[i] = 1; const s = search(g, 2, -1e9, 1e9, 2); g[i] = 0;
        if (s < best) { best = s; col = c; }
      }
      return col;
    };
    const place = (i, who) => {
      lay();
      g[i] = who;
      const [tx, ty] = cellXY(i);
      anims[i] = { y: B.by - B.cell * .6, vy: 0, ty };
      api.sfx('flip');
      FX.ring(tx, B.by, who === 1 ? '#ff99c8' : '#7ef5d2', 26);
    };
    const settle = () => {
      const l = won(g);
      if (!l && g.some(v => !v)) return false;
      mine = false; aiTimer = 0;
      if (l) {
        winLine = l;
        const [wx, wy] = cellXY(l[1]);
        if (g[l[0]] === 2) {
          FX.shake = 7; api.sfx('bad');
          FX.shout('Mint got four!', '#ffb3b3', 1.5);
          endState = 'lose'; endTimer = 1.65;
          return true;
        }
        wins++;
        const pts = 2 + perks.bonus * 2;
        api.add(pts); api.sfx('win');
        FX.confetti(wx, wy, 44, 300);
        FX.shout('Four in a Row! +' + pts, '#ffe066', 1.55);
        goals.hit('win');
        if (moves <= 7) goals.hit('fast');
        goals.best(wins);
        endState = 'win'; endTimer = 1.7;
        return true;
      }
      FX.shout('Draw! Next board', '#ffe066', 1.4);
      endState = 'draw'; endTimer = 1.5;
      return true;
    };
    const think = () => {
      const slip = Math.random() < Math.max(.12, .48 - wins * .09), ahead = Math.min(4, 2 + wins);
      let bestScore = -1e9, pick = -1;
      for (const c of ORDER) {
        const i = land(g, c); if (i < 0) continue;
        g[i] = 2; const s = search(g, slip ? 1 : ahead, -1e9, 1e9, 1) + Math.random() * 3; g[i] = 0;
        if (s > bestScore) { bestScore = s; pick = i; }
      }
      if (pick >= 0) {
        history.push(pick);
        place(pick, 2);
        if (!settle()) { mine = true; if (perks.hint) hintCol = bestForPlayer(); }
      }
    };
    const startRound = () => {
      lay();
      g = Array(42).fill(0);
      anims = {};
      winLine = null;
      history = [];
      moves = 0;
      endState = null; endTimer = 0;
      mine = first;
      hintCol = perks.hint && mine ? 3 : -1;
      aiTimer = first ? 0 : .65;
    };
    const drop = c => {
      if (!mine || deck.on || endState || aiTimer > 0) return;
      const i = land(g, c);
      if (i < 0) { api.sfx('bad'); return; }
      hoverCol = c;
      mine = false; moves++;
      history.push(i);
      place(i, 1);
      if (!settle()) aiTimer = .5;
    };
    const doUndo = () => {
      if (perks.undo <= 0 || history.length < 2 || !mine || endState) return;
      const b2 = history.pop(), b1 = history.pop();
      g[b2] = 0; g[b1] = 0; delete anims[b2]; delete anims[b1];
      perks.undo--;
      api.sfx('good');
      FX.say(api.W / 2, B.by - 20, 'Undone!', '#ffe066', 22);
      if (perks.hint) hintCol = bestForPlayer();
    };

    return {
      calm: true,
      get S() { return { g, mine, wins, B, drop }; },
      start() {
        lay(); t = 0; wins = 0; first = true; hoverCol = 3;
        perks = { undo: 1, hint: 0, bonus: 0 };
        FX.reset(); deck.on = false;
        goals.open('four-in-a-row', [['win', 1, 'win # round'], ['fast', 1, 'win in 7 discs'], ['win', 3, 'win # rounds']]);
        startRound(); goals.begin();
      },
      move(x) {
        lay(); if (deck.on) return;
        const c = Math.floor((x - (B.bx + 10)) / B.cell);
        if (c >= 0 && c < C) hoverCol = c;
      },
      tap(x, y) {
        lay(); if (deck.on) return deck.tap(x, y);
        if (perks.undo > 0 && history.length >= 2 && mine && !endState && inside(undoBtn, x, y)) return doUndo();
        const c = Math.floor((x - (B.bx + 10)) / B.cell);
        if (c >= 0 && c < C && y >= B.by - 65 && y <= B.by + B.bh + 20) drop(c);
      },
      dir(d) {
        if (deck.on) return deck.dir(d);
        if (d === 'left') { hoverCol = (hoverCol + C - 1) % C; api.sfx('tap'); }
        else if (d === 'right') { hoverCol = (hoverCol + 1) % C; api.sfx('tap'); }
        else if (d === 'down') drop(hoverCol);
      },
      key(k) {
        if (deck.on) return deck.key(k);
        if (k >= '1' && k <= '7') drop(+k - 1);
        else if (k === ' ' || k === 'Enter') drop(hoverCol);
        else if (k === 'u' || k === 'U') doUndo();
      },
      step(dt) {
        lay(); t += dt; FX.step(dt);
        if (deck.on) { deck.t += dt; return; }
        for (const k in anims) {
          const a = anims[k];
          a.vy += 2100 * dt;
          a.y += a.vy * dt;
          if (a.y >= a.ty) {
            a.y = a.ty;
            if (Math.abs(a.vy) > 130) { a.vy = -a.vy * .32; }
            else delete anims[k];
          }
        }
        if (aiTimer > 0 && (aiTimer -= dt) <= 0) { aiTimer = 0; think(); }
        if (endTimer > 0 && (endTimer -= dt) <= 0) {
          endTimer = 0;
          if (endState === 'lose') {
            return api.over('Mint lined up four. You won ' + wins + (wins === 1 ? ' board.' : ' boards.'));
          }
          if (endState === 'win' && wins % 2 === 1) {
            deck.open('Board Won! Pick a Perk', K.shuffle(PERKS()), q => { perks[q.id]++; first = !first; startRound(); });
            return;
          }
          first = !first; startRound();
        }
      },
      draw(c) {
        lay(); const W = api.W, H = api.H;
        // Cozy tabletop backdrop
        c.fillStyle = grad(c, 0, 0, 0, H, '#2b2450', '#483878'); c.fillRect(0, 0, W, H);
        c.save(); FX.jolt(c, t);
        for (let i = 0; i < W; i += 52) { c.fillStyle = 'rgba(255,255,255,.025)'; c.fillRect(i, 0, 26, H); }
        // Warm wood table shelf beneath rack
        box(c, B.bx - 22, B.by + B.bh - 6, B.bw + 44, 24, 12, '#6b422b');
        box(c, B.bx - 18, B.by + B.bh - 8, B.bw + 36, 12, 6, '#9c6340');

        // Hover drop preview token + column number hints
        if (mine && !endState && !deck.on) {
          const hx = B.bx + 10 + (hoverCol + .5) * B.cell, hy = B.by - B.r - 10 + Math.sin(t * 7) * 4;
          glow(c, hx, hy, B.r * 1.6, PLUM, .35);
          orb(c, hx, hy, B.r * .88, PLUM);
          poly(c, [[hx - 7, hy + B.r + 3], [hx + 7, hy + B.r + 3], [hx, hy + B.r + 11]], '#ffe066');
        }
        if (perks.hint && hintCol >= 0 && mine && !endState) {
          const sx = B.bx + 10 + (hintCol + .5) * B.cell;
          star(c, sx, B.by - 8, 10, '#ffd43b', t * 2.5);
        }

        // Main glossy 3D Connect-4 stand
        slab(c, B.bx - 10, B.by + B.bh - 14, 18, 22, 6, '#2b50aa', 4);
        slab(c, B.bx + B.bw - 8, B.by + B.bh - 14, 18, 22, 6, '#2b50aa', 4);
        slab(c, B.bx, B.by, B.bw, B.bh, 20, '#3662cc', 7);

        // Slots & discs
        for (let i = 0; i < 42; i++) {
          const [cx, cy] = cellXY(i);
          disc(c, cx, cy + 2, B.r + 2, 'rgba(15,25,70,.65)');
          disc(c, cx, cy, B.r, '#1e193b');
          if (g[i]) {
            const ay = anims[i] ? anims[i].y : cy;
            const col = g[i] === 1 ? PLUM : MINT;
            c.save();
            c.beginPath(); c.arc(cx, cy, B.r, 0, TAU);
            if (anims[i]) c.rect(cx - B.r - 4, B.by - B.cell, B.r * 2 + 8, cy - B.by + B.cell + B.r);
            c.clip();
            orb(c, cx, ay, B.r - 1, col);
            c.strokeStyle = 'rgba(255,255,255,.32)'; c.lineWidth = 2.5;
            c.beginPath(); c.arc(cx, ay, B.r * .62, 0, TAU); c.stroke();
            c.restore();
          }
        }
        for (let col = 0; col < C; col++) {
          if (!api.touch) txt(c, String(col + 1), B.bx + 10 + (col + .5) * B.cell, B.by + B.bh + 14, 12, 'rgba(255,255,255,.65)');
        }

        // Winning 4-disc golden highlight beam
        if (winLine) {
          const [x0, y0] = cellXY(winLine[0]), [x1, y1] = cellXY(winLine[3]);
          line(c, [[x0, y0], [x1, y1]], 9, 'rgba(255,224,102,.55)');
          for (const idx of winLine) {
            const [wx, wy] = cellXY(idx);
            glow(c, wx, wy, B.r * 1.6, '#ffe066', .45 + Math.sin(t * 9) * .2);
            c.strokeStyle = '#ffe066'; c.lineWidth = 4;
            c.beginPath(); c.arc(wx, wy, B.r + 2, 0, TAU); c.stroke();
          }
        }
        c.restore();

        // Top HUD kept clean inside top 50px
        const turnCol = endState ? '#5b3fa8' : mine ? PLUM : '#239e7a';
        const status = endState ? (endState === 'win' ? 'You Win!' : endState === 'lose' ? 'Mint Wins' : 'Draw') : mine ? 'Your Turn' : 'Thinking...';
        slab(c, W / 2 - 118, 7, 236, 34, 17, turnCol, 4);
        orb(c, W / 2 - 96, 24, 9, mine || endState === 'win' ? PLUM : MINT);
        txt(c, status + '   Wins: ' + wins, W / 2 + 10, 25, 16, '#fff', 'center', 'rgba(20,14,40,.55)');

        if (perks.undo > 0 && history.length >= 2 && mine && !endState) {
          slab(c, undoBtn.x, undoBtn.y, undoBtn.w, undoBtn.h, 13, '#d97724', 3);
          txt(c, 'Undo (' + perks.undo + ')', undoBtn.x + undoBtn.w / 2, undoBtn.y + 18, 14.5, '#fff');
        }
        FX.draw(c); if (deck.on) deck.draw(c);
      }
    };
  }
});
