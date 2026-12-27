/* Dash Hop: an endless runner with a double jump. */
GML.register('dash-hop', {
  title: 'Dash Hop',
  hint: 'Tap or press space to jump. Tap again in the air for a double jump.',
  create(api) {
    let X = 80, FLOOR = 470, y, v, jumps, things, dist, nextAt, passed, spin, k = 1;
    const measure = () => { X = Math.max(80, Math.min(220, api.W * .2)); FLOOR = api.H - 90; };
    const rr = (c, a, b, w, h, r) => { c.beginPath(); c.roundRect(a, b, w, h, r); c.fill(); };
    return {
      start() { measure(); y = 0; v = 0; jumps = 0; things = []; dist = 0; nextAt = 260; passed = 0; spin = 0; k = .68; },
      tap() {
        if (jumps > 1) return;
        v = (jumps ? 640 : 760) * k; jumps++; spin = jumps > 1 ? 1 : 0; api.sfx('tap');
      },
      step(dt) {
        measure();
        const speed = Math.min(560, 205 + passed * 5);
        k = Math.max(.68, Math.min(1, speed / 360)); // jumps float for longer while the run is slow
        dist += speed * dt; spin = Math.max(0, spin - dt * 2.2);
        if (jumps || y > 0) { v -= 2200 * k * k * dt; y += v * dt; if (y <= 0) { y = 0; v = 0; jumps = 0; } }
        if (dist > nextAt) {
          const n = Math.random() < Math.min(.45, Math.max(0, passed - 10) * .02) ? 2 : 1, h = n > 1 ? 34 : 28 + Math.random() * Math.min(40, 8 + passed * 2);
          things.push({ x: api.W + 60, w: n * 34, h, coin: false, n });
          if (Math.random() < .5) things.push({ x: api.W + 60 + n * 17, w: 0, h: h + 78, coin: true });
          nextAt = dist + speed * (1 + Math.max(0, .5 - passed * .02) + Math.random() * .75);
        }
        for (const t of things) {
          t.x -= speed * dt;
          if (t.coin) {
            if (!t.got && Math.abs(t.x - X) < 32 && Math.abs(t.h - y - 24) < 38) { t.got = true; api.add(2); api.sfx('good'); }
          } else {
            if (t.x < X + 13 && t.x + t.w > X - 13 && y < t.h - 5) { api.sfx('bad'); api.over(); return; }
            if (!t.done && t.x + t.w < X - 14) { t.done = true; passed++; api.add(1); }
          }
        }
        things = things.filter(t => t.x > -90 && !t.got);
      },
      draw(c) {
        measure();
        const g = c.createLinearGradient(0, 0, 0, FLOOR);
        g.addColorStop(0, '#ff7a59'); g.addColorStop(1, '#ffd98a');
        c.fillStyle = g; c.fillRect(0, 0, api.W, api.H);
        c.fillStyle = '#fff0bd'; c.beginPath(); c.arc(api.W * .72, FLOOR - 150, 62, 0, 7); c.fill();
        // Two rows of rooftops, the far one slower
        for (const [col, f, step, base] of [['#f59b6c', .15, 92, 150], ['#d9605a', .35, 120, 84]]) {
          c.fillStyle = col;
          const n = Math.ceil(api.W / step) + 2, span = n * step;
          for (let i = 0; i < n; i++) {
            const h = base + (i * 53 % 70), a = ((i * step - dist * f) % span + span) % span - step;
            c.fillRect(a, FLOOR - h, step - 14, h); c.fillRect(a + 14, FLOOR - h - 16, 16, 18);
          }
        }
        c.fillStyle = '#1b122f'; c.fillRect(0, FLOOR, api.W, 100);
        c.fillStyle = '#ff2e4d'; c.fillRect(0, FLOOR, api.W, 10);
        c.fillStyle = '#3a2f57';
        for (let a = -(dist % 90); a < api.W; a += 90) rr(c, a, FLOOR + 36, 46, 9, 4);
        for (const t of things) {
          if (t.coin) {
            c.fillStyle = '#d99a00'; c.beginPath(); c.arc(t.x, FLOOR - t.h + 3, 14, 0, 7); c.fill();
            c.fillStyle = '#ffd02e'; c.beginPath(); c.arc(t.x, FLOOR - t.h, 14, 0, 7); c.fill();
            c.fillStyle = '#fff3b8'; rr(c, t.x - 3, FLOOR - t.h - 8, 6, 16, 3);
          } else for (let i = 0; i < t.n; i++) {
            const a = t.x + i * 34;
            c.fillStyle = '#0a6e63'; rr(c, a, FLOOR - t.h, 32, t.h, 5);
            c.fillStyle = '#14b8a4'; rr(c, a + 4, FLOOR - t.h + 4, 24, t.h - 8, 3);
            c.strokeStyle = '#0a6e63'; c.lineWidth = 5; c.beginPath(); c.moveTo(a + 5, FLOOR - 5); c.lineTo(a + 27, FLOOR - t.h + 5); c.stroke();
          }
        }
        // The runner: a small robot
        c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(X, FLOOR + 5, 20 - Math.min(10, y / 14), 4, 0, 0, 7); c.fill();
        c.save(); c.translate(X, FLOOR - y - 26); c.rotate(spin * Math.PI * 2);
        const leg = y ? 4 : Math.sin(dist / 16) * 8;
        c.strokeStyle = '#1b122f'; c.lineWidth = 6; c.lineCap = 'round';
        c.beginPath(); c.moveTo(-6, 12); c.lineTo(-6 + leg, 23); c.moveTo(6, 12); c.lineTo(6 - leg, 23); c.stroke();
        c.fillStyle = '#2457f5'; rr(c, -17, -22, 34, 37, 11);
        c.fillStyle = '#fff'; rr(c, -6, -15, 22, 15, 7);
        c.fillStyle = '#1b122f'; c.beginPath(); c.arc(3, -7, 3, 0, 7); c.arc(11, -7, 3, 0, 7); c.fill();
        c.strokeStyle = '#2457f5'; c.lineWidth = 3; c.beginPath(); c.moveTo(-3, -22); c.lineTo(-7, -31); c.stroke();
        c.fillStyle = '#ffd02e'; c.beginPath(); c.arc(-7, -33, 4, 0, 7); c.fill();
        c.restore();
      }
    };
  }
});
