/* Midnight Billiards: shoot glowing pool balls across a moonlit table! Hit Golden Moon Orbs to light the whole felt & pick upgrades! */
GML.register('midnight-billiards', {
  title: 'Midnight Billiards',
  hint: 'Pull back from the glowing white cue ball and release! Moving balls & Moon Orbs light up the dark table.',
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
      burst(x, y, col, n = 14, v = 160) { for (let i = 0; i < n; i++) { const a = K.r(0, TAU), s = v * K.r(.3, 1); this.p.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 20, g: 160, r: K.r(2.5, 5), t: 0, all: K.r(.35, .75), col, k: 0 }); } },
      confetti(x, y, n = 40, v = 290) { for (let i = 0; i < n; i++) { const a = K.r(-2.8, -.34), s = v * K.r(.4, 1.1); this.p.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: 260, r: K.r(4, 8), t: 0, all: K.r(1, 1.8), col: K.pick(['#ffd43b', '#4dabf7', '#ff6b6b', '#51cf66', '#b197fc', '#ffffff']), k: 1, a: K.r(0, 6), s: K.r(-9, 9) }); } },
      ring(x, y, col, r = 46) { this.p.push({ x, y, vx: 0, vy: 0, g: 0, r, t: 0, all: .42, col, k: 2 }); },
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
        for (const w of this.words) { c.globalAlpha = Math.min(1, (1.1 - w.t) * 3); const k = Math.min(1, w.t * 7); txt(c, w.s, clamp(w.x, 60, api.W - 60), w.y - w.t * 40, w.size * (k + Math.sin(k * 3.14) * .35), w.col, 'center', 'rgba(10,16,38,.88)'); }
        c.globalAlpha = 1;
        if (this.big) { const b = this.big, k = Math.min(1, b.t * 5), s = Math.min(40, api.W / 9.5) * (k + Math.sin(k * 3.14) * .4); c.globalAlpha = Math.min(1, (b.all - b.t) * 5); txt(c, b.s, api.W / 2, api.H * .44, s, b.col, 'center', 'rgba(10,16,38,.92)', api.W - 28); c.globalAlpha = 1; }
        if (this.news[0]) { const n = this.news[0], k = Math.min(1, n.t * 4, (2.4 - n.t) * 4), w = Math.min(api.W - 24, 330), x = api.W / 2, y = lerp(-56, 52, k); slab(c, x - w / 2, y, w, 38, 19, '#195c4e'); star(c, x - w / 2 + 21, y + 19, 10, '#ffd43b', n.t * 2); txt(c, n.s, x + 12, y + 20, 16, '#fff', 'center', null, w - 54); }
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
        c.fillStyle = 'rgba(10,14,36,' + Math.min(.8, this.t * 3) + ')'; c.fillRect(0, 0, W, H);
        txt(c, this.head, W / 2, B[0].y - 32, 28, '#ffe066', 'center', 'rgba(10,14,36,.92)', W - 24);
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

    const W = 560, H = 290, R = 10.5;
    const COL = ['#ffd43b', '#4dabf7', '#ff6b6b', '#9775fa', '#ff922b', '#51cf66', '#e64980', '#22b8cf'];
    const P = [[0, 0], [W / 2, -4], [W, 0], [0, H], [W / 2, H + 4], [W, H]];
    const CHALKS = () => [
      { id: 'glow', name: 'Starlight Chalk', text: 'Balls stay glowing much longer', col: '#3b82f6', icon: (c, x, y, s) => { star(c, x, y, s * .85, '#ffe066', t * 2); } },
      { id: 'shots', name: 'Spare Cue', text: '+3 extra shots on every table', col: '#2f9e6e', icon: (c, x, y, s) => { txt(c, '+3', x, y, 22, '#fff'); } },
      { id: 'pocket', name: 'Gravity Pockets', text: 'Wider pocket pull for close shots', col: '#9c36b5', icon: (c, x, y, s) => { orb(c, x, y, s * .72, '#ffd43b'); } }
    ];
    let balls, cue, moonOrbs, shots, t, drag, aim, tall, z, table, moon, moving, sunkThisShot, skill;

    const lay = () => {
      tall = api.H > api.W;
      const a = tall ? api.H - 66 : api.W, b = tall ? api.W : api.H - 66;
      z = Math.min(a / (W + 56), b / (H + 56));
    };
    const loc = (x, y) => {
      let dx = (x - api.W / 2) / z, dy = (y - (api.H + 44) / 2) / z;
      if (tall) [dx, dy] = [-dy, dx];
      return [dx + W / 2, dy + H / 2];
    };
    const scr = (x, y) => {
      let dx = (x - W / 2) * z, dy = (y - H / 2) * z;
      if (tall) [dx, dy] = [dy, -dx];
      return [api.W / 2 + dx, (api.H + 44) / 2 + dy];
    };
    const all = () => [cue, ...balls.filter(b => !b.in)];

    const rack = () => {
      balls = [];
      const n = Math.min(8, 3 + table);
      for (let i = 0; i < n; i++) {
        for (let k = 0; k < 60; k++) {
          const x = K.r(W * .42, W - 36), y = K.r(32, H - 32);
          if (balls.every(b => Math.hypot(b.x - x, b.y - y) > 35) || k === 59) {
            balls.push({ x, y, vx: 0, vy: 0, c: i, g: 1 });
            break;
          }
        }
      }
      cue = { x: W * .18, y: H / 2, vx: 0, vy: 0, g: 1, cue: true };
      moonOrbs = [{ x: W * .5, y: H * K.r(.24, .76), got: false }];
      shots = n * 2 + 4 + skill.shots * 3;
      moon = 3.6;
      FX.shout('Table ' + (table + 1), '#ffe066', 1.1);
      goals.best(table + 1);
    };

    const hit = (a, p) => {
      if (moving || shots <= 0 || deck.on) return;
      cue.vx = Math.cos(a) * p * 735;
      cue.vy = Math.sin(a) * p * 735;
      cue.g = 1;
      shots--; moving = true; sunkThisShot = 0;
      moon = Math.min(moon, .4);
      api.sfx('tap');
      FX.ring(...scr(cue.x, cue.y), '#ffffff', 30);
    };

    return {
      noSwipe: true,
      get S() { return { balls, cue, moonOrbs, moving, P, shots, W, H, hit, scr }; },
      start() {
        lay(); table = 0; t = 0; drag = null; aim = { a: 0, p: .65, on: false };
        moving = false; sunkThisShot = 0;
        skill = { glow: 0, shots: 0, pocket: 0 };
        FX.reset(); deck.on = false;
        goals.open('midnight-billiards', [['sink', 4, 'pocket # glowing balls'], ['orb', 1, 'light # Moon Lantern'], ['clear', 1, 'clear # full table']]);
        rack(); goals.begin();
      },
      tap(x, y) {
        lay(); if (deck.on) return deck.tap(x, y);
        if (!moving) { const q = loc(x, y); drag = { a: q, b: q }; }
      },
      move(x, y) { if (drag && !deck.on) drag.b = loc(x, y); },
      up() {
        if (drag && !deck.on) {
          const dx = drag.a[0] - drag.b[0], dy = drag.a[1] - drag.b[1], l = Math.hypot(dx, dy);
          if (l > 12) hit(Math.atan2(dy, dx), Math.min(1, l / 130));
        }
        drag = null;
      },
      dir(d) { if (deck.on) return deck.dir(d); aim.on = true; },
      key(k) {
        if (deck.on) return deck.key(k);
        if (k === ' ') { aim.on = true; hit(aim.a, aim.p); }
      },
      step(dt) {
        lay(); t += dt; FX.step(dt);
        if (deck.on) { deck.t += dt; return; }
        if (!moving) {
          const h = api.held;
          if (h.has('left')) { aim.a -= dt * 1.15; aim.on = true; }
          if (h.has('right')) { aim.a += dt * 1.15; aim.on = true; }
          if (h.has('up')) { aim.p = Math.min(1, aim.p + dt * .65); aim.on = true; }
          if (h.has('down')) { aim.p = Math.max(.15, aim.p - dt * .65); aim.on = true; }
        }
        moon = Math.max(0, moon - dt);
        const fade = .52 / (1 + skill.glow * .45);
        const L = all();
        for (const b of L) b.g = Math.max(b.cue ? 1 : 0, b.g - dt * fade);
        if (!moving) return;

        const pRad = 20 + skill.pocket * 2.5;
        for (let s = 0; s < 4; s++) {
          const h = dt / 4;
          for (const b of L) {
            if (b.in) continue;
            b.x += b.vx * h; b.y += b.vy * h;
            const v = Math.hypot(b.vx, b.vy);
            if (v > 0) {
              const n = Math.max(0, v - (54 + v * .41) * h);
              b.vx *= n / v; b.vy *= n / v;
            }
            if (v > 14) b.g = 1;

            // Golden Moon Orb pickup!
            for (const mo of moonOrbs) {
              if (!mo.got && Math.hypot(b.x - mo.x, b.y - mo.y) < 19) {
                mo.got = true; moon = 4.2;
                api.add(4); api.sfx('perfect'); goals.hit('orb');
                const [mx, my] = scr(mo.x, mo.y);
                FX.ring(mx, my, '#ffe066', 64);
                FX.say(mx, my - 18, 'Moonlight! +4', '#ffe066', 20);
              }
            }

            // Pockets (with slight gravity assist if upgraded)
            for (const [px, py] of P) {
              const pd = Math.hypot(b.x - px, b.y - py);
              if (!b.cue && skill.pocket > 0 && pd < 34 && pd > pRad) {
                b.vx += (px - b.x) / pd * 85 * skill.pocket * h;
                b.vy += (py - b.y) / pd * 85 * skill.pocket * h;
              }
              if (pd < pRad) {
                b.in = true; b.vx = b.vy = 0;
                const [sx, sy] = scr(px, py);
                FX.burst(sx, sy, b.cue ? '#ffffff' : COL[b.c], 16, 175);
                FX.ring(sx, sy, b.cue ? '#ff6b6b' : COL[b.c], 38);
                if (b.cue) {
                  shots = Math.max(0, shots - 1); FX.shake = 7; api.sfx('bad');
                  FX.say(sx, sy - 18, 'Scratch! -1 shot', '#ffb3b3', 20);
                } else {
                  sunkThisShot++;
                  const pts = 5 * sunkThisShot;
                  api.add(pts); shots++;
                  api.sfx(sunkThisShot > 1 ? 'perfect' : 'good');
                  FX.say(sx, sy - 18, (sunkThisShot > 1 ? 'Combo! +' : 'Sunk! +') + pts, '#ffe066', 21);
                  goals.hit('sink');
                }
              }
            }
            if (b.in) continue;
            if (b.x < R) { b.x = R; b.vx = Math.abs(b.vx) * .82; }
            if (b.x > W - R) { b.x = W - R; b.vx = -Math.abs(b.vx) * .82; }
            if (b.y < R) { b.y = R; b.vy = Math.abs(b.vy) * .82; }
            if (b.y > H - R) { b.y = H - R; b.vy = -Math.abs(b.vy) * .82; }
          }
          for (let i = 0; i < L.length; i++) {
            for (let j = i + 1; j < L.length; j++) {
              const a = L[i], b = L[j];
              if (a.in || b.in) continue;
              const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
              if (d < R * 2) {
                const nx = dx / d, ny = dy / d, o = (R * 2 - d) / 2;
                a.x -= nx * o; a.y -= ny * o; b.x += nx * o; b.y += ny * o;
                const v = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
                if (v > 0) {
                  a.vx -= v * nx * .96; a.vy -= v * ny * .96;
                  b.vx += v * nx * .96; b.vy += v * ny * .96;
                  a.g = b.g = 1;
                  if (v > 55) api.sfx('tap');
                }
              }
            }
          }
        }

        if (L.every(b => b.in || Math.hypot(b.vx, b.vy) < 4)) {
          moving = false;
          L.forEach(b => { b.vx = b.vy = 0; });
          if (cue.in) {
            cue.in = false; cue.x = W * .18; cue.y = H / 2;
            for (let k = 0; k < 20 && balls.some(b => !b.in && Math.hypot(b.x - cue.x, b.y - cue.y) < 24); k++) cue.y = K.r(24, H - 24);
          }
          if (balls.every(b => b.in)) {
            const bonus = 12 + shots * 2;
            api.add(bonus); api.sfx('win'); goals.hit('clear');
            FX.confetti(api.W / 2, api.H * .44, 44, 290);
            deck.open('Table Clear! +' + bonus, K.shuffle(CHALKS()), q => {
              skill[q.id]++; table++; rack();
            });
          } else if (shots <= 0) {
            api.sfx('bad');
            api.over('Out of shots! You cleared ' + table + (table === 1 ? ' moonlit table.' : ' moonlit tables.'));
          } else if (shots % 3 === 0) {
            moon = Math.max(moon, 2.3);
          }
        }
      },
      draw(c) {
        lay(); const aw = api.W, ah = api.H;
        c.fillStyle = grad(c, 0, 0, 0, ah, '#0c1029', '#19214d'); c.fillRect(0, 0, aw, ah);
        c.save(); FX.jolt(c, t);
        for (let i = 0; i < 42; i++) disc(c, (i * 97) % aw, (i * 61) % ah, 1.1, '#c9d2ff');
        const mv = Math.min(1, moon);

        c.save();
        c.translate(aw / 2, (ah + 44) / 2);
        if (tall) c.rotate(-Math.PI / 2);
        c.scale(z, z);
        c.translate(-W / 2, -H / 2);

        // Glossy Mahogany & Brass Pool Table
        box(c, -28, -24, W + 56, H + 54, 22, 'rgba(0,0,0,.45)');
        slab(c, -24, -24, W + 48, H + 48, 20, '#663d34', 6);
        box(c, -13, -13, W + 26, H + 26, 11, '#3d2420');
        box(c, -2, -2, W + 4, H + 4, 6, '#123d37');
        if (mv > 0) {
          c.globalAlpha = mv * .55;
          box(c, -2, -2, W + 4, H + 4, 6, '#2b8a78');
          c.globalAlpha = 1;
        }
        // Diamond rail sights
        for (let i = 1; i <= 3; i++) {
          for (const sx of [W * i / 8, W * (4 + i) / 8]) {
            disc(c, sx, -18, 2.2, '#ffd43b'); disc(c, sx, H + 18, 2.2, '#ffd43b');
          }
        }
        for (const [px, py] of P) {
          disc(c, px, py, 19, '#241816');
          disc(c, px, py, 16, '#050712');
        }

        // Golden Moon Lantern Orb on felt
        for (const mo of moonOrbs) {
          if (!mo.got) {
            glow(c, mo.x, mo.y, 38, '#ffe066', .55 + Math.sin(t * 5) * .2);
            star(c, mo.x, mo.y, 11, '#ffd43b', t * 2);
            disc(c, mo.x, mo.y, 4.5, '#fff9db');
          }
        }

        // Glowing Light Pools around active balls
        const lit = all().filter(b => b.g > .05);
        for (const b of lit) {
          glow(c, b.x, b.y, 78, b.cue ? '#ffffff' : COL[b.c], (b.cue ? .3 : .44) * b.g);
        }

        // Balls
        for (const b of all()) {
          const near = lit.reduce((m, o) => Math.max(m, o === b ? 0 : (1 - Math.hypot(o.x - b.x, o.y - b.y) / 82) * o.g), 0);
          const alpha = clamp(Math.max(b.g, mv, near, .09), 0, 1);
          c.globalAlpha = alpha;
          orb(c, b.x, b.y, R, b.cue ? '#f8f9fa' : COL[b.c]);
          if (!b.cue) disc(c, b.x, b.y, 3.8, 'rgba(255,255,255,.88)');
          c.globalAlpha = 1;
        }

        // Cue Stick & Dotted Ghost Aim Guide
        let A = null, pw = 0;
        if (drag) {
          const dx = drag.a[0] - drag.b[0], dy = drag.a[1] - drag.b[1], l = Math.hypot(dx, dy);
          if (l > 12) { A = Math.atan2(dy, dx); pw = Math.min(1, l / 130); }
        } else if (aim.on && !moving) { A = aim.a; pw = aim.p; }

        if (A != null && !moving) {
          const reach = 105 + pw * 125;
          c.setLineDash([6, 7]);
          line(c, [[cue.x + Math.cos(A) * 14, cue.y + Math.sin(A) * 14], [cue.x + Math.cos(A) * reach, cue.y + Math.sin(A) * reach]], 2.6, 'rgba(255,248,200,.88)');
          c.setLineDash([]);
          c.strokeStyle = 'rgba(255,224,102,.75)'; c.lineWidth = 2;
          c.beginPath(); c.arc(cue.x + Math.cos(A) * reach, cue.y + Math.sin(A) * reach, R, 0, TAU); c.stroke();
          const q = 16 + pw * 46;
          line(c, [[cue.x - Math.cos(A) * q, cue.y - Math.sin(A) * q], [cue.x - Math.cos(A) * (q + 165), cue.y - Math.sin(A) * (q + 165)]], 6.5, '#e8b574');
          line(c, [[cue.x - Math.cos(A) * q, cue.y - Math.sin(A) * q], [cue.x - Math.cos(A) * (q + 10), cue.y - Math.sin(A) * (q + 10)]], 6.5, '#4dabf7');
        }
        c.restore();
        c.restore();

        // Top Glossy 3D HUD & Moon Phase Indicator
        slab(c, 12, 7, 114, 34, 17, '#28326b', 3);
        txt(c, 'Table ' + (table + 1), 69, 25, 15.5, '#dfe5ff');

        slab(c, aw / 2 - 64, 7, 128, 34, 17, shots < 4 ? '#c92a2a' : '#195c4e', 3);
        txt(c, shots + ' Shots', aw / 2, 25, 16, '#fff');

        glow(c, aw - 34, 24, 28, '#fff3bf', mv * .65);
        disc(c, aw - 34, 24, 13, mv > 0 ? '#fff3bf' : '#4c5688');
        if (mv <= 0) disc(c, aw - 29, 21, 11, '#12183a');

        FX.draw(c); if (deck.on) deck.draw(c);
      }
    };
  }
});
