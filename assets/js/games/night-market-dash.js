/* Night Market Dash: a noodle van races down a lantern-lit market street before the soup gets cold. */
GML.register('night-market-dash', {
  title: 'Night Market Dash',
  hint: 'Hold the left or right side, or the arrow keys, to steer. Reach each arch before time runs out.',
  create(api) {
    const K = GML.kit, U = GML.ui; let x, v, z, t, left, gate, things, next, hit, fx, bowls, lean, at;
    const bend = q => Math.sin(q * .006) * 1.4 + Math.sin(q * .0023) * 1.1, D = 5, sky = () => api.H > api.W * 1.3 ? .46 : .36;
    const P = (X, Y, q) => { const F = Math.min(api.W * .9, api.H * 1.15), k = F / (q + D) * .9, c = (bend(z + q) - bend(z)) * q * q * .012; return [api.W / 2 + (X - x * .75 + c * .55) * k, api.H * sky() + (3.1 - Y) * k * .72, k]; };
    return {
      start() { x = 0; v = 14; z = 0; t = 0; left = 30; gate = 320; things = []; next = 40; hit = 0; fx = K.fx(); bowls = 0; lean = 0; at = 1; },
      step(dt) {
        t += dt; left -= dt; fx.step(dt); hit = Math.max(0, hit - dt); let s = (api.held.has('right') ? 1 : 0) - (api.held.has('left') ? 1 : 0); for (const f of api.fingers.values()) s = f.x > api.W / 2 ? 1 : -1;
        lean += (s - lean) * Math.min(1, dt * 9); const top = Math.min(40, 23 + at * 1.6) * (hit > 0 ? .5 : 1) * (Math.abs(x) > 3.3 ? .6 : 1); v += (top - v) * dt * 1.6; z += v * dt;
        x = K.clamp(x + (lean * 6.4 - (bend(z + 12) - bend(z)) * v * .055) * dt, -4, 4);
        while (next < z + 110) { const hard = Math.min(1, at / 9), lanes = K.shuffle([-2.4, 0, 2.4]), n = Math.random() < .25 + hard * .45 ? 2 : 1; for (let i = 0; i < n; i++) things.push({ k: K.pick(['cart', 'stool', 'box']), x: lanes[i] + K.r(-.4, .4), z: next, c: K.int(0, 3), mv: at > 3 && Math.random() < .3 ? K.pick([-1, 1]) : 0 }); if (Math.random() < .7) for (let i = 0; i < 3; i++) things.push({ k: 'bowl', x: lanes[2], z: next + i * 4 }); next += Math.max(13, 24 - at * 1.2); }
        for (const o of things) { if (o.mv) { o.x += o.mv * dt; if (Math.abs(o.x) > 2.8) o.mv *= -1; } const d = o.z - z; if (!o.gone && d < 1.6 && d > -1 && Math.abs(o.x - x) < (o.k === 'bowl' ? 1.1 : 1.25)) { o.gone = true; if (o.k === 'bowl') { bowls++; api.add(3); api.sfx('good'); } else { hit = 1; v *= .45; left -= 1.5; api.sfx('bad'); fx.burst(api.W / 2, api.H * .72, '#ffb84d', 16); } } }
        things = things.filter(o => o.z > z - 3); if (z > gate) { at++; api.add(20); left = Math.min(40, left + Math.max(11, 17 - at * .7)); gate += 330 + at * 12; api.sfx('win'); fx.say(api.W / 2, api.H * .3, 'More time!', '#ffe08a'); }
        if (left <= 0) { api.sfx('bad'); api.over('The soup went cold. You passed ' + (at - 1) + (at === 2 ? ' arch' : ' arches') + ' and picked up ' + bowls + ' bowls.'); }
      },
      draw(c) {
        const W = api.W, H = api.H; K.sky(c, api, '#1a1440', '#6a2c6b'); for (let i = 0; i < 30; i++) K.disc(c, i * 97 % W, i * 53 % (H * .3), 1.2, '#fff'); K.disc(c, W * .8, H * .12, 22, '#ffe9b0');
        c.fillStyle = '#2b1b3f'; c.fillRect(0, H * sky(), W, H); const quad = (a, b, q1, q2, f, y = 0) => K.poly(c, [P(a, y, q1), P(b, y, q1), P(b, y, q2), P(a, y, q2)], f), list = [];
        for (let i = 26; i >= -1; i--) { const s = 4, q = Math.max(-D + 1.2, i * s - z % s), e = i * s - z % s + s, odd = (Math.floor(z / s) + i + 2) % 2; if (e <= q) continue; quad(-3.9, 3.9, q, e, odd ? '#4a3a66' : '#433460'); quad(-4.2, -3.9, q, e, odd ? '#ffb84d' : '#e4572e'); quad(3.9, 4.2, q, e, odd ? '#ffb84d' : '#e4572e'); }
        for (let i = 14; i >= 0; i--) for (const s of [-1, 1]) list.push({ k: 'stall', x: s * 6.6, z: z - z % 8 + i * 8, s, c: (Math.floor(z / 8) + i + (s > 0 ? 2 : 0)) % 4 }); list.push({ k: 'arch', z: gate }); list.push(...things.filter(o => !o.gone));
        const col = ['#e4572e', '#3aa76d', '#f2b632', '#4a8fe0'];
        for (const o of list.sort((a, b) => b.z - a.z)) { const d = o.z - z; if (d < -D + 1.6 || d > 100) continue; const [a, b, k] = P(o.x || 0, 0, d), S = k * .72;
          if (o.k === 'stall') { c.fillStyle = '#5a3a4a'; c.fillRect(a - 2 * k * .8, b - 1.5 * S, 3.2 * k, 1.5 * S); c.fillStyle = '#ffd98a'; c.fillRect(a - 2 * k * .8, b - 3.4 * S, 3.2 * k, 1.9 * S); for (let i = 0; i < 6; i++) { c.fillStyle = i % 2 ? '#fff' : col[o.c]; c.fillRect(a - 1.8 * k + i * .6 * k, b - 4.3 * S, .6 * k, 1.1 * S); } K.oval(c, a - o.s * 1.9 * k, b - 5.1 * S, .42 * k, .5 * S, '#ff5a3c'); K.oval(c, a - o.s * 1.9 * k, b - 5.1 * S, .2 * k, .4 * S, '#ffb36b'); }
          else if (o.k === 'arch') { for (const s of [-4, 4]) { const p = P(s, 0, d); c.fillStyle = '#d9372b'; c.fillRect(p[0] - .25 * k, p[1] - 6 * S, .5 * k, 6 * S); } const p = P(-4.6, 6, d); c.fillStyle = '#d9372b'; c.fillRect(p[0], p[1], 9.2 * k, 1.1 * S); U.text(c, 'NOODLES', a, p[1] + .55 * S, Math.max(4, .8 * k), '#ffe08a'); }
          else if (o.k === 'bowl') { const y = b - .5 * S; K.oval(c, a, y - .1 * S, .5 * k, .14 * S, '#ffe9b0'); c.fillStyle = '#fff'; c.beginPath(); c.arc(a, y - .1 * S, .5 * k, 0, 3.14); c.fill(); K.line(c, [[a, y - .1 * S], [a + .5 * k, y - .9 * S]], Math.max(1, .07 * k), '#c98645'); }
          else if (o.k === 'cart') { U.box(c, a - .9 * k, b - 1.5 * S, 1.8 * k, 1.1 * S, .15 * k, col[o.c]); c.fillStyle = '#fff3d6'; c.fillRect(a - .8 * k, b - 1.75 * S, 1.6 * k, .3 * S); K.disc(c, a - .5 * k, b - .25 * S, .28 * k, '#1d1530'); K.disc(c, a + .5 * k, b - .25 * S, .28 * k, '#1d1530'); for (const i of [-.5, 0, .5]) K.disc(c, a + i * k, b - 1.9 * S, .24 * k, '#ff9d2e'); }
          else if (o.k === 'stool') { K.line(c, [[a - .4 * k, b], [a - .25 * k, b - .9 * S]], .12 * k, '#c98645'); K.line(c, [[a + .4 * k, b], [a + .25 * k, b - .9 * S]], .12 * k, '#c98645'); K.oval(c, a, b - .95 * S, .55 * k, .2 * S, '#e4572e'); }
          else { U.box(c, a - .7 * k, b - 1.2 * S, 1.4 * k, 1.2 * S, 2, '#b07a4a'); K.line(c, [[a - .6 * k, b - 1.1 * S], [a + .6 * k, b - .1 * S]], .09 * k, '#83552f'); } }
        const [a, b, k] = P(x, 0, -.6), S = k * .8; c.save(); c.translate(a, b); c.rotate(lean * .06 + (hit > 0 ? Math.sin(t * 40) * .05 : 0)); K.oval(c, 0, 0, 1.2 * k, .25 * S, 'rgba(0,0,0,.4)'); for (const s of [-1, 1]) U.box(c, s * .8 * k - .2 * k, -.45 * S, .4 * k, .5 * S, 3, '#17102b'); U.box(c, -1.05 * k, -2.2 * S, 2.1 * k, 1.95 * S, .2 * k, '#fff3d6'); U.box(c, -1.05 * k, -1.1 * S, 2.1 * k, .85 * S, .12 * k, '#e4572e'); U.box(c, -.8 * k, -2 * S, 1.6 * k, .7 * S, .1 * k, '#5b4a86'); K.disc(c, -.8 * k, -.7 * S, .14 * k, '#ffd43b'); K.disc(c, .8 * k, -.7 * S, .14 * k, '#ffd43b'); c.fillStyle = '#fff'; c.beginPath(); c.arc(0, -2.75 * S, .7 * k, 0, 3.14); c.fill(); K.oval(c, 0, -2.75 * S, .7 * k, .16 * S, '#ffc45c'); c.restore();
        fx.draw(c); K.bar(c, 16, 16, 150, left / 30, left < 8 ? '#ff2e4d' : '#ffb84d', 'Soup ' + Math.ceil(Math.max(0, left)) + ' s'); U.text(c, 'Next arch ' + Math.max(0, Math.round(gate - z)) + ' m', W - 16, 26, 16, '#fff', 'right');
      }
    };
  }
});
