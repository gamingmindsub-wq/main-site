/* Peckish Frog: hop between lily pads, eat the flies, and stay out from under the heron. */
GML.register('peckish-frog', {
  title: 'Peckish Frog',
  hint: 'Move with the arrow keys and hop with up or space. On a phone, use the buttons. Eat the flies.',
  create(api) {
    const V = 420, G = 1150; // hop speed and gravity
    let frog, flies, traps, eaten, clock, wait, w, x0, base, pads, tongue, moved;
    const size = () => {
      w = Math.min(api.W, 620); x0 = (api.W - w) / 2; base = api.H - (api.touch ? 118 : 66);
      pads = [[.5, 0, .94], [.19, 68, .26], [.81, 68, .26], [.5, 134, .3], [.16, 200, .24], [.84, 200, .24], [.5, 264, .28]].map(([x, y, q]) => ({ x: x * w, y, w: q * w }));
    };
    const fly = () => { const far = pads.filter(p => Math.hypot(p.x - frog.x, p.y - frog.y) > 90), p = far[Math.floor(Math.random() * far.length)]; flies.push({ x: p.x + (Math.random() - .5) * p.w * .6, y: p.y + 26 + Math.random() * 18, t: 0 }); };
    const hurt = why => { api.sfx('bad'); api.over(why + ' You ate ' + eaten + (eaten === 1 ? ' fly.' : ' flies.')); };
    return {
      start() { size(); frog = { x: w / 2, y: 0, vx: 0, vy: 0, on: true, face: 1, held: false, coyote: 0 }; flies = []; traps = []; eaten = 0; clock = 0; wait = 5; tongue = null; moved = 0; fly(); },
      step(dt) {
        size(); clock += dt; const p = api.pad(), want = ((p.right ? 1 : 0) - (p.left ? 1 : 0)) * 205;
        frog.vx += (want - frog.vx) * Math.min(1, dt * 12); if (want) frog.face = Math.sign(want);
        frog.coyote = frog.on ? .1 : frog.coyote - dt;
        if (p.up && !frog.held && frog.coyote > 0) { frog.vy = V; frog.on = false; frog.coyote = 0; api.sfx('tap'); } frog.held = p.up;
        const oy = frog.y; frog.vy -= (p.up && frog.vy > 0 ? G * .86 : G * 1.25) * dt; frog.x = Math.max(14, Math.min(w - 14, frog.x + frog.vx * dt)); frog.y += frog.vy * dt; frog.on = false;
        if (frog.vy <= 0) for (const q of pads) if (Math.abs(frog.x - q.x) < q.w / 2 + 8 && oy >= q.y - 2 && frog.y <= q.y) { frog.y = q.y; frog.vy = 0; frog.on = true; break; }
        if (frog.y < -34) return hurt('You fell in the pond.');
        for (const f of flies) { f.t += dt; if (Math.hypot(f.x - frog.x, f.y - frog.y - 14) < 40) { f.gone = true; eaten++; api.add(1); api.sfx('good'); tongue = { x: f.x, y: f.y, t: .14 }; } }
        flies = flies.filter(f => !f.gone); while (flies.length < (eaten > 14 ? 2 : 1)) fly();
        if (tongue && (tongue.t -= dt) < 0) tongue = null;
        // Trouble comes more often, and always shows itself first
        if ((wait -= dt) < 0) {
          const r = Math.random(), kind = eaten > 8 && r < .3 ? 'bee' : eaten > 3 && r < .62 ? 'heron' : 'acorn', s = Math.random() < .5 ? -1 : 1;
          traps.push(kind === 'bee' ? { kind, y: pads[Math.floor(Math.random() * 7)].y + 16, x: s < 0 ? w + 30 : -30, s, t: 0 } : { kind, x: Math.max(24, Math.min(w - 24, frog.x + (Math.random() - .5) * (kind === 'heron' ? 60 : 200))), t: 0, y: 420, v: 0 });
          wait = Math.max(.75, 2.9 - eaten * .05) * (.8 + Math.random() * .4);
        }
        for (const t of traps) {
          t.t += dt; const warn = .95;
          if (t.kind === 'acorn' && t.t > warn) { t.v += 620 * dt; t.y -= t.v * dt; t.gone = t.y < -40; if (Math.hypot(t.x - frog.x, t.y - frog.y - 13) < 22) return hurt('Bonk! An acorn.'); }
          if (t.kind === 'heron') { const q = t.t - warn; t.y = q < 0 ? 400 : q < .14 ? 400 - q / .14 * 400 : q < .5 ? 0 : (q - .5) * 900; t.gone = q > .95; if (q > .04 && q < .55 && Math.abs(t.x - frog.x) < 21 && frog.y + 26 > t.y) return hurt('The heron got you.'); }
          if (t.kind === 'bee' && t.t > warn) { t.x += t.s * 150 * dt; t.gone = t.x < -40 || t.x > w + 40; if (Math.hypot(t.x - frog.x, t.y + Math.sin(t.t * 6) * 6 - frog.y - 13) < 23) return hurt('Stung by a bee.'); }
        }
        traps = traps.filter(t => !t.gone);
      },
      draw(c) {
        size(); const W = api.W, H = api.H, X = x => x0 + x, Y = y => base - y, g = c.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, '#bfeedd'); g.addColorStop(1, '#4fb7a5'); c.fillStyle = g; c.fillRect(0, 0, W, H); c.fillStyle = '#f7ffe0'; c.beginPath(); c.arc(W * .72, H * .16, 38, 0, 7); c.fill();
        c.lineCap = 'round'; for (let i = 0; i < W / 26; i++) { const x = i * 27 + i * 31 % 13, h = 110 + i * 67 % 150; c.strokeStyle = i % 2 ? '#7fcbb0' : '#69bda1'; c.lineWidth = 5; c.beginPath(); c.moveTo(x, base + 20); c.quadraticCurveTo(x + 5, base - h * .5, x + Math.sin(clock + i) * 5, base - h); c.stroke(); if (i % 3 === 0) { c.strokeStyle = '#9a7752'; c.lineWidth = 11; c.beginPath(); c.moveTo(x + Math.sin(clock + i) * 5, base - h); c.lineTo(x + Math.sin(clock + i) * 5, base - h + 24); c.stroke(); } }
        c.fillStyle = '#1f7f8c'; c.fillRect(0, base + 16, W, H); c.fillStyle = 'rgba(255,255,255,.18)'; for (let i = 0; i < 8; i++) c.fillRect((i * 97 + clock * 12) % (W + 60) - 60, base + 30 + i * 13 % 60, 46, 3);
        pads.forEach((p, i) => { const x = X(p.x), y = Y(p.y); if (i) { c.strokeStyle = '#2d7d55'; c.lineWidth = 6; c.beginPath(); c.moveTo(x, y + 8); c.quadraticCurveTo(x + (i % 2 ? 14 : -14), (y + base) / 2, x, base + 20); c.stroke(); } });
        pads.forEach((p, i) => { const x = X(p.x), y = Y(p.y); c.fillStyle = '#2f8a4f'; c.beginPath(); c.ellipse(x, y + 7, p.w / 2 + 6, 10, 0, 0, 7); c.fill(); c.fillStyle = '#58c26b'; c.beginPath(); c.ellipse(x, y + 3, p.w / 2 + 6, 9, 0, 0, 7); c.fill(); if (i % 3 === 1) { c.fillStyle = '#ff9cc2'; for (let k = 0; k < 5; k++) { c.beginPath(); c.ellipse(x - p.w * .4 + Math.cos(k * 1.25) * 6, y - 3 + Math.sin(k * 1.25) * 4, 5, 4, 0, 0, 7); c.fill(); } } });
        for (const f of flies) { const x = X(f.x) + Math.sin(f.t * 5) * 6, y = Y(f.y) + Math.cos(f.t * 7) * 4; c.fillStyle = 'rgba(255,240,120,.4)'; c.beginPath(); c.arc(x, y, 17, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.ellipse(x - 6, y - 6, 7, 4, .6, 0, 7); c.ellipse(x + 6, y - 6, 7, 4, -.6, 0, 7); c.fill(); c.fillStyle = '#33264a'; c.beginPath(); c.arc(x, y, 6, 0, 7); c.fill(); }
        const mark = (x, y) => { c.fillStyle = '#ff2e4d'; c.beginPath(); c.arc(x, y, 14, 0, 7); c.fill(); c.fillStyle = '#fff'; c.fillRect(x - 2, y - 8, 4, 9); c.fillRect(x - 2, y + 4, 4, 4); };
        for (const t of traps) {
          const x = X(t.x), y = Y(t.y), soon = t.t < .95;
          if (t.kind === 'heron') { if (soon) { c.fillStyle = 'rgba(255,46,77,.2)'; c.fillRect(x - 20, 0, 40, base + 14); mark(x, 30); } else { c.fillStyle = '#e8edf5'; c.fillRect(x - 11, -20, 22, Math.max(0, y - 90)); c.beginPath(); c.arc(x, y - 96, 20, 0, 7); c.fill(); c.fillStyle = '#3d4a66'; c.beginPath(); c.arc(x + 7, y - 98, 4, 0, 7); c.fill(); c.fillStyle = '#ff9a2e'; c.beginPath(); c.moveTo(x - 13, y - 84); c.lineTo(x + 13, y - 84); c.lineTo(x, y); c.fill(); } }
          if (t.kind === 'acorn') { if (soon) mark(x, 30); else { c.fillStyle = '#c98645'; c.beginPath(); c.ellipse(x, y, 10, 13, 0, 0, 7); c.fill(); c.fillStyle = '#7a4a22'; c.beginPath(); c.arc(x, y - 5, 12, Math.PI, 0); c.fill(); c.fillRect(x - 2, y - 22, 4, 7); } }
          if (t.kind === 'bee') { const yy = y - Math.sin(t.t * 6) * 6; if (soon) mark(X(t.s < 0 ? w - 20 : 20), yy); else { c.fillStyle = 'rgba(255,255,255,.8)'; c.beginPath(); c.ellipse(x, yy - 12, 8, 6, 0, 0, 7); c.fill(); c.fillStyle = '#ffc301'; c.beginPath(); c.ellipse(x, yy, 15, 10, 0, 0, 7); c.fill(); c.fillStyle = '#33264a'; c.fillRect(x - 5, yy - 9, 4, 18); c.fillRect(x + 3, yy - 9, 4, 18); } }
        }
        const fx = X(frog.x), fy = Y(frog.y); if (tongue) { c.strokeStyle = '#ff5d86'; c.lineWidth = 5; c.beginPath(); c.moveTo(fx, fy - 14); c.lineTo(X(tongue.x), Y(tongue.y)); c.stroke(); }
        c.save(); c.translate(fx, fy); c.scale(frog.face, 1); const up = !frog.on; c.fillStyle = '#2f9e4f'; c.beginPath(); c.ellipse(-9, up ? 1 : -5, 10, up ? 5 : 7, up ? .9 : 0, 0, 7); c.ellipse(9, up ? 1 : -5, 9, up ? 5 : 6, up ? .7 : 0, 0, 7); c.fill();
        c.fillStyle = '#5fd06c'; c.beginPath(); c.ellipse(0, -13, 16, up ? 14 : 12, 0, 0, 7); c.fill(); c.fillStyle = '#e4ffd0'; c.beginPath(); c.ellipse(3, -8, 10, 6, 0, 0, 7); c.fill(); for (const s of [-6, 8]) { c.fillStyle = '#5fd06c'; c.beginPath(); c.arc(s, -25, 7, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(s + 1, -26, 5, 0, 7); c.fill(); c.fillStyle = '#1b122f'; c.beginPath(); c.arc(s + 2.5, -26, 2.500, 0, 7); c.fill(); } c.strokeStyle = '#1f6f38'; c.lineWidth = 2; c.beginPath(); c.arc(4, -15, 6, .3, 2.6); c.stroke(); c.restore();
        api.drawPad(c);
      }
    };
  }
});
