/* Moon Bowl Speedway: race a lunar buggy inside a giant crater! Hold to dive inward, release to drift out, hit turbo arcs & upgrade! */
GML.register('moon-bowl-speedway', {
  title: 'Moon Bowl Speedway',
  hint: 'Hold the screen or Space/Up to pull inward; release to drift out. Hit blue turbo arcs, grab stars & dodge crater rocks!',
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
    const star = (c, x, y, r, col, turn = 0) => poly(c, [...Array(10)].map((_, i) => { const a0 = i * Math.PI / 5 - Math.PI / 2 + turn, q = i % 2 ? r * .46 : r; return [x + Math.cos(a0) * q, y + Math.sin(a0) * q]; }), col);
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
      burst(x, y, col, n = 14, v = 160) { for (let i = 0; i < n; i++) { const a0 = K.r(0, TAU), s = v * K.r(.3, 1); this.p.push({ x, y, vx: Math.cos(a0) * s, vy: Math.sin(a0) * s - 20, g: 120, r: K.r(2.5, 5), t: 0, all: K.r(.35, .75), col, k: 0 }); } },
      confetti(x, y, n = 36, v = 270) { for (let i = 0; i < n; i++) { const a0 = K.r(-2.8, -.34), s = v * K.r(.4, 1.1); this.p.push({ x, y, vx: Math.cos(a0) * s, vy: Math.sin(a0) * s, g: 240, r: K.r(4, 8), t: 0, all: K.r(1, 1.8), col: K.pick(['#ffd43b', '#ff7a3d', '#74c0fc', '#b197fc', '#ffffff']), k: 1, a: K.r(0, 6), s: K.r(-9, 9) }); } },
      ring(x, y, col, r = 48) { this.p.push({ x, y, vx: 0, vy: 0, g: 0, r, t: 0, all: .42, col, k: 2 }); },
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
        for (const w of this.words) { c.globalAlpha = Math.min(1, (1.1 - w.t) * 3); const k = Math.min(1, w.t * 7); txt(c, w.s, clamp(w.x, 60, api.W - 60), w.y - w.t * 40, w.size * (k + Math.sin(k * 3.14) * .35), w.col, 'center', 'rgba(12,16,46,.88)'); }
        c.globalAlpha = 1;
        if (this.big) { const b = this.big, k = Math.min(1, b.t * 5), s = Math.min(40, api.W / 9.5) * (k + Math.sin(k * 3.14) * .4); c.globalAlpha = Math.min(1, (b.all - b.t) * 5); txt(c, b.s, api.W / 2, api.H * .32, s, b.col, 'center', 'rgba(12,16,46,.92)', api.W - 28); c.globalAlpha = 1; }
        if (this.news[0]) { const n = this.news[0], k = Math.min(1, n.t * 4, (2.4 - n.t) * 4), w = Math.min(api.W - 24, 330), x = api.W / 2, y = lerp(-56, 52, k); slab(c, x - w / 2, y, w, 38, 19, '#4c3f91'); star(c, x - w / 2 + 21, y + 19, 10, '#ffd43b', n.t * 2); txt(c, n.s, x + 12, y + 20, 16, '#fff', 'center', null, w - 54); }
      }
    };
    const goals = {
      open(id, list) { this.id = id; this.list = list; this.d = K.load(id, { goal: 0, best: 0 }) || {}; this.d.goal = this.d.goal || 0; this.d.best = this.d.best || 0; this.n = 0; },
      now() { const g = this.list[this.d.goal % this.list.length], x = 1 + Math.floor(this.d.goal / this.list.length); return { key: g[0], need: g[1] * x, s: g[2].replace('#', g[1] * x) }; },
      begin() { this.n = 0; FX.tell('Goal: ' + this.now().s); },
      hit(key, n = 1) { const g = this.now(); if (g.key !== key) return; this.n += n; if (this.n < g.need) return; this.d.goal++; this.n = 0; api.add(20); api.sfx('win'); FX.tell('Goal done! +20'); FX.confetti(api.W / 2, 110, 24); K.save(this.id, this.d); FX.tell('Next: ' + this.now().s); },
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
        c.fillStyle = 'rgba(10,12,38,' + Math.min(.8, this.t * 3) + ')'; c.fillRect(0, 0, W, H);
        txt(c, this.head, W / 2, B[0].y - 32, 28, '#ffe066', 'center', 'rgba(10,12,38,.92)', W - 24);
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

    const UPGRADES = () => [
      { id: 'mag', name: 'Star Magnet', text: 'Pull nearby crater stars toward you', col: '#d98a3c', icon: (c, x, y, s) => { star(c, x, y, s * .85, '#ffe066', t * 2); } },
      { id: 'grip', name: 'Ion Thrusters', text: 'Snappier inward dive & control', col: '#3b82f6', icon: (c, x, y, s) => { orb(c, x, y, s * .72, '#74c0fc'); } },
      { id: 'hull', name: 'Titanium Rollcage', text: 'Restore +1 heart & longer shield', col: '#2f9e6e', icon: (c, x, y, s) => { txt(c, '\u2665', x, y + 2, 28, '#ff6b8b'); } }
    ];
    let a, r, vr, rocks, stars, pads, t, hearts, safe, turbo, lap, rival, trail, skill, down;

    const geom = () => {
      const W = api.W, H = api.H, R = Math.min(W * .46, H * .42), sq = W > H ? .85 : .95;
      return { W, H, R, sq, X: (g, q) => W / 2 + Math.cos(g) * q * R, Y: (g, q) => H * .54 + Math.sin(g) * q * R * sq };
    };
    const place = n => {
      const g = a + K.r(1.3, 5.6), q = K.r(.44, .93);
      if (rocks.concat(stars).some(o => Math.abs(K.turn(o.a, g)) < .32 && Math.abs(o.r - q) < .2)) return n > 20 ? null : place(n + 1);
      return { a: g, r: q, s: K.r(.82, 1.28) };
    };
    const speed = () => Math.min(2.15, .98 + lap * .055) * (turbo > 0 ? 1.38 : 1);

    return {
      get S() { return { a, r, vr, rocks, stars, pads, rival, lap, geom }; },
      start() {
        a = 0; r = .7; vr = 0; rocks = []; stars = []; t = 0; hearts = 3; safe = 0; turbo = 0; lap = 0; down = false;
        trail = []; rival = { a: 1.35, r: .78, w: 0 };
        pads = [{ a: 2.1, r: .64, cd: 0 }, { a: 4.8, r: .74, cd: 0 }];
        skill = { mag: 0, grip: 0, hull: 0 };
        FX.reset(); deck.on = false;
        for (let i = 0; i < 2; i++) { const o = place(0); if (o) rocks.push(o); }
        for (let i = 0; i < 4; i++) { const o = place(0); if (o) stars.push(o); }
        goals.open('moon-bowl-speedway', [['lap', 2, 'complete # laps'], ['star', 6, 'collect # crater stars'], ['turbo', 2, 'hit # turbo arcs']]);
        goals.begin();
      },
      tap(x, y) { if (deck.on) return deck.tap(x, y); down = true; },
      up() { down = false; },
      dir(d) { if (deck.on) deck.dir(d); },
      key(k) { if (deck.on) deck.key(k); },
      step(dt) {
        t += dt; FX.step(dt);
        if (deck.on) { deck.t += dt; down = false; return; }
        safe = Math.max(0, safe - dt);
        turbo = Math.max(0, turbo - dt);
        for (const pd of pads) pd.cd = Math.max(0, pd.cd - dt);

        const G = geom();
        const pull = down || api.fingers.size > 0 || api.held.has('space') || api.held.has('up');
        const oldLap = Math.floor(a / TAU);
        const pullAcc = 1.55 + skill.grip * .28;
        vr += ((pull ? -pullAcc : 1.18) - vr * 1.45) * dt;
        r += vr * dt;
        a += speed() * (1.25 - r * .3) * dt;
        if (r < .36) { r = .36; vr = Math.max(0, vr); }

        const px = G.X(a, r), py = G.Y(a, r);
        const hurt = () => {
          if (safe > 0 || turbo > 0) return;
          hearts--; safe = 1.6 + skill.hull * .35; FX.shake = 8; api.sfx('bad');
          FX.ring(px, py, '#ff6b6b', 48);
          if (!hearts) api.over('You raced ' + lap + (lap === 1 ? ' lap' : ' laps') + ' around the Moon Bowl.');
        };

        if (r > 1) { r = .96; vr = -.78; hurt(); if (!hearts) return; }

        if (Math.floor(a / TAU) > oldLap) {
          lap++; api.add(10); api.sfx('win');
          goals.hit('lap'); goals.best(lap);
          FX.confetti(G.X(0, .68), G.Y(0, .68), 26, 230);
          FX.shout('Lap ' + (lap + 1) + '! +10', '#ffe066', 1.1);
          const o = rocks.length < 11 && place(0);
          if (o) rocks.push(o);
          rocks.forEach(q => { if (Math.random() < .25) { const n = place(0); if (n) Object.assign(q, n); } });
          if (lap % 3 === 0) {
            deck.open('Lap ' + lap + ' Pit Stop!', K.shuffle(UPGRADES()), q => {
              skill[q.id]++;
              if (q.id === 'hull') hearts = Math.min(4, hearts + 1);
            });
            return;
          }
        }

        const near = o => Math.hypot(K.turn(o.a, a) * r, o.r - r);

        // Turbo Boost Pads!
        for (const pd of pads) {
          if (pd.cd <= 0 && near(pd) < .095) {
            pd.cd = 2.5;
            turbo = 2.2 + skill.hull * .3;
            api.add(4); api.sfx('perfect'); goals.hit('turbo');
            FX.ring(px, py, '#4dabf7', 56);
            FX.say(px, py - 24, 'TURBO! +4', '#74c0fc', 21);
          }
        }

        for (const o of rocks) {
          const d = near(o), hitR = .06 * o.s + .03;
          if (d < hitR) {
            if (turbo > 0) {
              const rx = G.X(o.a, o.r), ry = G.Y(o.a, o.r);
              FX.burst(rx, ry, '#ffd43b', 14, 180);
              FX.say(rx, ry - 18, 'Smash! +3', '#ffe066', 20);
              api.add(3); api.sfx('good');
              const n = place(0); if (n) Object.assign(o, n); else o.a += 2.5;
            } else {
              hurt(); if (!hearts) return;
            }
          }
        }

        for (const o of stars) {
          const d = near(o);
          if (skill.mag > 0 && d < .22 + skill.mag * .06) {
            o.a += K.turn(o.a, a) * dt * 5;
            o.r += (r - o.r) * dt * 5;
          }
          if (near(o) < .105) {
            const sx = G.X(o.a, o.r), sy = G.Y(o.a, o.r);
            api.add(3); api.sfx('good'); goals.hit('star');
            FX.burst(sx, sy, '#ffd43b', 12, 150);
            FX.say(sx, sy - 16, '+3 \u2605', '#ffe066', 19);
            const n = place(0); if (n) Object.assign(o, n); else o.a += 2.2;
          }
        }

        rival.a += (Math.min(2.1, .95 + lap * .055) * .93) * dt;
        rival.w += dt;
        rival.r = .68 + .2 * Math.sin(rival.w * .9);
        if (near(rival) < .076) {
          rival.a += .18;
          vr += rival.r > r ? -.38 : .38;
          api.sfx('tap');
          FX.ring(px, py, '#e599f7', 38);
        }

        trail.push({ a, r, t: 0, fire: turbo > 0 });
        trail.forEach(p => { p.t += dt * 2.2; });
        trail = trail.filter(p => p.t < 1);
      },
      draw(c) {
        const G = geom(), { W, H, R, sq, X, Y } = G;
        c.fillStyle = grad(c, 0, 0, 0, H, '#0a0d29', '#191d4a'); c.fillRect(0, 0, W, H);
        c.save(); FX.jolt(c, t);
        for (let i = 0; i < 68; i++) disc(c, (i * 137) % W, (i * 89) % H, .8 + (i % 3) * .5, '#cfd6ff');

        // Glowing Earth in space
        glow(c, W * .13, H * .17, 52, '#4dabf7', .35);
        orb(c, W * .13, H * .17, 25, '#339af0');
        oval(c, W * .13 - 4, H * .17 + 3, 13, 7, '#51cf66', .5);

        // Terraced Moon Bowl Crater
        const cy = H * .54;
        for (const [q, f] of [[1.1, '#6f6d8c'], [1.04, '#b8b5d1'], [.99, '#9896b5'], [.79, '#8684a6'], [.59, '#747294'], [.37, '#575578'], [.29, '#3e3c5e']]) {
          oval(c, W / 2, cy, R * q, R * q * sq, f);
        }

        // Danger outer rim dashed line
        c.strokeStyle = '#ffd43b'; c.setLineDash([14, 12]); c.lineWidth = 3.2;
        c.beginPath(); c.ellipse(W / 2, cy, R, R * sq, 0, 0, TAU); c.stroke(); c.setLineDash([]);

        // Blue glowing Turbo Boost Arcs on track
        for (const pd of pads) {
          c.save();
          c.globalAlpha = pd.cd > 0 ? .28 : .85;
          c.strokeStyle = '#4dabf7'; c.lineWidth = R * .08; c.lineCap = 'round';
          c.beginPath();
          for (let k = -2; k <= 2; k++) {
            const ang = pd.a + k * .06, px = X(ang, pd.r), py = Y(ang, pd.r);
            if (k === -2) c.moveTo(px, py); else c.lineTo(px, py);
          }
          c.stroke();
          const mx = X(pd.a, pd.r), my = Y(pd.a, pd.r);
          disc(c, mx, my, R * .026, '#fff');
          c.restore();
        }

        // Checkered Start / Finish Line
        line(c, [[X(0, .37), Y(0, .37)], [X(0, .98), Y(0, .98)]], 6, '#ffffff');
        line(c, [[X(.02, .37), Y(.02, .37)], [X(.02, .98), Y(.02, .98)]], 3, '#ff4d6d');
        txt(c, 'LAP ' + (lap + 1), W / 2, cy, R * .14, '#e5e2ff', 'center', 'rgba(20,18,48,.6)');

        // Jet / Turbo Trail
        for (const p of trail) {
          disc(c, X(p.a, p.r), Y(p.a, p.r), (p.fire ? 7 : 5) * (1 - p.t), p.fire ? 'rgba(255,168,52,.78)' : 'rgba(116,225,255,.65)');
        }

        // Crater Rocks
        for (const o of rocks) {
          const x = X(o.a, o.r), y = Y(o.a, o.r), s = R * .062 * o.s;
          oval(c, x, y + s * .5, s * 1.1, s * .6, 'rgba(0,0,0,.32)');
          poly(c, [[x - s, y + s * .4], [x - s * .6, y - s * .7], [x + s * .3, y - s], [x + s, y - s * .1], [x + s * .6, y + s * .7]], '#494763');
          poly(c, [[x - s * .6, y - s * .7], [x + s * .3, y - s], [x, y]], '#747294');
        }

        // Glowing Crater Stars
        for (const o of stars) {
          const x = X(o.a, o.r), y = Y(o.a, o.r) + Math.sin(t * 5 + o.a) * 2.5;
          glow(c, x, y, 22, '#ffd43b', .55);
          star(c, x, y, 12, '#ffd43b', t * 1.8 + o.a);
          star(c, x, y, 5.5, '#fff9db', t * 1.8 + o.a);
        }

        // Lunar Buggies
        const buggy = (g, q, col, isTurbo) => {
          const bx = X(g, q), by = Y(g, q);
          if (isTurbo) glow(c, bx, by, 38, '#ff922b', .65);
          c.save(); c.translate(bx, by); c.rotate(g + Math.PI / 2);
          const s = R / 245; c.scale(s, s);
          poly(c, [[16, -6], [52, -20], [52, 20], [16, 6]], 'rgba(255,244,175,.18)');
          for (const [i, j] of [[-10, -12], [10, -12], [-10, 12], [10, 12]]) disc(c, i, j, 6.2, '#1e1c36');
          slab(c, -17, -9.5, 34, 19, 7, col, 3);
          orb(c, 3, 0, 8, '#d0ebff');
          disc(c, 17, -5.5, 2.6, '#fff3bf'); disc(c, 17, 5.5, 2.6, '#fff3bf');
          c.restore();
        };
        buggy(rival.a, rival.r, '#ae3ec9', false);
        if (!(safe > 0 && Math.floor(safe * 10) % 2)) buggy(a, r, '#ff6b35', turbo > 0);
        c.restore();

        // Top Glossy 3D HUD
        K.hearts(c, hearts, Math.max(3, hearts));
        slab(c, W - 126, 7, 114, 34, 17, '#3b3578', 3);
        txt(c, 'Lap ' + (lap + 1), W - 69, 25, 16, '#ffe066');

        FX.draw(c); if (deck.on) deck.draw(c);
      }
    };
  }
});
