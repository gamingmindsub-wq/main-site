/* Lane Rush: weave through 3-lane highway traffic, hit turbo pads, grab shield bubbles & gold coins across 3 scenic highways! */
GML.register('lane-rush', {
  title: 'Lane Rush',
  hint: 'Tap the left or right side (or press Left/Right) to switch lanes. Grab shields, turbo boosts & coins!',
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
      burst(x, y, col, n = 14, v = 160) { for (let i = 0; i < n; i++) { const a = K.r(0, TAU), s = v * K.r(.3, 1); this.p.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 20, g: 220, r: K.r(2.5, 5), t: 0, all: K.r(.35, .7), col, k: 0 }); } },
      confetti(x, y, n = 34, v = 260) { for (let i = 0; i < n; i++) { const a = K.r(-2.8, -.34), s = v * K.r(.4, 1.1); this.p.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: 240, r: K.r(4, 7.5), t: 0, all: K.r(1, 1.7), col: K.pick(['#ffd43b', '#ff4d86', '#4dabf7', '#69db7c', '#ffffff']), k: 1, a: K.r(0, 6), s: K.r(-9, 9) }); } },
      ring(x, y, col, r = 48) { this.p.push({ x, y, vx: 0, vy: 0, g: 0, r, t: 0, all: .4, col, k: 2 }); },
      say(x, y, s, col = '#fff', size = 20) { this.words.push({ x, y, s, col, size, t: 0 }); },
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
        for (const w of this.words) { c.globalAlpha = Math.min(1, (1.1 - w.t) * 3); const k = Math.min(1, w.t * 7); txt(c, w.s, clamp(w.x, 60, api.W - 60), w.y - w.t * 40, w.size * (k + Math.sin(k * 3.14) * .35), w.col, 'center', 'rgba(20,22,55,.88)'); }
        c.globalAlpha = 1;
        if (this.big) { const b = this.big, k = Math.min(1, b.t * 5), s = Math.min(42, api.W / 9) * (k + Math.sin(k * 3.14) * .4); c.globalAlpha = Math.min(1, (b.all - b.t) * 5); txt(c, b.s, api.W / 2, api.H * .34, s, b.col, 'center', 'rgba(20,22,55,.92)', api.W - 28); c.globalAlpha = 1; }
        if (this.news[0]) { const n = this.news[0], k = Math.min(1, n.t * 4, (2.4 - n.t) * 4), w = Math.min(api.W - 24, 330), x = api.W / 2, y = lerp(-56, 52, k); slab(c, x - w / 2, y, w, 38, 19, '#c92560'); star(c, x - w / 2 + 21, y + 19, 10, '#ffd43b', n.t * 2); txt(c, n.s, x + 12, y + 20, 16, '#fff', 'center', null, w - 54); }
      }
    };
    const goals = {
      open(id, list) { this.id = id; this.list = list; this.d = K.load(id, { goal: 0, best: 0 }) || {}; this.d.goal = this.d.goal || 0; this.d.best = this.d.best || 0; this.n = 0; },
      now() { const g = this.list[this.d.goal % this.list.length], x = 1 + Math.floor(this.d.goal / this.list.length); return { key: g[0], need: g[1] * x, s: g[2].replace('#', g[1] * x) }; },
      begin() { this.n = 0; FX.tell('Goal: ' + this.now().s); },
      hit(key, n = 1) { const g = this.now(); if (g.key !== key) return; this.n += n; if (this.n < g.need) return; this.d.goal++; this.n = 0; api.add(15); api.sfx('win'); FX.tell('Goal done! +15'); FX.confetti(api.W / 2, 110, 24); K.save(this.id, this.d); FX.tell('Next: ' + this.now().s); },
      best(v) { if (v > this.d.best) { this.d.best = v; K.save(this.id, this.d); } }
    };

    const LANES = [96, 180, 264];
    const PAINT = [['#3b82f6', '#1d4ed8'], ['#9775fa', '#6741d9'], ['#12b886', '#099268'], ['#ff922b', '#d9480f']];
    const BIOMES = [
      { name: 'Desert Canyon', ground: ['#ffca57', '#f0a632'], road: '#464a75', line: '#e2e6ff', curb: '#ffffff' },
      { name: 'Coastal Highway', ground: ['#69db7c', '#38d9a9'], road: '#3c496b', line: '#fff3bf', curb: '#ffe066' },
      { name: 'Neon Nightway', ground: ['#1a153a', '#2b1f5c'], road: '#25234d', line: '#66d9e8', curb: '#ff4d86' }
    ];
    let CAR_Y = 460, lane, x, rows, puffs, dist, nextAt, passed, coins, shield, turbo, lastFree, t, zone;

    const drawCar = (c, cx, cy, [main, dark], down) => {
      c.save(); c.translate(cx, cy); if (down) c.scale(1, -1);
      box(c, -20, -32, 46, 74, 13, 'rgba(15,16,45,.32)');
      box(c, -27, -26, 54, 16, 5, '#14163d'); box(c, -27, 14, 54, 16, 5, '#14163d');
      box(c, -23, -38, 46, 76, 13, grad(c, -23, -38, 23, 38, tone(main, .2), main));
      box(c, -5, -38, 10, 76, 3, 'rgba(255,255,255,.22)');
      box(c, -18, -18, 36, 44, 9, dark);
      box(c, -15, -18, 30, 13, 5, '#c8f1ff'); box(c, -13, 17, 26, 7, 3, '#c8f1ff');
      if (zone === 2) {
        poly(c, [[-18, -37], [-28, -95], [-4, -95]], 'rgba(255,248,180,.18)');
        poly(c, [[18, -37], [4, -95], [28, -95]], 'rgba(255,248,180,.18)');
      }
      box(c, -18, -37, 10, 6, 3, '#fff6b0'); box(c, 8, -37, 10, 6, 3, '#fff6b0');
      box(c, -17, 33, 9, 4, 2, '#ff4d4d'); box(c, 8, 33, 9, 4, 2, '#ff4d4d');
      c.restore();
    };

    const spawn = () => {
      const free = clamp(lastFree + Math.floor(Math.random() * 3) - 1, 0, 2);
      const both = Math.random() < Math.min(.75, Math.max(0, passed - 7) * .026);
      const others = [0, 1, 2].filter(l => l !== free);
      const cars = both ? others : [others[Math.floor(Math.random() * 2)]];
      const roll = Math.random();
      const item = roll < .44 ? { l: free, k: 'coin' } : (roll < .54 && !shield ? { l: free, k: 'shield' } : (roll < .62 && turbo <= 0 ? { l: free, k: 'turbo' } : null));
      rows.push({ y: -70, cars: cars.map(l => ({ l, p: PAINT[Math.floor(Math.random() * 4)], smashed: false })), item, passed: false });
      lastFree = free;
    };

    const go = d => {
      const n = clamp(lane + d, 0, 2);
      if (n !== lane) {
        const side = (api.W - 360) / 2;
        // Near-miss dodge check!
        const closeCar = rows.some(r => Math.abs(r.y - CAR_Y) < 115 && r.cars.some(k => k.l === lane));
        lane = n; api.sfx('flip');
        puffs.push({ x: side + x, y: CAR_Y + 34, t: 0 });
        if (closeCar) {
          api.add(2); goals.hit('dodge');
          FX.say(side + LANES[n], CAR_Y - 48, 'Close! +2', '#ffe066', 19);
        }
      }
    };

    return {
      get S() { return { lane, x, CAR_Y, rows, shield, turbo, go, LANES }; },
      start() {
        CAR_Y = api.H - 98; lane = 1; x = LANES[1];
        rows = []; puffs = []; dist = 0; nextAt = 110; passed = 0; coins = 0;
        shield = false; turbo = 0; lastFree = 1; t = 0; zone = 0;
        FX.reset();
        goals.open('lane-rush', [['car', 10, 'pass # cars'], ['coin', 5, 'collect # coins'], ['dodge', 3, 'pull # close dodges']]);
        goals.begin();
      },
      tap(px) { go(px < api.W / 2 ? -1 : 1); },
      dir(d) { if (d === 'left') go(-1); if (d === 'right') go(1); },
      key(k) { if (k === 'ArrowLeft' || k === 'a' || k === 'A') go(-1); if (k === 'ArrowRight' || k === 'd' || k === 'D') go(1); },
      step(dt) {
        CAR_Y = api.H - 98; t += dt; FX.step(dt);
        turbo = Math.max(0, turbo - dt);
        const baseSpd = Math.min(550, 178 + passed * 5.6);
        const speed = baseSpd * (turbo > 0 ? 1.55 : 1);
        dist += speed * dt;
        x += (LANES[lane] - x) * Math.min(1, dt * 18);
        const side = (api.W - 360) / 2;

        if (Math.random() < dt * (turbo > 0 ? 34 : 14)) {
          puffs.push({ x: side + x + K.r(-8, 8), y: CAR_Y + 38, t: 0, fire: turbo > 0 });
        }
        for (const pf of puffs) { pf.t += dt; pf.y += speed * .35 * dt; }
        puffs = puffs.filter(pf => pf.t < .35);

        if (dist > nextAt) {
          spawn();
          nextAt = dist + 215 + baseSpd * .12 + Math.max(0, 88 - passed * 4);
        }

        for (const r of rows) {
          r.y += speed * dt;
          if (r.item && Math.abs(r.y - CAR_Y) < 48 && Math.abs(LANES[r.item.l] - x) < 36) {
            const it = r.item; r.item = null;
            const sx = side + LANES[it.l];
            if (it.k === 'coin') {
              coins++; api.add(2); api.sfx('good'); goals.hit('coin');
              FX.burst(sx, r.y, '#ffd43b', 10, 140);
            } else if (it.k === 'shield') {
              shield = true; api.add(3); api.sfx('perfect');
              FX.ring(sx, CAR_Y, '#74c0fc', 54);
              FX.say(sx, CAR_Y - 50, 'Shield On!', '#74c0fc', 21);
            } else if (it.k === 'turbo') {
              turbo = 3.2; api.add(5); api.sfx('perfect');
              FX.ring(sx, CAR_Y, '#ff922b', 60);
              FX.shout('TURBO BOOST!', '#ffe066', 1.0);
            }
          }
          if (Math.abs(r.y - CAR_Y) < 66) {
            for (const k of r.cars) {
              if (!k.smashed && Math.abs(LANES[k.l] - x) < 39) {
                if (turbo > 0) {
                  k.smashed = true; api.add(3); api.sfx('good'); FX.shake = 5;
                  FX.burst(side + LANES[k.l], r.y, '#ffe066', 14, 190);
                  FX.say(side + LANES[k.l], r.y - 24, 'Smash! +3', '#ffe066', 20);
                } else if (shield) {
                  k.smashed = true; shield = false; FX.shake = 7; api.sfx('flip');
                  FX.ring(side + x, CAR_Y, '#74c0fc', 64);
                  FX.say(side + x, CAR_Y - 48, 'Shield Saved!', '#74c0fc', 21);
                } else {
                  api.sfx('bad');
                  api.over('You passed ' + passed + (passed === 1 ? ' row' : ' rows') + ' of traffic and collected ' + coins + (coins === 1 ? ' coin.' : ' coins.'));
                  return;
                }
              }
            }
          }
          if (!r.passed && r.y > CAR_Y + 70) {
            r.passed = true; passed++; api.add(1); goals.hit('car'); goals.best(passed);
            const nz = Math.floor(passed / 15) % BIOMES.length;
            if (nz !== zone) {
              zone = nz;
              FX.shout(BIOMES[zone].name + '!', '#ffe066', 1.25);
            }
          }
        }
        rows = rows.filter(r => r.y < api.H + 90);
      },
      draw(c) {
        const W = api.W, H = api.H, P = BIOMES[zone], side = (W - 360) / 2;
        c.fillStyle = grad(c, 0, 0, W, H, P.ground[0], P.ground[1]); c.fillRect(0, 0, W, H);
        c.save(); FX.jolt(c, t);

        // Roadside scenery (Cacti / Palms / Neon Pylons)
        const n = Math.ceil((H + 150) / 130);
        const prop = (px, py) => {
          if (zone === 0) {
            oval(c, px + 7, py + 8, 20, 10, 'rgba(0,0,0,.14)');
            box(c, px, py - 32, 14, 42, 7, '#2fae6b');
            box(c, px - 10, py - 16, 12, 18, 6, '#2fae6b');
            box(c, px + 12, py - 24, 12, 18, 6, '#2fae6b');
          } else if (zone === 1) {
            oval(c, px + 6, py + 8, 22, 11, 'rgba(0,0,0,.14)');
            box(c, px + 2, py - 26, 9, 34, 4, '#a8683c');
            for (let a0 = 0; a0 < 5; a0++) oval(c, px + 6 + Math.cos(a0 * 1.25) * 14, py - 26 + Math.sin(a0 * 1.25) * 8, 13, 5, '#2b9348', a0 * 1.25);
          } else {
            glow(c, px + 6, py - 10, 28, '#ff4d86', .45);
            box(c, px, py - 28, 12, 36, 5, '#7048e8');
            disc(c, px + 6, py - 24, 4.5, '#66d9e8');
          }
        };
        for (let k = 0; k * 105 < side + 40; k++) {
          for (let i = 0; i < n; i++) {
            const py = ((i * 130 + k * 83 + dist) % (n * 130)) - 90;
            if ((i + k) % 2) prop(side + 12 - k * 105, py); else prop(side + 334 + k * 105, py);
          }
        }

        // Highway strip
        c.save(); c.translate(side, 0);
        c.fillStyle = 'rgba(0,0,0,.22)'; c.fillRect(40, 0, 280, H);
        c.fillStyle = P.curb; c.fillRect(46, 0, 268, H);
        c.fillStyle = P.road; c.fillRect(54, 0, 252, H);
        c.fillStyle = P.line;
        for (let y = (dist % 80) - 80; y < H; y += 80) {
          box(c, 135, y, 6, 42, 3, P.line);
          box(c, 219, y, 6, 42, 3, P.line);
        }

        for (const r of rows) {
          if (r.item) {
            const ix = LANES[r.item.l];
            if (r.item.k === 'coin') {
              glow(c, ix, r.y, 26, '#ffd43b', .45);
              orb(c, ix, r.y, 17, '#ffc419');
              box(c, ix - 3.5, r.y - 9, 7, 18, 3.5, '#fff6cc');
            } else if (r.item.k === 'shield') {
              glow(c, ix, r.y, 32, '#4dabf7', .6);
              orb(c, ix, r.y, 18, '#339af0');
              txt(c, 'S', ix, r.y + 1, 18, '#fff');
            } else {
              glow(c, ix, r.y, 34, '#ff922b', .65);
              slab(c, ix - 18, r.y - 18, 36, 36, 10, '#ff6b35', 3);
              poly(c, [[ix, r.y - 10], [ix - 10, r.y + 6], [ix + 10, r.y + 6]], '#ffe066');
            }
          }
          for (const k of r.cars) if (!k.smashed) drawCar(c, LANES[k.l], r.y, k.p, true);
        }
        c.restore();

        // Exhaust & turbo flames
        for (const pf of puffs) {
          c.globalAlpha = (1 - pf.t / .35) * .65;
          disc(c, pf.x, pf.y, pf.fire ? 8 : 5, pf.fire ? '#ff922b' : '#e9ecef');
        }
        c.globalAlpha = 1;

        // Player sports car
        const px = side + x;
        if (turbo > 0) glow(c, px, CAR_Y, 64, '#ff922b', .55);
        c.save(); c.translate(px, CAR_Y); c.rotate((LANES[lane] - x) / 230); c.translate(-px, -CAR_Y);
        drawCar(c, px, CAR_Y, ['#ff4d86', '#c92560'], false);
        if (shield) {
          c.strokeStyle = '#74c0fc'; c.lineWidth = 3.5;
          c.beginPath(); c.arc(px, CAR_Y, 46 + Math.sin(t * 10) * 2, 0, TAU); c.stroke();
        }
        c.restore();
        c.restore();

        // Top Glossy 3D HUD Pills
        slab(c, 12, 7, 122, 34, 17, '#343a6e', 3);
        txt(c, 'Cars ' + passed, 73, 25, 15.5, '#fff');

        slab(c, W - 118, 7, 106, 34, 17, '#343a6e', 3);
        orb(c, W - 98, 24, 8, '#ffd43b');
        txt(c, String(coins), W - 54, 25, 16.5, '#ffe066');
        FX.draw(c);
      }
    };
  }
});
