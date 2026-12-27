/* Orbit Tap: tap as the comet crosses the star. It turns round every time. */
GML.register('orbit-tap', {
  title: 'Orbit Tap',
  hint: 'Tap or press space when the comet is on the star.',
  create(api) {
    const R = 122, hit = () => Math.max(.26, .4 - score * .007); // the target shrinks as you score
    let CX = 180, CY = 290;
    const measure = () => { CX = api.W / 2; CY = api.H * .52; };
    const SKY = Array.from({ length: 110 }, () => [Math.random(), Math.random(), .6 + Math.random() * 1.6]);
    let a, dir, star, score, rings, waiting;
    const place = () => { star = a + dir * (.9 + Math.random() * 2.2); };
    const starPath = (c, x, y, r) => {
      c.beginPath();
      for (let i = 0; i < 10; i++) { const q = r * (i % 2 ? .48 : 1), t = i * Math.PI / 5 - Math.PI / 2; c.lineTo(x + Math.cos(t) * q, y + Math.sin(t) * q); }
      c.closePath();
    };
    return {
      start() { measure(); a = -Math.PI / 2; dir = 1; score = 0; rings = []; waiting = .6; place(); },
      tap() {
        if (Math.abs(star - a) > hit()) { api.sfx('bad'); api.over('Too soon! You scored ' + score + '.'); return; }
        rings.push({ x: CX + Math.cos(star) * R, y: CY + Math.sin(star) * R, t: 0 });
        score++; api.score(score); api.sfx('good'); dir = -dir; place();
      },
      step(dt) {
        for (const r of rings) r.t += dt * 2.4;
        rings = rings.filter(r => r.t < 1);
        if (waiting > 0) { waiting -= dt; return; }
        a += dir * dt * Math.min(4.6, 1.05 + score * .065);
        if ((a - star) * dir > hit()) { api.sfx('bad'); api.over('It slipped past. You scored ' + score + '.'); }
      },
      draw(c) {
        measure();
        c.fillStyle = '#123a4a'; c.fillRect(0, 0, api.W, api.H);
        c.fillStyle = '#17506a'; c.beginPath(); c.arc(CX, CY, 215, 0, 7); c.fill();
        c.strokeStyle = '#17506a'; c.lineWidth = 3;
        for (const q of [290, 375, 470]) { c.beginPath(); c.arc(CX, CY, q, 0, 7); c.stroke(); }
        c.fillStyle = '#bff3ff'; for (const [x, y, r] of SKY) c.fillRect(x * api.W, y * api.H, r, r);
        c.strokeStyle = '#0d2c3a'; c.lineWidth = 44; c.beginPath(); c.arc(CX, CY, R, 0, 7); c.stroke();
        // Planet
        c.save(); c.beginPath(); c.arc(CX, CY, 70, 0, 7); c.clip();
        c.fillStyle = '#ff7a4d'; c.fillRect(CX - 70, CY - 70, 140, 140);
        c.fillStyle = '#ffa36b'; c.beginPath(); c.ellipse(CX - 10, CY - 34, 80, 13, -.2, 0, 7); c.ellipse(CX, CY + 20, 90, 10, -.2, 0, 7); c.fill();
        c.fillStyle = 'rgba(90,16,40,.32)'; c.beginPath(); c.arc(CX, CY, 90, 0, Math.PI * 2); c.moveTo(CX + 52, CY - 22); c.arc(CX - 26, CY - 22, 78, 0, Math.PI * 2); c.fill('evenodd');
        c.restore();
        c.fillStyle = '#fff'; c.font = '400 46px "Lilita One", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(score, CX, CY + 2);
        c.fillStyle = '#ffd02e'; starPath(c, CX + Math.cos(star) * R, CY + Math.sin(star) * R, 23); c.fill();
        for (let i = 9; i >= 0; i--) {
          const q = a - dir * i * .055; c.globalAlpha = i ? .4 - i * .04 : 1;
          c.fillStyle = '#5ff0e0'; c.beginPath(); c.arc(CX + Math.cos(q) * R, CY + Math.sin(q) * R, 14 - i, 0, 7); c.fill();
        }
        c.globalAlpha = 1;
        for (const r of rings) { c.globalAlpha = 1 - r.t; c.strokeStyle = '#ffd02e'; c.lineWidth = 5; c.beginPath(); c.arc(r.x, r.y, 20 + r.t * 40, 0, 7); c.stroke(); }
        c.globalAlpha = 1;
      }
    };
  }
});
