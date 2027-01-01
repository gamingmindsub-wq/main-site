/* Dash Hop: sprint across glowing city rooftops, double-jump over crates, bounce on spring pads, and grab magnet stars! */
GML.register('dash-hop', {
  title: 'Dash Hop',
  hint: 'Tap or press Space to jump, and tap again in the air for a double-jump flip! Bounce on springs & grab coins.',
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
      burst(x, y, col, n = 12, v = 160) { for (let i = 0; i < n; i++) { const a = K.r(0, TAU), s = v * K.r(.3, 1); this.p.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 30, g: 300, r: K.r(2.5, 5), t: 0, all: K.r(.35, .7), col, k: 0 }); } },
      confetti(x, y, n = 34, v = 270) { for (let i = 0; i < n; i++) { const a = K.r(-2.8, -.34), s = v * K.r(.4, 1.1); this.p.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: 270, r: K.r(4, 7.5), t: 0, all: K.r(1, 1.7), col: K.pick(['#ffd43b', '#ff8fb8', '#74c0fc', '#69db7c', '#ffffff']), k: 1, a: K.r(0, 6), s: K.r(-9, 9) }); } },
      ring(x, y, col, r = 46) { this.p.push({ x, y, vx: 0, vy: 0, g: 0, r, t: 0, all: .38, col, k: 2 }); },
      say(x, y, s, col = '#fff', size = 20) { this.words.push({ x, y, s, col, size, t: 0 }); },
      shout(s, col = '#ffe066', time = 1.2) { this.big = { s, col, t: 0, all: time }; },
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
        for (const w of this.words) { c.globalAlpha = Math.min(1, (1.1 - w.t) * 3); const k = Math.min(1, w.t * 7); txt(c, w.s, clamp(w.x, 60, api.W - 60), w.y - w.t * 40, w.size * (k + Math.sin(k * 3.14) * .35), w.col, 'center', 'rgba(28,16,46,.85)'); }
        c.globalAlpha = 1;
        if (this.big) { const b = this.big, k = Math.min(1, b.t * 5), s = Math.min(40, api.W / 9.5) * (k + Math.sin(k * 3.14) * .4); c.globalAlpha = Math.min(1, (b.all - b.t) * 5); txt(c, b.s, api.W / 2, api.H * .32, s, b.col, 'center', 'rgba(28,16,46,.9)', api.W - 28); c.globalAlpha = 1; }
        if (this.news[0]) { const n = this.news[0], k = Math.min(1, n.t * 4, (2.4 - n.t) * 4), w = Math.min(api.W - 24, 330), x = api.W / 2, y = lerp(-56, 52, k); slab(c, x - w / 2, y, w, 38, 19, '#c94058'); star(c, x - w / 2 + 21, y + 19, 10, '#ffd43b', n.t * 2); txt(c, n.s, x + 12, y + 20, 16, '#fff', 'center', null, w - 54); }
      }
    };
    const goals = {
      open(id, list) { this.id = id; this.list = list; this.d = K.load(id, { goal: 0, best: 0 }) || {}; this.d.goal = this.d.goal || 0; this.d.best = this.d.best || 0; this.n = 0; },
      now() { const g = this.list[this.d.goal % this.list.length], x = 1 + Math.floor(this.d.goal / this.list.length); return { key: g[0], need: g[1] * x, s: g[2].replace('#', g[1] * x) }; },
      begin() { this.n = 0; FX.tell('Goal: ' + this.now().s); },
      hit(key, n = 1) { const g = this.now(); if (g.key !== key) return; this.n += n; if (this.n < g.need) return; this.d.goal++; this.n = 0; api.add(15); api.sfx('win'); FX.tell('Goal done! +15'); FX.confetti(api.W / 2, 110, 24); K.save(this.id, this.d); FX.tell('Next: ' + this.now().s); },
      best(v) { if (v > this.d.best) { this.d.best = v; K.save(this.id, this.d); } }
    };

    const SKIES = [
      { name: 'Sunset Roofs', sky: ['#ff6b52', '#ffd27d'], far: '#f08c65', near: '#cf5352', sun: '#fff3bf' },
      { name: 'Twilight Towers', sky: ['#5f3dc4', '#f06595'], far: '#7048e8', near: '#48289c', sun: '#ffe8cc' },
      { name: 'Starlight City', sky: ['#141842', '#36327c'], far: '#282c6c', near: '#1b1d4e', sun: '#fff9db' }
    ];
    let X = 80, FLOOR = 470, y, v, jumps, sq, things, trail, dist, nextAt, passed, coins, magnet, spin, k = 1, t, zone;
    const measure = () => { X = Math.max(84, Math.min(220, api.W * .2)); FLOOR = api.H - 88; };

    const doJump = () => {
      if (jumps > 1) return;
      v = (jumps ? 650 : 765) * k;
      jumps++; sq = -.85;
      if (jumps > 1) {
        spin = 1; api.sfx('flip');
        FX.ring(X, FLOOR - y - 16, '#ffffff', 42);
        FX.burst(X, FLOOR - y - 10, '#aee8ff', 10, 140);
      } else {
        api.sfx('tap');
        FX.burst(X, FLOOR, '#ffd9a8', 6, 95);
      }
    };

    return {
      get S() { return { X, FLOOR, y, v, jumps, things, passed, coins, doJump }; },
      start() {
        measure();
        y = 0; v = 0; jumps = 0; sq = 0; things = []; trail = [];
        dist = 0; nextAt = 210; passed = 0; coins = 0; magnet = 0; spin = 0; k = .68; t = 0; zone = 0;
        FX.reset();
        goals.open('dash-hop', [['crate', 8, 'clear # crates'], ['coin', 6, 'collect # coins'], ['spring', 2, 'bounce on # springs']]);
        goals.begin();
      },
      tap() { doJump(); },
      key(ch) { if (ch === ' ' || ch === 'ArrowUp' || ch === 'w' || ch === 'W') doJump(); },
      step(dt) {
        measure(); t += dt; FX.step(dt);
        const speed = Math.min(560, 215 + passed * 5.2);
        k = Math.max(.68, Math.min(1, speed / 360));
        dist += speed * dt;
        spin = Math.max(0, spin - dt * 2.4);
        magnet = Math.max(0, magnet - dt);
        sq += -sq * Math.min(1, dt * 11);

        if (jumps || y > 0) {
          v -= 2200 * k * k * dt;
          y += v * dt;
          if (y <= 0) { y = 0; v = 0; jumps = 0; sq = .65; }
        }
        if (Math.random() < dt * 24) trail.push({ x: X - 14, y: FLOOR - y - 22 + K.r(-6, 6), t: 0 });
        for (const tr of trail) { tr.t += dt; tr.x -= speed * .65 * dt; }
        trail = trail.filter(tr => tr.t < .32);

        if (dist > nextAt) {
          const sx = api.W + 60;
          const makeSpring = passed >= 2 && Math.random() < .24;
          if (makeSpring) {
            const h = 58 + Math.random() * 24;
            things.push({ kind: 'spring', x: sx - 56, w: 32, h: 16, b: 0 });
            things.push({ kind: 'crate', x: sx + 30, w: 68, h, n: 2 });
            for (let i = 0; i < 3; i++) things.push({ kind: 'coin', x: sx - 10 + i * 34, y: 122 + (i === 1 ? 26 : 0) });
          } else {
            const n = Math.random() < Math.min(.45, Math.max(0, passed - 8) * .025) ? 2 : 1;
            const h = n > 1 ? 36 : 30 + Math.random() * Math.min(38, 8 + passed * 2);
            things.push({ kind: 'crate', x: sx, w: n * 34, h, n });
            // Coin arc above crate!
            if (Math.random() < .75) {
              for (let i = -1; i <= 1; i++) {
                things.push({ kind: 'coin', x: sx + n * 17 + i * 28, y: h + 64 + (i === 0 ? 18 : 0) });
              }
            } else if (passed > 3 && Math.random() < .35) {
              things.push({ kind: 'mag', x: sx + n * 17, y: h + 74 });
            }
          }
          nextAt = dist + speed * (1 + Math.max(0, .48 - passed * .02) + Math.random() * .68);
        }

        for (const o of things) {
          o.x -= speed * dt;
          if (o.kind === 'coin') {
            if (magnet > 0) {
              const dx = X - o.x, dy = ( y + 26) - o.y, d = Math.hypot(dx, dy);
              if (d < 190) { o.x += dx * dt * 8; o.y += dy * dt * 8; }
            }
            if (!o.got && Math.abs(o.x - X) < 30 && Math.abs(o.y - y - 24) < 36) {
              o.got = true; coins++; api.add(2); api.sfx('good'); goals.hit('coin');
              FX.burst(o.x, FLOOR - o.y, '#ffd43b', 8, 130);
            }
          } else if (o.kind === 'mag') {
            if (!o.got && Math.abs(o.x - X) < 32 && Math.abs(o.y - y - 24) < 38) {
              o.got = true; magnet = 7; api.add(5); api.sfx('perfect');
              FX.ring(o.x, FLOOR - o.y, '#ff8fb8', 52);
              FX.say(X, FLOOR - y - 54, 'Coin Magnet!', '#ff99c8', 21);
            }
          } else if (o.kind === 'spring') {
            o.b = Math.max(0, o.b - dt * 4);
            if (Math.abs(o.x + 16 - X) < 26 && y < 22 && v <= 60) {
              v = 930 * k; jumps = 1; o.b = 1; spin = 1; sq = -1;
              api.sfx('perfect'); goals.hit('spring');
              FX.ring(o.x + 16, FLOOR - 10, '#ff8fb8', 48);
              FX.say(o.x + 16, FLOOR - 36, 'Boing!', '#ffe066', 21);
            }
          } else {
            if (o.x < X + 13 && o.x + o.w > X - 13 && y < o.h - 5) {
              api.sfx('bad');
              api.over('You cleared ' + passed + (passed === 1 ? ' crate' : ' crates') + ' and grabbed ' + coins + (coins === 1 ? ' coin.' : ' coins.'));
              return;
            }
            if (!o.done && o.x + o.w < X - 14) {
              o.done = true; passed++; api.add(1); goals.hit('crate'); goals.best(passed);
              const nz = Math.floor(passed / 12);
              if (nz > zone && nz < SKIES.length) {
                zone = nz;
                FX.shout(SKIES[zone].name + '!', '#ffe066', 1.3);
              }
            }
          }
        }
        things = things.filter(o => o.x > -100 && !o.got);
      },
      draw(c) {
        measure();
        const W = api.W, H = api.H, P = SKIES[zone % SKIES.length];
        c.fillStyle = grad(c, 0, 0, 0, FLOOR, P.sky[0], P.sky[1]); c.fillRect(0, 0, W, H);
        if (zone === 2) {
          for (let i = 0; i < 36; i++) disc(c, (i * 97) % W, (i * 43) % (FLOOR - 120), 1.4, 'rgba(255,255,255,.75)');
        }
        glow(c, W * .74, FLOOR - 165, 110, P.sun, .45);
        disc(c, W * .74, FLOOR - 165, 54, P.sun);

        // Two parallax rooftop layers with glowing windows
        for (const [col, f, step, base, winA] of [[P.far, .16, 94, 152, .18], [P.near, .36, 122, 86, .32]]) {
          const n = Math.ceil(W / step) + 2, span = n * step;
          for (let i = 0; i < n; i++) {
            const idx = Math.floor((dist * f + i * step) / span) * n + i;
            const h = base + (Math.abs(idx * 53) % 72), a0 = ((i * step - dist * f) % span + span) % span - step;
            box(c, a0, FLOOR - h, step - 14, h + 10, 6, col);
            box(c, a0 + 14, FLOOR - h - 14, 18, 16, 3, col);
            c.fillStyle = 'rgba(255,235,150,' + winA + ')';
            for (let wy = FLOOR - h + 16; wy < FLOOR - 18; wy += 22) {
              for (let wx = a0 + 12; wx < a0 + step - 28; wx += 20) c.fillRect(wx, wy, 9, 12);
            }
          }
        }

        // Rooftop track
        c.fillStyle = '#1b122f'; c.fillRect(0, FLOOR, W, H - FLOOR);
        c.fillStyle = grad(c, 0, FLOOR, 0, FLOOR + 12, '#ff4d6d', '#c9184a'); c.fillRect(0, FLOOR, W, 11);
        for (let a0 = -(dist % 90); a0 < W; a0 += 90) box(c, a0, FLOOR + 34, 46, 9, 4, '#3a2f57');

        // Obstacles, springs, coins & magnets
        for (const o of things) {
          if (o.kind === 'coin') {
            const cy = FLOOR - o.y + Math.sin(t * 7 + o.x * .03) * 3;
            glow(c, o.x, cy, 22, '#ffd43b', .4);
            orb(c, o.x, cy, 13, '#ffc419');
            box(c, o.x - 2.5, cy - 7, 5, 14, 2.5, '#fff6cc');
          } else if (o.kind === 'mag') {
            const cy = FLOOR - o.y + Math.sin(t * 6) * 4;
            glow(c, o.x, cy, 28, '#ff8fb8', .6);
            star(c, o.x, cy, 16, '#ff5d8f', t * 3);
            star(c, o.x, cy, 9, '#fff', t * 3);
          } else if (o.kind === 'spring') {
            const comp = o.b * 6;
            box(c, o.x + 4, FLOOR - 10 + comp, 24, 10 - comp, 3, '#adb5bd');
            slab(c, o.x, FLOOR - 17 + comp, 32, 9, 4, '#ff4d6d', 2);
          } else {
            for (let i = 0; i < o.n; i++) {
              const a0 = o.x + i * 34;
              slab(c, a0, FLOOR - o.h, 32, o.h, 6, '#14b8a4', 4);
              line(c, [[a0 + 6, FLOOR - 7], [a0 + 26, FLOOR - o.h + 7]], 4.5, '#0b7266');
            }
          }
        }

        // Runner jet trail
        for (const tr of trail) {
          c.globalAlpha = (1 - tr.t / .32) * .55;
          disc(c, tr.x, tr.y, 5 * (1 - tr.t * 2), magnet > 0 ? '#ff8fb8' : '#74c0fc');
        }
        c.globalAlpha = 1;

        // Cute Blue Dash Bot
        oval(c, X, FLOOR + 5, 20 - Math.min(11, y / 15), 4.2, 'rgba(0,0,0,.32)');
        c.save();
        c.translate(X, FLOOR - y - 26);
        if (magnet > 0) glow(c, 0, 0, 44, '#ff8fb8', .45);
        c.rotate(spin * TAU);
        c.scale(1 + sq * .18, 1 - sq * .18);
        const leg = y > 2 ? 5 : Math.sin(dist / 15) * 8.5;
        line(c, [[-6, 12], [-6 + leg, 23]], 6, '#1b122f');
        line(c, [[6, 12], [6 - leg, 23]], 6, '#1b122f');
        slab(c, -17, -22, 34, 37, 11, '#2b66f6', 3);
        box(c, -6, -15, 22, 15, 7, '#fff');
        const blink = (t % 3.2) < .11 ? .2 : 1;
        oval(c, 3, -7, 2.8, 3.2 * blink, '#1b122f');
        oval(c, 11, -7, 2.8, 3.2 * blink, '#1b122f');
        line(c, [[-3, -22], [-7, -31]], 3, '#2b66f6');
        glow(c, -7, -33, 12, '#ffd43b', .65);
        orb(c, -7, -33, 4.5, '#ffd43b');
        c.restore();

        // Top Glossy 3D HUD Pills
        slab(c, 12, 7, 124, 34, 17, '#3b2860', 3);
        txt(c, 'Crates ' + passed, 74, 25, 15.5, '#fff');

        slab(c, W - 122, 7, 110, 34, 17, '#3b2860', 3);
        orb(c, W - 102, 24, 8, '#ffd43b');
        txt(c, String(coins), W - 56, 25, 16.5, '#ffe066');
        FX.draw(c);
      }
    };
  }
});
