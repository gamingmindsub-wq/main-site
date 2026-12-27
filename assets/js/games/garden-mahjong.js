/* Snail Garden Mahjong: pick matching pairs of open tiles until the garden is clear. Tiles are dealt so that it can always be done. */
GML.register('garden-mahjong', {
  title: 'Snail Garden Mahjong',
  hint: 'Match two of the same tile. A tile is free when nothing is on top and its left or right side is open.',
  create(api) {
    const U = GML.ui, PICS = ['🌻', '🌷', '🌵', '🍄', '🐝', '🦋', '🐞', '🐌', '🍓', '🥕', '🐸', '🍁', '🐦', '🌿', '🌙', '🍋', '🍒', '🐛']; let tiles, pick, level, hints, wish, win, bye, S, ox, oy, t, stuck;
    // Each layer is [first column, first row, columns, rows], in whole tiles
    const YARDS = [[[0, 0, 4, 4], [1, 1, 2, 2]], [[0, 0, 6, 4], [1, 1, 4, 2]], [[0, 0, 6, 5], [1, 1, 4, 3], [2, 1.5, 2, 2]], [[0, 0, 6, 6], [1, 1, 4, 4], [2, 2, 2, 2]], [[0, 0, 7, 6], [1, .5, 5, 5], [2, 1.5, 3, 3], [2.5, 2, 2, 2]]];
    const over = (a, b) => b.z > a.z && Math.abs(a.x - b.x) < 1 && Math.abs(a.y - b.y) < 1, side = (a, b, d) => b.z === a.z && Math.abs(a.y - b.y) < 1 && Math.abs(b.x - a.x - d) < .01, free = (a, L) => !L.some(b => over(a, b)) && (!L.some(b => side(a, b, -1)) || !L.some(b => side(a, b, 1)));
    // Take free pairs off an empty layout, and give each pair one picture: that order is a solution
    const deal = L => { for (let go = 0; go < 300; go++) { let R = [...L]; const bag = []; for (let i = 0; i < L.length / 2; i++) bag.push(PICS[i % Math.min(PICS.length, 6 + level * 3)]); bag.sort(() => Math.random() - .5); while (R.length) { const f = R.filter(a => free(a, R)); if (f.length < 2) break; const a = f.splice(Math.floor(Math.random() * f.length), 1)[0], b = f[Math.floor(Math.random() * f.length)]; a.k = b.k = bag.pop(); R = R.filter(q => q !== a && q !== b); } if (!R.length) return true; } return false; };
    const build = () => { tiles = []; YARDS[Math.min(level - 1, 4)].forEach(([x, y, w, h], z) => { for (let i = 0; i < w; i++) for (let j = 0; j < h; j++) tiles.push({ x: x + i, y: y + j, z }); }); if (tiles.length % 2) tiles.pop(); deal(tiles); pick = wish = null; win = 0; bye = []; stuck = false; };
    const pairs = () => { const f = tiles.filter(a => free(a, tiles)), o = []; f.forEach((a, i) => f.slice(i + 1).forEach(b => { if (a.k === b.k) o.push([a, b]); })); return o; };
    const lay = () => { const w = Math.max(...YARDS[Math.min(level - 1, 4)].map(l => l[0] + l[2])), h = Math.max(...YARDS[Math.min(level - 1, 4)].map(l => l[1] + l[3])); S = Math.min((api.W - 28) / w, (api.H - 150) / h / 1.22, 74); ox = (api.W - w * S) / 2; oy = 62 + (api.H - 136 - h * S * 1.22) / 2; };
    const at = a => ({ x: ox + a.x * S - a.z * S * .08, y: oy + a.y * S * 1.22 - a.z * S * .1, w: S, h: S * 1.22 }), tools = () => [{ x: api.W / 2 - 124, y: api.H - 56, w: 118, h: 42, t: 'Hint ' + hints }, { x: api.W / 2 + 6, y: api.H - 56, w: 118, h: 42, t: 'Shuffle' }];
    return {
      calm: true,
      start() { level = 1; hints = 3; t = 0; build(); lay(); },
      tap(x, y) {
        if (win) return; lay(); const [h, s] = tools(); if (U.on(h, x, y)) { const p = pairs(); if (hints && p.length) { wish = p[0]; hints--; } return; } if (U.on(s, x, y)) { if (!deal(tiles)) { const w = Math.min(4, Math.ceil(Math.sqrt(tiles.length))); tiles.forEach((a, i) => { a.x = i % w + 1; a.y = Math.floor(i / w); a.z = 0; }); deal(tiles); } { pick = wish = null; stuck = false; api.sfx('flip'); } return; }
        const a = [...tiles].sort((p, q) => q.z - p.z).find(a => U.on(at(a), x, y)); if (!a || !free(a, tiles)) { if (a) api.sfx('bad'); return; } if (a === pick) { pick = null; return; }
        if (pick && pick.k === a.k) { bye.push({ ...pick, t: 0 }, { ...a, t: 0 }); tiles = tiles.filter(q => q !== a && q !== pick); pick = wish = null; api.add(5); api.sfx('good'); if (!tiles.length) { win = .001; api.add(level * 20); api.sfx('win'); } else stuck = !pairs().length; } else { pick = a; api.sfx('tap'); }
      },
      step(dt) { t += dt; for (const b of bye) b.t += dt * 2.5; bye = bye.filter(b => b.t < 1); if (win) { win += dt; if (win > 1.3) { if (level === 8) { api.over('You cleared all 8 gardens.', 'Lovely garden!'); win = .001; } else { level++; hints = Math.min(5, hints + 1); build(); } } } },
      draw(c) {
        lay(); const W = api.W, H = api.H; c.fillStyle = '#7fb77e'; c.fillRect(0, 0, W, H); c.fillStyle = '#8ac289'; for (let i = 0; i < 60; i++) { c.beginPath(); c.arc(i * 131 % W, i * 77 % H, 16 + i % 4 * 6, 0, 7); c.fill(); }
        U.text(c, 'Garden ' + level + ' of 8', 16, 30, 19, '#1f4a2c', 'left'); U.text(c, tiles.length + ' tiles', W - 16, 30, 17, '#1f4a2c', 'right');
        const tile = (a, o, lit) => { const b = at(a), d = S * .1; c.globalAlpha = o; U.box(c, b.x + d, b.y + d, b.w - 2, b.h - 2, S * .12, 'rgba(20,50,30,.35)'); U.box(c, b.x + d * .5, b.y + d * .6, b.w - 2, b.h - 2, S * .12, '#c9774f'); U.box(c, b.x, b.y, b.w - 2, b.h - 2, S * .12, lit); U.icon(c, a.k, b.x + b.w / 2 - 1, b.y + b.h / 2, S * .6); c.globalAlpha = 1; };
        [...tiles].sort((p, q) => p.z - q.z || p.y - q.y || p.x - q.x).forEach(a => tile(a, 1, a === pick ? '#ffd166' : wish && wish.includes(a) ? '#bdf0ff' : free(a, tiles) ? '#fffdf4' : '#d9d5c3')); for (const b of bye) tile({ ...b, y: b.y - b.t * .5 }, 1 - b.t, '#fffdf4');
        const [h, s] = tools(); U.btn(c, h, hints ? '#fff' : '#b9d3b8'); U.btn(c, s, stuck ? '#ffd166' : '#fff'); if (stuck) U.text(c, 'No pairs left. Shuffle!', W / 2, H - 72, 17, '#1f4a2c'); if (win) { U.box(c, W / 2 - 100, H / 2 - 26, 200, 52, 26, '#1f4a2c'); U.text(c, 'Garden clear!', W / 2, H / 2 + 1, 23, '#fff'); }
      }
    };
  }
});
