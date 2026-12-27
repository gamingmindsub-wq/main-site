/* Tipsy Cargo: load a small boat without tipping it. Weight on one side makes it lean. */
GML.register('tipsy-cargo', {
  title: 'Tipsy Cargo',
  hint: 'Move with left and right, turn with up or a tap, drop with down. Keep the boat level.',
  create(api) {
    const C = 9, R = 8; // deck width and how high the cargo may go
    // Goods come in odd shapes and weights: [cells, weight of each cell, colours]
    const GOODS = [
      [[[0, 0]], 3, ['#6b7390', '#4c5370'], 'anvil'], [[[0, 0], [1, 0]], 1, ['#ffb84d', '#d98a1f'], 'melons'], [[[0, 0], [1, 0], [2, 0]], 1, ['#e0634f', '#b5412f'], 'rugs'],
      [[[0, 0], [1, 0], [0, 1]], 1, ['#5bbf8a', '#38956a'], 'plants'], [[[0, 0], [2, 0], [0, 1], [1, 1], [2, 1]], 1, ['#a98bf0', '#7c5dcb'], 'sofa'], [[[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]], 1, ['#f58fb4', '#cc5f89'], 'cake']
    ];
    let grid, now, next, boat, lean, show, wave, drop, tipped, count, gone;
    const cells = (p, dx = 0, dy = 0) => p.c.map(([x, y]) => [x + p.x + dx, y + p.y + dy]);
    const free = l => l.every(([x, y]) => x >= 0 && x < C && y >= 0 && !(grid[y] && grid[y][x]));
    const pick = () => { const g = GOODS[Math.floor(Math.random() * (count < 4 ? 4 : 6))]; return { c: g[0].map(q => [...q]), w: g[1], col: g[2] }; };
    const limit = () => Math.max(9, 17 - boat * 1.3);
    const pull = () => { let t = 0; grid.forEach(r => r.forEach((q, x) => { if (q) t += (x - (C - 1) / 2) * q.w; })); return t; };
    const bring = () => { now = next || pick(); next = pick(); const w = Math.max(...now.c.map(q => q[0])) + 1; now.x = Math.floor((C - w) / 2); now.y = R + 2; now.f = 0; drop = false; };
    const land = () => {
      let high = 0; for (const [x, y] of cells(now)) { (grid[y] ||= Array(C).fill(null))[x] = { w: now.w, col: now.col }; high = Math.max(high, y); }
      for (let y = 0; y < grid.length; y++) grid[y] ||= Array(C).fill(null);
      count++; api.add(now.c.length); api.sfx('tap'); lean = pull() / limit();
      if (Math.abs(lean) >= 1) { tipped = .001; api.sfx('bad'); return; }
      if (high >= R - 1) { const full = grid.slice(0, R).flat().filter(Boolean).length; api.add(10 + Math.round(full / 2)); api.sfx('win'); gone = .001; return; }
      bring();
    };
    const fresh = () => { grid = []; lean = 0; bring(); };
    const shift = d => { if (now && !tipped && !gone && free(cells(now, d))) { now.x += d; api.sfx('flip'); } };
    const turn = () => {
      if (tipped || gone) return; const h = Math.max(...now.c.map(q => q[0])), c = now.c.map(([x, y]) => [y, h - x]);
      for (const k of [0, -1, 1, -2]) { const t = { ...now, c, x: now.x + k }; if (free(cells(t))) { now = t; api.sfx('flip'); return; } }
    };
    return {
      start() { boat = 1; count = 0; show = wave = tipped = gone = 0; next = null; fresh(); },
      dir(d) { d === 'left' ? shift(-1) : d === 'right' ? shift(1) : d === 'up' ? turn() : drop = !tipped && !gone; },
      poke() { turn(); }, key(k) { if (k === ' ') drop = !tipped && !gone; },
      step(dt) {
        wave += dt;
        if (tipped) { tipped += dt; show += Math.sign(lean) * dt * 1.6; if (tipped > 1.1) api.over('Too much on one side! ' + (boat - 1) + (boat === 2 ? ' boat' : ' boats') + ' sailed.', 'Splash!'); return; }
        if (gone) { gone += dt; if (gone > 1.5) { gone = 0; boat++; show = 0; fresh(); } return; }
        show += (lean * .3 - show) * Math.min(1, dt * 4);
        now.f += dt * (drop ? 45 : Math.min(5, .95 + boat * .22 + count * .012));
        while (now.f >= 1) { if (free(cells(now, 0, -1))) { now.y--; now.f--; } else { now.f = 0; land(); break; } }
      },
      draw(c) {
        const W = api.W, H = api.H, u = Math.min(W / (C + 1.6), H / (R + 8)), sea = H - u * 2.1, sky = c.createLinearGradient(0, 0, 0, sea);
        sky.addColorStop(0, '#ffe9b8'); sky.addColorStop(1, '#ffc3a0'); c.fillStyle = sky; c.fillRect(0, 0, W, H); c.fillStyle = '#fff5dc'; c.beginPath(); c.arc(W * .8, H * .2, 40, 0, 7); c.fill();
        c.fillStyle = '#e2a08c'; for (let i = 0; i < W / 70 + 1; i++) { const h = 50 + i * 47 % 70; c.fillRect(i * 74 - 10, sea - h, 62, h); c.beginPath(); c.moveTo(i * 74 - 16, sea - h); c.lineTo(i * 74 + 21, sea - h - 26); c.lineTo(i * 74 + 58, sea - h); c.fill(); }
        const off = gone ? gone * gone * W * .55 : 0, bob = Math.sin(wave * 1.7) * 3;
        const crate = (x, y, col) => { c.fillStyle = col[1]; c.beginPath(); c.roundRect(x + 1, y + 1, u - 2, u - 2, u * .14); c.fill(); c.fillStyle = col[0]; c.beginPath(); c.roundRect(x + 1, y + 1, u - 2, u - 6, u * .14); c.fill(); c.fillStyle = 'rgba(255,255,255,.32)'; c.fillRect(x + u * .2, y + u * .22, u * .6, u * .1); c.fillRect(x + u * .2, y + u * .55, u * .6, u * .1); };
        c.save(); c.translate(W / 2 + off, sea + bob + (tipped ? tipped * 40 : 0)); c.rotate(show);
        const L = -C * u / 2, deck = -u * .5;
        c.strokeStyle = 'rgba(90,40,50,.25)'; c.setLineDash([6, 7]); c.lineWidth = 2; c.beginPath(); c.moveTo(L, deck - R * u); c.lineTo(-L, deck - R * u); c.stroke(); c.setLineDash([]);
        c.fillStyle = '#2f6fb0'; c.beginPath(); c.moveTo(L - u * .7, deck); c.lineTo(-L + u * .7, deck); c.quadraticCurveTo(-L, u * 1.5, -L - u * 1.6, u * 1.5); c.lineTo(L + u * 1.6, u * 1.5); c.quadraticCurveTo(L, u * 1.5, L - u * .7, deck); c.fill(); c.fillStyle = '#fff'; c.fillRect(L - u * .7, deck, C * u + u * 1.4, u * .22);
        for (let i = -2; i < 3; i++) { c.fillStyle = '#d9efff'; c.beginPath(); c.arc(i * u * 1.4, u * .3, u * .2, 0, 7); c.fill(); }
        grid.forEach((r, y) => r.forEach((q, x) => { if (q) crate(L + x * u, deck - (y + 1) * u, q.col); }));
        if (!tipped && !gone) { // where it will land, then the load on its hook
          let d = 0; while (free(cells(now, 0, d - 1))) d--;
          c.fillStyle = 'rgba(70,30,50,.16)'; for (const [x, y] of cells(now, 0, d)) { c.beginPath(); c.roundRect(L + x * u + 2, deck - (y + 1) * u + 2, u - 4, u - 4, u * .14); c.fill(); }
          const f = free(cells(now, 0, -1)) ? now.f * u : 0, q = cells(now), top = Math.max(...q.map(k => k[1])), mx = q.filter(k => k[1] === top)[0][0]; c.strokeStyle = '#5a3344'; c.lineWidth = 2; c.beginPath(); c.moveTo(L + (mx + .5) * u, deck - (top + 1) * u + f); c.lineTo(L + (mx + .5) * u, -H * 1.2); c.stroke();
          for (const [x, y] of q) crate(L + x * u, deck - (y + 1) * u + f, now.col);
        }
        c.restore();
        for (const [col, dy, s] of [['#3aa0c4', 0, 1], ['#2b86ad', 22, -1]]) { c.fillStyle = col; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W + 10; x += 10) c.lineTo(x, sea + u * .75 + dy + Math.sin(x / 34 + wave * 2 * s) * 5); c.lineTo(W, H); c.fill(); }
        // Balance gauge
        const gw = 150, gx = 16; c.fillStyle = 'rgba(90,40,50,.25)'; c.beginPath(); c.roundRect(gx, 18, gw, 16, 8); c.fill(); c.fillStyle = 'rgba(255,255,255,.7)'; c.fillRect(gx + gw / 2 - 1, 14, 2, 24); c.fillStyle = Math.abs(lean) > .65 ? '#ff2e4d' : '#38956a'; c.beginPath(); c.arc(gx + gw / 2 + Math.max(-1, Math.min(1, lean)) * (gw / 2 - 10), 26, 10, 0, 7); c.fill();
        c.fillStyle = '#5a2b3a'; c.font = '400 16px "Lilita One", sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText('Balance', gx, 50); c.textAlign = 'right'; c.fillText('Boat ' + boat, W - 16, 26); c.fillText('Next', W - 16, 50);
        for (const [x, y] of next.c) { c.fillStyle = next.col[0]; c.beginPath(); c.roundRect(W - 66 + x * 16, 92 - y * 16 + 4, 15, 15, 3); c.fill(); }
      }
    };
  }
});
