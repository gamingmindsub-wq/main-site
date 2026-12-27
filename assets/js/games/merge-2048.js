/* Merge 2048: slide the board, join matching numbers. */
GML.register('merge-2048', {
  title: '2048',
  hint: 'Swipe or use the arrow keys to slide every tile.',
  create(api) {
    const board = document.createElement('div');
    board.className = 'board b2048';
    board.innerHTML = '<p class="note" aria-live="polite"></p><div class="grid">' + '<i></i>'.repeat(16) + '</div>';
    api.stage.prepend(board);
    const grid = board.querySelector('.grid'), note = board.querySelector('.note');
    const COLOR = { 2: '#fff4dc', 4: '#ffe08a', 8: '#ffd02e', 16: '#ff9ab8', 32: '#ff4d86', 64: '#7fe3cf', 128: '#12a594', 256: '#7fb2ff', 512: '#2457f5', 1024: '#8a5cf6', 2048: '#14163d' };
    const LIGHT = [512, 1024, 2048];
    let cells = Array(16).fill(null), won;
    const paint = t => {
      t.el.textContent = t.v;
      t.el.style.background = COLOR[t.v] || '#14163d';
      t.el.style.color = LIGHT.includes(t.v) || t.v > 2048 ? '#fff' : '#14163d';
      t.el.style.fontSize = t.v > 999 ? 'calc(var(--u) * 6.6)' : t.v > 99 ? 'calc(var(--u) * 7.8)' : '';
    };
    // One step is a tile plus the gap: 19.5 + 2.4
    const put = (t, i) => { t.el.style.transform = `translate(calc(var(--u) * ${i % 4 * 21.9}), calc(var(--u) * ${Math.floor(i / 4) * 21.9}))`; };
    const spawn = () => {
      const open = cells.map((t, i) => t ? -1 : i).filter(i => i >= 0);
      const i = open[Math.floor(Math.random() * open.length)];
      const t = { v: Math.random() < .9 ? 2 : 4, el: document.createElement('div') };
      t.el.className = 'tile new'; paint(t); put(t, i); grid.append(t.el); cells[i] = t;
    };
    const stuck = () => cells.every(Boolean) && !cells.some((t, i) => (i % 4 < 3 && cells[i + 1].v === t.v) || (i < 12 && cells[i + 4].v === t.v));
    return {
      once: true,
      start() {
        grid.querySelectorAll('.tile').forEach(e => e.remove());
        cells = Array(16).fill(null); won = false; note.textContent = 'Join the tiles to 2048'; spawn(); spawn();
      },
      dir(d) {
        const next = Array(16).fill(null); let moved = false, gain = 0;
        for (let k = 0; k < 4; k++) {
          let line = [0, 1, 2, 3].map(n => d === 'left' || d === 'right' ? k * 4 + n : n * 4 + k);
          if (d === 'right' || d === 'down') line.reverse();
          const tiles = line.filter(i => cells[i]).map(i => ({ t: cells[i], from: i }));
          for (let n = 0, at = 0; n < tiles.length; n++, at++) {
            const { t, from } = tiles[n], to = line[at], pair = tiles[n + 1];
            if (pair && pair.t.v === t.v) {
              t.v *= 2; gain += t.v; paint(t);
              put(pair.t, to); const gone = pair.t.el; gone.style.zIndex = -1; setTimeout(() => gone.remove(), 110);
              n++; moved = true;
              if (t.v === 2048 && !won) { won = true; note.textContent = '2048! Keep going'; api.sfx('win'); }
            }
            if (from !== to) moved = true;
            next[to] = t; put(t, to);
          }
        }
        if (!moved) return;
        cells = next; spawn();
        if (gain) { api.add(gain); api.sfx('good'); } else api.sfx('flip');
        if (stuck()) { api.sfx('bad'); api.over('No moves left. Your top tile was ' + Math.max(...cells.map(t => t.v)) + '.'); }
      }
    };
  }
});
