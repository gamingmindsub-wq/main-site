/* Pinata Pandemonium: whack a swinging pinata with whatever the guests hand you. Every tool hits differently. */
GML.register('pinata-pandemonium', {
  title: 'Pinata Pandemonium',
  hint: 'Tap the pinata when it swings your way, or press space as it passes the middle. Break it before the song ends.',
  create(api) {
    const K = GML.kit, U = GML.ui, TOOLS = [['Broom', 1, 44, '#b87b4a'], ['Baguette', 1, 56, '#e0a860'], ['Frying pan', 2, 36, '#4a5068'], ['Rubber fish', 1, 64, '#5aa7c9'], ['Umbrella', 2, 40, '#c94f7c'], ['Pool noodle', 1, 74, '#5bc98a']], SKIN = [['#ff6f91', '#ffd166'], ['#4dabf7', '#ffe066'], ['#69db7c', '#ff8787'], ['#b197fc', '#ffd43b']];
    let a, w, hp, max, n, left, tool, swing, sweets, fx, t, hits, len, streak;
    const pos = () => { const top = -30, L = len; return [api.W / 2 + Math.sin(a) * L, top + Math.cos(a) * L]; };
    const fresh = () => { max = hp = Math.min(44, 4 + n); len = api.H * K.r(.46, .56); w = (Math.random() < .5 ? -1 : 1) * Math.min(2.2, 1.05 + n * .1); a = 0; };
    const hit = (x, y) => {
      if (swing > .16) return; swing = .3; const [px, py] = pos(), d = Math.hypot(px - x, py - y), T = TOOLS[tool]; swingAt = [x, y];
      if (d < T[2] + 26) { const good = d < 26; hp -= T[1] + (good ? 1 : 0); streak++; hits++; w += (x < px ? 1 : -1) * (.45 + T[1] * .2); w = K.clamp(w, -3, 3); api.add(good ? 3 : 1); api.sfx(good ? 'perfect' : 'good'); fx.burst(px, py, K.pick(SKIN[n % 4]), 10); if (good) fx.say(px, py - 40, 'Right in the middle!', '#7a3350');
        for (let i = 0; i < 2; i++) sweets.push({ x: px, y: py, vx: K.r(-130, 130), vy: K.r(-260, -90), c: K.pick(['#ff6f91', '#ffd166', '#69db7c', '#4dabf7']), r: K.r(0, 6) }); if (hits % 6 === 0) { let k; do k = K.int(0, 5); while (k === tool); tool = k; }
        if (hp <= 0) { for (let i = 0; i < 24; i++) sweets.push({ x: px, y: py, vx: K.r(-300, 300), vy: K.r(-420, -60), c: K.pick(['#ff6f91', '#ffd166', '#69db7c', '#4dabf7']), r: K.r(0, 6) }); n++; api.add(10); api.sfx('win'); left = Math.min(40, left + Math.max(3, 14 - n * .75)); fresh(); } } else { streak = 0; left -= .8; api.sfx('tap'); }
    };
    let swingAt = [0, 0];
    return {
      start() { n = 0; left = 30; tool = 0; swing = 0; sweets = []; fx = K.fx(); t = 0; hits = 0; streak = 0; fresh(); }, tap(x, y) { hit(x, y); }, dir() {}, key(k) { if (k === ' ') hit(api.W / 2, -30 + len); },
      step(dt) { t += dt; left -= dt; swing = Math.max(0, swing - dt); fx.step(dt); w -= Math.sin(a) * 4.2 * dt; a += w * dt; if (Math.abs(a) > .95) { a = Math.sign(a) * .95; w *= -.7; } if (Math.abs(w) < .7 && Math.abs(a) < .1) w = Math.sign(w || 1) * Math.min(2.2, 1.1 + n * .1); for (const s of sweets) { s.vy += 700 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.r += 4 * dt; } sweets = sweets.filter(s => s.y < api.H + 20); if (left <= 0) { api.sfx('bad'); api.over('The song is over. You broke ' + n + (n === 1 ? ' pinata.' : ' pinatas.')); } },
      draw(c) {
        const W = api.W, H = api.H; K.sky(c, api, '#ffe8b8', '#ffc9a8'); for (let i = 0; i < W / 46 + 1; i++) { const x = i * 46, y = 22 + Math.sin(i * .7) * 9; K.poly(c, [[x, y], [x + 38, y + 3], [x + 19, y + 34]], ['#ff6f91', '#4dabf7', '#69db7c', '#ffd43b'][i % 4]); } c.fillStyle = '#8fce87'; c.fillRect(0, H * .86, W, H);
        for (let i = 0; i < W / 74 + 1; i++) { const x = i * 74 + 24, b = Math.abs(Math.sin(t * 5 + i)) * 8, y = H * .86 - b; K.oval(c, x, y, 21, 27, ['#7d6bd6', '#e8785a', '#3f9e8f', '#d9548a'][i % 4]); K.disc(c, x, y - 35, 15, ['#f2c49b', '#a8714a', '#7d4e33', '#ffd9b8'][i % 4]); K.poly(c, [[x - 10, y - 46], [x, y - 70], [x + 10, y - 46]], ['#ffd43b', '#4dabf7', '#ff6f91', '#69db7c'][i % 4]); K.disc(c, x - 5, y - 36, 2, '#2a1a2e'); K.disc(c, x + 5, y - 36, 2, '#2a1a2e'); }
        const [x, y] = pos(), S = SKIN[n % 4]; K.line(c, [[W / 2, -30], [x, y - 30]], 3, '#8a5a3c'); c.save(); c.translate(x, y); c.rotate(-a * .7); const k = 1 - swing * .2; c.scale(k, k);
        if (n % 3 === 0) { for (const s of [-18, -8, 10, 20]) U.box(c, s - 4, 14, 9, 26, 3, S[0]); U.box(c, -32, -14, 62, 34, 12, S[0]); U.box(c, 18, -40, 20, 36, 8, S[0]); U.box(c, 26, -40, 25, 17, 7, S[1]); K.poly(c, [[20, -38], [23, -54], [29, -38]], S[0]); for (let i = 0; i < 3; i++) for (let j = 0; j < 7; j++) K.poly(c, [[-30 + j * 8.5, -12 + i * 11], [-22 + j * 8.5, -12 + i * 11], [-26 + j * 8.5, -4 + i * 11]], i % 2 ? '#fff' : S[1]); K.disc(c, 38, -33, 2.5, '#2a1a2e'); }
        else if (n % 3 === 1) { for (let i = 0; i < 7; i++) { const g = i * .898; K.poly(c, [[Math.cos(g - .3) * 24, Math.sin(g - .3) * 24], [Math.cos(g) * 50, Math.sin(g) * 50], [Math.cos(g + .3) * 24, Math.sin(g + .3) * 24]], S[i % 2]); } K.disc(c, 0, 0, 28, S[0]); K.disc(c, 0, 0, 18, S[1]); K.disc(c, -6, -3, 3, '#2a1a2e'); K.disc(c, 6, -3, 3, '#2a1a2e'); }
        else { K.oval(c, 0, 4, 36, 28, S[0]); for (let i = 0; i < 6; i++) K.line(c, [[-28 + i * 11, -16], [-28 + i * 11, 24]], 5, i % 2 ? S[1] : '#fff'); K.poly(c, [[-34, 0], [-58, -18], [-56, 20]], S[1]); K.disc(c, 24, -2, 4, '#2a1a2e'); }
        if (hp < max * .5) K.line(c, [[-12, -20], [-2, -6], [-10, 4], [2, 16]], 3, 'rgba(50,20,40,.6)'); c.restore(); K.bar(c, x - 35, y - 78, 70, hp / max, '#ff6f91');
        for (const s of sweets) { c.save(); c.translate(s.x, s.y); c.rotate(s.r); U.box(c, -7, -4, 14, 8, 3, s.c); K.poly(c, [[-7, 0], [-13, -5], [-13, 5]], s.c); K.poly(c, [[7, 0], [13, -5], [13, 5]], s.c); c.restore(); }
        if (swing > 0) { const T = TOOLS[tool], g = -1.1 + (1 - swing / .3) * 1.5; c.save(); c.translate(swingAt[0] - 30, swingAt[1] + 70); c.rotate(g + .5); U.box(c, -6, -100, 12, 100, 6, T[3]); if (tool === 2) K.disc(c, 0, -98, 24, T[3]); if (tool === 3) { K.oval(c, 0, -70, 15, 34, T[3]); K.poly(c, [[0, -40], [-14, -18], [14, -18]], T[3]); } if (tool === 0) K.poly(c, [[-9, -80], [9, -80], [17, -112], [-17, -112]], '#ffd98a'); if (tool === 4) K.poly(c, [[0, -122], [-15, -50], [15, -50]], T[3]); c.restore(); }
        fx.draw(c); K.bar(c, 16, H - 46, 130, left / 30, left < 8 ? '#e5383b' : '#7d6bd6', 'Song', '#5a3040'); U.box(c, W - 172, H - 50, 158, 38, 10, TOOLS[tool][3]); U.text(c, TOOLS[tool][0], W - 93, H - 30, 17, '#fff');
      }
    };
  }
});
