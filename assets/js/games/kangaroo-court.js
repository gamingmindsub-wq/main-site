/* Kangaroo Court: outback basketball for kangaroos! Release at the peak of your jump for blazing Fire Shots, block rivals & pick upgrades! */
GML.register('kangaroo-court', {
  title: 'Kangaroo Court',
  hint: 'Left/right to hop, Up or Space to jump. Jump again near the peak with the ball for a Fire Shot!',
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
      burst(x, y, col, n = 14, v = 160) { for (let i = 0; i < n; i++) { const a = K.r(0, TAU), s = v * K.r(.3, 1); this.p.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 30, g: 260, r: K.r(2.5, 5.5), t: 0, all: K.r(.35, .75), col, k: 0 }); } },
      confetti(x, y, n = 38, v = 290) { for (let i = 0; i < n; i++) { const a = K.r(-2.8, -.34), s = v * K.r(.4, 1.1); this.p.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: 290, r: K.r(4, 8), t: 0, all: K.r(1, 1.8), col: K.pick(['#ffd43b', '#ff6b6b', '#4dabf7', '#69db7c', '#ffffff']), k: 1, a: K.r(0, 6), s: K.r(-9, 9) }); } },
      ring(x, y, col, r = 48) { this.p.push({ x, y, vx: 0, vy: 0, g: 0, r, t: 0, all: .42, col, k: 2 }); },
      say(x, y, s, col = '#fff', size = 21) { this.words.push({ x, y, s, col, size, t: 0 }); },
      shout(s, col = '#ffe066', time = 1.25) { this.big = { s, col, t: 0, all: time }; },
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
        for (const w of this.words) { c.globalAlpha = Math.min(1, (1.1 - w.t) * 3); const k = Math.min(1, w.t * 7); txt(c, w.s, clamp(w.x, 60, api.W - 60), w.y - w.t * 40, w.size * (k + Math.sin(k * 3.14) * .35), w.col, 'center', 'rgba(55,25,14,.85)'); }
        c.globalAlpha = 1;
        if (this.big) { const b = this.big, k = Math.min(1, b.t * 5), s = Math.min(42, api.W / 9) * (k + Math.sin(k * 3.14) * .4); c.globalAlpha = Math.min(1, (b.all - b.t) * 5); txt(c, b.s, api.W / 2, api.H * .32, s, b.col, 'center', 'rgba(55,25,14,.92)', api.W - 28); c.globalAlpha = 1; }
        if (this.news[0]) { const n = this.news[0], k = Math.min(1, n.t * 4, (2.4 - n.t) * 4), w = Math.min(api.W - 24, 330), x = api.W / 2, y = lerp(-56, 52, k); slab(c, x - w / 2, y, w, 38, 19, '#9c4221'); star(c, x - w / 2 + 21, y + 19, 10, '#ffd43b', n.t * 2); txt(c, n.s, x + 12, y + 20, 16, '#fff', 'center', null, w - 54); }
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
        c.fillStyle = 'rgba(45,22,12,' + Math.min(.78, this.t * 3) + ')'; c.fillRect(0, 0, W, H);
        txt(c, this.head, W / 2, B[0].y - 32, 28, '#ffe066', 'center', 'rgba(45,22,12,.92)', W - 24);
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

    const G = 950;
    const UPGRADES = () => [
      { id: 'jump', name: 'Springy Tail', text: 'Higher leaps to block & dunk', col: '#e8590c', icon: (c, x, y, s) => { poly(c, [[x, y - s * .75], [x - s * .55, y + s * .35], [x + s * .55, y + s * .35]], '#ffe066'); } },
      { id: 'aim', name: 'Sniper Pouch', text: 'Deadly accurate long shots', col: '#2f9e6e', icon: (c, x, y, s) => { star(c, x, y, s * .85, '#fff', t * 2); } },
      { id: 'reach', name: 'Long Paws', text: 'Wider block & rebound reach', col: '#3b82f6', icon: (c, x, y, s) => { orb(c, x, y, s * .72, '#f2762e'); } }
    ];
    let W, H, z, p, b, sc, t, note, game, floor, clock, was, trail, netRip, skill;

    const lay = () => {
      z = Math.min(1.1, (api.H - 10) / 440);
      W = Math.max(api.W / z, 420);
      z = Math.min(z, api.W / W);
      H = api.H / z;
      floor = H - (api.touch ? 112 / z : 52);
    };
    const hoop = s => ({ x: s ? 36 : W - 36, y: floor - 178 });

    const place = s => {
      lay();
      p = [0, 1].map(i => ({ s: i, x: i ? W * .66 : W * .34, y: floor, vx: 0, vy: 0, on: true, cd: 0, th: 0 }));
      b = { x: W / 2, y: floor - 228, vx: s == null ? 0 : s ? 120 : -120, vy: 0, who: null, last: null, fire: 0, a: 0 };
      trail = [];
    };

    const throwIt = (o, q) => {
      const h = hoop(o.s), dx = h.x - b.x, dy = h.y - 6 - b.y;
      const T = clamp(Math.abs(dx) / 335, .6, 1.14);
      const peak = 1 - clamp(Math.abs(o.vy) / 330, 0, 1);
      const aimHelp = !o.s ? Math.max(.35, 1 - skill.aim * .28) : 1;
      const err = ((1 - peak) * 68 + Math.abs(dx) * .018 + q) * aimHelp;
      b.who = null; b.last = o; o.cd = .48;
      b.vx = (dx + K.r(-err, err) * .45) / T;
      b.vy = dy / T - G * .8 * T / 2 + K.r(-err, err) * .3;
      const isFire = !o.s && peak > .74;
      b.fire = isFire ? 1 : 0;
      b.air = (Math.abs(dx) > W * .5 ? 3 : 2) + (isFire ? 1 : 0);
      api.sfx(isFire ? 'perfect' : 'flip');
      if (isFire) {
        FX.ring(o.x * z, (o.y - 70) * z, '#ffd43b', 46);
        FX.say(o.x * z, (o.y - 95) * z, 'Fire Shot!', '#ffe066', 21);
        goals.hit('fire');
      }
    };

    return {
      get S() { return { p, b, W, floor, hoop, throwIt }; },
      start() {
        lay();
        t = 0; game = 0; sc = [0, 0]; clock = 60; note = null; was = false;
        netRip = [0, 0]; skill = { jump: 0, aim: 0, reach: 0 };
        FX.reset(); deck.on = false;
        goals.open('kangaroo-court', [['pts', 6, 'score # points'], ['fire', 2, 'launch # Fire Shots'], ['block', 1, 'block # rival shot']]);
        place(); goals.begin();
      },
      tap(x, y) { if (deck.on) deck.tap(x, y); },
      dir(d) { if (deck.on) deck.dir(d); },
      key(k) { if (deck.on) deck.key(k); },
      step(dt) {
        const oldFloor = floor || 350;
        lay();
        if (p && Math.abs(floor - oldFloor) > .5) {
          for (const o of p) if (o.on) o.y = floor;
        }
        t += dt; FX.step(dt);
        if (deck.on) { deck.t += dt; return; }
        netRip[0] = Math.max(0, netRip[0] - dt * 3);
        netRip[1] = Math.max(0, netRip[1] - dt * 3);

        if (note && (note.t -= dt) <= 0) {
          const n = note; note = null;
          if (n.end === 'lose') return api.over('Final whistle! You won ' + game + (game === 1 ? ' match.' : ' matches.'));
          if (n.end === 'win') {
            deck.open('Match ' + (game + 1) + ' Won!', K.shuffle(UPGRADES()), q => {
              skill[q.id]++; game++; sc = [0, 0]; clock = 60; place();
            });
            return;
          }
          place(n.to);
        }
        if (note) return;

        clock -= dt;
        const c = api.pad(), upDown = c.up || api.held.has('space'), A = p[0], B = p[1];
        let mv = [(c.right ? 1 : 0) - (c.left ? 1 : 0), 0], jump = [upDown && !was, false];
        was = upDown;
        const sk = Math.min(1, .2 + game * .15);

        B.th -= dt;
        const want = b.who === B ? hoop(1).x + 125 + (1 - sk) * 85 : b.who === A ? A.x + 48 : b.x, d0 = want - B.x;
        mv[1] = Math.abs(d0) > 14 ? Math.sign(d0) * (.62 + sk * .38) : 0;
        if (B.th <= 0) {
          if (b.who === B && (Math.abs(d0) < 62 || Math.random() < .06)) { jump[1] = true; B.th = .7; }
          else if (b.who === A && !A.on && Math.abs(A.x - B.x) < 95 && Math.random() < .24 + sk * .5) { jump[1] = true; B.th = .8; }
          else if (!b.who && Math.abs(b.x - B.x) < 60 && b.y < floor - 70 && Math.random() < .3) { jump[1] = true; B.th = .6; }
          else B.th = .12;
        }

        p.forEach((o, i) => {
          o.cd = Math.max(0, o.cd - dt);
          o.vx += (mv[i] * 212 - o.vx) * Math.min(1, dt * (o.on ? 9.5 : 3.2));
          if (o.on && jump[i]) {
            o.vy = -525 - (!o.s ? skill.jump * 34 : 0);
            o.on = false; o.hold = b.who === o;
            api.sfx('tap');
            FX.burst(o.x * z, floor * z, '#e8b88a', 6, 95);
          }
          if (!o.on) o.vy += G * dt;
          o.x = clamp(o.x + o.vx * dt, 28, W - 28);
          o.y += o.vy * dt;
          if (o.y >= floor) { o.y = floor; o.vy = 0; o.on = true; }
          if (b.who === o) {
            b.x = o.x + (o.s ? -14 : 14); b.y = o.y - 74; b.fire = 0;
            // Slam Dunk if jumping right at enemy hoop!
            const eh = hoop(o.s);
            if (!o.on && Math.hypot(b.x - eh.x, b.y - eh.y) < 32) {
              b.who = null; b.x = eh.x; b.y = eh.y - 4; b.vx = 0; b.vy = 240; b.air = 3; b.fire = 1;
              FX.shake = 8; FX.say(eh.x * z, (eh.y - 30) * z, 'SLAM DUNK!', '#ffe066', 23);
              return;
            }
            if (o.hold && !o.on) {
              const go = o.s ? o.vy > K.r(-70, 60) : (jump[0] || o.vy > -28) && o.vy > -340;
              if (go) { o.hold = false; throwIt(o, o.s ? (1 - sk) * 46 : 0); }
            } else o.hold = false;
          }
        });

        // Mid-air blocks!
        if (b.who) {
          const def = b.who === A ? B : A;
          const reach = 27 + (!def.s ? skill.reach * 8 : 0);
          if (def.cd <= 0 && Math.hypot(def.x - b.x, def.y - 62 - b.y) < reach && def.y < floor - 22) {
            b.who.cd = .6; b.who = null; b.fire = 0;
            b.vx = (def.s ? -1 : 1) * 175; b.vy = -185; def.cd = .15;
            api.sfx('good'); FX.shake = 5;
            if (!def.s) {
              api.add(3); goals.hit('block');
              FX.ring(def.x * z, (def.y - 64) * z, '#ffe066', 44);
              FX.say(def.x * z, (def.y - 96) * z, 'BLOCKED! +3', '#ffe066', 22);
            }
          }
        }

        if (!b.who) {
          b.vy += G * .8 * dt;
          b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.vx * dt * .03;
          if (b.fire && Math.random() < dt * 32) trail.push({ x: b.x, y: b.y, t: 0 });
          if (b.x < 14 || b.x > W - 14) { b.x = clamp(b.x, 14, W - 14); b.vx *= -.65; }
          if (b.y > floor - 12) { b.y = floor - 12; b.vy *= -.66; b.vx *= .93; b.fire = 0; }

          for (const s of [0, 1]) {
            const h = hoop(s), f = s ? 1 : -1;
            const rimX = h.x + f * 24, dx = b.x - rimX, dy = b.y - h.y, d = Math.hypot(dx, dy) || 1;
            if (d < 14) {
              const v = (b.vx * dx + b.vy * dy) / d;
              if (v < 0) { b.vx -= 1.6 * v * dx / d; b.vy -= 1.6 * v * dy / d; api.sfx('tap'); }
            }
            if (b.vy > 0 && b.y > h.y && b.y - b.vy * dt <= h.y + 4 && Math.abs(b.x - h.x) < 25) {
              const n = b.air || 2;
              sc[s] += n; netRip[s] = 1; FX.shake = s ? 4 : 8;
              api.sfx(s ? 'bad' : 'win');
              if (!s) {
                api.add(n * 2); goals.hit('pts', n);
                FX.confetti(h.x * z, h.y * z, b.fire ? 38 : 22, 260);
              }
              FX.shout(s ? 'They Score +' + n : (b.fire ? 'FIRE SWISH! +' : 'Swish! +') + n, s ? '#ffb3b3' : '#ffe066', .95);
              note = { t: .98, to: s ? 0 : 1 };
              b.vx = 0;
            }
          }
          const grab = 42 + skill.reach * 6;
          for (const o of p) {
            if (!o.cd && Math.hypot(o.x - b.x, o.y - 44 - b.y) < (o.s ? 42 : grab)) {
              b.who = o; o.hold = false; api.sfx('tap'); break;
            }
          }
        }
        for (const tr of trail) tr.t += dt;
        trail = trail.filter(tr => tr.t < .32);

        if (clock <= 0 && !note && (sc[0] !== sc[1] || clock < -18)) {
          const w = sc[0] > sc[1];
          if (w) { api.add(20); goals.best(game + 1); }
          api.sfx(w ? 'win' : 'bad');
          FX.shout(w ? 'You Win ' + sc[0] + ' - ' + sc[1] + '!' : 'Full Time ' + sc[0] + ' - ' + sc[1], w ? '#ffe066' : '#ffb3b3', 1.8);
          note = { t: 1.85, end: w ? 'win' : 'lose' };
        }
      },
      draw(c) {
        lay();
        c.fillStyle = grad(c, 0, 0, 0, api.H, '#ee8b48', '#ffd89c'); c.fillRect(0, 0, api.W, api.H);
        c.save(); FX.jolt(c, t); c.scale(z, z);

        // Glowing Outback Sun & Uluru Mesas
        glow(c, W * .5, floor - 155, 110, '#fff2bd', .5);
        disc(c, W * .5, floor - 155, 54, '#fff4c8');
        poly(c, [[-20, floor - 36], [W * .14, floor - 122], [W * .35, floor - 126], [W * .47, floor - 36]], '#c25e38');
        poly(c, [[W * .58, floor - 36], [W * .7, floor - 90], [W * .9, floor - 94], [W * 1.05, floor - 36]], '#d47348');
        for (const x of [W * .2, W * .8]) {
          line(c, [[x, floor], [x + 4, floor - 90]], 8, '#734430');
          oval(c, x + 4, floor - 104, 46, 20, '#7c9446');
        }

        // Red-ochre outback court
        c.fillStyle = '#c47943'; c.fillRect(0, floor - 14, W, H);
        c.fillStyle = '#e09d62'; c.fillRect(0, floor + 4, W, H);
        line(c, [[W / 2, floor + 4], [W / 2, H]], 4, 'rgba(255,255,255,.8)');
        c.strokeStyle = 'rgba(255,255,255,.65)'; c.lineWidth = 3;
        c.beginPath(); c.ellipse(W / 2, floor + 16, 48, 12, 0, 0, TAU); c.stroke();

        // Hoops with rippling nets
        for (const s of [0, 1]) {
          const h = hoop(s), f = s ? -1 : 1, rip = netRip[s] * Math.sin(t * 30) * 6;
          line(c, [[h.x + f * 30, floor + 6], [h.x + f * 30, h.y - 42]], 7, '#5c3b2e');
          slab(c, h.x + f * 26 - 5, h.y - 54, 10, 64, 3, '#ffffff', 2);
          for (let i = 0; i < 4; i++) {
            line(c, [[h.x - 21 + i * 14, h.y], [h.x - 12 + i * 8 + rip, h.y + 28 - Math.abs(rip) * .4]], 2, 'rgba(255,255,255,.9)');
          }
          line(c, [[h.x - 24, h.y], [h.x + 24, h.y]], 5.5, s ? '#5b6bd6' : '#e8590c');
        }

        // Kangaroos
        for (const o of p) {
          const f = o.s ? -1 : 1, u = o.on ? 0 : 1;
          const hopY = o.y - (o.on && Math.abs(o.vx) > 28 ? Math.abs(Math.sin(t * 10 + o.s)) * 11 : 0);
          const fur = o.s ? '#8a7a99' : '#c9854d', belly = o.s ? '#d5cbe0' : '#f7d9b0';
          oval(c, o.x, floor + 6, 26 - (floor - hopY) * .06, 5.5, 'rgba(0,0,0,.22)');
          c.save(); c.translate(o.x, hopY); c.scale(f, 1);
          line(c, [[-10, -16], [-30, -7 + u * 6], [-44, -2 + u * 12]], 9, fur);
          oval(c, -4, -18, 15, 14, fur);
          line(c, [[-2, -10], [8 - u * 8, -3 + u * 3], [20 - u * 12, u * 7]], 8, fur);
          oval(c, 0, -38, 13.5, 20.5, fur);
          oval(c, 4, -34, 8, 15, belly);
          slab(c, -11, -49, 23, 19, 6, o.s ? '#5b6bd6' : '#e8590c', 2);
          txt(c, o.s ? '8' : '7', 0, -39, 13, '#fff');
          line(c, [[7, -46], [17, b.who === o ? -65 : -36]], 6, fur);
          oval(c, 6, -66, 11.5, 9, fur);
          oval(c, 15, -63, 7, 5, belly);
          disc(c, 20, -64, 2.3, '#2a1a2e');
          oval(c, -1, -82, 4.2, 12, fur, -.2);
          oval(c, 7, -83, 4.2, 12, fur, .15);
          disc(c, 8, -68, 2.2, '#2a1a2e');
          c.restore();
        }

        // Fire-Shot Comet Trail & Basketball
        for (const tr of trail) {
          c.globalAlpha = (1 - tr.t / .32) * .75;
          disc(c, tr.x, tr.y, 12 * (1 - tr.t * 2), '#ffd43b');
        }
        c.globalAlpha = 1;
        if (b.fire) glow(c, b.x, b.y, 28, '#ffd43b', .7);
        orb(c, b.x, b.y, 12, '#f76707');
        c.save(); c.translate(b.x, b.y); c.rotate(b.a || 0);
        line(c, [[-11, 0], [11, 0]], 1.8, '#69290c');
        line(c, [[0, -11], [0, 11]], 1.8, '#69290c');
        c.restore();
        c.restore();

        // Top Glossy 3D Scoreboard Pill
        slab(c, api.W / 2 - 122, 6, 244, 36, 18, '#6e3824', 4);
        disc(c, api.W / 2 - 96, 24, 6.5, '#e8590c');
        disc(c, api.W / 2 + 96, 24, 6.5, '#5b6bd6');
        txt(c, sc[0] + '    ' + Math.max(0, Math.ceil(clock)) + 's    ' + sc[1], api.W / 2, 25, 17, clock < 10 ? '#ffd0c0' : '#fff', 'center', 'rgba(35,15,8,.6)');
        slab(c, 10, 8, 86, 32, 14, '#8a482e', 3);
        txt(c, 'Game ' + (game + 1), 53, 25, 14, '#ffe8cc');

        FX.draw(c);
        if (deck.on) deck.draw(c); else api.drawPad(c);
      }
    };
  }
});
