/* Minesweeper: open every safe square. The first one is always safe. */
GML.register('minesweeper', {
  title: 'Minesweeper',
  hint: 'Open the safe squares. Right-click, or use the flag button, to mark a mine.',
  create(api) {
    const FLAG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3v18" stroke="#1b122f" stroke-width="3" stroke-linecap="round"/><path d="M8 3l12 5-12 5z" fill="#ff2e4d"/></svg>';
    const MINE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2v20M2 12h20M5 5l14 14M19 5L5 19" stroke="#1b122f" stroke-width="2.4" stroke-linecap="round"/><circle cx="12" cy="12" r="7" fill="#1b122f"/><circle cx="9.5" cy="9.5" r="2" fill="#fff"/></svg>';
    const board = document.createElement('div');
    board.className = 'board bmine';
    board.innerHTML = '<div class="bar"><p class="note" aria-live="polite"></p><button type="button" class="btn light" aria-pressed="false">' + FLAG + 'Flag: off</button></div><div class="grid"></div>';
    api.stage.prepend(board);
    const note = board.querySelector('.note'), grid = board.querySelector('.grid'), flagBtn = board.querySelector('.bar button');
    let C, R, N, mines, near, open, flags, cells, live, flagging, run = 0, wins = 0;
    const around = i => {
      const out = [], x = i % C, y = Math.floor(i / C);
      for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const p = x + a, q = y + b; if ((a || b) && p >= 0 && q >= 0 && p < C && q < R) out.push(q * C + p); }
      return out;
    };
    const setFlag = on => { flagging = on; flagBtn.setAttribute('aria-pressed', on); flagBtn.lastChild.textContent = on ? 'Flag: on' : 'Flag: off'; };
    const name = (i, s) => cells[i].setAttribute('aria-label', 'Row ' + (Math.floor(i / C) + 1) + ', column ' + (i % C + 1) + ', ' + s);
    const count = () => { note.textContent = 'Mines left: ' + Math.max(0, N - flags.size); };
    const lay = first => { // mines go down after the first press, away from it
      const keep = new Set([first, ...around(first)]), free = [...Array(C * R).keys()].filter(i => !keep.has(i));
      mines = new Set();
      while (mines.size < N) mines.add(free.splice(Math.floor(Math.random() * free.length), 1)[0]);
      near = [...Array(C * R).keys()].map(i => around(i).filter(j => mines.has(j)).length);
    };
    const mark = i => {
      if (!live || open.has(i)) return;
      if (flags.delete(i)) { cells[i].innerHTML = ''; name(i, 'closed'); } else { flags.add(i); cells[i].innerHTML = FLAG; name(i, 'flagged'); }
      api.sfx('flip'); count();
    };
    const finish = (message, title) => { live = false; const id = run; setTimeout(() => { if (id === run) api.over(message, title); }, 1100); };
    const dig = i => {
      if (!live || flags.has(i) || open.has(i)) return;
      if (!mines) lay(i);
      if (mines.has(i)) {
        for (const m of mines) { cells[m].innerHTML = MINE; cells[m].classList.add('open'); }
        cells[i].classList.add('boom'); api.sfx('bad'); note.textContent = 'Boom!'; finish('You opened ' + open.size + ' safe squares.'); return;
      }
      const todo = [i]; let n = 0;
      while (todo.length) {
        const k = todo.pop();
        if (open.has(k) || flags.has(k)) continue;
        open.add(k); n++;
        cells[k].classList.add('open', 'n' + near[k]); cells[k].textContent = near[k] || ''; name(k, near[k] ? near[k] + ' nearby' : 'empty');
        if (!near[k]) todo.push(...around(k));
      }
      api.add(n); api.sfx(n > 1 ? 'good' : 'tap');
      if (open.size === C * R - N) { wins++; api.add(50); api.sfx('win'); note.textContent = 'All clear!'; finish('You found every mine and earned a 50 point bonus.', 'You win!'); }
    };
    flagBtn.addEventListener('click', () => setFlag(!flagging));
    board.addEventListener('contextmenu', e => e.preventDefault());
    return {
      key(k) { if (k === 'f') setFlag(!flagging); },
      start() {
        run++;
        const wide = api.stage.clientWidth > api.stage.clientHeight;
        const low = wide && api.stage.clientHeight < 420; // a phone held sideways gets fewer, bigger squares
        C = low ? 13 : wide ? 16 : 9; R = low ? 7 : wide ? 9 : 13; N = Math.min(low ? 17 : wide ? 26 : 20, (low ? 9 : wide ? 14 : 11) + wins * 2); // two more mines after every win
        mines = null; open = new Set(); flags = new Set(); live = true; setFlag(false); count();
        board.style.setProperty('--c', C); board.style.setProperty('--r', R);
        cells = [...Array(C * R).keys()].map(i => {
          const b = document.createElement('button');
          b.type = 'button';
          b.addEventListener('click', () => flagging ? mark(i) : dig(i));
          b.addEventListener('contextmenu', () => mark(i));
          return b;
        });
        cells.forEach((_, i) => name(i, 'closed'));
        grid.replaceChildren(...cells);
      }
    };
  }
});
