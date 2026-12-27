/* Firefly Tunnel: fly through a hollow tree. Your light fades, so drink the dew to keep seeing ahead. */
GML.register('firefly-tunnel', {
  title: 'Firefly Tunnel',
  hint: 'Hold the left or right side, or the arrow keys, to fly around the tunnel. Go through the gaps.',
  create(api) {
    const N = 8, SEG = Math.PI * 2 / N, FAR = 34;
    let a, va, z, gates, drops, nextAt, glow, passed, time, hue;
    const speed = () => Math.min(19, 8 + passed * .13);
    const wrap = t => Math.atan2(Math.sin(t), Math.cos(t));
    const spawn = () => {
      const n = gates.made = (gates.made || 0) + 1, shut = n < 5 ? 3 : n < 14 ? 4 : n < 30 ? 5 : 6;
      // The way through is never far from the last one
      const last = gates.gap ?? Math.PI / 2, reach = Math.min(2.6, .9 + n * .05), gap = last + (Math.random() * 2 - 1) * reach; gates.gap = gap;
      const open = N - shut, spin = n > 16 && Math.random() < .35 ? (Math.random() < .5 ? -1 : 1) * (.25 + Math.random() * .35) : 0, at = nextAt;
      gates.push({ z: at, from: gap + open * SEG / 2, span: shut * SEG, spin, passed: false });
      if (n % 3 === 0) drops.push({ z: at + speed() * .5, a: gap });
      nextAt += speed() * Math.max(1.02, 1.6 - n * .012);
    };
    return {
      start() { a = Math.PI / 2; va = 0; z = 0; gates = []; drops = []; nextAt = 22; glow = 1; passed = 0; time = 0; hue = 95; for (let i = 0; i < 4; i++) spawn(); },
      step(dt) {
        time += dt; const v = speed(); z += v * dt;
        let turn = (api.held.has('right') ? 1 : 0) - (api.held.has('left') ? 1 : 0);
        for (const f of api.fingers.values()) turn = f.x > api.W / 2 ? 1 : -1;
        // Right moves you to the right when you are at the bottom of the tunnel
        va += (-turn * 3.9 - va) * Math.min(1, dt * 14); a += va * dt;
        while (nextAt < z + FAR + 12) spawn();
        glow = Math.max(.12, glow - dt * .028);
        for (const g of gates) {
          g.from += g.spin * dt;
          if (!g.passed && g.z <= z) {
            g.passed = true; const t = ((a - g.from) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
            if (t > .1 && t < g.span - .1) { api.sfx('bad'); api.over('You flew through ' + passed + (passed === 1 ? ' gate.' : ' gates.')); return; }
            passed++; api.add(1); if (passed % 5 === 0) api.sfx('flip');
          }
        }
        for (const d of drops) if (!d.gone && d.z <= z) { d.gone = true; if (Math.abs(wrap(a - d.a)) < .5) { glow = Math.min(1, glow + .4); api.add(2); api.sfx('good'); } }
        gates.splice(0, gates.length, ...gates.filter(g => g.z > z - 1)); drops = drops.filter(d => !d.gone);
        hue = 95 + Math.floor(passed / 12) * 55;
      },
      draw(c) {
        const W = api.W, H = api.H, R = Math.hypot(W, H) * .5, D = 3.2, ring = q => R * D * .9 / (q + D), see = 13 + glow * 21;
        const cx = q => W / 2 + Math.sin((z + q) * .035) * q * 2.6 - Math.sin(z * .035) * 0, cy = q => H * .46 + Math.cos((z + q) * .028) * q * 1.7;
        const lit = q => Math.max(0, Math.min(1, 1 - q / see));
        c.fillStyle = '#0c1512'; c.fillRect(0, 0, W, H);
        const wall = (q1, q2, t1, t2, col) => { const r1 = ring(q1), r2 = ring(q2); c.fillStyle = col; c.beginPath(); c.arc(cx(q1), cy(q1), r1, t1, t2); c.arc(cx(q2), cy(q2), r2, t2, t1, true); c.closePath(); c.fill(); };
        const step = 2, off = z % step, row0 = Math.floor(z / step), items = [];
        for (let i = Math.ceil(FAR / step); i >= -1; i--) { const q = i * step - off; if (q < -D + .6 - step) continue; items.push({ q, i }); }
        for (const { q, i } of items) {
          const n = Math.max(-D + .5, q), l = lit(q + 1);
          for (let s = 0; s < N * 2; s++) { const k = (s + row0 + i) % 2 ? 1 : .8, m = ((s * 7 + (row0 + i) * 13) % 5) * .03; wall(n, q + step, s * SEG / 2, (s + 1) * SEG / 2 + .01, `hsl(${hue - 55 + m * 200} 38% ${(4 + 34 * l * l * (k + m)).toFixed(1)}%)`); }
          for (const o of [...gates, ...drops].filter(o => o.z - z > q && o.z - z <= q + step).sort((x, y) => y.z - x.z)) {
            const d = o.z - z, b = .25 + .75 * lit(d), r = ring(d), X = cx(d), Y = cy(d);
            if (o.span) {
              const inner = r * .3; c.fillStyle = `hsl(${hue - 60} 60% ${20 * b}%)`; c.beginPath(); c.arc(cx(d + .7), cy(d + .7), ring(d + .7), o.from, o.from + o.span); c.arc(cx(d + .7), cy(d + .7), ring(d + .7) * .3, o.from + o.span, o.from, true); c.fill();
              c.fillStyle = `hsl(${hue + 235} 78% ${58 * b}%)`; c.beginPath(); c.arc(X, Y, r * 1.01, o.from, o.from + o.span); c.arc(X, Y, inner, o.from + o.span, o.from, true); c.closePath(); c.fill();
              c.strokeStyle = `hsl(${hue + 235} 90% ${82 * b}%)`; c.lineWidth = Math.max(1, r * .025); c.stroke();
              for (let s = .5; s < o.span / SEG; s++) { const t = o.from + s * SEG; c.fillStyle = `hsl(48 95% ${66 * b}%)`; c.beginPath(); c.arc(X + Math.cos(t) * r * .66, Y + Math.sin(t) * r * .66, r * .055, 0, 7); c.fill(); }
            } else { const x = X + Math.cos(o.a) * r * .72, y = Y + Math.sin(o.a) * r * .72; c.fillStyle = 'rgba(140,235,255,.3)'; c.beginPath(); c.arc(x, y, r * .15, 0, 7); c.fill(); c.fillStyle = '#9af0ff'; c.beginPath(); c.arc(x, y, r * .085, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(x - r * .025, y - r * .03, r * .025, 0, 7); c.fill(); }
          }
        }
        // The firefly
        const r = Math.min(ring(0) * .72, Math.min(W, H) * .4), x = cx(0) + Math.cos(a) * r, y = cy(0) + Math.sin(a) * r, u = Math.min(W, H) / 400, f = Math.sin(time * 45) * .5;
        const h = c.createRadialGradient(x, y, 0, x, y, 95 * u * (.5 + glow)); h.addColorStop(0, 'rgba(255,240,130,.75)'); h.addColorStop(1, 'rgba(255,240,130,0)'); c.fillStyle = h; c.fillRect(0, 0, W, H);
        c.save(); c.translate(x, y); c.rotate(a - Math.PI / 2 - va * .12); c.scale(u, u);
        c.fillStyle = 'rgba(230,250,255,.75)'; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * 15, -8, 15, 7, s * (-.5 + f), 0, 7); c.fill(); }
        c.fillStyle = '#3b2b45'; c.beginPath(); c.arc(0, -9, 9, 0, 7); c.fill(); c.fillStyle = '#ffe95c'; c.beginPath(); c.ellipse(0, 6, 9, 12, 0, 0, 7); c.fill(); c.fillStyle = '#ffb800'; c.fillRect(-8, 4, 16, 3); c.fillRect(-6, 10, 12, 3); c.strokeStyle = '#3b2b45'; c.lineWidth = 2; c.beginPath(); c.moveTo(-3, -16); c.lineTo(-8, -25); c.moveTo(3, -16); c.lineTo(8, -25); c.stroke(); c.restore();
        c.fillStyle = 'rgba(0,0,0,.45)'; c.beginPath(); c.roundRect(16, 16, 134, 20, 10); c.fill(); c.fillStyle = glow < .3 ? '#ff7a59' : '#ffe95c'; c.beginPath(); c.roundRect(19, 19, Math.max(14, 128 * glow), 14, 7); c.fill();
        c.fillStyle = '#fff'; c.font = '400 15px "Lilita One", sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText('Light', 160, 27);
      }
    };
  }
});
