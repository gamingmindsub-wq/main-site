/* Cloud Sheep: hop from cloud to cloud, mind the geese, and keep going because the sky behind you fades. */
GML.register('cloud-sheep', {
  title: 'Cloud Sheep',
  hint: 'Tap to hop forward and swipe to go sideways or back. Arrow keys work too.',
  create(api) {
    let rows, me, cam, best, fade, clock, hop, face, N, S;
    const size = () => { S = Math.max(44, Math.min(62, api.W / 9)); N = api.W / S / 2; }; // cell size, and how many cells fit either side
    const row = n => {
      while (rows.length <= n) {
        const i = rows.length, hard = Math.min(1, i / 90), prev = rows[i - 1];
        let kind = 'land';
        if (i > 4 && !(prev.kind !== 'land' && rows[i - 2].kind !== 'land' && Math.random() < .75 - hard * .4)) kind = Math.random() < .5 ? 'air' : 'geese';
        if (i > 4 && prev.kind === 'air' && kind === 'air' && i < 30) kind = 'land';
        const r = { kind, v: (Math.random() < .5 ? -1 : 1) * (.75 + Math.random() * .6 + hard * 1.5), list: [], shift: Math.random() * 9 };
        if (kind === 'land') { r.bush = new Set(); if (i > 3) for (let x = -12; x <= 12; x++) if (Math.random() < .16) r.bush.add(x); for (const q of [-1, 0, 1]) if (Math.random() < .7) r.bush.delete(q); if (Math.random() < .3) r.bell = Math.floor(Math.random() * 5) - 2; if (r.bush.has(r.bell)) r.bush.delete(r.bell); }
        const wide = kind === 'air' ? Math.max(2, 3.6 - hard * 1.6) : 1.1, gap = kind === 'air' ? 1.7 + hard * .8 : 5.2 - hard * 1.9;
        if (kind !== 'land') { r.w = wide; r.every = wide + gap; }
        rows.push(r);
      }
      return rows[n];
    };
    // Clouds and geese repeat along the row; gives the centre of the one nearest to x
    const near = (r, x) => { const p = r.shift + r.v * clock; return p + Math.round((x - p) / r.every) * r.every; };
    const lost = why => { api.sfx('bad'); api.over(why + ' You hopped ' + best + (best === 1 ? ' row.' : ' rows.')); };
    const go = (dx, dn) => {
      if (hop < .55) return;
      const n = Math.max(0, me.n + dn), t = row(n); let x = me.x + dx;
      if (t.kind === 'land') { x = Math.round(x); if (t.bush.has(x)) { const alt = [x - 1, x + 1].find(q => !t.bush.has(q) && Math.abs(q - me.x) < .75); if (alt === undefined || !dn) return; x = alt; } }
      if (Math.abs(x) > N - .4) return;
      me.fx = me.x; me.fn = me.n; me.x = x; me.n = n; hop = 0; if (dx) face = Math.sign(dx); api.sfx('tap');
      if (n > best) { api.add(n - best); best = n; }
      if (t.bell === x && t.kind === 'land') { t.bell = undefined; api.add(3); api.sfx('good'); }
    };
    return {
      start() { size(); rows = []; clock = 0; me = { x: 0, n: 0, fx: 0, fn: 0 }; cam = 0; best = 0; fade = -5; hop = 1; face = 1; rows.push({ kind: 'land', bush: new Set() }); row(30); },
      poke() { go(0, 1); },
      key(k) { if (k === ' ') go(0, 1); },
      dir(d) { d === 'up' ? go(0, 1) : d === 'down' ? go(0, -1) : go(d === 'left' ? -1 : 1, 0); },
      step(dt) {
        size(); clock += dt; hop = Math.min(1, hop + dt * 6.5);
        row(me.n + 24); cam += (me.n - cam) * Math.min(1, dt * 5);
        fade = Math.max(best - 9, fade + dt * Math.min(1.25, best < 3 ? .1 : .3 + best * .009));
        const r = rows[me.n];
        if (r.kind === 'air') me.x += r.v * dt;
        if (hop < .8) return;
        if (r.kind === 'air' && Math.abs(near(r, me.x) - me.x) > r.w / 2 + .15) return lost('There was no cloud there.');
        if (r.kind === 'geese' && Math.abs(near(r, me.x) - me.x) < .82) return lost('A goose got you.');
        if (Math.abs(me.x) > N + .3) return lost('You drifted off.');
        if (fade > me.n + .3) return lost('The sky faded under you.');
      },
      draw(c) {
        const W = api.W, H = api.H, Y = n => H * .7 - (n - cam) * S, X = x => W / 2 + x * S, t = Math.min(1, hop / .8);
        c.fillStyle = '#7ec8ff'; c.fillRect(0, 0, W, H);
        const puff = (x, y, w, col) => { c.fillStyle = col; c.beginPath(); c.roundRect(x - w / 2, y - S * .24, w, S * .56, S * .28); c.fill(); for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(x - w * .28 + i * w * .28, y - S * .2, S * (.24 + (i === 1 ? .09 : 0)), 0, 7); c.fill(); } };
        const lo = Math.max(0, Math.floor(cam - (H * .3) / S) - 1), hi = Math.ceil(cam + H * .7 / S) + 1;
        for (let n = hi; n >= lo; n--) {
          const r = row(n), y = Y(n), gone = fade > n;
          c.globalAlpha = gone ? Math.max(0, 1 - (fade - n) * 1.6) : 1;
          if (r.kind === 'land') {
            c.fillStyle = '#5aa04a'; c.fillRect(0, y + S * .3, W, S * .34); c.fillStyle = n % 2 ? '#a7e08a' : '#9ad77c'; c.fillRect(0, y - S / 2, W, S * .86);
            for (const b of r.bush) { c.fillStyle = '#3f8f55'; c.beginPath(); c.arc(X(b), y - S * .1, S * .36, 0, 7); c.fill(); c.fillStyle = '#5fb574'; c.beginPath(); c.arc(X(b) - S * .1, y - S * .2, S * .2, 0, 7); c.fill(); c.fillStyle = '#ff7aa8'; c.beginPath(); c.arc(X(b) + S * .13, y - S * .04, S * .08, 0, 7); c.fill(); }
            if (r.bell !== undefined) { c.fillStyle = '#ffc301'; c.beginPath(); c.arc(X(r.bell), y - S * .05, S * .2, Math.PI, 0); c.lineTo(X(r.bell) + S * .26, y + S * .14); c.lineTo(X(r.bell) - S * .26, y + S * .14); c.fill(); c.beginPath(); c.arc(X(r.bell), y + S * .17, S * .07, 0, 7); c.fill(); }
          } else {
            c.fillStyle = r.kind === 'air' ? '#5fb4f5' : '#cfeaff'; c.fillRect(0, y - S / 2, W, S + 1);
            for (let x = near(r, -N - 4); x < N + 4; x += r.every) {
              if (r.kind === 'air') puff(X(x), y, r.w * S, '#fff');
              else {
                c.save(); c.translate(X(x), y); c.scale(Math.sign(r.v) * S / 50, S / 50);
                const f = Math.sin(clock * 9 + x);
                c.fillStyle = '#f4f1ea'; c.beginPath(); c.ellipse(-3, 2, 22, 12, 0, 0, 7); c.fill(); c.strokeStyle = '#f4f1ea'; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.moveTo(14, -2); c.quadraticCurveTo(22, -14, 26, -14); c.stroke();
                c.fillStyle = '#ff7a1a'; c.beginPath(); c.moveTo(28, -18); c.lineTo(39, -13); c.lineTo(28, -10); c.fill(); c.fillStyle = '#1b122f'; c.beginPath(); c.arc(26, -15, 2, 0, 7); c.fill();
                c.fillStyle = '#b9b3a6'; c.beginPath(); c.moveTo(-12, 0); c.lineTo(8, 0); c.lineTo(-8, -20 * f - 2); c.fill(); c.restore();
              }
            }
          }
          c.globalAlpha = 1;
        }
        const px = X(me.fx + (me.x - me.fx) * t), py = Y(me.fn + (me.n - me.fn) * t) - Math.sin(t * Math.PI) * S * .5;
        c.save(); c.translate(t < 1 ? px : X(me.x), py); c.scale(face * S / 50, S / 50);
        c.fillStyle = 'rgba(30,50,80,.2)'; c.beginPath(); c.ellipse(0, 19 + Math.sin(t * Math.PI) * 24, 17, 5, 0, 0, 7); c.fill();
        c.strokeStyle = '#3a2f4a'; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); for (const s of [-9, 9]) { c.moveTo(s, 8); c.lineTo(s, 17); } c.stroke();
        c.fillStyle = '#fff'; for (const [a, b, r] of [[-11, -2, 11], [0, -9, 13], [10, -2, 11], [0, 3, 13], [-9, 6, 9], [9, 6, 9]]) { c.beginPath(); c.arc(a, b, r, 0, 7); c.fill(); }
        c.strokeStyle = '#d8d4e4'; c.lineWidth = 2; c.beginPath(); c.arc(-5, 0, 5, 3, 6); c.stroke();
        c.fillStyle = '#3a2f4a'; c.beginPath(); c.ellipse(16, -8, 9, 10, .2, 0, 7); c.fill(); c.beginPath(); c.ellipse(7, -13, 6, 3, -.5, 0, 7); c.fill();
        c.fillStyle = '#fff'; c.beginPath(); c.arc(18, -10, 3, 0, 7); c.fill(); c.fillStyle = '#ff2e4d'; c.fillRect(9, 2, 10, 4);
        c.restore();
      }
    };
  }
});
