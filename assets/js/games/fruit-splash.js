/* Fruit Splash: swipe through the fruit, leave the wasps' nests. Starts gently and builds up. */
GML.register('fruit-splash', {
  title: 'Fruit Splash',
  hint: 'Swipe or move the mouse through the fruit. Leave the wasps\' nests alone.',
  create(api) {
    // skin, flesh, juice, size
    const FRUIT = [
      ['#2f9e4f', '#ff4d5e', '#ff4d5e', 40], ['#ff8a1f', '#ffc069', '#ff9d2e', 32], ['#8a5a2b', '#a8d84a', '#9bd13a', 28],
      ['#ffd02e', '#fff1a6', '#ffe14d', 29], ['#7b3fc4', '#d9a6ff', '#a45cf0', 27], ['#e8283f', '#fff0e0', '#ff5a5a', 31]
    ];
    let items, drops, stains, trail, last, lives, cut, clock, swipe, note, juice, tint;
    const throwOne = bomb => {
      const f = Math.floor(Math.random() * FRUIT.length), g = Math.min(900, 430 + cut * 5);
      const x = api.W * (.18 + Math.random() * .64), h = api.H * (.58 + Math.random() * .27);
      items.push({ x, y: api.H + 45, vx: (api.W / 2 - x) * (.1 + Math.random() * .3), vy: -Math.sqrt(2 * g * h), g, f, bomb, r: bomb ? 28 : FRUIT[f][3], a: Math.random() * 6, spin: (Math.random() - .5) * 4 });
    };
    const lose = why => { lives--; api.sfx('bad'); if (lives <= 0) api.over(why + ' You sliced ' + cut + ' fruit.'); };
    const slice = (o, angle) => {
      o.gone = true;
      if (o.bomb) { drops.push(...burst(o, '#ffc301', 16)); lose('That was a wasps\' nest.'); return; }
      cut++; swipe.n++; swipe.t = .35; api.add(1); api.sfx('good');
      if (swipe.n >= 3) { api.add(swipe.n === 3 ? 3 : 1); note = { text: swipe.n + ' in one swipe!', t: 1 }; }
      const col = FRUIT[o.f][2]; tint = col; juice += .08 + o.r / 500;
      if (juice >= 1) { juice = 0; api.add(10); api.sfx('win'); note = { text: 'Juice ready! +10', t: 1.2 }; }
      drops.push(...burst(o, col, 14)); stains.push({ x: o.x, y: o.y, r: o.r * 1.5, c: col, t: 0 });
      for (const s of [-1, 1]) items.push({ ...o, gone: false, half: s, angle, vx: o.vx - Math.sin(angle) * 90 * s, vy: Math.min(o.vy, 0) * .4 + Math.cos(angle) * 60 * s, spin: s * 2.5, turn: 0 });
    };
    const burst = (o, color, n) => Array.from({ length: n }, () => { const a = Math.random() * 6.3, v = 60 + Math.random() * 230; return { x: o.x, y: o.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, r: 3 + Math.random() * 6, c: color, t: 0 }; });
    const sweep = (x, y) => {
      if (last) {
        const dx = x - last.x, dy = y - last.y, len = Math.hypot(dx, dy);
        if (len < 3) return;
        for (const o of [...items]) {
          if (o.gone || o.half) continue;
          const k = Math.max(0, Math.min(1, ((o.x - last.x) * dx + (o.y - last.y) * dy) / (len * len)));
          // Bombs have a smaller target than fruit, so near misses are forgiven
          if (Math.hypot(last.x + dx * k - o.x, last.y + dy * k - o.y) < o.r * (o.bomb ? .75 : 1.15)) slice(o, Math.atan2(dy, dx));
          if (lives <= 0) return;
        }
      }
      last = { x, y }; trail.push({ x, y, t: 0 });
    };
    return {
      start() { items = []; drops = []; stains = []; trail = []; last = null; lives = 3; cut = 0; clock = .2; swipe = { n: 0, t: 0 }; note = null; juice = 0; tint = '#ff9d2e'; },
      dir() {}, // keeps the space bar from acting as a tap
      tap(x, y) { last = { x, y }; trail = [{ x, y, t: 0 }]; swipe.n = 0; },
      move(x, y) { sweep(x, y); },
      step(dt) {
        clock -= dt;
        if (clock <= 0) {
          const many = 1 + (Math.random() < Math.min(.8, cut * .012) ? 1 : 0) + (Math.random() < Math.min(.6, Math.max(0, cut - 25) * .01) ? 1 : 0);
          for (let i = 0; i < many; i++) throwOne(false);
          if (cut > 11 && Math.random() < Math.min(.42, .1 + cut * .004)) throwOne(true);
          clock = Math.max(.75, 1.75 - cut * .013);
        }
        if ((swipe.t -= dt) <= 0) swipe.n = 0;
        if (note && (note.t -= dt * .9) <= 0) note = null;
        for (const o of items) {
          o.vy += o.g * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.a += o.spin * dt;
          if (o.half) o.turn += o.spin * dt;
          if (o.y > api.H + 60 && o.vy > 0 && !o.gone) { o.gone = true; if (!o.half && !o.bomb) { lose('Three slipped past.'); if (lives <= 0) return; } }
        }
        items = items.filter(o => !o.gone);
        for (const d of drops) { d.vy += 700 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.t += dt * 1.5; }
        drops = drops.filter(d => d.t < 1);
        for (const s of stains) s.t += dt * .45;
        stains = stains.filter(s => s.t < 1);
        for (const p of trail) p.t += dt * 6;
        trail = trail.filter(p => p.t < 1);
      },
      draw(c) {
        const g = c.createLinearGradient(0, 0, 0, api.H);
        g.addColorStop(0, '#fff1d6'); g.addColorStop(1, '#ffd9a6');
        c.fillStyle = g; c.fillRect(0, 0, api.W, api.H);
        c.fillStyle = 'rgba(230,110,80,.13)';
        for (let x = 0; x < api.W; x += 120) c.fillRect(x, 0, 60, api.H);
        const disc = (x, y, r, f) => { c.fillStyle = f; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
        for (const s of stains) {
          c.globalAlpha = (1 - s.t) * .5;
          disc(s.x, s.y, s.r, s.c);
          for (let i = 0; i < 7; i++) disc(s.x + Math.cos(i * .9 + s.x) * s.r * 1.35, s.y + Math.sin(i * .9 + s.x) * s.r * 1.35, s.r * (.14 + i % 3 * .09), s.c);
        }
        c.globalAlpha = 1;
        for (const o of items) {
          c.save(); c.translate(o.x, o.y);
          const [skin, flesh, , r] = FRUIT[o.f];
          if (o.bomb) {
            c.rotate(o.a * .4);
            GML.kit.oval(c, 0, 2, 24, 30, '#d9b27c'); for (const y of [-14, -2, 10, 21]) GML.kit.line(c, [[-22 + Math.abs(y) * .4, y], [0, y + 5], [22 - Math.abs(y) * .4, y]], 3, '#a97b45'); disc(0, 12, 7, '#4a2f1f');
            for (let i = 0; i < 3; i++) { const a = o.a * 5 + i * 2.1, x = Math.cos(a) * 36, y = Math.sin(a) * 28; GML.kit.oval(c, x, y - 4, 6, 3, 'rgba(255,255,255,.9)'); GML.kit.oval(c, x, y, 6, 4, '#ffc301'); c.fillStyle = '#2a1a2e'; c.fillRect(x - 1, y - 4, 3, 8); }
          } else if (o.half) {
            c.rotate(o.angle + o.turn); c.scale(1, o.half);
            c.fillStyle = skin; c.beginPath(); c.arc(0, 0, r, 0, Math.PI); c.fill();
            c.fillStyle = flesh; c.beginPath(); c.ellipse(0, 0, r, r * .34, 0, 0, 7); c.fill();
            c.fillStyle = 'rgba(27,18,47,.55)'; for (const s of [-.5, 0, .5]) { c.beginPath(); c.ellipse(s * r, 0, 2, 3.4, 0, 0, 7); c.fill(); }
          } else {
            c.rotate(o.a);
            disc(0, 0, r, skin);
            if (!o.f) { c.strokeStyle = '#1b6e35'; c.lineWidth = 5; for (const s of [-.55, 0, .55]) { c.beginPath(); c.ellipse(0, 0, Math.abs(s) * r + 1, r * .93, 0, s < 0 ? 1.57 : -1.57, s < 0 ? 4.71 : 1.57); c.stroke(); } }
            c.fillStyle = 'rgba(255,255,255,.38)'; c.beginPath(); c.ellipse(-r * .38, -r * .42, r * .24, r * .14, -.7, 0, 7); c.fill();
            c.strokeStyle = '#5b3516'; c.lineWidth = 4; c.beginPath(); c.moveTo(0, -r + 3); c.lineTo(3, -r - 7); c.stroke();
            c.fillStyle = '#59cf6c'; c.beginPath(); c.ellipse(11, -r - 5, 9, 4.5, -.4, 0, 7); c.fill();
          }
          c.restore();
        }
        for (const d of drops) { c.globalAlpha = 1 - d.t; disc(d.x, d.y, d.r, d.c); }
        c.globalAlpha = 1; c.strokeStyle = '#d9483b'; c.lineCap = 'round';
        for (let i = 1; i < trail.length; i++) { c.lineWidth = 9 * (1 - trail[i].t); c.beginPath(); c.moveTo(trail[i - 1].x, trail[i - 1].y); c.lineTo(trail[i].x, trail[i].y); c.stroke(); }
        for (let i = 0; i < 3; i++) {
          c.save(); c.translate(26 + i * 30, 30); c.scale(.24, .24); c.fillStyle = i < lives ? '#ff2e4d' : 'rgba(90,40,30,.2)';
          c.beginPath(); c.moveTo(0, 42); c.bezierCurveTo(-70, -5, -45, -55, 0, -22); c.bezierCurveTo(45, -55, 70, -5, 0, 42); c.fill(); c.restore();
        }
        GML.ui.box(c, api.W - 62, 16, 44, 64, 8, 'rgba(255,255,255,.75)'); GML.ui.box(c, api.W - 58, 76 - 56 * juice, 36, 56 * juice, 5, tint); GML.kit.line(c, [[api.W - 34, 60], [api.W - 24, 6]], 4, '#e4572e');
        if (note) { c.globalAlpha = Math.min(1, note.t * 2); c.fillStyle = '#a63d2a'; c.font = '400 30px "Lilita One", sans-serif'; c.textAlign = 'center'; c.fillText(note.text, api.W / 2, api.H * .24); c.globalAlpha = 1; }
      }
    };
  }
});
