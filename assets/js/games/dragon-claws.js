/* Dragon Claws: paint a friendly dragon's claws to match its party mood! Pet its snout if glitter makes it ticklish. */
GML.register('dragon-claws', {
  title: 'Dragon Claws',
  hint: 'Pick polish, pattern & gems, then tap each claw! Pet the dragon\'s snout to calm tickles before it sneezes.',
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
    const heart = (c, x, y, r, col) => { c.save(); c.translate(x, y); c.fillStyle = col; c.beginPath(); c.moveTo(0, r * .9); c.bezierCurveTo(-r * 1.4, -r * .1, -r * .7, -r * 1.2, 0, -r * .4); c.bezierCurveTo(r * .7, -r * 1.2, r * 1.4, -r * .1, 0, r * .9); c.fill(); c.restore(); };
    const slab = (c, x, y, w, h, r, col, deep = 4) => { box(c, x, y + deep, w, h, r, tone(col, -.35)); box(c, x, y, w, h, r, grad(c, x, y, x, y + h, tone(col, .22), col)); box(c, x + r * .5, y + 3, w - r, Math.min(h * .3, 13), 7, 'rgba(255,255,255,.2)'); };
    const txt = (c, s, x, y, size, col = '#fff', align = 'center', edge = null, max = 0) => {
      const font = q => '400 ' + q + 'px "Lilita One", "Arial Rounded MT Bold", sans-serif'; c.font = font(size);
      if (max) { const w = c.measureText(s).width; if (w > max) { size *= max / w; c.font = font(size); } }
      c.textAlign = align; c.textBaseline = 'middle'; if (edge) { c.lineJoin = 'round'; c.lineWidth = size * .24; c.strokeStyle = edge; c.strokeText(s, x, y + size * .05); } c.fillStyle = col; c.fillText(s, x, y);
    };
    const inside = (b, x, y) => x >= b.x && y >= b.y && x <= b.x + b.w && y <= b.y + b.h;
    const FX = {
      p: [], words: [], big: null, news: [], shake: 0,
      reset() { this.p = []; this.words = []; this.big = null; this.news = []; this.shake = 0; },
      burst(x, y, col, n = 12, v = 140) { for (let i = 0; i < n; i++) { const a = K.r(0, TAU), s = v * K.r(.3, 1); this.p.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 30, g: 210, r: K.r(2.5, 5), t: 0, all: K.r(.35, .75), col, k: 0 }); } },
      confetti(x, y, n = 38, v = 290) { for (let i = 0; i < n; i++) { const a = K.r(-2.8, -.34), s = v * K.r(.4, 1.1); this.p.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: 280, r: K.r(4, 8), t: 0, all: K.r(1, 1.8), col: K.pick(['#ffd43b', '#ff8fb8', '#74c0fc', '#69db7c', '#b197fc', '#ffffff']), k: 1, a: K.r(0, 6), s: K.r(-9, 9) }); } },
      ring(x, y, col, r = 44) { this.p.push({ x, y, vx: 0, vy: 0, g: 0, r, t: 0, all: .4, col, k: 2 }); },
      say(x, y, s, col = '#fff', size = 20) { this.words.push({ x, y, s, col, size, t: 0 }); },
      shout(s, col = '#ffe066', time = 1.3) { this.big = { s, col, t: 0, all: time }; },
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
        for (const w of this.words) { c.globalAlpha = Math.min(1, (1.1 - w.t) * 3); const k = Math.min(1, w.t * 7); txt(c, w.s, clamp(w.x, 60, api.W - 60), w.y - w.t * 40, w.size * (k + Math.sin(k * 3.14) * .35), w.col, 'center', 'rgba(42,20,44,.85)'); }
        c.globalAlpha = 1;
        if (this.big) { const b = this.big, k = Math.min(1, b.t * 5), s = Math.min(40, api.W / 9.5) * (k + Math.sin(k * 3.14) * .4); c.globalAlpha = Math.min(1, (b.all - b.t) * 5); txt(c, b.s, api.W / 2, api.H * .34, s, b.col, 'center', 'rgba(42,20,44,.9)', api.W - 28); c.globalAlpha = 1; }
        if (this.news[0]) { const n = this.news[0], k = Math.min(1, n.t * 4, (2.4 - n.t) * 4), w = Math.min(api.W - 24, 340), x = api.W / 2, y = lerp(-56, 52, k); slab(c, x - w / 2, y, w, 38, 19, '#793a7a'); star(c, x - w / 2 + 21, y + 19, 10, '#ffd43b', n.t * 2); txt(c, n.s, x + 12, y + 20, 16, '#fff', 'center', null, w - 54); }
      }
    };
    const goals = {
      open(id, list) { this.id = id; this.list = list; this.d = K.load(id, { goal: 0, best: 0 }) || {}; this.d.goal = this.d.goal || 0; this.d.best = this.d.best || 0; this.n = 0; },
      now() { const g = this.list[this.d.goal % this.list.length], x = 1 + Math.floor(this.d.goal / this.list.length); return { key: g[0], need: g[1] * x, s: g[2].replace('#', g[1] * x) }; },
      begin() { this.n = 0; FX.tell('Goal: ' + this.now().s); },
      hit(key, n = 1) { const g = this.now(); if (g.key !== key) return; this.n += n; if (this.n < g.need) return; this.d.goal++; this.n = 0; api.add(15); api.sfx('win'); FX.tell('Goal done! +15'); FX.confetti(api.W / 2, 110, 26); K.save(this.id, this.d); FX.tell('Next: ' + this.now().s); }
    };

    const COL = ['#e5383b', '#ff8fb8', '#ffb52e', '#59b36a', '#4dabf7', '#9775fa', '#2b2b45', '#ffffff'];
    const PAT = ['plain', 'stripe', 'dots', 'flame', 'moon', 'scales'];
    const GEM = ['none', 'ruby', 'star', 'pearl', 'heart', 'glitter'];
    const REQUESTS = [
      { text: 'Cave Party: Loves Purple & Glitter!', col: 5, pat: -1, gem: 5 },
      { text: 'Volcano Holiday: Loves Flame & Ruby!', col: 0, pat: 3, gem: 1 },
      { text: 'Gold Hoard Photo: Loves Gold & Star!', col: 2, pat: -1, gem: 2 },
      { text: 'Knight Tea Date: Loves Pink & Heart!', col: 1, pat: 2, gem: 4 },
      { text: 'Moonlight Flight: Loves Moon & Blue!', col: 4, pat: 4, gem: 3 }
    ];
    let claws, tickle, sneeze, pol, round, t, tab, sel, happy, waitNext, UI;
    const at = i => [[-104, 24], [-54, -4], [0, -14], [54, -4], [104, 24]][i];

    const lay = () => {
      const W = api.W, H = api.H;
      const trayH = 122, trayY = H - trayH - 8, trayW = Math.min(520, W - 16), trayX = (W - trayW) / 2;
      const stageH = trayY - 52, S = clamp(Math.min((W - 24) / 310, stageH / 335), .68, 1.32);
      const cx = W / 2, cy = 50 + stageH * .5;
      const tabs = ['Polish', 'Pattern', 'Gems'].map((nm, i) => ({
        i, name: nm,
        x: trayX + 8 + i * ((trayW - 116) / 3),
        y: trayY + 7,
        w: (trayW - 116) / 3 - 6,
        h: 34
      }));
      const doneBtn = { x: trayX + trayW - 102, y: trayY + 7, w: 94, h: 34 };
      const list = tab === 0 ? COL : tab === 1 ? PAT : GEM;
      const swW = (trayW - 16) / list.length;
      const swatches = list.map((v, i) => ({
        i, v,
        x: trayX + 8 + i * swW + 3,
        y: trayY + 49,
        w: swW - 6,
        h: 64
      }));
      const snout = { x: cx - 72 * S, y: cy - 142 * S, w: 144 * S, h: 86 * S };
      UI = { cx, cy, S, trayX, trayY, trayW, trayH, tabs, doneBtn, swatches, snout };
    };

    const drawGem = (c, k, x, y, s) => {
      c.save(); c.translate(x, y); c.scale(s, s);
      if (k === 'ruby') { poly(c, [[-8, -4], [-4, -9], [4, -9], [8, -4], [0, 9]], '#ff2e5a'); poly(c, [[-8, -4], [8, -4], [0, 9]], '#c91545'); disc(c, -2, -5, 2, '#fff'); }
      else if (k === 'star') star(c, 0, 0, 10, '#ffd43b', 0);
      else if (k === 'pearl') { orb(c, 0, 0, 8, '#fff0f6'); }
      else if (k === 'heart') heart(c, 0, 0, 8, '#ff5d8f');
      c.restore();
    };

    const drawClaw = (c, q, x, y, s, r = 0) => {
      c.save(); c.translate(x, y); c.rotate(r); c.scale(s, s);
      const shape = () => { c.beginPath(); c.moveTo(-21, 30); c.bezierCurveTo(-25, -10, -12, -44, 2, -62); c.bezierCurveTo(16, -40, 25, -10, 21, 30); c.closePath(); };
      shape();
      c.fillStyle = q.col == null ? '#efe7d4' : COL[q.col];
      c.fill();
      c.save(); shape(); c.clip();
      const f = q.col === 7 ? '#ff8fb8' : 'rgba(255,255,255,.82)';
      const k = PAT[q.pat || 0];
      if (k === 'stripe') for (let i = 0; i < 5; i++) line(c, [[-30, 20 - i * 17], [30, 10 - i * 17]], 6, f);
      if (k === 'dots') for (const [a, b] of [[-8, 16], [9, 8], [-4, -8], [7, -22], [0, -40]]) disc(c, a, b, 4.5, f);
      if (k === 'flame') { poly(c, [[-22, 32], [-14, -6], [-6, 12], [0, -20], [7, 12], [15, -8], [22, 32]], '#ffb52e'); poly(c, [[-12, 32], [-5, 12], [0, 0], [6, 14], [12, 32]], '#fff3a0'); }
      if (k === 'moon') { disc(c, 0, -6, 12, '#ffe9a0'); disc(c, 5, -10, 10, q.col == null ? '#efe7d4' : COL[q.col]); }
      if (k === 'scales') for (let j = 0; j < 6; j++) for (let i = -1; i < 3; i++) { c.strokeStyle = f; c.lineWidth = 2; c.beginPath(); c.arc(i * 14 - 7 + (j % 2) * 7, 24 - j * 14, 7, Math.PI, 0); c.stroke(); }
      if (q.glit) for (let i = 0; i < 12; i++) star(c, (i * 17) % 34 - 17, (i * 29) % 72 - 48, 3.2, i % 2 ? '#fff' : '#ffe066', t * 2 + i);
      c.restore();
      oval(c, -9, -10, 4, 16, 'rgba(255,255,255,.42)', .15);
      drawGem(c, GEM[q.gem || 0], 0, 13, .95);
      c.restore();
    };

    const freshRound = () => {
      claws = [{}, {}, {}, {}, {}];
      tickle = 0; sneeze = 0; pol = 0; happy = 0; waitNext = 0;
    };

    const petSnout = () => {
      if (sneeze > 0 || waitNext > 0) return;
      lay();
      tickle = Math.max(0, tickle - .32);
      happy = 1;
      api.sfx('good');
      FX.burst(UI.cx, UI.cy - 100 * UI.S, '#ff8fb8', 10, 120);
      FX.say(UI.cx, UI.cy - 125 * UI.S, 'Purrr! Calm', '#ffc2d9', 20);
      goals.hit('pet');
    };

    const paintClaw = i => {
      if (sneeze > 0 || waitNext > 0) return;
      lay();
      const q = claws[i], isGlit = GEM[sel.gem] === 'glitter';
      Object.assign(q, { col: sel.col, pat: sel.pat, gem: isGlit ? 0 : sel.gem, glit: isGlit });
      tickle += isGlit ? .32 : .16;
      api.sfx('good');
      const [ox, oy] = at(i);
      const px = UI.cx + ox * UI.S, py = UI.cy + (oy + 56) * UI.S;
      FX.ring(px, py, COL[sel.col], 38);
      FX.burst(px, py, COL[sel.col], 12, 140);
      goals.hit('claw');
      if (tickle >= 1) {
        sneeze = 1.5; tickle = 0; FX.shake = 9; api.sfx('bad');
        FX.shout('ACHOO! Too ticklish!', '#ffb3b3', 1.3);
        for (const j of K.shuffle([0, 1, 2, 3, 4]).slice(0, 2)) claws[j] = {};
      }
    };

    const finishSet = () => {
      if (sneeze > 0 || waitNext > 0) return;
      const painted = claws.filter(q => q.col != null).length;
      if (!painted) { api.sfx('bad'); FX.say(UI.cx, UI.cy, 'Paint a claw first!', '#ffb3b3', 20); return; }
      const req = REQUESTS[round % REQUESTS.length];
      let matchBonus = 0;
      for (const q of claws) {
        if (q.col === req.col) matchBonus += 2;
        if (req.pat >= 0 && q.pat === req.pat) matchBonus += 2;
        if ((req.gem === 5 && q.glit) || (req.gem < 5 && q.gem === req.gem)) matchBonus += 2;
      }
      const gems = claws.filter(q => q.gem || q.glit).length;
      const pts = painted * 4 + gems * 2 + Math.min(14, matchBonus);
      api.add(pts); api.sfx('win');
      happy = 1.5;
      FX.confetti(UI.cx, UI.cy - 20, 44, 300);
      FX.shout((painted === 5 ? 'Fabulous Claws! +' : 'Cute Style! +') + pts, '#ffe066', 1.55);
      goals.hit('set');
      waitNext = 1.65;
    };

    return {
      calm: true, noSwipe: true,
      get S() { return { claws, tickle, sel, tab, UI, paintClaw, finishSet, petSnout }; },
      start() {
        round = 0; t = 0; tab = 0;
        sel = { col: 5, pat: 1, gem: 2 };
        FX.reset();
        freshRound(); lay();
        goals.open('dragon-claws', [['claw', 5, 'paint # claws'], ['pet', 2, 'pet the dragon # times'], ['set', 2, 'finish # manicures']]);
        goals.begin();
      },
      tap(x, y) {
        lay();
        if (waitNext > 0) return;
        const tb = UI.tabs.find(b => inside(b, x, y));
        if (tb) { tab = tb.i; api.sfx('tap'); return; }
        if (inside(UI.doneBtn, x, y)) return finishSet();
        const sw = UI.swatches.find(b => inside(b, x, y));
        if (sw) {
          if (tab === 0) sel.col = sw.i;
          else if (tab === 1) sel.pat = sw.i;
          else sel.gem = sw.i;
          api.sfx('tap');
          return;
        }
        if (inside(UI.snout, x, y)) return petSnout();
        for (let i = 0; i < 5; i++) {
          const [ox, oy] = at(i);
          const cx = UI.cx + ox * UI.S, cy = UI.cy + (oy + 56) * UI.S;
          if (Math.abs(x - cx) < 28 * UI.S && Math.abs(y - cy) < 58 * UI.S) return paintClaw(i);
        }
      },
      dir(d) {
        lay();
        const len = UI.swatches.length;
        const key = ['col', 'pat', 'gem'][tab];
        if (d === 'left') { sel[key] = (sel[key] + len - 1) % len; api.sfx('tap'); }
        else if (d === 'right') { sel[key] = (sel[key] + 1) % len; api.sfx('tap'); }
        else if (d === 'up' || d === 'down') { tab = (tab + (d === 'down' ? 1 : 2)) % 3; api.sfx('tap'); }
      },
      key(k) {
        if (k === ' ') { paintClaw(pol); pol = (pol + 1) % 5; }
        else if (k === 's' || k === 'S') petSnout();
        else if (k === 'Enter') finishSet();
        else if (k >= '1' && k <= '8') {
          lay();
          const idx = +k - 1;
          if (idx < UI.swatches.length) { sel[['col', 'pat', 'gem'][tab]] = idx; api.sfx('tap'); }
        }
      },
      step(dt) {
        lay(); t += dt; FX.step(dt);
        tickle = Math.max(0, tickle - dt * .085);
        sneeze = Math.max(0, sneeze - dt);
        happy = Math.max(0, happy - dt);
        if (waitNext > 0 && (waitNext -= dt) <= 0) { round++; freshRound(); }
      },
      draw(c) {
        lay(); const W = api.W, H = api.H, { cx, cy, S } = UI;
        // Cozy dragon cavern gradient & stalactites
        c.fillStyle = grad(c, 0, 0, 0, H, '#46284e', '#8f4758', '#c96f56'); c.fillRect(0, 0, W, H);
        c.save(); FX.jolt(c, t);
        for (let i = 0; i < 11; i++) poly(c, [[i * W / 9 - 36, 0], [i * W / 9, 54 + (i * 37) % 58], [i * W / 9 + 36, 0]], 'rgba(42,20,46,.55)');

        // Sparkling gold treasure pile beneath dragon's paw
        for (let i = 0; i < 24; i++) {
          const gx = cx + ((i * 53) % 280 - 140) * S, gy = UI.trayY - 12 - (i * 11 % 26) * S;
          orb(c, gx, gy, 10 * S, i % 2 ? '#ffd43b' : '#f59f00');
        }

        // Friendly Dragon Character & Giant 5-Claw Paw
        c.save(); c.translate(cx + (sneeze > .8 ? Math.sin(t * 60) * 5 : 0), cy); c.scale(S, S);
        glow(c, 0, 20, 175, '#ffe066', .18);
        // Dragon snout & horns
        for (const s of [-1, 1]) {
          poly(c, [[s * 56, -130], [s * 88, -162], [s * 74, -114]], '#f3dfa2');
          disc(c, s * 38, -130, 22, '#57a873');
          disc(c, s * 38, -132, 13.5, '#fff');
          if (sneeze > 0) line(c, [[s * 38 - 9, -132], [s * 38 + 9, -132]], 4.5, '#233829');
          else if (happy > 0) { c.strokeStyle = '#233829'; c.lineWidth = 3.5; c.beginPath(); c.arc(s * 38, -130, 8, Math.PI, TAU); c.stroke(); }
          else { oval(c, s * 38 + Math.sin(t * 1.4) * 2.5, -131, 4.5, 9.5, '#233829'); disc(c, s * 38 + 2, -135, 2.5, '#fff'); }
        }
        oval(c, 0, -96, 84, 45, grad(c, 0, -140, 0, -50, '#72c48c', '#4c9665'));
        for (const s of [-1, 1]) {
          oval(c, s * 16, -98, 7, 5 + tickle * 4.5, '#26593b');
          if (tickle > .5 && !sneeze) disc(c, s * 22 + Math.sin(t * 16) * 4, -108 - (t * 25 % 16), 4, 'rgba(255,255,255,.5)');
        }
        c.strokeStyle = '#26593b'; c.lineWidth = 4; c.beginPath(); c.arc(0, -91, 42, .48, 2.66); c.stroke();
        if (happy > 0) { heart(c, -62, -145 - (1.5 - happy) * 12, 9, '#ff8fb8'); heart(c, 64, -142 - (1.5 - happy) * 12, 8, '#ff8fb8'); }

        // Sneeze fireballs
        if (sneeze > .4) {
          for (let i = 0; i < 14; i++) orb(c, Math.sin(i * 4.1) * (36 + (1.5 - sneeze) * 105), -68 + (1.5 - sneeze) * 140 + i * 4, 9 + (i % 4) * 3.5, ['#ff922b', '#ffd43b', '#e5383b'][i % 3]);
        }

        // Tickle bar + Pet Snout hint
        K.bar(c, -64, -46, 128, tickle, tickle > .6 ? '#ff5a5a' : '#ffd43b');
        txt(c, tickle > .48 ? 'Ticklish! Tap Snout to Calm' : 'Tickle Meter', 0, -30, 12, tickle > .55 ? '#ffe066' : '#ffe8e0');

        // Giant Dragon Paw & 5 Claws
        oval(c, 0, 126, 138, 42, '#57a873');
        for (let i = 0; i < 5; i++) {
          const [x, y] = at(i);
          box(c, x - 25, y + 68, 50, 60, 22, '#6bc088');
          for (let j = 0; j < 2; j++) oval(c, x, y + 102 + j * 13, 14, 3.8, '#4e9968');
        }
        for (let i = 0; i < 5; i++) {
          const [x, y] = at(i);
          drawClaw(c, claws[i], x, y + 56, 1, (i - 2) * .07);
        }
        c.restore();
        c.restore();

        // Top Request Pill
        const req = REQUESTS[round % REQUESTS.length];
        const rw = Math.min(W - 20, 390);
        slab(c, W / 2 - rw / 2, 6, rw, 34, 17, '#6b326e', 4);
        txt(c, req.text, W / 2, 24, 15, '#ffe066', 'center', 'rgba(30,12,35,.6)', rw - 24);

        // Bottom Glossy Studio Palette Tray
        slab(c, UI.trayX, UI.trayY, UI.trayW, UI.trayH, 18, '#3b2447', 5);
        for (const tb of UI.tabs) {
          slab(c, tb.x, tb.y, tb.w, tb.h, 11, tab === tb.i ? '#9c4dcc' : '#583868', 3);
          txt(c, tb.name, tb.x + tb.w / 2, tb.y + 18, 15, '#fff');
        }
        slab(c, UI.doneBtn.x, UI.doneBtn.y, UI.doneBtn.w, UI.doneBtn.h, 11, '#2f9e6e', 3);
        txt(c, 'Done! \u2713', UI.doneBtn.x + UI.doneBtn.w / 2, UI.doneBtn.y + 18, 15.5, '#fff');

        const activeIdx = [sel.col, sel.pat, sel.gem][tab];
        for (const sw of UI.swatches) {
          const on = sw.i === activeIdx;
          if (on) box(c, sw.x - 2, sw.y - 2, sw.w + 4, sw.h + 4, 13, '#ffd43b');
          slab(c, sw.x, sw.y, sw.w, sw.h, 11, on ? '#6e4582' : '#4d305c', 3);
          const mx = sw.x + sw.w / 2, my = sw.y + sw.h / 2;
          if (tab === 0) {
            orb(c, mx, my + 3, Math.min(17, sw.w * .34), sw.v);
            box(c, mx - 5, my - 21, 10, 11, 2, '#251e2b');
          } else if (tab === 1) {
            drawClaw(c, { col: sel.col, pat: sw.i }, mx, my + 12, .45);
          } else {
            if (sw.v === 'none') line(c, [[mx - 9, my - 9], [mx + 9, my + 9]], 3, '#bfa8c9');
            else if (sw.v === 'glitter') { for (let j = 0; j < 7; j++) star(c, mx + ((j * 13) % 24 - 12), my + ((j * 19) % 24 - 12), 4.5, j % 2 ? '#ffe066' : '#ff8fb8', t * 2 + j); }
            else drawGem(c, sw.v, mx, my, 1.5);
          }
        }
        FX.draw(c);
      }
    };
  }
});
