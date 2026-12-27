/* Memory Match: find the eight pairs. Fewer misses means more points. */
GML.register('memory-match', {
  title: 'Memory Match',
  hint: 'Turn over two cards at a time and find all eight pairs.',
  create(api) {
    const PICS = [
      ['Star', '<path d="M50 8l13 28 31 4-23 21 6 31-27-15-27 15 6-31L6 40l31-4z" fill="#ffb400"/>'],
      ['Heart', '<path d="M50 88C10 58 6 40 10 28c6-18 30-20 40-2 10-18 34-16 40 2 4 12 0 30-40 60z" fill="#ff3d5e"/>'],
      ['Moon', '<path d="M64 10a42 42 0 1 0 24 62A36 36 0 0 1 64 10z" fill="#5a6bff"/>'],
      ['Leaf', '<path d="M12 88C8 40 34 12 90 10c2 52-24 80-66 70z" fill="#2fae6b"/><path d="M14 90L62 38" stroke="#176b3e" stroke-width="6" stroke-linecap="round"/>'],
      ['Drop', '<path d="M50 6c18 26 30 40 30 56a30 30 0 0 1-60 0C20 46 32 32 50 6z" fill="#23b5e8"/>'],
      ['Diamond', '<path d="M24 16h52l18 24-44 48L6 40z" fill="#8a5cf6"/><path d="M6 40h88L50 88z" fill="#6335cf"/>'],
      ['Sun', '<g stroke="#ff7a1a" stroke-width="8" stroke-linecap="round"><path d="M50 8v10M50 82v10M8 50h10M82 50h10M20 20l7 7M73 73l7 7M80 20l-7 7M27 73l-7 7"/></g><circle cx="50" cy="50" r="22" fill="#ff9d2e"/>'],
      ['Mushroom', '<path d="M36 52h28l4 36H32z" fill="#e8c9a0"/><path d="M6 56C8 20 34 10 50 10s42 10 44 46z" fill="#d6336c"/><circle cx="34" cy="36" r="8" fill="#fff"/><circle cx="64" cy="32" r="7" fill="#fff"/>']
    ];
    const board = document.createElement('div');
    board.className = 'board bmem';
    board.innerHTML = '<p class="note" aria-live="polite"></p><div class="grid"></div>';
    api.stage.prepend(board);
    const grid = board.querySelector('.grid'), note = board.querySelector('.note');
    let open, found, moves, misses, run = 0;
    const label = (b, up) => b.setAttribute('aria-label', 'Card ' + b.dataset.n + (up ? ', ' + PICS[b.dataset.p][0] : ', face down'));
    const flip = b => {
      if (b.classList.contains('up') || open.length === 2) return;
      b.classList.add('up'); label(b, true); open.push(b); api.sfx('flip');
      if (open.length < 2) return;
      const [x, y] = open, id = run;
      moves++;
      if (x.dataset.p === y.dataset.p) {
        x.classList.add('done'); y.classList.add('done'); open = []; found++;
        api.add(Math.max(20, 100 - misses * 10)); misses = 0; api.sfx('good');
        note.textContent = found + ' of 8 pairs';
        if (found === 8) { api.sfx('win'); setTimeout(() => { if (id === run) api.over('All pairs found in ' + moves + ' moves.', 'Well done!'); }, 500); }
      } else {
        misses++;
        setTimeout(() => {
          if (id !== run) return;
          for (const c of open) { c.classList.remove('up'); label(c, false); }
          open = [];
        }, 750);
      }
    };
    return {
      start() {
        run++; open = []; found = moves = misses = 0; note.textContent = 'Find the pairs';
        const deck = PICS.flatMap((_, i) => [i, i]);
        for (let i = 15; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
        grid.replaceChildren(...deck.map((p, n) => {
          const b = document.createElement('button');
          b.type = 'button'; b.dataset.p = p; b.dataset.n = n + 1; label(b, false);
          b.innerHTML = '<svg viewBox="0 0 100 100" aria-hidden="true">' + PICS[p][1] + '</svg>';
          b.addEventListener('click', () => flip(b));
          return b;
        }));
      }
    };
  }
});
