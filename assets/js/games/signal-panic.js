/* Signal Panic: you are the traffic lights. Let everyone through, and never let two directions meet. */
GML.register('signal-panic', {
  title: 'Signal Panic',
  hint: 'Tap a road, or press an arrow key, to stop its traffic or let it go. Don\'t let anyone wait too long.',
  create(api) {
    const K = GML.kit, U = GML.ui, D = [[0, 1], [-1, 0], [0, -1], [1, 0]], NAME = ['up', 'right', 'down', 'left']; let go, cars, t, next, passed, fx, crash, S;
    // Road i enters from the top, right, bottom or left. s is the distance to the middle of the junction.
    const lane = i => [[-18, 0], [0, -18], [18, 0], [0, 18]][i], pos = o => { const [dx, dy] = D[o.i], [lx, ly] = lane(o.i); return [lx - dx * o.s, ly - dy * o.s]; };
    const flip = i => { go[i] = !go[i]; api.sfx('flip'); };
    return {
      start() { S = Math.max(1, Math.min(api.W, api.H) / 420); go = [true, false, true, false]; cars = []; t = 0; next = .4; passed = 0; fx = K.fx(); crash = 0; },
      tap(x, y) { const dx = x - api.W / 2, dy = y - api.H / 2; flip(Math.abs(dx) / api.W > Math.abs(dy) / api.H ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0)); }, dir(d) { flip(NAME.indexOf(d)); },
      step(dt) {
        fx.step(dt); if (crash) { crash += dt; if (crash > 1) api.over('Crunch! You guided ' + passed + ' cars through.', 'Crash'); return; } t += dt; next -= dt; const far = Math.max(api.W, api.H) / 2 / S + 60;
        if (next < 0) { const i = K.int(0, 3), last = cars.filter(o => o.i === i).reduce((m, o) => Math.max(m, o.s + o.l), 0); if (last < far + 20) cars.push({ i, s: far + 30, v: 120, l: Math.random() < .2 ? 58 : 34, c: K.int(0, 5), w: 0, bus: false }); next = Math.max(.55, 1.9 - passed * .016) * K.r(.7, 1.3); }
        const by = [0, 1, 2, 3].map(i => cars.filter(o => o.i === i).sort((a, b) => a.s - b.s));
        for (const l of by) l.forEach((o, n) => { const f = l[n - 1]; let top = 135 + Math.min(70, passed * .7); if (!go[o.i] && o.s - o.l / 2 > 50 && o.s - o.l / 2 < 72 + o.v * .32) top = 0; if (f && o.s - f.s < (o.l + f.l) / 2 + 12 + o.v * .1) top = Math.min(top, f.v * .9); o.v += (top - o.v) * Math.min(1, dt * (top < o.v ? 9 : 2.6)); if (top === 0 && o.s - o.l / 2 < 52) o.v = 0; o.s -= o.v * dt; if (o.v < 12) o.w += dt; else o.w = Math.max(0, o.w - dt * .5); if (!o.p && o.s < -50) { o.p = true; passed++; api.add(1); if (passed % 10 === 0) api.sfx('good'); } });
        cars = cars.filter(o => o.s > -far - 70); const mid = cars.filter(o => Math.abs(o.s) < 52 + o.l / 2); for (const a of mid) for (const b of mid) if ((a.i - b.i) % 2 && a.i < b.i) { const [ax, ay] = pos(a), [bx, by2] = pos(b), va = a.i % 2, vb = b.i % 2; if (Math.abs(ax - bx) < (va ? a.l : 20) / 2 + (vb ? b.l : 20) / 2 - 3 && Math.abs(ay - by2) < (va ? 20 : a.l) / 2 + (vb ? 20 : b.l) / 2 - 3) { crash = .001; api.sfx('bad'); fx.burst((ax + bx) / 2, (ay + by2) / 2, '#ffb52e', 26, 220); return; } }
        if (cars.some(o => o.w > 15)) { api.sfx('bad'); api.over('Someone waited too long and got out to shout. You guided ' + passed + ' cars through.', 'Traffic jam'); }
      },
      draw(c) {
        const W = api.W, H = api.H; S = Math.max(1, Math.min(W, H) / 420); c.fillStyle = '#8cc978'; c.fillRect(0, 0, W, H); c.save(); c.translate(W / 2, H / 2); c.scale(S, S); const w = W / 2 / S + 9, h = H / 2 / S + 9; for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) for (let i = 0; i < 8; i++) for (let j = 0; j < 5; j++) { const x = sx * (88 + i * 92), y = sy * (88 + j * 92), n = (i * 3 + j * 5 + sx + sy * 2 + 9) % 4; if (n < 2) { U.box(c, x - 28, y - 28, 56, 56, 6, ['#e79a7c', '#7ea6d8'][n]); U.box(c, x - 20, y - 20, 40, 40, 4, ['#f5b79d', '#a3c3ea'][n]); K.line(c, [[x - 20, y], [x + 20, y]], 2, 'rgba(0,0,0,.15)'); } else { K.disc(c, x, y, 21, '#5fa352'); K.disc(c, x - 5, y - 5, 13, '#74b866'); } }
        c.fillStyle = '#5a5f78'; c.fillRect(-38, -h, 76, h * 2); c.fillRect(-w, -38, w * 2, 76); c.setLineDash([14, 12]); K.line(c, [[0, -h], [0, -46]], 2.5, '#f4e9a0'); K.line(c, [[0, 46], [0, h]], 2.5, '#f4e9a0'); K.line(c, [[-w, 0], [-46, 0]], 2.5, '#f4e9a0'); K.line(c, [[46, 0], [w, 0]], 2.5, '#f4e9a0'); c.setLineDash([]);
        for (let i = 0; i < 4; i++) { c.save(); c.rotate(i * Math.PI / 2); K.line(c, [[-34, -46], [-3, -46]], 5, go[i] ? '#49d17a' : '#ff4d5e'); c.restore(); } const COL = ['#ffcf3f', '#ff7a5c', '#5cc8ff', '#c08bff', '#fff', '#5fd0a0'];
        for (const o of cars) { const [x, y] = pos(o); c.save(); c.translate(x, y); c.rotate(Math.atan2(D[o.i][1], D[o.i][0])); U.box(c, -o.l / 2, -9, o.l, 20, 5, 'rgba(0,0,0,.25)'); U.box(c, -o.l / 2, -10, o.l, 20, 5, COL[o.c]); U.box(c, o.l / 2 - 15, -8, 7, 16, 2, '#34406e'); if (o.l > 40) for (let k = 0; k < 3; k++) U.box(c, -o.l / 2 + 5 + k * 11, -7, 8, 14, 2, 'rgba(0,0,0,.16)'); c.restore(); if (o.w > 6) { K.disc(c, x, y - 20, 9, o.w > 11 ? '#ff2e4d' : '#ffb52e'); U.text(c, '!', x, y - 19, 14, '#fff'); } }
        for (let i = 0; i < 4; i++) { const [dx, dy] = D[i], x = -dx * 62 + (dy ? -dy * 56 : 0), y = -dy * 62 + (dx ? dx * 56 : 0) * (i === 1 ? 1 : 1); U.box(c, x - 11, y - 19, 22, 38, 6, '#2b2f45'); K.disc(c, x, y - 9, 6.5, go[i] ? '#5a2a35' : '#ff4d5e'); K.disc(c, x, y + 9, 6.5, go[i] ? '#49d17a' : '#22483a'); } fx.draw(c); c.restore(); U.box(c, 10, 10, 120, 34, 10, 'rgba(30,30,60,.55)'); U.text(c, passed + ' through', 70, 28, 17, '#fff');
      }
    };
  }
});
