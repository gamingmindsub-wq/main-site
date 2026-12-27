/* Moon Bowl Speedway: lap a crater. Hold to pull in towards the middle, let go to float out to the rim. */
GML.register('moon-bowl-speedway', {
  title: 'Moon Bowl Speedway',
  hint: 'Hold the screen or space to pull towards the middle. Let go to drift out. Miss the rocks.',
  create(api) {
    const K = GML.kit, U = GML.ui; let a, r, vr, rocks, stars, t, hearts, safe, lap, fx, rival, trail;
    const place = n => { const g = a + K.r(1.4, 5.6), q = K.r(.42, .95); if (rocks.concat(stars).some(o => Math.abs(K.turn(o.a, g)) < .32 && Math.abs(o.r - q) < .2)) return n > 20 ? null : place(n + 1); return { a: g, r: q, s: K.r(.8, 1.3) }; };
    const speed = () => Math.min(2.1, .95 + lap * .055);
    return {
      start() { a = 0; r = .7; vr = 0; rocks = []; stars = []; t = 0; hearts = 3; safe = 0; lap = 0; fx = K.fx(); trail = []; rival = { a: 1.2, r: .8, w: 0 }; for (let i = 0; i < 2; i++) { const o = place(0); if (o) rocks.push(o); } for (let i = 0; i < 3; i++) { const o = place(0); if (o) stars.push(o); } },
      tap() {}, step(dt) {
        t += dt; fx.step(dt); safe = Math.max(0, safe - dt); const pull = api.fingers.size || api.held.has('space') || api.held.has('up'), old = Math.floor(a / 6.2832); vr += ((pull ? -1.5 : 1.15) - vr * 1.4) * dt; r += vr * dt; a += speed() * (1.25 - r * .3) * dt;
        if (r < .36) { r = .36; vr = Math.max(0, vr); } const hurt = () => { if (safe) return; hearts--; safe = 1.5; api.sfx('bad'); if (!hearts) api.over('You drove ' + lap + (lap === 1 ? ' lap' : ' laps') + ' round the crater.'); };
        if (r > 1) { r = .97; vr = -.75; hurt(); if (!hearts) return; } if (Math.floor(a / 6.2832) > old) { lap++; api.add(10); api.sfx('win'); const o = rocks.length < 11 && place(0); if (o) rocks.push(o); rocks.forEach(q => { if (Math.random() < .25) { const n = place(0); if (n) Object.assign(q, n); } }); }
        const near = o => Math.hypot(K.turn(o.a, a) * r, o.r - r); for (const o of rocks) if (near(o) < .062 * o.s + .03) { hurt(); if (!hearts) return; }
        for (const o of stars) if (near(o) < .1) { api.add(3); api.sfx('good'); const n = place(0); if (n) Object.assign(o, n); else o.a += 2; }
        rival.a += speed() * .93 * dt; rival.w += dt; rival.r = .68 + .2 * Math.sin(rival.w * .9); if (near(rival) < .075) { rival.a += .16; vr += rival.r > r ? -.35 : .35; api.sfx('tap'); }
        trail.push({ a, r, t: 0 }); trail.forEach(p => { p.t += dt * 2; }); trail = trail.filter(p => p.t < 1);
      },
      draw(c) {
        const W = api.W, H = api.H, R = Math.min(W * .47, H * .43), sq = W > H ? .86 : .96, X = (g, q) => W / 2 + Math.cos(g) * q * R, Y = (g, q) => H * .53 + Math.sin(g) * q * R * sq; c.fillStyle = '#0d1030'; c.fillRect(0, 0, W, H); for (let i = 0; i < 70; i++) K.disc(c, i * 137 % W, i * 89 % H, .7 + i % 3 * .5, '#cfd6ff'); K.disc(c, W * .14, H * .17, 26, '#4aa3e0'); K.oval(c, W * .14 - 4, H * .17 + 4, 14, 8, '#6cc07a', .5);
        for (const [q, f] of [[1.09, '#8d8ba6'], [1.03, '#b9b7cf'], [.99, '#9b99b5'], [.78, '#8a88a6'], [.58, '#7a7898'], [.36, '#5e5c7d'], [.3, '#46446a']]) K.oval(c, W / 2, H * .53, R * q, R * q * sq, f); c.strokeStyle = '#ffd43b'; c.setLineDash([14, 12]); c.lineWidth = 3; c.beginPath(); c.ellipse(W / 2, H * .53, R, R * sq, 0, 0, 7); c.stroke(); c.setLineDash([]); K.line(c, [[X(0, .37), Y(0, .37)], [X(0, .98), Y(0, .98)]], 4, '#fff'); U.text(c, 'Lap ' + (lap + 1), W / 2, H * .53, R * .15, '#dcd9f5');
        for (const p of trail) K.disc(c, X(p.a, p.r), Y(p.a, p.r), 5 * (1 - p.t), 'rgba(120,230,255,.6)'); for (const o of rocks) { const x = X(o.a, o.r), y = Y(o.a, o.r), s = R * .062 * o.s; K.oval(c, x, y + s * .5, s * 1.1, s * .6, 'rgba(0,0,0,.3)'); K.poly(c, [[x - s, y + s * .4], [x - s * .6, y - s * .7], [x + s * .3, y - s], [x + s, y - s * .1], [x + s * .6, y + s * .7]], '#4b4963'); K.poly(c, [[x - s * .6, y - s * .7], [x + s * .3, y - s], [x, y]], '#6d6b88'); }
        for (const o of stars) { const x = X(o.a, o.r), y = Y(o.a, o.r) + Math.sin(t * 4 + o.a) * 2; K.poly(c, [...Array(10)].map((_, i) => [x + Math.sin(i * .628) * (i % 2 ? 5 : 11), y - Math.cos(i * .628) * (i % 2 ? 5 : 11)]), '#ffd43b'); }
        const buggy = (g, q, f) => { c.save(); c.translate(X(g, q), Y(g, q)); c.rotate(g + Math.PI / 2); const s = R / 260; c.scale(s, s); for (const [i, j] of [[-10, -11], [10, -11], [-10, 11], [10, 11]]) K.disc(c, i, j, 6, '#22203a'); U.box(c, -16, -9, 32, 18, 7, f); K.disc(c, 3, 0, 8, '#e6f7ff'); K.disc(c, 5, -2, 3, '#5a6b9c'); K.disc(c, 17, -5, 2.5, '#ffe9a0'); K.disc(c, 17, 5, 2.5, '#ffe9a0'); c.restore(); }; buggy(rival.a, rival.r, '#b06be0'); if (!(safe && Math.floor(safe * 10) % 2)) buggy(a, r, '#ff7a3d'); fx.draw(c); K.hearts(c, hearts);
      }
    };
  }
});
