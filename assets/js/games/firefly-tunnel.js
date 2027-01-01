/* Firefly Tunnel: spiral through a glowing hollow tree, drink sparkling dew drops to keep your lantern bright, and dodge bark gates! */
GML.register('firefly-tunnel', {
  title: 'Firefly Tunnel',
  hint: 'Hold left or right (or use arrow keys) to spiral around the hollow tree. Drink dew drops to keep your light bright!',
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
    const star = (c, x, y, r, col, turn = 0) => poly(c, [...Array(10)].map((_, i) => { const a0 = i * Math.PI / 5 - Math.PI / 2 + turn, q = i % 2 ? r * .46 : r; return [x + Math.cos(a0) * q, y + Math.sin(a0) * q]; }), col);
    const slab = (c, x, y, w, h, r, col, deep = 4) => { box(c, x, y + deep, w, h, r, tone(col, -.35)); box(c, x, y, w, h, r, grad(c, x, y, x, y + h, tone(col, .22), col)); box(c, x + r * .5, y + 3, w - r, Math.min(h * .3, 13), 7, 'rgba(255,255,255,.2)'); };
    const txt = (c, s, x, y, size, col = '#fff', align = 'center', edge = null, max = 0) => {
      const font = q => '400 ' + q + 'px "Lilita One", "Arial Rounded MT Bold", sans-serif'; c.font = font(size);
      if (max) { const w = c.measureText(s).width; if (w > max) { size *= max / w; c.font = font(size); } }
      c.textAlign = align; c.textBaseline = 'middle'; if (edge) { c.lineJoin = 'round'; c.lineWidth = size * .24; c.strokeStyle = edge; c.strokeText(s, x, y + size * .05); } c.fillStyle = col; c.fillText(s, x, y);
    };
    const FX = {
      p: [], words: [], big: null, news: [], shake: 0,
      reset() { this.p = []; this.words = []; this.big = null; this.news = []; this.shake = 0; },
      burst(x, y, col, n = 14, v = 170) { for (let i = 0; i < n; i++) { const a0 = K.r(0, TAU), s = v * K.r(.3, 1); this.p.push({ x, y, vx: Math.cos(a0) * s, vy: Math.sin(a0) * s - 20, g: 120, r: K.r(2.5, 5.5), t: 0, all: K.r(.35, .75), col, k: 0 }); } },
      confetti(x, y, n = 34, v = 260) { for (let i = 0; i < n; i++) { const a0 = K.r(-2.8, -.34), s = v * K.r(.4, 1.1); this.p.push({ x, y, vx: Math.cos(a0) * s, vy: Math.sin(a0) * s, g: 240, r: K.r(4, 7.5), t: 0, all: K.r(1, 1.7), col: K.pick(['#ffd43b', '#74c0fc', '#69db7c', '#ff8fb8', '#ffffff']), k: 1, a: K.r(0, 6), s: K.r(-9, 9) }); } },
      ring(x, y, col, r = 54) { this.p.push({ x, y, vx: 0, vy: 0, g: 0, r, t: 0, all: .42, col, k: 2 }); },
      say(x, y, s, col = '#fff', size = 21) { this.words.push({ x, y, s, col, size, t: 0 }); },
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
        for (const w of this.words) { c.globalAlpha = Math.min(1, (1.1 - w.t) * 3); const k = Math.min(1, w.t * 7); txt(c, w.s, clamp(w.x, 60, api.W - 60), w.y - w.t * 40, w.size * (k + Math.sin(k * 3.14) * .35), w.col, 'center', 'rgba(10,22,18,.88)'); }
        c.globalAlpha = 1;
        if (this.big) { const b = this.big, k = Math.min(1, b.t * 5), s = Math.min(40, api.W / 9.5) * (k + Math.sin(k * 3.14) * .4); c.globalAlpha = Math.min(1, (b.all - b.t) * 5); txt(c, b.s, api.W / 2, api.H * .34, s, b.col, 'center', 'rgba(10,22,18,.9)', api.W - 28); c.globalAlpha = 1; }
        if (this.news[0]) { const n = this.news[0], k = Math.min(1, n.t * 4, (2.4 - n.t) * 4), w = Math.min(api.W - 24, 330), x = api.W / 2, y = lerp(-56, 52, k); slab(c, x - w / 2, y, w, 38, 19, '#2b6a4e'); star(c, x - w / 2 + 21, y + 19, 10, '#ffd43b', n.t * 2); txt(c, n.s, x + 12, y + 20, 16, '#fff', 'center', null, w - 54); }
      }
    };
    const goals = {
      open(id, list) { this.id = id; this.list = list; this.d = K.load(id, { goal: 0, best: 0 }) || {}; this.d.goal = this.d.goal || 0; this.d.best = this.d.best || 0; this.n = 0; },
      now() { const g = this.list[this.d.goal % this.list.length], x = 1 + Math.floor(this.d.goal / this.list.length); return { key: g[0], need: g[1] * x, s: g[2].replace('#', g[1] * x) }; },
      begin() { this.n = 0; FX.tell('Goal: ' + this.now().s); },
      hit(key, n = 1) { const g = this.now(); if (g.key !== key) return; this.n += n; if (this.n < g.need) return; this.d.goal++; this.n = 0; api.add(15); api.sfx('win'); FX.tell('Goal done! +15'); FX.confetti(api.W / 2, 110, 24); K.save(this.id, this.d); FX.tell('Next: ' + this.now().s); },
      best(v) { if (v > this.d.best) { this.d.best = v; K.save(this.id, this.d); } }
    };

    const N = 8, SEG = TAU / N, FAR = 34;
    const BIOMES = ['Mossy Hollow', 'Amber Cavern', 'Crystal Roots', 'Starlight Heart'];
    let a, va, z, gates, drops, spores, trail, nextAt, glowLvl, passed, time, hue, zone;

    const speed = () => Math.min(19, 8.2 + passed * .13);
    const wrap = t0 => Math.atan2(Math.sin(t0), Math.cos(t0));
    const spawn = () => {
      const n = gates.made = (gates.made || 0) + 1, shut = n < 5 ? 3 : n < 14 ? 4 : n < 30 ? 5 : 6;
      const last = gates.gap ?? Math.PI / 2, reach = Math.min(2.6, .9 + n * .05), gap = last + (Math.random() * 2 - 1) * reach;
      gates.gap = gap;
      const open = N - shut, spin = n > 14 && Math.random() < .35 ? (Math.random() < .5 ? -1 : 1) * (.25 + Math.random() * .35) : 0, at = nextAt;
      gates.push({ z: at, from: gap + open * SEG / 2, span: shut * SEG, spin, passed: false });
      if (n % 2 === 0 || n === 3) drops.push({ z: at + speed() * .48, a: gap + K.r(-.18, .18) });
      nextAt += speed() * Math.max(1.02, 1.58 - n * .012);
    };

    const flyPos = () => {
      const W = api.W, H = api.H, R = Math.hypot(W, H) * .5, D = 3.2;
      const r0 = Math.min((R * D * .9 / D) * .72, Math.min(W, H) * .39);
      return [W / 2 + Math.cos(a) * r0, H * .47 + Math.cos(z * .028) * 0 + Math.sin(a) * r0];
    };

    return {
      get S() { return { a, z, gates, drops, glowLvl, passed }; },
      start() {
        a = Math.PI / 2; va = 0; z = 0; gates = []; drops = []; trail = [];
        spores = [...Array(22)].map((_, i) => ({ z: i * 1.6, a: K.r(0, TAU), r: K.r(.25, .85) }));
        nextAt = 20; glowLvl = 1; passed = 0; time = 0; hue = 98; zone = 0;
        FX.reset();
        for (let i = 0; i < 4; i++) spawn();
        goals.open('firefly-tunnel', [['gate', 10, 'fly through # gates'], ['dew', 3, 'drink # dew drops'], ['gate', 25, 'fly through # gates']]);
        goals.begin();
      },
      step(dt) {
        time += dt; FX.step(dt);
        const v = speed(); z += v * dt;
        let turn = (api.held.has('right') ? 1 : 0) - (api.held.has('left') ? 1 : 0);
        for (const f of api.fingers.values()) turn = f.x > api.W / 2 ? 1 : -1;
        va += (-turn * 4.0 - va) * Math.min(1, dt * 14);
        a += va * dt;
        while (nextAt < z + FAR + 12) spawn();
        glowLvl = Math.max(.14, glowLvl - dt * .03);

        const [fx, fy] = flyPos();
        if (Math.random() < dt * 28) trail.push({ x: fx + K.r(-5, 5), y: fy + K.r(-5, 5), t: 0 });
        for (const tr of trail) tr.t += dt;
        trail = trail.filter(tr => tr.t < .38);

        for (const sp of spores) if (sp.z < z - 1) { sp.z = z + FAR + K.r(0, 4); sp.a = K.r(0, TAU); }

        for (const g of gates) {
          g.from += g.spin * dt;
          if (!g.passed && g.z <= z) {
            g.passed = true;
            const rel = ((a - g.from) % TAU + TAU) % TAU;
            if (rel > .1 && rel < g.span - .1) {
              api.sfx('bad');
              api.over('You flew through ' + passed + (passed === 1 ? ' gate.' : ' gates.'));
              return;
            }
            passed++; api.add(1); goals.hit('gate'); goals.best(passed);
            // Grazing near-miss bonus!
            if (rel < .28 || Math.abs(rel - g.span) < .28) {
              api.add(1); api.sfx('good');
              FX.say(fx, fy - 24, 'Close! +1', '#ffe066', 19);
            } else if (passed % 5 === 0) api.sfx('flip');
            const nz = Math.floor(passed / 12);
            if (nz > zone) {
              zone = nz;
              FX.shout(BIOMES[zone % BIOMES.length], '#9af0ff', 1.3);
            }
          }
        }
        for (const d of drops) {
          if (!d.gone && d.z <= z) {
            d.gone = true;
            if (Math.abs(wrap(a - d.a)) < .54) {
              glowLvl = Math.min(1, glowLvl + .42);
              api.add(3); api.sfx('perfect'); goals.hit('dew');
              FX.ring(fx, fy, '#9af0ff', 52);
              FX.burst(fx, fy, '#9af0ff', 14, 160);
              FX.say(fx, fy - 24, 'Dew! +3', '#9af0ff', 21);
            }
          }
        }
        gates.splice(0, gates.length, ...gates.filter(g => g.z > z - 1));
        drops = drops.filter(d => !d.gone);
        hue = 98 + Math.floor(passed / 12) * 58;
      },
      draw(c) {
        const W = api.W, H = api.H, R = Math.hypot(W, H) * .5, D = 3.2;
        const ring = q => R * D * .9 / (q + D), see = 13 + glowLvl * 21;
        const cx = q => W / 2 + Math.sin((z + q) * .035) * q * 2.5;
        const cy = q => H * .47 + Math.cos((z + q) * .028) * q * 1.6;
        const lit = q => Math.max(0, Math.min(1, 1 - q / see));
        c.fillStyle = '#09120f'; c.fillRect(0, 0, W, H);

        const wall = (q1, q2, t1, t2, col) => {
          const r1 = ring(q1), r2 = ring(q2);
          c.fillStyle = col; c.beginPath();
          c.arc(cx(q1), cy(q1), r1, t1, t2);
          c.arc(cx(q2), cy(q2), r2, t2, t1, true);
          c.closePath(); c.fill();
        };

        const step = 2, off = z % step, row0 = Math.floor(z / step), items = [];
        for (let i = Math.ceil(FAR / step); i >= -1; i--) {
          const q = i * step - off;
          if (q < -D + .6 - step) continue;
          items.push({ q, i });
        }

        for (const { q, i } of items) {
          const n = Math.max(-D + .5, q), l = lit(q + 1);
          for (let s = 0; s < N * 2; s++) {
            const k = (s + row0 + i) % 2 ? 1 : .8, m = ((s * 7 + (row0 + i) * 13) % 5) * .03;
            wall(n, q + step, s * SEG / 2, (s + 1) * SEG / 2 + .01, `hsl(${hue - 55 + m * 200} 40% ${(4 + 35 * l * l * (k + m)).toFixed(1)}%)`);
          }
          for (const sp of spores) {
            const sd = sp.z - z;
            if (sd > q && sd <= q + step) {
              const sr = ring(sd) * sp.r, sx = cx(sd) + Math.cos(sp.a) * sr, sy = cy(sd) + Math.sin(sp.a) * sr;
              c.globalAlpha = lit(sd) * .55;
              disc(c, sx, sy, Math.max(1.2, ring(sd) * .018), '#b8ff9e');
              c.globalAlpha = 1;
            }
          }
          for (const o of [...gates, ...drops].filter(o => o.z - z > q && o.z - z <= q + step).sort((x, y) => y.z - x.z)) {
            const d = o.z - z, b = .26 + .74 * lit(d), r = ring(d), X = cx(d), Y = cy(d);
            if (o.span) {
              const inner = r * .3;
              c.fillStyle = `hsl(${hue - 60} 60% ${18 * b}%)`;
              c.beginPath(); c.arc(cx(d + .7), cy(d + .7), ring(d + .7), o.from, o.from + o.span);
              c.arc(cx(d + .7), cy(d + .7), ring(d + .7) * .3, o.from + o.span, o.from, true); c.fill();
              c.fillStyle = `hsl(${hue + 235} 78% ${56 * b}%)`;
              c.beginPath(); c.arc(X, Y, r * 1.01, o.from, o.from + o.span);
              c.arc(X, Y, inner, o.from + o.span, o.from, true); c.closePath(); c.fill();
              c.strokeStyle = `hsl(${hue + 235} 92% ${82 * b}%)`; c.lineWidth = Math.max(1.2, r * .026); c.stroke();
              for (let s = .5; s < o.span / SEG; s++) {
                const t0 = o.from + s * SEG;
                disc(c, X + Math.cos(t0) * r * .66, Y + Math.sin(t0) * r * .66, r * .055, `hsl(48 96% ${68 * b}%)`);
              }
            } else {
              const x = X + Math.cos(o.a) * r * .72, y = Y + Math.sin(o.a) * r * .72;
              glow(c, x, y, r * .24, '#74e8ff', .48 * b);
              disc(c, x, y, r * .09, '#9af0ff');
              disc(c, x - r * .026, y - r * .03, r * .028, '#fff');
            }
          }
        }

        // Stardust trail & Firefly character
        for (const tr of trail) {
          c.globalAlpha = (1 - tr.t / .38) * .65;
          disc(c, tr.x, tr.y, 4 * (1 - tr.t * 2), '#ffe95c');
        }
        c.globalAlpha = 1;

        const r = Math.min(ring(0) * .72, Math.min(W, H) * .39), x = cx(0) + Math.cos(a) * r, y = cy(0) + Math.sin(a) * r;
        const u = Math.min(W, H) / 400, f = Math.sin(time * 48) * .5;
        glow(c, x, y, 110 * u * (.48 + glowLvl), '#ffe875', .72);
        c.save(); c.translate(x, y); c.rotate(a - Math.PI / 2 - va * .12); c.scale(u, u);
        for (const s of [-1, 1]) oval(c, s * 15, -8, 15, 7, 'rgba(225,250,255,.78)', s * (-.5 + f));
        disc(c, 0, -9, 9.5, '#3b2b45');
        disc(c, -3.5, -11, 2.2, '#fff'); disc(c, 3.5, -11, 2.2, '#fff');
        oval(c, 0, 7, 9.5, 12.5, '#ffe95c');
        box(c, -8, 3, 16, 3.2, 1.5, '#f59f00'); box(c, -6.5, 9, 13, 3.2, 1.5, '#f59f00');
        c.strokeStyle = '#3b2b45'; c.lineWidth = 2.2;
        c.beginPath(); c.moveTo(-3, -16); c.lineTo(-8, -25); c.moveTo(3, -16); c.lineTo(8, -25); c.stroke();
        disc(c, -8, -25, 2, '#ffe95c'); disc(c, 8, -25, 2, '#ffe95c');
        c.restore();

        // Top Glossy 3D Lantern Meter & Gate Counter
        slab(c, 12, 7, 174, 34, 17, '#224438', 3);
        star(c, 30, 24, 9, glowLvl < .3 ? '#ff7a59' : '#ffe95c', time * 2);
        box(c, 46, 18, 86, 12, 6, 'rgba(0,0,0,.42)');
        box(c, 46, 18, Math.max(10, 86 * glowLvl), 12, 6, glowLvl < .3 ? '#ff6b6b' : '#ffe95c');
        txt(c, 'Light', 156, 25, 13, '#d8f5e5');

        slab(c, W - 118, 7, 106, 34, 17, '#2b5848', 3);
        txt(c, 'Gate ' + passed, W - 65, 25, 15.5, '#fff');

        FX.draw(c);
      }
    };
  }
});
