/* Wing It: flap through the gaps between giant pencils. */
GML.register('wing-it', {
  title: 'Wing It',
  hint: 'Tap or press space to flap.',
  create(api) {
    const R = 15, PW = 58;
    let X = 100, GROUND = 510; // set from the screen shape in measure()
    const measure = () => { X = Math.max(100, Math.min(260, api.W * .25)); GROUND = api.H - 50; };
    // On tall screens the gaps stay near the middle, so the jumps between them are always reachable
    const topOf = p => { const room = GROUND - p.gap - 130, use = Math.min(room, 270, 90 + p.n * 14); return 60 + (room - use) / 2 + p.f * use; };
    const fill = () => { while (posts[posts.length - 1].x < api.W + 60) add(posts[posts.length - 1].x + 210); };
    const COLORS = [['#ff4d86', '#c92560'], ['#ffd02e', '#dd9b00'], ['#8a5cf6', '#6335cf']];
    let y, v, posts, made, gone, scroll, wing, waiting;
    const add = x => {
      const gap = Math.max(138, 230 - made * 2.6);
      posts.push({ x, gap, n: made, f: Math.random(), c: COLORS[made % 3], passed: false });
      made++;
    };
    const pencil = (c, p, y0, dir, len) => {
      // dir 1: hangs from the top, -1: stands on the ground. y0 is the tip.
      c.save(); c.translate(p.x, y0); c.scale(1, dir);
      c.fillStyle = '#ffe3b8'; c.beginPath(); c.moveTo(0, -34); c.lineTo(PW / 2, 0); c.lineTo(PW, -34); c.closePath(); c.fill();
      c.fillStyle = p.c[1]; c.beginPath(); c.moveTo(PW * .33, -11); c.lineTo(PW / 2, 0); c.lineTo(PW * .67, -11); c.closePath(); c.fill();
      c.fillStyle = p.c[0]; c.fillRect(0, -len, PW, len - 33);
      c.fillStyle = p.c[1]; c.fillRect(PW * .68, -len, PW * .32, len - 33);
      c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(8, -len, 8, len - 33);
      c.restore();
    };
    return {
      start() { measure(); y = 240; v = 0; posts = []; made = gone = 0; scroll = 0; wing = 0; waiting = true; add(X + 320); fill(); },
      tap() { waiting = false; v = -345; wing = 1; api.sfx('tap'); },
      step(dt) {
        measure();
        const speed = Math.min(200, 105 + gone * 2.4);
        scroll += speed * dt; wing = Math.max(0, wing - dt * 4);
        if (waiting) { y = 240 + Math.sin(scroll / 22) * 7; return; }
        v += 1080 * dt; y += v * dt;
        if (y < R) { y = R; v = 0; }
        for (const p of posts) {
          const top = topOf(p);
          p.x -= speed * dt;
          if (!p.passed && p.x + PW < X - R) { p.passed = true; gone++; api.add(1); api.sfx('good'); }
          const nx = Math.max(p.x, Math.min(X, p.x + PW)), inX = Math.abs(nx - X) < R - 2;
          // The pencil tips are pointed, so allow more room away from their middle
          const slack = Math.min(34, Math.abs(Math.max(p.x, Math.min(X, p.x + PW)) - (p.x + PW / 2)) / (PW / 2) * 30);
          if (inX && (y - R + 2 < top - slack || y + R - 2 > top + p.gap + slack)) { api.sfx('bad'); api.over(); return; }
        }
        if (posts[0].x < -PW) posts.shift();
        fill();
        if (y > GROUND - R) { y = GROUND - R; api.sfx('bad'); api.over(); }
      },
      draw(c) {
        measure();
        const g = c.createLinearGradient(0, 0, 0, GROUND);
        g.addColorStop(0, '#35b6f2'); g.addColorStop(1, '#b8f0f5');
        c.fillStyle = g; c.fillRect(0, 0, api.W, api.H);
        c.fillStyle = '#fff';
        const clouds = Math.ceil(api.W / 150) + 2, hills = Math.ceil(api.W / 190) + 3;
        for (let i = 0; i < clouds; i++) {
          const span = clouds * 150, x = ((i * 150 - scroll * .25) % span + span) % span - 90, cy = 90 + (i * 2 % 5) * 48;
          c.beginPath(); c.arc(x, cy, 20, 0, 7); c.arc(x + 24, cy - 9, 25, 0, 7); c.arc(x + 50, cy, 19, 0, 7); c.fillRect(x, cy, 50, 19); c.fill();
        }
        c.fillStyle = '#7ad8b0';
        for (let i = 0; i < hills; i++) { const span = hills * 190, x = ((i * 190 - scroll * .5) % span + span) % span - 190; c.beginPath(); c.ellipse(x + 60, GROUND + 10, 120, 80, 0, 0, 7); c.fill(); }
        for (const p of posts) { const top = topOf(p); pencil(c, p, top, 1, top + 10); pencil(c, p, top + p.gap, -1, GROUND - top - p.gap); }
        c.fillStyle = '#2fae6b'; c.fillRect(0, GROUND, api.W, 60);
        c.fillStyle = '#59cf8c'; c.fillRect(0, GROUND, api.W, 14);
        c.save(); c.translate(X, y); c.rotate(waiting ? 0 : Math.max(-.45, Math.min(1.1, v / 520)));
        // A folded paper crane
        const fold = (f, ...q) => { c.fillStyle = f; c.beginPath(); q.forEach(([a, b], i) => i ? c.lineTo(a, b) : c.moveTo(a, b)); c.closePath(); c.fill(); }, up = -20 + wing * 26;
        fold('#c9d6ea', [-4, 0], [-16, up + 3], [8, 2]);
        fold('#e6edf8', [-12, 4], [-31, -13], [-4, 9]);
        fold('#fff', [-15, 2], [0, -5], [15, 3], [0, 14]);
        fold('#d3deef', [-15, 2], [15, 3], [0, 14]);
        fold('#fff', [8, 4], [21, -16], [15, 5]);
        fold('#e5505a', [21, -16], [31, -11], [19, -9]);
        fold('#fff', [-8, 1], [-1, up], [11, 3]);
        fold('#e5505a', [-3.5, up * .66], [-1, up], [2.6, up * .66]);
        c.restore();
      }
    };
  }
});
