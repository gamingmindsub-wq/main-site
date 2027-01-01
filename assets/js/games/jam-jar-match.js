/* Jam Jar Match: swap juicy berries to fill every jam jar! Match 4+ for glowing Sugar Berries that blast whole rows! */
GML.register('jam-jar-match', {
  title: 'Jam Jar Match',
  hint: 'Swap two neighbor berries to match 3 (or 4+ for a Sugar Blast!). Fill every jam jar before spoons run out.',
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
      burst(x, y, col, n = 10, v = 140) { for (let i = 0; i < n; i++) { const a = K.r(0, TAU), s = v * K.r(.3, 1); this.p.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 25, g: 220, r: K.r(2.5, 5), t: 0, all: K.r(.35, .7), col, k: 0 }); } },
      confetti(x, y, n = 38, v = 290) { for (let i = 0; i < n; i++) { const a = K.r(-2.8, -.34), s = v * K.r(.4, 1.1); this.p.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: 280, r: K.r(4, 8), t: 0, all: K.r(1, 1.8), col: K.pick(['#ffd43b', '#ff6b8b', '#4c6ef5', '#51cf66', '#cc5de8', '#ffffff']), k: 1, a: K.r(0, 6), s: K.r(-9, 9) }); } },
      ring(x, y, col, r = 48) { this.p.push({ x, y, vx: 0, vy: 0, g: 0, r, t: 0, all: .42, col, k: 2 }); },
      say(x, y, s, col = '#fff', size = 20) { this.words.push({ x, y, s, col, size, t: 0 }); },
      shout(s, col = '#ffe066', time = 1.25) { this.big = { s, col, t: 0, all: time }; },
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
        for (const w of this.words) { c.globalAlpha = Math.min(1, (1.1 - w.t) * 3); const k = Math.min(1, w.t * 7); txt(c, w.s, clamp(w.x, 60, api.W - 60), w.y - w.t * 40, w.size * (k + Math.sin(k * 3.14) * .35), w.col, 'center', 'rgba(65,30,22,.85)'); }
        c.globalAlpha = 1;
        if (this.big) { const b = this.big, k = Math.min(1, b.t * 5), s = Math.min(40, api.W / 9.5) * (k + Math.sin(k * 3.14) * .4); c.globalAlpha = Math.min(1, (b.all - b.t) * 5); txt(c, b.s, api.W / 2, api.H * .45, s, b.col, 'center', 'rgba(65,30,22,.92)', api.W - 28); c.globalAlpha = 1; }
        if (this.news[0]) { const n = this.news[0], k = Math.min(1, n.t * 4, (2.4 - n.t) * 4), w = Math.min(api.W - 24, 330), x = api.W / 2, y = lerp(-56, 52, k); slab(c, x - w / 2, y, w, 38, 19, '#c9485b'); star(c, x - w / 2 + 21, y + 19, 10, '#ffd43b', n.t * 2); txt(c, n.s, x + 12, y + 20, 16, '#fff', 'center', null, w - 54); }
      }
    };
    const goals = {
      open(id, list) { this.id = id; this.list = list; this.d = K.load(id, { goal: 0, best: 0 }) || {}; this.d.goal = this.d.goal || 0; this.d.best = this.d.best || 0; this.n = 0; },
      now() { const g = this.list[this.d.goal % this.list.length], x = 1 + Math.floor(this.d.goal / this.list.length); return { key: g[0], need: g[1] * x, s: g[2].replace('#', g[1] * x) }; },
      begin() { this.n = 0; FX.tell('Goal: ' + this.now().s); },
      hit(key, n = 1) { const g = this.now(); if (g.key !== key) return; this.n += n; if (this.n < g.need) return; this.d.goal++; this.n = 0; api.add(20); api.sfx('win'); FX.tell('Goal done! +20'); FX.confetti(api.W / 2, 110, 26); K.save(this.id, this.d); FX.tell('Next: ' + this.now().s); },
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
        c.fillStyle = 'rgba(55,24,22,' + Math.min(.78, this.t * 3) + ')'; c.fillRect(0, 0, W, H);
        txt(c, this.head, W / 2, B[0].y - 32, 28, '#ffe066', 'center', 'rgba(55,24,22,.92)', W - 24);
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

    const N = 7, COL = ['#e5383b', '#4c6ef5', '#9b3fb5', '#ff922b', '#51a84b', '#f06595'];
    const GIFTS = () => [
      { id: 'spoons', name: 'Silver Spoons', text: '+3 extra spoons on every shelf', col: '#d9480f', icon: (c, x, y, s) => { txt(c, '+3', x, y, 22, '#ffe066'); } },
      { id: 'sugar', name: 'Sugar Starter', text: 'Begin each shelf with Sugar Berries', col: '#9b3fb5', icon: (c, x, y, s) => { star(c, x, y, s * .85, '#ffe066', t * 2); } },
      { id: 'sweet', name: 'Honey Glaze', text: 'Double bonus points on cascades', col: '#2f9e6e', icon: (c, x, y, s) => { orb(c, x, y, s * .72, '#ffd43b'); } }
    ];
    let g, sel, moves, jars, level, busy, t, S, X, Y, drag, kinds, wide, chain, drops, skill, jarRects;

    const lay = () => {
      wide = api.W > api.H;
      S = Math.floor(Math.min((wide ? api.H - 66 : api.H - 200) / N, (wide ? api.W - 250 : api.W - 20) / N, 74));
      X = wide ? (api.W - S * N - 220) / 2 + 220 : (api.W - S * N) / 2;
      Y = wide ? 48 + (api.H - 54 - S * N) / 2 : 164 + (api.H - 172 - S * N) / 2;
      if (jars) {
        const w = wide ? 88 : Math.min(76, (api.W - 20) / jars.length - 8), h = wide ? 92 : 84;
        jarRects = jars.map((_, i) => ({
          w, h,
          x: wide ? X - 214 + (i % 2) * 98 : api.W / 2 + (i - (jars.length - 1) / 2) * (w + 8) - w / 2,
          y: wide ? 86 + Math.floor(i / 2) * 114 : 56
        }));
      }
    };
    const at = (x, y) => g[y * N + x];

    const findGroups = () => {
      const groups = [];
      for (let y = 0; y < N; y++) {
        let x = 0;
        while (x < N) {
          const k = at(x, y).k; let n = 1;
          while (x + n < N && at(x + n, y).k === k) n++;
          if (n >= 3) groups.push([...Array(n)].map((_, i) => y * N + x + i));
          x += n;
        }
      }
      for (let x = 0; x < N; x++) {
        let y = 0;
        while (y < N) {
          const k = at(x, y).k; let n = 1;
          while (y + n < N && at(x, y + n).k === k) n++;
          if (n >= 3) groups.push([...Array(n)].map((_, i) => (y + i) * N + x));
          y += n;
        }
      }
      return groups;
    };

    const swap = (a, b) => { [g[a], g[b]] = [g[b], g[a]]; };
    const near = (a, b) => Math.abs(a % N - b % N) + Math.abs(Math.floor(a / N) - Math.floor(b / N)) === 1;
    const any = () => {
      for (let i = 0; i < N * N; i++) {
        for (const j of [i + 1, i + N]) {
          if (j < N * N && near(i, j)) {
            swap(i, j); const ok = findGroups().length > 0; swap(i, j);
            if (ok) return [i, j];
          }
        }
      }
      return null;
    };

    const fill = () => {
      do {
        g = Array.from({ length: N * N }, () => ({ k: K.int(0, kinds - 1), dy: 0, bomb: 0 }));
      } while (findGroups().length || !any());
      for (let i = 0; i < skill.sugar * 2; i++) g[K.int(0, N * N - 1)].bomb = 1;
    };

    const next = () => {
      kinds = level < 2 ? 4 : level < 6 ? 5 : 6;
      const m = Math.min(4, 2 + Math.floor(level / 2));
      jars = K.shuffle([...Array(kinds).keys()]).slice(0, m).map(k => ({ k, n: 0, want: 9 + level * 2, pop: 0 }));
      moves = 15 + m * 3 + Math.min(4, level) + skill.spoons * 3;
      drops = [];
      fill(); sel = -1; busy = 0; lay();
      FX.shout('Shelf ' + (level + 1), '#ffe066', 1.1);
      goals.best(level + 1);
    };

    const clear = curChain => {
      lay();
      const groups = findGroups();
      if (!groups.length) return false;
      const m = new Set();
      const spawnBombs = [];
      for (const grp of groups) {
        grp.forEach(idx => m.add(idx));
        if (grp.length >= 4) spawnBombs.push({ idx: grp[1], k: g[grp[1]].k });
      }
      // Trigger any existing Sugar Berries caught in the match!
      let blasted = false;
      for (const idx of [...m]) {
        if (g[idx].bomb) {
          blasted = true;
          const row = Math.floor(idx / N);
          for (let cx = 0; cx < N; cx++) m.add(row * N + cx);
        }
      }
      if (blasted) {
        FX.shake = 7;
        FX.say(X + S * N / 2, Y + S * N / 2, 'SUGAR BLAST!', '#ffe066', 24);
        goals.hit('blast');
      }

      for (const i of m) {
        const bx = X + (i % N + .5) * S, by = Y + (Math.floor(i / N) + .5) * S;
        const jIdx = jars.findIndex(j => j.k === g[i].k);
        if (jIdx >= 0 && jars[jIdx].n < jars[jIdx].want) {
          jars[jIdx].n++;
          jars[jIdx].pop = 1;
          const jr = jarRects[jIdx];
          drops.push({ x: bx, y: by, tx: jr.x + jr.w / 2, ty: jr.y + jr.h / 2, k: g[i].k, t: 0 });
          if (jars[jIdx].n === jars[jIdx].want) {
            FX.confetti(jr.x + jr.w / 2, jr.y + jr.h / 2, 22, 210);
            goals.hit('jar');
          }
        }
        FX.burst(bx, by, COL[g[i].k], 6, 125);
      }

      const bonus = curChain > 1 ? curChain * (2 + skill.sweet * 2) : 0;
      api.add(m.size + bonus);
      api.sfx(curChain > 1 || blasted ? 'perfect' : 'good');
      if (curChain > 1) {
        FX.say(X + S * N / 2, Y + S * N * .4, 'Combo x' + curChain + '!', '#ffe066', 22);
        goals.hit('combo');
      }

      // Respawn 4-match Sugar Berry before gravity drop!
      for (const sb of spawnBombs) {
        m.delete(sb.idx);
        g[sb.idx] = { k: sb.k, dy: 0, bomb: 1 };
        FX.ring(X + (sb.idx % N + .5) * S, Y + (Math.floor(sb.idx / N) + .5) * S, '#ffe066', S * .9);
      }

      for (let x = 0; x < N; x++) {
        const keep = [];
        for (let y = N - 1; y >= 0; y--) if (!m.has(y * N + x)) keep.push([g[y * N + x], y]);
        for (let y = N - 1, i = 0; y >= 0; y--, i++) {
          if (keep[i]) { const [o, from] = keep[i]; o.dy = from - y; g[y * N + x] = o; }
          else g[y * N + x] = { k: K.int(0, kinds - 1), dy: -(y + 2), bomb: 0 };
        }
      }
      return true;
    };

    const go = (a, b) => {
      if (busy || deck.on || !near(a, b)) return;
      swap(a, b);
      if (!findGroups().length) {
        swap(a, b); api.sfx('tap');
        FX.say(X + (b % N + .5) * S, Y + (Math.floor(b / N) + .5) * S - 10, 'No match', '#ffb3b3', 17);
        return;
      }
      moves--; chain = 0; busy = .11; sel = -1;
    };

    const drawBerry = (c, k, x, y, r, isBomb = 0) => {
      if (isBomb) glow(c, x, y, r * 2.1, '#ffd43b', .72);
      const f = COL[k];
      if (k === 0) {
        poly(c, [[x - r, y - r * .38], [x - r * .6, y - r * .8], [x + r * .6, y - r * .8], [x + r, y - r * .38], [x, y + r]], f);
        for (const [a, b] of [[-.38, -.28], [.34, -.32], [0, .12], [-.2, .45], [.28, .25]]) disc(c, x + a * r, y + b * r, r * .09, '#ffe9a0');
        poly(c, [[x - r * .58, y - r * .84], [x, y - r * .5], [x + r * .58, y - r * .84], [x, y - r * 1.15]], '#4fae5a');
      } else if (k === 1) {
        orb(c, x, y, r * .9, f);
        disc(c, x, y - r * .32, r * .3, '#2b43a8');
      } else if (k === 2) {
        for (const [a, b] of [[-.38, -.38], [.38, -.38], [0, -.44], [-.48, .1], [.48, .1], [0, 0], [-.24, .48], [.24, .48]]) orb(c, x + a * r, y + b * r, r * .35, f);
      } else if (k === 3) {
        orb(c, x, y, r * .92, f);
        disc(c, x, y, r * .66, '#ffc078');
        for (let i = 0; i < 6; i++) line(c, [[x, y], [x + Math.cos(i * 1.05) * r * .62, y + Math.sin(i * 1.05) * r * .62]], r * .08, f);
      } else if (k === 4) {
        oval(c, x, y, r * .76, r * .96, f);
        for (const s of [-.34, 0, .34]) line(c, [[x + s * r, y - r * .68], [x + s * r * 1.25, y + r * .64]], r * .07, '#c2f0a8');
      } else {
        orb(c, x - r * .38, y + r * .3, r * .48, f);
        orb(c, x + r * .44, y + r * .38, r * .48, f);
        line(c, [[x - r * .38, y], [x, y - r * .88], [x + r * .44, y]], r * .1, '#4fae5a');
      }
      oval(c, x - r * .34, y - r * .34, r * .2, r * .12, 'rgba(255,255,255,.55)', -.7);
      if (isBomb) {
        c.strokeStyle = '#ffe066'; c.lineWidth = 2.6;
        c.beginPath(); c.arc(x, y, r * 1.05, 0, TAU); c.stroke();
        star(c, x + r * .65, y - r * .65, r * .36, '#fff3bf', t * 3);
      }
    };

    return {
      calm: true, noSwipe: true,
      get S() { return { g, jars, moves, X, Y, S, N, any, go }; },
      start() {
        level = 0; t = 0; skill = { spoons: 0, sugar: 0, sweet: 0 };
        FX.reset(); deck.on = false;
        goals.open('jam-jar-match', [['jar', 2, 'fill # jam jars'], ['combo', 2, 'make # cascades'], ['blast', 1, 'set off # Sugar Blast']]);
        next(); goals.begin();
      },
      tap(x, y) {
        lay(); if (deck.on) return deck.tap(x, y);
        const i = Math.floor((x - X) / S), j = Math.floor((y - Y) / S);
        if (i < 0 || j < 0 || i >= N || j >= N) return;
        const q = j * N + i;
        if (sel >= 0 && near(sel, q)) { go(sel, q); drag = null; }
        else { sel = q; drag = { x, y, q }; }
      },
      move(x, y) {
        if (!drag || deck.on) return;
        const dx = x - drag.x, dy = y - drag.y;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < S * .42) return;
        const h = Math.abs(dx) > Math.abs(dy), q = drag.q + (h ? Math.sign(dx) : Math.sign(dy) * N), a = drag.q;
        drag = null;
        if (q >= 0 && q < N * N) go(a, q);
      },
      up() { drag = null; },
      key(k) {
        if (deck.on) return deck.key(k);
        if (k === ' ') { this.hold = !this.hold; api.sfx('tap'); }
      },
      dir(d) {
        if (deck.on) return deck.dir(d);
        if (sel < 0) { sel = 24; return; }
        const x = sel % N, y = Math.floor(sel / N), nx = x + (d === 'right') - (d === 'left'), ny = y + (d === 'down') - (d === 'up');
        if (nx < 0 || ny < 0 || nx >= N || ny >= N) return;
        const q = ny * N + nx;
        if (this.hold) { this.hold = false; go(sel, q); } else sel = q;
      },
      step(dt) {
        lay(); t += dt; FX.step(dt);
        if (deck.on) { deck.t += dt; return; }
        for (const j of jars) j.pop = Math.max(0, j.pop - dt * 4);
        for (let i = drops.length - 1; i >= 0; i--) {
          drops[i].t += dt * 3.4;
          if (drops[i].t >= 1) drops.splice(i, 1);
        }
        let moving = false;
        for (const o of g) {
          if (o.dy) {
            o.dy += (o.dy < 0 ? 1 : -1) * Math.min(Math.abs(o.dy), dt * 13.5);
            moving = true;
          }
        }
        if (moving || !busy) return;
        if ((busy -= dt) > 0) return;
        if (clear(++chain)) { busy = .15; return; }
        busy = 0;
        if (jars.every(j => j.n >= j.want)) {
          api.add(20 + moves * 2); api.sfx('win');
          FX.confetti(api.W / 2, api.H * .42, 46, 300);
          deck.open('Shelf Full! Pick a Kitchen Gift', K.shuffle(GIFTS()), q => {
            skill[q.id]++; level++; next();
          });
          return;
        }
        if (moves <= 0) {
          api.sfx('bad');
          api.over('No spoons left! You filled ' + level + (level === 1 ? ' shelf' : ' shelves') + ' of jam.');
          return;
        }
        if (!any()) { fill(); FX.tell('Fresh berries!'); }
      },
      draw(c) {
        lay(); const W = api.W, H = api.H;
        // Cozy gingham cottage kitchen wallpaper
        c.fillStyle = '#fff0db'; c.fillRect(0, 0, W, H);
        c.save(); FX.jolt(c, t);
        c.fillStyle = 'rgba(232,115,105,.09)';
        for (let i = 0; i < W; i += 32) c.fillRect(i, 0, 16, H);
        for (let j = 0; j < H; j += 32) c.fillRect(0, j, W, 16);

        // Glossy 3D Wooden Berry Tray
        slab(c, X - 9, Y - 9, S * N + 18, S * N + 18, 16, '#b5744a', 6);
        box(c, X - 3, Y - 3, S * N + 6, S * N + 6, 11, '#fae1c3');
        for (let r = 0; r < N; r++) for (let col = 0; col < N; col++) {
          if ((r + col) % 2) box(c, X + col * S + 2, Y + r * S + 2, S - 4, S - 4, 6, 'rgba(190,130,85,.12)');
        }

        c.save(); c.beginPath(); c.rect(X - 3, Y - 3, S * N + 6, S * N + 6); c.clip();
        g.forEach((o, i) => {
          const bx = X + (i % N + .5) * S, by = Y + (Math.floor(i / N) + .5 + o.dy) * S;
          if (i === sel) {
            box(c, bx - S / 2 + 2, by - S / 2 + 2, S - 4, S - 4, 9, '#ffffff');
            c.strokeStyle = '#ff922b'; c.lineWidth = 3;
            rounded(c, bx - S / 2 + 2, by - S / 2 + 2, S - 4, S - 4, 9); c.stroke();
          }
          drawBerry(c, o.k, bx, by, S * .36 * (i === sel ? 1.08 + Math.sin(t * 7) * .05 : 1), o.bomb);
        });
        c.restore();

        // Jam Jars on Shelf
        jars.forEach((j, i) => {
          const jr = jarRects[i], q = clamp(j.n / j.want, 0, 1), sc = 1 + j.pop * .12;
          c.save(); c.translate(jr.x + jr.w / 2, jr.y + jr.h / 2); c.scale(sc, sc); c.translate(-(jr.x + jr.w / 2), -(jr.y + jr.h / 2));
          if (q >= 1) glow(c, jr.x + jr.w / 2, jr.y + jr.h / 2, 52, COL[j.k], .4);
          box(c, jr.x, jr.y + 10, jr.w, jr.h - 10, 13, 'rgba(255,255,255,.92)');
          c.strokeStyle = 'rgba(180,140,120,.45)'; c.lineWidth = 2;
          rounded(c, jr.x, jr.y + 10, jr.w, jr.h - 10, 13); c.stroke();
          if (q > 0) box(c, jr.x + 4, jr.y + 14 + (jr.h - 22) * (1 - q), jr.w - 8, Math.max(6, (jr.h - 22) * q), 9, COL[j.k]);
          slab(c, jr.x + 3, jr.y, jr.w - 6, 13, 5, '#e85d75', 2);
          drawBerry(c, j.k, jr.x + jr.w / 2, jr.y + 38, 13, 0);
          box(c, jr.x + jr.w / 2 - 26, jr.y + jr.h - 25, 52, 19, 6, '#ffffff');
          txt(c, q >= 1 ? 'FULL \u2713' : j.n + '/' + j.want, jr.x + jr.w / 2, jr.y + jr.h - 15, 12.5, q >= 1 ? '#2f9e6e' : '#5a3a2a');
          c.restore();
        });

        // Flying berry orbs into jars
        for (const d of drops) {
          const p = clamp(d.t, 0, 1);
          const dx = lerp(d.x, d.tx, p), dy = lerp(d.y, d.ty, p) - Math.sin(p * Math.PI) * 34;
          orb(c, dx, dy, 8 * (1 - p * .3), COL[d.k]);
        }
        c.restore();

        // Top Glossy 3D HUD Pills
        slab(c, 12, 7, 114, 34, 17, '#9c4a32', 3);
        txt(c, 'Shelf ' + (level + 1), 69, 25, 15.5, '#fff');

        slab(c, W - 146, 7, 134, 34, 17, moves < 5 ? '#c92a2a' : '#9c4a32', 3);
        txt(c, moves + ' Spoons', W - 79, 25, 15.5, '#ffe8cc');

        FX.draw(c); if (deck.on) deck.draw(c);
      }
    };
  }
});
