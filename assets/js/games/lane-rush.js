/* Lane Rush: switch lanes, dodge the traffic, grab the coins. */
GML.register('lane-rush', {
  title: 'Lane Rush',
  hint: 'Tap the left or right side, or use the arrow keys.',
  create(api) {
    const LANES = [96, 180, 264]; // measured from the left of a 360-wide road strip
    let CAR_Y = 460;
    const PAINT = [['#2457f5', '#16389f'], ['#8a5cf6', '#5b30c4'], ['#12a594', '#0a6e63'], ['#ff9d2e', '#c96a00']];
    let lane, x, rows, dist, nextAt, passed, lastFree;
    const rr = (c, a, b, w, h, r) => { c.beginPath(); c.roundRect(a, b, w, h, r); c.fill(); };
    const car = (c, cx, cy, [main, dark], down) => {
      c.save(); c.translate(cx, cy); if (down) c.scale(1, -1);
      c.fillStyle = 'rgba(20,22,61,.3)'; rr(c, -19, -31, 46, 74, 12);
      c.fillStyle = '#14163d'; rr(c, -27, -26, 54, 16, 5); rr(c, -27, 14, 54, 16, 5);
      c.fillStyle = main; rr(c, -23, -38, 46, 76, 13);
      c.fillStyle = dark; rr(c, -18, -18, 36, 44, 9);
      c.fillStyle = '#c8f1ff'; rr(c, -15, -18, 30, 13, 5); rr(c, -13, 17, 26, 7, 3);
      c.fillStyle = '#fff6b0'; rr(c, -18, -37, 10, 6, 3); rr(c, 8, -37, 10, 6, 3);
      c.restore();
    };
    const spawn = () => {
      // Always leave one lane open, at most one lane away from the last open one
      const free = Math.max(0, Math.min(2, lastFree + Math.floor(Math.random() * 3) - 1));
      const both = Math.random() < Math.min(.75, Math.max(0, passed - 8) * .025);
      const others = [0, 1, 2].filter(l => l !== free);
      const cars = both ? others : [others[Math.floor(Math.random() * 2)]];
      rows.push({ y: -60, cars: cars.map(l => ({ l, p: PAINT[Math.floor(Math.random() * 4)] })), coin: Math.random() < .45 ? free : -1, passed: false });
      lastFree = free;
    };
    const go = d => { const n = Math.max(0, Math.min(2, lane + d)); if (n !== lane) { lane = n; api.sfx('flip'); } };
    return {
      start() { CAR_Y = api.H - 100; lane = 1; x = LANES[1]; rows = []; dist = 0; nextAt = 120; passed = 0; lastFree = 1; },
      tap(px) { go(px < api.W / 2 ? -1 : 1); },
      dir(d) { if (d === 'left') go(-1); if (d === 'right') go(1); },
      step(dt) {
        CAR_Y = api.H - 100;
        const speed = Math.min(560, 165 + passed * 5.5);
        dist += speed * dt; x += (LANES[lane] - x) * Math.min(1, dt * 17);
        if (dist > nextAt) { spawn(); nextAt = dist + 215 + speed * .12 + Math.max(0, 90 - passed * 4); }
        for (const r of rows) {
          r.y += speed * dt;
          if (r.coin >= 0 && Math.abs(r.y - CAR_Y) < 46 && Math.abs(LANES[r.coin] - x) < 34) { r.coin = -1; api.add(2); api.sfx('good'); }
          if (Math.abs(r.y - CAR_Y) < 68 && r.cars.some(k => Math.abs(LANES[k.l] - x) < 40)) { api.sfx('bad'); api.over(); return; }
          if (!r.passed && r.y > CAR_Y + 70) { r.passed = true; passed++; api.add(1); }
        }
        rows = rows.filter(r => r.y < api.H + 80);
      },
      draw(c) {
        c.fillStyle = '#ffc64a'; c.fillRect(0, 0, api.W, api.H);
        // Cacti in columns out to both edges, however wide the screen is
        const side = (api.W - 360) / 2, n = Math.ceil((api.H + 150) / 130);
        const cactus = (x, y) => {
          c.fillStyle = '#e79a1f'; c.beginPath(); c.ellipse(x + 7, y + 8, 22, 12, 0, 0, 7); c.fill();
          c.fillStyle = '#2fae6b'; rr(c, x, y - 32, 14, 42, 7); rr(c, x - 10, y - 16, 12, 18, 6); rr(c, x + 12, y - 24, 12, 18, 6);
        };
        for (let k = 0; k * 105 < side + 40; k++) for (let i = 0; i < n; i++) {
          const y = (i * 130 + k * 83 + dist) % (n * 130) - 90;
          if ((i + k) % 2) cactus(side + 14 - k * 105, y); else cactus(side + 332 + k * 105, y);
        }
        c.save(); c.translate(side, 0);
        c.fillStyle = '#fff'; c.fillRect(46, 0, 268, api.H);
        c.fillStyle = '#4b4f7d'; c.fillRect(54, 0, 252, api.H);
        c.fillStyle = '#d9dcff';
        for (let y = dist % 80 - 80; y < api.H; y += 80) { c.fillRect(135, y, 6, 42); c.fillRect(219, y, 6, 42); }
        for (const r of rows) {
          if (r.coin >= 0) {
            c.fillStyle = '#d99a00'; c.beginPath(); c.arc(LANES[r.coin], r.y + 3, 18, 0, 7); c.fill();
            c.fillStyle = '#ffd02e'; c.beginPath(); c.arc(LANES[r.coin], r.y, 18, 0, 7); c.fill();
            c.fillStyle = '#fff3b8'; rr(c, LANES[r.coin] - 4, r.y - 10, 8, 20, 4);
          }
          for (const k of r.cars) car(c, LANES[k.l], r.y, k.p, true);
        }
        c.save(); c.translate(x, CAR_Y); c.rotate((LANES[lane] - x) / 260); c.translate(-x, -CAR_Y);
        car(c, x, CAR_Y, ['#ff4d86', '#c92560'], false); c.restore();
        c.restore();
      }
    };
  }
});
