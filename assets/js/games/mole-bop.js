/* Mole Bop: bop mischievous garden moles, crack yellow hard-hats, catch Golden Crown Moles & leave sizzling bombs alone! */
GML.register('mole-bop', {
  title: 'Mole Bop',
  hint: 'Tap the moles (or press 1 to 9) before they duck! Golden moles give +5, hard-hats take 2 bops, and avoid bombs!',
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
    const orb = (c, x, y, r, col) => { const g = c.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r); g.addColorStop(0, tone(col, .52)); g.addColorStop(.52, col); g.addColorStop(1, tone(col, -.28)); disc(c, x, y, r, g); };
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
      burst(x, y, col, n = 14, v = 165) { for (let i = 0; i < n; i++) { const a = K.r(0, TAU), s = v * K.r(.3, 1); this.p.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 35, g: 270, r: K.r(2.5, 5.5), t: 0, all: K.r(.35, .75), col, k: 0 }); } },
      confetti(x, y, n = 34, v = 260) { for (let i = 0; i < n; i++) { const a = K.r(-2.8, -.34), s = v * K.r(.4, 1.1); this.p.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: 250, r: K.r(4, 7.5), t: 0, all: K.r(1, 1.7), col: K.pick(['#ffd43b', '#ff6b8b', '#51cf66', '#4dabf7', '#ffffff']), k: 1, a: K.r(0, 6), s: K.r(-9, 9) }); } },
      ring(x, y, col, r = 50) { this.p.push({ x, y, vx: 0, vy: 0, g: 0, r, t: 0, all: .38, col, k: 2 }); },
      say(x, y, s, col = '#fff', size = 21) { this.words.push({ x, y, s, col, size, t: 0 }); },
      shout(s, col = '#ffe066', time = 1.2) { this.big = { s, col, t: 0, all: time }; },
      tell(s) { this.news.push({ s, t: 0 }); },
      step(dt) {
        for (const p of this.p) { p.t += dt; p.vy += p.g * dt; if (p.k === 1) { p.vx *= 1 - dt * 1.4; p.vy *= 1 - dt * 1.4; p.a += p.s * dt; } p.x += p.vx * dt; p.y += p.vy * dt; }
        this.p = this.p.filter(p => p.t < p.all); if (this.p.length > 260) this.p.splice(0, this.p.length - 260);
        for (const w of this.words) w.t += dt; this.words = this.words.filter(w => w.t < 1.1); this.shake = Math.max(0, this.shake - dt * 26);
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
        for (const w of this.words) { c.globalAlpha = Math.min(1, (1.1 - w.t) * 3); const k = Math.min(1, w.t * 7); txt(c, w.s, clamp(w.x, 60, api.W - 60), w.y - w.t * 40, w.size * (k + Math.sin(k * 3.14) * .35), w.col, 'center', 'rgba(24,48,18,.88)'); }
        c.globalAlpha = 1;
        if (this.big) { const b = this.big, k = Math.min(1, b.t * 5), s = Math.min(40, api.W / 9.5) * (k + Math.sin(k * 3.14) * .4); c.globalAlpha = Math.min(1, (b.all - b.t) * 5); txt(c, b.s, api.W / 2, api.H * .32, s, b.col, 'center', 'rgba(24,48,18,.92)', api.W - 28); c.globalAlpha = 1; }
        if (this.news[0]) { const n = this.news[0], k = Math.min(1, n.t * 4, (2.4 - n.t) * 4), w = Math.min(api.W - 24, 330), x = api.W / 2, y = lerp(-56, 52, k); slab(c, x - w / 2, y, w, 38, 19, '#37822e'); star(c, x - w / 2 + 21, y + 19, 10, '#ffd43b', n.t * 2); txt(c, n.s, x + 12, y + 20, 16, '#fff', 'center', null, w - 54); }
      }
    };
    const goals = {
      open(id, list) { this.id = id; this.list = list; this.d = K.load(id, { goal: 0, best: 0 }) || {}; this.d.goal = this.d.goal || 0; this.d.best = this.d.best || 0; this.n = 0; },
      now() { const g = this.list[this.d.goal % this.list.length], x = 1 + Math.floor(this.d.goal / this.list.length); return { key: g[0], need: g[1] * x, s: g[2].replace('#', g[1] * x) }; },
      begin() { this.n = 0; FX.tell('Goal: ' + this.now().s); },
      hit(key, n = 1) { const g = this.now(); if (g.key !== key) return; this.n += n; if (this.n < g.need) return; this.d.goal++; this.n = 0; api.add(20); api.sfx('win'); FX.tell('Goal done! +20'); FX.confetti(api.W / 2, 110, 24); K.save(this.id, this.d); FX.tell('Next: ' + this.now().s); },
      best(v) { if (v > this.d.best) { this.d.best = v; K.save(this.id, this.d); } }
    };

    let holes, lives, clock, hits, streak, streakT, mallet, t;
    const spot = i => {
      const w = Math.min(api.W / 3, 210), h = (api.H - 86) / 3;
      return [api.W / 2 + (i % 3 - 1) * w, 86 + h * (Math.floor(i / 3) + .78), Math.min(w * .39, h * .42)];
    };
    const hurt = why => {
      lives--; streak = 0; FX.shake = 8; api.sfx('bad');
      if (!lives) api.over(why + ' You bopped ' + hits + (hits === 1 ? ' mole.' : ' moles.'));
    };

    const hit = i => {
      const h = holes[i];
      if (!h || h.out) return;
      const [x, y, r] = spot(i);
      mallet = { x, y: y - r * .7, t: 0 };

      if (h.kind === 'bomb') {
        h.out = true;
        FX.burst(x, y - r * .6, '#ff4d4d', 22, 220);
        FX.say(x, y - r * 1.2, 'BOOM!', '#ffb3b3', 24);
        hurt('That was a bomb!');
        return;
      }
      if (h.hat) {
        h.hat = false; h.stay += .45;
        api.add(1); api.sfx('tap');
        FX.ring(x, y - r, '#ffd43b', r * .9);
        FX.burst(x, y - r * 1.1, '#ffd43b', 10, 160);
        FX.say(x, y - r * 1.3, 'Clang!', '#ffe066', 19);
        return;
      }
      h.out = true; h.bopped = true;
      hits++; streak++; streakT = 2.0;
      const mult = streak >= 6 ? 3 : streak >= 3 ? 2 : 1;
      const pts = (h.kind === 'gold' ? 5 : 1) * mult;
      api.add(pts);
      api.sfx(h.kind === 'gold' || mult > 1 ? 'perfect' : 'good');
      FX.ring(x, y - r * .7, h.kind === 'gold' ? '#ffd43b' : '#ffffff', r * 1.05);
      FX.burst(x, y - r * .7, h.kind === 'gold' ? '#ffd43b' : '#fff3bf', h.kind === 'gold' ? 20 : 10, 175);
      if (h.kind === 'gold') {
        FX.confetti(x, y - r, 22, 220);
        FX.say(x, y - r * 1.3, 'GOLDEN! +' + pts, '#ffe066', 23);
        goals.hit('gold');
      } else if (mult > 1) {
        FX.say(x, y - r * 1.2, '+' + pts + ' x' + mult + '!', '#ffe066', 21);
      }
      goals.hit('mole');
      if (streak >= 5) goals.hit('streak');
      goals.best(hits);
    };

    return {
      get S() { return { holes, lives, hits, streak, spot, hit }; },
      start() {
        holes = Array(9).fill(null); lives = 3; clock = .3; hits = 0; streak = 0; streakT = 0; mallet = null; t = 0;
        FX.reset();
        goals.open('mole-bop', [['mole', 12, 'bop # moles'], ['gold', 2, 'bop # golden moles'], ['streak', 1, 'reach a 5x bop streak']]);
        goals.begin();
      },
      dir() {},
      key(k) { if (k >= '1' && k <= '9') hit(+k - 1); },
      tap(x, y) {
        for (let i = 0; i < 9; i++) {
          const [a, b, r] = spot(i);
          if (Math.abs(x - a) < r * 1.28 && y < b + r * .55 && y > b - r * 2.15) { hit(i); return; }
        }
      },
      step(dt) {
        t += dt; FX.step(dt);
        if (streakT > 0 && (streakT -= dt) <= 0) streak = 0;
        if (mallet && (mallet.t += dt * 5.5) >= 1) mallet = null;
        clock -= dt;
        if (clock <= 0) {
          const free = holes.map((h, i) => h ? -1 : i).filter(i => i >= 0);
          if (free.length > 4) {
            const isBomb = hits > 7 && Math.random() < Math.min(.22, .08 + hits * .003);
            const isGold = !isBomb && Math.random() < .15;
            const hasHat = !isBomb && !isGold && hits > 12 && Math.random() < .28;
            holes[free[Math.floor(Math.random() * free.length)]] = {
              t: 0, up: 0,
              stay: Math.max(.82, 2.75 - hits * .024) * (isGold ? .82 : 1),
              kind: isBomb ? 'bomb' : isGold ? 'gold' : 'mole',
              hat: hasHat
            };
          }
          clock = Math.max(.42, 1.38 - hits * .014);
        }
        for (let i = 0; i < 9; i++) {
          const h = holes[i];
          if (!h) continue;
          h.t += dt;
          if (h.t > h.stay && !h.out) {
            h.out = true;
            if (h.kind === 'mole') {
              const [sx, sy, sr] = spot(i);
              FX.say(sx, sy - sr, 'Missed!', '#ffb3b3', 18);
              hurt('Too many moles slipped away!');
              if (!lives) return;
            }
          }
          h.up = clamp(h.up + (h.out ? -dt * 7.2 : dt * 7.5), 0, 1);
          if (h.out && !h.up) holes[i] = null;
        }
      },
      draw(c) {
        const W = api.W, H = api.H;
        c.fillStyle = grad(c, 0, 0, 0, H, '#8ce070', '#5eb849'); c.fillRect(0, 0, W, H);
        c.save(); FX.jolt(c, t);
        c.fillStyle = 'rgba(255,255,255,.07)';
        for (let y = 54; y < H; y += 82) c.fillRect(0, y, W, 41);

        // Little garden daisies around lawn
        for (let i = 0; i < 12; i++) {
          const fx = (i * 139 + 28) % W, fy = 62 + (i * 97) % (H - 80);
          disc(c, fx, fy, 5, '#ffffff'); disc(c, fx, fy, 2.5, '#ffd43b');
        }

        for (let i = 0; i < 9; i++) {
          const [x, y, r] = spot(i), h = holes[i];
          oval(c, x, y + 6, r * 1.24, r * .46, '#448f35');
          oval(c, x, y, r * 1.1, r * .38, '#3d2212');

          if (h) {
            c.save();
            c.beginPath();
            c.rect(x - r * 1.35, y - r * 2.5, r * 2.7, r * 2.5);
            c.ellipse(x, y, r * 1.1, r * .38, 0, 0, Math.PI);
            c.clip();
            c.translate(x, y + r * 1.92 * (1 - h.up));
            c.scale(r / 50, r / 50);

            if (h.kind === 'bomb') {
              orb(c, 0, -34, 38, '#28223d');
              box(c, -10, -80, 20, 15, 4, '#495057');
              c.strokeStyle = '#d99b52'; c.lineWidth = 5.5;
              c.beginPath(); c.moveTo(0, -80); c.quadraticCurveTo(8, -98, 22, -94); c.stroke();
              glow(c, 23, -94, 22, '#ffd43b', .8);
              star(c, 23, -94, 11, '#ffd43b', t * 12);
              txt(c, '!', 0, -32, 32, '#ff6b6b');
            } else {
              const isGold = h.kind === 'gold';
              if (isGold) glow(c, 0, -45, 65, '#ffd43b', .55);
              box(c, -36, -80, 72, 132, 36, grad(c, -36, -80, 36, 40, isGold ? '#ffe066' : '#a3683e', isGold ? '#e69900' : '#784826'));
              oval(c, 0, -25, 25, 22, isGold ? '#fff3bf' : '#deb086');
              oval(c, 0, -39, 10.5, 7.5, '#ff7597');
              disc(c, -3, -41, 2.5, 'rgba(255,255,255,.7)');
              box(c, -7, -23, 6, 11, 2, '#ffffff');
              box(c, 1, -23, 6, 11, 2, '#ffffff');
              c.strokeStyle = '#1b122f'; c.lineWidth = 4; c.lineCap = 'round';
              for (const s of [-15, 15]) {
                if (h.bopped) {
                  line(c, [[s - 5, -61], [s + 5, -51]], 4, '#1b122f');
                  line(c, [[s + 5, -61], [s - 5, -51]], 4, '#1b122f');
                } else {
                  disc(c, s, -56, 5.2, '#1b122f');
                  disc(c, s + 1.5, -58, 1.8, '#ffffff');
                }
              }
              if (isGold) {
                poly(c, [[-22, -76], [-16, -98], [-5, -84], [0, -102], [6, -84], [16, -98], [22, -76]], '#ffd43b');
              } else if (h.hat) {
                c.beginPath(); c.arc(0, -72, 37, Math.PI, TAU); c.fillStyle = '#ffd43b'; c.fill();
                box(c, -42, -75, 84, 9, 4, '#f59f00');
              }
            }
            c.restore();
          }
          // Front grass lip
          c.fillStyle = '#55a644';
          c.beginPath(); c.ellipse(x, y + r * .35, r * 1.16, r * .17, 0, 0, Math.PI); c.fill();
          if (!api.touch) txt(c, String(i + 1), x + r * .95, y + r * .28, 11, 'rgba(255,255,255,.55)');
        }

        // Animated Toy Mallet Swing!
        if (mallet) {
          c.save();
          c.translate(mallet.x + 28, mallet.y + 12);
          c.rotate(-.9 + Math.sin(Math.min(1, mallet.t * 2) * Math.PI) * .9);
          line(c, [[0, 0], [-28, -28]], 8, '#c98a4b');
          slab(c, -48, -48, 36, 26, 8, '#ff4d6d', 3);
          c.restore();
        }
        c.restore();

        // Top Glossy 3D HUD
        K.hearts(c, lives, 3);
        slab(c, W / 2 - 58, 7, 116, 34, 17, '#2f7a28', 3);
        txt(c, 'Bops ' + hits, W / 2, 25, 16, '#fff');

        if (streak >= 2) {
          slab(c, W - 116, 7, 104, 34, 17, '#e67700', 3);
          txt(c, 'Streak x' + streak, W - 64, 25, 15, '#ffe066');
        }
        FX.draw(c);
      }
    };
  }
});
