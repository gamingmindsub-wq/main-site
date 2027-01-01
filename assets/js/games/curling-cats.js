/* Curling Cats: slide sleepy cats onto the warm braided rug. Sweep the ice ahead and pick cozy upgrades after each round. */
GML.register('curling-cats', {
  title: 'Curling Cats',
  hint: 'Pull back and release to slide a cat. Rub the screen or tap Space quickly to sweep.',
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
      burst(x, y, col, n = 12, v = 140) { for (let i = 0; i < n; i++) { const a = K.r(0, TAU), s = v * K.r(.3, 1); this.p.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, g: 180, r: K.r(2.5, 5), t: 0, all: K.r(.35, .7), col, k: 0 }); } },
      confetti(x, y, n = 38, v = 290) { for (let i = 0; i < n; i++) { const a = K.r(-2.8, -.34), s = v * K.r(.4, 1.1); this.p.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: 290, r: K.r(4, 8), t: 0, all: K.r(1, 1.8), col: K.pick(['#ffd43b', '#ff8fb8', '#74c0fc', '#69db7c', '#b197fc', '#ffffff']), k: 1, a: K.r(0, 6), s: K.r(-9, 9) }); } },
      ring(x, y, col, r = 54) { this.p.push({ x, y, vx: 0, vy: 0, g: 0, r, t: 0, all: .45, col, k: 2 }); },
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
        for (const w of this.words) { c.globalAlpha = Math.min(1, (1.1 - w.t) * 3); const k = Math.min(1, w.t * 7); txt(c, w.s, clamp(w.x, 60, api.W - 60), w.y - w.t * 40, w.size * (k + Math.sin(k * 3.14) * .35), w.col, 'center', 'rgba(42,26,38,.8)'); }
        c.globalAlpha = 1;
        if (this.big) { const b = this.big, k = Math.min(1, b.t * 5), s = Math.min(42, api.W / 9.2) * (k + Math.sin(k * 3.14) * .4); c.globalAlpha = Math.min(1, (b.all - b.t) * 5); txt(c, b.s, api.W / 2, api.H * .34, s, b.col, 'center', 'rgba(42,26,38,.88)', api.W - 28); c.globalAlpha = 1; }
        if (this.news[0]) { const n = this.news[0], k = Math.min(1, n.t * 4, (2.4 - n.t) * 4), w = Math.min(api.W - 24, 330), x = api.W / 2, y = lerp(-56, 52, k); slab(c, x - w / 2, y, w, 38, 19, '#5e3c2c'); star(c, x - w / 2 + 21, y + 19, 10, '#ffd43b', n.t * 2); txt(c, n.s, x + 12, y + 20, 16, '#fff', 'center', null, w - 54); }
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
        c.fillStyle = 'rgba(40,26,22,' + Math.min(.76, this.t * 3) + ')'; c.fillRect(0, 0, W, H);
        txt(c, this.head, W / 2, B[0].y - 32, 28, '#ffe066', 'center', 'rgba(40,26,22,.92)', W - 24);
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

    const L = 1150, R = 21, T = { x: 0, y: L - 150 };
    const FUR = [['#f2a24b', '#ffe3b8', '#c96f24'], ['#e9c496', '#fff5e6', '#a8714a'], ['#464059', '#9a95ad', '#2c273b'], ['#68738a', '#cfd6e6', '#3d4557']];
    const UPGRADES = () => [
      { id: 'broom', name: 'Power Broom', text: 'Sweeping glides further', col: '#2fb5a5', icon: (c, x, y, s) => { line(c, [[x - s * .3, y - s * .5], [x + s * .2, y + s * .3]], 5, '#ffe3b8'); box(c, x - s * .45, y + s * .2, s * .9, s * .32, 4, '#fff'); } },
      { id: 'purr', name: 'Bonus Rug', text: 'Extra points per winning cat', col: '#d96b52', icon: (c, x, y, s) => { disc(c, x, y, s * .75, '#ffe3b8'); disc(c, x, y, s * .45, '#d96b52'); disc(c, x, y, s * .2, '#ffd43b'); } },
      { id: 'heavy', name: 'Chubby Tabby', text: 'Stronger bumps on rival cats', col: '#6d5bd0', icon: (c, x, y, s) => { disc(c, x, y, s * .7, '#fff'); star(c, x, y, s * .38, '#ffd43b', t * 2); } }
    ];
    let cats, now, turn, t, drag, aim, sweep, last, down, round, z, W, cam, note, wait, left, sparkles, centerBonus, skill;

    const lay = () => { z = clamp(Math.min(api.W / 340, api.H / 520), .75, 1.35); W = Math.min(api.W / z, 400); };
    const scr = (x, y) => [api.W / 2 + x * z, api.H * .62 - (y - cam) * z];
    const addSparkles = (x, y, c, n = 4) => { for (let i = 0; i < n; i++) sparkles.push({ x: x + K.r(-14, 14), y: y + K.r(-10, 10), vx: K.r(-25, 25), vy: K.r(-30, -8), life: K.r(.25, .55), max: .55, c, r: K.r(2, 4) }); };
    const next = () => { const s = turn % 2; now = { x: 0, y: 74, vx: 0, vy: 0, s, a: 0, fi: s ? (Math.floor(turn / 2) % 2 ? 3 : 2) : (Math.floor(turn / 2) % 2 ? 1 : 0), w: K.r(-.28, .28), boop: 0, go: false }; wait = s ? .85 : 0; sweep = 0; };
    const slide = (a, p) => { if (!now || now.go || now.s) return; now.vx = Math.sin(a) * p * 490; now.vy = Math.cos(a) * p * 490; now.go = true; api.sfx('flip'); addSparkles(now.x, now.y, '#ffffff', 6); };
    const setup = () => { cats = []; turn = 0; left = 6; sparkles = []; centerBonus = false; next(); FX.shout('Round ' + (round + 1), '#ffe066', 1.1); goals.best(round + 1); };
    const sum = () => { const d = o => Math.hypot(o.x - T.x, o.y - T.y), S = cats.filter(o => d(o) < 118).sort((a, b) => d(a) - d(b)); if (!S.length) return [0, 0, null]; const s = S[0].s, n = S.findIndex(o => o.s !== s); return [s, n < 0 ? S.length : n, S[0]]; };

    return {
      noSwipe: true, get S() { return { now, cats, T, L, turn, round }; },
      start() {
        lay(); round = 0; t = 0; drag = null; down = false; aim = { a: 0, p: .78, on: false }; cam = 140; note = null; sparkles = [];
        skill = { broom: 0, purr: 0, heavy: 0 }; FX.reset(); deck.on = false;
        goals.open('curling-cats', [['round', 1, 'win # round'], ['boop', 3, 'boop # cats'], ['center', 1, 'hit # center'], ['round', 3, 'win # rounds']]);
        setup(); goals.begin();
      },
      tap(x, y) { lay(); if (deck.on) return deck.tap(x, y); down = true; last = [x, y]; if (now && !now.go && !now.s) drag = [x, y, x, y]; },
      move(x, y) { if (deck.on) return; if (drag) { drag[2] = x; drag[3] = y; } else if (last && now?.go && !now.s && (down || api.fingers.size)) { const d = Math.hypot(x - last[0], y - last[1]); if (d > 2) { sweep = Math.min(1, sweep + d / 750); if (Math.random() < .45) addSparkles(now.x, now.y + 34, '#e6f7ff', 2); } last = [x, y]; } },
      up() { down = false; if (deck.on) return; if (drag) { const dx = (drag[0] - drag[2]) / z, dy = (drag[3] - drag[1]) / z; if (dy > 14) slide(clamp(Math.atan2(dx, dy), -.38, .38), Math.min(1, dy / 132)); drag = null; } },
      dir(d) { if (deck.on) return deck.dir(d); aim.on = true; },
      key(k) { if (deck.on) return deck.key(k); if (k === ' ') { aim.on = true; if (now?.go && !now.s) { sweep = Math.min(1, sweep + .22); addSparkles(now.x, now.y + 34, '#e6f7ff', 3); } else slide(aim.a, aim.p); } },
      step(dt) {
        lay(); t += dt; FX.step(dt); if (deck.on) { deck.t += dt; return; }
        for (let i = sparkles.length - 1; i >= 0; i--) { const s = sparkles[i]; s.life -= dt; s.x += s.vx * dt; s.y += s.vy * dt; if (s.life <= 0) sparkles.splice(i, 1); }
        if (note) {
          if ((note.t -= dt) <= 0) {
            const n = note; note = null;
            if (n.end === 'lose') return api.over('Their cats took the rug. You won ' + round + (round === 1 ? ' round.' : ' rounds.'));
            if (n.end === 'win') { deck.open('Round ' + (round + 1) + ' Won!', K.shuffle(UPGRADES()).slice(0, 3), q => { skill[q.id]++; round++; setup(); }); return; }
          } else if (note.end) return;
        }
        const h = api.held;
        if (now && !now.go && !now.s) { if (h.has('left')) { aim.a -= dt * .26; aim.on = true; } if (h.has('right')) { aim.a += dt * .26; aim.on = true; } if (h.has('up')) { aim.p = Math.min(1, aim.p + dt * .38); aim.on = true; } if (h.has('down')) { aim.p = Math.max(.32, aim.p - dt * .38); aim.on = true; } aim.a = clamp(aim.a, -.38, .38); }
        sweep = Math.max(0, sweep - dt * .78);
        if (now && now.s && !now.go && (wait -= dt) <= 0) {
          const e = Math.max(.18, 2.2 - round * .3), targetCat = cats.find(o => !o.s && Math.hypot(o.x - T.x, o.y - T.y) < 75), knock = targetCat && Math.random() < .48;
          const tx = knock ? targetCat.x : T.x, D = T.y - 74, need = Math.sqrt(2 * 88 * (D + (knock ? 80 : 0))) * (1 + K.r(-.08, .08) * e);
          now.vx = need * (tx + K.r(-42, 42) * e) / D; now.vy = need; now.go = true; api.sfx('flip');
        }
        const all = now ? [...cats, now] : cats; let mv = false;
        for (const o of all) {
          o.boop = Math.max(0, o.boop - dt * 2.5); const v = Math.hypot(o.vx, o.vy);
          if (v > 0) {
            const boost = .52 + skill.broom * .12, fr = 88 * (o === now && !o.s ? Math.max(.18, 1 - sweep * boost) : 1), n = Math.max(0, v - fr * dt);
            if (n > .8) mv = true; o.vx *= n / v; o.vy *= n / v; o.vx += o.w * (n / 300) * 14 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.a += o.w * v * dt * .011;
            if (Math.abs(o.x) > W / 2 - R - 8) { o.x = Math.sign(o.x) * (W / 2 - R - 8); o.vx *= -.62; api.sfx('tap'); }
          }
        }
        for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
          const a = all[i], b = all[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1;
          if (d < R * 2) {
            const nx = dx / d, ny = dy / d, rel = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny, push = (R * 2 - d) * .5;
            a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
            if (rel > 0) {
              const bump = .92 + (!a.s && b.s || a.s && !b.s ? skill.heavy * .15 : 0);
              a.vx -= rel * nx * .9; a.vy -= rel * ny * .9; b.vx += rel * nx * bump; b.vy += rel * ny * bump;
              if (rel > 28) { a.boop = b.boop = 1; api.sfx('tap'); FX.shake = 4.5; FX.ring(...scr((a.x + b.x) / 2, (a.y + b.y) / 2), '#ffd43b', 42 * z); FX.say(...scr(b.x, b.y + 18), K.pick(['mrow!', 'boop!', 'mrrp!']), '#fff3a8', 21); if (!a.s || !b.s) goals.hit('boop'); }
            }
          }
        }
        if (now?.go && !mv) {
          if (now.y <= 330) { FX.say(...scr(now.x, now.y + 14), 'Too short!', '#ffb3b3', 21); api.sfx('bad'); }
          else if (now.y > L - 6) { FX.say(...scr(now.x, L - 30), 'Off the ice!', '#ffb3b3', 21); api.sfx('bad'); }
          else {
            cats.push(now);
            if (!now.s && !centerBonus && Math.hypot(now.x - T.x, now.y - T.y) < 26) { centerBonus = true; api.add(5); api.sfx('perfect'); FX.confetti(...scr(now.x, now.y), 24, 210); FX.say(...scr(now.x, now.y + 22), 'Purrfect! +5', '#ffe066', 23); goals.hit('center'); }
          }
          now = null; turn++;
          if (turn >= left) {
            const [s, n] = sum();
            if (n && !s) { const pts = n * (10 + skill.purr * 4); api.add(pts); api.sfx('win'); FX.confetti(api.W / 2, api.H * .4, 42, 280); FX.shout('Your Rug! +' + pts, '#ffe066', 1.8); goals.hit('round'); note = { t: 1.9, end: 'win' }; }
            else if (n) { api.sfx('bad'); FX.shout('Their cats got it', '#ffb3b3', 1.8); note = { t: 1.9, end: 'lose' }; }
            else { FX.shout('Tie! Again!', '#ffe066', 1.4); setup(); }
          } else next();
        }
        const focus = now ? now.y + (now.go ? 95 : 155) : T.y - 50; cam += (clamp(focus, api.H / z * .42, L - api.H / z * .28) - cam) * Math.min(1, dt * 4.2);
      },
      draw(c) {
        lay(); const aw = api.W, ah = api.H, Y = y => scr(0, y)[1];
        c.fillStyle = '#8b624d'; c.fillRect(0, 0, aw, ah);
        c.save(); FX.jolt(c, t);
        for (let i = 0; i < aw / 36; i++) { c.fillStyle = i % 2 ? '#966b56' : '#855d49'; c.fillRect(i * 36, 0, 36, ah); }
        const w = W * z, leftX = aw / 2 - w / 2;
        c.fillStyle = grad(c, leftX, 0, leftX + w, 0, '#c0e0f2', '#e8f6ff', '#c0e0f2'); c.fillRect(leftX, 0, w, ah);
        c.fillStyle = '#5e3c2c'; c.fillRect(leftX - 6, 0, 8, ah); c.fillRect(leftX + w - 2, 0, 8, ah);
        for (let i = 0; i < 20; i++) { const sy = Y(i * 64); if (sy < -40 || sy > ah + 40) continue; const sx = aw / 2 - w * .34 + (i * 67) % Math.max(40, w * .55); line(c, [[sx, sy], [sx + 44, sy - 14]], 2.5, 'rgba(255,255,255,.78)'); }
        line(c, [[leftX, Y(330)], [leftX + w, Y(330)]], 3.5, '#e5505a'); txt(c, 'Hog line', leftX + 44, Y(330) + 12, 11, '#c93a44'); line(c, [[leftX, Y(L)], [leftX + w, Y(L)]], 4, '#4a7a9c');
        const [tx, ty] = scr(T.x, T.y);
        glow(c, tx, ty, 138 * z, '#ffd43b', .18);
        for (let i = 0; i < 36; i++) { const ang = i * TAU / 36; line(c, [[tx + Math.cos(ang) * 116 * z, ty + Math.sin(ang) * 116 * z], [tx + Math.cos(ang) * 129 * z, ty + Math.sin(ang) * 129 * z]], 3, i % 2 ? '#ffe3b8' : '#f2c18d'); }
        for (const [r, f] of [[118, '#d96b52'], [86, '#ffe3b8'], [54, '#d96b52'], [22, '#ffd43b']]) disc(c, tx, ty, r * z, f);
        const [, , bestCat] = sum();
        if (bestCat) { const [bx, by] = scr(bestCat.x, bestCat.y); glow(c, bx, by, (R + 18) * z, bestCat.s ? '#8b7cf8' : '#ffd43b', .4); c.strokeStyle = bestCat.s ? '#8b7cf8' : '#ffd43b'; c.lineWidth = 3.5; c.beginPath(); c.arc(bx, by, (R + 6 + Math.sin(t * 7) * 1.5) * z, 0, TAU); c.stroke(); }
        let A = null, p = 0; if (drag) { const dy = (drag[3] - drag[1]) / z; if (dy > 14) { A = clamp(Math.atan2((drag[0] - drag[2]) / z, dy), -.38, .38); p = Math.min(1, dy / 132); } } else if (aim.on && now && !now.go && !now.s) { A = aim.a; p = aim.p; }
        if (A != null && now) for (let i = 1; i <= 7; i++) { const [dx, dy] = scr(now.x + Math.sin(A) * i * 32 * p, now.y + Math.cos(A) * i * 32 * p); disc(c, dx, dy, (6 - i * .45) * z, i === 7 ? '#e5505a' : 'rgba(229,80,90,.65)'); }
        const drawCat = o => {
          const [x, y] = scr(o.x, o.y), [f, b, st] = FUR[o.fi]; c.save(); c.translate(x, y); c.scale(z, z); disc(c, 2.5, 4.5, R, 'rgba(40,65,90,.24)'); c.rotate(o.a);
          disc(c, 0, 0, R, o.s ? '#6d5bd0' : '#2fb5a5'); disc(c, 0, 0, R - 3.8, f);
          c.strokeStyle = b; c.lineWidth = 6; c.beginPath(); c.arc(0, 0, R - 9, .35, 3.5); c.stroke();
          for (let i = 0; i < 3; i++) line(c, [[-5 + i * 5, -R + 6], [-4 + i * 4, -R + 12]], 2.2, st);
          disc(c, 6, 4.5, 8.8, f); poly(c, [[0, -1], [-1, -9], [5.5, -3]], f); poly(c, [[8, -3], [14, -8], [13.5, 1]], f); poly(c, [[1, -2], [.8, -6.5], [4.2, -3.5]], '#ffadc2'); poly(c, [[9.2, -3.5], [12.5, -6.2], [12.2, 0]], '#ffadc2');
          if (o.boop > .15) { disc(c, 3.5, 4.5, 2.2, '#2a1a2e'); disc(c, 9.5, 4.5, 2.2, '#2a1a2e'); } else { line(c, [[2, 4.8], [5.2, 5.4]], 1.7, '#2a1a2e'); line(c, [[8, 5.4], [11.2, 4.8]], 1.7, '#2a1a2e'); }
          disc(c, 6.7, 7.6, 1.4, '#ff8fa8'); c.restore();
          if (!o.go || Math.hypot(o.vx, o.vy) < 6) txt(c, 'z', x + 19 * z, y - 20 * z - (t * 8) % 10, 13, '#5a6e8a');
        };
        cats.forEach(drawCat);
        if (now) { if (now.go && !now.s && sweep > .03) { const [bx, by] = scr(now.x, now.y + 42), sw = Math.sin(t * 34) * 16; line(c, [[bx + sw, by], [bx + sw + 26, by - 50]], 5, '#b5875c'); slab(c, bx + sw - 14, by - 5, 28, 10, 4, '#e5505a', 2); } drawCat(now); }
        for (const s of sparkles) { const [sx, sy] = scr(s.x, s.y); c.globalAlpha = Math.max(0, s.life / s.max); disc(c, sx, sy, s.r * z, s.c); } c.globalAlpha = 1;
        c.restore();
        slab(c, 10, 7, 118, 34, 13, '#5e3c2c', 4); txt(c, 'Round ' + (round + 1), 69, 25, 16, '#fff', 'center', 'rgba(30,15,10,.55)');
        for (let i = 0; i < 3; i++) { disc(c, 22 + i * 18, 56, 6, i < 3 - Math.ceil(turn / 2) ? '#2fb5a5' : 'rgba(0,0,0,.22)'); disc(c, 22 + i * 18, 72, 6, i < 3 - Math.floor(turn / 2) ? '#6d5bd0' : 'rgba(0,0,0,.22)'); }
        const mx = aw - 22; box(c, mx - 11, 56, 22, 118, 9, 'rgba(255,255,255,.45)'); disc(c, mx, 72, 7.5, '#d96b52'); disc(c, mx, 72, 3, '#ffd43b');
        for (const o of [...cats, ...(now ? [now] : [])]) disc(c, mx + o.x / 25, 60 + 110 * (1 - o.y / L), 3.6, o.s ? '#6d5bd0' : '#148f80');
        if (now?.go && !now.s) { slab(c, aw / 2 - 74, ah - 54, 148, 34, 17, '#2fb5a5', 4); txt(c, 'Sweep!', aw / 2, ah - 36, 18, '#fff', 'center', 'rgba(20,50,60,.5)'); }
        FX.draw(c); if (deck.on) deck.draw(c);
      }
    };
  }
});
