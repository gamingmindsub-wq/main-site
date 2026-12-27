/* Four in a Row: score a point per win. One loss ends the run. */
GML.register('four-in-a-row', {
  title: 'Four in a Row',
  hint: 'You are plum. Line up four before the computer does. Keys 1 to 7 pick a column.',
  create(api) {
    const C = 7, R = 6, ORDER = [3, 2, 4, 1, 5, 0, 6], LINES = [];
    for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) for (const [a, b] of [[1, 0], [0, 1], [1, 1], [-1, 1]]) {
      const x = c + a * 3, y = r + b * 3;
      if (x >= 0 && x < C && y < R) LINES.push([0, 1, 2, 3].map(k => (r + b * k) * C + c + a * k));
    }
    const board = document.createElement('div');
    board.className = 'board bfour';
    board.innerHTML = '<p class="note" aria-live="polite"></p><div class="grid">' + '<button type="button"></button>'.repeat(42) + '</div>';
    api.stage.prepend(board);
    const note = board.querySelector('.note'), cells = [...board.querySelectorAll('button')];
    let g, mine, run = 0, wins = 0, first = true;
    const land = (b, c) => { for (let r = R - 1; r >= 0; r--) if (!b[r * C + c]) return r * C + c; return -1; };
    const won = b => LINES.find(l => b[l[0]] && l.every(i => b[i] === b[l[0]]));
    const value = b => { // positive is good for the computer (2)
      let s = 0;
      for (const l of LINES) {
        let me = 0, you = 0;
        for (const i of l) { if (b[i] === 2) me++; else if (b[i] === 1) you++; }
        if (me && you) continue;
        s += [0, 1, 6, 30, 10000][me] - [0, 1, 6, 34, 10000][you];
      }
      return s;
    };
    const search = (b, depth, lo, hi, who) => {
      const v = value(b);
      if (Math.abs(v) > 5000) return v + (v > 0 ? depth : -depth);
      if (!depth) return v;
      let best = who === 2 ? -1e9 : 1e9, any = false;
      for (const c of ORDER) {
        const i = land(b, c);
        if (i < 0) continue;
        any = true; b[i] = who; const s = search(b, depth - 1, lo, hi, 3 - who); b[i] = 0;
        if (who === 2) { best = Math.max(best, s); lo = Math.max(lo, s); } else { best = Math.min(best, s); hi = Math.min(hi, s); }
        if (lo >= hi) break;
      }
      return any ? best : 0;
    };
    const later = (fn, ms) => { const id = run; setTimeout(() => { if (id === run) fn(); }, ms); };
    const label = i => cells[i].setAttribute('aria-label', 'Row ' + (Math.floor(i / C) + 1) + ', column ' + (i % C + 1) + ', ' + ['empty', 'plum', 'mint'][g[i]]);
    const place = (i, who) => { g[i] = who; cells[i].className = who === 1 ? 'plum' : 'mint'; cells[i].style.setProperty('--fall', Math.floor(i / C) + 1); label(i); api.sfx('flip'); };
    const settle = () => {
      const l = won(g);
      if (!l && g.some(v => !v)) return false;
      mine = false;
      if (l) l.forEach(i => cells[i].classList.add('win'));
      if (l && g[l[0]] === 2) { note.textContent = 'The computer wins'; api.sfx('bad'); later(() => api.over(), 1500); return true; }
      if (l) { wins++; api.add(1); api.sfx('win'); note.textContent = 'You win! Next round'; } else note.textContent = 'A draw. Next round';
      later(() => { first = !first; round(); }, 1700);
      return true;
    };
    const think = () => {
      const slip = Math.random() < Math.max(.12, .5 - wins * .1), ahead = Math.min(4, 2 + wins); // thinks further ahead after every win
      let top = -1e9, pick = -1;
      for (const c of ORDER) {
        const i = land(g, c);
        if (i < 0) continue;
        g[i] = 2; const s = search(g, slip ? 1 : ahead, -1e9, 1e9, 1) + Math.random() * 3; g[i] = 0;
        if (s > top) { top = s; pick = i; }
      }
      place(pick, 2);
      if (!settle()) { mine = true; note.textContent = 'Your turn'; }
    };
    const round = () => {
      g = Array(42).fill(0);
      cells.forEach((c, i) => { c.className = ''; label(i); });
      mine = first; note.textContent = first ? 'Your turn' : 'Computer starts';
      if (!first) later(think, 700);
    };
    const drop = c => {
      if (!mine) return;
      const i = land(g, c);
      if (i < 0) return;
      mine = false; place(i, 1);
      if (!settle()) { note.textContent = 'Thinking'; later(think, 600); }
    };
    cells.forEach((b, i) => b.addEventListener('click', () => drop(i % C)));
    return { start() { run++; wins = 0; first = true; round(); }, key(k) { if (k >= '1' && k <= '7') drop(k - 1); } };
  }
});
