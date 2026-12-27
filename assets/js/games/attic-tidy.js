/* Attic Tidy: take things off the piles. Three of a kind go into a labelled box. The bench holds seven things. */
GML.register('attic-tidy', {
  title: 'Attic Tidy',
  hint: 'Tap the front thing on a pile to put it on the bench. Three of a kind get packed away.',
  create(api) {
    const U = GML.ui, THINGS = ['🧸', '🪀', '📻', '🕰️', '🎩', '👢', '🏺', '🎻', '📷', '🪁', '🔔', '🧣', '🎲', '🥁', '⚽', '📚']; let piles, bench, level, pack, back, win, cols, S, gy, last;
    const build = () => {
      const kinds = Math.min(16, 2 + Math.ceil(level * 1.3)), triples = Math.min(30, 4 + level * 3), P = Math.min(12, 5 + level); piles = [...Array(P)].map(() => []);
      // Lay the triples down one after another. Lifting them in the opposite order always works.
      for (let i = 0; i < triples; i++) { const k = i < kinds ? i : Math.floor(Math.random() * kinds); for (let j = 0; j < 3; j++) { const m = Math.min(...piles.map(p => p.length)), ok = piles.filter(p => p.length <= m + 2); ok[Math.floor(Math.random() * ok.length)].push(THINGS[k]); } }
      bench = []; win = 0; last = null;
    };
    const lay = () => { const P = piles.length; cols = api.W > api.H ? Math.min(P, 6) : P > 9 ? 4 : 3; const r = Math.ceil(P / cols); S = Math.min((api.W - 20) / cols, (api.H - 190) / r, 124); gy = 56 + (api.H - 176 - r * S) / 2; };
    const at = i => { const r = Math.floor(i / cols), n = Math.min(cols, piles.length - r * cols); return { x: (api.W - n * S) / 2 + i % cols * S, y: gy + r * S, w: S, h: S }; }, undo = () => ({ x: api.W - 104, y: 12, w: 90, h: 36, t: 'Undo' + (back ? ' ' + back : ''), s: 15 }), slot = () => Math.min(56, (api.W - 24) / 7);
    return {
      calm: true,
      start() { level = 1; back = 3; pack = []; build(); lay(); },
      tap(x, y) {
        if (win) return; lay(); if (U.on(undo(), x, y)) { if (back && last && bench.includes(last.k)) { bench.splice(bench.lastIndexOf(last.k), 1); piles[last.i].push(last.k); last = null; back--; api.sfx('flip'); } return; }
        const i = piles.findIndex((p, i) => p.length && U.on(at(i), x, y)); if (i < 0) return; const k = piles[i].pop(), j = bench.lastIndexOf(k); j < 0 ? bench.push(k) : bench.splice(j + 1, 0, k); last = { i, k }; api.sfx('tap');
        if (bench.filter(b => b === k).length === 3) { const f = bench.indexOf(k); pack.push({ k, t: 0, f }); bench = bench.filter(b => b !== k); last = null; api.add(10); api.sfx('good'); }
        if (piles.every(p => !p.length) && !bench.length) { win = .001; api.add(30); api.sfx('win'); } else if (bench.length >= 7) { api.sfx('bad'); api.over('The bench is full. You tidied ' + (level - 1) + (level === 2 ? ' corner.' : ' corners.')); }
      },
      step(dt) { for (const p of pack) p.t += dt * 2; pack = pack.filter(p => p.t < 1); if (win) { win += dt; if (win > 1.2) { level++; back = Math.min(5, back + 1); build(); } } },
      draw(c) {
        lay(); const W = api.W, H = api.H; c.fillStyle = '#8c6449'; c.fillRect(0, 0, W, H); c.fillStyle = '#7f5940'; for (let y = 0; y < H; y += 46) c.fillRect(0, y, W, 3); c.fillStyle = 'rgba(255,235,170,.16)'; c.beginPath(); c.moveTo(W * .5, 0); c.lineTo(W * .74, 0); c.lineTo(W * .95, H); c.lineTo(W * .15, H); c.fill();
        U.text(c, 'Corner ' + level, 16, 31, 19, '#ffe9c9', 'left'); U.btn(c, undo(), back ? '#ffe9c9' : '#b08c70');
        piles.forEach((p, i) => { const b = at(i), m = S * .07, n = Math.min(3, p.length - 1); U.box(c, b.x + m, b.y + S * .84, S - 2 * m, S * .09, 4, '#5a3a28'); if (!p.length) return; for (let k = n; k >= 0; k--) { const q = p[p.length - 1 - k], dx = k * 4, dy = -k * 5; U.box(c, b.x + m * 1.6 + dx, b.y + S * .16 + dy, S * .7, S * .68, 9, k ? '#c9a27c' : '#fff3df'); if (k === 1) { c.globalAlpha = .3; U.icon(c, q, b.x + S * .78 + dx, b.y + S * .27, S * .2); c.globalAlpha = 1; } } U.icon(c, p[p.length - 1], b.x + S * .47, b.y + S * .49, S * .48); U.text(c, String(p.length), b.x + S * .87, b.y + S * .76, 14, '#ffe9c9'); });
        const q = slot(), bx = (W - q * 7) / 2, by = H - q - 24; U.box(c, bx - 8, by - 8, q * 7 + 16, q + 20, 10, '#5a3a28'); for (let i = 0; i < 7; i++) { U.box(c, bx + i * q + 2, by, q - 4, q - 2, 7, i > 4 && bench.length > 4 ? '#c5533f' : '#a87d5c'); if (bench[i]) { U.box(c, bx + i * q + 4, by + 2, q - 8, q - 6, 6, '#fff3df'); U.icon(c, bench[i], bx + (i + .5) * q, by + q / 2 - 1, q * .58); } }
        for (const p of pack) { c.globalAlpha = 1 - p.t; for (let j = 0; j < 3; j++) U.icon(c, p.k, bx + (p.f + 1.5 + (j - 1) * (1 - p.t)) * q, by - p.t * 60, q * .7); c.globalAlpha = 1; } if (win) { U.box(c, W / 2 - 100, H * .42, 200, 54, 27, '#ffe9c9'); U.text(c, 'All packed!', W / 2, H * .42 + 28, 24, '#5a3a28'); }
      }
    };
  }
});
