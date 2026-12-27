/* Mud Hippo Rally: big wheels, deep mud. Mud makes you slow and heavy until you drive through water. */
GML.register('mud-hippo-rally', {
  title: 'Mud Hippo Rally',
  hint: 'Hold the left or right side, or the arrow keys, to steer. Mud slows you down. Water washes it off.',
  create(api) {
    const K = GML.kit, U = GML.ui, COL = ['#ff8f3d', '#3d8bff', '#53b04a', '#b352c9'];
    const g = K.track(api, { rivals: 3, laps: 2, width: 150, ground: '#b98b4e', road: '#96693a', edge: '#7d532c',
      decor(c, x, y, n) { if (n % 2) { K.disc(c, x, y, 24, '#6f8f3a'); K.disc(c, x - 7, y - 7, 15, '#86a84a'); } else { K.oval(c, x, y, 26, 18, '#8a7a68'); K.oval(c, x - 5, y - 5, 16, 9, '#a59482'); } },
      racer(c, i, t, r) { for (const a of [-17, 17]) for (const s of [-1, 1]) { U.box(c, a - 10, s * 19 - 7, 20, 14, 4, '#2b2430'); for (let k = 0; k < 3; k++) { c.fillStyle = '#5b5060'; c.fillRect(a - 9 + ((k * 7 + t * 40) % 20), s * 19 - 7, 2.5, 14); } } U.box(c, -25, -13, 50, 26, 7, COL[i]); U.box(c, -20, -10, 17, 20, 5, 'rgba(0,0,0,.2)'); K.oval(c, 5, 0, 14, 11, '#9a86a8'); K.oval(c, 15, 0, 8, 9, '#b7a3c4'); K.disc(c, 18, -4, 1.8, '#4a3a55'); K.disc(c, 18, 4, 1.8, '#4a3a55'); K.disc(c, 3, -9, 3.5, '#9a86a8'); K.disc(c, 3, 9, 3.5, '#9a86a8'); if (r.mud > .1) for (let k = 0; k < 9; k++) K.disc(c, (k * 17) % 48 - 24, (k * 11) % 28 - 14, 5 * r.mud, '#5a3a1e'); },
      spots: [{ k: 'mud', r: 38, draw: c => { K.oval(c, 0, 0, 42, 30, '#5a3a1e'); K.oval(c, -8, -5, 22, 13, '#6d4826'); K.disc(c, 16, 6, 5, '#7d5630'); } }, { k: 'mud', r: 34, draw: c => { K.oval(c, 0, 0, 38, 26, '#5a3a1e'); K.oval(c, 6, -4, 18, 10, '#6d4826'); } }, { k: 'water', r: 32, draw: (c, s, t) => { K.oval(c, 0, 0, 36, 24, '#58b4d9'); c.strokeStyle = '#c7efff'; c.lineWidth = 2; c.beginPath(); c.ellipse(0, 0, 10 + t * 14 % 20, 6 + t * 9 % 13, 0, 0, 7); c.stroke(); } }, { k: 'melon', r: 26, draw: (c, s) => { if (!s.t) { K.disc(c, 0, 0, 14, '#2f9e4f'); K.line(c, [[-9, -8], [-9, 8]], 3, '#1b6e35'); K.line(c, [[2, -12], [2, 12]], 3, '#1b6e35'); } } }],
      hit(r, s, dt, top, fx) { if (s.k === 'mud') { r.mud = Math.min(1, r.mud + dt * 1.1); if (Math.random() < .4) fx.burst(r.x, r.y, '#5a3a1e', 2, 130); return top * .62; } if (s.k === 'water') { r.mud = Math.max(0, r.mud - dt * 4); if (Math.random() < .4) fx.burst(r.x, r.y, '#bfefff', 2, 130); return top; } if (!r.i && !s.t) { s.t = 1; api.add(5); r.v += 90; api.sfx('good'); fx.burst(r.x, r.y, '#ff4d5e', 12); } },
      step(r, dt) { r.v *= 1 - r.mud * .55 * dt; r.mud = Math.max(0, r.mud - dt * .02); } });
    const d = g.draw; g.draw = c => { d(c); K.bar(c, api.W / 2 - 60, api.H - 44, 120, g.S.me.mud, '#8a5a2e', 'Mud on the wheels'); }; g.dir = () => {}; return g;
  }
});
