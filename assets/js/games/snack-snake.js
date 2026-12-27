/* Snack Snake: the classic. Eat, grow, don't bite yourself. */
GML.register('snack-snake', {
  title: 'Snack Snake',
  hint: 'Swipe or use the arrow keys to steer.',
  create(api) {
    const S = 24;
    let COLS = 15, ROWS = 23; // set at the start of each game to fill the screen
    const D = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
    let body, dir, queue, food, clock, grow;
    const mid = ([x, y]) => [x * S + S / 2, y * S + S / 2];
    const feed = () => {
      const open = [];
      for (let x = 0; x < COLS; x++) for (let y = 0; y < ROWS; y++) if (!body.some(b => b[0] === x && b[1] === y)) open.push([x, y]);
      food = open[Math.floor(Math.random() * open.length)] || null;
    };
    return {
      start() {
        COLS = Math.floor(api.W / S); ROWS = Math.floor(api.H / S);
        const m = Math.floor(ROWS / 2);
        body = [[7, m], [6, m], [5, m], [4, m]]; dir = D.right; queue = []; clock = 0; grow = 0; feed(); },
      dir(name) {
        const d = D[name], prev = queue[queue.length - 1] || dir;
        if (queue.length < 3 && d[0] !== -prev[0] && d[1] !== -prev[1]) queue.push(d);
      },
      step(dt) {
        clock += dt;
        const beat = Math.max(.075, .225 - body.length * .0035);
        if (clock < beat) return;
        clock -= beat;
        dir = queue.shift() || dir;
        const head = [body[0][0] + dir[0], body[0][1] + dir[1]];
        const tail = grow ? body : body.slice(0, -1);
        if (head[0] < 0 || head[1] < 0 || head[0] >= COLS || head[1] >= ROWS || tail.some(b => b[0] === head[0] && b[1] === head[1])) { api.sfx('bad'); api.over(); return; }
        body.unshift(head);
        if (grow) grow--; else body.pop();
        if (food && head[0] === food[0] && head[1] === food[1]) { grow++; api.add(1); api.sfx('good'); feed(); }
      },
      draw(c) {
        const k = Math.min(api.W / (COLS * S), api.H / (ROWS * S));
        c.fillStyle = '#5fb550'; c.fillRect(0, 0, api.W, api.H);
        c.save(); c.translate((api.W - COLS * S * k) / 2, (api.H - ROWS * S * k) / 2); c.scale(k, k);
        c.fillStyle = '#9be28a'; c.fillRect(0, 0, COLS * S, ROWS * S);
        c.fillStyle = '#8bd87a';
        for (let x = 0; x < COLS; x++) for (let y = 0; y < ROWS; y++) if ((x + y) % 2) c.fillRect(x * S, y * S, S, S);
        if (food) {
          const [x, y] = mid(food);
          c.fillStyle = 'rgba(20,70,30,.25)'; c.beginPath(); c.ellipse(x + 2, y + 10, 10, 4, 0, 0, 7); c.fill();
          c.fillStyle = '#ff3d5e'; c.beginPath(); c.arc(x - 4, y + 1, 8, 0, 7); c.arc(x + 4, y + 1, 8, 0, 7); c.fill();
          c.fillStyle = '#ffb3c0'; c.beginPath(); c.arc(x - 6, y - 2, 2.5, 0, 7); c.fill();
          c.strokeStyle = '#6b3b12'; c.lineWidth = 3; c.beginPath(); c.moveTo(x, y - 5); c.lineTo(x + 2, y - 12); c.stroke();
        }
        const line = (w, color, dy) => {
          c.strokeStyle = color; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.beginPath();
          body.forEach((b, i) => { const [x, y] = mid(b); i ? c.lineTo(x, y + dy) : c.moveTo(x, y + dy); }); c.stroke();
        };
        line(19, 'rgba(20,70,30,.28)', 4); line(19, '#2457f5', 0); line(6, '#6f97ff', -3);
        const [hx, hy] = mid(body[0]), [dx, dy] = dir;
        c.fillStyle = '#2457f5'; c.beginPath(); c.arc(hx, hy, 13, 0, 7); c.fill();
        for (const s of [-1, 1]) {
          const ex = hx + dx * 4 - dy * 6 * s, ey = hy + dy * 4 + dx * 6 * s;
          c.fillStyle = '#fff'; c.beginPath(); c.arc(ex, ey, 5, 0, 7); c.fill();
          c.fillStyle = '#14163d'; c.beginPath(); c.arc(ex + dx * 1.6, ey + dy * 1.6, 2.6, 0, 7); c.fill();
        }
        c.restore();
      }
    };
  }
});
