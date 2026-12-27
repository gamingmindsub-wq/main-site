/* Sneaky Castle: reach the door. The castle would rather you didn't. */
GML.register('sneaky-castle', {
  title: 'Sneaky Castle',
  hint: 'Walk with the arrow keys, jump with up or space. On a phone, use the buttons. Trust nothing.',
  create(api) {
    // Each room is 640 wide. floor: [x, width, height above the bottom]. A trap springs when you reach its "at".
    const ROOMS = [
      { floor: [[0, 640, 60]], traps: [{ t: 'spike', x: 330, at: 262 }] },
      { floor: [[0, 260, 60], [330, 310, 60]], traps: [{ t: 'spike', x: 480, at: 424 }] },
      { floor: [[0, 230, 60], [230, 110, 60, 'drop'], [340, 300, 60]], traps: [{ t: 'fall', seg: 1, at: 236 }] },
      { floor: [[0, 640, 60]], traps: [{ t: 'block', x: 300, at: 270 }, { t: 'block', x: 440, at: 405 }] },
      { floor: [[0, 180, 60], [225, 130, 100], [410, 230, 60]], traps: [{ t: 'spike', x: 328, at: 285, y: 100 }, { t: 'door', to: 430, at: 540 }] },
      { floor: [[0, 210, 60], [270, 90, 110], [420, 90, 150], [560, 80, 60]], traps: [{ t: 'fall', seg: 2, at: 425 }] },
      { floor: [[0, 640, 60]], traps: [{ t: 'saw', at: 180, from: 660, v: -210 }, { t: 'spike', x: 400, at: 335 }, { t: 'block', x: 520, at: 486 }] },
      { floor: [[0, 200, 60], [200, 90, 60, 'drop'], [290, 110, 60], [445, 195, 60]], traps: [{ t: 'fall', seg: 1, at: 208 }, { t: 'spike', x: 366, at: 318 }, { t: 'saw', at: 450, from: 660, v: -190 }, { t: 'door', to: 480, at: 590 }] }
    ];
    let s, marks;
    const enter = n => { s = { n, x: 30, y: 60, vx: 0, vy: 0, on: true, t: 0, dead: 0, falls: n === s?.n ? s.falls : 0, sprung: ROOMS[n].traps.map(() => -1), door: 600, coyote: 0, held: false, turn: 1 }; };
    const die = () => { if (s.dead) return; s.dead = .7; s.falls++; marks.push([s.n, s.x, Math.max(20, s.y)]); api.sfx('bad'); };
    const floors = () => ROOMS[s.n].floor.map((f, i) => { const k = ROOMS[s.n].traps.findIndex(t => t.t === 'fall' && t.seg === i), a = k < 0 ? -1 : s.sprung[k]; return [f[0], f[1], f[2] - (a > .12 ? (a - .12) ** 2 * 900 : 0)]; });
    return {
      start() { marks = []; s = null; enter(0); },
      step(dt) {
        s.t += dt;
        if (s.dead) { s.dead -= dt; if (s.dead <= 0) enter(s.n); return; }
        const p = api.pad(), F = floors(), want = (p.right ? 170 : 0) - (p.left ? 170 : 0);
        s.vx += (want - s.vx) * Math.min(1, dt * 14); if (want) s.turn = Math.sign(want);
        s.coyote = s.on ? .09 : s.coyote - dt;
        if (p.up && !s.held && s.coyote > 0) { s.vy = 395; s.on = false; s.coyote = 0; api.sfx('tap'); }
        s.held = p.up; s.vy -= (p.up && s.vy > 0 ? 900 : 1250) * dt;
        const oy = s.y; s.x = Math.max(12, Math.min(628, s.x + s.vx * dt)); s.y += s.vy * dt; s.on = false;
        for (const [fx, fw, fy] of F) if (s.x > fx - 8 && s.x < fx + fw + 8) {
          if (s.vy <= 0 && oy >= fy - 7 && s.y <= fy) { s.y = fy; s.vy = 0; s.on = true; }
          else if (s.y < fy - 7 && s.x > fx - 8 && s.x < fx + 14) { s.x = fx - 9; s.vx = 0; } else if (s.y < fy - 7 && s.x > fx + fw - 14) { s.x = fx + fw + 9; s.vx = 0; }
        }
        ROOMS[s.n].traps.forEach((t, i) => {
          if (s.sprung[i] < 0) { if (s.x > t.at) { s.sprung[i] = 0; api.sfx('flip'); } return; }
          const a = s.sprung[i] += dt, top = t.y || 60;
          if (t.t === 'spike' && a > .16 && Math.abs(s.x - t.x) < 23 && s.y < top + 24) die();
          if (t.t === 'block') { const b = Math.max(60, 330 - Math.max(0, a - .22) ** 2 * 1500); if (Math.abs(s.x - t.x) < 31 && s.y < b + 40 && s.y + 26 > b) die(); }
          if (t.t === 'saw') { const q = t.from + t.v * a; if (Math.hypot(s.x - q, s.y + 13 - 74) < 25) die(); }
          if (t.t === 'door') s.door += (t.to - s.door) * Math.min(1, dt * 7);
        });
        if (s.y < -40) die();
        if (!s.dead && s.on && Math.abs(s.x - s.door) < 13) {
          api.add(Math.max(20, 100 - s.falls * 10)); api.sfx('win');
          if (s.n === ROOMS.length - 1) { api.over('You escaped all ' + ROOMS.length + ' rooms with ' + marks.length + (marks.length === 1 ? ' fall.' : ' falls.'), 'You got out!'); return; }
          enter(s.n + 1);
        }
      },
      draw(c) {
        const W = api.W, H = api.H, k = Math.max(W / 640, Math.min(1.35, H * .62 / 340)), vw = W / k;
        const cam = vw >= 640 ? (640 - vw) / 2 : Math.max(0, Math.min(640 - vw, s.x - vw * .42)), base = H - (H - 340 * k) / 2 - (api.touch ? Math.max(0, 60 - (H - 340 * k) / 2) : 0);
        c.fillStyle = '#231a3a'; c.fillRect(0, 0, W, H);
        c.save(); c.translate(-cam * k, base); c.scale(k, -k);
        c.beginPath(); c.rect(0, 0, 640, 340); c.clip();
        c.fillStyle = '#4b3b73'; c.fillRect(0, 0, 640, 340); c.fillStyle = '#54437f';
        for (let y = 0; y < 14; y++) for (let x = 0; x < 11; x++) if ((x + y * 3) % 4 === 0) c.fillRect(x * 64 + (y % 2) * 32 - 32, y * 26, 60, 22);
        for (const x of [110, 320, 530]) { c.fillStyle = '#20183a'; c.beginPath(); c.roundRect(x - 20, 210, 40, 72, [0, 0, 20, 20]); c.fill(); c.fillStyle = '#ffe38a'; c.beginPath(); c.arc(x + 7, 258, 7, 0, 7); c.fill(); }
        // Chalk crosses remember where you went wrong
        c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 3; for (const [n, x, y] of marks) if (n === s.n) { c.beginPath(); c.moveTo(x - 6, y + 92); c.lineTo(x + 6, y + 104); c.moveTo(x + 6, y + 92); c.lineTo(x - 6, y + 104); c.stroke(); }
        const dy = 60; c.fillStyle = '#7a4a22'; c.beginPath(); c.roundRect(s.door - 16, dy, 32, 50, [0, 0, 16, 16]); c.fill(); c.fillStyle = '#ffc301'; c.beginPath(); c.arc(s.door + 8, dy + 22, 3, 0, 7); c.fill();
        const T = ROOMS[s.n].traps;
        T.forEach((t, i) => { const a = s.sprung[i]; if (t.t === 'spike' && a > .1) { const h = Math.min(1, (a - .1) * 12) * 26, y = t.y || 60; c.fillStyle = '#dfe4f5'; for (let q = -1; q < 2; q++) { c.beginPath(); c.moveTo(t.x + q * 14 - 7, y); c.lineTo(t.x + q * 14, y + h); c.lineTo(t.x + q * 14 + 7, y); c.fill(); } } });
        for (const [fx, fw, fy] of floors()) { c.fillStyle = '#8f7fb8'; c.fillRect(fx, fy - 400, fw, 400); c.fillStyle = '#c4b7e6'; c.fillRect(fx, fy - 9, fw, 9); c.fillStyle = '#7b6ba6'; for (let q = 0; q < fw; q += 40) c.fillRect(fx + q, fy - 40, 3, 26); }
        T.forEach((t, i) => {
          const a = s.sprung[i]; if (a < 0) return;
          if (t.t === 'block') { const b = Math.max(60, 330 - Math.max(0, a - .22) ** 2 * 1500); c.fillStyle = '#6a6f8c'; c.fillRect(t.x - 24, b, 48, 40); c.fillStyle = '#ff2e4d'; c.fillRect(t.x - 14, b + 20, 9, 5); c.fillRect(t.x + 5, b + 20, 9, 5); }
          if (t.t === 'saw') { c.save(); c.translate(t.from + t.v * a, 74); c.rotate(a * 12); c.fillStyle = '#dfe4f5'; c.beginPath(); for (let q = 0; q < 20; q++) { const r = q % 2 ? 15 : 21; c.lineTo(Math.cos(q * .314) * r, Math.sin(q * .314) * r); } c.fill(); c.fillStyle = '#6a6f8c'; c.beginPath(); c.arc(0, 0, 6, 0, 7); c.fill(); c.restore(); }
        });
        // Pip the mouse
        c.save(); c.translate(s.x, s.y); c.scale(s.turn, s.dead ? -.6 : 1); if (s.dead) c.translate(0, -22);
        const run = s.on ? Math.sin(s.x / 7) * 4 : 3;
        c.strokeStyle = '#ff9db0'; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(-9, 7); c.quadraticCurveTo(-20, 5, -20, 16); c.stroke();
        c.strokeStyle = '#8a8fa8'; c.lineWidth = 4; c.beginPath(); c.moveTo(-4, 6); c.lineTo(-4 + run, 1); c.moveTo(5, 6); c.lineTo(5 - run, 1); c.stroke();
        c.fillStyle = '#c9cde0'; c.beginPath(); c.ellipse(0, 12, 11, 9, 0, 0, 7); c.fill(); c.beginPath(); c.arc(6, 19, 8, 0, 7); c.fill();
        for (const q of [0, 10]) { c.fillStyle = '#c9cde0'; c.beginPath(); c.arc(q, 27, 5.500, 0, 7); c.fill(); c.fillStyle = '#ff9db0'; c.beginPath(); c.arc(q, 27, 3, 0, 7); c.fill(); }
        c.fillStyle = '#1b122f'; c.beginPath(); c.arc(9, 21, 1.800, 0, 7); c.fill(); c.fillStyle = '#ff2e4d'; c.fillRect(-7, 9, 14, 3); c.restore();
        c.restore();
        c.fillStyle = '#fff'; c.font = '400 20px "Lilita One", sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText('Room ' + (s.n + 1) + ' of ' + ROOMS.length, 16, 26); c.textAlign = 'right'; c.fillText('Falls: ' + marks.length, W - 16, 26);
        api.drawPad(c);
      }
    };
  }
});
