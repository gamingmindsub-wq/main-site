/* Brick Breaker: bounce the ball, clear the wall. Every cleared wall brings a faster one. */
GML.register('brick-breaker', {
  title: 'Brick Breaker',
  hint: 'Move with your finger, mouse or arrow keys. Tap or press space to launch.',
  create(api) {
    const COL = ['#ff2e4d', '#ff7a1a', '#ffc301', '#14b8a4', '#2457f5', '#8a5cf6'], R = 8, BH = 22;
    let W, H, pw, px, balls, stuck, bricks, level, lives, bits, broken;
    const view = () => { const k = Math.min(api.W / W, api.H / H); return [k, (api.W - W * k) / 2, (api.H - H * k) / 2]; };
    const wall = () => {
      bricks = [];
      const n = Math.floor((W - 16) / (W > 500 ? 92 : 60)), bw = (W - 16) / n;
      const rows = Math.min(6, 2 + level); // short walls first
      pw = W > 500 ? Math.max(140, 215 - level * 15) : Math.max(82, 122 - level * 8);
      broken = 0;
      for (let r = 0; r < rows; r++) for (let i = 0; i < n; i++) {
        if (level % 3 === 2 && (r + i) % 2) continue;
        if (level % 3 === 0 && Math.abs(i - (n - 1) / 2) < r / 2) continue;
        bricks.push({ x: 8 + i * bw, y: 56 + r * (BH + 5), w: bw - 5, r });
      }
      stuck = true;
    };
    const speed = () => Math.min(W > 500 ? 760 : 620, (W > 500 ? 330 : 235) + level * 40 + broken * .8);
    const paddleY = () => H - 48;
    return {
      start() { W = api.W; H = api.H; pw = W > 500 ? 150 : 88; px = W / 2; level = 1; lives = 3; bits = []; balls = [{ x: 0, y: 0, vx: 0, vy: 0 }]; wall(); },
      move(x) { const [k, ox] = view(); px = Math.max(pw / 2, Math.min(W - pw / 2, (x - ox) / k)); },
      tap(x, y, pointer) {
        if (pointer) this.move(x);
        if (!stuck) return;
        stuck = false; const a = (Math.random() - .5) * .8, s = speed();
        balls[0].vx = Math.sin(a) * s; balls[0].vy = -Math.cos(a) * s; api.sfx('tap');
      },
      step(dt) {
        const push = (api.held.has('right') ? 1 : 0) - (api.held.has('left') ? 1 : 0);
        px = Math.max(pw / 2, Math.min(W - pw / 2, px + push * 620 * dt));
        for (const b of bits) { b.v += 700 * dt; b.y += b.v * dt; b.x += b.vx * dt; b.t += dt * 1.6; }
        bits = bits.filter(b => b.t < 1);
        const b = balls[0];
        if (stuck) { b.x = px; b.y = paddleY() - R - 1; return; }
        for (let n = 0; n < 4; n++) {
          b.x += b.vx * dt / 4; b.y += b.vy * dt / 4;
          if (b.x < R) { b.x = R; b.vx = Math.abs(b.vx); }
          if (b.x > W - R) { b.x = W - R; b.vx = -Math.abs(b.vx); }
          if (b.y < R) { b.y = R; b.vy = Math.abs(b.vy); }
          const py = paddleY();
          if (b.vy > 0 && b.y > py - R && b.y < py + 14 && Math.abs(b.x - px) < pw / 2 + R) {
            // Where it lands on the paddle decides the angle
            const a = (b.x - px) / (pw / 2) * 1.05, s = speed();
            b.vx = Math.sin(a) * s; b.vy = -Math.cos(a) * s; b.y = py - R; api.sfx('flip');
          }
          const hit = bricks.findIndex(k => b.x > k.x - R && b.x < k.x + k.w + R && b.y > k.y - R && b.y < k.y + BH + R);
          if (hit >= 0) {
            const k = bricks[hit], dx = Math.min(b.x - k.x + R, k.x + k.w + R - b.x), dy = Math.min(b.y - k.y + R, k.y + BH + R - b.y);
            if (dx < dy) b.vx = b.x < k.x + k.w / 2 ? -Math.abs(b.vx) : Math.abs(b.vx);
            else b.vy = b.y < k.y + BH / 2 ? -Math.abs(b.vy) : Math.abs(b.vy);
            bricks.splice(hit, 1); broken++; api.add(6 - k.r); api.sfx('good');
            for (let i = 0; i < 5; i++) bits.push({ x: k.x + k.w / 2, y: k.y + 10, v: -120 * Math.random(), vx: (Math.random() - .5) * 220, t: 0, r: k.r });
            if (!bricks.length) { level++; api.sfx('win'); wall(); return; }
          }
        }
        if (b.y > H + 20) { lives--; api.sfx('bad'); stuck = true; if (!lives) api.over('You reached wall ' + level + '.'); }
      },
      draw(c) {
        const [k, ox, oy] = view(), rr = (a, b, w, h, r) => { c.beginPath(); c.roundRect(a, b, w, h, r); c.fill(); };
        c.fillStyle = '#0f0a1e'; c.fillRect(0, 0, api.W, api.H);
        c.save(); c.translate(ox, oy); c.scale(k, k);
        c.fillStyle = '#1f1638'; c.fillRect(0, 0, W, H);
        c.fillStyle = '#291e48'; for (let i = 0; i < W; i += 48) c.fillRect(i, 0, 2, H);
        for (const b of bricks) { c.fillStyle = COL[b.r]; rr(b.x, b.y, b.w, BH, 6); c.fillStyle = 'rgba(255,255,255,.3)'; rr(b.x + 5, b.y + 4, b.w - 10, 4, 2); }
        for (const b of bits) { c.globalAlpha = 1 - b.t; c.fillStyle = COL[b.r]; c.fillRect(b.x, b.y, 7, 7); }
        c.globalAlpha = 1;
        for (let i = 0; i < lives; i++) { c.fillStyle = '#ff2e4d'; c.beginPath(); c.arc(20 + i * 22, 26, 7, 0, 7); c.fill(); }
        c.fillStyle = '#cfcbe0'; c.font = '400 19px "Lilita One", sans-serif'; c.textAlign = 'right'; c.textBaseline = 'middle'; c.fillText('Wall ' + level, W - 14, 27);
        c.fillStyle = '#a9a3c4'; rr(px - pw / 2, paddleY() + 4, pw, 13, 7);
        c.fillStyle = '#fff'; rr(px - pw / 2, paddleY(), pw, 13, 7);
        c.fillStyle = '#ff2e4d'; rr(px - pw / 2, paddleY(), 18, 13, 7); rr(px + pw / 2 - 18, paddleY(), 18, 13, 7);
        const b = balls[0];
        c.fillStyle = '#ffc301'; c.beginPath(); c.arc(stuck ? px : b.x, stuck ? paddleY() - R - 1 : b.y, R, 0, 7); c.fill();
        c.restore();
      }
    };
  }
});
