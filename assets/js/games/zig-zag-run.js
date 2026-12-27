/* Zig Zag Run: a ladybug on a garden wall. Tap to turn. */
GML.register('zig-zag-run', {
  title: 'Zig Zag Run',
  hint: 'Tap or press space to turn. Stay on the wall. Three drops of nectar save you once.',
  create(api) {
    const HW = 38, HH = 22, TALL = 26; // half width, half height and depth of one tile
    let path, on, x, z, ax, speed, gems, end, turns, legs, nectar, fly;
    const key = (a, b) => a + ',' + b;
    const put = (a, b, gem) => { path.push([a, b]); on.add(key(a, b)); if (gem) gems.add(key(a, b)); };
    const grow = () => {
      while (end.x + end.z < x + z + 34) {
        const side = end.x - end.z;
        const goX = side > 2 ? false : side < -2 ? true : !end.goX;
        const room = goX ? 4 - side : 4 + side;
        const least = legs++ < 14 ? 2 : 1; // no quick double turns at the start
        const n = Math.min(room, least + Math.floor(Math.random() * Math.min(4, room)));
        for (let i = 0; i < n; i++) { goX ? end.x++ : end.z++; put(end.x, end.z, Math.random() < .14); }
        end.goX = goX;
      }
    };
    return {
      start() {
        path = []; on = new Set(); gems = new Set(); x = z = 0; ax = true; speed = 1.9; turns = legs = nectar = fly = 0;
        for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) put(a, b);
        end = { x: 1, z: 0, goX: false };
        for (let i = 0; i < 2; i++) put(++end.x, 0);
        end.goX = true; grow();
      },
      tap() { ax = !ax; turns++; api.add(1); api.sfx('flip'); },
      step(dt) {
        speed = Math.min(6.2, 1.9 + turns * .035);
        if (ax) x += speed * dt; else z += speed * dt;
        const m = .16, safe = [[m, m], [m, -m], [-m, m], [-m, -m]].some(([a, b]) => on.has(key(Math.round(x + a), Math.round(z + b))));
        if (fly > 0) { fly -= dt; if (safe && fly < .5) fly = 0; } else if (!safe) {
          if (nectar < 3) { api.sfx('bad'); api.over(); return; }
          nectar -= 3; fly = .9; api.sfx('perfect'); // wings out: glide back to the nearest bit of wall ahead
          const t = path.filter(([a, b]) => a + b > x + z - .5).sort((p, q) => Math.hypot(p[0] - x, p[1] - z) - Math.hypot(q[0] - x, q[1] - z))[0]; x = t[0]; z = t[1]; ax = on.has(key(t[0] + 1, t[1]));
        }
        const here = key(Math.round(x), Math.round(z));
        if (gems.delete(here)) { api.add(2); nectar = Math.min(6, nectar + 1); api.sfx('good'); }
        grow();
        while (path[0][0] + path[0][1] < x + z - 14) on.delete(key(...path.shift()));
      },
      draw(c) {
        const g = c.createLinearGradient(0, 0, 0, api.H);
        g.addColorStop(0, '#ffd9e6'); g.addColorStop(1, '#b6e3a1');
        c.fillStyle = g; c.fillRect(0, 0, api.W, api.H);
        const cam = x + z, P = (a, b) => [api.W / 2 + (a - b) * HW, api.H * .62 - (a + b - cam) * HH];
        c.fillStyle = 'rgba(255,255,255,.16)';
        for (let i = 0; i < 14; i++) { const yy = ((i * 97 + cam * 9) % (api.H + 120)) - 60; c.beginPath(); c.arc((i * 211) % api.W, yy, 12 + i % 4 * 9, 0, 7); c.fill(); }
        const quad = (pts, f) => { c.fillStyle = f; c.beginPath(); pts.forEach(p => c.lineTo(...p)); c.closePath(); c.fill(); };
        for (const [a, b] of [...path].sort((p, q) => q[0] + q[1] - p[0] - p[1])) {
          let [px, py] = P(a, b);
          const gone = cam - 2.5 - a - b;
          if (gone > 0) py += gone * gone * 14; // tiles fall away behind you
          if (py < -40 || py > api.H + 60) continue;
          quad([[px - HW, py], [px, py + HH], [px, py + HH + TALL], [px - HW, py + TALL]], '#b5654a');
          quad([[px, py + HH], [px + HW, py], [px + HW, py + TALL], [px, py + HH + TALL]], '#8f4a37');
          quad([[px, py - HH], [px + HW, py], [px, py + HH], [px - HW, py]], (a + b) % 2 ? '#9fd07a' : '#8cc468');
          if (gems.has(key(a, b))) { for (let i = 0; i < 5; i++) GML.kit.disc(c, px + Math.cos(i * 1.26) * 7, py - 9 + Math.sin(i * 1.26) * 5, 5, '#ff8fb8'); GML.kit.disc(c, px, py - 10, 4.5, '#ffd43b'); }
        }
        const [bx, by] = P(x, z);
        c.fillStyle = 'rgba(27,18,47,.25)'; c.beginPath(); c.ellipse(bx, by + 2, 14, 7, 0, 0, 7); c.fill();
        const K = GML.kit, s = ax ? 1 : -1, up = fly > 0 ? 26 * Math.sin(fly * 3.4) : 0, yy = by - 9 - up; if (fly > 0) { K.oval(c, bx - 15, yy - 10, 15, 6, 'rgba(255,255,255,.8)', .5); K.oval(c, bx + 15, yy - 10, 15, 6, 'rgba(255,255,255,.8)', -.5); }
        K.disc(c, bx + s * 11, yy - 5, 8, '#2a1a2e'); K.disc(c, bx + s * 14, yy - 7, 2.5, '#fff'); K.oval(c, bx, yy, 15, 12, '#e5383b'); K.line(c, [[bx - s * 13, yy + 3], [bx + s * 9, yy - 8]], 2, '#2a1a2e'); for (const [a, b] of [[-6, -5], [2, 3], [-7, 5], [5, -4]]) K.disc(c, bx + a, yy + b, 2.8, '#2a1a2e');
        for (let i = 0; i < 6; i++) K.disc(c, 22 + i * 19, 26, 7, i < nectar ? '#ffb52e' : 'rgba(60,40,60,.18)');
      }
    };
  }
});
