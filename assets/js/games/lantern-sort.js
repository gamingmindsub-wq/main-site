/* Lantern Sort: move fireflies between lanterns until each lantern glows in one color. Every night can be solved. */
GML.register('lantern-sort', {
  title: 'Lantern Sort',
  hint: 'Tap a lantern, then another, to move the lights on top. Fill each lantern with one color.',
  create(api) {
    const U = GML.ui, COL = ['#ffd43b', '#ff6b6b', '#4dd4ac', '#5c9dff', '#c77dff', '#ff9f43', '#f06fb1', '#a3e635', '#e8f1ff']; let jars, pick, level, moves, past, win, first, t, S, LAST = 12;
    const same = j => { if (!j.length) return 0; let n = 1; while (n < j.length && j[j.length - 1 - n] === j[j.length - 1]) n++; return n; }, can = (a, b) => a !== b && a.length && b.length < 4 && (!b.length || b[b.length - 1] === a[a.length - 1]), done = J => J.every(j => !j.length || (j.length === 4 && same(j) === 4));
    const pour = (a, b) => { let n = Math.min(same(a), 4 - b.length); while (n--) b.push(a.pop()); };
    // Depth-first search for a solution, so no night is ever impossible
    const solve = J => { const seen = new Set(); let n = 0; const go = (J, d) => { if (done(J)) return []; const k = J.map(j => j.join('')).sort().join('|'); if (seen.has(k) || ++n > 20000 || d > 150) return null; seen.add(k); for (let a = 0; a < J.length; a++) { const s = same(J[a]); if (!s || s === 4) continue; let blank = false; for (let b = 0; b < J.length; b++) { if (!can(J[a], J[b])) continue; if (!J[b].length) { if (blank || s === J[a].length) continue; blank = true; } const K = J.map(j => [...j]); pour(K[a], K[b]); const r = go(K, d + 1); if (r) return [[a, b], ...r]; } } return null; }; return go(J, 0); };
    const build = () => { const n = Math.min(9, 2 + Math.ceil(level * .62)), l = [...Array(n * 4)].map((_, i) => i % n); do { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } jars = [...Array(n)].map((_, i) => l.slice(i * 4, i * 4 + 4)); jars.push([], []); } while (done(jars) || !solve(jars)); first = jars.map(j => [...j]); pick = -1; moves = 0; past = []; win = 0; };
    const spots = () => { const n = jars.length, rows = api.W > api.H * 1.2 || n < 5 ? (n > 9 && api.W < 700 ? 2 : 1) : 2, per = Math.ceil(n / rows); S = Math.min((api.W - 20) / per / 1.45, (api.H - 160) / rows / 5.4, 62); return jars.map((_, i) => { const r = Math.floor(i / per), c = Math.min(per, n - r * per); return { x: api.W / 2 + (i % per - (c - 1) / 2) * S * 1.45 - S * .55, y: 74 + (api.H - 150) * (r + .5) / rows - S * 2.4, w: S * 1.1, h: S * 4.9 }; }); };
    const tools = () => [{ x: api.W / 2 - 118, y: api.H - 56, w: 112, h: 42, t: 'Undo' }, { x: api.W / 2 + 6, y: api.H - 56, w: 112, h: 42, t: 'Restart' }];
    return {
      calm: true,
      start() { level = 1; t = 0; build(); },
      tap(x, y) {
        if (win) return; const [u, r] = tools(); if (U.on(u, x, y)) { if (past.length) { jars = past.pop(); pick = -1; api.sfx('flip'); } return; } if (U.on(r, x, y)) { jars = first.map(j => [...j]); past = []; moves = 0; pick = -1; return; }
        const i = spots().findIndex(b => x > b.x - S * .15 && x < b.x + b.w + S * .15 && y > b.y - S * .4 && y < b.y + b.h + 8); if (i < 0) { pick = -1; return; }
        if (pick < 0) { if (jars[i].length && !(jars[i].length === 4 && same(jars[i]) === 4)) { pick = i; api.sfx('flip'); } return; } if (pick === i) { pick = -1; return; }
        if (!can(jars[pick], jars[i])) { pick = jars[i].length ? i : -1; return; }
        past.push(jars.map(j => [...j])); pour(jars[pick], jars[i]); pick = -1; moves++; api.sfx(same(jars[i]) === 4 ? 'good' : 'tap'); if (done(jars)) { win = .001; const n = jars.length - 2; api.add(n * 10 + Math.max(0, n * 5 - moves) * 2); api.sfx('win'); }
      },
      step(dt) { t += dt; if (win) { win += dt; if (win > 1.4) { if (level === LAST) { api.over('You lit all ' + LAST + ' nights.', 'Every lantern is lit!'); win = .001; } else { level++; build(); } } } },
      draw(c) {
        const W = api.W, H = api.H, g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#1c2350'); g.addColorStop(1, '#51407a'); c.fillStyle = g; c.fillRect(0, 0, W, H); c.fillStyle = '#fff'; for (let i = 0; i < 40; i++) { c.globalAlpha = .3 + .3 * Math.sin(t + i); c.fillRect(i * 197 % W, i * 83 % (H * .6), 2, 2); } c.globalAlpha = 1; c.fillStyle = '#2b2450'; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W + 30; x += 30) c.lineTo(x, H - 70 - 26 * Math.sin(x / 90)); c.lineTo(W, H); c.fill();
        U.text(c, 'Night ' + level + ' of ' + LAST, 16, 30, 19, '#ffe9a8', 'left'); U.text(c, 'Moves ' + moves, W - 16, 30, 17, '#cfc6f2', 'right');
        spots().forEach((b, i) => { const j = jars[i], full = j.length === 4 && same(j) === 4, up = pick === i ? -S * .25 : 0, y = b.y + up; if (full) { const h = c.createRadialGradient(b.x + b.w / 2, y + b.h / 2, 0, b.x + b.w / 2, y + b.h / 2, S * 2.6); h.addColorStop(0, COL[j[0]] + '88'); h.addColorStop(1, COL[j[0]] + '00'); c.fillStyle = h; c.fillRect(b.x - S * 2, y - S, S * 5, S * 7); }
          c.strokeStyle = '#d9b26a'; c.lineWidth = 3; c.beginPath(); c.arc(b.x + b.w / 2, y, S * .3, Math.PI, 0); c.stroke(); U.box(c, b.x + S * .1, y, b.w - S * .2, S * .22, 4, '#d9b26a'); U.box(c, b.x, y + S * .2, b.w, S * 4.25, S * .24, pick === i ? 'rgba(255,255,255,.3)' : 'rgba(255,255,255,.14)'); U.box(c, b.x - S * .06, y + S * 4.42, b.w + S * .12, S * .24, 4, '#d9b26a');
          j.forEach((k, n) => { const x = b.x + b.w / 2, q = y + S * (3.88 - n * 1.02) + Math.sin(t * 2 + n + i) * 1.5, r = S * .43; c.fillStyle = COL[k]; c.beginPath(); c.arc(x, q, r, 0, 7); c.fill(); c.fillStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.arc(x - r * .3, q - r * .35, r * .25, 0, 7); c.fill(); U.text(c, 'ABCDEFGHI'[k], x + r * .1, q + r * .1, r * .85, 'rgba(20,10,50,.45)'); }); });
        tools().forEach(b => U.btn(c, b, '#ffe9a8')); if (win) { U.box(c, W / 2 - 80, H / 2 - 26, 160, 52, 26, '#ffe9a8'); U.text(c, 'All lit!', W / 2, H / 2 + 1, 24, '#2b2450'); }
      }
    };
  }
});
