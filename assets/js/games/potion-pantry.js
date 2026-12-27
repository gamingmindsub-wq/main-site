/* Potion Pantry: mix two jars to discover a third, until the whole shelf is full. */
GML.register('potion-pantry', {
  title: 'Potion Pantry',
  hint: 'Tap two jars to mix them. You can also mix a jar with itself. Fill the whole pantry.',
  create(api) {
    const U = GML.ui, BASE = ['Water', 'Fire', 'Earth', 'Wind'];
    const ICON = { Water: '💧', Fire: '🔥', Earth: '🟤', Wind: '🌬️', Steam: '♨️', Mud: '🟫', Cloud: '☁️', Rain: '🌧️', Seed: '🌰', Plant: '🌱', Tree: '🌳', Flower: '🌸', Stone: '⛰️', Lava: '🌋', Snow: '❄️', Rainbow: '🌈', Sun: '☀️', Moon: '🌙', Honey: '🍯', Bee: '🐝', Tea: '🍵', Mushroom: '🍄', Frog: '🐸', Moss: '🍀', Bread: '🍞', Wheat: '🌾', Cake: '🍰', Candle: '🕯️', Storm: '⛈️', Crystal: '💎', Star: '⭐', Dragon: '🐉', Snowman: '⛄', Prince: '🤴', House: '🏠', Owl: '🦉' };
    const MIX = { 'Fire+Water': 'Steam', 'Earth+Water': 'Mud', 'Steam+Wind': 'Cloud', 'Cloud+Water': 'Rain', 'Earth+Wind': 'Seed', 'Rain+Seed': 'Plant', 'Seed+Water': 'Plant', 'Earth+Plant': 'Tree', 'Plant+Plant': 'Tree', 'Plant+Sun': 'Flower', 'Earth+Earth': 'Stone', 'Fire+Stone': 'Lava', 'Earth+Fire': 'Lava', 'Cloud+Wind': 'Snow', 'Fire+Fire': 'Sun', 'Rain+Sun': 'Rainbow', 'Stone+Sun': 'Moon', 'Flower+Wind': 'Bee', 'Bee+Flower': 'Honey', 'Plant+Steam': 'Tea', 'Rain+Tree': 'Mushroom', 'Moss+Mud': 'Frog', 'Plant+Stone': 'Moss', 'Mud+Seed': 'Wheat', 'Fire+Wheat': 'Bread', 'Bread+Honey': 'Cake', 'Bee+Fire': 'Candle', 'Cloud+Fire': 'Storm', 'Rainbow+Stone': 'Crystal', 'Fire+Moon': 'Star', 'Crystal+Lava': 'Dragon', 'Earth+Snow': 'Snowman', 'Snow+Stone': 'Snowman', 'Crystal+Frog': 'Prince', 'Stone+Tree': 'House', 'Moon+Tree': 'Owl' };
    const ALL = Object.keys(ICON), key = (a, b) => [a, b].sort().join('+');
    let found, pick, tried, msg, glow, wish, cols, S, gy, top, scroll;
    const lay = () => { cols = Math.max(5, Math.min(12, Math.floor(api.W / 78))); let r = Math.ceil(ALL.length / cols); while (r * 70 > api.H - 190 && cols < 14) { cols++; r = Math.ceil(ALL.length / cols); } S = Math.min((api.W - 16) / cols, (api.H - 186) / r, 92); gy = 150 + Math.max(0, (api.H - 182 - r * S) / 2); };
    const at = i => ({ x: (api.W - cols * S) / 2 + i % cols * S, y: gy + Math.floor(i / cols) * S, w: S, h: S });
    const tip = () => ({ x: api.W - 88, y: 14, w: 74, h: 36, t: 'Hint' });
    const open = () => Object.keys(MIX).filter(k => !found.includes(MIX[k]) && k.split('+').every(p => found.includes(p)));
    return {
      calm: true,
      start() { found = [...BASE]; pick = null; tried = new Set(); msg = 'Pick two jars.'; glow = 0; wish = null; lay(); },
      tap(x, y) {
        lay(); if (U.on(tip(), x, y)) { const o = open(); wish = o[Math.floor(Math.random() * o.length)]; msg = 'Try ' + wish.replace('+', ' and ') + '.'; return; }
        const i = ALL.findIndex((_, i) => i < found.length && U.on(at(i), x, y)); if (i < 0) return; const a = found[i];
        if (!pick) { pick = a; msg = a + ' and...'; api.sfx('flip'); return; }
        const k = key(pick, a), out = MIX[k]; pick = null;
        if (out && !found.includes(out)) { found.push(out); glow = 1; msg = k.replace('+', ' and ') + ' make ' + out + '!'; api.add(k === wish ? 2 : 10); api.sfx('good'); wish = null; if (found.length === ALL.length) { api.sfx('win'); api.over('You found all ' + ALL.length + ' jars.', 'The pantry is full!'); } }
        else { msg = out ? 'You already have ' + out + '.' : tried.has(k) ? 'Still nothing.' : k.replace('+', ' and ') + ' do nothing.'; tried.add(k); api.sfx('tap'); }
      },
      step(dt) { glow = Math.max(0, glow - dt * .8); },
      draw(c) {
        lay(); const W = api.W, H = api.H; c.fillStyle = '#4a2f3f'; c.fillRect(0, 0, W, H); c.fillStyle = '#54364a'; for (let i = 0; i < W; i += 44) c.fillRect(i, 0, 22, H);
        U.text(c, found.length + ' of ' + ALL.length + ' jars', 16, 32, 18, '#ffe2b0', 'left'); U.btn(c, tip(), '#ffd166');
        U.box(c, W / 2 - 60, 62, 120, 44, 22, '#2b1a26'); c.fillStyle = pick ? '#9be28a' : '#7d5fb0'; c.beginPath(); c.ellipse(W / 2, 66, 54, 11, 0, 0, 7); c.fill(); if (pick) U.icon(c, ICON[pick], W / 2, 56, 30); U.text(c, msg, W / 2, 126, Math.min(18, W / 21), '#fff');
        for (let i = 0; i < ALL.length; i++) { const b = at(i), k = found[i], m = S * .08; if (i % cols === 0) U.box(c, b.x - 4, b.y + S - 7, S * cols + 8, 7, 3, '#8a5a3c'); if (!k) { c.strokeStyle = 'rgba(255,255,255,.14)'; c.lineWidth = 2; c.beginPath(); c.roundRect(b.x + m, b.y + m, S - 2 * m, S - m - 9, 9); c.stroke(); continue; }
          U.box(c, b.x + m, b.y + m, S - 2 * m, S - m - 9, 9, pick === k ? '#ffd166' : i === found.length - 1 && glow ? '#c8ffd4' : '#e9f3f5'); U.box(c, b.x + S * .24, b.y + 2, S * .52, S * .12, 3, '#c98645'); U.icon(c, ICON[k], b.x + S / 2, b.y + S * .43, S * .38); U.text(c, k, b.x + S / 2, b.y + S * .77, Math.min(13, S * .165), '#3b2433'); }
      }
    };
  }
});
