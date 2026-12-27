/* Sudoku: a new puzzle every game, always with exactly one answer. Three mistakes end it. */
GML.register('sudoku', {
  title: 'Sudoku',
  hint: 'Pick a square, then a number. Arrow keys and 1 to 9 work too.',
  create(api) {
    const board = document.createElement('div');
    board.className = 'board bsud';
    board.innerHTML = '<p class="note" aria-live="polite"></p><div class="grid">' + '<button type="button" tabindex="-1"></button>'.repeat(81) + '</div>' +
      '<div class="pad">' + [1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => '<button type="button" aria-label="Enter ' + n + '">' + n + '</button>').join('') + '</div>';
    api.stage.prepend(board);
    const note = board.querySelector('.note'), cells = [...board.querySelectorAll('.grid button')], pad = [...board.querySelectorAll('.pad button')];
    const box = i => Math.floor(i / 27) * 3 + Math.floor(i % 9 / 3);
    const mix = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    let answer, g, at, wrong, live, run = 0, wins = 0;
    // Counts answers, stopping at two: a fair puzzle has exactly one
    const solutions = b => {
      const row = Array(9).fill(0), col = Array(9).fill(0), sq = Array(9).fill(0);
      b.forEach((v, i) => { if (v) { row[Math.floor(i / 9)] |= 1 << v; col[i % 9] |= 1 << v; sq[box(i)] |= 1 << v; } });
      const go = () => {
        let pick = -1, few = 10, used = 0;
        for (let i = 0; i < 81; i++) if (!b[i]) {
          const u = row[Math.floor(i / 9)] | col[i % 9] | sq[box(i)];
          let n = 0; for (let v = 1; v < 10; v++) if (!(u >> v & 1)) n++;
          if (n < few) { few = n; pick = i; used = u; if (n < 2) break; }
        }
        if (pick < 0) return 1;
        let total = 0;
        for (let v = 1; v < 10 && total < 2; v++) if (!(used >> v & 1)) {
          const r = Math.floor(pick / 9), c = pick % 9, s = box(pick), bit = 1 << v;
          b[pick] = v; row[r] |= bit; col[c] |= bit; sq[s] |= bit;
          total += go();
          b[pick] = 0; row[r] &= ~bit; col[c] &= ~bit; sq[s] &= ~bit;
        }
        return total;
      };
      return go();
    };
    const make = () => {
      const lines = () => mix([0, 1, 2]).flatMap(b => mix([0, 1, 2]).map(k => b * 3 + k));
      const rows = lines(), cols = lines(), num = mix([1, 2, 3, 4, 5, 6, 7, 8, 9]);
      answer = rows.flatMap(r => cols.map(c => num[(r * 3 + Math.floor(r / 3) + c) % 9]));
      g = [...answer];
      let left = 81;
      for (const i of mix([...Array(81).keys()])) {
        if (left <= Math.max(32, 48 - wins * 4)) break; // fewer numbers to start from after every win
        const v = g[i]; g[i] = 0;
        if (solutions([...g]) === 1) left--; else g[i] = v;
      }
    };
    const paint = () => {
      cells.forEach((c, i) => {
        c.textContent = g[i] || '';
        c.classList.toggle('sel', i === at);
        c.classList.toggle('near', i !== at && (i % 9 === at % 9 || Math.floor(i / 9) === Math.floor(at / 9) || box(i) === box(at)));
        c.classList.toggle('same', i !== at && !!g[at] && g[i] === g[at]);
        c.tabIndex = i === at ? 0 : -1;
        c.setAttribute('aria-label', 'Row ' + (Math.floor(i / 9) + 1) + ', column ' + (i % 9 + 1) + ', ' + (g[i] || 'empty'));
      });
      pad.forEach((b, n) => { b.disabled = g.filter(v => v === n + 1).length === 9; });
    };
    const status = () => { note.textContent = 'Mistakes: ' + wrong + ' of 3'; };
    const enter = n => {
      if (!live || g[at]) return;
      if (answer[at] !== n) {
        wrong++; status(); api.sfx('bad');
        const c = cells[at]; c.classList.remove('bad'); void c.offsetWidth; c.classList.add('bad');
        if (wrong === 3) { live = false; api.over('That was your third mistake.'); }
        return;
      }
      g[at] = n; cells[at].classList.add('mine'); api.add(10); api.sfx('good'); paint();
      if (g.every(Boolean)) {
        const bonus = 200 - wrong * 50, id = run;
        live = false; wins++; api.add(bonus); api.sfx('win'); note.textContent = 'Solved!';
        setTimeout(() => { if (id === run) api.over('Puzzle solved, with a ' + bonus + ' point bonus.', 'You win!'); }, 900);
      }
    };
    cells.forEach((c, i) => c.addEventListener('click', () => { at = i; paint(); }));
    pad.forEach((b, n) => b.addEventListener('click', () => enter(n + 1)));
    return {
      noSwipe: true,
      start() { run++; make(); wrong = 0; live = true; at = g.indexOf(0); cells.forEach(c => { c.className = ''; }); status(); paint(); },
      key(k) { if (k >= '1' && k <= '9') enter(+k); },
      dir(d) {
        const r = Math.floor(at / 9), c = at % 9;
        at = d === 'left' ? r * 9 + (c + 8) % 9 : d === 'right' ? r * 9 + (c + 1) % 9 : d === 'up' ? (r + 8) % 9 * 9 + c : (r + 1) % 9 * 9 + c;
        paint();
      }
    };
  }
});
