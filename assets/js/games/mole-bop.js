/* Mole Bop: bop the moles, leave the bombs. */
GML.register('mole-bop', {
  title: 'Mole Bop',
  hint: 'Tap the moles before they hide. Leave the bombs alone. Keys 1 to 9 work too.',
  create(api) {
    let holes, lives, clock, hits, stars;
    const spot = i => {
      const w = Math.min(api.W / 3, 210), h = (api.H - 70) / 3;
      return [api.W / 2 + (i % 3 - 1) * w, 70 + h * (Math.floor(i / 3) + .78), Math.min(w * .4, h * .42)];
    };
    const hurt = why => { lives--; api.sfx('bad'); if (!lives) api.over(why + ' You bopped ' + hits + (hits === 1 ? ' mole.' : ' moles.')); };
    const hit = i => {
      const h = holes[i];
      if (!h || h.out) return;
      if (h.bomb) { h.out = true; hurt('That was a bomb.'); return; }
      h.out = true; h.bopped = true; hits++; api.add(1); api.sfx('good');
      const [x, y, r] = spot(i); stars.push({ x, y: y - r, t: 0 });
    };
    return {
      start() { holes = Array(9).fill(null); lives = 3; clock = .3; hits = 0; stars = []; },
      dir() {}, // keeps the space bar from tapping the middle hole
      key(k) { if (k >= '1' && k <= '9') hit(k - 1); },
      tap(x, y) {
        for (let i = 0; i < 9; i++) { const [a, b, r] = spot(i); if (Math.abs(x - a) < r * 1.2 && y < b + r * .5 && y > b - r * 2) { hit(i); return; } }
      },
      step(dt) {
        for (const s of stars) s.t += dt * 2.5;
        stars = stars.filter(s => s.t < 1);
        clock -= dt;
        if (clock <= 0) {
          const free = holes.map((h, i) => h ? -1 : i).filter(i => i >= 0);
          if (free.length > 4) holes[free[Math.floor(Math.random() * free.length)]] = { t: 0, up: 0, stay: Math.max(.75, 2.7 - hits * .026), bomb: hits > 9 && Math.random() < Math.min(.22, .08 + hits * .003) };
          clock = Math.max(.42, 1.4 - hits * .014);
        }
        for (let i = 0; i < 9; i++) {
          const h = holes[i];
          if (!h) continue;
          h.t += dt;
          if (h.t > h.stay && !h.out) { h.out = true; if (!h.bomb) { hurt('Too many got away.'); if (!lives) return; } }
          h.up = Math.max(0, Math.min(1, h.up + (h.out ? -dt * 7 : dt * 7)));
          if (h.out && !h.up) holes[i] = null;
        }
      },
      draw(c) {
        c.fillStyle = '#7fd36b'; c.fillRect(0, 0, api.W, api.H);
        c.fillStyle = '#72c65e';
        for (let y = 0; y < api.H; y += 80) c.fillRect(0, y, api.W, 40);
        for (let i = 0; i < 3; i++) {
          c.save(); c.translate(api.W / 2 + (i - 1) * 42, 34); c.scale(.3, .3);
          c.fillStyle = i < lives ? '#ff2e4d' : 'rgba(27,18,47,.25)';
          c.beginPath(); c.moveTo(0, 42); c.bezierCurveTo(-70, -5, -45, -55, 0, -22); c.bezierCurveTo(45, -55, 70, -5, 0, 42); c.fill(); c.restore();
        }
        for (let i = 0; i < 9; i++) {
          const [x, y, r] = spot(i), h = holes[i];
          c.fillStyle = '#4d9a3e'; c.beginPath(); c.ellipse(x, y + 5, r * 1.22, r * .46, 0, 0, 7); c.fill();
          c.fillStyle = '#4a2a16'; c.beginPath(); c.ellipse(x, y, r * 1.1, r * .38, 0, 0, 7); c.fill();
          if (h) {
            c.save(); c.beginPath(); c.rect(x - r * 1.3, y - r * 2.4, r * 2.6, r * 2.4); c.ellipse(x, y, r * 1.1, r * .38, 0, 0, Math.PI); c.clip();
            c.translate(x, y + r * 1.9 * (1 - h.up)); c.scale(r / 50, r / 50);
            if (h.bomb) {
              c.fillStyle = '#1b122f'; c.beginPath(); c.arc(0, -32, 38, 0, 7); c.fill(); c.fillRect(-10, -80, 20, 16);
              c.fillStyle = '#6a5f86'; c.beginPath(); c.arc(-14, -46, 8, 0, 7); c.fill();
              c.strokeStyle = '#c98a4b'; c.lineWidth = 6; c.beginPath(); c.moveTo(0, -80); c.quadraticCurveTo(6, -96, 20, -94); c.stroke();
              c.fillStyle = '#ffc301'; c.beginPath(); c.arc(22, -94, 8, 0, 7); c.fill();
            } else {
              c.fillStyle = '#8a5530'; c.beginPath(); c.roundRect(-36, -78, 72, 130, 36); c.fill();
              c.fillStyle = '#c98f62'; c.beginPath(); c.ellipse(0, -24, 24, 22, 0, 0, 7); c.fill();
              c.fillStyle = '#ff7a9a'; c.beginPath(); c.ellipse(0, -38, 10, 7, 0, 0, 7); c.fill();
              c.fillStyle = '#fff'; c.fillRect(-7, -22, 6, 11); c.fillRect(1, -22, 6, 11);
              c.strokeStyle = c.fillStyle = '#1b122f'; c.lineWidth = 4; c.lineCap = 'round';
              for (const s of [-15, 15]) {
                c.beginPath();
                if (h.bopped) { c.moveTo(s - 5, -60); c.lineTo(s + 5, -50); c.moveTo(s + 5, -60); c.lineTo(s - 5, -50); c.stroke(); }
                else { c.arc(s, -55, 5, 0, 7); c.fill(); }
              }
            }
            c.restore();
          }
          c.fillStyle = '#5fb04e'; c.beginPath(); c.ellipse(x, y + r * .36, r * 1.16, r * .16, 0, 0, Math.PI); c.fill();
        }
        c.fillStyle = '#ffc301';
        for (const s of stars) for (let k = 0; k < 6; k++) { c.globalAlpha = 1 - s.t; c.beginPath(); c.arc(s.x + Math.cos(k * 1.05) * s.t * 60, s.y + Math.sin(k * 1.05) * s.t * 60, 7 * (1 - s.t) + 2, 0, 7); c.fill(); }
        c.globalAlpha = 1;
      }
    };
  }
});
