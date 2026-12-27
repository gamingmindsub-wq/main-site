/* Honeycomb Logic: numbers tell you how many cells next to them hold honey. Every comb can be solved without guessing. */
GML.register('honeycomb-logic', {
  title: 'Honeycomb Logic',
  hint: 'A number shows how many touching cells hold honey. Mark every cell as honey or empty.',
  create(api) {
    const U = GML.ui, DIR = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]]; let cells, map, level, hearts, honey, win, S, cx, cy, shake;
    const nb = o => DIR.map(([a, b]) => map[(o.q + a) + ',' + (o.r + b)]).filter(Boolean);
    // One round of the thinking a player can do. known: 1 honey, 0 empty. Returns the cells it settles.
    const think = known => {
      const facts = cells.filter(o => known.get(o) === 0).map(o => { const l = nb(o), u = l.filter(x => !known.has(x)); return { u, n: l.filter(x => x.honey).length - l.filter(x => known.get(x) === 1).length }; }).filter(f => f.u.length), out = new Map();
      const rule = f => { if (f.n === 0) f.u.forEach(x => out.set(x, 0)); if (f.n === f.u.length) f.u.forEach(x => out.set(x, 1)); };
      facts.forEach(rule); if (!out.size) for (const a of facts) for (const b of facts) if (a !== b && a.u.length < b.u.length && a.u.every(x => b.u.includes(x))) rule({ u: b.u.filter(x => !a.u.includes(x)), n: b.n - a.n });
      return out;
    };
    const build = () => {
      const R = level < 3 ? 2 : level < 7 ? 3 : 4; cells = []; map = {};
      for (let q = -R; q <= R; q++) for (let r = -R; r <= R; r++) if (Math.abs(q + r) <= R) { const o = { q, r, honey: Math.random() < .36 + Math.min(.1, level * .01), open: false }; cells.push(o); map[q + ',' + r] = o; }
      if (!cells.some(o => !o.honey) || !cells.some(o => o.honey)) return build();
      const known = new Map(), give = () => { const l = cells.filter(o => !o.honey && !known.has(o)); if (!l.length) { const h = cells.find(o => !known.has(o)); h.open = true; known.set(h, 1); return; } const o = l.sort((a, b) => nb(b).filter(x => !known.has(x)).length - nb(a).filter(x => !known.has(x)).length)[Math.floor(Math.random() * Math.min(3, l.length))]; o.open = true; known.set(o, 0); };
      give(); while (known.size < cells.length) { const d = think(known); d.size ? d.forEach((v, k) => known.set(k, v)) : give(); }
      win = 0;
    };
    const lay = () => { const R = Math.max(...cells.map(o => o.q)); S = Math.min((api.W - 20) / ((2 * R + 1) * 1.732), (api.H - 150) / (3 * R + 2)); cx = api.W / 2; cy = 62 + (api.H - 140) / 2; };
    const at = o => [cx + S * 1.732 * (o.q + o.r / 2), cy + S * 1.5 * o.r], modes = () => [{ x: api.W / 2 - 132, y: api.H - 60, w: 126, h: 46, t: 'Honey', v: true }, { x: api.W / 2 + 6, y: api.H - 60, w: 126, h: 46, t: 'Empty', v: false }];
    const mark = (o, as) => { if (o.open) return; if (o.honey === as) { o.open = true; api.add(as ? 3 : 2); api.sfx('tap'); if (cells.every(x => x.open)) { win = .001; api.add(20 + hearts * 5); api.sfx('win'); } } else { hearts--; shake = .4; api.sfx('bad'); o.open = true; if (!hearts) api.over('Three wrong marks. You solved ' + (level - 1) + (level === 2 ? ' comb.' : ' combs.')); else if (cells.every(x => x.open)) win = .001; } };
    return {
      calm: true,
      start() { level = 1; hearts = 3; honey = true; shake = 0; build(); lay(); },
      tap(x, y) { if (win) return; lay(); const m = modes().find(b => U.on(b, x, y)); if (m) { honey = m.v; api.sfx('flip'); return; } const o = cells.find(o => { const [a, b] = at(o); return Math.hypot(a - x, b - y) < S * .88; }); if (o) mark(o, honey); },
      key(k) { if (k === ' ') return; if (k === 'h') honey = true; if (k === 'e') honey = false; },
      step(dt) { shake = Math.max(0, shake - dt); if (win) { win += dt; if (win > 1.3) { level++; build(); } } },
      draw(c) {
        lay(); const W = api.W, H = api.H; c.fillStyle = '#ffe9a8'; c.fillRect(0, 0, W, H); const hex = (x, y, s, f) => { c.fillStyle = f; c.beginPath(); for (let i = 0; i < 6; i++) c.lineTo(x + s * Math.sin(i * Math.PI / 3), y + s * Math.cos(i * Math.PI / 3)); c.closePath(); c.fill(); };
        for (let i = 0; i < W / 60 + 1; i++) for (let j = 0; j < H / 52 + 1; j++) hex(i * 62 + (j % 2) * 31, j * 54, 32, '#ffe193');
        U.text(c, 'Comb ' + level, 16, 30, 19, '#6b4310', 'left'); for (let i = 0; i < 3; i++) U.icon(c, i < hearts ? '🐝' : '💤', W - 28 - i * 32, 30, 24);
        const left = cells.filter(o => o.honey && !o.open).length; U.text(c, 'Honey left: ' + left, W / 2, 30, 17, '#6b4310');
        c.save(); if (shake) c.translate(Math.sin(shake * 60) * 5, 0);
        for (const o of cells) { const [x, y] = at(o), n = nb(o).filter(q => q.honey).length; hex(x, y + 3, S * .95, 'rgba(120,70,0,.3)'); hex(x, y, S * .95, !o.open ? '#c98a2b' : o.honey ? '#ffb51f' : '#fffaf0'); if (!o.open) hex(x, y, S * .72, '#dba044'); else if (o.honey) { hex(x, y, S * .7, '#ffcf5c'); c.fillStyle = '#fff4cf'; c.beginPath(); c.ellipse(x - S * .2, y - S * .25, S * .2, S * .1, -.5, 0, 7); c.fill(); } else U.text(c, String(n), x, y + 1, S * .85, ['#b9a98c', '#2e86ab', '#5b8e55', '#e4572e', '#8d5a97', '#a11d3a', '#1b122f'][n]); }
        c.restore(); modes().forEach(b => U.btn(c, b, honey === b.v ? '#6b4310' : '#fff', honey === b.v ? '#fff' : '#6b4310')); if (win) { U.box(c, W / 2 - 90, cy - 26, 180, 52, 26, '#6b4310'); U.text(c, 'Comb solved!', W / 2, cy + 1, 22, '#ffe193'); }
      }
    };
  }
});
