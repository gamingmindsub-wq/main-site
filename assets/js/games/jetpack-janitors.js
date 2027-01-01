/* Jetpack Janitors: drift around orbital stations scrubbing tiles faster than the rival crew! Use Soap Dash, Bubble Bombs & upgrades! */
GML.register('jetpack-janitors', {
  title: 'Jetpack Janitors',
  hint: 'Drag or use arrows/WASD to fly. Press Space for a bubbly Soap Dash! Scrub more floor than the orange crew.',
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
      burst(x, y, col, n = 12, v = 150) { for (let i = 0; i < n; i++) { const a = K.r(0, TAU), s = v * K.r(.3, 1); this.p.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 20, g: 120, r: K.r(2.5, 5.5), t: 0, all: K.r(.35, .75), col, k: 0 }); } },
      confetti(x, y, n = 38, v = 290) { for (let i = 0; i < n; i++) { const a = K.r(-2.8, -.34), s = v * K.r(.4, 1.1); this.p.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: 260, r: K.r(4, 8), t: 0, all: K.r(1, 1.8), col: K.pick(['#ffd43b', '#38d9a9', '#74c0fc', '#ff8fb8', '#ffffff']), k: 1, a: K.r(0, 6), s: K.r(-9, 9) }); } },
      ring(x, y, col, r = 52) { this.p.push({ x, y, vx: 0, vy: 0, g: 0, r, t: 0, all: .42, col, k: 2 }); },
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
        for (const w of this.words) { c.globalAlpha = Math.min(1, (1.1 - w.t) * 3); const k = Math.min(1, w.t * 7); txt(c, w.s, clamp(w.x, 60, api.W - 60), w.y - w.t * 40, w.size * (k + Math.sin(k * 3.14) * .35), w.col, 'center', 'rgba(14,18,46,.88)'); }
        c.globalAlpha = 1;
        if (this.big) { const b = this.big, k = Math.min(1, b.t * 5), s = Math.min(40, api.W / 9.5) * (k + Math.sin(k * 3.14) * .4); c.globalAlpha = Math.min(1, (b.all - b.t) * 5); txt(c, b.s, api.W / 2, api.H * .34, s, b.col, 'center', 'rgba(14,18,46,.92)', api.W - 28); c.globalAlpha = 1; }
        if (this.news[0]) { const n = this.news[0], k = Math.min(1, n.t * 4, (2.4 - n.t) * 4), w = Math.min(api.W - 24, 330), x = api.W / 2, y = lerp(-56, 52, k); slab(c, x - w / 2, y, w, 38, 19, '#1ca68d'); star(c, x - w / 2 + 21, y + 19, 10, '#ffd43b', n.t * 2); txt(c, n.s, x + 12, y + 20, 16, '#fff', 'center', null, w - 54); }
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
        c.fillStyle = 'rgba(12,16,44,' + Math.min(.78, this.t * 3) + ')'; c.fillRect(0, 0, W, H);
        txt(c, this.head, W / 2, B[0].y - 32, 28, '#ffe066', 'center', 'rgba(12,16,44,.92)', W - 24);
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

    const N = 20, M = 13, T = 42, CREW = ['#38d9a9', '#ff922b'];
    const UPGRADES = () => [
      { id: 'jet', name: 'Turbo Jets', text: 'Faster flight & quicker Soap Dash', col: '#1ca68d', icon: (c, x, y, s) => { star(c, x, y, s * .85, '#ffe066', t * 3); } },
      { id: 'mop', name: 'Wide Brush', text: 'Scrub a wider path all the time', col: '#3b82f6', icon: (c, x, y, s) => { box(c, x - s * .6, y - s * .25, s * 1.2, s * .5, 8, '#fff'); } },
      { id: 'bump', name: 'Bumper Suit', text: 'Knock rival janitors dizzy longer', col: '#8b5fd0', icon: (c, x, y, s) => { orb(c, x, y, s * .72, '#ff8fc0'); } }
    ];
    let tiles, men, time, round, t, m, soap, bubbles, wait, cnt, skill, dashCd, dashBtn;
    const at = (i, j) => i < 0 || j < 0 || i >= N || j >= M ? 9 : tiles[j * N + i];

    const camView = () => {
      const W = api.W, H = api.H;
      const z = Math.max(Math.min(W / (N * T), (H - 48) / (M * T)), Math.min(W, H) / 430 * .85);
      const vw = W / z, vh = (H - 48) / z, me = men[0];
      const cx = vw >= N * T ? (N * T - vw) / 2 : clamp(me.x - vw / 2, 0, N * T - vw);
      const cy = vh >= M * T ? (M * T - vh) / 2 : clamp(me.y - vh / 2, 0, M * T - vh);
      return [z, cx, cy];
    };
    const toScr = (wx, wy) => { const [z, cx, cy] = camView(); return [(wx - cx) * z, 48 + (wy - cy) * z]; };

    const setup = () => {
      tiles = Array(N * M).fill(0);
      const L = [
        [[5, 3], [14, 3], [5, 9], [14, 9], [9, 6], [10, 6]],
        [[4, 4], [4, 5], [4, 7], [4, 8], [15, 4], [15, 5], [15, 7], [15, 8], [9, 2], [10, 2], [9, 10], [10, 10]],
        [[7, 3], [8, 3], [11, 9], [12, 9], [7, 9], [12, 3], [3, 6], [16, 6]]
      ][round % 3];
      for (const [i, j] of L) tiles[j * N + i] = 9;
      const n = Math.min(3, 1 + Math.floor((round + 1) / 2));
      men = [{ s: 0, me: true }, { s: 0 }, ...Array.from({ length: n }, () => ({ s: 1 }))].map((o, i) => ({
        ...o, x: (o.s ? N - 2 : 1.5) * T, y: (2.5 + (i * 2.4) % 9) * T, vx: 0, vy: 0, a: o.s ? 3.14 : 0, th: 0, tx: 0, ty: 0, big: 0, st: 0
      }));
      time = 45; soap = []; bubbles = []; cnt = [0, 0]; wait = 0; dashCd = 0;
      FX.shout('Station ' + (round + 1), '#ffe066', 1.15);
      goals.best(round + 1);
    };

    const doDash = () => {
      if (dashCd > 0 || wait > 0 || deck.on || !men || !men[0] || men[0].st > 0) return;
      const me = men[0];
      dashCd = Math.max(1.6, 2.5 - skill.jet * .35);
      me.vx += Math.cos(me.a) * 320;
      me.vy += Math.sin(me.a) * 320;
      api.sfx('flip');
      const [sx, sy] = toScr(me.x, me.y);
      FX.ring(sx, sy, '#38d9a9', 46);
      for (let i = 0; i < 8; i++) bubbles.push({ x: me.x + K.r(-16, 16), y: me.y + K.r(-16, 16), r: K.r(5, 11), t: 0 });
    };

    return {
      get S() { return { men, tiles, soap, N, M, T, doDash }; },
      start() {
        round = 0; t = 0; m = {};
        skill = { jet: 0, mop: 0, bump: 0 };
        FX.reset(); deck.on = false;
        goals.open('jetpack-janitors', [['tile', 60, 'scrub # tiles'], ['soap', 2, 'grab # soap powerups'], ['win', 1, 'win # station']]);
        setup(); goals.begin();
      },
      tap(x, y) {
        if (deck.on) return deck.tap(x, y);
        dashBtn = { x: api.W - 106, y: api.H - 56, w: 94, h: 42 };
        if (api.touch && inside(dashBtn, x, y)) doDash();
      },
      dir(d) { if (deck.on) deck.dir(d); },
      key(k) { if (deck.on) return deck.key(k); if (k === ' ') doDash(); },
      step(dt) {
        t += dt; FX.step(dt);
        if (deck.on) { deck.t += dt; return; }
        dashCd = Math.max(0, dashCd - dt);
        for (const b of bubbles) { b.t += dt; b.r += dt * 6; }
        bubbles = bubbles.filter(b => b.t < .65);

        if (wait > 0) {
          if ((wait -= dt) <= 0) {
            if (cnt[0] <= cnt[1]) return api.over('The rival crew won the cleaning contract. You won ' + round + (round === 1 ? ' station.' : ' stations.'));
            deck.open('Station Spotless! Pick Gear', K.shuffle(UPGRADES()), q => { skill[q.id]++; round++; setup(); });
          }
          return;
        }
        time -= dt;
        const s = K.stick(api, m), sk = Math.min(1, .45 + round * .08);

        for (const o of men) {
          o.st = Math.max(0, o.st - dt);
          o.big = Math.max(0, o.big - dt);
          let ax, ay;
          if (o.me) {
            ax = s.x; ay = s.y;
          } else {
            if ((o.th -= dt) <= 0) {
              o.th = K.r(.7, 1.4); let best = -1;
              for (let k = 0; k < 26; k++) {
                const i = K.int(0, N - 1), j = K.int(0, M - 1), v = at(i, j);
                if (v === 9 || v === o.s + 1) continue;
                const d = Math.hypot((i + .5) * T - o.x, (j + .5) * T - o.y), q = (v ? 1.4 : 1) / (60 + d);
                if (q > best) { best = q; o.tx = (i + .5) * T; o.ty = (j + .5) * T; }
              }
            }
            const dx = o.tx - o.x, dy = o.ty - o.y, d = Math.hypot(dx, dy) || 1;
            if (d < 24) o.th = 0;
            const k = o.s ? sk : .55;
            ax = dx / d * k; ay = dy / d * k;
          }
          if (o.st) ax = ay = 0;
          const acc = o.me ? 415 + skill.jet * 45 : 400;
          o.vx += ax * acc * dt; o.vy += ay * acc * dt;
          o.vx *= 1 - 1.7 * dt; o.vy *= 1 - 1.7 * dt;
          if (Math.hypot(ax, ay) > .1) { o.a += K.turn(o.a, Math.atan2(ay, ax)) * Math.min(1, dt * 9.5); o.jet = 1; } else o.jet = 0;

          for (const axis of ['x', 'y']) {
            const vel = axis === 'x' ? 'vx' : 'vy', q = o[axis] + o[vel] * dt;
            const X = axis === 'x' ? q : o.x, Y = axis === 'y' ? q : o.y;
            let hit = false;
            for (const [a, b] of [[-13, -13], [13, -13], [-13, 13], [13, 13]]) {
              if (at(Math.floor((X + a) / T), Math.floor((Y + b) / T)) === 9) hit = true;
            }
            if (hit) o[vel] *= -.55; else o[axis] = q;
          }

          const r = (o.big ? 58 : 22) + (!o.s ? skill.mop * 6 : 0);
          for (let j = Math.floor((o.y - r) / T); j <= Math.floor((o.y + r) / T); j++) {
            for (let i = Math.floor((o.x - r) / T); i <= Math.floor((o.x + r) / T); i++) {
              const v = at(i, j);
              if (v === 9 || v === o.s + 1) continue;
              if (Math.hypot(clamp(o.x, i * T, i * T + T) - o.x, clamp(o.y, j * T, j * T + T) - o.y) > r - 5) continue;
              tiles[j * N + i] = o.s + 1;
              if (o.me) {
                api.add(1); goals.hit('tile');
                if (Math.random() < .25) api.sfx('tap');
              }
            }
          }
        }

        // Crew collisions
        for (const a of men) for (const b of men) if (a.s < b.s) {
          const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
          if (d < 30) {
            const v = Math.hypot(a.vx, a.vy) - Math.hypot(b.vx, b.vy) + skill.bump * 35;
            const loser = v >= 0 ? b : a, q = loser === b ? 1 : -1;
            loser.vx += dx / d * q * 165; loser.vy += dy / d * q * 165;
            if (!loser.st) {
              loser.st = loser.s ? .8 + skill.bump * .35 : .65;
              if (a.me || b.me) {
                api.sfx(loser.me ? 'bad' : 'good');
                const [sx, sy] = toScr(loser.x, loser.y);
                FX.ring(sx, sy, '#ffe066', 38);
                if (!loser.me) FX.say(sx, sy - 20, 'Bonk!', '#ffe066', 19);
              }
            }
            a.x -= dx / d * 2; b.x += dx / d * 2;
          }
        }

        // Spawn Giant Mop & Bubble Bomb powerups!
        if (soap.length < 2 && Math.random() < dt * .28) {
          const i = K.int(1, N - 2), j = K.int(1, M - 2);
          if (at(i, j) !== 9) soap.push({ x: (i + .5) * T, y: (j + .5) * T, bomb: Math.random() < .42 });
        }
        for (const q of soap) {
          for (const o of men) {
            if (!q.got && Math.hypot(o.x - q.x, o.y - q.y) < 29) {
              q.got = 1;
              if (q.bomb) {
                const ci = Math.floor(q.x / T), cj = Math.floor(q.y / T);
                for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) {
                  if (at(ci + di, cj + dj) !== 9) {
                    tiles[(cj + dj) * N + (ci + di)] = o.s + 1;
                    if (o.me) { api.add(1); goals.hit('tile'); }
                  }
                }
                const [sx, sy] = toScr(q.x, q.y);
                FX.ring(sx, sy, CREW[o.s], 86);
                FX.burst(sx, sy, '#ffffff', 18, 190);
                if (o.me) { api.sfx('perfect'); goals.hit('soap'); FX.say(sx, sy - 24, 'Bubble Bomb!', '#74c0fc', 22); }
              } else {
                o.big = 4.8;
                if (o.me) {
                  api.sfx('perfect'); goals.hit('soap');
                  const [sx, sy] = toScr(q.x, q.y);
                  FX.ring(sx, sy, '#ff8fc0', 54);
                  FX.say(sx, sy - 24, 'Giant Mop!', '#ff99c8', 22);
                }
              }
            }
          }
        }
        soap = soap.filter(q => !q.got);

        cnt = [0, 0];
        for (const v of tiles) if (v === 1 || v === 2) cnt[v - 1]++;
        if (time <= 0) {
          wait = 2.1;
          const w = cnt[0] > cnt[1];
          if (w) {
            api.add(25); goals.hit('win');
            FX.confetti(api.W / 2, api.H * .38, 44, 290);
          }
          api.sfx(w ? 'win' : 'bad');
          FX.shout(w ? 'Spotless! You Win!' : 'Rival Crew Won!', w ? '#ffe066' : '#ffb3b3', 1.9);
        }
      },
      draw(c) {
        const W = api.W, H = api.H, [z, cx, cy] = camView();
        c.fillStyle = grad(c, 0, 0, 0, H, '#111636', '#232a5c'); c.fillRect(0, 0, W, H);
        for (let i = 0; i < 48; i++) disc(c, (i * 97) % W, (i * 61) % H, 1.2, '#dfe5ff');

        c.save(); FX.jolt(c, t); c.translate(0, 48); c.scale(z, z); c.translate(-cx, -cy);
        slab(c, -10, -10, N * T + 20, M * T + 20, 18, '#8a94b8', 6);

        for (let j = 0; j < M; j++) {
          for (let i = 0; i < N; i++) {
            const v = tiles[j * N + i], x = i * T, y = j * T;
            if (v === 9) {
              slab(c, x, y, T, T, 7, '#586286', 3);
              disc(c, x + 12, y + T - 9, 2.6, '#ffd43b');
              disc(c, x + 22, y + T - 9, 2.6, '#ff6b6b');
              continue;
            }
            c.fillStyle = v ? ['#d2faf0', '#ffe5cf'][v - 1] : ((i + j) % 2 ? '#7b7266' : '#857b6e');
            c.fillRect(x, y, T + .5, T + .5);
            if (v) {
              disc(c, x + T / 2, y + T / 2, 4.8, CREW[v - 1]);
              if ((i * 7 + j * 3 + Math.floor(t * 2)) % 11 === 0) star(c, x + 11, y + 11, 5.5, '#ffffff', t);
            } else {
              disc(c, x + 12 + (i % 3) * 6, y + 14 + (j % 3) * 5, 5.8, '#696055');
              disc(c, x + 27, y + 29, 3.8, '#5c544a');
            }
          }
        }

        for (const b of bubbles) {
          c.globalAlpha = (1 - b.t / .65) * .6;
          c.strokeStyle = '#ffffff'; c.lineWidth = 2;
          c.beginPath(); c.arc(b.x, b.y, b.r, 0, TAU); c.stroke();
        }
        c.globalAlpha = 1;

        for (const q of soap) {
          glow(c, q.x, q.y, 28, q.bomb ? '#74c0fc' : '#ff8fc0', .55);
          if (q.bomb) {
            orb(c, q.x, q.y, 14 + Math.sin(t * 6) * 1.5, '#4dabf7');
            star(c, q.x - 3, q.y - 3, 5, '#fff', t * 2);
          } else {
            slab(c, q.x - 13, q.y - 9, 26, 18, 6, '#ff7eb6', 2);
            disc(c, q.x + 10, q.y - 10, 5, '#fff');
          }
        }

        for (const o of men) {
          c.save(); c.translate(o.x, o.y);
          if (o.me) {
            c.strokeStyle = '#fff9db'; c.lineWidth = 3;
            c.beginPath(); c.arc(0, 0, 23 + Math.sin(t * 8) * 1.2, 0, TAU); c.stroke();
          }
          c.rotate(o.a + (o.st ? Math.sin(t * 32) * .7 : 0));
          if (o.jet) {
            for (const q of [-7, 7]) poly(c, [[-17, q - 4], [-17, q + 4], [-29 - Math.sin(t * 42) * 5, q]], '#ffb52e');
          }
          box(c, -18, -11, 11, 22, 4, '#8f98b8');
          line(c, [[6, 8], [23, 8]], 4, '#a8683c');
          const b = (o.big ? 36 : 15) + (!o.s ? skill.mop * 4 : 0);
          box(c, 21, 8 - b / 2, 9, b, 4, '#ffffff');
          oval(c, 0, 0, 13, 14, CREW[o.s]);
          disc(c, 3, 0, 10, '#ffffff');
          oval(c, 6, 0, 6, 7.5, '#364566');
          disc(c, 8, -3, 1.8, '#ffffff');
          if (o.st > 0) star(c, 0, -18, 6, '#ffd43b', t * 8);
          c.restore();
        }
        c.restore();

        // Top Tug-of-War Glossy Score Bar
        const tot = cnt[0] + cnt[1] || 1, bw = Math.min(238, W - 156);
        slab(c, W / 2 - bw / 2, 7, bw, 32, 16, CREW[1], 3);
        box(c, W / 2 - bw / 2, 7, clamp(bw * cnt[0] / tot, 28, bw - 28), 32, 16, CREW[0]);
        txt(c, String(cnt[0]), W / 2 - bw / 2 + 22, 24, 15.5, '#112a26');
        txt(c, String(cnt[1]), W / 2 + bw / 2 - 22, 24, 15.5, '#3b1c0a');

        slab(c, 10, 7, 64, 32, 14, '#363d70', 3);
        txt(c, 'S' + (round + 1), 42, 24, 15, '#fff');

        slab(c, W - 74, 7, 64, 32, 14, time < 10 ? '#c92a2a' : '#363d70', 3);
        txt(c, Math.max(0, Math.ceil(time)) + 's', W - 42, 24, 15.5, '#fff');

        if (api.touch && !deck.on) {
          dashBtn = { x: W - 106, y: H - 56, w: 94, h: 42 };
          slab(c, dashBtn.x, dashBtn.y, dashBtn.w, dashBtn.h, 14, dashCd <= 0 ? '#1ca68d' : '#4a5278', 4);
          txt(c, 'Dash!', dashBtn.x + dashBtn.w / 2, dashBtn.y + 22, 16, '#fff');
        }

        FX.draw(c);
        if (deck.on) deck.draw(c); else K.drawStick(c, m);
      }
    };
  }
});
