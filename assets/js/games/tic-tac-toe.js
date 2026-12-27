/* Tic-Tac-Toe: score a point per win. One loss ends the run. */
GML.register('tic-tac-toe', {
  title: 'Tic-Tac-Toe',
  hint: 'You are X. Win as many rounds as you can before you lose one.',
  create(api) {
    const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
    const ART = {
      X: '<svg viewBox="0 0 100 100" aria-hidden="true" stroke="#2457f5"><path d="M16 16l68 68M84 16L16 84"/></svg>',
      O: '<svg viewBox="0 0 100 100" aria-hidden="true" stroke="#ff4d86"><circle cx="50" cy="50" r="36"/></svg>'
    };
    const board = document.createElement('div');
    board.className = 'board bttt';
    board.innerHTML = '<p class="note" aria-live="polite"></p><div class="grid">' + '<button type="button"></button>'.repeat(9) + '</div>';
    api.stage.prepend(board);
    const note = board.querySelector('.note'), cells = [...board.querySelectorAll('button')];
    let g, mine, run = 0, wins = 0, first = true;
    const lineOf = b => LINES.find(([a, c, d]) => b[a] && b[a] === b[c] && b[a] === b[d]);
    const open = b => b.map((v, i) => v ? -1 : i).filter(i => i >= 0);
    const rate = (b, who) => { // minimax from the computer's side
      const l = lineOf(b);
      if (l) return b[l[0]] === 'O' ? 1 : -1;
      const free = open(b);
      if (!free.length) return 0;
      const all = free.map(i => { b[i] = who; const s = rate(b, who === 'O' ? 'X' : 'O'); b[i] = null; return s; });
      return who === 'O' ? Math.max(...all) : Math.min(...all);
    };
    const name = i => 'Row ' + (Math.floor(i / 3) + 1) + ', column ' + (i % 3 + 1);
    const place = (i, who) => { g[i] = who; cells[i].innerHTML = ART[who]; cells[i].setAttribute('aria-label', name(i) + ', ' + who); };
    const later = (fn, ms) => { const id = run; setTimeout(() => { if (id === run) fn(); }, ms); };
    const settle = () => {
      const l = lineOf(g);
      if (!l && open(g).length) return false;
      mine = false;
      if (l) l.forEach(i => cells[i].classList.add('win'));
      if (l && g[l[0]] === 'O') { note.textContent = 'The computer wins'; api.sfx('bad'); later(() => api.over(), 1000); return true; }
      if (l) { wins++; api.add(1); api.sfx('win'); note.textContent = 'You win! Next round'; } else { api.sfx('flip'); note.textContent = 'A draw. Next round'; }
      later(() => { first = !first; round(); }, 1300);
      return true;
    };
    const think = () => {
      const free = open(g);
      let pick = free[Math.floor(Math.random() * free.length)];
      if (Math.random() > Math.max(.15, .6 - wins * .1)) { // makes fewer slips after every win
        let top = -2;
        for (const i of free) { g[i] = 'O'; const s = rate(g, 'X') + Math.random() * .1; g[i] = null; if (s > top) { top = s; pick = i; } }
      }
      place(pick, 'O'); api.sfx('flip');
      if (!settle()) { mine = true; note.textContent = 'Your turn'; }
    };
    const round = () => {
      g = Array(9).fill(null);
      cells.forEach((c, i) => { c.innerHTML = ''; c.className = ''; c.setAttribute('aria-label', name(i) + ', empty'); });
      mine = first; note.textContent = first ? 'Your turn' : 'Computer starts';
      if (!first) later(think, 600);
    };
    cells.forEach((c, i) => c.addEventListener('click', () => {
      if (!mine || g[i]) return;
      mine = false; place(i, 'X'); api.sfx('tap');
      if (!settle()) { note.textContent = 'Thinking'; later(think, 450); }
    }));
    return { start() { run++; wins = 0; first = true; round(); } };
  }
});
