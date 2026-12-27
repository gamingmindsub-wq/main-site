/* Tea Cart Drift: slide a tea cart round mountain bends. Hold to swing right, let go to swing left. */
GML.register('tea-cart-drift', {
  title: 'Tea Cart Drift',
  hint: 'Hold the screen or space to slide right. Let go to slide left. Stay on the road.',
  create(api) {
    let cart, road, cubes, end, fall, passed, camX, camY, marks, steam, half;
    const speed = () => Math.min(7.2, 4 + passed * .045);
    // The road is a chain of straights that takes turns between two directions
    const lay = () => {
      while (road.length < passed + 16) {
        const n = road.length, ax = n % 2, w = Math.max(1.9, 2.9 - n * .014), L = n ? 4.5 + Math.random() * 5 : 9;
        const s = ax ? { x: end.x - w / 2, z: end.z - w / 2, a: L + w, b: w } : { x: end.x - w / 2, z: end.z - w / 2, a: w, b: L + w };
        road.push({ ...s, ax, L, from: { ...end } });
        if (n > 1 && Math.random() < .65) { const t = 1.5 + Math.random() * (L - 2.5), o = (Math.random() - .5) * (w - 1.2); cubes.push({ x: end.x + (ax ? t : o), z: end.z + (ax ? o : t) }); }
        if (ax) end.x += L; else end.z += L;
      }
    };
    const on = (x, z) => road.some((r, i) => i >= passed - 3 && x > r.x && x < r.x + r.a && z > r.z && z < r.z + r.b);
    const iso = (x, z, y = 0) => [api.W / 2 + ((x - z) * .87 - camX) * half, api.H * .64 - ((x + z) * .5 - camY) * half - y * half];
    return {
      start() { cart = { x: 0, z: 1, a: 0, d: 0 }; road = []; cubes = []; marks = []; steam = []; end = { x: 0, z: 0 }; passed = 0; fall = 0; camX = -.87; camY = 1.5; lay(); },
      tap() {},
      step(dt) {
        if (fall) { fall += dt; cart.x += Math.sin(cart.d) * 3 * dt; cart.z += Math.cos(cart.d) * 3 * dt; if (fall > .75) api.over('The tea went over the edge after ' + passed + (passed === 1 ? ' bend.' : ' bends.')); return; }
        // a: where the cart points, d: where it is really going. The gap between them is the slide.
        const want = api.fingers.size || api.held.has('space') || api.held.has('right') || api.held.has('up') ? Math.PI / 2 : 0, v = speed();
        cart.a += Math.max(-1, Math.min(1, (want - cart.a) * 6)) * (3.1 + v * .22) * dt;
        cart.d += (cart.a - cart.d) * Math.min(1, dt * 9);
        cart.x += Math.sin(cart.d) * v * dt; cart.z += Math.cos(cart.d) * v * dt;
        const slide = Math.abs(cart.a - cart.d);
        if (slide > .16) marks.push({ x: cart.x, z: cart.z, t: 0 });
        for (const m of marks) m.t += dt; marks = marks.filter(m => m.t < 1.3);
        if (Math.random() < dt * 9) steam.push({ x: cart.x, z: cart.z, y: .9, t: 0 });
        for (const s of steam) { s.t += dt; s.y += dt; } steam = steam.filter(s => s.t < .8);
        for (const c of cubes) if (!c.got && Math.hypot(c.x - cart.x, c.z - cart.z) < .72) { c.got = true; api.add(3); api.sfx('good'); }
        const nx = road[passed + 1];
        if (nx && cart.x > nx.x && cart.z > nx.z && (nx.ax ? cart.x - nx.from.x : cart.z - nx.from.z) > 1.2) { passed++; api.add(1); api.sfx('flip'); lay(); }
        const k = Math.min(1, dt * 6); camX += ((cart.x - cart.z) * .87 - camX) * k; camY += ((cart.x + cart.z) * .5 + 1.4 - camY) * k;
        if (!on(cart.x, cart.z)) { fall = .001; api.sfx('bad'); }
      },
      draw(c) {
        const W = api.W, H = api.H; half = Math.min(46, W / 9);
        const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#ffd9c7'); g.addColorStop(1, '#9fd3c4'); c.fillStyle = g; c.fillRect(0, 0, W, H);
        for (const [col, f, base, amp] of [['#d9b5c9', .12, .3, 70], ['#a9c3b8', .25, .5, 60], ['#7fb09e', .45, .74, 50]]) { c.fillStyle = col; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W + 20; x += 20) { const q = (x + camX * half * f) / 90; c.lineTo(x, H * base + camY * half * f * .15 % 40 - amp * Math.abs(Math.sin(q)) - 14 * Math.sin(q * 2.7)); } c.lineTo(W, H); c.fill(); }
        const quad = (pts, f) => { c.fillStyle = f; c.beginPath(); pts.forEach(p => c.lineTo(p[0], p[1])); c.closePath(); c.fill(); };
        const from = Math.max(0, passed - 4);
        for (let i = Math.min(road.length - 1, passed + 13); i >= from; i--) {
          const r = road[i], A = iso(r.x, r.z), B = iso(r.x + r.a, r.z), C = iso(r.x + r.a, r.z + r.b), D = iso(r.x, r.z + r.b), d = half * .9, low = p => [p[0], p[1] + d];
          quad([A, B, low(B), low(A)], '#8a5a3c'); quad([A, D, low(D), low(A)], '#a9714c'); quad([A, B, C, D], '#f3e3c3');
        }
        for (let i = from; i < Math.min(road.length, passed + 13); i++) { const r = road[i], m = .16; quad([iso(r.x + m, r.z + m), iso(r.x + r.a - m, r.z + m), iso(r.x + r.a - m, r.z + r.b - m), iso(r.x + m, r.z + r.b - m)], '#e2c99b'); }
        for (const m of marks) { const p = iso(m.x, m.z); c.fillStyle = `rgba(120,80,50,${.3 * (1 - m.t / 1.3)})`; c.beginPath(); c.ellipse(p[0], p[1], half * .2, half * .1, 0, 0, 7); c.fill(); }
        for (const q of cubes) { if (q.got) continue; const s = .24, y = .15, P = (a, b, h) => iso(q.x + a * s, q.z + b * s, h); if (P(0, 0, 0)[1] < -40 || P(0, 0, 0)[1] > H + 40) continue; quad([P(-1, -1, y), P(1, -1, y), P(1, -1, y + .4), P(-1, -1, y + .4)], '#cfd8ea'); quad([P(-1, -1, y), P(-1, 1, y), P(-1, 1, y + .4), P(-1, -1, y + .4)], '#e6ecf8'); quad([P(-1, -1, y + .4), P(1, -1, y + .4), P(1, 1, y + .4), P(-1, 1, y + .4)], '#fff'); }
        // The cart: a wooden box on wheels with a big teapot on top
        const drop = fall * fall * 9, F = [Math.sin(cart.a), Math.cos(cart.a)], S = [F[1], -F[0]];
        const P = (f, s, y) => iso(cart.x + F[0] * f + S[0] * s, cart.z + F[1] * f + S[1] * s, y - drop);
        if (!fall) { c.fillStyle = 'rgba(70,40,20,.25)'; const p = iso(cart.x, cart.z); c.beginPath(); c.ellipse(p[0], p[1], half * .62, half * .34, 0, 0, 7); c.fill(); }
        c.fillStyle = '#3a2333'; for (const [f, s] of [[.36, .32], [.36, -.32], [-.36, .32], [-.36, -.32]]) { const p = P(f, s, .13); c.beginPath(); c.arc(p[0], p[1], half * .15, 0, 7); c.fill(); }
        const K = [[.52, .32], [.52, -.32], [-.52, -.32], [-.52, .32]], face = K.map((k, i) => { const n = K[(i + 1) % 4], a = P(...k, .15), b = P(...n, .15); return { y: a[1] + b[1], q: [a, b, P(...n, .52), P(...k, .52)], i }; }).sort((a, b) => a.y - b.y);
        face.forEach(f => quad(f.q, f.i % 2 ? '#c2413b' : '#df5a4e')); quad(K.map(k => P(...k, .52)), '#ffb58a');
        const [px, py] = P(0, 0, .56), u = half, side = Math.sin(cart.a - Math.PI / 4) || .01;
        c.save(); c.translate(px, py); c.rotate((cart.a - cart.d) * -.5); c.strokeStyle = '#2f8f86'; c.lineWidth = u * .1; c.beginPath(); c.arc(-u * .32, -u * .28, u * .17, 0, 7); c.stroke();
        c.beginPath(); c.moveTo(u * .24, -u * .2); c.lineTo(u * .5, -u * .46); c.stroke(); c.fillStyle = '#3fb3a7'; c.beginPath(); c.ellipse(0, -u * .28, u * .34, u * .29, 0, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(0, -u * .27, u * .1, 0, 7); c.fill(); c.fillStyle = '#2f8f86'; c.beginPath(); c.ellipse(0, -u * .55, u * .17, u * .06, 0, 0, 7); c.arc(0, -u * .63, u * .06, 0, 7); c.fill(); c.restore();
        c.fillStyle = '#fff'; for (const s of steam) { const p = iso(s.x, s.z, s.y + .5); c.globalAlpha = .5 * (1 - s.t / .8); c.beginPath(); c.arc(p[0], p[1], half * (.1 + s.t * .2), 0, 7); c.fill(); } c.globalAlpha = 1;
      }
    };
  }
});
