/* Opens all 114 games from their own pages, plays each for a moment, pauses, resumes and closes it.
   SHARD=1/3 PORT=4811 runs the first third only, so parts can run side by side. ONLY=sudoku,wing-it runs those games.
   DEVICE=phone, wide (a phone held sideways), small, tablet or computer. ENGINE=chromium, webkit (Safari) or firefox. */
const DEVICES = { computer: [1100, 800], phone: [390, 844], small: [320, 568], wide: [844, 390], tablet: [820, 1180] }, DEVICE = process.env.DEVICE || 'computer', ENGINE = process.env.ENGINE || 'chromium';
const [WIDE, HIGH] = DEVICES[DEVICE], TOUCH = DEVICE !== 'computer', NEAR = +process.env.MANY || 4;
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import * as engines from 'playwright-core';
import { website, SITE } from './servers.mjs';

test('every game opens, draws, takes input, pauses, resumes and closes without an error', { timeout: 900000 }, async () => {
  const site = await website({}), browser = await engines[ENGINE].launch(ENGINE === 'chromium' ? { channel: 'chrome' } : {}), bad = [];
  const list = readdirSync(new URL('../games', import.meta.url)).map(f => f.slice(0, -5)); assert.equal(list.length, 114);
  const one = async slug => {
    const ctx = await browser.newContext({ viewport: { width: WIDE, height: HIGH }, hasTouch: TOUCH, ...(ENGINE === 'firefox' ? {} : { isMobile: TOUCH }) });
    // Everything outside is blocked, but the site believes that player accounts are on, so the message to guests is there too
    await ctx.route(/^https?:\/\/(?!localhost)/, r => /site_settings/.test(r.request().url()) ? r.fulfill({ json: [{ accounts_on: true }], headers: { 'access-control-allow-origin': '*' } }) : r.abort());
    await ctx.addInitScript(() => { try { localStorage.setItem('gml-consent', 'no'); } catch (e) { /* not needed */ } });
    const p = await ctx.newPage(), say = t => bad.push(slug + ': ' + t);
    p.on('pageerror', e => say(e.message)); p.on('response', r => { if (r.status() >= 400) say(r.status() + ' ' + r.url()); });
    try {
      await p.goto(SITE + '/games/' + slug + '.html'); await p.evaluate(() => { window.seen = []; document.addEventListener('gml-game', e => seen.push(e.detail.type)); });
      const press = sel => TOUCH ? p.tap(sel) : p.click(sel);
      await press('.poster'); await p.waitForSelector('.stage.on', { timeout: 12000 });
      const settled = async () => { let l = []; for (let i = 0; i < 6; i++) { l = await fits(); if (!l.length) break; await p.waitForTimeout(300); } return l; }; // the window grows into place, and turning takes a moment
      const fits = () => p.evaluate(() => { const s = document.querySelector('.stage').getBoundingClientRect(), c = document.querySelector('.stage canvas'), x = document.querySelector('.b-close').getBoundingClientRect(), b = document.querySelector('.b-pause').getBoundingClientRect(), k = c && c.getBoundingClientRect(), out = []; if (s.left < -1 || s.top < 0 || s.right > innerWidth + 1 || s.bottom > innerHeight + 1) out.push('stage outside the screen'); if (s.width < 200 || s.height < 200) out.push('stage only ' + Math.round(s.width) + 'x' + Math.round(s.height)); if (x.right > innerWidth + 1 || x.top < 0 || Math.min(x.width, x.height, b.width) < 36) out.push('buttons off or too small'); if (k && (Math.abs(k.width - s.width) > 2 || Math.abs(k.height - s.height) > 2)) out.push('picture does not fill the stage'); if (!c) for (const e of document.querySelectorAll('.board button')) { const r = e.getBoundingClientRect(); if (r.width && (r.left < s.left - 2 || r.right > s.right + 2 || r.top < s.top - 2 || r.bottom > s.bottom + 2)) { out.push('board outside the stage'); break; } } if (!c) { const h = [...document.querySelectorAll('.board .grid > button')].map(e => e.getBoundingClientRect().height); if (h.length && Math.max(...h) - Math.min(...h) > 2) out.push('squares of different sizes'); } return out; });
      for (const x of await settled()) say(x);
      const box = await p.locator('.stage').boundingBox();
      for (let i = 0; i < 5; i++) { const at = [box.x + box.width * (.2 + .15 * i), box.y + box.height * (.35 + .1 * (i % 4))]; if (TOUCH) await p.touchscreen.tap(...at); else await p.mouse.click(...at); if (!TOUCH) await p.keyboard.press(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '][i]); await p.waitForTimeout(120); }
      const drawn = await p.evaluate(() => { const s = document.querySelector('.stage'), c = s.querySelector('canvas'); if (!c) return s.querySelectorAll('.board *').length > 5; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, seen = new Set(); for (let i = 0; i < d.length; i += 4004) seen.add(d[i] << 16 | d[i + 1] << 8 | d[i + 2]); return seen.size > 2; });
      if (!drawn) say('nothing drawn');
      if (await p.locator('.stage.on').count()) { await press('.b-pause'); if (!await p.isVisible('.over')) say('did not pause');
        if (TOUCH) { await p.setViewportSize({ width: HIGH, height: WIDE }); await p.waitForTimeout(250); for (const x of await settled()) say('turned: ' + x); await p.setViewportSize({ width: WIDE, height: HIGH }); await p.waitForTimeout(150); }
        if (await p.isVisible('.b-go') && await p.isEnabled('.b-go')) await press('.b-go'); }
      await press('.b-close'); await p.waitForFunction(() => !document.querySelector('.popup').open);
      const seen = await p.evaluate(() => window.seen); if (seen[0] !== 'open' || seen[1] !== 'start' || seen.at(-1) !== 'exit') say('events ' + seen);
    } catch (e) { say(e.message.split('\n')[0]); }
    await ctx.close();
  };
  const [part, parts] = (process.env.SHARD || '1/1').split('/').map(Number), queue = process.env.ONLY ? process.env.ONLY.split(',') : list.filter((_, i) => i % parts === part - 1); await Promise.all([...Array(NEAR)].map(async () => { while (queue.length) await one(queue.shift()); }));
  await browser.close(); site.close(); assert.deepEqual(bad, []);
});
