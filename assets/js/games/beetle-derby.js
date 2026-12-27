/* Beetle Derby: shiny beetles race round a garden. Opening your wings lifts you over trouble. */
GML.register('beetle-derby', {
  title: 'Beetle Derby',
  hint: 'Hold the left or right side, or the arrow keys, to steer. Press space, or tap the wing bar, to fly for a moment.',
  create(api) {
    const K = GML.kit, COL = ['#1f9d8f', '#e4572e', '#7a4fc0', '#e0a526', '#c23b75'];
    const g = K.track(api, { rivals: 4, laps: 2, width: 120, ground: '#7dbb5e', road: '#c79a68', edge: '#a87848',
      decor(c, x, y, n) { if (n % 3 === 0) { for (let i = 0; i < 6; i++) K.disc(c, x + Math.cos(i * 1.05) * 15, y + Math.sin(i * 1.05) * 15, 11, ['#ff8fb8', '#ffe066', '#fff'][n % 9 / 3 | 0]); K.disc(c, x, y, 9, '#e08a1f'); } else if (n % 3 === 1) { for (let i = 0; i < 5; i++) K.oval(c, x + i * 7 - 14, y, 4, 19, '#5c9c42', (i - 2) * .3); } else { K.disc(c, x, y, 17, '#a9a39a'); K.disc(c, x - 4, y - 4, 11, '#c2bcb2'); } },
      racer(c, i, t, r) { const w = Math.sin(t * 22) * 4; for (const s of [-1, 1]) for (const k of [-8, 0, 8]) K.line(c, [[k, s * 8], [k + (k % 16 ? w : -w) * .6, s * 17]], 2.5, '#2a1a2e'); if (r.air) for (const s of [-1, 1]) K.oval(c, -6, s * 15, 18, 8, 'rgba(255,255,255,.75)', s * .5); K.disc(c, 14, 0, 8, '#2a1a2e'); K.line(c, [[20, -3], [27, -8]], 2, '#2a1a2e'); K.line(c, [[20, 3], [27, 8]], 2, '#2a1a2e'); K.oval(c, -2, 0, 17, 12.5, COL[i]); K.oval(c, -5, -5, 8, 3, 'rgba(255,255,255,.45)'); K.line(c, [[-18, 0], [12, 0]], 1.8, 'rgba(0,0,0,.4)'); if (!i) { c.strokeStyle = '#fff'; c.lineWidth = 2.5; c.beginPath(); c.ellipse(-2, 0, 20, 15.5, 0, 0, 7); c.stroke(); } },
      spots: [{ k: 'root', r: 22, draw: c => { K.line(c, [[-24, -4], [-6, 5], [10, -5], [26, 3]], 11, '#6b4326'); K.line(c, [[-20, -6], [-6, 2], [10, -8]], 3, '#8f6140'); } }, { k: 'dew', r: 22, draw: c => { K.oval(c, 0, 0, 22, 16, 'rgba(150,220,255,.8)'); K.oval(c, -6, -5, 7, 4, '#fff'); } }, { k: 'leaf', r: 24, draw: c => { K.oval(c, 0, 0, 25, 13, '#4fae5a'); K.line(c, [[-22, 0], [22, 0]], 2, '#e6ffd9'); K.poly(c, [[4, -6], [14, 0], [4, 6]], '#e6ffd9'); } }],
      hit(r, s, dt, top, fx) { if (s.k === 'root') { if (r.v > 90) { r.v *= .5; if (!r.i) { api.sfx('bad'); fx.burst(r.x, r.y, '#8f6140', 6); } } return top * .5; } if (s.k === 'dew') { r.a += Math.sin(r.x * .1) * 2.2 * dt; return top; } if (!r.i && r.v < 300) api.sfx('good'); r.v = Math.max(r.v, 330); return 330; },
      power(r, fx) { if (r.power < 1) return; r.power = 0; r.air = 1.1; r.v += 60; api.sfx('flip'); fx.burst(r.x, r.y, '#fff', 8); }, step(r, dt) { r.power = Math.min(1, r.power + dt / 5); } });
    const tap = g.tap; g.tap = (x, y) => { if (y > api.H - 60 && Math.abs(x - api.W / 2) < 90) tap(); }; g.dir = () => {}; return g;
  }
});
