/* Soup Wagon: drive over the hills and bring the soup to the village without spilling it. */
GML.register('soup-wagon', {
  title: 'Soup Wagon',
  hint: 'Hold the right side or right arrow to drive, the left side or left arrow to brake. Keep the pot level.',
  create(api) {
    let car, level, end, soup, seed, wheel, drops, still;
    // Rolling ground: smooth waves that grow with each village
    const ground = x => {
      const k = Math.min(1, Math.max(0, (x - 260) / 300)) * Math.min(1, Math.max(0, (end - x) / 260)), a = Math.min(1.5, .5 + level * .13);
      return k * a * (34 * Math.sin(x / 150 + seed) + 20 * Math.sin(x / 67 + seed * 2.3) + (level > 2 ? 8 * Math.sin(x / 29 + seed) : 0));
    };
    const lay = () => { seed = level * 1.7 + Math.random() * 6; end = 1700 + level * 350; car = { x: 120, y: ground(120) + 24, vx: 0, vy: 0, a: 0, w: 0 }; wheel = 0; still = 0; soup = Math.min(1, soup + .35); };
    const keys = () => {
      let go = api.held.has('right') || api.held.has('space') ? 1 : 0, back = api.held.has('left') ? 1 : 0;
      for (const f of api.fingers.values()) f.x > api.W / 2 ? go = 1 : back = 1;
      return go - back;
    };
    return {
      start() { level = 1; soup = 1; drops = []; lay(); },
      step(dt) {
        const push = keys(), n = 6, h = dt / n; let load = 0, touching = 0;
        for (let i = 0; i < n; i++) {
          let ax = 0, ay = -620, t = 0;
          for (const s of [-1, 1]) {
            const c = Math.cos(car.a), q = Math.sin(car.a), rx = s * 30 * c + 14 * q, ry = s * 30 * q - 14 * c;
            const wx = car.x + rx, wy = car.y + ry - 11, deep = ground(wx) - wy;
            if (deep <= 0) continue;
            touching++;
            const m = (ground(wx + 2) - ground(wx - 2)) / 4, l = Math.hypot(1, m), nx = -m / l, ny = 1 / l;
            const ux = car.vx - car.w * ry, uy = car.vy + car.w * rx, vn = ux * nx + uy * ny, vt = ux * ny - uy * nx;
            const fn = Math.max(0, deep * 260 - vn * 13), top = 215 + level * 8;
            let ft = push > 0 ? Math.max(0, (top - vt)) * 1.7 : push < 0 ? -Math.max(-160, Math.min(160, (vt + 60) * 2.2)) : -vt * .5;
            const fx = nx * fn + ny * ft, fy = ny * fn - nx * ft;
            ax += fx; ay += fy; t += (rx * fy - ry * fx) / 620; load += fn / n;
          }
          if (!touching) t += -push * 2.2;
          car.vx += ax * h; car.vy += ay * h; car.w += t * h; car.w *= 1 - 1.6 * h;
          car.x += car.vx * h; car.y += car.vy * h; car.a += car.w * h;
        }
        if (car.x < 60) { car.x = 60; car.vx = Math.max(0, car.vx); }
        wheel += car.vx * dt / 11;
        // Steep angles and hard landings both slop soup out of the pot
        const tilt = Math.max(0, Math.abs(car.a) - .42), slam = Math.max(0, load - 1500) / 1500, spill = tilt * .55 * dt + slam * 1.6 * dt;
        if (spill > 0) { soup -= spill; if (Math.random() < .5) drops.push({ x: car.x, y: car.y + 34, vx: car.vx + (Math.random() - .5) * 160, vy: 120 + Math.random() * 90, t: 0 }); }
        for (const d of drops) { d.vy -= 620 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.t += dt; }
        drops = drops.filter(d => d.t < 1);
        if (Math.abs(car.a) > 1.9 || soup <= 0) { api.sfx('bad'); api.over((soup <= 0 ? 'The pot is empty.' : 'The wagon tipped over.') + ' You served ' + (level - 1) + (level === 2 ? ' village.' : ' villages.')); return; }
        if (car.x > end + 60) { api.add(Math.round(10 + soup * 40)); api.sfx('win'); level++; lay(); }
      },
      draw(c) {
        const W = api.W, H = api.H, k = Math.max(.8, Math.min(1.15, H / 560)), ox = car.x - W * .34 / k, base = H * .66 + car.y * .35 * k;
        const X = x => (x - ox) * k, Y = y => base - y * k;
        const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#ffe3a3'); g.addColorStop(1, '#ffb27a'); c.fillStyle = g; c.fillRect(0, 0, W, H);
        c.fillStyle = '#fff6da'; c.beginPath(); c.arc(W * .78, H * .2, 46, 0, 7); c.fill();
        for (const [col, f, h, w] of [['#e9a06b', .15, 150, 260], ['#c97f5c', .35, 90, 190]]) { c.fillStyle = col; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W + 20; x += 20) c.lineTo(x, H * .66 - h * .5 - h * .5 * Math.sin((x + ox * f) / w * 3)); c.lineTo(W, H); c.fill(); }
        c.fillStyle = '#5d8f3a'; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W + 8; x += 8) c.lineTo(x, Y(ground(ox + x / k))); c.lineTo(W, H); c.fill();
        c.strokeStyle = '#86bd55'; c.lineWidth = 9; c.beginPath(); for (let x = 0; x <= W + 8; x += 8) c.lineTo(x, Y(ground(ox + x / k)) + 3); c.stroke();
        for (let i = Math.floor(ox / 170); i * 170 < ox + W / k; i++) { const a = i * 170 + (i * 53 % 60), b = ground(a); c.fillStyle = '#44702c'; c.beginPath(); c.arc(X(a), Y(b) - 14 * k, 17 * k, 0, 7); c.arc(X(a) + 16 * k, Y(b) - 9 * k, 12 * k, 0, 7); c.fill(); }
        // The village
        for (let i = 0; i < 3; i++) { const a = X(end + 90 + i * 92), b = Y(0); c.fillStyle = ['#fff1dc', '#ffd9c2', '#e6f0ff'][i]; c.fillRect(a, b - 62 * k, 70 * k, 62 * k); c.fillStyle = '#b8453a'; c.beginPath(); c.moveTo(a - 8 * k, b - 60 * k); c.lineTo(a + 35 * k, b - 100 * k); c.lineTo(a + 78 * k, b - 60 * k); c.fill(); c.fillStyle = '#6b4226'; c.fillRect(a + 26 * k, b - 32 * k, 18 * k, 32 * k); }
        c.save(); c.translate(X(car.x), Y(car.y)); c.scale(k, k); c.rotate(-car.a);
        c.fillStyle = '#d94f3d'; c.beginPath(); c.roundRect(-46, -14, 92, 24, 7); c.fill(); c.fillStyle = '#a83427'; c.fillRect(-46, 2, 92, 7);
        c.fillStyle = '#d94f3d'; c.beginPath(); c.roundRect(14, -42, 30, 32, 7); c.fill(); c.fillStyle = '#c8f1ff'; c.beginPath(); c.roundRect(24, -37, 17, 15, 4); c.fill();
        c.fillStyle = '#3c4257'; c.beginPath(); c.roundRect(-40, -44, 46, 32, 9); c.fill(); c.fillStyle = '#5d6580'; c.fillRect(-44, -46, 54, 6);
        c.fillStyle = '#ff9d2e'; c.beginPath(); c.ellipse(-17, -47, 23, 4 + 4 * Math.max(0, soup), 0, Math.PI, 0); c.fill();
        c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 3; c.lineCap = 'round'; for (const s of [-26, -10]) { c.beginPath(); c.moveTo(s, -58); c.quadraticCurveTo(s + 6, -66, s, -74); c.stroke(); }
        for (const s of [-30, 30]) { c.save(); c.translate(s, 14); c.rotate(wheel); c.fillStyle = '#2a2333'; c.beginPath(); c.arc(0, 0, 13, 0, 7); c.fill(); c.fillStyle = '#ffd98a'; c.beginPath(); c.arc(0, 0, 7, 0, 7); c.fill(); c.fillStyle = '#2a2333'; c.fillRect(-7, -1.5, 14, 3); c.restore(); }
        c.restore();
        c.fillStyle = '#ff9d2e'; for (const d of drops) { c.beginPath(); c.arc(X(d.x), Y(d.y), 5 * k, 0, 7); c.fill(); }
        c.fillStyle = 'rgba(60,30,20,.35)'; c.beginPath(); c.roundRect(16, 16, 150, 24, 12); c.fill(); c.fillStyle = soup < .3 ? '#ff2e4d' : '#ff9d2e'; c.beginPath(); c.roundRect(20, 20, Math.max(16, 142 * soup), 16, 8); c.fill();
        c.fillStyle = '#5a2b1a'; c.font = '400 18px "Lilita One", sans-serif'; c.textBaseline = 'middle'; c.textAlign = 'left'; c.fillText('Soup', 176, 29); c.textAlign = 'right'; c.fillText('Village ' + level + ': ' + Math.max(0, Math.round((end - car.x) / 10)) + ' m', W - 16, 29);
        if (api.touch) for (const [a, t] of [[56, 'Brake'], [W - 56, 'Drive']]) { c.fillStyle = 'rgba(255,255,255,.55)'; c.beginPath(); c.arc(a, H - 56, 40, 0, 7); c.fill(); c.fillStyle = '#5a2b1a'; c.textAlign = 'center'; c.fillText(t, a, H - 56); }
      }
    };
  }
});
