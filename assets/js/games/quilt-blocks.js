/* Quilt Blocks: sew cloth patches into a 9 by 9 quilt. Full rows, columns and 3 by 3 squares come away finished. */
GML.register('quilt-blocks', {
  title: 'Quilt Blocks',
  hint: 'Drag the patches onto the quilt. Fill a row, a column or a 3 by 3 square to finish it.',
  create(api) {
    const N = 9, U = GML.ui, CLOTH = [['#e4572e', '#ffb199'], ['#2e86ab', '#a9dcf0'], ['#f2a541', '#ffe2ac'], ['#5b8e55', '#c4e3bb'], ['#8d5a97', '#dfc0e6']];
    // Small patches first, awkward ones once you have got going
    const EASY = ['1', '11', '1/1', '111', '1/1/1', '10/11', '11/10', '01/11', '11/01', '11/11'], HARD = ['1111', '1/1/1/1', '100/100/111', '111/001/001', '010/111', '110/011', '011/110', '101/111', '111/111/111', '11111', '010/111/010', '111/010'];
    let grid, tray, held, streak, pops, S, gx, gy, ty, tx, wide;
    const lay = () => { wide = api.W > api.H * 1.15; S = Math.floor(wide ? Math.min((api.H - 32) / N, (api.W - 260) / N) : Math.min((api.W - 24) / N, (api.H - 190) / N)); const w = S * N; gx = wide ? (api.W - w - 210) / 2 : (api.W - w) / 2; gy = wide ? (api.H - w) / 2 : Math.max(16, (api.H - w - 160) / 2); tx = i => wide ? gx + w + 120 : api.W * (i + .5) / 3; ty = i => wide ? api.H * (i + .5) / 3 : gy + w + 88; };
    const make = () => { const pool = placed() < 12 || Math.random() < Math.max(.3, .75 - api_n / 160) ? EASY : HARD, t = pool[Math.floor(Math.random() * pool.length)]; const c = []; t.split('/').forEach((r, y) => [...r].forEach((v, x) => { if (v === '1') c.push([x, y]); })); return { c, w: Math.max(...c.map(q => q[0])) + 1, h: Math.max(...c.map(q => q[1])) + 1, k: Math.floor(Math.random() * 5) }; };
    let api_n = 0; const placed = () => api_n;
    const fits = (p, x, y) => p.c.every(([a, b]) => x + a >= 0 && x + a < N && y + b >= 0 && y + b < N && grid[y + b][x + a] < 0);
    const any = p => { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (fits(p, x, y)) return true; return false; };
    const spot = () => { const p = held.p; return [Math.round((held.x - p.w * S / 2 - gx) / S), Math.round((held.y - p.h * S / 2 - gy) / S)]; };
    const sets = () => { const r = []; for (let i = 0; i < N; i++) { r.push([...Array(N)].map((_, j) => [j, i])); r.push([...Array(N)].map((_, j) => [i, j])); r.push([...Array(N)].map((_, j) => [i % 3 * 3 + j % 3, Math.floor(i / 3) * 3 + Math.floor(j / 3)])); } return r; };
    const put = (i, x, y) => {
      const p = tray[i]; p.c.forEach(([a, b]) => { grid[y + b][x + a] = p.k; }); tray[i] = null; api_n++; api.add(p.c.length); api.sfx('tap');
      const full = sets().filter(s => s.every(([a, b]) => grid[b][a] >= 0));
      if (full.length) {
        streak++; let pts = 0; for (const s of full) pts += s.every(([a, b]) => grid[b][a] === grid[s[0][1]][s[0][0]]) ? 40 : 18;
        api.add(pts * full.length + (streak - 1) * 5); api.sfx(full.length > 1 ? 'perfect' : 'good'); for (const s of full) for (const [a, b] of s) if (grid[b][a] >= 0) { pops.push({ a, b, k: grid[b][a], t: 0 }); grid[b][a] = -1; }
      } else streak = 0;
      if (tray.every(t => !t)) { tray = [make(), make(), make()]; if (!tray.some(any)) tray[0] = { c: [[0, 0]], w: 1, h: 1, k: 0 }; }
      if (!tray.some(t => t && any(t))) { api.sfx('bad'); api.over('No patch fits any more. You placed ' + api_n + '.', 'Quilt finished'); }
    };
    const patch = (c, x, y, s, k, o = 1) => { const [m, l] = CLOTH[k]; c.globalAlpha = o; U.box(c, x + 1, y + 1, s - 2, s - 2, s * .14, m); c.fillStyle = l; if (k === 0) { for (const [a, b] of [[.3, .3], [.7, .3], [.5, .5], [.3, .7], [.7, .7]]) { c.beginPath(); c.arc(x + s * a, y + s * b, s * .07, 0, 7); c.fill(); } } else if (k === 1) for (const a of [.24, .46, .68]) c.fillRect(x + s * a, y + 2, s * .09, s - 4); else if (k === 2) { c.fillRect(x + 2, y + s * .42, s - 4, s * .16); c.fillRect(x + s * .42, y + 2, s * .16, s - 4); } else if (k === 3) { c.beginPath(); c.moveTo(x + s * .5, y + s * .2); c.lineTo(x + s * .8, y + s * .5); c.lineTo(x + s * .5, y + s * .8); c.lineTo(x + s * .2, y + s * .5); c.fill(); } else { c.beginPath(); c.arc(x + s * .5, y + s * .5, s * .27, 0, 7); c.fill(); c.fillStyle = m; c.beginPath(); c.arc(x + s * .5, y + s * .5, s * .13, 0, 7); c.fill(); } c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 1.2; c.setLineDash([3, 3]); c.strokeRect(x + 4, y + 4, s - 8, s - 8); c.setLineDash([]); c.globalAlpha = 1; };
    return {
      calm: true,
      start() { grid = [...Array(N)].map(() => Array(N).fill(-1)); api_n = 0; streak = 0; pops = []; held = null; tray = [make(), make(), make()]; lay(); },
      tap(x, y) { lay(); let b = 1e9, k = -1; tray.forEach((p, i) => { if (p) { const d = Math.hypot(x - tx(i), y - ty(i)); if (d < b) { b = d; k = i; } } }); if (k >= 0 && b < 74) { held = { i: k, p: tray[k], x, y: y - (api.touch ? 70 : 0) }; api.sfx('flip'); } },
      move(x, y) { if (held) { held.x = x; held.y = y - (api.touch ? 70 : 0); } },
      up() { if (!held) return; const [x, y] = spot(), i = held.i, ok = fits(held.p, x, y); held = null; if (ok) put(i, x, y); },
      step(dt) { for (const p of pops) p.t += dt * 2.6; pops = pops.filter(p => p.t < 1); },
      draw(c) {
        lay(); const W = api.W, H = api.H, w = S * N; c.fillStyle = '#f6e7d2'; c.fillRect(0, 0, W, H); c.strokeStyle = '#ecd6b8'; c.lineWidth = 2; for (let i = -H; i < W; i += 34) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + H, H); c.stroke(); }
        U.box(c, gx - 8, gy - 8, w + 16, w + 16, 12, '#7a4b3a'); U.box(c, gx, gy, w, w, 4, '#fffaf1');
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { if ((Math.floor(x / 3) + Math.floor(y / 3)) % 2) { c.fillStyle = '#f7ead6'; c.fillRect(gx + x * S, gy + y * S, S, S); } }
        c.strokeStyle = '#e6d2b5'; c.lineWidth = 1; for (let i = 1; i < N; i++) { c.beginPath(); c.moveTo(gx + i * S, gy); c.lineTo(gx + i * S, gy + w); c.moveTo(gx, gy + i * S); c.lineTo(gx + w, gy + i * S); c.stroke(); }
        grid.forEach((r, y) => r.forEach((k, x) => { if (k >= 0) patch(c, gx + x * S, gy + y * S, S, k); }));
        for (const p of pops) { const s = S * (1 + p.t * .3); patch(c, gx + (p.a + .5) * S - s / 2, gy + (p.b + .5) * S - s / 2 - p.t * 14, s, p.k, 1 - p.t); }
        tray.forEach((p, i) => { if (!p || (held && held.i === i)) return; const s = Math.min(24, 112 / Math.max(p.w, p.h)), dim = any(p) ? 1 : .35; p.c.forEach(([a, b]) => patch(c, tx(i) + (a - p.w / 2) * s, ty(i) + (b - p.h / 2) * s, s, p.k, dim)); });
        if (held) { const [x, y] = spot(), p = held.p; if (fits(p, x, y)) p.c.forEach(([a, b]) => patch(c, gx + (x + a) * S, gy + (y + b) * S, S, p.k, .4)); p.c.forEach(([a, b]) => patch(c, held.x + (a - p.w / 2) * S, held.y + (b - p.h / 2) * S, S, p.k)); }
      }
    };
  }
});
