/* Sky Stack: drop the sliding block, keep what lands on the tower. */
GML.register('sky-stack', {
  title: 'Sky Stack',
  hint: 'Tap or press space to set each floor.',
  create(api) {
    const T = 26, BASE = 132; // block height, first block width
    let blocks, cur, bits, cam, t, streak, flash;
    const next = () => {
      const top = blocks[blocks.length - 1], n = blocks.length, axis = n % 2 ? 'x' : 'z';
      cur = { x: top.x, z: top.z, w: top.w, d: top.d, n, axis, off: top[axis] };
      t = 0;
    };
    const drop = () => {
      const top = blocks[blocks.length - 1], a = cur.axis, side = a === 'x' ? 'w' : 'd';
      const delta = cur[a] - top[a], size = top[side], keep = size - Math.abs(delta);
      if (keep <= 0) { bits.push({ ...cur, y: cur.n * T, v: 0 }); cur = null; api.sfx('bad'); api.over('Your tower reached ' + (blocks.length - 1) + ' floors.'); return; }
      if (Math.abs(delta) < Math.max(5, 12 - blocks.length * .3)) { // forgiving at first, exact later
        cur[a] = top[a]; streak++; flash = 1;
        if (streak >= 3) cur[side] = Math.min(BASE, size + 8); // reward a run of perfect drops
        api.sfx('perfect');
      } else {
        const s = Math.sign(delta), cut = Math.abs(delta);
        cur[side] = keep; cur[a] = top[a] + delta / 2;
        bits.push({ ...cur, [side]: cut, [a]: cur[a] + s * (keep + cut) / 2, y: cur.n * T, v: 0 });
        streak = 0; api.sfx('tap');
      }
      if (cur.n % 10 === 0) { cur.w = Math.min(BASE, cur.w + 26); cur.d = Math.min(BASE, cur.d + 26); api.add(4); } // garden floors are wider
      blocks.push(cur); api.add(1); next();
    };
    const box = (c, b, y) => {
      const P = (x, z, h) => [api.W / 2 + (x - z) * .866, api.H - 160 + (x + z) * .5 - h + cam];
      const x0 = b.x - b.w / 2, x1 = b.x + b.w / 2, z0 = b.z - b.d / 2, z1 = b.z + b.d / 2;
      const face = (pts, fill) => { c.fillStyle = fill; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.closePath(); c.fill(); };
      const low = b.n ? y : y - 600, [m, dk, gl] = b.n && b.n % 10 === 0 ? ['#6fb26a', '#4a8a4c', '#e9ffd9'] : [['#e8a87c', '#c07f58', '#fff1c9'], ['#d9c7a8', '#ad9a7c', '#bfe6f5'], ['#c96f5c', '#9d4f42', '#ffe3a8']][Math.floor(b.n / 4) % 3];
      face([P(x0, z1, y + T), P(x1, z1, y + T), P(x1, z1, low), P(x0, z1, low)], m);
      face([P(x1, z1, y + T), P(x1, z0, y + T), P(x1, z0, low), P(x1, z1, low)], dk);
      face([P(x0, z0, y + T), P(x1, z0, y + T), P(x1, z1, y + T), P(x0, z1, y + T)], b.n % 10 === 0 && b.n ? '#9bd98c' : '#efe6d6');
      // Windows, a ledge, and hedges on the garden floors
      if (b.n) { const q = (a, z, h, k) => { const p = k ? P(x1, a, h) : P(a, z1, h); return p; }; for (const k of [0, 1]) { const lo = k ? z0 : x0, hi = k ? z1 : x1, n = Math.floor((hi - lo) / 26); for (let i = 0; i < n; i++) { const a = lo + (hi - lo) * (i + .28) / n, e = lo + (hi - lo) * (i + .72) / n; face([q(a, 0, y + T - 7, k), q(e, 0, y + T - 7, k), q(e, 0, y + 6, k), q(a, 0, y + 6, k)], k ? 'rgba(40,30,60,.55)' : gl); } face([q(lo, 0, y + 3, k), q(hi, 0, y + 3, k), q(hi, 0, y, k), q(lo, 0, y, k)], 'rgba(0,0,0,.18)'); } }
    };
    return {
      start() { blocks = [{ x: 0, z: 0, w: BASE, d: BASE, n: 0 }]; bits = []; cam = 0; streak = 0; flash = 0; next(); },
      step(dt) {
        flash = Math.max(0, flash - dt * 3);
        cam += (Math.max(0, (blocks.length - 4) * T) - cam) * Math.min(1, dt * 5);
        for (const b of bits) { b.v += 900 * dt; b.y -= b.v * dt; }
        bits = bits.filter(b => b.y > blocks.length * T - 1000);
        if (!cur) return;
        t += dt * Math.min(2.6, .7 + blocks.length * .035);
        const top = blocks[blocks.length - 1], range = 175;
        // Triangle wave, starting from the far edge
        const w = (t % 2), pos = -range + range * 2 * (w < 1 ? w : 2 - w);
        cur[cur.axis] = cur.off + pos;
        if (api.demo && Math.abs(cur[cur.axis] - top[cur.axis]) < (blocks.length % 4 ? 4 : 11)) drop();
        if (api.demo && blocks.length > 22) { api.score(0); this.start(); }
      },
      tap() { if (cur) drop(); },
      draw(c) {
        const g = c.createLinearGradient(0, 0, 0, api.H);
        g.addColorStop(0, '#8fc7ea'); g.addColorStop(1, '#fde3c0');
        c.fillStyle = g; c.fillRect(0, 0, api.W, api.H);
        c.fillStyle = '#fff2c4'; c.beginPath(); c.arc(api.W * .8, 100 + cam * .06, 44, 0, 7); c.fill();
        c.fillStyle = 'rgba(255,255,255,.55)';
        // Clouds repeat across wide screens and wrap round as the tower climbs
        for (let i = 0; i < Math.ceil(api.W / 360) * 5; i++) {
          const [px, py, r] = [[60, 130, 24], [300, 290, 30], [40, 420, 34], [250, 20, 30], [150, 560, 26]][i % 5];
          const n = Math.floor(i / 5), x = px + n * 360, yy = (py + n * 190 + cam * .35) % (api.H + 160) - 60;
          c.beginPath(); c.arc(x, yy, r, 0, 7); c.arc(x + r * 1.1, yy + r * .25, r * .75, 0, 7); c.arc(x - r * 1.1, yy + r * .3, r * .7, 0, 7); c.fill();
        }
        // Pieces cut from the back edges go behind the tower, front ones over it
        const top = blocks[blocks.length - 1];
        const back = b => b.x + b.z < top.x + top.z;
        bits.filter(back).forEach(b => box(c, b, b.y));
        blocks.slice(-26).forEach(b => box(c, b, b.n * T));
        if (cur) box(c, cur, cur.n * T);
        bits.filter(b => !back(b)).forEach(b => box(c, b, b.y));
        if (flash) {
          const y = api.H - 160 - blocks.length * T + cam;
          c.globalAlpha = flash; c.strokeStyle = '#fff'; c.lineWidth = 5; c.beginPath();
          const k = 1 + (1 - flash) * .5, rx = (top.w + top.d) * .433 * k, ry = (top.w + top.d) * .25 * k, x = api.W / 2 + (top.x - top.z) * .866, cy = y + (top.x + top.z) * .5;
          c.moveTo(x, cy - ry); c.lineTo(x + rx, cy); c.lineTo(x, cy + ry); c.lineTo(x - rx, cy); c.closePath(); c.stroke(); c.globalAlpha = 1;
        }
      }
    };
  }
});
