/* Color Echo: five birds sing a tune and you sing it back. */
GML.register('color-echo', {
  title: 'Color Echo',
  hint: 'Listen to the birds, then repeat their song. Tap them, or press 1 to 5.',
  create(api) {
    const BIRDS = [['#e4572e', '#ffd2b8'], ['#f2b632', '#fff0b8'], ['#3aa76d', '#d3f5d9'], ['#3b7dd8', '#d3e6ff'], ['#9b5fc0', '#f0d9ff']];
    const spot = i => { const wide = api.W > api.H; return wide ? [api.W / 2 + (i - 2) * Math.min(150, api.W / 5.4), api.H * .56 + (i % 2 ? -26 : 10)] : [api.W * [.27, .72, .5, .25, .74][i], api.H * [.3, .34, .53, .72, .76][i]]; };
    let seq, at, mode, clock, lit, glow;
    const flash = i => { lit = i; glow = .32; api.sfx('p' + i); };
    const watch = () => { seq.push(Math.floor(Math.random() * 5)); at = 0; mode = 'watch'; clock = .7; };
    const press = i => {
      if (mode !== 'play') return;
      flash(i);
      if (seq[at] !== i) { api.sfx('bad'); api.over('That was the wrong bird. You repeated ' + (seq.length - 1) + ' in a row.'); return; }
      if (++at === seq.length) { api.score(seq.length); watch(); clock = 1; }
    };
    return {
      start() { seq = []; lit = -1; glow = 0; watch(); },
      tap(x, y) { const i = BIRDS.findIndex((_, i) => { const [a, b] = spot(i); return Math.hypot(x - a, y - b) < Math.min(74, api.W / 6); }); if (i >= 0) press(i); },
      key(k) { if (k >= '1' && k <= '5') press(+k - 1); },
      step(dt) {
        glow = Math.max(0, glow - dt);
        if (mode !== 'watch') return;
        clock -= dt;
        if (clock > 0) return;
        if (at < seq.length) { flash(seq[at++]); clock = Math.max(.36, .86 - seq.length * .032); }
        else { mode = 'play'; at = 0; }
      },
      draw(c) {
        const K = GML.kit, U = GML.ui; K.sky(c, api, '#ffe3c2', '#a9dccb'); K.hills(c, api, api.H * .95, 120, 130, 0, '#8cc9a6');
        U.text(c, mode === 'play' ? 'Your turn to sing' : 'Listen', api.W / 2, 44, 26, '#3b2b45');
        BIRDS.forEach(([m, l], i) => { const [x, y] = spot(i), on = lit === i && glow > 0, s = Math.min(1.5, api.W / 300) * (on ? 1.16 : 1); K.line(c, [[x - 80, y + 32], [x + 80, y + 28]], 8, '#8a5a3c'); K.oval(c, x + 62, y + 20, 13, 6, '#6fb26a', -.5); c.save(); c.translate(x, y); c.scale(s, s);
          K.poly(c, [[-14, 6], [-40, 14], [-34, 24], [-8, 20]], m); K.oval(c, 0, 4, 24, 23, m); K.oval(c, 5, 11, 15, 14, l); K.oval(c, -9, 6, 11, 15, 'rgba(0,0,0,.14)', .5); K.poly(c, on ? [[20, -8], [40, -16], [24, -2]] : [[20, -7], [37, -3], [20, 3]], '#ff9d2e'); if (on) K.poly(c, [[20, 0], [36, 8], [18, 6]], '#ff9d2e'); K.disc(c, 10, -7, 5, '#fff'); K.disc(c, 11.5, -7, 2.8, '#1b122f'); K.poly(c, [[-4, -17], [0, -32], [6, -18]], m); c.restore(); U.text(c, String(i + 1), x, y + 52, 16, '#5a4236'); if (on) { U.text(c, '\u266a', x + 42, y - 40 - (.32 - glow) * 60, 34, '#3b2b45'); } });
      }
    };
  }
});
