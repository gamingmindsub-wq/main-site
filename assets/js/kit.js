/* Drawing and movement helpers shared by many games. Loaded after engine.js. */
GML.kit = (function () {
  'use strict';
  const R = Math.random, K = {
    r: (a, b) => a + R() * (b - a), int: (a, b) => a + Math.floor(R() * (b - a + 1)), pick: l => l[Math.floor(R() * l.length)],
    clamp: (v, a, b) => Math.max(a, Math.min(b, v)), shuffle: l => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; },
    turn: (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a)), // shortest way from angle a to b
    disc(c, x, y, r, f) { c.fillStyle = f; c.beginPath(); c.arc(x, y, Math.max(0, r), 0, 7); c.fill(); },
    oval(c, x, y, a, b, f, rot) { c.fillStyle = f; c.beginPath(); c.ellipse(x, y, Math.max(0, a), Math.max(0, b), rot || 0, 0, 7); c.fill(); },
    poly(c, p, f) { c.fillStyle = f; c.beginPath(); for (const q of p) c.lineTo(q[0], q[1]); c.closePath(); c.fill(); },
    line(c, p, w, f) { c.strokeStyle = f; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath(); for (const q of p) c.lineTo(q[0], q[1]); c.stroke(); },
    sky(c, api, a, b) { const g = c.createLinearGradient(0, 0, 0, api.H); g.addColorStop(0, a); g.addColorStop(1, b); c.fillStyle = g; c.fillRect(0, 0, api.W, api.H); },
    hills(c, api, y, h, w, off, f) { c.fillStyle = f; c.beginPath(); c.moveTo(0, api.H); for (let x = 0; x <= api.W + 16; x += 16) c.lineTo(x, y - h * (.5 + .5 * Math.sin((x + off) / w) * Math.cos((x + off) / w / 2.7))); c.lineTo(api.W, api.H); c.fill(); },
    // Small bursts of dots
    fx() { let l = []; return { burst(x, y, f, n = 10, v = 160) { for (let i = 0; i < n; i++) { const a = R() * 6.3, s = v * (.3 + R()); l.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, f, t: 0, r: 2 + R() * 4 }); } }, say(x, y, s, f = '#fff') { l.push({ x, y, vx: 0, vy: -50, s, f, t: 0 }); }, step(dt) { for (const p of l) { p.x += p.vx * dt; p.y += p.vy * dt; if (!p.s) p.vy += 260 * dt; p.t += dt * (p.s ? 1 : 1.6); } l = l.filter(p => p.t < 1); }, draw(c) { for (const p of l) { c.globalAlpha = 1 - p.t; p.s ? GML.ui.text(c, p.s, p.x, p.y, 18, p.f) : K.disc(c, p.x, p.y, p.r, p.f); } c.globalAlpha = 1; } }; },
    heart(c, x, y, s, f) { c.fillStyle = f; c.beginPath(); c.moveTo(x, y + s * .9); c.bezierCurveTo(x - s * 1.5, y - s * .1, x - s, y - s * 1.1, x, y - s * .4); c.bezierCurveTo(x + s, y - s * 1.1, x + s * 1.5, y - s * .1, x, y + s * .9); c.fill(); },
    hearts(c, n, max = 3, x = 24, y = 28) { for (let i = 0; i < max; i++) K.heart(c, x + i * 28, y, 10, i < n ? '#ff2e4d' : 'rgba(0,0,0,.22)'); },
    bar(c, x, y, w, v, f, label, ink = '#fff') { GML.ui.box(c, x, y, w, 16, 8, 'rgba(0,0,0,.3)'); GML.ui.box(c, x + 2, y + 2, Math.max(12, (w - 4) * K.clamp(v, 0, 1)), 12, 6, f); if (label) GML.ui.text(c, label, x + 2, y + 27, 13, ink, 'left'); },
    // Which way the player is pushing: keys, or a finger dragged from where it landed
    stick(api, m) {
      let x = (api.held.has('right') ? 1 : 0) - (api.held.has('left') ? 1 : 0), y = (api.held.has('down') ? 1 : 0) - (api.held.has('up') ? 1 : 0);
      const e = [...api.fingers][0];
      if (!e) m.o = null; else { const f = e[1]; if (!m.o || m.id !== e[0]) { m.o = { x: f.x, y: f.y }; m.id = e[0]; } const dx = f.x - m.o.x, dy = f.y - m.o.y, d = Math.hypot(dx, dy); if (d > 46) { m.o.x += dx * (1 - 46 / d); m.o.y += dy * (1 - 46 / d); } if (d > 7) { const k = Math.min(1, d / 40) / d; x = dx * k; y = dy * k; } m.f = f; }
      const l = Math.hypot(x, y); return l > 1 ? { x: x / l, y: y / l } : { x, y };
    },
    drawStick(c, m) { if (!m.o) return; K.disc(c, m.o.x, m.o.y, 46, 'rgba(255,255,255,.2)'); K.disc(c, m.f.x, m.f.y, 20, 'rgba(255,255,255,.5)'); },
    load(k, d) { try { return { ...d, ...JSON.parse(localStorage.getItem('gml-save-' + k) || '{}') }; } catch (e) { return { ...d }; } },
    save(k, v) { try { localStorage.setItem('gml-save-' + k, JSON.stringify(v)); } catch (e) { /* storage blocked */ } },
    /* An animal seen from the side, facing right, feet at (x, y), about 40 units tall at size 1.
       o: body, belly, ears (round, long, point, flop, horn, none), beak, snout, tail (thin, bushy, stub), dir, legs, hat, scarf, spike, eye */
    beast(c, x, y, s, o, t = 0) {
      c.save(); c.translate(x, y); c.scale(s * (o.dir || 1), s); if (o.rot) { c.translate(0, -16); c.rotate(o.rot); c.translate(0, 16); }
      const b = o.body, k = o.dark || 'rgba(0,0,0,.25)', w = Math.sin(t * 12) * 5;
      if (o.tail === 'thin') K.line(c, [[-13, -14], [-22, -12], [-26, -20]], 3, o.tip || b); if (o.tail === 'bushy') K.oval(c, -20, -19, 12, 7, o.tip || b, .6); if (o.tail === 'stub') K.disc(c, -15, -16, 5, o.tip || b);
      if (o.legs !== 0) { K.line(c, [[-7, -7], [-7 + w, 0]], 5.5, b); K.line(c, [[7, -7], [7 - w, 0]], 5.5, b); K.line(c, [[-7, -7], [-7 + w, 0]], 5.5, k); }
      if (o.spike) for (let i = 0; i < 6; i++) K.poly(c, [[-16 + i * 4, -19 - i], [-17 + i * 4, -31 - i], [-10 + i * 4, -20 - i]], o.spike);
      K.oval(c, 0, -14, 15, 11, b); K.oval(c, 1, -10, 10, 6, o.belly || 'rgba(255,255,255,.35)');
      if (o.scarf) K.line(c, [[4, -18], [14, -17], [8, -10]], 4, o.scarf);
      const hx = 11, hy = -26; if (o.ears === 'long') { K.oval(c, hx - 5, hy - 14, 3.4, 10, b, -.2); K.oval(c, hx + 2, hy - 14, 3.4, 10, b, .1); K.oval(c, hx + 2, hy - 14, 1.6, 7, '#ffb3c4', .1); }
      if (o.ears === 'round') { K.disc(c, hx - 6, hy - 8, 5, b); K.disc(c, hx + 5, hy - 8, 5, b); K.disc(c, hx + 5, hy - 8, 2.6, '#ffb3c4'); } if (o.ears === 'point') { K.poly(c, [[hx - 9, hy - 4], [hx - 8, hy - 17], [hx - 1, hy - 8]], b); K.poly(c, [[hx + 1, hy - 8], [hx + 7, hy - 17], [hx + 8, hy - 4]], b); }
      if (o.ears === 'horn') { K.line(c, [[hx - 5, hy - 6], [hx - 12, hy - 14]], 4, '#e9dcc0'); K.line(c, [[hx + 4, hy - 7], [hx + 9, hy - 16]], 4, '#e9dcc0'); }
      K.disc(c, hx, hy, 10, b); if (o.ears === 'flop') { K.oval(c, hx - 8, hy + 1, 4, 9, k); }
      if (o.beak) K.poly(c, [[hx + 7, hy - 3], [hx + 19, hy + 1], [hx + 7, hy + 5]], o.beak); else if (o.snout) { K.oval(c, hx + 8, hy + 3, 7, 5, o.snout); K.disc(c, hx + 13, hy + 1.5, 2, '#2a1a2e'); } else K.disc(c, hx + 9, hy + 2, 2.2, '#2a1a2e');
      K.disc(c, hx + 3, hy - 3, 3.4, '#fff'); K.disc(c, hx + 4.2, hy - 3, 1.9, o.eye || '#2a1a2e'); if (o.hat) { GML.ui.box(c, hx - 11, hy - 12, 22, 4, 2, o.hat); GML.ui.box(c, hx - 7, hy - 22, 14, 11, 3, o.hat); }
      c.restore();
    },
    // Buttons along the bottom; returns their boxes
    row(api, names, h = 46, y) { const n = names.length, w = Math.min(150, (api.W - 16) / n - 6), x = (api.W - n * (w + 6) + 6) / 2; return names.map((t, i) => ({ x: x + i * (w + 6), y: y ?? api.H - h - 12, w, h, t, i, s: Math.min(16, w / Math.max(5, String(t).length) * 1.55) })); },
    /* Action buttons along the bottom, for keys and fingers alike. list: [[label, key], ...]. on(key) = held, press(key) = just pushed. */
    deck(api, list, h = 60) { const was = {}; let now = {}, B = []; const lay = () => { const n = list.length, w = Math.min(112, (api.W - 14) / n), side = api.W > 700; B = list.map(([t, k], i) => ({ x: side && i >= n / 2 ? api.W - (n - i) * w - 4 : side ? 6 + i * w : (api.W - n * w) / 2 + i * w + 2, y: api.H - h - 8, w: w - 5, h, t, k, s: Math.min(18, w / Math.max(4, t.length) * 1.5) })); }; return { step() { lay(); for (const b of B) { was[b.k] = now[b.k]; now[b.k] = api.held.has(b.k) || [...api.fingers.values()].some(f => GML.ui.on(b, f.x, f.y)); } }, on: k => !!now[k], press: k => !!now[k] && !was[k], draw(c) { lay(); for (const b of B) { GML.ui.box(c, b.x, b.y, b.w, b.h, 14, now[b.k] ? 'rgba(255,255,255,.9)' : 'rgba(255,255,255,.5)'); c.strokeStyle = 'rgba(42,36,64,.4)'; c.lineWidth = 2; c.strokeRect(b.x + 7, b.y + b.h - 6, b.w - 14, 0); GML.ui.text(c, b.t, b.x + b.w / 2, b.y + b.h / 2, b.s, '#2a2440'); } } }; },
    hit: (l, x, y) => l.find(b => GML.ui.on(b, x, y)),
    /* A wheeled body on uneven ground. car: {x, y, vx, vy, a, w}. push: -1 to 1. Returns the hardest knock this step. */
    truck(car, ground, push, dt, top = 230, G = 620, half = 30) {
      const n = 6, h = dt / n; let load = 0, touch = 0;
      for (let i = 0; i < n; i++) { let ax = 0, ay = -G, t = 0; for (const s of [-1, 1]) { const c = Math.cos(car.a), q = Math.sin(car.a), rx = s * half * c + 14 * q, ry = s * half * q - 14 * c, wx = car.x + rx, wy = car.y + ry - 11, deep = ground(wx) - wy; if (deep <= 0 || deep > 60) continue; touch++; const m = (ground(wx + 2) - ground(wx - 2)) / 4, l = Math.hypot(1, m), nx = -m / l, ny = 1 / l, ux = car.vx - car.w * ry, uy = car.vy + car.w * rx, vn = ux * nx + uy * ny, vt = ux * ny - uy * nx, fn = Math.max(0, deep * 260 - vn * 13), ft = push > 0 ? Math.max(0, top - vt) * 1.7 * push : push < 0 ? -K.clamp((vt + 60) * 2.2, -160, 160) : -vt * .5, fx = nx * fn + ny * ft, fy = ny * fn - nx * ft; ax += fx; ay += fy; t += (rx * fy - ry * fx) / 620; load = Math.max(load, fn); } if (!touch) t -= push * 2.4; car.vx += ax * h; car.vy += ay * h; car.w += t * h; car.w *= 1 - 1.6 * h; car.x += car.vx * h; car.y += car.vy * h; car.a += car.w * h; }
      car.air = !touch; return load;
    },
    /* Walking and jumping on a grid of characters. map: rows of text, solid: set of solid characters. p: {x, y, vx, vy, w, h} with y down. */
    walk(p, solid, T, dt) {
      const box = (x, y) => { for (let i = Math.floor((x - p.w / 2) / T); i <= Math.floor((x + p.w / 2 - .01) / T); i++) for (let j = Math.floor((y - p.h) / T); j <= Math.floor((y - .01) / T); j++) if (solid(i, j, p)) return true; return false; };
      p.hitX = p.hitY = 0; const nx = p.x + p.vx * dt; if (!box(nx, p.y)) p.x = nx; else { p.hitX = Math.sign(p.vx); const s = Math.sign(p.vx); while (!box(p.x + s, p.y) && Math.abs(nx - p.x) > 1) p.x += s; p.vx = 0; }
      const ny = p.y + p.vy * dt; p.on = false; if (!box(p.x, ny)) p.y = ny; else { p.hitY = Math.sign(p.vy); p.fell = p.vy; if (p.vy > 0) { const f = Math.floor(ny / T) * T; if (!box(p.x, f)) p.y = f; p.on = true; } p.vy = 0; }
    }
  };
  /* Top-down racing on a closed track. o: {rivals, laps, width, ground, road, edge, decor(c, x, y, i), racer(c, i, t, me), spots: [{kind, r}],
     hit(me, spot, dt), power(me), step(me, dt), name} */
  K.track = (api, o) => {
    let pts, me, all, spots, race, cam, t, count, done, msg, fx, len;
    const lay = () => {
      const n = 9 + Math.min(4, race), a = K.r(0, 6); pts = []; const rad = [...Array(n)].map(() => K.r(430, 760));
      for (let i = 0; i < n; i++) for (let k = 0; k < 14; k++) { const u = k / 14, q = j => { const m = (i + j + n) % n, g = (i + j) / n * Math.PI * 2 + a; return [Math.cos(g) * rad[m] * 1.25, Math.sin(g) * rad[m]]; }, [A, B, C, D] = [q(-1), q(0), q(1), q(2)], f = m => .5 * (2 * B[m] + (C[m] - A[m]) * u + (2 * A[m] - 5 * B[m] + 4 * C[m] - D[m]) * u * u + (3 * B[m] - A[m] - 3 * C[m] + D[m]) * u * u * u); pts.push([f(0), f(1)]); }
      len = pts.length; const w = o.width; spots = [];
      for (let i = 14; i < len - 6; i += Math.max(5, 12 - race)) { const k = K.pick(o.spots), [x, y] = at(i, K.r(-w * .32, w * .32)); spots.push({ ...k, x, y, i, a: K.r(0, 6) }); }
      all = [...Array(o.rivals + 1)].map((_, i) => { const off = (i % 2 ? -1 : 1) * w * .2, [x, y] = at(len - 3 - i * 2, off); return { x, y, a: dirAt(len - 3 - i * 2), v: 0, p: -3 - i * 2, off, i, top: i ? 205 + race * 11 - i * 9 + K.r(-6, 6) : 0, wait: 0, power: 1, air: 0, mud: 0 }; }); me = all[0]; count = 2.4; done = 0; cam = { x: me.x, y: me.y };
    }, P = i => pts[((Math.round(i) % len) + len) % len], dirAt = i => Math.atan2(P(i + 1)[1] - P(i - 1)[1], P(i + 1)[0] - P(i - 1)[0]), at = (i, off) => { const a = dirAt(i), q = P(i); return [q[0] - Math.sin(a) * off, q[1] + Math.cos(a) * off]; };
    const place = () => 1 + all.filter(r => r !== me && r.p > me.p).length;
    return {
      get S() { return { me, all, pts, race, at, dirAt, P, done, len }; },
      start() { race = 1; t = 0; fx = K.fx(); lay(); }, tap() { if (o.power && !count) o.power(me, fx); }, key(k) { if (k === ' ' && o.power && !count) o.power(me, fx); },
      step(dt) {
        t += dt; fx.step(dt); if (count > 0) { count = Math.max(0, count - dt); return; }
        if (done) { done += dt; if (done > 2) { if (msg.place > 3) { api.over('You came ' + msg.place + 'th. You won ' + (race - 1) + (race === 2 ? ' race.' : ' races.')); done = .1; } else { race++; lay(); } } return; }
        for (const r of all) {
          let k = r.p, b = 1e9; for (let j = -2; j < 5; j++) { const q = P(r.p + j), d = Math.hypot(q[0] - r.x, q[1] - r.y); if (d < b) { b = d; k = r.p + j; } } r.p = k; const off = b > o.width * .5;
          let top = r === me ? 238 + race * 7 : r.top + (r.p < me.p - 12 ? 34 : r.p > me.p + 14 ? -26 : 0), steer = 0;
          if (r === me) { steer = (api.held.has('right') ? 1 : 0) - (api.held.has('left') ? 1 : 0); for (const f of api.fingers.values()) if (f.y > api.H * .3) steer = f.x > api.W / 2 ? 1 : -1; if (api.held.has('down')) top *= .5; }
          else { const g = at(r.p + 4, r.off * (1 + .5 * Math.sin(t + r.i))); steer = K.clamp(K.turn(r.a, Math.atan2(g[1] - r.y, g[0] - r.x)) * 4, -1, 1); }
          if (off && !r.air) top *= .45; if (r.wait > 0) { r.wait -= dt; top *= .4; } r.air = Math.max(0, r.air - dt);
          for (const s of spots) if (!r.air && Math.hypot(s.x - r.x, s.y - r.y) < s.r) top = o.hit(r, s, dt, top, fx) ?? top;
          r.v += (top - r.v) * Math.min(1, dt * (top > r.v ? 1.3 : 4)); r.a += steer * 2.9 * dt * Math.min(1, r.v / 120); r.x += Math.cos(r.a) * r.v * dt; r.y += Math.sin(r.a) * r.v * dt;
        }
        for (const a of all) for (const b of all) if (a.i < b.i) { const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1; if (d < 30) { const k = (30 - d) / 2 / d; a.x -= dx * k; a.y -= dy * k; b.x += dx * k; b.y += dy * k; } }
        if (o.step) o.step(me, dt, fx); const k = Math.min(1, dt * 5); cam.x += (me.x + Math.cos(me.a) * 60 - cam.x) * k; cam.y += (me.y + Math.sin(me.a) * 60 - cam.y) * k;
        if (me.p >= len * o.laps) { const pl = place(); msg = { place: pl }; done = .001; api.add([0, 50, 30, 15][pl] || 5); api.sfx(pl < 4 ? 'win' : 'bad'); }
      },
      draw(c) {
        const W = api.W, H = api.H, z = Math.min(1.05, Math.max(.8, Math.min(W, H) / 620)); c.fillStyle = o.ground; c.fillRect(0, 0, W, H); c.save(); c.translate(W / 2, H / 2); c.scale(z, z); c.translate(-cam.x, -cam.y);
        for (let i = -8; i < 9; i++) for (let j = -7; j < 8; j++) { const gx = Math.round(cam.x / 130) + i, gy = Math.round(cam.y / 130) + j, n = Math.abs(gx * 73 + gy * 151) % 97; const x = gx * 130 + n % 50, y = gy * 130 + n % 37; if (!pts.some(p => Math.abs(p[0] - x) < o.width * .75 && Math.abs(p[1] - y) < o.width * .75)) o.decor(c, x, y, n); }
        const loop = (w, f) => { c.strokeStyle = f; c.lineWidth = w; c.lineJoin = 'round'; c.beginPath(); pts.forEach(p => c.lineTo(p[0], p[1])); c.closePath(); c.stroke(); }; loop(o.width + 16, o.edge); loop(o.width, o.road); c.setLineDash([16, 30]); loop(3, 'rgba(255,255,255,.35)'); c.setLineDash([]);
        const a = dirAt(0), q = P(0); c.save(); c.translate(q[0], q[1]); c.rotate(a); for (let i = 0; i < 10; i++) for (let j = 0; j < 2; j++) { c.fillStyle = (i + j) % 2 ? '#fff' : '#222'; c.fillRect(j * 9, -o.width / 2 + i * o.width / 10, 9, o.width / 10); } c.restore();
        for (const s of spots) if (!s.gone) { c.save(); c.translate(s.x, s.y); c.rotate(s.a); s.draw(c, s, t); c.restore(); }
        for (const r of [...all].reverse()) { if (r.air) K.oval(c, r.x + 8, r.y + 16, 16, 11, 'rgba(0,0,0,.2)'); c.save(); c.translate(r.x, r.y); c.rotate(r.a); const k = 1 + Math.min(.3, r.air * .6); c.scale(k, k); o.racer(c, r.i, t * Math.min(1, r.v / 100), r); c.restore(); }
        fx.draw(c); c.restore(); const U = GML.ui; U.text(c, 'Race ' + race, 16, 28, 19, '#fff', 'left'); U.text(c, 'Lap ' + K.clamp(Math.floor(me.p / len) + 1, 1, o.laps) + ' of ' + o.laps, W / 2, 28, 18, '#fff'); U.text(c, ['1st', '2nd', '3rd', '4th', '5th', '6th'][place() - 1], W - 16, 30, 26, '#fff', 'right');
        if (o.power) K.bar(c, W / 2 - 60, H - 34, 120, me.power, me.power >= 1 ? '#ffd43b' : '#b9b3c9'); if (count) U.text(c, count > .7 ? String(Math.ceil(count / .8)) : 'Go!', W / 2, H * .36, 64, '#fff'); if (done) U.text(c, msg.place < 4 ? ['', 'You won!', 'Second place', 'Third place'][msg.place] : 'Too slow this time', W / 2, H * .36, 34, '#fff');
      }
    };
  };
  return K;
})();
