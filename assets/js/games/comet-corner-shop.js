/* Comet Corner Shop: a cozy shop in orbit. Serve alien shoppers, catch floating stock in zero-G, and pick glossy upgrades after each day. */
GML.register('comet-corner-shop', {
  title: 'Comet Corner Shop',
  hint: 'Tap the items on the order bubble. Catch them when gravity flips off! Keys 1 to 8 also work.',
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
    const orb = (c, x, y, r, col) => { const g = c.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r); g.addColorStop(0, tone(col, .55)); g.addColorStop(.5, col); g.addColorStop(1, tone(col, -.25)); disc(c, x, y, r, g); };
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
      burst(x, y, col, n = 12, v = 150) { for (let i = 0; i < n; i++) { const a = K.r(0, TAU), s = v * K.r(.3, 1); this.p.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 30, g: 160, r: K.r(2.5, 5), t: 0, all: K.r(.35, .75), col, k: 0 }); } },
      confetti(x, y, n = 36, v = 280) { for (let i = 0; i < n; i++) { const a = K.r(-2.8, -.34), s = v * K.r(.4, 1.1); this.p.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: 270, r: K.r(4, 8), t: 0, all: K.r(1, 1.8), col: K.pick(['#ffd43b', '#ff8fb8', '#74c0fc', '#69db7c', '#b197fc', '#ffffff']), k: 1, a: K.r(0, 6), s: K.r(-9, 9) }); } },
      ring(x, y, col, r = 46) { this.p.push({ x, y, vx: 0, vy: 0, g: 0, r, t: 0, all: .4, col, k: 2 }); },
      say(x, y, s, col = '#fff', size = 21) { this.words.push({ x, y, s, col, size, t: 0 }); },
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
        for (const w of this.words) { c.globalAlpha = Math.min(1, (1.1 - w.t) * 3); const k = Math.min(1, w.t * 7); txt(c, w.s, clamp(w.x, 60, api.W - 60), w.y - w.t * 40, w.size * (k + Math.sin(k * 3.14) * .35), w.col, 'center', 'rgba(20,16,50,.85)'); }
        c.globalAlpha = 1;
        if (this.big) { const b = this.big, k = Math.min(1, b.t * 5), s = Math.min(40, api.W / 9.5) * (k + Math.sin(k * 3.14) * .4); c.globalAlpha = Math.min(1, (b.all - b.t) * 5); txt(c, b.s, api.W / 2, api.H * .38, s, b.col, 'center', 'rgba(20,16,50,.9)', api.W - 28); c.globalAlpha = 1; }
        if (this.news[0]) { const n = this.news[0], k = Math.min(1, n.t * 4, (2.4 - n.t) * 4), w = Math.min(api.W - 24, 330), x = api.W / 2, y = lerp(-56, 52, k); slab(c, x - w / 2, y, w, 38, 19, '#5b3fa8'); star(c, x - w / 2 + 21, y + 19, 10, '#ffd43b', n.t * 2); txt(c, n.s, x + 12, y + 20, 16, '#fff', 'center', null, w - 54); }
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
        c.fillStyle = 'rgba(14,12,42,' + Math.min(.78, this.t * 3) + ')'; c.fillRect(0, 0, W, H);
        txt(c, this.head, W / 2, B[0].y - 32, 28, '#ffe066', 'center', 'rgba(14,12,42,.92)', W - 24);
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

    const IT = ['Moon milk', 'Star bread', 'Comet jam', 'Ring donut', 'Red apple', 'Space soap', 'Blue tea', 'Cheese'];
    const FOLK = ['#8fd694', '#c9a2ff', '#ffb27a', '#7fd0e8', '#ff9db8'];
    const UPGRADES = () => [
      { id: 'queue', name: 'Comfy Queue', text: 'Shoppers wait longer', col: '#2f9e6e', icon: (c, x, y, s) => { disc(c, x, y, s * .75, '#fff'); line(c, [[x, y - s * .42], [x, y], [x + s * .3, y + s * .15]], 4, '#2f9e6e'); } },
      { id: 'boots', name: 'Boot Magnets', text: 'Shorter zero-G flips', col: '#3f83ee', icon: (c, x, y, s) => { orb(c, x, y, s * .7, '#7fd0e8'); star(c, x, y, s * .38, '#fff', t * 2); } },
      { id: 'labels', name: 'Shiny Labels', text: '+2 coins every order', col: '#d98a3c', icon: (c, x, y, s) => { disc(c, x, y, s * .72, '#ffd43b'); txt(c, '+2', x, y + 1, 16, '#7a4d0c'); } },
      { id: 'vip', name: 'VIP Beacon', text: 'More double-coin VIPs', col: '#8b5fd0', icon: (c, x, y, s) => { poly(c, [[x - s * .55, y + s * .3], [x - s * .4, y - s * .4], [x, y - s * .05], [x + s * .4, y - s * .4], [x + s * .55, y + s * .3]], '#ffe066'); } }
    ];
    let items, who, day, served, goal, t, grav, gt, hearts, up, coins, L, streak, comet, flying;

    const lay = () => {
      const aw = api.W, ah = api.H, wide = aw > ah * 1.1;
      const sx = wide ? aw * .38 : 10, sw = aw - sx - 10, sy = wide ? 68 : ah * .46, sh = ah - sy - 14;
      const cw = sw / 4, ch = sh / 2;
      L = { wide, sx, sy, sw, sh, cw, ch, S: Math.min(cw / 74, ch / 92, 1.48), cx: wide ? aw * .19 : aw * .3, cy: wide ? ah * .72 : ah * .38 };
    };
    const home = i => [L.sx + (i % 4 + .5) * L.cw, L.sy + (Math.floor(i / 4) + .5) * L.ch];
    const next = () => {
      const n = Math.min(4, 1 + Math.floor(K.r(0, 1.25 + day * .5)));
      const vip = day >= 1 && Math.random() < .22 + up.vip * .1;
      who = { l: K.shuffle([0, 1, 2, 3, 4, 5, 6, 7]).slice(0, n).map(k => ({ k, ok: 0 })), p: 1, sp: 1 / (Math.max(7.5, 17.5 - day * .85) + n * 2.5 + up.queue * 3.4), f: vip ? '#ffe066' : K.pick(FOLK), e: K.int(1, 3), x: -1, go: 0, joy: 0, vip };
    };
    const open = () => {
      lay(); served = 0; goal = 4 + Math.min(6, day); grav = true; gt = day ? K.r(7.5, 11) : 13;
      items = IT.map((_, i) => { const [x, y] = home(i); return { i, x, y, vx: 0, vy: 0, a: 0, h: 0, w: 0, shake: 0 }; });
      flying = []; next(); FX.shout('Day ' + (day + 1), '#ffe066', 1.1); goals.best(day + 1);
    };
    const drawItem = (c, k, x, y, s, a = 0, bg = '#4a4690') => {
      c.save(); c.translate(x, y); c.rotate(a); c.scale(s, s);
      if (k === 0) { box(c, -13, -14, 26, 36, 4, '#f8faff'); poly(c, [[-13, -13], [0, -26], [13, -13]], '#dbe6ff'); box(c, -13, -1, 26, 13, 0, '#629ef7'); disc(c, 0, 5, 5, '#fff3b0'); disc(c, 2, 4, 4, '#629ef7'); }
      else if (k === 1) { star(c, 0, 0, 24, '#d99546', 0); disc(c, 0, 0, 12.5, '#f2be72'); disc(c, -3, -3, 3.5, '#ffe3a8'); }
      else if (k === 2) { box(c, -15, -12, 30, 32, 7, '#d6336c'); box(c, -16, -20, 32, 10, 4, '#ffd43b'); box(c, -10, -2, 20, 13, 3, '#fff'); disc(c, 0, 4, 3, '#d6336c'); }
      else if (k === 3) { disc(c, 0, 0, 21, '#e0a96d'); disc(c, 0, -1.5, 19, '#ff8fc0'); disc(c, 0, 0, 7, bg); for (let i = 0; i < 8; i++) disc(c, Math.cos(i * .785) * 13.5, Math.sin(i * .785) * 13.5 - 1, 2.3, i % 2 ? '#fff' : '#ffe066'); }
      else if (k === 4) { disc(c, -6, 2, 14.5, '#e5383b'); disc(c, 7, 2, 14.5, '#d62828'); disc(c, -8, -4, 3.5, 'rgba(255,255,255,.35)'); line(c, [[0, -9], [4, -22]], 3.8, '#6b4526'); oval(c, 10, -17, 8, 4, '#59b36a', -.45); }
      else if (k === 5) { box(c, -22, -12, 44, 25, 9, '#7fe0d0'); box(c, -13, -5, 26, 10, 4, '#b8f5eb'); disc(c, 14, -17, 6.5, 'rgba(255,255,255,.55)'); disc(c, 22, -10, 3.5, 'rgba(255,255,255,.55)'); }
      else if (k === 6) { box(c, -16, -12, 30, 30, 7, '#4c6ef5'); c.strokeStyle = '#4c6ef5'; c.lineWidth = 4.5; c.beginPath(); c.arc(16, 3, 7.5, -1.4, 1.4); c.stroke(); line(c, [[-5, -17], [-2, -25]], 2.8, 'rgba(255,255,255,.85)'); line(c, [[5, -17], [8, -25]], 2.8, 'rgba(255,255,255,.85)'); }
      else { poly(c, [[-22, 14], [22, 14], [22, -2], [-22, -14]], '#ffc83d'); for (const [a0, b0, r] of [[-8, 4, 4], [8, 7, 3.2], [13, -1, 2.4]]) disc(c, a0, b0, r, '#de9716'); }
      c.restore();
    };
    const give = i => {
      if (!who || deck.on || who.go) return;
      const o = who.l.find(q => q.k === i && !q.ok);
      if (o) {
        o.ok = 1; who.joy = 1; items[i].h = 1;
        flying.push({ k: i, x: items[i].x, y: items[i].y, tx: L.cx, ty: L.cy - 68, t: 0 });
        api.sfx('good'); FX.ring(items[i].x, items[i].y, '#ffe066', 40); FX.burst(items[i].x, items[i].y, '#ffe066', 10, 130);
        if (who.l.every(q => q.ok)) {
          streak++; const p = (2 + who.l.length * 2 + Math.round(who.p * 3) + (grav ? 0 : 3) + up.labels * 2 + Math.min(6, streak > 1 ? streak : 0)) * (who.vip ? 2 : 1);
          coins += p; api.add(p); served++; who.go = 1; api.sfx('perfect'); goals.hit('serve');
          FX.confetti(L.cx, L.cy - 80, who.vip ? 34 : 18, 220);
          FX.say(L.cx, L.cy - 118, '+' + p + (who.vip ? ' VIP!' : streak > 1 ? ' x' + streak : ''), '#ffe066', 23);
        }
      } else { streak = 0; who.p -= .16; items[i].shake = 1; FX.shake = 5; api.sfx('bad'); FX.say(items[i].x, items[i].y - 30, 'Not that', '#ffb3b3', 19); }
    };

    return {
      noSwipe: true, get S() { return { items, who, shop: deck.on, L }; },
      start() {
        lay(); day = 0; hearts = 5; coins = 0; streak = 0; up = { queue: 0, boots: 0, labels: 0, vip: 0 }; t = 0;
        comet = { x: -80, y: 80, active: false, wait: 3 }; flying = []; FX.reset(); deck.on = false;
        goals.open('comet-corner-shop', [['serve', 5, 'serve # shoppers'], ['day', 1, 'finish # day'], ['serve', 15, 'serve # shoppers'], ['day', 3, 'finish # days']]);
        open(); goals.begin();
      },
      tap(x, y) { lay(); if (deck.on) return deck.tap(x, y); const o = items.reduce((a, b) => Math.hypot(a.x - x, a.y - y) < Math.hypot(b.x - x, b.y - y) ? a : b); if (Math.hypot(o.x - x, o.y - y) < Math.max(38, 44 * L.S)) give(o.i); },
      dir(d) { if (deck.on) deck.dir(d); },
      key(k) { if (deck.on) return deck.key(k); if (k >= '1' && k <= '8') give(+k - 1); },
      step(dt) {
        lay(); t += dt; FX.step(dt); if (deck.on) { deck.t += dt; return; }
        if (!comet.active) { if ((comet.wait -= dt) <= 0) { comet.active = true; comet.x = -40; comet.y = K.r(50, api.H * .32); comet.vx = K.r(190, 290); comet.vy = K.r(18, 46); } }
        else { comet.x += comet.vx * dt; comet.y += comet.vy * dt; if (comet.x > api.W + 120) { comet.active = false; comet.wait = K.r(5, 11); } }
        for (let i = flying.length - 1; i >= 0; i--) { flying[i].t += dt * 4.5; if (flying[i].t >= 1) flying.splice(i, 1); }
        gt -= dt;
        if (gt <= 0) {
          grav = !grav; api.sfx('flip'); FX.shout(grav ? 'Gravity On!' : 'Zero Gravity!', '#ffe066', 1.15);
          gt = grav ? Math.max(5, 11 - day * .5) * K.r(.85, 1.15) : Math.max(3.2, 6.2 + day * .3 - up.boots * 1.3);
          if (!grav) items.forEach(o => { const a = K.r(0, TAU), v = K.r(28, 48 + day * 4); o.vx = Math.cos(a) * v; o.vy = Math.sin(a) * v; o.w = K.r(-1.1, 1.1); });
        }
        for (const o of items) {
          o.h = Math.max(0, o.h - dt * 3); o.shake = Math.max(0, o.shake - dt * 5);
          if (grav) { const [hx, hy] = home(o.i), k = Math.min(1, dt * 8); o.x += (hx - o.x) * k; o.y += (hy - o.y) * k; o.a *= 1 - k; }
          else { o.x += o.vx * dt; o.y += o.vy * dt; o.a += o.w * dt; const m = 28 * L.S; if (o.x < L.sx + m) { o.x = L.sx + m; o.vx = Math.abs(o.vx); } if (o.x > L.sx + L.sw - m) { o.x = L.sx + L.sw - m; o.vx = -Math.abs(o.vx); } if (o.y < L.sy + m) { o.y = L.sy + m; o.vy = Math.abs(o.vy); } if (o.y > L.sy + L.sh - m) { o.y = L.sy + L.sh - m; o.vy = -Math.abs(o.vy); } }
        }
        who.joy = Math.max(0, who.joy - dt * 2.4);
        if (who.go) {
          if ((who.go += dt * 2.5) > 2) {
            if (served >= goal) { api.add(10); api.sfx('win'); goals.hit('day'); deck.open('Day ' + (day + 1) + ' Complete!', K.shuffle(UPGRADES()).slice(0, 3), q => { up[q.id]++; day++; open(); }); }
            else next();
          }
          return;
        }
        who.x = Math.min(0, who.x + dt * 3.2); who.p -= who.sp * dt;
        if (who.p <= 0) { streak = 0; hearts--; FX.shake = 7; api.sfx('bad'); if (!hearts) return api.over('The shop lost its shoppers. Day ' + (day + 1) + ', ' + coins + ' coins earned.'); FX.shout('They floated away', '#ffb3b3', 1.2); next(); }
      },
      draw(c) {
        lay(); const W = api.W, H = api.H, shelfBg = grav ? '#4a4690' : '#322f6e';
        c.fillStyle = grad(c, 0, 0, 0, H, '#10153a', '#2b2563'); c.fillRect(0, 0, W, H);
        c.save(); FX.jolt(c, t);
        for (let i = 0; i < 64; i++) { c.globalAlpha = .65 + Math.sin(t * (1.8 + i % 4) + i) * .35; disc(c, (i * 97 + t * (2 + i % 3)) % W, (i * 61) % H, 1 + (i % 3) * .5, '#dfe5ff'); } c.globalAlpha = 1;
        if (comet.active) { line(c, [[comet.x, comet.y], [comet.x - 70, comet.y - 12]], 3, grad(c, comet.x, comet.y, comet.x - 70, comet.y - 12, 'rgba(255,240,180,.95)', 'rgba(255,240,180,0)')); glow(c, comet.x, comet.y, 18, '#ffe066', .65); disc(c, comet.x, comet.y, 4, '#fff8d6'); }
        const px = W * .15, py = H * .18, pr = Math.min(44, H * .09); glow(c, px, py, pr * 2.1, '#ffbc70', .22); orb(c, px, py, pr, '#e8a35c'); oval(c, px, py, pr * 1.65, 7, 'rgba(255,220,170,.55)', -.28);
        slab(c, L.sx, L.sy, L.sw, L.sh, 18, shelfBg, 5);
        for (let r = 0; r < 2; r++) box(c, L.sx + 8, L.sy + (r + 1) * L.ch - 23, L.sw - 16, 7, 3, grav ? '#9890e8' : 'rgba(143,136,221,.3)');
        for (const o of items) { const [hx, hy] = home(o.i); if (grav) { txt(c, IT[o.i], hx, hy + L.ch / 2 - 8, Math.min(12.5, L.cw / 6.7), '#dcd7ff'); if (!api.touch) txt(c, String(o.i + 1), hx - L.cw * .36, hy - L.ch * .32, 11, 'rgba(220,215,255,.65)'); } drawItem(c, o.i, o.x + Math.sin(t * 50) * o.shake * 5, o.y - (grav ? 10 : 0), L.S * (1 + o.h * .25), o.a, shelfBg); }
        const warn = grav && gt < 2.2, gCol = !grav ? '#ffd43b' : warn ? (Math.sin(t * 22) > 0 ? '#ff7b54' : '#ffe066') : '#8ce0a8';
        slab(c, L.sx + L.sw / 2 - 68, L.sy - 27, 136, 22, 11, '#262359', 2); txt(c, !grav ? 'ZERO-G  ' + Math.ceil(gt) + 's' : warn ? 'FLIPPING!' : 'GRAVITY ON', L.sx + L.sw / 2, L.sy - 15, 11.5, gCol);
        const s = Math.min(1.22, H / 480), ax = L.cx + (who.x || 0) * 190 - (who.go ? (who.go - 1) * 260 : 0), ay = L.cy + (grav ? 0 : Math.sin(t * 2.4) * 9 - 8) - who.joy * 6;
        c.save(); c.translate(ax, ay); c.scale(s, s); oval(c, 0, 5, 40, 8, 'rgba(0,0,0,.28)');
        box(c, -30, -64, 60, 66, 24, who.vip ? '#fff5cc' : '#fff'); box(c, -12, -38, 24, 18, 5, who.f);
        if (who.vip) glow(c, 0, -80, 54, '#ffe066', .35); disc(c, 0, -80, 34, 'rgba(190,225,255,.35)'); oval(c, 0, -78, 24, 22, who.f); oval(c, -14, -95, 7, 4, 'rgba(255,255,255,.5)', -.6);
        if (who.vip) poly(c, [[-14, -102], [-9, -116], [0, -106], [9, -116], [14, -102]], '#ffd43b');
        for (let i = 0; i < who.e; i++) { const q = (i - (who.e - 1) / 2) * 14; disc(c, q, -82, 6.5, '#fff'); disc(c, q + 1, -81, 3.2, '#1c1a3a'); }
        c.strokeStyle = '#1c1a3a'; c.lineWidth = 3; c.beginPath(); who.p > .35 || who.go ? c.arc(0, -72, 7, .3, 2.84) : c.arc(0, -62, 7, 3.5, 5.9); c.stroke(); c.restore();
        K.bar(c, ax - 42, ay + 10, 84, who.p, who.p < .35 ? '#ff5a5a' : '#7be08a'); slab(c, 0, ay + 30, L.wide ? L.sx - 14 : L.cx + 92, 13, 4, '#8f88dd', 3);
        const n = who.l.length, bw = 48, cols = L.wide ? n : 2, bx = L.wide ? L.cx - n * bw / 2 : L.cx + 58 * s, by = L.wide ? L.cy - 178 * s : L.cy - 116 * s;
        if (!who.go) { box(c, bx - 5, by - 5, Math.min(n, cols) * bw + 10, Math.ceil(n / cols) * bw + 10, 14, '#fff'); who.l.forEach((o, i) => { const X = bx + (i % cols + .5) * bw, Y = by + (Math.floor(i / cols) + .5) * bw; c.globalAlpha = o.ok ? .28 : 1; drawItem(c, o.k, X, Y, .76, 0, '#fff'); c.globalAlpha = 1; if (o.ok) txt(c, '\u2713', X, Y, 26, '#2f9e6e'); }); }
        for (const f of flying) drawItem(c, f.k, f.x + (f.tx - f.x) * f.t, f.y + (f.ty - f.y) * f.t - Math.sin(f.t * Math.PI) * 38, .8 * (1 - f.t * .35), f.t * 3, shelfBg);
        c.restore();
        slab(c, W / 2 - 96, 6, 192, 34, 17, '#3a3f78', 4); txt(c, 'Day ' + (day + 1) + '   ' + served + '/' + goal, W / 2, 24, 16, '#fff', 'center', 'rgba(18,16,50,.55)');
        K.hearts(c, hearts, 5); txt(c, coins + 'c', W - 12, 24, 18, '#ffe066', 'right', 'rgba(18,16,50,.65)');
        FX.draw(c); if (deck.on) deck.draw(c);
      }
    };
  }
});
