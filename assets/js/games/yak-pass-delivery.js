/* Yak Pass Delivery: loose parcels on a cart in the snow, and a hot water bottle that is getting cold. */
GML.register('yak-pass-delivery', {
  title: 'Yak Pass Delivery',
  hint: 'Hold the right side or right arrow to drive, the left to brake. Keep the parcels on and collect firewood.',
  create(api) {
    const K = GML.kit, U = GML.ui; let car, stop, end, warm, boxes, wood, seed, wheel, fx, t, snow;
    const ground = x => { const k = Math.min(1, Math.max(0, (x - 220) / 300)) * Math.min(1, Math.max(0, (end - x) / 260)), a = Math.min(1.7, .6 + stop * .12); let y = k * a * (42 * Math.sin(x / 175 + seed) + 17 * Math.sin(x / 71 + seed * 2)); return y; };
    const lay = () => { seed = K.r(0, 9); end = 1900 + stop * 300; car = { x: 110, y: 24, vx: 0, vy: 0, a: 0, w: 0 }; wood = []; for (let x = 520; x < end - 200; x += K.r(330, 560)) wood.push({ x, h: 26 + (Math.random() < .3 ? 46 : 0) }); boxes = [0, 1, 2, 3].map(i => ({ x: -26 + i % 2 * 24, y: 12 + Math.floor(i / 2) * 20, v: 0, on: true, c: i })); };
    return {
      start() { stop = 1; warm = 1; wheel = 0; t = 0; fx = K.fx(); lay(); },
      step(dt) {
        t += dt; fx.step(dt); let push = (api.held.has('right') || api.held.has('space') ? 1 : 0) - (api.held.has('left') ? 1 : 0); for (const f of api.fingers.values()) push = f.x > api.W / 2 ? 1 : -1; const ov = car.vx, load = K.truck(car, ground, push, dt, 225 + stop * 6, 600); if (car.x < 60) { car.x = 60; car.vx = Math.max(0, car.vx); } wheel += car.vx * dt / 12;
        warm -= dt / (46 - Math.min(14, stop)); const acc = (car.vx - ov) / dt;
        for (const b of boxes) if (b.on) { const slope = -Math.sin(car.a) * 420 - acc * .32; if (Math.abs(slope) > 175) b.v += (slope - Math.sign(slope) * 160) * dt; else b.v *= 1 - 5 * dt; b.x += b.v * dt; if (load > 2600) b.v += K.r(-46, 34) * (b.y > 20 ? 1.4 : 1); if (b.x < -50 || b.x > 12) { if (b.x > 12) { b.x = 12; b.v = 0; } else { b.on = false; api.sfx('bad'); fx.say(api.W * .34, api.H * .4, 'Parcel lost!', '#fff'); } } }
        for (const w of wood) if (!w.got && Math.abs(w.x - car.x) < 40 && Math.abs(ground(w.x) + w.h - car.y) < 46) { w.got = true; warm = Math.min(1, warm + .22); api.add(3); api.sfx('good'); }
        const n = boxes.filter(b => b.on).length; if (warm <= 0 || !n || Math.abs(car.a) > 1.9) { api.sfx('bad'); api.over((warm <= 0 ? 'Too cold to go on.' : !n ? 'Every parcel fell off.' : 'The cart tipped over.') + ' You reached ' + (stop - 1) + (stop === 2 ? ' village.' : ' villages.')); return; }
        if (car.x > end + 40) { api.add(n * 15); api.sfx('win'); stop++; warm = Math.min(1, warm + .5); lay(); }
      },
      draw(c) {
        const W = api.W, H = api.H, k = K.clamp(H / 560, .8, 1.15), ox = car.x - W * .32 / k, base = H * .68 + car.y * .4 * k, X = x => (x - ox) * k, Y = y => base - y * k; K.sky(c, api, '#8fb7e0', '#eaf3fb'); for (const [f, b, h, w, col] of [[.1, .5, 210, 150, '#b4cbe6'], [.25, .62, 150, 110, '#d3e2f2']]) K.hills(c, api, H * b, h, w, ox * f, col);
        c.fillStyle = '#fff'; c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W + 8; x += 8) c.lineTo(x, Y(ground(ox + x / k))); c.lineTo(W, H); c.fill(); c.strokeStyle = '#c4d8ee'; c.lineWidth = 6; c.beginPath(); for (let x = 0; x <= W + 8; x += 8) c.lineTo(x, Y(ground(ox + x / k)) + 9); c.stroke();
        for (let i = Math.floor(ox / 210); i * 210 < ox + W / k; i++) { const a = i * 210 + i * 67 % 90, x = X(a), y = Y(ground(a)) + 4; if (i % 2) { K.poly(c, [[x - 18 * k, y], [x, y - 60 * k], [x + 18 * k, y]], '#3f7a68'); K.poly(c, [[x - 9 * k, y - 30 * k], [x, y - 60 * k], [x + 9 * k, y - 30 * k]], '#fff'); } }
        for (const w of wood) if (!w.got) { const x = X(w.x), y = Y(ground(w.x) + w.h); K.line(c, [[x - 12, y + 4], [x + 12, y - 2]], 8, '#9a6238'); K.line(c, [[x - 12, y - 3], [x + 12, y + 5]], 8, '#b87b4a'); K.disc(c, x + 12, y + 5, 3, '#ecc79a'); }
        for (let i = 0; i < 3; i++) { const x = X(end + 70 + i * 90), y = Y(0) + 3; c.fillStyle = ['#d98d6b', '#e8c27a', '#a9826b'][i]; c.fillRect(x, y - 52 * k, 62 * k, 52 * k); K.poly(c, [[x - 9 * k, y - 48 * k], [x + 31 * k, y - 88 * k], [x + 71 * k, y - 48 * k]], '#fff'); c.fillStyle = '#ffe08a'; c.fillRect(x + 22 * k, y - 38 * k, 16 * k, 16 * k); }
        c.save(); c.translate(X(car.x), Y(car.y)); c.scale(k, k); c.rotate(-car.a); K.line(c, [[40, 4], [58, 6]], 4, '#6b4326'); U.box(c, -46, -6, 88, 14, 4, '#a8683c'); K.line(c, [[-46, -5], [-50, -20]], 5, '#a8683c'); for (const b of boxes) if (b.on) { U.box(c, b.x - 10, -b.y - 14, 20, 20, 3, ['#e4572e', '#3b8ad8', '#e8b23a', '#5bb06a'][b.c]); c.fillStyle = 'rgba(255,255,255,.7)'; c.fillRect(b.x - 2, -b.y - 14, 4, 20); }
        K.beast(c, 26, -4, .8, { body: '#6b4a3a', belly: '#8a6450', ears: 'horn', snout: '#c9a58c', scarf: '#e4572e', legs: 0 }, t); for (const s of [-30, 30]) { c.save(); c.translate(s, 14); c.rotate(wheel); K.disc(c, 0, 0, 13, '#4a2f1f'); K.disc(c, 0, 0, 9, '#d9a06a'); c.fillStyle = '#4a2f1f'; c.fillRect(-10, -1.5, 20, 3); c.fillRect(-1.5, -10, 3, 20); c.restore(); } c.restore();
        for (let i = 0; i < 40; i++) K.disc(c, ((i * 83 - ox * .6 - t * 40) % W + W) % W, (i * 57 + t * (50 + i % 4 * 15)) % H, 2, 'rgba(255,255,255,.9)'); fx.draw(c); K.bar(c, 16, 16, 140, warm, warm < .3 ? '#5aa0e6' : '#ff7a3d', 'Warmth', '#27435f'); U.text(c, 'Village ' + stop + ': ' + Math.max(0, Math.round((end - car.x) / 10)) + ' m', W - 16, 26, 17, '#27435f', 'right');
        if (api.touch) for (const [a, s] of [[56, 'Brake'], [W - 56, 'Drive']]) { K.disc(c, a, H - 54, 38, 'rgba(40,70,100,.25)'); U.text(c, s, a, H - 54, 16, '#27435f'); }
      }
    };
  }
});
