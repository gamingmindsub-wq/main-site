/* Marble Pilgrim: roll a fragile glass marble up ten ancient temple halls! Ring golden bells, cushion falls on soft moss & mend cracks! */
GML.register('marble-pilgrim', {
  title: 'Marble Pilgrim',
  hint: 'Left/right to roll, Up or Space to hop! Long drops onto stone crack your glass marble, while soft green moss heals cracks.',
  create(api) {
    // ---------- Shared theme: colours, shapes, text, FX, goals ----------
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
    const orb = (c, x, y, r, col) => { const g = c.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r); g.addColorStop(0, tone(col, .55)); g.addColorStop(.52, col); g.addColorStop(1, tone(col, -.25)); disc(c, x, y, r, g); };
    const star = (c, x, y, r, col, turn = 0) => poly(c, [...Array(10)].map((_, i) => { const a = i * Math.PI / 5 - Math.PI / 2 + turn, q = i % 2 ? r * .46 : r; return [x + Math.cos(a) * q, y + Math.sin(a) * q]; }), col);
    const slab = (c, x, y, w, h, r, col, deep = 4) => { box(c, x, y + deep, w, h, r, tone(col, -.35)); box(c, x, y, w, h, r, grad(c, x, y, x, y + h, tone(col, .22), col)); box(c, x + r * .5, y + 3, w - r, Math.min(h * .3, 13), 7, 'rgba(255,255,255,.2)'); };
    const txt = (c, s, x, y, size, col = '#fff', align = 'center', edge = null, max = 0) => {
      const font = q => '400 ' + q + 'px "Lilita One", "Arial Rounded MT Bold", sans-serif'; c.font = font(size);
      if (max) { const w = c.measureText(s).width; if (w > max) { size *= max / w; c.font = font(size); } }
      c.textAlign = align; c.textBaseline = 'middle'; if (edge) { c.lineJoin = 'round'; c.lineWidth = size * .24; c.strokeStyle = edge; c.strokeText(s, x, y + size * .05); } c.fillStyle = col; c.fillText(s, x, y);
    };
    const FX = {
      p: [], words: [], big: null, news: [], shake: 0,
      reset() { this.p = []; this.words = []; this.big = null; this.news = []; this.shake = 0; },
      burst(x, y, col, n = 14, v = 160) { for (let i = 0; i < n; i++) { const a = K.r(0, TAU), s = v * K.r(.3, 1); this.p.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 30, g: 260, r: K.r(2.5, 5), t: 0, all: K.r(.35, .75), col, k: 0 }); } },
      confetti(x, y, n = 40, v = 290) { for (let i = 0; i < n; i++) { const a = K.r(-2.8, -.34), s = v * K.r(.4, 1.1); this.p.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: 270, r: K.r(4, 8), t: 0, all: K.r(1, 1.8), col: K.pick(['#ffd43b', '#ff8fb8', '#74c0fc', '#69db7c', '#ffffff']), k: 1, a: K.r(0, 6), s: K.r(-9, 9) }); } },
      ring(x, y, col, r = 52) { this.p.push({ x, y, vx: 0, vy: 0, g: 0, r, t: 0, all: .45, col, k: 2 }); },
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
        for (const w of this.words) { c.globalAlpha = Math.min(1, (1.1 - w.t) * 3); const k = Math.min(1, w.t * 7); txt(c, w.s, clamp(w.x, 60, api.W - 60), w.y - w.t * 40, w.size * (k + Math.sin(k * 3.14) * .35), w.col, 'center', 'rgba(55,28,38,.88)'); }
        c.globalAlpha = 1;
        if (this.big) { const b = this.big, k = Math.min(1, b.t * 5), s = Math.min(40, api.W / 9.5) * (k + Math.sin(k * 3.14) * .4); c.globalAlpha = Math.min(1, (b.all - b.t) * 5); txt(c, b.s, api.W / 2, api.H * .34, s, b.col, 'center', 'rgba(55,28,38,.92)', api.W - 28); c.globalAlpha = 1; }
        if (this.news[0]) { const n = this.news[0], k = Math.min(1, n.t * 4, (2.4 - n.t) * 4), w = Math.min(api.W - 24, 330), x = api.W / 2, y = lerp(-56, 52, k); slab(c, x - w / 2, y, w, 38, 19, '#7a4557'); star(c, x - w / 2 + 21, y + 19, 10, '#ffd43b', n.t * 2); txt(c, n.s, x + 12, y + 20, 16, '#fff', 'center', null, w - 54); }
      }
    };
    const goals = {
      open(id, list) { this.id = id; this.list = list; this.d = K.load(id, { goal: 0, best: 0 }) || {}; this.d.goal = this.d.goal || 0; this.d.best = this.d.best || 0; this.n = 0; },
      now() { const g = this.list[this.d.goal % this.list.length], x = 1 + Math.floor(this.d.goal / this.list.length); return { key: g[0], need: g[1] * x, s: g[2].replace('#', g[1] * x) }; },
      begin() { this.n = 0; FX.tell('Goal: ' + this.now().s); },
      hit(key, n = 1) { const g = this.now(); if (g.key !== key) return; this.n += n; if (this.n < g.need) return; this.d.goal++; this.n = 0; api.add(20); api.sfx('win'); FX.tell('Goal done! +20'); FX.confetti(api.W / 2, 110, 26); K.save(this.id, this.d); FX.tell('Next: ' + this.now().s); },
      best(v) { if (v > this.d.best) { this.d.best = v; K.save(this.id, this.d); } }
    };

    const T = 34, W0 = 20, H0 = 13;
    const HALLS = [
      ['....................','....................','....................','....................','....................','....................','....................','...............o....','.............####...','.........o..........','......#####.........','.S...o...........D..','####################'],
      ['....................','....................','....................','....................','..................D.','................####','............o.......','..........####......','....................','.....o..####........','...####.............','.S.........o........','#########mmm########'],
      ['....................','....................','.D..................','####................','.....o..............','.....===............','..........===.......','...............===..','..............o.....','...........===......','......===...........','.S..............o...','##########^^########'],
      ['....................','....................','....................','.S..................','####................','....o...............','...####.............','........o...........','.......####.........','............o.......','...........####.....','.................D..','mmmmmm^^mmmmmmm#####'],
      ['....................','..................D.','................####','.............==.....','..........o.........','.........===........','.....==.............','..==................','.....==......o......','.........==.........','.............==.....','.S..............o...','######^^^###^^######'],
      ['....................','.S..................','#####...............','....#...............','....#..o............','....######..........','.........#..........','.........#...o......','.........######.....','..............#.....','..............#..o..','...................D','mmmmmmmmmmmmmmmmm###'],
      ['....................','....................','.o................D.','===......^......####','......#####..==.....','....................','..===...............','.......==...........','...........==..o....','..............####..','.......==...........','.S...........o......','######^^^^^#########'],
      ['....................','....................','....................','........o...........','......=====.........','...==.......==......','.==............==...','..............o...==','..===.........===...','....................','.....=========......','.S...o............D.','####^^^^^^^^^^^^^###'],
      ['..................D.','................####','...........==.......','.......==...........','...==...............','==..............o...','...==........====...','.......==...........','..o........==.......','====...........==...','......==............','.S........==........','####^^^^^^^^^^^^^^^^'],
      ['D...................','===.................','.....==.............','..........==........','..............==..o.','..................==','.............===....','.....o..==..........','...===..............','==..................','....==....==........','.S.............o....','####^^^^^^^^^^^#####']
    ];
    let n, p, bells, t, falls, cracks, done, spin, was, coy;
    const M = () => HALLS[n % HALLS.length];
    const cell = (i, j) => i < 0 || i >= W0 ? '#' : (M()[j] || '')[i] || '.';

    const view = () => {
      const W = api.W, H = api.H;
      const z = Math.max(Math.min(W / (W0 * T), (H - 24) / (H0 * T)), Math.min(H / (H0 * T), .95));
      const vw = W / z, vh = H / z;
      const cx = vw >= W0 * T ? (W0 * T - vw) / 2 : clamp(p.x - vw / 2, 0, W0 * T - vw);
      const cy = vh >= H0 * T ? (H0 * T - vh) * .5 : clamp(p.y - vh / 2, 0, H0 * T - vh);
      return [z, cx, cy];
    };
    const toScr = (wx, wy) => { const [z, cx, cy] = view(); return [(wx - cx) * z, (wy - cy) * z]; };

    // Self-contained tile collision physics (handles #, m, and one-way = platforms!)
    const walkMarble = (dt) => {
      p.hitX = false; p.fell = 0;
      const hw = p.w / 2;
      // Horizontal move
      const nx = p.x + p.vx * dt;
      const dirX = Math.sign(p.vx);
      if (dirX !== 0) {
        const edgeX = nx + dirX * hw, col = Math.floor(edgeX / T);
        const r0 = Math.floor((p.y - p.h + 2) / T), r1 = Math.floor((p.y - 2) / T);
        let blocked = false;
        for (let r = r0; r <= r1; r++) {
          const ch = cell(col, r);
          if (ch === '#' || ch === 'm') blocked = true;
        }
        if (blocked) {
          p.x = dirX > 0 ? col * T - hw - .01 : (col + 1) * T + hw + .01;
          p.hitX = true;
        } else p.x = nx;
      }
      // Vertical move
      const oldY = p.y, ny = p.y + p.vy * dt;
      const c0 = Math.floor((p.x - hw + 2) / T), c1 = Math.floor((p.x + hw - 2) / T);
      p.on = false;
      if (p.vy >= 0) {
        const row = Math.floor(ny / T);
        let landed = false;
        for (let col = c0; col <= c1; col++) {
          const ch = cell(col, row);
          if (ch === '#' || ch === 'm' || (ch === '=' && oldY <= row * T + 2)) landed = true;
        }
        if (landed && ny >= row * T) {
          p.fell = p.vy;
          p.y = row * T;
          p.vy = 0;
          p.on = true;
        } else p.y = ny;
      } else {
        const topRow = Math.floor((ny - p.h) / T);
        let hitCeil = false;
        for (let col = c0; col <= c1; col++) {
          const ch = cell(col, topRow);
          if (ch === '#' || ch === 'm') hitCeil = true;
        }
        if (hitCeil) {
          p.y = (topRow + 1) * T + p.h + .01;
          p.vy = 0;
        } else p.y = ny;
      }
    };

    const loadHall = () => {
      bells = [];
      M().forEach((r, j) => [...r].forEach((c, i) => {
        if (c === 'o') bells.push({ x: (i + .5) * T, y: (j + .5) * T, got: false, swing: 0 });
        if (c === 'S') p = { x: (i + .5) * T, y: (j + 1) * T, vx: 0, vy: 0, w: 22, h: 24, on: true };
      }));
      cracks = 0; done = 0; coy = 0;
      FX.shout('Hall ' + (n + 1), '#ffe066', 1.05);
      goals.best(n + 1);
    };

    const shatter = () => {
      falls++; cracks = 0; FX.shake = 9;
      const [sx, sy] = toScr(p.x, p.y - 12);
      FX.burst(sx, sy, '#c5f6fa', 20, 210);
      FX.say(sx, sy - 16, 'Shattered!', '#ffb3b3', 21);
      const savedBells = bells;
      loadHall();
      bells = savedBells;
      api.sfx('bad');
      if (falls >= 12) api.over('Your glass marbles shattered. You climbed ' + n + (n === 1 ? ' temple hall.' : ' temple halls.'));
    };

    return {
      get S() { return { p, bells, n, cell, T, done, cracks }; },
      start() {
        n = 0; falls = 0; t = 0; spin = 0; was = false; coy = 0;
        FX.reset();
        goals.open('marble-pilgrim', [['bell', 3, 'ring # golden bells'], ['hall', 2, 'climb # temple halls'], ['all3', 1, 'clear a hall with all 3 bells']]);
        loadHall(); goals.begin();
      },
      step(dt) {
        t += dt; FX.step(dt);
        for (const b of bells) b.swing *= 1 - dt * 2.5;
        if (done) {
          if ((done += dt) > 1.05) {
            n++;
            if (n >= HALLS.length) {
              api.add(100);
              api.over('You reached the temple summit with ' + falls + ' shattered marbles!');
              return;
            }
            loadHall();
          }
          return;
        }
        const c = api.pad(), up = c.up || api.held.has('space'), a = (c.right ? 1 : 0) - (c.left ? 1 : 0);
        p.vx += a * 640 * dt;
        p.vx *= 1 - (p.on ? (a ? 1.2 : 2.7) : .5) * dt;
        p.vx = clamp(p.vx, -218, 218);
        coy = p.on ? .09 : Math.max(0, coy - dt);
        if (up && !was && coy > 0) {
          p.vy = -435; p.on = false; coy = 0; api.sfx('tap');
        }
        was = up;
        p.vy = Math.min(620, p.vy + 1050 * dt);
        const oldVx = p.vx;
        walkMarble(dt);
        if (p.hitX) p.vx = -oldVx * .4;
        spin += p.vx * dt / 12;

        if (p.on) {
          const ci = Math.floor(p.x / T), cj = Math.floor((p.y + 2) / T), tile = cell(ci, cj);
          if (tile === 'm' && cracks > 0) {
            cracks = 0; api.sfx('good');
            const [sx, sy] = toScr(p.x, p.y - 12);
            FX.ring(sx, sy, '#69db7c', 38);
            FX.say(sx, sy - 18, 'Moss Mended!', '#b2f2bb', 19);
          } else if (p.fell > 495) {
            if (tile !== 'm') {
              cracks++; FX.shake = 6; api.sfx('bad');
              const [sx, sy] = toScr(p.x, p.y - 12);
              FX.burst(sx, sy, '#d9f4ff', 12, 140);
              if (cracks > 1) return shatter();
              FX.say(sx, sy - 18, 'Cracked! Find moss', '#ffd8a8', 19);
            } else {
              api.sfx('good');
              const [sx, sy] = toScr(p.x, p.y);
              FX.burst(sx, sy, '#8ce99a', 8, 95);
            }
          }
        }

        const j = Math.floor((p.y - 3) / T), i = Math.floor(p.x / T);
        if (p.y > H0 * T + 30 || [0, 1].some(k => cell(i, j + k) === '^' && p.y > (j + k) * T + (k ? 1e9 : 8)) || cell(i, Math.floor((p.y + 1) / T)) === '^') {
          return shatter();
        }

        for (const b of bells) {
          if (!b.got && Math.hypot(b.x - p.x, b.y - p.y + 12) < 27) {
            b.got = true; b.swing = 1;
            api.add(5); api.sfx('perfect'); goals.hit('bell');
            const [sx, sy] = toScr(b.x, b.y);
            FX.ring(sx, sy, '#ffd43b', 48);
            FX.burst(sx, sy, '#ffd43b', 12, 150);
            FX.say(sx, sy - 18, 'Chime! +5', '#ffe066', 20);
          }
        }

        if (cell(i, j) === 'D') {
          done = .01;
          const allBells = bells.length > 0 && bells.every(b => b.got);
          const pts = 10 + (allBells ? 15 : 0);
          api.add(pts); api.sfx('win');
          goals.hit('hall'); if (allBells) goals.hit('all3');
          const [sx, sy] = toScr(p.x, p.y - 20);
          FX.confetti(sx, sy, allBells ? 42 : 24, 270);
          FX.shout(allBells ? 'All 3 Bells! +' + pts : 'Hall Clear! +' + pts, '#ffe066', .95);
        }
      },
      draw(c) {
        const W = api.W, H = api.H, [z, cx, cy] = view();
        const skyTop = ['#f7b88d', '#8ecae6', '#b8a1d9'][n % 3];
        c.fillStyle = grad(c, 0, 0, 0, H, skyTop, '#fff3db'); c.fillRect(0, 0, W, H);

        // Layered temple mountain silhouettes
        c.fillStyle = 'rgba(145,95,105,.18)';
        c.beginPath(); c.moveTo(0, H);
        for (let x = 0; x <= W + 40; x += 40) c.lineTo(x, H * .72 - Math.sin((x + n * 70) / 140) * 58 - Math.cos(x / 65) * 24);
        c.lineTo(W, H); c.fill();

        c.save(); FX.jolt(c, t); c.scale(z, z); c.translate(-cx, -cy);

        for (let j = 0; j < H0 + 6; j++) {
          for (let i = -8; i < W0 + 8; i++) {
            const out = i < 0 || i >= W0;
            const k = out ? '#' : j >= H0 ? (cell(i, H0 - 1) === '^' ? 'v' : '#') : cell(i, j);
            const x = i * T, y = j * T;
            if (k === '#' || k === 'm') {
              c.fillStyle = out ? '#9c7160' : ((i + j) % 2 ? '#c79c82' : '#ba8e75');
              c.fillRect(x, y, T + .6, T + .6);
              if (!out && j < H0 && !'#m'.includes(cell(i, j - 1))) {
                box(c, x, y, T, 7.5, 2, k === 'm' ? '#5cb85c' : '#edd0b2');
                if (k === 'm') {
                  for (let q = 0; q < 4; q++) disc(c, x + 4 + q * 9, y + 1, 6, '#7fd672');
                }
              }
            } else if (k === '=') {
              slab(c, x, y, T, 10, 3, '#8f6ca3', 2);
            } else if (k === '^') {
              c.fillStyle = '#875f4e'; c.fillRect(x, y + 12, T + .6, T);
              for (let q = 0; q < 3; q++) poly(c, [[x + q * 11.3, y + 14], [x + q * 11.3 + 5.6, y - 5], [x + q * 11.3 + 11.3, y + 14]], '#3f6e43');
            } else if (k === 'v') {
              c.fillStyle = '#875f4e'; c.fillRect(x, y, T + .6, T + .6);
            } else if (k === 'D') {
              const allBells = bells.length > 0 && bells.every(b => b.got);
              if (allBells || done) glow(c, x + T / 2, y + T * .25, 38, '#ffe066', .55);
              box(c, x + 1, y - T * .52, T - 2, T * 1.52, 15, '#663845');
              box(c, x + 5, y - T * .52 + 5, T - 10, T * 1.52 - 5, 12, done || allBells ? '#ffe066' : '#d97548');
              disc(c, x + T - 10, y + T * .38, 2.8, '#fff3bf');
            }
          }
        }

        // Golden Temple Bells
        for (const b of bells) {
          const y = b.y + Math.sin(t * 3.2 + b.x) * 2;
          c.save(); c.translate(b.x, y - 8); c.rotate(Math.sin(t * 18) * b.swing * .45);
          if (!b.got) glow(c, 0, 8, 24, '#ffd43b', .45);
          c.globalAlpha = b.got ? .28 : 1;
          poly(c, [[-10, 15], [-6.5, 2], [0, -3], [6.5, 2], [10, 15]], '#ffc02e');
          disc(c, 0, 17, 3.2, '#b87a12');
          c.globalAlpha = 1;
          c.restore();
        }

        // Translucent Glass Swirl Marble
        oval(c, p.x, p.y - 1, 10, 3, 'rgba(50,30,30,.28)');
        c.save(); c.translate(p.x, p.y - 12);
        glow(c, 0, 0, 22, '#99e9f2', .45);
        orb(c, 0, 0, 12, '#66d9e8');
        c.rotate(spin);
        oval(c, 0, 0, 9.8, 3.5, '#ff6b9d', .6);
        oval(c, 0, 0, 8.8, 2.5, '#fff3a0', -.7);
        if (cracks) line(c, [[-9, -5], [-2, -1], [-4, 4], [6, 8]], 2.2, '#ffffff');
        c.restore();
        oval(c, p.x - 4, p.y - 17, 3.6, 2.4, 'rgba(255,255,255,.88)', -.6);
        c.restore();

        // Top Glossy 3D HUD Pills
        const rung = bells.filter(b => b.got).length;
        slab(c, 10, 7, 152, 34, 17, '#6e3d4c', 3);
        txt(c, 'Hall ' + (n + 1) + '/10   \u266a' + rung + '/3', 86, 25, 15, '#ffe8cc');

        slab(c, W - 138, 7, 128, 34, 17, falls >= 9 ? '#c92a2a' : '#6e3d4c', 3);
        txt(c, 'Marbles ' + (12 - falls), W - 74, 25, 15, '#fff');

        FX.draw(c); api.drawPad(c);
      }
    };
  }
});
