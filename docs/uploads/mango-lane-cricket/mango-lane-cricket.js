/* Mango Lane Cricket: chase the target in a lane full of mango trees. Lift the ball over the wall for six,
   but never through Auntie's open window: the neighbours count that as out. */
GML.register('mango-lane-cricket', {
  title: 'Mango Lane Cricket',
  hint: 'Tap as the ball reaches the bat. Tap left, middle or right to aim. Tap low to hit along the ground, high to lift it. On a keyboard, left and right aim, space hits low and up lifts.',
  create(api) {
    const K = GML.kit, U = GML.ui, RAD = Math.PI / 180, LANE = 28, WALL = 34, G = 14, BALLS = 12, FROM = 14;
    const RIVALS = ['Banyan Row', 'Tin Roof Gang', 'Pump House', 'Kite Corner', 'Well Street', 'Tailor Lane', 'Clock Yard', 'Rail Side'];
    const SHIRTS = ['#e5505a', '#3f7de0', '#f29a2e', '#8a5bd6', '#2fa58a', '#d94f9a'], SKIN = ['#a86b42', '#8d5533', '#c08552'];
    let t, fx, cam, level, target, need, balls, outs, total, aim, phase, clock, ball, swing, field, windowAt, mango, note, played, log, V;

    // ---------- Camera: x to the side, y up, z away from the batter ----------
    const view = () => { V = { f: Math.min(api.W * .95, api.H * .75), hy: api.H * .33, cx: api.W / 2 }; };
    const px = z => V.f / Math.max(.6, z - cam.z), at = (x, y, z) => { const s = px(z); return [V.cx + (x - cam.x) * s, V.hy + (4.6 - y) * s, s]; };
    const polar = (deg, r) => [Math.sin(deg * RAD) * r, Math.cos(deg * RAD) * r];

    // ---------- Match ----------
    const say = (s, color, time = 1.2) => { note = { s, color, t: time, all: time }; };
    const windows = () => { const k = Math.min(1, (level - 1) / 9); return { perfect: .06 - k * .02, good: .13 - k * .045, weak: .21 - k * .06 }; };
    const newMatch = () => { target = Math.min(45, 9 + level * 3); need = target; balls = BALLS; outs = 0; log = []; windowAt = null; phase = 'intro'; clock = 2; ball = null; swing = 0; setField(); };
    function setField() {
      const n = Math.min(7, 3 + Math.floor(level / 2)), open = K.int(-1, 1), lanes = K.shuffle([-1, 0, 1].filter(l => l !== open)), used = {}, old = field || [];
      const list = [];
      for (let i = 0; i < n; i++) {
        // One side stays empty in the first five matches; after that only its deep half is guarded
        let lane = i < 4 ? lanes[i % 2] : i === 4 ? open : K.pick([-1, 0, 1]); if (level < 6 && lane === open) lane = lanes[i % 2];
        const deep = i === 4 || (used[lane] = (used[lane] || 0) + 1) % 2 === (level % 2 ? 1 : 0), [x, z] = polar(lane * LANE + K.r(-8, 8), deep ? K.r(26, 30) : K.r(15, 19));
        const was = old[i] || { x, z }; list.push({ x: was.x, z: was.z, hx: x, hz: z, shirt: SHIRTS[(level + 1) % SHIRTS.length], skin: SKIN[i % 3], run: 0 });
      }
      field = list;
      if ((BALLS - balls) % 6 === 0) windowAt = level > 1 ? K.int(-1, 1) : null;
      mango = Math.random() < .4 ? K.pick([-1, 0, 1].filter(l => l !== windowAt)) : null;
    }
    function bowl() {
      const k = Math.min(1, (level - 1) / 10), slow = level > 2 && Math.random() < .25, straight = Math.random() < .3 + k * .4;
      const end = straight ? K.r(-.12, .16) : K.r(.35, .75), turn = level > 1 ? K.r(-1, 1) * Math.min(.7, .15 + level * .07) : 0;
      ball = { time: (1.25 - k * .5) * (slow ? 1.35 : 1) * K.r(.96, 1.04), u: 0, x0: .45, mid: end - turn, end, x: .45, y: 2.1, z: FROM, slow, trail: [] };
      phase = 'ball'; clock = 0;
    }
    // Where the delivery is, u going from 0 (let go) to 1 (at the bat)
    const deliver = u => { const b = .66, y = u < b ? 2.1 + .5 * Math.sin(u / b * 3.14) * .6 - 2 * (u / b) * (u / b) : .1 + .75 * Math.sin((u - b) / (1 - b) * 1.35); return { x: u < b ? ball.x0 + (ball.mid - ball.x0) * u / b : ball.mid + (ball.end - ball.mid) * (u - b) / (1 - b), y, z: FROM * (1 - u) + .6 }; };

    function play(lift) {
      if (phase !== 'ball' || swing > 0 || clock < ball.time - .5) return; // too soon to be a real swing
      swing = .42; const err = clock - ball.time, w = windows(), e = Math.abs(err);
      if (e > w.weak) { api.sfx('flip'); if (err < 0) say('Too early', '#fff', .6); return; }
      const how = e <= w.perfect ? 2 : e <= w.good ? 1 : 0, deg = K.clamp(aim * LANE + err / w.good * 9 + K.r(-3, 3), -42, 42);
      const v = lift ? [15, 21.5, 27][how] : [14, 25, 32][how], up = lift ? 40 * RAD : 0;
      Object.assign(ball, { hit: true, how, lift, deg, vx: Math.sin(deg * RAD) * v * Math.cos(up), vz: Math.cos(deg * RAD) * v * Math.cos(up), vy: lift ? v * Math.sin(up) : 1.5, t: 0, bounced: !lift, y: Math.max(.5, ball.y), trail: [] });
      const [x, y] = at(ball.x, ball.y, ball.z); fx.burst(x, y, how === 2 ? '#ffd43b' : '#fff', how === 2 ? 14 : 6); api.sfx(['tap', 'good', 'perfect'][how]);
      say(['Off the edge', 'Good timing', 'Perfect!'][how], ['#ffd9c9', '#fff', '#ffe066'][how], .7); phase = 'hit'; clock = 0;
    }
    function result(runs, words, color) {
      if (phase === 'done') return; const out = runs < 0; balls--; played++;
      if (out) { outs++; api.sfx('bad'); } else { need -= runs; total += runs; if (runs) api.add(runs); if (runs >= 4) api.sfx('win'); else if (runs) api.sfx('good'); }
      log.push(out ? 'W' : runs); say(words, color || (out ? '#ff8f8f' : '#fff'), 1.3); phase = 'done'; clock = 1.35;
    }
    const plural = (n, w) => n + ' ' + w + (n === 1 ? '' : 's');
    function next() {
      if (need <= 0) { const bonus = balls * 2; if (bonus) api.add(bonus); api.sfx('win'); fx.burst(api.W / 2, api.H * .4, '#ffd43b', 30, 260); say('You won!' + (bonus ? ' +' + bonus + ' for balls left' : ''), '#ffe066', 2); phase = 'won'; clock = 2.1; return; }
      if (outs >= 3 || balls <= 0) return api.over((outs >= 3 ? 'Three out. ' : 'No balls left. ') + 'You needed ' + plural(need, 'more run') + ' to beat ' + RIVALS[(level - 1) % RIVALS.length] + '. ' + plural(level - 1, 'match').replace('matchs', 'matches') + ' won.');
      setField(); ball = null; swing = 0; phase = 'wait'; clock = .9;
    }

    // ---------- The ball after a hit ----------
    function fly(dt) {
      ball.t += dt; const b = ball;
      if (b.goal) { // the last bit of a six, on its way to whatever it will strike
        b.k = Math.min(1, b.k + dt * 3.2); for (const a of ['x', 'y', 'z']) b[a] = b.from[a] + (b.goal[a] - b.from[a]) * b.k;
        if (b.k >= 1) { const [x, y] = at(b.x, b.y, b.z); fx.burst(x, y, b.kind === 'window' ? '#cfefff' : '#ffb52e', 24, 200); if (b.kind === 'window') result(-1, 'Auntie\'s window! Out'); else result(10, 'Mango six! 10 runs', '#ffe066'); }
        return;
      }
      b.x += b.vx * dt; b.z += b.vz * dt; b.y += b.vy * dt; b.vy -= G * dt;
      if (b.y < .14) { b.y = .14; if (b.vy < -2.5) { b.vy *= -.42; b.vx *= .82; b.vz *= .82; } else b.vy = 0; b.bounced = true; }
      const v = Math.hypot(b.vx, b.vz); if (b.y < .3) { const k = Math.max(0, v - 5.5 * dt) / (v || 1); b.vx *= k; b.vz *= k; }
      const r = Math.hypot(b.x, b.z);
      if (r > WALL) {
        if (b.bounced) { fx.burst(...at(b.x, .4, b.z).slice(0, 2), '#fff', 12); return result(4, 'Four!', '#ffe066'); }
        const deg = Math.atan2(b.x, b.z) / RAD, lane = K.clamp(Math.round(deg / LANE), -1, 1), near = Math.abs(deg - lane * LANE) < 9;
        if (near && (lane === windowAt || lane === mango)) { const win = lane === windowAt, [x, z] = polar(lane * LANE, win ? 36.8 : 38); b.kind = win ? 'window' : 'mango'; b.from = { x: b.x, y: b.y, z: b.z }; b.goal = { x: win ? x : x + (lane > 0 ? -2.6 : 2.6), y: win ? 4.9 : 9.6, z }; b.k = 0; return; }
        return result(6, 'Six!', '#ffe066');
      }
      // Fielders run to where the ball will pass them
      const pace = 4.6 + Math.min(2, level * .15); let got = null;
      for (const f of field) {
        let gx = b.x, gz = b.z; if (v > 1) { const k = K.clamp(((f.x - b.x) * b.vx + (f.z - b.z) * b.vz) / (v * v), 0, b.bounced ? 2 : Math.max(.05, (b.vy + Math.sqrt(b.vy * b.vy + 2 * G * b.y)) / G)); gx += b.vx * k; gz += b.vz * k; }
        if (Math.hypot(gx, gz) > WALL - .5) { const k = (WALL - .5) / Math.hypot(gx, gz); gx *= k; gz *= k; }
        const dx = gx - f.x, dz = gz - f.z, d = Math.hypot(dx, dz); if (b.t > .3 && d > .2) { const m = Math.min(d, pace * dt); f.x += dx / d * m; f.z += dz / d * m; f.run += dt; }
        if (b.t > .15 && b.y < 2.3 && Math.hypot(f.x - b.x, f.z - b.z) < 1.1) got = f;
      }
      if (got) { b.held = got; if (!b.bounced) return result(-1, 'Caught!'); const runs = Math.min(3, Math.floor(b.t / 1.05)); return result(runs, runs ? plural(runs, 'run') : 'Fielded, no run'); }
      if (b.t > 6) result(3, '3 runs');
    }

    // ---------- Drawing ----------
    function person(c, x, y, s, o) { // feet at (x, y), s = pixels for one metre
      const w = o.run ? Math.sin(o.run * 13) * .3 : .1, L = (a, b, k, f) => K.line(c, [[x + a[0] * s, y - a[1] * s], [x + b[0] * s, y - b[1] * s]], k * s, f);
      K.oval(c, x, y, .5 * s, .14 * s, 'rgba(40,30,20,.25)'); L([-.1, .75], [-.12 - w, .05], .2, o.pants || '#3c4468'); L([.1, .75], [.12 + w, .05], .2, o.pants || '#3c4468');
      L([-.24, 1.2], o.armL || [-.42, .8], .13, o.skin); L([.24, 1.2], o.armR || [.42, .8], .13, o.skin); U.box(c, x - .27 * s, y - 1.34 * s, .54 * s, .68 * s, .14 * s, o.shirt);
      K.disc(c, x, y - 1.56 * s, .24 * s, o.skin); c.fillStyle = o.cap || '#2a1c1c'; c.beginPath(); c.arc(x, y - 1.6 * s, .26 * s, o.back ? 2.7 : 3.14, o.back ? 6.72 : 6.29); c.fill();
      if (!o.back && s > 12) { K.disc(c, x - .09 * s, y - 1.52 * s, .03 * s, '#22161a'); K.disc(c, x + .09 * s, y - 1.52 * s, .03 * s, '#22161a'); }
    }
    function tree(c, deg, r, h, big) { const [x, z] = polar(deg, r), [a, b, s] = at(x, 0, z); K.line(c, [[a, b], [a + .3 * s, b - h * .7 * s]], .7 * s, '#7a4b33'); for (const [i, j, q] of [[-1.5, .8, 1.9], [1.6, .84, 1.9], [0, 1.02, 2.2], [-.4, .7, 1.7]]) K.disc(c, a + i * s * big, b - h * j * s, q * s * big, j > .9 ? '#4f9b4c' : '#3f8745'); for (let i = 0; i < 5; i++) K.oval(c, a + Math.sin(i * 2.4 + deg) * 2 * s * big, b - (h * .75 + Math.cos(i * 1.9) * .9) * s, .16 * s, .22 * s, '#ffb52e'); }
    function house(c, deg, i, lane) {
      const [x, z] = polar(deg, 37), [a, b, s] = at(x, 0, z), w = 9.5 * s, h = 7.2 * s; U.box(c, a - w / 2, b - h, w, h, 2, ['#f2b880', '#e79a8b', '#9fd0c8', '#f4d58a', '#c9b3e6'][i % 5]); K.poly(c, [[a - w * .56, b - h], [a - w * .42, b - h - 1.7 * s], [a + w * .42, b - h - 1.7 * s], [a + w * .56, b - h]], ['#b8543f', '#7a4b7e', '#a84a4a'][i % 3]);
      for (const q of [-3, 0, 3]) { const live = q === 0 && lane === windowAt && lane != null, W = live ? 2.5 : 1.7, H = live ? 2.5 : 1.8, y = b - 4.9 * s; U.box(c, a + (q - W / 2 - .2) * s, y - (H / 2 + .2) * s, (W + .4) * s, (H + .4) * s, 2, '#fff6e2'); U.box(c, a + (q - W / 2) * s, y - H / 2 * s, W * s, H * s, 1, live ? '#ffe27a' : '#6b87a8');
        if (live) { K.disc(c, a, y + .5 * s, .85 * s, '#c2417c'); K.disc(c, a, y - .35 * s, .5 * s, '#a86b42'); K.disc(c, a, y - .85 * s, .28 * s, '#4a3a44'); const bob = Math.sin(t * 5) * .12; U.box(c, a - 1.05 * s, y - (4.1 + bob) * s, 2.1 * s, 2.1 * s, .5 * s, '#d8323f'); U.text(c, '!', a, y - (3 + bob) * s, 2 * s, '#fff'); } }
    }
    function bunch(c, lane) { const [x, z] = polar(lane * LANE, 38), [a, b, s] = at(x + (lane > 0 ? -2.6 : 2.6), 9.6, z), sway = Math.sin(t * 3) * .2; K.disc(c, a, b, 2 * s, 'rgba(255,240,150,.45)'); K.line(c, [[a, b - 2 * s], [a + sway * s, b]], .15 * s, '#4d6b33'); for (const [i, j] of [[-.6, 0], [.6, .1], [0, .75]]) { K.oval(c, a + (i + sway) * s, b + j * s, .6 * s, .78 * s, '#ff9d1e', .2); K.oval(c, a + (i + sway - .15) * s, b + (j - .2) * s, .2 * s, .3 * s, '#ffd76a', .2); } }
    const drawBall = (c, x, y, z) => { const g = at(x, 0, z), p = at(x, y, z), r = Math.max(3.6, .13 * p[2]); if (z < WALL + 1) K.oval(c, g[0], g[1], r * 1.1, r * .4, 'rgba(40,30,20,.35)'); K.disc(c, p[0], p[1], r + 1.4, 'rgba(255,255,255,.75)'); K.disc(c, p[0], p[1], r, '#d8323f'); K.line(c, [[p[0] - r * .5, p[1] - r * .6], [p[0] + r * .5, p[1] + r * .6]], Math.max(1, r * .16), '#fff'); };
    function stumps(c, z, broken) { const [a, b, s] = at(0, 0, z); for (const i of [-1, 0, 1]) K.line(c, [[a + i * .15 * s, b], [a + (i * .15 + (broken ? i * .35 + .1 : 0)) * s, b - (broken ? .72 : .95) * s]], .07 * s, '#f7e3b0'); if (!broken) K.line(c, [[a - .18 * s, b - .97 * s], [a + .18 * s, b - .97 * s]], .06 * s, '#b8733a'); }
    function batter(c) {
      const [a, b, s] = at(-.62, 0, .35), k = swing > 0 ? 1 - swing / .42 : 0, q = swing > 0 ? Math.sin(Math.min(1, k * 1.7) * 1.57) : 0, lift = phase === 'ball' ? Math.min(1, clock / ball.time) : 0;
      const ang = swing > 0 ? 1.9 - q * 3.9 : phase === 'hit' ? -2 : 2.75 - lift * .55 + Math.sin(t * 6) * .04, hx = .42 + q * .1, hy = 1.02 + q * .15; // hands, then the bat from there
      person(c, a, b, s, { shirt: '#ffd43b', pants: '#f4f1e6', skin: '#a86b42', cap: '#2456b8', back: true, armL: [hx, hy], armR: [hx, hy] });
      c.save(); c.translate(a + hx * s, b - hy * s); c.rotate(swing > 0 || phase === 'hit' ? ang : -ang + 6.283); K.line(c, [[0, 0], [0, .3 * s]], .07 * s, '#40304a'); U.box(c, -.09 * s, .28 * s, .19 * s, .68 * s, .06 * s, '#e0ae6a'); U.box(c, -.09 * s, .28 * s, .06 * s, .68 * s, .03 * s, '#f2cd94'); c.restore();
      U.text(c, '7', a, b - 1 * s, .42 * s, '#2456b8');
    }
    function bowler(c) { const k = phase === 'wait' || phase === 'intro' ? 0 : phase === 'run' ? 1 - clock / .9 : 1, x = .9 - k * .3, z = FROM + 5 * (1 - k), [a, b, s] = at(x, 0, z), arm = phase === 'run' ? k * 9 : 2.6; person(c, a, b, s * 1.25, { shirt: SHIRTS[(level + 1) % SHIRTS.length], skin: SKIN[1], run: phase === 'run' ? t : 0, armR: [.24 + Math.sin(arm) * .55, 1.2 - Math.cos(arm) * .55] }); if (phase === 'run') K.disc(c, a + (.24 + Math.sin(arm) * .6) * s * 1.25, b - (1.2 - Math.cos(arm) * .6) * s * 1.25, .1 * s * 1.25, '#d8323f'); }
    function hud(c) {
      const W = api.W, w = Math.min(W - 16, 400), x = (W - w) / 2; U.box(c, x, 8, w, 58, 13, 'rgba(38,26,48,.82)');
      U.text(c, need > 0 ? 'Need ' + need : 'Won!', x + 14, 28, 22, '#ffe066', 'left'); U.text(c, 'from ' + plural(balls, 'ball'), x + 14, 51, 14, '#fff', 'left');
      U.text(c, 'Match ' + level, x + w - 14, 27, 15, '#fff', 'right'); for (let i = 0; i < 3; i++) { const q = x + w - 20 - i * 17, gone = i >= 3 - outs; for (const j of [-4, 0, 4]) K.line(c, [[q + j, 57], [q + j + (gone ? j * .5 : 0), gone ? 50 : 43]], 2.2, gone ? '#8a7690' : '#f7e3b0'); }
      log.slice(-5).forEach((v, i, l) => { const q = x + w / 2 + 8 + (i - (l.length - 1) / 2) * 23; K.disc(c, q, 37, 10, v === 'W' ? '#d8323f' : v >= 4 ? '#2f9e6e' : 'rgba(255,255,255,.2)'); U.text(c, String(v), q, 38, 12, '#fff'); });
    }
    function lanes(c) { // the side you are aiming at, painted on the grass
      if (phase === 'hit' || phase === 'done' || phase === 'won') return; const p = [polar(aim * LANE - 2, 3), polar(aim * LANE - 9, WALL - 1), polar(aim * LANE + 9, WALL - 1), polar(aim * LANE + 2, 3)].map(q => at(q[0], 0, q[1]).slice(0, 2)); K.poly(c, p, 'rgba(255,255,255,.2)');
    }

    return {
      noSwipe: true, get S() { return { phase, clock, ball, field, aim, level, need, balls, outs, windowAt, mango, played, w: windows(), LANE }; },
      start() { t = 0; fx = K.fx(); cam = { x: 0, z: -7 }; level = 1; total = 0; played = 0; aim = 0; field = null; note = null; balls = BALLS; view(); newMatch(); },
      tap(x, y) { aim = x < api.W * .38 ? -1 : x > api.W * .62 ? 1 : 0; play(y < api.H * .5); },
      dir() {}, key(k) { if (k === 'ArrowLeft' || k === 'a') aim = Math.max(-1, aim - 1); if (k === 'ArrowRight' || k === 'd') aim = Math.min(1, aim + 1); if (k === ' ' || k === 'ArrowDown' || k === 's') play(false); if (k === 'ArrowUp' || k === 'w') play(true); },
      step(dt) {
        t += dt; fx.step(dt); if (note && (note.t -= dt) <= 0) note = null; if (swing > 0) swing = Math.max(0, swing - dt);
        const far = (phase === 'hit' || (phase === 'done' && ball && ball.hit)) && ball, gx = far ? ball.x * .55 : 0, gz = far ? K.clamp(ball.z * .45 - 7, -7, 7) : -7, k = Math.min(1, dt * 3.5); cam.x += (gx - cam.x) * k; cam.z += (gz - cam.z) * k;
        if (phase !== 'hit' && phase !== 'done') for (const f of field) { const dx = f.hx - f.x, dz = f.hz - f.z, d = Math.hypot(dx, dz); if (d > .15) { const m = Math.min(d, 13 * dt); f.x += dx / d * m; f.z += dz / d * m; f.run += dt; } else f.run = 0; }
        if (phase === 'ball') {
          clock += dt; ball.u = clock / ball.time; if (ball.u <= 1) Object.assign(ball, deliver(ball.u)); else { ball.z = .6 - (ball.u - 1) * FROM; ball.x = ball.end; }
          if (api.demo && clock >= ball.time - .02 && !swing) { aim = K.int(-1, 1); play(Math.random() < .5); }
          if (phase === 'ball' && clock > ball.time + windows().weak + .02) { const bowled = Math.abs(ball.end) < .24; if (bowled) { ball.bowled = true; const p = at(0, .8, -.4); fx.burst(p[0], p[1], '#f7e3b0', 14); } result(bowled ? -1 : 0, bowled ? 'Bowled!' : 'Missed it'); }
          return;
        }
        if (phase === 'hit') return fly(dt);
        clock -= dt; if (clock > 0) return;
        if (phase === 'intro' || phase === 'wait') { phase = 'run'; clock = .9; } else if (phase === 'run') bowl(); else if (phase === 'done') next(); else if (phase === 'won') { level++; newMatch(); }
      },
      draw(c) {
        view(); const W = api.W, H = api.H; K.sky(c, api, '#ff9f6b', '#ffe6b0'); const sun = at(9, 17, 60); K.disc(c, sun[0], sun[1], 30, '#fff3c9');
        // Behind the wall
        for (const d of [-72, -28, 28, 72, 0]) tree(c, d + (d ? 0 : 4), 41, 11, 1.7); [-66, -47, 47, 66].forEach((d, i) => house(c, d, i + 3, null)); [-1, 1, 0].forEach(l => house(c, l * LANE, l + 1, l)); if (mango != null) bunch(c, mango); for (const d of [-57, -38, -14, 14, 38, 57]) tree(c, d, 35.6, 5.4, .8);
        // Ground and wall
        const edge = []; for (let d = -84; d <= 84; d += 4) { const [x, z] = polar(d, WALL + .6); edge.push([x, z]); } const low = edge.map(e => at(e[0], 0, e[1])), up = edge.map(e => at(e[0], 1.3, e[1])); c.fillStyle = '#8fc067'; c.beginPath(); c.moveTo(-9999, H + 9); for (const p of low) c.lineTo(p[0], p[1]); c.lineTo(9999, H + 9); c.fill();
        for (let r = 14; r < WALL; r += 8) { const a = [], b = []; for (let d = -84; d <= 84; d += 6) { const p = polar(d, r), q = polar(d, r + 4); a.push(at(p[0], 0, p[1]).slice(0, 2)); b.unshift(at(q[0], 0, q[1]).slice(0, 2)); } K.poly(c, [...a, ...b], 'rgba(255,255,255,.09)'); }
        K.poly(c, [...low.map(p => [p[0], p[1]]), ...up.map(p => [p[0], p[1]]).reverse()], '#c9785a'); K.line(c, up.map(p => [p[0], p[1]]), 3, '#f0b691'); lanes(c);
        const strip = (a, b, w, f) => K.poly(c, [at(-w, 0, a), at(-w, 0, b), at(w, 0, b), at(w, 0, a)].map(p => p.slice(0, 2)), f); const front = Math.max(-3.5, cam.z + 1.2); strip(front, FROM + 1.5, 1.5, '#dcb27c'); if (front < 1.3) { strip(1.25, 1.35, 1.5, '#fff'); } strip(FROM - 1.4, FROM - 1.3, 1.5, '#fff');
        // People, far to near
        const all = field.map(f => ({ z: f.z, f() { const [x, y, s] = at(f.x, 0, f.z), up = ball && ball.held === f; person(c, x, y, s * 1.45, { ...f, armL: up ? [-.3, 1.75] : null, armR: up ? [.3, 1.75] : null }); } })); all.push({ z: FROM, f: () => bowler(c) }, { z: FROM - .2, f: () => stumps(c, FROM) });
        if (ball && phase !== 'intro' && !ball.held) all.push({ z: ball.z, f() { if (ball.hit) { ball.trail.push([ball.x, ball.y, ball.z]); if (ball.trail.length > 16) ball.trail.shift(); ball.trail.forEach((q, i) => { const p = at(...q); K.disc(c, p[0], p[1], 1 + i * .2, 'rgba(255,255,255,' + i / 30 + ')'); }); } if (ball.z > cam.z + 1) drawBall(c, ball.x, ball.y, ball.z); } });
        if (cam.z < -1) all.push({ z: .35, f: () => batter(c) }); if (cam.z < -2) all.push({ z: -.4, f: () => stumps(c, -.4, ball && ball.bowled) }); all.sort((a, b) => b.z - a.z).forEach(a => a.f());
        // A closing ring shows when to swing. It fades out over the first three matches.
        if (phase === 'ball' && level < 4 && ball.u < 1.05) { const p = at(ball.end, .75, .6), left = Math.max(0, ball.time - clock); c.globalAlpha = [1, .7, .4][level - 1]; c.lineWidth = 4; c.strokeStyle = left < windows().good ? '#7dff9a' : '#fff'; c.beginPath(); c.arc(p[0], p[1], 15 + left * 95, 0, 7); c.stroke(); c.lineWidth = 2; c.beginPath(); c.arc(p[0], p[1], 15, 0, 7); c.stroke(); c.globalAlpha = 1; }
        fx.draw(c); hud(c);
        const tip = (s, y, size, f) => { c.font = '400 ' + size + 'px "Lilita One", sans-serif'; const w = Math.min(W - 12, c.measureText(s).width + 28); U.box(c, W / 2 - w / 2, y - size, w, size * 2, size * .7, 'rgba(38,26,48,.72)'); U.text(c, s, W / 2, y + 1, size, f); };
        if (level === 1 && played < 3 && ['wait', 'run', 'ball'].includes(phase)) { c.setLineDash([8, 10]); K.line(c, [[14, H * .5], [W - 14, H * .5]], 2, 'rgba(255,255,255,.6)'); c.setLineDash([]); tip(api.touch ? 'Tap up here to lift it' : 'Click up here, or press up, to lift it', 86, 13, '#fff'); tip(api.touch ? 'Tap down here to hit low' : 'Click down here, or press space, to hit low', H - 24, 13, '#fff'); }
        if (phase === 'intro') { tip('Beat ' + RIVALS[(level - 1) % RIVALS.length] + ': ' + target + ' runs', 92, 19, '#ffe066'); if (level === 1) tip('Aim for the side with no fielders', 126, 14, '#fff'); if (level === 2) tip('Don\'t hit Auntie\'s window with a six', 126, 14, '#fff'); }
        else if (phase === 'wait' && mango != null) tip('Lift it into the mangoes for 10', level === 1 && played < 3 ? 118 : 88, 14, '#ffd76a'); if (note) { c.globalAlpha = Math.min(1, note.t * 4); tip(note.s, H * .41 - Math.min(1, note.all - note.t) * 10, note.s.length > 18 ? 20 : 30, note.color); c.globalAlpha = 1; }
      }
    };
  }
});
