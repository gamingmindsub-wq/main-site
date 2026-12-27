/* Pizza Flip: a flying pizza cutter. Slice the food, miss the hot plates, land on the counter. */
GML.register('pizza-flip', {
  title: 'Pizza Flip',
  hint: 'Tap or press space to flip. Slice the food, stay off the hot plates and the gaps.',
  create(api) {
    let q, tops, foods, hots, cam, last, cut, bits, base;
    const FOOD = [['#ffd257', '#ffb01f'], ['#ff5d4d', '#c9362b'], ['#8ed15a', '#5b9e2f'], ['#d6a2ff', '#a568dc']];
    // Counters run on for ever, with gaps, food and hot plates added as you get further
    const build = () => {
      while (last.x < q.x + api.W + 300) {
        const n = tops.length, gap = n < 2 ? 0 : Math.min(120, 40 + n * 4), w = 420 + Math.random() * 260, x = last.x + gap, y = n < 2 ? 0 : Math.max(-50, Math.min(50, last.y + (Math.random() - .5) * 70));
        tops.push({ x, w, y }); last = { x: x + w, y };
        for (let a = x + (n ? 70 : 230); a < x + w - 60;) {
          if (n > 1 && Math.random() < Math.min(.42, .1 + n * .025) && a > x + 120 && a < x + w - 130) { hots.push({ x: a, y, w: 46 }); a += 150; }
          else { const h = 22 + Math.random() * 46; foods.push({ x: a, y, h, k: Math.floor(Math.random() * 4), cut: false }); a += 58 + Math.random() * 60; }
        }
      }
    };
    const fail = why => { api.sfx('bad'); api.over(why + ' You sliced ' + cut + (cut === 1 ? ' piece.' : ' pieces.')); };
    return {
      start() { base = api.H * .72; q = { x: 110, y: 0, vx: 0, vy: 0, a: 0, w: 0, rest: true }; tops = []; foods = []; hots = []; bits = []; last = { x: -200, y: 0 }; cam = 0; cut = 0; build(); },
      tap() { q.vy = 430; q.vx = 165; q.w = 8.4; q.rest = false; api.sfx('flip'); },
      step(dt) {
        build();
        if (!q.rest) {
          q.vy = Math.max(-620, q.vy - 1050 * dt); q.x += q.vx * dt; q.y += q.vy * dt; q.a += q.w * dt; q.w = Math.max(3, q.w - 3.5 * dt);
          if (q.y > api.H * .6) { q.y = api.H * .6; q.vy = Math.min(0, q.vy); }
          for (const f of foods) if (!f.cut && Math.abs(f.x - q.x) < 25 && q.y < f.y + f.h) { f.cut = true; f.t = 0; cut++; api.add(1); api.sfx('good'); q.vy *= .8; for (let i = 0; i < 6; i++) bits.push({ x: f.x, y: f.y + f.h * .6, vx: (Math.random() - .5) * 200, vy: 80 + Math.random() * 160, c: FOOD[f.k][0], t: 0 }); }
          for (const h of hots) if (Math.abs(h.x - q.x) < h.w / 2 + 6 && q.y < h.y + 13 && q.y > h.y - 30) return fail('That plate was hot.');
          const t = tops.find(t => q.x > t.x - 4 && q.x < t.x + t.w + 4);
          if (t && q.vy < 0 && q.y <= t.y && q.y > t.y - 34) {
            // Handle first bounces, blade first sticks
            if (Math.cos(q.a) < -.35) { q.y = t.y + 1; q.vy = 210; q.w = 6; api.sfx('tap'); } else { q.y = t.y; q.vx = q.vy = q.w = 0; q.a = Math.round(q.a / (Math.PI * 2)) * Math.PI * 2; q.rest = true; }
          }
          if (q.y < -190) return fail('Into the gap.');
        }
        cam += (q.x - cam) * Math.min(1, dt * 7);
        for (const f of foods) if (f.cut) f.t = Math.min(1, f.t + dt * 4);
        for (const b of bits) { b.vy -= 700 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.t += dt * 1.6; } bits = bits.filter(b => b.t < 1);
        foods = foods.filter(f => f.x > cam - 500); hots = hots.filter(h => h.x > cam - 500);
      },
      draw(c) {
        const W = api.W, H = api.H; base = H * .72; const ox = cam - W * .32, X = x => x - ox, Y = y => base - y;
        c.fillStyle = '#ffe2c4'; c.fillRect(0, 0, W, H); c.fillStyle = '#ffd2a6';
        for (let i = -1; i < W / 56 + 1; i++) for (let j = 0; j < base / 56; j++) if ((i + j + Math.floor(ox * .3 / 56)) % 2 === 0) c.fillRect(i * 56 - (ox * .3 % 56), j * 56, 56, 56);
        for (let i = Math.floor(ox * .5 / 220); i * 220 - ox * .5 < W; i++) { const a = i * 220 - ox * .5; c.fillStyle = '#b5563f'; c.fillRect(a, H * .24, 150, 10); c.fillStyle = ['#e8604c', '#4aa3a0', '#f0b13c'][((i % 3) + 3) % 3]; c.beginPath(); c.roundRect(a + 14, H * .24 - 44, 34, 44, 6); c.roundRect(a + 62, H * .24 - 32, 30, 32, 6); c.roundRect(a + 104, H * .24 - 52, 28, 52, 6); c.fill(); }
        c.fillStyle = '#7b3b2c'; c.fillRect(0, base + 110, W, H);
        for (const t of tops) { if (X(t.x + t.w) < 0 || X(t.x) > W) continue; c.fillStyle = '#c9785a'; c.fillRect(X(t.x) + 8, Y(t.y) + 16, t.w - 16, H); c.fillStyle = '#b3654a'; for (let a = t.x + 40; a < t.x + t.w - 60; a += 110) { c.beginPath(); c.roundRect(X(a), Y(t.y) + 34, 80, 60, 6); c.fill(); } c.fillStyle = '#fff'; c.beginPath(); c.roundRect(X(t.x), Y(t.y), t.w, 18, 5); c.fill(); c.fillStyle = '#d9cfc8'; c.fillRect(X(t.x), Y(t.y) + 13, t.w, 5); }
        for (const f of foods) {
          const [m, d] = FOOD[f.k], w = 34, x = X(f.x), y = Y(f.y), o = f.cut ? f.t * 13 : 0;
          for (const s of [-1, 1]) { c.save(); c.translate(x + s * o, y); c.rotate(s * (f.cut ? f.t * .28 : 0)); c.fillStyle = m; c.beginPath(); c.roundRect(s < 0 ? -w / 2 : 0, -f.h, w / 2, f.h, s < 0 ? [12, 0, 0, 5] : [0, 12, 5, 0]); c.fill(); c.fillStyle = d; c.beginPath(); c.arc(s * 8, -f.h * .65, 3.500, 0, 7); c.arc(s * 7, -f.h * .28, 3, 0, 7); c.fill(); c.restore(); }
        }
        for (const h of hots) { c.fillStyle = '#2b2633'; c.beginPath(); c.roundRect(X(h.x) - h.w / 2 - 5, Y(h.y) - 7, h.w + 10, 8, 3); c.fill(); c.fillStyle = '#ff3b1f'; c.beginPath(); c.roundRect(X(h.x) - h.w / 2, Y(h.y) - 12, h.w, 6, 3); c.fill(); c.strokeStyle = 'rgba(255,90,40,.6)'; c.lineWidth = 3; for (const s of [-12, 0, 12]) { c.beginPath(); c.moveTo(X(h.x) + s, Y(h.y) - 18); c.quadraticCurveTo(X(h.x) + s + 6, Y(h.y) - 27, X(h.x) + s, Y(h.y) - 36); c.stroke(); } }
        for (const b of bits) { c.globalAlpha = 1 - b.t; c.fillStyle = b.c; c.fillRect(X(b.x), Y(b.y), 7, 7); } c.globalAlpha = 1;
        c.save(); c.translate(X(q.x), Y(q.y) - 26); c.rotate(q.a);
        c.fillStyle = '#2d8f7b'; c.beginPath(); c.roundRect(-7, -58, 14, 42, 7); c.fill(); c.fillStyle = '#8a93a8'; c.fillRect(-4, -22, 8, 18);
        c.fillStyle = '#eef2fa'; c.beginPath(); c.arc(0, 4, 22, 0, 7); c.fill(); c.strokeStyle = '#a9b3c9'; c.lineWidth = 3; c.stroke(); c.fillStyle = '#5b6478'; c.beginPath(); c.arc(0, 4, 5, 0, 7); c.fill(); c.restore();
      }
    };
  }
});
