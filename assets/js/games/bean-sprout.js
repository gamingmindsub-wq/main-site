/* Bean Sprout: you grow the way you walk. Every step uses a bit of stem, and the stem stays behind as a wall. Reach the sun.
   Forty gardens, each one checked so it can be finished with all three golden seeds. */
GML.register('bean-sprout', {
  title: 'Bean Sprout',
  hint: 'Drag the sprout, swipe or use the arrows to grow. Drink water for more stem, find the golden seeds and reach the sun.',
  create(api) {
    // ---------- Shared tools: colours, shapes, text, particles, goals, choice cards ----------
    const K = GML.kit, TAU = Math.PI * 2, clamp = K.clamp, lerp = (a, b, k) => a + (b - a) * k;
    const tone = (hex, k) => { const n = parseInt(hex.slice(1), 16), to = k > 0 ? 255 : 0, m = Math.abs(k); return 'rgb(' + [n >> 16, n >> 8 & 255, n & 255].map(v => Math.round(v + (to - v) * m)).join(',') + ')'; };
    const grad = (c, x0, y0, x1, y1, ...cols) => { const g = c.createLinearGradient(x0, y0, x1, y1); cols.forEach((q, i) => g.addColorStop(i / (cols.length - 1), q)); return g; };
    const glow = (c, x, y, r, col, a = 1) => { const g = c.createRadialGradient(x, y, 0, x, y, r), n = parseInt(col.slice(1), 16), s = (n >> 16) + ',' + (n >> 8 & 255) + ',' + (n & 255); g.addColorStop(0, 'rgba(' + s + ',' + a + ')'); g.addColorStop(1, 'rgba(' + s + ',0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); };
    const rounded = (c, x, y, w, h, r) => { r = Math.max(0, Math.min(r, w / 2, h / 2)); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
    const box = (c, x, y, w, h, r, fill) => { rounded(c, x, y, w, h, r); c.fillStyle = fill; c.fill(); };
    const disc = (c, x, y, r, fill) => { c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU); c.fillStyle = fill; c.fill(); };
    const oval = (c, x, y, a, b, fill, turn = 0) => { c.beginPath(); c.ellipse(x, y, Math.max(0, a), Math.max(0, b), turn, 0, TAU); c.fillStyle = fill; c.fill(); };
    const poly = (c, pts, fill) => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.closePath(); c.fillStyle = fill; c.fill(); };
    const line = (c, pts, w, col) => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; c.strokeStyle = col; c.stroke(); };
    const orb = (c, x, y, r, col) => { const g = c.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r); g.addColorStop(0, tone(col, .55)); g.addColorStop(.5, col); g.addColorStop(1, tone(col, -.25)); disc(c, x, y, r, g); };
    const star = (c, x, y, r, col, turn = 0) => poly(c, [...Array(10)].map((_, i) => { const a = i * Math.PI / 5 - Math.PI / 2 + turn, q = i % 2 ? r * .46 : r; return [x + Math.cos(a) * q, y + Math.sin(a) * q]; }), col);
    const slab = (c, x, y, w, h, r, col, deep = 4) => { box(c, x, y + deep, w, h, r, tone(col, -.35)); box(c, x, y, w, h, r, grad(c, x, y, x, y + h, tone(col, .22), col)); box(c, x + r * .5, y + 3, w - r, Math.min(h * .3, 13), 7, 'rgba(255,255,255,.2)'); };
    const txt = (c, s, x, y, size, col = '#fff', align = 'center', edge = null, max = 0) => {
      const font = q => '400 ' + q + 'px "Lilita One", "Arial Rounded MT Bold", sans-serif'; c.font = font(size);
      if (max) { const w = c.measureText(s).width; if (w > max) { size *= max / w; c.font = font(size); } }
      c.textAlign = align; c.textBaseline = 'middle'; if (edge) { c.lineJoin = 'round'; c.lineWidth = size * .24; c.strokeStyle = edge; c.strokeText(s, x, y + size * .05); } c.fillStyle = col; c.fillText(s, x, y);
    };
    const inside = (b, x, y) => x >= b.x && y >= b.y && x <= b.x + b.w && y <= b.y + b.h;
    const button = (c, b, label, col, ink = '#fff', size = 17) => { slab(c, b.x, b.y, b.w, b.h, 13, col); txt(c, label, b.x + b.w / 2, b.y + b.h / 2 + 1, size, ink, 'center', null, b.w - 12); };
    const FX = {
      p: [], words: [], big: null, news: [], shake: 0, spot: () => [api.W / 2, 118, Math.min(api.W - 24, 340)],
      reset() { this.p = []; this.words = []; this.big = null; this.news = []; this.shake = 0; },
      burst(x, y, col, n = 14, v = 170) { for (let i = 0; i < n; i++) { const a = K.r(0, TAU), s = v * K.r(.3, 1); this.p.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - v * .3, g: 380, r: K.r(2, 5.5), t: 0, all: K.r(.35, .75), col, k: 0 }); } },
      confetti(x, y, n = 44, v = 330) { for (let i = 0; i < n; i++) { const a = K.r(-2.8, -.34), s = v * K.r(.4, 1.1); this.p.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, g: 330, r: K.r(4, 8), t: 0, all: K.r(1, 1.9), col: K.pick(['#ffd43b', '#ff6b8b', '#4dabf7', '#69db7c', '#b197fc', '#ffffff']), k: 1, a: K.r(0, 6), s: K.r(-9, 9) }); } },
      ring(x, y, col, r = 60) { this.p.push({ x, y, vx: 0, vy: 0, g: 0, r, t: 0, all: .45, col, k: 2 }); },
      say(x, y, s, col = '#fff', size = 22) { this.words.push({ x, y, s, col, size, t: 0 }); },
      shout(s, col = '#ffe066', time = 1.1) { this.big = { s, col, t: 0, all: time }; },
      tell(s) { this.news.push({ s, t: 0 }); },
      step(dt) {
        for (const p of this.p) { p.t += dt; p.vy += p.g * dt; if (p.k === 1) { p.vx *= 1 - dt * 1.4; p.vy *= 1 - dt * 1.4; p.a += p.s * dt; } p.x += p.vx * dt; p.y += p.vy * dt; }
        this.p = this.p.filter(p => p.t < p.all); if (this.p.length > 320) this.p.splice(0, this.p.length - 320);
        for (const w of this.words) w.t += dt; this.words = this.words.filter(w => w.t < 1.1); this.shake = Math.max(0, this.shake - dt * 26);
        if (this.big && (this.big.t += dt) > this.big.all) this.big = null; if (this.news[0] && (this.news[0].t += dt) > 2.4) this.news.shift();
      },
      jolt(c, t) { if (this.shake > 0) c.translate(Math.sin(t * 71) * this.shake, Math.cos(t * 83) * this.shake * .7); },
      draw(c) {
        for (const p of this.p) {
          const k = p.t / p.all; c.globalAlpha = 1 - k * k;
          if (p.k === 2) { c.beginPath(); c.arc(p.x, p.y, p.r * (1 - (1 - k) * (1 - k)), 0, TAU); c.lineWidth = 7 * (1 - k); c.strokeStyle = p.col; c.stroke(); }
          else if (p.k === 1) { c.save(); c.translate(p.x, p.y); c.rotate(p.a); c.scale(1, Math.cos(p.a * 2)); c.fillStyle = p.col; c.fillRect(-p.r / 2, -p.r / 2, p.r, p.r * 1.5); c.restore(); }
          else disc(c, p.x, p.y, p.r * (1 - k * .6), p.col);
        }
        for (const w of this.words) { c.globalAlpha = Math.min(1, (1.1 - w.t) * 3); const k = Math.min(1, w.t * 7); txt(c, w.s, clamp(w.x, 60, api.W - 60), w.y - w.t * 42, w.size * (k + Math.sin(k * 3.14) * .35), w.col, 'center', 'rgba(35,25,50,.75)'); }
        c.globalAlpha = 1;
        if (this.big) { const b = this.big, k = Math.min(1, b.t * 5), s = Math.min(46, api.W / 9) * (k + Math.sin(k * 3.14) * .4); c.globalAlpha = Math.min(1, (b.all - b.t) * 5); txt(c, b.s, api.W / 2, api.H * .36, s, b.col, 'center', 'rgba(35,25,50,.85)', api.W - 30); c.globalAlpha = 1; }
        if (this.news[0]) { const n = this.news[0], k = Math.min(1, n.t * 4, (2.4 - n.t) * 4), [x, y1, w] = this.spot(), y = lerp(-60, y1, k); slab(c, x - w / 2, y, w, 42, 20, '#5b3fa8'); star(c, x - w / 2 + 23, y + 21, 11, '#ffd43b', n.t * 2); txt(c, n.s, x + 14, y + 22, 18, '#fff', 'center', null, w - 58); }
      }
    };
    // Goals carry on between visits, one at a time
    const goals = {
      open(id, list) { this.id = id; this.list = list; this.d = K.load(id, { goal: 0, best: 0 }) || {}; this.d.goal = this.d.goal || 0; this.d.best = this.d.best || 0; this.n = 0; },
      now() { const g = this.list[this.d.goal % this.list.length], x = 1 + Math.floor(this.d.goal / this.list.length); return { key: g[0], need: g[1] * x, s: g[2].replace('#', g[1] * x) }; },
      begin() { this.n = 0; FX.tell('Goal: ' + this.now().s); },
      hit(key, n = 1) { const g = this.now(); if (g.key !== key) return; this.n += n; if (this.n < g.need) return; this.d.goal++; this.n = 0; api.add(25); api.sfx('win'); FX.tell('Goal done! +25'); FX.confetti(api.W / 2, 130, 26); this.save(); FX.tell('Next: ' + this.now().s); },
      best(v) { if (v > this.d.best) { this.d.best = v; this.save(); } }, save() { K.save(this.id, this.d); }
    };
    // Three cards to choose from between levels
    const deck = {
      on: false, open(head, list, pick, skip) { this.on = true; this.head = head; this.list = list; this.pick = pick; this.skip = skip; this.t = 0; this.sel = -1; },
      spots() {
        const W = api.W, H = api.H, n = this.list.length, wide = W > H * 1.05, out = [];
        for (let i = 0; i < n; i++) { if (wide) { const w = Math.min(230, (W - 60) / n), h = Math.min(250, H - 230); out.push({ x: W / 2 + (i - n / 2) * w + 8, y: H / 2 - h / 2 + 20, w: w - 16, h }); } else { const h = Math.min(108, (H - 250) / n), w = Math.min(W - 32, 380); out.push({ x: (W - w) / 2, y: H / 2 - n * h / 2 + i * h + 10, w, h: h - 12 }); } }
        const last = out[n - 1]; this.no = { x: W / 2 - 80, y: last.y + last.h + 16, w: 160, h: 44 }; return out;
      },
      choose(i) { const q = this.list[i]; if (!q || this.t < .35) return; if (q.lock) { api.sfx('bad'); FX.say(api.W / 2, api.H * .25, 'Not enough coins', '#ffb3b3'); return; } this.on = false; api.sfx('perfect'); FX.confetti(api.W / 2, api.H * .45, 30); this.pick(q); },
      tap(x, y) { const i = this.spots().findIndex(b => inside(b, x, y)); if (i >= 0) this.choose(i); else if (this.skip && this.t > .35 && inside(this.no, x, y)) { this.on = false; api.sfx('tap'); this.skip(); } },
      dir(d) { const n = this.list.length; this.sel = (this.sel + (d === 'left' || d === 'up' ? -1 : 1) + n * 2) % n; api.sfx('tap'); },
      key(k) { if (k >= '1' && k <= '3') this.choose(+k - 1); if (k === ' ' || k === 'Enter') this.choose(Math.max(0, this.sel)); if (k === '0' && this.skip && this.t > .35) { this.on = false; this.skip(); } },
      draw(c) {
        const W = api.W, H = api.H, B = this.spots(), wide = W > H * 1.05; c.fillStyle = 'rgba(28,18,48,' + Math.min(.72, this.t * 3) + ')'; c.fillRect(0, 0, W, H); txt(c, this.head, W / 2, B[0].y - 34, 30, '#ffe066', 'center', 'rgba(30,20,50,.9)', W - 24);
        this.list.forEach((q, i) => {
          const b = B[i], k = clamp(this.t * 5 - i * .5, 0, 1), y = b.y + (1 - k) * 60 + Math.sin(this.t * 2.4 + i) * 2; c.globalAlpha = k * (q.lock ? .55 : 1); if (this.sel === i) box(c, b.x - 5, y - 5, b.w + 10, b.h + 14, 22, '#ffd43b'); slab(c, b.x, y, b.w, b.h, 18, q.col, 6);
          if (wide) { disc(c, b.x + b.w / 2, y + 66, 42, 'rgba(255,255,255,.28)'); q.icon(c, b.x + b.w / 2, y + 66, 30); txt(c, q.name, b.x + b.w / 2, y + 134, 22, '#fff', 'center', 'rgba(0,0,0,.25)', b.w - 16); K_wrap(c, q.text, b.x + b.w / 2, y + 162, b.w - 26, 15, 'center'); if (q.cost) txt(c, q.cost + ' coins', b.x + b.w / 2, y + b.h - 20, 17, '#fff3a8'); }
          else { disc(c, b.x + 48, y + b.h / 2, 33, 'rgba(255,255,255,.28)'); q.icon(c, b.x + 48, y + b.h / 2, 24); txt(c, q.name, b.x + 94, y + 27, 21, '#fff', 'left', 'rgba(0,0,0,.25)', b.w - 110); K_wrap(c, q.text + (q.cost ? '  ' + q.cost + ' coins' : ''), b.x + 94, y + 53, b.w - 108, 15, 'left'); } c.globalAlpha = 1;
        });
        if (this.skip) button(c, this.no, 'Not now', '#7a6a9a');
      }
    };
    const K_wrap = (c, s, x, y, w, size, align) => { c.font = '400 ' + size + 'px "Lilita One", sans-serif'; let row = ''; const rows = []; for (const q of s.split(' ')) { if (c.measureText(row + ' ' + q).width > w && row) { rows.push(row); row = q; } else row += (row ? ' ' : '') + q; } rows.push(row); rows.forEach((r, i) => txt(c, r, x, y + i * size * 1.2, size, '#fff', align)); };
    // Each garden: the map (9 wide, 10 high), the stem you start with, and one way to solve it
    // S start, E sun, # stone, w water, * golden seed, b beetle, o mole tunnel, = soil
    const GARDENS = [
      ['.#..#.#...........#......#.....#.......E......#.*#.......*.................*..#..====S====', 8, 'ULUUUU'],
      ['.#............#.............##.#......E......#.*........*........w.........*.....====S====', 6, 'ULULUUU'],
      ['....#............................E.......#.#...#..**#....#.w.................*...====S====', 7, 'URUUURUU'],
      ['#.#...###.....#...#...#....##....#.....##...E..#...........*w.*.....*#.#......#.#=====S===', 7, 'UUURRRUU'],
      ['.....#...#....#.......#..E.............#..*....#...w#...#...*......#..*....#..#..=======S=', 7, 'UUULUURUU'],
      ['.........#.#..E..##...#*.#..#.#.......#.##*.#.#....w......#...........*......#...=======S=', 8, 'UUULUUULUU'],
      ['#E.*...#....*......#.w##....#....#.........#....w......#.*#......#.b....b...#.#..===S=====', 6, 'UUUUUUUUULL'],
      ['....#...............#....Eb...b...*....b.#..#...#b.w......w...#..b#*........*...#=====S===', 6, 'ULUURRURUUU'],
      ['..#...#......b.##.E#..#.....*........*...#..b.w....#.....##.b...w*...#...b.......===S=====', 7, 'ULULLUURUULU'],
      ['..E...#..#..*..#.#..w*...............*#.....#.........#w......................##.==S======', 8, 'UUULUUUURRUUL'],
      ['..#.b...#.E.#.b.#...*......#......b...*.#....#.w...###b....w.....#b.......#.*..#.===S=====', 8, 'URRUULULLUUULU'],
      ['......E...........#..#.*..b....w.....b...#......#...#b....*..#...#.w.........*...=======S=', 8, 'ULLLUUUUUURRUU'],
      ['E...#......#.#...b.*...#.#..w......##..#.b......b..o.b.*.b..w..#w....*#.o...#....=====S===', 6, 'URUUURUUUUUULUU'],
      ['#.##..w**.....*......#....E...##w......#..b#.b......b.....w....................#.===S=====', 7, 'URUUUURUUURURRDD'],
      ['.....w..b..E**.........w.#....#.*b.#.#.......b#..b..............b##.w#..........#===S=====', 8, 'URRUUUUUURUULLDLL'],
      ['.E.w*.........o#.bb..#......ow#............#...*....##.#.w.....#.b.*..#b.#.......=====S===', 8, 'UULULULUULULLDLLU'],
      ['.*E...#..*..#...##wbb.....#............w...#.#.#...#.b.....w.b..#.#.*.#..........=======S=', 9, 'ULLUULUULLLULUUURR'],
      ['#E.....#.#..#*w....#b#...b..b.bb..##.#..bbw..#.#......#...b.#....#....bw#...#.**.=====S===', 10, 'URRRUULUULULUULULLL'],
      ['.#.#.E.....b......#.b.#.*.....ob.w.#...*#.......w..w.#w........*...b.o...........=S=======', 8, 'ULUURRRUUUUULUURUULU'],
      ['##b.*w..b..w............*..E..#..wb.#.......#..#...*b...####....b....w.....#..b..====S====', 8, 'URURUUUUULUULLDLLDLD'],
      ['...w.b.E#..*b.....w....w.*.*......#......#....#.#b.b#.wbb#........#...b.#.#......=S=======', 9, 'UULUUUUURURURRDRDRRUU'],
      ['E...#....*..o..##......#.#...#w......w..*b..#.#.........b.w#.#.w*##..#.##o.#....#======S==', 10, 'ULLUUUULUUUULUUURUULUU'],
      ['.#w..#..#.....b..#...#w.*.#....#b..w.E#..b..*b#..bb..*.#.#...w.#..#.b...#..b.....=====S===', 11, 'URRUURUUULULLLUULLDDLDD'],
      ['#.#...#..#..w.w*##........b..w.##..E#..*#.#...b..b.b.#bb.w...b...*b.##.#.........=S=======', 11, 'URUURUULULUURRURRDRDRDR'],
      ['ow.#bE.......b..##.#*...#..###w.......*..wbb..w#...b....##*##....#.w..#.b.##.o...=S=======', 9, 'UUUUURRUULUULLLUUURUUUUU'],
      ['#w...#....*...bb.#.#.w...#.w#....#b..b*.......#.w..#.#..##.*w.#E..bbb..#.#..b#..#=======S=', 10, 'ULUULULLLUUURUULLDLDDDDDD'],
      ['.#E.b.*..##...w.bw..###.#..#b.#..w.#...w......*.#....#w##..##b.*.b#...#...b.#..#.=S=======', 11, 'UULUURURRRURRRURUULLLDLLUL'],
      ['b..o.w..###.*..b.#.#.w..bE#..#*#.##.##....w...#b..b...b#.w..#.w#*.......#..bb#..o=S=======', 11, 'UURRUUUUUUUUUUULLLUUUURRDD'],
      ['#...w*..#bw.b.#...*..#.##w..#..#b....w.b..#.........#w....#b##.b*E.##.......###..=======S=', 12, 'UURUUUULUUULLLLLDLDLDDRDDDR'],
      ['..##.w.*..w......#............#b#.w.wbb#.#......##.#.#*.##..#.w.*E.b#bb.##.###...======S==', 13, 'URRUULUUUUUULLDLLLLDDLDDDRDR'],
      ['.*..bE..#..bw#....*w#o#.#.w..b.b#.#..#.#......b....#..w..#.#.w#.b....#.*...##..#o==S======', 14, 'ULLUUUUUURUURRDDULUURUUUULULL'],
      ['..*.w..*w..........w..b....#..##.#..#....#bw..*b..b...w..##..b....#.b.E....#...#.==S======', 14, 'ULLUURUUUUURURRRRRRDDDLDDRDDL'],
      ['....#.........w.#w.w..#....*.b..#..*..b#b.....w*#..#.....##.#.w#..bb#...#E.##..#.======S==', 15, 'UURURUUUUUULLLDLLDLLDLDDRRDDLD'],
      ['o......w*...b......b.#..*...#...w#....#..#.*ww.o..#....##.#.....#.#.b#.E..##.#...=S=======', 18, 'ULUUUUUUUURURURURUURRDDDDLDDRD'],
      ['...b.*.w.w..w......##........#..##.....###..w*w...#.b...##.#b..#..b#b.#..*..b.#E.==S======', 15, 'ULUUULUUUUURRDRRURRRRDDDDDDDDL'],
      ['#.......b...b..w.#....w.......*#b....#*#bb.#w..wb###.....#.#...b.#E#......#*...w.=S=======', 15, 'UUUURUURURUURRDRDDRDDDDDLLLLLU'],
      ['b...b###.#w...#..w*.#.w.*...#.##.##..w.###.#o#.#...E.#.*#......b.#...#..#..#.ow..=S=======', 15, 'UUUUULUURUURRDRDRRURRDDDRRUUUL'],
      ['...w......b.....w#..........w...#..b.b###......#.....w.w###...*....##.*....*E#...=======S=', 15, 'UURUUULUUUULLLLLDDLDLDDRDDRDRR'],
      ['#b......#.#..w#.w......###..b#..#b#..#w..#...b...#..#w*....#..*w..E.#b...*..#....=======S=', 15, 'URUUUUUUULULLLDDDLDLDLDLDDRRUR'],
      ['.*.o##...w.bbb.wb.....b...w*..#..........bwb..#..#.ob.w.#...##..*.#.b.bE...#.#...==S======', 15, 'UULULUUUUUURRRUULUURURRDDDDDDD']
    ];
    const C = 9, R = 10, BED = 5, DIR = { U: [0, -1], D: [0, 1], L: [-1, 0], R: [1, 0] };
    const SKY = [['#7fd0f7', '#dff6ff', '#fff6d2'], ['#ffb38a', '#ffe0b0', '#fff5d9'], ['#6fc7c4', '#c9f0df', '#f8f9d8'], ['#8f9cf0', '#d3cdfb', '#ffe9ef']];
    let t, n, map, path, plan, stem0, win, S, X, Y, btn, drag, from, done, seeds, hints, tip, head, bad, stars, fail, skipped;

    const load = () => {
      const g = GARDENS[n % GARDENS.length], flip = n >= GARDENS.length; map = Array.from({ length: R }, (_, j) => { const r = [...g[0].slice(j * C, j * C + C)]; return flip ? r.reverse() : r; }); stem0 = g[1]; plan = [...g[2]].map(d => flip ? { L: 'R', R: 'L' }[d] || d : d);
      const s = map[R - 1].indexOf('S'); path = [{ x: s, y: R - 1, cost: 0 }]; win = 0; tip = null; bad = 0; fail = 0; drag = false; from = null; head = { x: s, y: R - 1 }; hello();
    };
    const hello = () => { const flat = map.flat(), say = n === 0 ? 'Grow up to the sun!' : n === 1 ? 'Water gives you 3 more stem' : n === 2 ? 'Golden seeds are extra points' : null, b = GARDENS.findIndex(g => g[0].includes('b')), o = GARDENS.findIndex(g => g[0].includes('o')); if (say) FX.tell(say); if (n === b && flat.includes('b')) FX.tell('Beetles nibble 2 extra stem'); if (n === o) FX.tell('Mole tunnels join up'); };
    const left = () => stem0 - path.reduce((a, p) => a + p.cost, 0), tipOf = () => path[path.length - 1], on = (x, y) => path.some(p => p.x === x && p.y === y), got = () => path.filter(p => map[p.y][p.x] === '*').length;
    const lay = () => {
      const W = api.W, H = api.H, wide = W > H * 1.1; S = wide ? Math.min((H - 74) / R, (W - 250) / C) : Math.min((W - 20) / C, (H - 176) / R, 66); X = wide ? (W - S * C) / 2 + 60 : (W - S * C) / 2; Y = wide ? 60 : 104 + (H - 176 - S * R) / 2;
      const w = wide ? 124 : Math.min(116, (W - 40) / 3), q = i => wide ? { x: Math.max(12, X - 160), y: H - 178 + i * 56, w, h: 46 } : { x: W / 2 + (i - 1.5) * (w + 8) + 4, y: H - 58, w, h: 46 }; btn = [{ ...q(0), id: 'undo' }, { ...q(1), id: 'hint' }, { ...q(2), id: 'again' }]; btn.wide = wide;
    };
    const mid = (x, y) => [X + (x + .5) * S, Y + (y + .5) * S];
    function go(dx, dy) {
      if (win) return; const h = tipOf(), a = h.x + dx, b = h.y + dy, prev = path[path.length - 2]; if (prev && !h.warp && prev.x === a && prev.y === b) return back();
      const k = a < 0 || b < 0 || a >= C || b >= R ? '#' : map[b][a], price = k === 'b' ? 3 : 1, no = k === '#' || k === '=' || k === 'S' || on(a, b); lay(); const [x, y] = mid(h.x, h.y);
      if (no || left() < price) { bad = .3; api.sfx('bad'); if (!no) { fail++; FX.say(x, y - S * .6, k === 'b' ? 'Not enough stem' : 'No stem left!', '#ffd9a0', 19); } return; }
      path.push({ x: a, y: b, cost: price - (k === 'w' ? 3 : 0) }); const [u, v] = mid(a, b); api.sfx('tap'); FX.burst(u, v, '#8ddb6d', 5, 80); if (tip && tip[0] && tip[0][0] === a && tip[0][1] === b) tip.shift(); else tip = null;
      if (k === 'w') { api.sfx('good'); FX.burst(u, v, '#7cc8ff', 18, 200); FX.say(u, v - 14, '+3', '#d6f1ff'); } if (k === '*') { api.sfx('perfect'); FX.burst(u, v, '#ffd43b', 20, 220); FX.ring(u, v, '#ffe066', 50); } if (k === 'b') { api.sfx('flip'); FX.say(u, v - 14, '-2', '#ffb3b3'); FX.shake = 4; }
      if (k === 'o') { const o = map.flatMap((r, j) => r.map((q, i) => ({ q, x: i, y: j }))).find(q => q.q === 'o' && !(q.x === a && q.y === b)); if (o && !on(o.x, o.y)) { path.push({ x: o.x, y: o.y, cost: 0, warp: true }); head = { x: o.x, y: o.y }; api.sfx('flip'); FX.ring(u, v, '#b197fc', 50); FX.ring(...mid(o.x, o.y), '#b197fc', 50); drag = false; if (tip) tip = null; } }
      if (k === 'E') { win = .01; const g = got(); stars.push(g); seeds += g; done++; api.add(10 + g * 5 + left()); api.sfx('win'); FX.confetti(u, v, 50); FX.ring(u, v, '#ffd43b', 110); FX.shout(g === 3 ? 'Full bloom!' : 'Sunshine!', '#ffe066', 1.4); goals.hit('garden'); goals.hit('seed', g); if (g === 3) goals.hit('bloom'); goals.d.at = n + 1; goals.save(); goals.best(n + 1); drag = false; }
    }
    function back() { if (path.length < 2 || win) return; const p = path.pop(); if (p.warp) { path.pop(); drag = false; } head = { x: tipOf().x, y: tipOf().y }; tip = null; api.sfx('flip'); }
    function hint() {
      if (win) return; if (!hints) { skipped++; stars.push(0); done++; api.sfx('flip'); FX.tell('Garden skipped'); return next(); }
      // Shrink back to the last place that is still on the good way, then light up the next steps
      const way = [[path[0].x, path[0].y]]; let x = path[0].x, y = path[0].y; for (const d of plan) { x += DIR[d][0]; y += DIR[d][1]; way.push([x, y]); if (map[y][x] === 'o') { const o = map.flatMap((r, j) => r.map((q, i) => [i, j, q])).find(q => q[2] === 'o' && (q[0] !== x || q[1] !== y)); x = o[0]; y = o[1]; way.push([x, y]); } }
      let k = 0; while (k < path.length && way[k] && path[k].x === way[k][0] && path[k].y === way[k][1]) k++; path.length = Math.max(1, k); head = { x: tipOf().x, y: tipOf().y }; tip = way.slice(k, k + 6); hints--; api.sfx('good');
    }
    function next() { n++; if (done >= BED) { const s = stars.reduce((a, b) => a + b, 0); goals.d.at = n; goals.save(); return api.over('You grew ' + (done - skipped) + (done - skipped === 1 ? ' garden' : ' gardens') + ' and found ' + s + ' of ' + BED * 3 + ' golden seeds.'); } load(); }
    const press = id => { if (id === 'undo') back(); if (id === 'hint') hint(); if (id === 'again' && !win) { path.length = 1; head = { x: path[0].x, y: path[0].y }; tip = null; api.sfx('flip'); } };

    // ---------- Drawing ----------
    function stone(c, x, y, s, i) { oval(c, x, y + s * .3, s * .44, s * .14, 'rgba(60,50,40,.22)'); const g = grad(c, x - s * .3, y - s * .4, x + s * .3, y + s * .4, '#c9d0db', '#8a94a6'); oval(c, x, y + s * .04, s * .43, s * .37, g); if (i % 2) oval(c, x + s * .18, y + s * .16, s * .24, s * .19, '#a7b0bf'); oval(c, x - s * .12, y - s * .16, s * .2, s * .09, 'rgba(255,255,255,.45)', -.2); if (i % 3 === 0) { oval(c, x - s * .1, y - s * .27, s * .24, s * .09, '#7cbf62'); oval(c, x + s * .08, y - s * .25, s * .13, s * .07, '#94d477'); } }
    function drop(c, x, y, s) { const b = Math.sin(t * 3 + x) * s * .03; oval(c, x, y + s * .34, s * .2, s * .06, 'rgba(40,70,110,.2)'); y += b; c.beginPath(); c.moveTo(x, y - s * .4); c.bezierCurveTo(x + s * .1, y - s * .16, x + s * .27, y - s * .04, x + s * .27, y + s * .1); c.arc(x, y + s * .1, s * .27, 0, Math.PI); c.bezierCurveTo(x - s * .27, y - s * .04, x - s * .1, y - s * .16, x, y - s * .4); c.fillStyle = grad(c, x - s * .2, y - s * .3, x + s * .2, y + s * .3, '#8fdcff', '#2b8fe0'); c.fill(); oval(c, x - s * .1, y + s * .02, s * .05, s * .1, 'rgba(255,255,255,.7)', .4); txt(c, '+3', x + s * .02, y + s * .13, s * .25, '#fff'); }
    function beetle(c, x, y, s) { const w = Math.sin(t * 5 + x) * .12; c.save(); c.translate(x, y); c.rotate(w); for (const q of [-1, 1]) for (const e of [-.14, .04, .2]) line(c, [[q * s * .16, e * s], [q * s * .36, (e + .06 * Math.sin(t * 9 + e * 20)) * s]], s * .045, '#3a2a35'); disc(c, 0, -s * .22, s * .13, '#3a2a35'); oval(c, 0, s * .04, s * .24, s * .27, grad(c, -s * .2, 0, s * .2, 0, '#ff7a70', '#c9303a')); line(c, [[0, -s * .2], [0, s * .3]], s * .03, '#5a1a22'); for (const [a, b] of [[-.11, -.04], [.11, -.04], [-.1, .14], [.1, .14]]) disc(c, a * s, b * s, s * .045, '#3a1a22'); for (const q of [-1, 1]) disc(c, q * s * .06, -s * .26, s * .035, '#fff'); c.restore(); }
    function hole(c, x, y, s) { oval(c, x, y + s * .1, s * .42, s * .3, '#a8774d'); oval(c, x, y + s * .06, s * .32, s * .22, '#4a2c3f'); for (let i = 0; i < 3; i++) { const a = t * 2 + i * 2.09; disc(c, x + Math.cos(a) * s * .2, y + s * .05 + Math.sin(a) * s * .12, s * .045, '#c9a9ff'); } }
    function sun(c, x, y, s, joy) { glow(c, x, y, s * (1.1 + Math.sin(t * 2) * .08), '#ffe066', .75); for (let q = 0; q < 10; q++) { const a = q * TAU / 10 + t * .6, l = s * (.45 + Math.sin(t * 4 + q) * .03 + joy * .12); line(c, [[x + Math.cos(a) * s * .33, y + Math.sin(a) * s * .33], [x + Math.cos(a) * l, y + Math.sin(a) * l]], s * .08, '#ffab2e'); } orb(c, x, y, s * .29, '#ffcf2e'); for (const q of [-1, 1]) { disc(c, x + q * s * .1, y - s * .03, s * .035, '#7a4310'); oval(c, x + q * s * .17, y + s * .06, s * .05, s * .035, '#ff9a5c'); } c.beginPath(); c.arc(x, y + s * .03, s * .08, .2, 2.94); c.lineWidth = s * .035; c.lineCap = 'round'; c.strokeStyle = '#7a4310'; c.stroke(); }
    function vine(c) {
      const P = path.map(p => [...mid(p.x, p.y), p.warp]); if (path.length > 1 || win) { const e = P[P.length - 1]; [e[0], e[1]] = mid(head.x, head.y); }
      const runs = [[]]; for (const p of P) { if (p[2]) runs.push([]); runs[runs.length - 1].push(p); }
      for (const [w, col] of [[.32, '#2f7a3d'], [.25, '#58b04c'], [.09, '#a6e07f']]) for (const r of runs) { if (r.length < 2) continue; c.beginPath(); c.moveTo(r[0][0], r[0][1]); for (let i = 1; i < r.length - 1; i++) c.quadraticCurveTo(r[i][0], r[i][1], (r[i][0] + r[i + 1][0]) / 2, (r[i][1] + r[i + 1][1]) / 2); c.lineTo(r[r.length - 1][0], r[r.length - 1][1]); c.lineWidth = w * S; c.lineCap = c.lineJoin = 'round'; c.strokeStyle = col; c.stroke(); }
      P.forEach((p, i) => { if (!i || i === P.length - 1) return; const u = P[i - 1], v = P[i + 1]; if (!win && Math.abs(u[0] - v[0]) > 2 && Math.abs(u[1] - v[1]) > 2) return; const q = i % 2 ? 1 : -1, a = q * (.6 + Math.sin(t * 2 + i) * .12); if (win && i % 2 === 0) { const k = clamp(win * 5 - i * .12, 0, 1); for (let e = 0; e < 5; e++) disc(c, p[0] + Math.cos(e * 1.257) * S * .16 * k, p[1] + Math.sin(e * 1.257) * S * .16 * k, S * .11 * k, ['#ff8fb8', '#ffffff', '#ffb35c'][i % 3]); disc(c, p[0], p[1], S * .09 * k, '#ffd43b'); } else { oval(c, p[0] + q * S * .22, p[1] - S * .05, S * .2, S * .1, '#4aa548', a); oval(c, p[0] + q * S * .2, p[1] - S * .07, S * .12, S * .045, '#8ddb6d', a); } });
      const h = P[P.length - 1], b = Math.sin(t * 3) * 1.5, sh = bad > 0 ? Math.sin(bad * 60) * 4 : 0, x = h[0] + sh, y = h[1] + b; if (P.length < 2 && !win) { oval(c, x, y + S * .16, S * .34, S * .24, '#a8683f'); oval(c, x - S * .08, y + S * .1, S * .14, S * .06, '#c98a5c'); }
      for (const q of [-1, 1]) oval(c, x + q * S * .22, y - S * .3, S * .24, S * .12, q < 0 ? '#6cc558' : '#8ddb6d', -q * (.5 + Math.sin(t * 4) * .1)); orb(c, x, y, S * .32, '#9fe07a'); const blink = t % 3.2 < .12 ? .15 : 1, l = tipOf(), p = path[path.length - 2], ex = p && !l.warp ? (l.x - p.x) * S * .04 : 0, ey = p && !l.warp ? (l.y - p.y) * S * .04 : 0;
      for (const q of [-1, 1]) { oval(c, x + q * S * .11, y - S * .03, S * .075, S * .09 * blink, '#fff'); if (blink === 1) disc(c, x + q * S * .11 + ex, y - S * .02 + ey, S * .045, '#2a3a1e'); oval(c, x + q * S * .2, y + S * .08, S * .055, S * .035, '#ffb0a0'); } c.beginPath(); if (win) { c.arc(x, y + S * .08, S * .1, 0, Math.PI); c.fillStyle = '#7a2f3a'; c.fill(); } else { c.arc(x, y + S * .07, S * .06, .2, 2.94); c.lineWidth = S * .035; c.strokeStyle = '#2a3a1e'; c.stroke(); }
    }
    function garden(c) {
      const W = api.W, H = api.H, sk = SKY[Math.floor(n / 5) % SKY.length]; c.fillStyle = grad(c, 0, 0, 0, H, ...sk); c.fillRect(0, 0, W, H); for (let i = 0; i < 5; i++) { const x = (i * 233 + t * 8) % (W + 200) - 100, y = 64 + i * 53 % 170; for (const [a, b, r] of [[0, 0, 20], [22, 6, 15], [-22, 7, 14]]) disc(c, x + a, y + b, r, 'rgba(255,255,255,.7)'); }
      const hill = (y, a, len, col, o) => { c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W + 20; x += 20) c.lineTo(x, y + Math.sin(x / len + o) * a); c.lineTo(W + 20, H); c.fillStyle = col; c.fill(); }; hill(H * .62, 22, 110, 'rgba(150,212,140,.55)', n); hill(H * .74, 18, 80, 'rgba(118,192,110,.7)', n + 2); hill(H * .88, 8, 60, '#63ad57', n + 4);
      for (let i = 0; i < W / 34; i++) { const x = i * 34 + 9, y = H * .9 + i * 17 % 40, a = Math.sin(t * 1.6 + i) * 3, col = ['#ff8fb8', '#fff', '#ffd43b', '#b197fc'][i % 4]; line(c, [[x, y + 18], [x + a, y]], 2.5, '#3f8a45'); for (let e = 0; e < 5; e++) disc(c, x + a + Math.cos(e * 1.257) * 4.5, y + Math.sin(e * 1.257) * 4.5, 3.6, col); disc(c, x + a, y, 3, '#ffb52e'); }
      for (let i = 0; i < 2; i++) { const x = W * (.2 + i * .6) + Math.sin(t * .8 + i * 3) * 50, y = H * .3 + Math.cos(t * 1.1 + i) * 40, f = Math.abs(Math.sin(t * 9 + i)); for (const q of [-1, 1]) oval(c, x + q * 6 * f, y, 7 * f + 1, 9, i ? '#ffb35c' : '#c58bff', q * .4); line(c, [[x, y - 5], [x, y + 6]], 2, '#4a3a44'); }
    }
    function board(c) {
      slab(c, X - 8, Y - 8, S * C + 16, S * R + 16, 20, '#e9f5d8', 6); c.save(); clipBoard(c); c.fillStyle = grad(c, 0, Y + S * (R - 1.1), 0, Y + S * R + 8, '#9b6843', '#734a30'); c.fillRect(X - 8, Y + S * (R - 1) + 2, S * C + 16, S + 8); for (let i = 0; i < C * 2; i++) oval(c, X + i * S / 2 + 6, Y + S * (R - .55) + i * 13 % 18, 4, 2.5, 'rgba(255,220,180,.25)'); for (let i = 0; i < C * 3; i++) { const x = X + i * S / 3 + 4, y = Y + S * (R - 1) + 3; line(c, [[x, y + 2], [x + Math.sin(t * 2 + i) * 2, y - 7 - i % 3 * 2]], 3, i % 2 ? '#5aa84f' : '#79c465'); } c.restore();
      for (let j = 0; j < R; j++) for (let i = 0; i < C; i++) { const k = map[j][i], [x, y] = mid(i, j); if (j < R - 1) box(c, x - S / 2 + 1.5, y - S / 2 + 1.5, S - 3, S - 3, S * .18, (i + j) % 2 ? 'rgba(140,195,120,.3)' : 'rgba(140,195,120,.19)'); if (k === '#') stone(c, x, y, S, i * 7 + j * 3); if (k === 'E') sun(c, x, y, S, win ? 1 : 0); if (k === 'o') hole(c, x, y, S); if (!on(i, j)) { if (k === 'w') drop(c, x, y, S); if (k === 'b') beetle(c, x, y, S); if (k === '*') { const b = Math.sin(t * 3 + i) * S * .04; glow(c, x, y, S * .5, '#ffe066', .6); star(c, x, y + b, S * .3, '#f2a516'); star(c, x, y + b - 1, S * .22, '#ffe066'); } } }
      if (tip) tip.forEach((q, i) => { const [x, y] = mid(q[0], q[1]); disc(c, x, y, S * (.13 + Math.sin(t * 7 - i) * .035), 'rgba(255,120,60,.85)'); });
      const h = tipOf(); if (n === 0 && path.length === 1 && !win) { const [x, y] = mid(h.x, h.y - .75), b = Math.sin(t * 5) * 5; poly(c, [[x, y - 14 + b], [x + 12, y + 2 + b], [x - 12, y + 2 + b]], '#ff8a3c'); }
    }
    const clipBoard = c => { c.beginPath(); c.rect(X - 8, Y - 8, S * C + 16, S * R + 16); c.clip(); };
    return {
      calm: true, noSwipe: true,
      start() { t = 0; FX.reset(); goals.open('bean-sprout', [['garden', 3, 'finish # gardens'], ['seed', 9, 'find # golden seeds'], ['bloom', 3, 'get all seeds in # gardens'], ['seed', 13, 'find # golden seeds'], ['bloom', 5, 'get all seeds in # gardens']]); n = Math.max(0, goals.d.at || 0) % (GARDENS.length * 2); done = 0; skipped = 0; seeds = 0; hints = 3; stars = []; lay(); FX.spot = () => btn.wide ? [(X + S * C + api.W) / 2 + 4, 64, Math.min(320, api.W - X - S * C - 24)] : [api.W / 2, 51, api.W - 24]; load(); goals.begin(); },
      tap(x, y) { lay(); const b = btn.find(q => inside(q, x, y)); if (b) return press(b.id); if (win) return; const i = (x - X) / S - .5, j = (y - Y) / S - .5, h = tipOf(), a = Math.round(i) - h.x, e = Math.round(j) - h.y; from = [x, y]; drag = Math.hypot(i - h.x, j - h.y) < .9; if (!drag && Math.abs(a) + Math.abs(e) === 1) { go(a, e); drag = true; } },
      move(x, y) {
        if (!from || win) return; lay();
        if (drag) { for (let k = 0; k < 3; k++) { const h = tipOf(), i = (x - X) / S - .5 - h.x, j = (y - Y) / S - .5 - h.y; if (Math.max(Math.abs(i), Math.abs(j)) < .62) return; const len = path.length; Math.abs(i) > Math.abs(j) ? go(Math.sign(i), 0) : go(0, Math.sign(j)); if (path.length === len || !drag) { from = null; return; } } return; }
        const dx = x - from[0], dy = y - from[1]; if (Math.max(Math.abs(dx), Math.abs(dy)) < Math.max(24, S * .7)) return; from = [x, y]; Math.abs(dx) > Math.abs(dy) ? go(Math.sign(dx), 0) : go(0, Math.sign(dy));
      },
      up() { from = null; drag = false; }, dir(d) { go((d === 'right') - (d === 'left'), (d === 'down') - (d === 'up')); },
      key(k) { if (k === ' ' || k === 'Backspace') back(); if (k === 'h') hint(); if (k === 'r') press('again'); },
      step(dt) { t += dt; FX.step(dt); bad = Math.max(0, bad - dt); const h = tipOf(), f = 1 - Math.pow(.000001, dt); head.x += (h.x - head.x) * f; head.y += (h.y - head.y) * f; if (win && (win += dt) > 1.9) next(); },
      draw(c) {
        lay(); garden(c); c.save(); FX.jolt(c, t); board(c); vine(c); c.restore(); const W = api.W, wide = btn.wide, l = left(), px = wide ? Math.max(12, X - 200) : 12, pw = wide ? Math.min(176, X - px - 20) : W - 24;
        if (wide) { slab(c, px, 62, pw, 150, 18, '#4f9a45'); txt(c, 'Garden ' + (n + 1), px + pw / 2, 84, 22, '#fff'); for (let i = 0; i < BED; i++) disc(c, px + pw / 2 + (i - 2) * 20, 106, 6.5, i < done ? '#ffd43b' : 'rgba(0,0,0,.22)'); txt(c, 'Stem ' + l, px + pw / 2, 138, 28, l < 3 ? '#ffc0b0' : '#eaffd0'); for (let i = 0; i < 3; i++) star(c, px + pw / 2 + (i - 1) * 34, 182, 14, i < got() ? '#ffd43b' : 'rgba(0,0,0,.22)'); }
        else { slab(c, px, 52, pw, 42, 15, '#4f9a45'); txt(c, 'Garden ' + (n + 1), px + 14, 66, 17, '#fff', 'left'); for (let i = 0; i < BED; i++) disc(c, px + 20 + i * 15, 83, 5, i < done ? '#ffd43b' : 'rgba(0,0,0,.22)'); for (let i = 0; i < 3; i++) star(c, W / 2 + (i - 1) * 30, 73, 13, i < got() ? '#ffd43b' : 'rgba(0,0,0,.22)'); txt(c, 'Stem ' + l, px + pw - 14, 74, 23, l < 3 ? '#ffc0b0' : '#eaffd0', 'right'); }
        for (const b of btn) button(c, b, b.id === 'undo' ? 'Undo' : b.id === 'again' ? 'Restart' : hints ? 'Hint ' + hints : 'Skip', b.id === 'hint' ? '#ff9f2e' : b.id === 'undo' ? '#3f9a58' : '#7f8fa0'); FX.draw(c);
      }
    };
  }
});
