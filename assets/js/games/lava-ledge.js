/* Lava Ledge: the car never stops and turns round at every wall. Jump from ledge to ledge while the lava climbs. */
GML.register('lava-ledge', {
  title: 'Lava Ledge',
  hint: 'Tap or press space to jump up to the next ledge. The car turns by itself at the walls.',
  create(api) {
    const K = GML.kit, U = GML.ui, GAP = 92; let car, ledges, lava, best, cam, t, fx, w, gems, wheel;
    const add = () => { const n = ledges.length, g = n < 2 ? null : { x: K.r(.18, .82), w: Math.min(.36, .2 + n * .003) }; ledges.push({ g, rock: n > 9 && Math.random() < .28 ? K.pick([.3, .7]) : 0, gem: n > 1 && Math.random() < .55 ? K.r(.15, .85) : 0, slow: n > 14 && n % 6 === 0 }); };
    return {
      start() { w = Math.min(api.W, 520); ledges = []; for (let i = 0; i < 16; i++) add(); car = { x: w * .3, y: 0, v: 1, vy: 0, on: true, n: 0 }; lava = -230; best = 0; cam = 0; t = 0; fx = K.fx(); gems = 0; wheel = 0; },
      tap() { if (car.on) { car.vy = 455; car.on = false; api.sfx('tap'); } },
      step(dt) {
        t += dt; fx.step(dt); w = Math.min(api.W, 520); const sp = Math.min(270, 165 + best * 1.7); car.x += car.v * sp * dt; wheel += sp * dt / 9; if (car.x < 24) { car.x = 24; car.v = 1; } if (car.x > w - 24) { car.x = w - 24; car.v = -1; } while (ledges.length < best + 18) add();
        const oy = car.y; if (!car.on) { car.vy -= 950 * dt; car.y += car.vy * dt; } const solid = n => { const l = ledges[n]; return l && !(l.g && Math.abs(car.x - l.g.x * w) < l.g.w * w / 2 - 4); };
        if (car.on) { if (!solid(car.n)) { car.on = false; car.vy = 0; } } else if (car.vy <= 0) { const n = Math.floor(oy / GAP + .001); if (n >= 0 && car.y <= n * GAP && oy >= n * GAP - .5 && solid(n)) { car.y = n * GAP; car.vy = 0; car.on = true; car.n = n; if (n > best) { api.add(n - best); best = n; } } }
        const l = ledges[Math.round(car.y / GAP)]; if (l && Math.abs(car.y - Math.round(car.y / GAP) * GAP) < 26) { if (l.gem && Math.abs(l.gem * w - car.x) < 26) { l.gem = 0; gems++; api.add(3); api.sfx('good'); lava -= 14; } if (l.rock && Math.abs(l.rock * w - car.x) < 28 && car.on) { l.rock = 0; car.v *= -1; api.sfx('bad'); fx.burst(car.x, -car.y, '#6b5a5a', 8); } }
        const near = best * GAP - lava; lava += Math.min(62, 14 + best * .75 + Math.max(0, near - 420) * .25) * dt; cam += (Math.max(car.y, best * GAP - 60) - cam) * Math.min(1, dt * 4); if (car.y < lava - 4) { api.sfx('bad'); api.over('The lava caught up. You climbed ' + best + (best === 1 ? ' ledge.' : ' ledges.')); }
      },
      draw(c) {
        const W = api.W, H = api.H, x0 = (W - w) / 2, X = x => x0 + x, Y = y => H * .62 - (y - cam); K.sky(c, api, '#3b1c3a', '#a1383a'); for (let i = 0; i < 24; i++) K.disc(c, i * 131 % W, ((i * 97 - t * (20 + i % 5 * 9)) % H + H) % H, 1.5 + i % 3, '#ff9d4a'); c.fillStyle = '#4b2b3c'; c.fillRect(0, 0, x0, H); c.fillRect(x0 + w, 0, x0 + 2, H); for (let i = 0; i < H / 60 + 2; i++) { const y = (i * 60 + cam * 1) % (H + 60) - 60; K.poly(c, [[x0, y], [x0 + 12, y + 30], [x0, y + 60]], '#4b2b3c'); K.poly(c, [[x0 + w, y], [x0 + w - 12, y + 30], [x0 + w, y + 60]], '#4b2b3c'); }
        ledges.forEach((l, n) => { const y = Y(n * GAP); if (y < -30 || y > H + 40) return; const part = (a, b) => { if (b - a < 2) return; U.box(c, X(a), y, b - a, 20, 5, '#7a5560'); U.box(c, X(a), y, b - a, 7, 4, n % 10 === 0 && n ? '#ffd43b' : '#c98f7e'); }; if (l.g) { part(0, (l.g.x - l.g.w / 2) * w); part((l.g.x + l.g.w / 2) * w, w); } else part(0, w); if (l.gem) K.poly(c, [[X(l.gem * w), y - 34], [X(l.gem * w) + 9, y - 23], [X(l.gem * w), y - 10], [X(l.gem * w) - 9, y - 23]], '#5ff0e0'); if (l.rock) K.poly(c, [[X(l.rock * w) - 15, y], [X(l.rock * w) - 8, y - 20], [X(l.rock * w) + 7, y - 22], [X(l.rock * w) + 15, y]], '#5b4450'); if (n % 10 === 0 && n) U.text(c, String(n), X(20), y + 13, 14, '#fff'); });
        c.save(); c.translate(X(car.x), Y(car.y)); c.scale(car.v, 1); c.rotate(car.on ? 0 : -car.vy * .0006); U.box(c, -21, -20, 42, 13, 5, '#2fb5a5'); U.box(c, -12, -31, 22, 13, 5, '#2fb5a5'); U.box(c, -4, -28, 12, 8, 3, '#d9fbff'); K.disc(c, 20, -14, 3, '#fff3a0'); for (const s of [-12, 12]) { K.disc(c, s, -7, 8, '#241526'); K.disc(c, s, -7, 3.5, '#c9b9c4'); } c.restore();
        const ly = Y(lava); c.fillStyle = '#ff5a1f'; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W + 12; x += 12) c.lineTo(x, ly + Math.sin(x / 30 + t * 3) * 6); c.lineTo(W, H); c.fill(); c.fillStyle = '#ffc02e'; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W + 12; x += 12) c.lineTo(x, ly + 22 + Math.sin(x / 40 - t * 2) * 7); c.lineTo(W, H); c.fill(); c.save(); c.translate(X(0), Y(0)); fx.draw(c); c.restore(); U.text(c, 'Ledge ' + best, 16, 28, 20, '#fff', 'left');
      }
    };
  }
});
