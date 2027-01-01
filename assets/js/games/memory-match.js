/* Memory Match: flip glossy illustrated cards to find every pair! Build match streaks, use Peek flashes & unlock memory charms! */
GML.register('memory-match', {
  title: 'Memory Match',
  hint: 'Tap two cards (or use arrows + Space) to flip and match pairs! Consecutive matches multiply your points.',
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
    const heart = (c, x, y, r, col) => { c.save(); c.translate(x, y); c.fillStyle = col; c.beginPath(); c.moveTo(0, r * .88); c.bezierCurveTo(-r * 1.4, -r * .1, -r * .7, -r * 1.2, 0, -r * .38); c.bezierCurveTo(r * .7, -r * 1.2, r * 1.4, -r * .1, 0, r * .88); c.fill(); c.restore(); };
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
      burst(x, y, col, n = 14, v = 155) { for (let i = 0; i < n; i++) { const a = K.r(0, TAU), s = v * K.r(.3, 1); this.p.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 25, g: 220, r: K.r(2.5, 5.5), t: 0, all: K.r(.35, .75), col, k: 0 }); } },
      confetti(x, y, n = 42, v = 290) { for (let i = 0; i < n; i++) { const a = K.r(-2.8, -.34), s = v * K.r(.4, 1.1); this.p.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: 260, r: K.r(4, 8), t: 0, all: K.r(1, 1.8), col: K.pick(['#ffd43b', '#ff6b8b', '#4dabf7', '#51cf66', '#b197fc', '#ffffff']), k: 1, a: K.r(0, 6), s: K.r(-9, 9) }); } },
      ring(x, y, col, r = 48) { this.p.push({ x, y, vx: 0, vy: 0, g: 0, r, t: 0, all: .42, col, k: 2 }); },
      say(x, y, s, col = '#fff', size = 21) { this.words.push({ x, y, s, col, size, t: 0 }); },
      shout(s, col = '#ffe066', time = 1.25) { this.big = { s, col, t: 0, all: time }; },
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
        for (const w of this.words) { c.globalAlpha = Math.min(1, (1.1 - w.t) * 3); const k = Math.min(1, w.t * 7); txt(c, w.s, clamp(w.x, 60, api.W - 60), w.y - w.t * 40, w.size * (k + Math.sin(k * 3.14) * .35), w.col, 'center', 'rgba(30,18,56,.88)'); }
        c.globalAlpha = 1;
        if (this.big) { const b = this.big, k = Math.min(1, b.t * 5), s = Math.min(40, api.W / 9.5) * (k + Math.sin(k * 3.14) * .4); c.globalAlpha = Math.min(1, (b.all - b.t) * 5); txt(c, b.s, api.W / 2, api.H * .44, s, b.col, 'center', 'rgba(30,18,56,.92)', api.W - 28); c.globalAlpha = 1; }
        if (this.news[0]) { const n = this.news[0], k = Math.min(1, n.t * 4, (2.4 - n.t) * 4), w = Math.min(api.W - 24, 330), x = api.W / 2, y = lerp(-56, 52, k); slab(c, x - w / 2, y, w, 38, 19, '#5f3dc4'); star(c, x - w / 2 + 21, y + 19, 10, '#ffd43b', n.t * 2); txt(c, n.s, x + 12, y + 20, 16, '#fff', 'center', null, w - 54); }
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
        c.fillStyle = 'rgba(24,16,48,' + Math.min(.8, this.t * 3) + ')'; c.fillRect(0, 0, W, H);
        txt(c, this.head, W / 2, B[0].y - 32, 28, '#ffe066', 'center', 'rgba(24,16,48,.92)', W - 24);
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

    const ICON_COLS = ['#ffb400', '#ff3d5e', '#5a6bff', '#2fae6b', '#23b5e8', '#9c36b5', '#ff7a1a', '#d6336c', '#12b886', '#f59f00'];
    const CHARMS = () => [
      { id: 'peek', name: 'Magic Peek', text: '+1 Peek button to flash 4 cards', col: '#7950f2', icon: (c, x, y, s) => { star(c, x, y, s * .85, '#ffe066', t * 2); } },
      { id: 'turns', name: 'Extra Turns', text: '+4 extra turns on every board', col: '#2f9e6e', icon: (c, x, y, s) => { txt(c, '+4', x, y, 22, '#fff'); } },
      { id: 'streak', name: 'Golden Streak', text: 'Bigger bonus on back-to-back pairs', col: '#e67700', icon: (c, x, y, s) => { orb(c, x, y, s * .72, '#ffd43b'); } }
    ];
    let cards, cols, rows, pairs, openIdx, found, turns, streak, round, t, cur, flipBackT, nextBoardT, peekT, perks, B, peekBtn;

    const drawIcon = (c, k, x, y, r) => {
      c.save(); c.translate(x, y);
      if (k === 0) star(c, 0, 0, r * .95, '#ffb400', 0);
      else if (k === 1) heart(c, 0, 0, r * .88, '#ff3d5e');
      else if (k === 2) { disc(c, 0, 0, r * .85, '#5a6bff'); disc(c, r * .32, -r * .2, r * .72, '#fffaf0'); }
      else if (k === 3) { oval(c, 0, 0, r * .85, r * .52, '#2fae6b', -.6); line(c, [[-r * .55, r * .55], [r * .45, -r * .45]], 3.5, '#176b3e'); }
      else if (k === 4) { poly(c, [[0, -r * .92], [r * .65, r * .18], [-r * .65, r * .18]], '#23b5e8'); disc(c, 0, r * .22, r * .66, '#23b5e8'); disc(c, -r * .2, r * .1, r * .16, '#fff'); }
      else if (k === 5) { poly(c, [[-r * .5, -r * .68], [r * .5, -r * .68], [r * .88, -r * .15], [0, r * .88], [-r * .88, -r * .15]], '#9c36b5'); poly(c, [[-r * .88, -r * .15], [r * .88, -r * .15], [0, r * .88]], '#792891'); }
      else if (k === 6) {
        for (let i = 0; i < 8; i++) { const a = i * TAU / 8; line(c, [[Math.cos(a) * r * .55, Math.sin(a) * r * .55], [Math.cos(a) * r * .92, Math.sin(a) * r * .92]], 4, '#ff7a1a'); }
        orb(c, 0, 0, r * .52, '#ffa94d');
      } else if (k === 7) {
        box(c, -r * .3, 0, r * .6, r * .82, 6, '#ead2ac');
        c.beginPath(); c.arc(0, r * .08, r * .86, Math.PI, TAU); c.fillStyle = '#d6336c'; c.fill();
        disc(c, -r * .32, -r * .28, r * .16, '#fff'); disc(c, r * .28, -r * .34, r * .14, '#fff');
      } else if (k === 8) {
        poly(c, [[-r * .78, r * .55], [-r * .62, -r * .45], [-r * .18, r * .08], [0, -r * .65], [r * .18, r * .08], [r * .62, -r * .45], [r * .78, r * .55]], '#f59f00');
      } else {
        disc(c, -r * .3, r * .45, r * .32, '#12b886'); disc(c, r * .38, r * .32, r * .32, '#12b886');
        line(c, [[-r * .05, r * .42], [-r * .05, -r * .55], [r * .62, -r * .68], [r * .62, r * .3]], 4.5, '#12b886');
      }
      c.restore();
    };

    const lay = () => {
      const W = api.W, H = api.H;
      const gap = 8;
      const cw = Math.floor(Math.min((W - 28 - (cols - 1) * gap) / cols, 108));
      const ch = Math.floor(Math.min((H - 126 - (rows - 1) * gap) / rows, cw * 1.18));
      const realW = Math.min(cw, Math.floor(ch * .92));
      const totW = cols * realW + (cols - 1) * gap, totH = rows * ch + (rows - 1) * gap;
      const sx = Math.round((W - totW) / 2), sy = Math.round(54 + (H - 114 - totH) / 2);
      B = { sx, sy, cw: realW, ch, gap };
      peekBtn = { x: W / 2 - 68, y: H - 50, w: 136, h: 40 };
    };
    const cardRect = i => ({
      x: B.sx + (i % cols) * (B.cw + B.gap),
      y: B.sy + Math.floor(i / cols) * (B.ch + B.gap),
      w: B.cw, h: B.ch
    });

    const setupBoard = () => {
      pairs = round === 0 ? 6 : round === 1 ? 8 : 10;
      const wide = api.W > api.H;
      if (pairs === 6) { cols = wide ? 4 : 3; rows = wide ? 3 : 4; }
      else if (pairs === 8) { cols = 4; rows = 4; }
      else { cols = wide ? 5 : 4; rows = wide ? 4 : 5; }
      const raw = K.shuffle([...Array(pairs)].flatMap((_, i) => [i, i]));
      cards = raw.map(k => ({ k, flip: 0, target: 0, done: false, peek: false, pop: 0 }));
      openIdx = []; found = 0; streak = 0; cur = 0;
      turns = pairs * 2 + 4 + perks.turns * 4;
      flipBackT = 0; nextBoardT = 0; peekT = 0;
      lay();
      FX.shout('Board ' + (round + 1), '#ffe066', 1.1);
      goals.best(round + 1);
    };

    const doPeek = () => {
      if (perks.peek <= 0 || peekT > 0 || flipBackT > 0 || nextBoardT > 0) {
        if (perks.peek <= 0) { api.sfx('bad'); FX.say(peekBtn.x + 68, peekBtn.y - 12, 'No Peeks left', '#ffb3b3', 17); }
        return;
      }
      const closed = cards.map((c, i) => (!c.done && !openIdx.includes(i)) ? i : -1).filter(i => i >= 0);
      if (!closed.length) return;
      perks.peek--;
      for (const idx of K.shuffle(closed).slice(0, Math.min(4, closed.length))) {
        cards[idx].peek = true; cards[idx].target = 1;
      }
      peekT = 1.25;
      api.sfx('perfect');
      FX.say(api.W / 2, B.sy - 10, 'Magic Peek!', '#ffe066', 21);
    };

    const flipCard = idx => {
      if (deck.on || flipBackT > 0 || nextBoardT > 0 || peekT > 0) return;
      const c = cards[idx];
      if (!c || c.done || openIdx.includes(idx)) return;
      cur = idx;
      c.target = 1;
      openIdx.push(idx);
      api.sfx('flip');
      if (openIdx.length < 2) return;

      turns--;
      const [a, b] = openIdx;
      if (cards[a].k === cards[b].k) {
        cards[a].done = cards[b].done = true;
        cards[a].pop = cards[b].pop = 1;
        openIdx = []; found++; streak++;
        const pts = 15 + (streak - 1) * (8 + perks.streak * 6);
        api.add(pts); api.sfx(streak > 1 ? 'perfect' : 'good');
        const ra = cardRect(a), rb = cardRect(b);
        FX.burst(ra.x + ra.w / 2, ra.y + ra.h / 2, ICON_COLS[cards[a].k], 12, 145);
        FX.burst(rb.x + rb.w / 2, rb.y + rb.h / 2, ICON_COLS[cards[b].k], 12, 145);
        if (streak > 1) {
          FX.say((ra.x + rb.x + ra.w) / 2, Math.min(ra.y, rb.y) - 10, 'Streak x' + streak + '! +' + pts, '#ffe066', 21);
          goals.hit('streak');
        }
        goals.hit('pair');
        if (found === pairs) {
          const bonus = turns * 5;
          api.add(25 + bonus); api.sfx('win');
          FX.confetti(api.W / 2, api.H * .42, 46, 300);
          FX.shout('All Matched! +' + (25 + bonus), '#ffe066', 1.55);
          goals.hit('board');
          nextBoardT = 1.65;
        }
      } else {
        streak = 0;
        flipBackT = .72;
      }
    };

    return {
      calm: true,
      get S() { return { cards, cols, rows, pairs, turns, B, cardRect, flipCard, doPeek }; },
      start() {
        t = 0; round = 0;
        perks = { peek: 1, turns: 0, streak: 0 };
        FX.reset(); deck.on = false;
        goals.open('memory-match', [['pair', 6, 'match # pairs'], ['streak', 2, 'make # match streaks'], ['board', 1, 'clear # full board']]);
        setupBoard(); goals.begin();
      },
      tap(x, y) {
        lay(); if (deck.on) return deck.tap(x, y);
        if (inside(peekBtn, x, y)) return doPeek();
        for (let i = 0; i < cards.length; i++) {
          if (inside(cardRect(i), x, y)) return flipCard(i);
        }
      },
      dir(d) {
        if (deck.on) return deck.dir(d);
        const x = cur % cols, y = Math.floor(cur / cols);
        if (d === 'left' && x > 0) cur--;
        if (d === 'right' && x < cols - 1) cur++;
        if (d === 'up' && y > 0) cur -= cols;
        if (d === 'down' && y < rows - 1) cur += cols;
        api.sfx('tap');
      },
      key(k) {
        if (deck.on) return deck.key(k);
        if (k === ' ' || k === 'Enter') flipCard(cur);
        else if (k === 'p' || k === 'P') doPeek();
      },
      step(dt) {
        lay(); t += dt; FX.step(dt);
        if (deck.on) { deck.t += dt; return; }
        for (const c of cards) {
          c.flip += (c.target - c.flip) * Math.min(1, dt * 14);
          c.pop = Math.max(0, c.pop - dt * 4);
        }
        if (peekT > 0 && (peekT -= dt) <= 0) {
          peekT = 0;
          for (const c of cards) if (c.peek) { c.peek = false; if (!c.done) c.target = 0; }
        }
        if (flipBackT > 0 && (flipBackT -= dt) <= 0) {
          flipBackT = 0;
          for (const idx of openIdx) cards[idx].target = 0;
          openIdx = [];
          if (turns <= 0 && found < pairs) {
            api.sfx('bad');
            api.over('Out of turns! You cleared ' + round + (round === 1 ? ' board' : ' boards') + ' and matched ' + found + ' pairs.');
            return;
          }
        }
        if (nextBoardT > 0 && (nextBoardT -= dt) <= 0) {
          nextBoardT = 0;
          deck.open('Board Clear! Pick a Charm', K.shuffle(CHARMS()), q => {
            perks[q.id]++; round++; setupBoard();
          });
        }
      },
      draw(c) {
        lay(); const W = api.W, H = api.H;
        c.fillStyle = grad(c, 0, 0, 0, H, '#24194a', '#3f2d78'); c.fillRect(0, 0, W, H);
        for (let i = 0; i < 32; i++) disc(c, (i * 157) % W, (i * 89) % H, 1.5, 'rgba(255,255,255,.15)');

        for (let i = 0; i < cards.length; i++) {
          const cd = cards[i], r = cardRect(i);
          const angle = cd.flip * Math.PI;
          const scaleX = Math.max(.06, Math.abs(Math.cos(angle))) * (1 + cd.pop * .12);
          const faceUp = cd.flip > .5;
          c.save();
          c.translate(r.x + r.w / 2, r.y + r.h / 2);
          c.scale(scaleX, 1 + cd.pop * .12);
          if (cd.done) glow(c, 0, 0, r.w * .75, ICON_COLS[cd.k], .32);

          if (faceUp) {
            slab(c, -r.w / 2, -r.h / 2, r.w, r.h - 4, 14, cd.done ? '#fff3bf' : '#fffaf0', 4);
            drawIcon(c, cd.k, 0, -2, Math.min(r.w, r.h) * .33);
          } else {
            slab(c, -r.w / 2, -r.h / 2, r.w, r.h - 4, 14, '#7048e8', 4);
            c.strokeStyle = 'rgba(255,255,255,.28)'; c.lineWidth = 2;
            rounded(c, -r.w / 2 + 6, -r.h / 2 + 6, r.w - 12, r.h - 16, 9); c.stroke();
            star(c, 0, -2, Math.min(r.w, r.h) * .19, '#ffd43b', .2);
          }

          if (!api.touch && i === cur) {
            c.strokeStyle = '#ffe066'; c.lineWidth = 3;
            rounded(c, -r.w / 2 - 2, -r.h / 2 - 2, r.w + 4, r.h, 15); c.stroke();
          }
          c.restore();
        }

        // Top Glossy 3D HUD Pills
        slab(c, 12, 7, 132, 34, 17, '#4c358c', 3);
        txt(c, 'Pairs ' + found + '/' + pairs, 78, 25, 15, '#fff');

        slab(c, W - 134, 7, 122, 34, 17, turns <= 4 ? '#c92a2a' : '#4c358c', 3);
        txt(c, 'Turns ' + turns, W - 73, 25, 15, '#ffe066');

        // Bottom Magic Peek Button
        slab(c, peekBtn.x, peekBtn.y, peekBtn.w, peekBtn.h, 14, perks.peek > 0 ? '#7950f2' : '#495057', 4);
        txt(c, 'Peek (' + perks.peek + ')', peekBtn.x + peekBtn.w / 2, peekBtn.y + 21, 15.5, '#fff');

        FX.draw(c); if (deck.on) deck.draw(c);
      }
    };
  }
});
