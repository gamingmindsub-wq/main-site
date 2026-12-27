/* Nine Boards: tic-tac-toe inside tic-tac-toe. The square you pick decides which board comes next. */
GML.register('nine-boards', {
  title: 'Nine Boards',
  hint: 'Win three small boards in a line. The square you choose sends the other player to that board.',
  create(api) {
    const U = GML.ui, LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]]; let B, big, next, turn, wins, wait, end, last, S, ox, oy, t;
    const won = b => { const l = LINES.find(l => b[l[0]] > 0 && b[l[0]] < 3 && b[l[0]] === b[l[1]] && b[l[0]] === b[l[2]]); return l ? b[l[0]] : b.every(Boolean) ? 3 : 0; };
    const legal = (N = next, G = big, Q = B) => { const o = []; for (let i = 0; i < 9; i++) if (!G[i] && (N < 0 || N === i)) for (let j = 0; j < 9; j++) if (!Q[i][j]) o.push([i, j]); return o; };
    const play = (i, j, who) => { B[i][j] = who; big[i] = won(B[i]); next = big[j] ? -1 : j; last = [i, j]; const w = won(big); if (w) { end = .001; end = { w, t: 0 }; if (w === 1) { wins++; api.add(1); api.sfx('win'); } else api.sfx(w === 2 ? 'bad' : 'flip'); } else turn = 3 - who; };
    const value = (b, who) => LINES.reduce((s, l) => { const m = l.filter(k => b[k] === who).length, o = l.filter(k => b[k] && b[k] !== who).length; return s + (o ? 0 : [0, 1, 4, 40][m]); }, 0);
    // The computer looks at its move and your best answer. Early on it often just guesses.
    const think = () => { const L = legal(); if (Math.random() < Math.max(.08, .6 - wins * .1)) return L[Math.floor(Math.random() * L.length)]; let b = -1e9, m = L[0]; const score = (Q, G) => { let s = value(G, 2) * 30 - value(G, 1) * 32; for (let i = 0; i < 9; i++) if (!G[i]) s += value(Q[i], 2) - value(Q[i], 1); return s; }; for (const [i, j] of L) { const Q = B.map(q => [...q]), G = [...big]; Q[i][j] = 2; G[i] = won(Q[i]); let s; if (won(G) === 2) s = 1e8; else { s = 1e8; for (const [a, d] of legal(G[j] ? -1 : j, G, Q)) { Q[a][d] = 1; const o = G[a]; G[a] = won(Q[a]); s = Math.min(s, won(G) === 1 ? -1e7 : score(Q, G)); G[a] = o; Q[a][d] = 0; } if (s === 1e8) s = 0; } s += Math.random(); if (s > b) { b = s; m = [i, j]; } } return m; };
    const fresh = first => { B = [...Array(9)].map(() => Array(9).fill(0)); big = Array(9).fill(0); next = -1; turn = first; end = null; last = null; wait = .6; };
    const lay = () => { S = Math.min(api.W - 24, api.H - 96) / 9.6; ox = (api.W - S * 9.6) / 2; oy = 60 + (api.H - 84 - S * 9.6) / 2; }, at = (i, j) => [ox + S * (i % 3 * 3.3 + j % 3), oy + S * (Math.floor(i / 3) * 3.3 + Math.floor(j / 3))];
    return {
      calm: true,
      start() { wins = 0; t = 0; this.games = 0; fresh(1); lay(); },
      tap(x, y) { if (turn !== 1 || end) return; lay(); const m = legal().find(([i, j]) => { const [a, b] = at(i, j); return x >= a && y >= b && x < a + S && y < b + S; }); if (m) { api.sfx('tap'); wait = .55; play(...m, 1); } },
      step(dt) { t += dt; if (end) { end.t += dt; if (end.t > 1.8) { if (end.w === 2) { api.over('The computer got three boards. You won ' + wins + (wins === 1 ? ' game.' : ' games.')); end.t = 0; } else fresh(++this.games % 2 ? 2 : 1); } return; } if (turn === 2 && (wait -= dt) < 0) { play(...think(), 2); if (!end) api.sfx('flip'); } },
      draw(c) {
        lay(); const W = api.W, H = api.H; c.fillStyle = '#efe4ff'; c.fillRect(0, 0, W, H); c.fillStyle = '#e4d5fb'; for (let i = 0; i < W / 48; i++) for (let j = 0; j < H / 48; j++) if ((i + j) % 2) c.fillRect(i * 48, j * 48, 48, 48);
        U.text(c, end ? ['', 'You win!', 'Computer wins', 'A draw'][end.w] : turn === 1 ? (next < 0 ? 'Your turn: any bright board' : 'Your turn: the bright board') : 'Computer is thinking', W / 2, 32, 20, '#3b2563');
        const sign = (v, x, y, s) => { c.lineWidth = s * .16; c.lineCap = 'round'; if (v === 1) { c.strokeStyle = '#e4572e'; c.beginPath(); c.moveTo(x - s * .28, y - s * .28); c.lineTo(x + s * .28, y + s * .28); c.moveTo(x + s * .28, y - s * .28); c.lineTo(x - s * .28, y + s * .28); c.stroke(); } if (v === 2) { c.strokeStyle = '#2e86ab'; c.beginPath(); c.arc(x, y, s * .28, 0, 7); c.stroke(); } };
        for (let i = 0; i < 9; i++) { const [x, y] = at(i, 0), live = !end && !big[i] && (next < 0 || next === i); U.box(c, x - S * .1, y - S * .1, S * 3.2, S * 3.2, S * .2, live ? (turn === 1 ? '#ffc928' : '#9fd0e4') : '#b7a3da'); for (let j = 0; j < 9; j++) { const [a, b] = at(i, j), m = last && last[0] === i && last[1] === j; U.box(c, a + 1.500, b + 1.500, S - 3, S - 3, S * .13, m ? '#fff2b8' : live ? '#fff' : '#ede6f8'); if (B[i][j]) { c.globalAlpha = big[i] ? .25 : 1; sign(B[i][j], a + S / 2, b + S / 2, S); c.globalAlpha = 1; } } if (big[i] && big[i] < 3) sign(big[i], x + S * 1.5, y + S * 1.5, S * 3.2); }
      }
    };
  }
});
