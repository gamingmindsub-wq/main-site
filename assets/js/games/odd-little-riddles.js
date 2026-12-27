/* Odd Little Riddles: the answer is somewhere in the picture. Things can be tapped, and many can be dragged. */
GML.register('odd-little-riddles', {
  title: 'Odd Little Riddles',
  hint: 'Tap or drag things in the picture. The answer is always in there somewhere.',
  create(api) {
    const U = GML.ui; let n, items, wrong, won, held, hint, t, S, ox, oy, mind;
    const has = k => items.find(o => o.k === k), near = (a, b, d) => Math.hypot(a.x - b.x, a.y - b.y) < d;
    // The picture is 320 by 300. it(key, picture, x, y, size, can it be dragged)
    const it = (k, e, x, y, s = 60, drag = false, more = {}) => ({ k, e, x, y, s, drag, ...more });
    const num = (list, y = 262) => list.map((v, i) => it('n' + v, '', 160 + (i - (list.length - 1) / 2) * 62, y, 48, false, { label: v }));
    const R = [
      { q: 'Tap the one with four legs.', h: 'It does not have to be alive.', make: () => [it('a', '🕷️', 70, 90), it('b', '🐦', 240, 90), it('ok', '🪑', 80, 210), it('d', '🐌', 240, 210)], tap: k => k === 'ok' },
      { q: 'Tap the red button last.', h: 'What should come before last?', make: () => [it('red', '🔴', 160, 90, 76), it('g', '🟢', 80, 210, 76), it('b', '🔵', 240, 210, 76)], tap: k => { if (k === 'red') return !has('g') && !has('b'); items = items.filter(o => o.k !== k); return null; } },
      { q: 'There are three apples. You take two. How many do you have?', h: 'Not how many are left. How many do you have?', make: () => [it('x', '🍎', 80, 110, 66), it('x', '🍎', 160, 110, 66), it('x', '🍎', 240, 110, 66), ...num([0, 1, 2, 3])], tap: k => k === 'n2' || (k[0] === 'n' ? false : null) },
      { q: 'Wake the owl.', h: 'When do owls get up?', night: () => !has('sun') || has('sun').x < 14 || has('sun').x > 306 || has('sun').y < 8 || has('sun').y > 292, make: () => [it('sun', '☀️', 235, 70, 76, true), it('tree', '🌳', 100, 190, 150), it('owl', '🦉', 110, 160, 58, false, { zz: true })], tap: k => k === 'owl' ? false : null, drop: () => R[n].night() },
      { q: 'How many ducks are there?', h: 'Look behind things.', make: () => [it('x', '🦆', 60, 80), it('x', '🦆', 150, 60), it('x', '🦆', 250, 100), it('x', '🦆', 215, 190), it('bush', '🌳', 215, 180, 110, true), it('x', '🦆', 90, 170), ...num([4, 5, 6], 272)], tap: k => k === 'n5' || (k[0] === 'n' ? false : null) },
      { q: 'Make it rain.', h: 'One cloud is not enough.', make: () => [it('c1', '☁️', 80, 90, 90, true), it('c2', '☁️', 245, 110, 90, true), it('f', '🥀', 160, 240, 70)], drop: () => near(has('c1'), has('c2'), 48) },
      { q: 'Blow out the candle. You have no breath left.', h: 'Fire needs air.', make: () => [it('candle', '🕯️', 95, 190, 84), it('jar', '', 235, 180, 100, true, { jar: true })], tap: k => k === 'candle' ? false : null, drop: () => near(has('jar'), has('candle'), 34) },
      { q: 'Get the mouse to the cheese.', h: 'The cat would rather be playing.', make: () => [it('mouse', '🐁', 50, 210, 58, true), it('cat', '🐈', 165, 200, 84), it('cheese', '🧀', 275, 215, 54), it('yarn', '🧶', 60, 70, 50, true)], drop(k) { if (k === 'yarn' && near(has('yarn'), has('cat'), 60)) { const q = has('cat'); q.y = 75; q.x = 250; has('yarn').x = 205; has('yarn').y = 90; mind.busy = true; api.sfx('good'); } if (k === 'mouse' && near(has('mouse'), has('cheese'), 45)) return mind.busy ? true : false; return null; } },
      { q: 'Open the door.', h: 'Where do people hide a spare key?', make: () => [it('door', '🚪', 160, 110, 140), it('key', '🗝️', 160, 236, 40, true), it('mat', '', 160, 240, 120, true, { mat: true })], tap: k => k === 'door' ? false : null, drop: k => k === 'key' ? near(has('key'), has('door'), 60) || null : null },
      { q: 'Stop the snowman melting.', h: 'Make some shade.', make: () => [it('sun', '☀️', 235, 65, 80), it('snow', '⛄', 150, 205, 110), it('cloud', '☁️', 60, 70, 96, true)], drop: () => near(has('cloud'), has('sun'), 34) },
      { q: 'Which number is biggest?', h: 'Read it again. Biggest, not highest.', make: () => [it('n9', '', 70, 90, 40, false, { label: 9 }), it('n2', '', 190, 150, 130, false, { label: 2 }), it('n7', '', 70, 220, 56, false, { label: 7 }), it('n8', '', 282, 250, 34, false, { label: 8 })], tap: k => k === 'n2' },
      { q: 'The fish wants to go home.', h: 'What is missing from the bowl?', make: () => [it('tap', '🚰', 60, 80, 70, true), it('bowl', '', 215, 190, 130, false, { bowl: true }), it('fish', '🐠', 70, 230, 56, true)], drop(k) { if (k === 'tap' && near(has('tap'), has('bowl'), 90) && !mind.water) { mind.water = true; api.sfx('good'); } if (k === 'fish' && near(has('fish'), has('bowl'), 50)) return !!mind.water; return null; } }
    ];
    const load = i => { n = i; mind = {}; items = R[i].make(); wrong = 0; won = 0; held = null; hint = false; };
    const lay = () => { S = Math.min((api.W - 24) / 320, (api.H - 200) / 300); ox = (api.W - 320 * S) / 2; oy = 118 + Math.max(0, (api.H - 190 - 300 * S) / 2); };
    const judge = r => { if (r === true) { won = .001; api.add(Math.max(20, 100 - wrong * 20)); api.sfx('win'); } else if (r === false) { wrong++; t = .5; api.sfx('bad'); if (wrong > 1) hint = true; } };
    const help = () => ({ x: api.W / 2 - 50, y: api.H - 56, w: 100, h: 40, t: 'Hint' });
    return {
      calm: true,
      start() { t = 0; load(0); lay(); },
      tap(x, y) { if (won) return; lay(); if (U.on(help(), x, y)) { hint = true; wrong = Math.max(wrong, 1); return; } const px = (x - ox) / S, py = (y - oy) / S, o = [...items].reverse().find(o => Math.abs(px - o.x) < o.s * .52 && Math.abs(py - o.y) < o.s * (o.mat ? .3 : .52)); if (o) held = { o, dx: o.x - px, dy: o.y - py, sx: px, sy: py, far: false }; },
      move(x, y) { if (!held) return; const px = (x - ox) / S, py = (y - oy) / S; if (Math.hypot(px - held.sx, py - held.sy) > 7) held.far = true; if (held.far && held.o.drag) { held.o.x = Math.max(0, Math.min(320, px + held.dx)); held.o.y = Math.max(0, Math.min(300, py + held.dy)); } },
      up() { if (!held) return; const { o, far } = held; held = null; if (won) return; if (far && o.drag) { if (R[n].drop) judge(R[n].drop(o.k) || (R[n].drop.length ? null : null)); if (R[n].drop && o.k === 'mouse' && !won && near(has('mouse'), has('cheese'), 45)) { judge(false); o.x = 50; o.y = 210; } if (o.k === 'fish' && !won && near(o, has('bowl'), 50)) { judge(false); o.x = 70; o.y = 230; } } else if (R[n].tap) judge(R[n].tap(o.k)); },
      step(dt) { t = Math.max(0, t - dt); if (won) { won += dt; if (won > 1.5) { if (n === R.length - 1) { api.over('You solved all ' + R.length + ' riddles.', 'Clever!'); won = .001; } else load(n + 1); } } },
      draw(c) {
        lay(); const W = api.W, H = api.H, r = R[n], dark = r.night && r.night(); c.fillStyle = ['#ffd9a8', '#bfe6d6', '#ffc9d4', '#c9dcff'][n % 4]; c.fillRect(0, 0, W, H);
        U.text(c, 'Riddle ' + (n + 1) + ' of ' + R.length, W / 2, 24, 15, '#6b4a55'); U.wrap(c, r.q, W / 2, 68, Math.min(W - 30, 560), 23, '#2a1a33');
        c.save(); c.translate(ox + (t ? Math.sin(t * 50) * 5 : 0), oy); c.scale(S, S); U.box(c, 0, 0, 320, 300, 18, dark ? '#27315c' : '#fffaf0'); c.beginPath(); c.roundRect(0, 0, 320, 300, 18); c.clip();
        if (dark) { c.fillStyle = '#fff'; for (const [a, b] of [[40, 40], [200, 50], [280, 120], [240, 200], [30, 130]]) { c.beginPath(); c.arc(a, b, 2.500, 0, 7); c.fill(); } }
        for (const o of items) {
          if (o.mat) { U.box(c, o.x - 60, o.y - 22, 120, 44, 6, '#a5583a'); c.fillStyle = '#d98c63'; c.fillRect(o.x - 50, o.y - 12, 100, 5); c.fillRect(o.x - 50, o.y + 6, 100, 5); }
          else if (o.jar) { c.strokeStyle = '#5b8fa8'; c.lineWidth = 5; c.fillStyle = 'rgba(160,215,235,.35)'; c.beginPath(); c.roundRect(o.x - 38, o.y - 52, 76, 104, [30, 30, 6, 6]); c.fill(); c.stroke(); }
          else if (o.bowl) { if (mind.water) { c.fillStyle = '#7fd0ec'; c.beginPath(); c.arc(o.x, o.y, 54, .1, Math.PI - .1); c.fill(); } c.strokeStyle = '#5b8fa8'; c.lineWidth = 5; c.beginPath(); c.arc(o.x, o.y, 58, -.7, Math.PI + .7); c.stroke(); }
          else if (o.label !== undefined) { if (r.q.startsWith('Which')) U.text(c, String(o.label), o.x, o.y, o.s, '#7c5dcb'); else { U.box(c, o.x - 24, o.y - 22, 48, 44, 10, '#7c5dcb'); U.text(c, String(o.label), o.x, o.y + 1, 24, '#fff'); } }
          else U.icon(c, o.k === 'candle' && won ? '🕯️' : o.k === 'f' && won ? '🌹' : o.e, o.x, o.y, o.s * .86);
          if (o.zz && !dark) U.text(c, 'z z z', o.x + 38, o.y - 34, 16, '#5c4a70');
        }
        if (r.q === 'Make it rain.' && won) { c.strokeStyle = '#3f9bd1'; c.lineWidth = 3; for (let i = 0; i < 18; i++) { const x = 40 + i * 14, y = (i * 53 + won * 260) % 200 + 80; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 3, y + 12); c.stroke(); } }
        c.restore();
        if (won) { U.box(c, W / 2 - 70, oy + 130 * S - 24, 140, 48, 24, '#2f9e6b'); U.text(c, 'Yes!', W / 2, oy + 130 * S, 26, '#fff'); }
        if (hint) U.wrap(c, r.h, W / 2, H - 38, W - 40, 17, '#2a1a33'); else U.btn(c, help());
      }
    };
  }
});
