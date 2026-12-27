/* Seabed Sprint: a diver runs along the sea bed, over the backs of submarines, picking up diamonds. */
GML.register('seabed-sprint', {
  title: 'Seabed Sprint',
  hint: 'Swipe or use the arrow keys: left and right to change lane, up to jump, down to roll.',
  create(api) {
    const LANE = 1.5, D = 4; // lane spacing and camera distance, in metres
    let lane, x, y, vy, roll, things, dist, nextAt, rows, hearts, safe, air, gems, paid, legs, puffs;
    const speed = () => Math.min(17, 7 + dist * .006);
    const view = () => { const s = Math.min(api.W / 4.9, api.H * .17), F = s * D; return { F, hor: api.H * .3, cam: api.H * .5 / s }; };
    const P = (v, X, Y, Z) => { const k = v.F / (Z + D); return [api.W / 2 + X * k, v.hor + (v.cam - Y) * k, k]; };
    const spawn = () => {
      rows++;
      const z = 46, v = speed(), many = rows < 6 ? 1 : Math.random() < Math.min(.8, .2 + rows * .012) ? 2 : 1;
      const lanes = [0, 1, 2].sort(() => Math.random() - .5), blocked = lanes.slice(0, many), free = lanes[2];
      let long = 0;
      for (const l of blocked) {
        const r = Math.random(), kind = r < .46 ? 'sub' : r < .75 ? 'mine' : 'net';
        const len = kind === 'sub' ? 7 + Math.random() * 6 : .8;
        things.push({ kind, l, z, len, tint: Math.floor(Math.random() * 3) });
        if (kind === 'sub') { long = Math.max(long, len); for (let i = 0; i < 4; i++) things.push({ kind: 'gem', l, z: z + 1.6 + i * 1.5, y: 1.6 }); }
        if (kind === 'mine') things.push({ kind: 'gem', l, z, y: 1.9 });
      }
      // Late on a third lane can close too, but only with something you can jump or roll past
      if (rows > 30 && many === 2 && Math.random() < .3) things.push({ kind: Math.random() < .5 ? 'mine' : 'net', l: free, z, len: .8, tint: 0 });
      else if (air < .6 || rows % 7 === 0) things.push({ kind: 'bubble', l: free, z, y: .9 });
      else if (Math.random() < .6) for (let i = 0; i < 4; i++) things.push({ kind: 'gem', l: free, z: z + i * 1.4, y: .6 });
      nextAt = dist + Math.max(long + v * .8, v * (rows < 8 ? 1.7 : 1.35));
    };
    const crash = () => {
      if (safe > 0) return;
      hearts--; safe = 1.6; api.sfx('bad');
      if (!hearts) api.over('You ran ' + Math.floor(dist) + ' metres and found ' + gems + (gems === 1 ? ' diamond.' : ' diamonds.'));
    };
    return {
      start() { lane = 1; x = 0; y = vy = roll = dist = rows = gems = paid = legs = safe = 0; things = []; nextAt = 4; hearts = 3; air = 1; puffs = []; },
      dir(d) {
        if (d === 'left' && lane > 0) { lane--; api.sfx('flip'); }
        if (d === 'right' && lane < 2) { lane++; api.sfx('flip'); }
        if (d === 'up' && !vy) { vy = 8.6; roll = 0; api.sfx('tap'); }
        if (d === 'down') { if (vy) vy = -12; roll = .75; }
      },
      key(k) { if (k === ' ') this.dir('up'); },
      step(dt) {
        const v = speed(); dist += v * dt; legs += v * dt; safe = Math.max(0, safe - dt); roll = Math.max(0, roll - dt);
        x += ((lane - 1) * LANE - x) * Math.min(1, dt * 13);
        if (dist > nextAt) spawn();
        let floor = 0;
        for (const o of things) {
          o.z -= v * dt;
          const ox = (o.l - 1) * LANE, side = Math.abs(ox - x);
          if (o.kind === 'gem' || o.kind === 'bubble') {
            if (Math.abs(o.z) < .6 && side < .75 && Math.abs(o.y - y - .7) < 1.05) {
              o.gone = true; api.sfx('good');
              if (o.kind === 'gem') { gems++; api.add(5); } else air = Math.min(1, air + .4);
            }
          } else if (side < .85 && o.z < .35 && o.z + o.len > -.25) {
            if (o.kind === 'sub') { if (y > .72) floor = 1; else if (!o.hit) { o.hit = true; crash(); } }
            else if (o.kind === 'mine' ? y < .75 : y < 1.5 && !(roll > 0 && y < .4)) { if (!o.hit) { o.hit = true; crash(); } }
            if (!hearts) return;
          }
        }
        if (vy || y > floor) { vy -= 21 * dt; y += vy * dt; if (y <= floor && vy <= 0) { y = floor; vy = 0; } } else if (y < floor) y = floor;
        things = things.filter(o => !o.gone && o.z + (o.len || 0) > -3);
        air -= dt / 42;
        if (air <= 0) { air = .35; safe = 0; crash(); if (!hearts) return; }
        const m = Math.floor(dist / 10); if (m > paid) { api.add(m - paid); paid = m; }
        if (Math.random() < dt * 3) puffs.push({ x: x + .2, y: y + 1.5, t: 0 });
        for (const p of puffs) { p.t += dt; p.y += dt * 2; }
        puffs = puffs.filter(p => p.t < 1.2);
      },
      draw(c) {
        const v = view(), W = api.W, H = api.H, quad = (pts, f) => { c.fillStyle = f; c.beginPath(); pts.forEach(p => c.lineTo(p[0], p[1])); c.closePath(); c.fill(); };
        const g = c.createLinearGradient(0, 0, 0, v.hor * 1.3); g.addColorStop(0, '#5fe0e6'); g.addColorStop(1, '#0c7f9f');
        c.fillStyle = g; c.fillRect(0, 0, W, H);
        c.fillStyle = 'rgba(255,255,255,.12)';
        for (let i = 0; i < 5; i++) { const a = W * (i * .24 - .05); c.beginPath(); c.moveTo(a, 0); c.lineTo(a + W * .07, 0); c.lineTo(a + W * .02, v.hor * 1.2); c.lineTo(a - W * .12, v.hor * 1.2); c.fill(); }
        c.fillStyle = '#0a6d8b'; c.beginPath(); c.moveTo(0, v.hor); for (let i = 0; i <= 12; i++) c.lineTo(W * i / 12, v.hor - 14 - (i * 37 % 40)); c.lineTo(W, v.hor); c.fill();
        c.fillStyle = '#e4c987'; c.fillRect(0, v.hor, W, H - v.hor);
        // Sand ripples and lane marks give the speed
        const step = 3, off = dist % step;
        for (let z = 48 - off; z > -D + .8; z -= step) { const a = P(v, 0, 0, z), b = P(v, 0, 0, Math.max(-D + .7, z - 1.2)); c.fillStyle = 'rgba(176,132,62,.22)'; c.fillRect(0, a[1], W, b[1] - a[1]); }
        for (const l of [-1.5, -.5, .5, 1.5]) quad([P(v, l * LANE - .04, 0, 50), P(v, l * LANE + .04, 0, 50), P(v, l * LANE + .06, 0, -D + .9), P(v, l * LANE - .06, 0, -D + .9)], '#fff3cf');
        const plants = [];
        for (let i = 0; i < 12; i++) { const z = ((i * 4.2 - dist) % 50 + 50) % 50 - 2; plants.push({ kind: 'weed', z, len: 0, i }); }
        const TINT = [['#ffc301', '#d99400', '#ffe07a'], ['#ff5d73', '#c22f49', '#ff9bab'], ['#8d6bff', '#5d3fd0', '#b8a2ff']];
        const paint = o => {
          const X = (o.l - 1) * LANE;
          if (o.kind === 'weed') {
            for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
              const [a, b, u] = P(v, s * (3.1 + (o.i * 7 + k * 5) % 9 * .5), 0, o.z), h = u * (1 + (o.i + k) % 3 * .5);
              c.strokeStyle = (o.i + k) % 2 ? '#1f9d6b' : '#e0567f'; c.lineWidth = u * .16; c.lineCap = 'round';
              c.beginPath(); c.moveTo(a, b); c.quadraticCurveTo(a + u * .3 * Math.sin(dist * .3 + k), b - h * .5, a + u * .15 * Math.sin(dist * .3 + o.i), b - h); c.stroke();
            }
          } else if (o.kind === 'sub') {
            const [m, dk, lt] = TINT[o.tint], n = Math.max(-D + .7, o.z), f = o.z + o.len, w = .66, r = P(v, 0, 0, n)[2];
            quad([P(v, X - w, .12, n), P(v, X - w, .12, f), P(v, X - w, 1, f), P(v, X - w, 1, n)], dk);
            quad([P(v, X + w, .12, n), P(v, X + w, .12, f), P(v, X + w, 1, f), P(v, X + w, 1, n)], dk);
            quad([P(v, X - w, 1, n), P(v, X - w, 1, f), P(v, X + w, 1, f), P(v, X + w, 1, n)], lt);
            for (let z = f - 1; z > n + .5; z -= 2) quad([P(v, X - .3, 1.01, z), P(v, X + .3, 1.01, z), P(v, X + .3, 1.01, z - .3), P(v, X - .3, 1.01, z - .3)], m);
            if (o.z > -D + 1) {
              const [a, b] = P(v, X, 1, n);
              c.fillStyle = m; c.beginPath(); c.roundRect(a - w * r, b, w * 2 * r, .95 * r, .3 * r); c.fill();
              c.fillStyle = '#123b52'; c.beginPath(); c.arc(a, b + .43 * r, .3 * r, 0, 7); c.fill();
              c.fillStyle = '#bff4ff'; c.beginPath(); c.arc(a, b + .43 * r, .22 * r, 0, 7); c.fill();
            }
          } else if (o.kind === 'mine') {
            const [a, b, r] = P(v, X, .42, o.z);
            c.strokeStyle = c.fillStyle = '#25304d'; c.lineWidth = .12 * r; c.lineCap = 'round';
            for (let i = 0; i < 8; i++) { const t = i * Math.PI / 4; c.beginPath(); c.moveTo(a, b); c.lineTo(a + Math.cos(t) * .5 * r, b + Math.sin(t) * .5 * r); c.stroke(); }
            c.beginPath(); c.arc(a, b, .36 * r, 0, 7); c.fill(); c.fillStyle = '#ff2e4d'; c.beginPath(); c.arc(a, b, .13 * r, 0, 7); c.fill();
          } else if (o.kind === 'net') {
            const [a, b, r] = P(v, X, 2.1, o.z);
            c.fillStyle = '#7a4a22'; c.fillRect(a - .75 * r, b, .12 * r, 2.1 * r); c.fillRect(a + .63 * r, b, .12 * r, 2.1 * r);
            c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(a - .7 * r, b, 1.4 * r, 1.35 * r);
            c.strokeStyle = '#fff'; c.lineWidth = Math.max(1, .045 * r); c.beginPath();
            for (let i = 0; i <= 5; i++) { c.moveTo(a - .7 * r + i * .28 * r, b); c.lineTo(a - .7 * r + i * .28 * r, b + 1.35 * r); c.moveTo(a - .7 * r, b + i * .27 * r); c.lineTo(a + .7 * r, b + i * .27 * r); } c.stroke();
          } else {
            const [a, b, r] = P(v, X, o.y, o.z);
            if (o.kind === 'gem') { const q = .24 * r; quad([[a - q, b - q * .3], [a - q * .5, b - q], [a + q * .5, b - q], [a + q, b - q * .3], [a, b + q * 1.1]], '#38e1ff'); quad([[a - q * .4, b - q * .3], [a + q * .4, b - q * .3], [a, b + q * 1.1]], '#fff'); }
            else { c.fillStyle = 'rgba(255,255,255,.4)'; c.strokeStyle = '#fff'; c.lineWidth = .07 * r; c.beginPath(); c.arc(a, b, .45 * r, 0, 7); c.fill(); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.arc(a - .16 * r, b - .18 * r, .1 * r, 0, 7); c.fill(); }
          }
        };
        const all = [...plants, ...things].sort((p, q) => q.z - p.z);
        all.filter(o => o.z + (o.len || 0) > 0).forEach(paint);
        // The diver, seen from behind
        const [px, py, u] = P(v, x, y, 0), sh = P(v, x, 0, 0);
        if (y < .9) { c.fillStyle = 'rgba(80,50,10,.28)'; c.beginPath(); c.ellipse(sh[0], sh[1], .4 * u, .12 * u, 0, 0, 7); c.fill(); }
        if (!(safe > 0 && Math.floor(safe * 9) % 2)) {
          c.save(); c.translate(px, py); c.scale(u, u); if (roll > 0) { c.translate(0, -.35); c.rotate(roll * 8); c.scale(.72, .72); c.translate(0, .62); }
          const sw = y > floorOf() ? .12 : Math.sin(legs * 1.7) * .22;
          c.lineCap = 'round'; c.strokeStyle = '#1d2a4d'; c.lineWidth = .17; c.beginPath(); c.moveTo(-.13, -.5); c.lineTo(-.15, -.14 - Math.max(0, sw)); c.moveTo(.13, -.5); c.lineTo(.15, -.14 + Math.min(0, sw)); c.stroke();
          c.fillStyle = '#ff7a1a'; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(s * .17, -.07 - Math.max(0, s < 0 ? sw : -sw), .14, .07, 0, 0, 7); c.fill(); }
          c.strokeStyle = '#1d2a4d'; c.lineWidth = .14; c.beginPath(); c.moveTo(-.24, -.95); c.lineTo(-.4, -.66 + sw); c.moveTo(.24, -.95); c.lineTo(.4, -.66 - sw); c.stroke();
          c.fillStyle = '#24365f'; c.beginPath(); c.roundRect(-.28, -1.08, .56, .66, .18); c.fill();
          c.fillStyle = '#ffc301'; c.beginPath(); c.roundRect(-.2, -1.05, .17, .5, .08); c.roundRect(.03, -1.05, .17, .5, .08); c.fill();
          c.fillStyle = '#ff7a1a'; c.beginPath(); c.arc(0, -1.3, .24, 0, 7); c.fill(); c.fillStyle = '#1d2a4d'; c.fillRect(-.24, -1.34, .48, .09);
          c.restore();
        }
        all.filter(o => o.z + (o.len || 0) <= 0).forEach(paint);
        c.fillStyle = 'rgba(255,255,255,.6)'; for (const p of puffs) { const [a, b, r] = P(v, p.x, p.y, 0); c.globalAlpha = 1 - p.t / 1.2; c.beginPath(); c.arc(a, b, .09 * r, 0, 7); c.fill(); } c.globalAlpha = 1;
        for (let i = 0; i < 3; i++) { c.save(); c.translate(26 + i * 30, 30); c.scale(.24, .24); c.fillStyle = i < hearts ? '#ff2e4d' : 'rgba(255,255,255,.35)'; c.beginPath(); c.moveTo(0, 42); c.bezierCurveTo(-70, -5, -45, -55, 0, -22); c.bezierCurveTo(45, -55, 70, -5, 0, 42); c.fill(); c.restore(); }
        c.fillStyle = 'rgba(10,50,70,.55)'; c.beginPath(); c.roundRect(W - 146, 19, 130, 20, 10); c.fill();
        c.fillStyle = air < .3 ? '#ff2e4d' : '#fff'; c.beginPath(); c.roundRect(W - 143, 22, Math.max(14, 124 * air), 14, 7); c.fill();
        c.font = '400 15px "Lilita One", sans-serif'; c.textAlign = 'right'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.fillText('Air', W - 154, 30);
      }
    };
    function floorOf() { return things.some(o => o.kind === 'sub' && Math.abs((o.l - 1) * LANE - x) < .85 && o.z < .35 && o.z + o.len > -.25) ? 1 : 0; }
  }
});
