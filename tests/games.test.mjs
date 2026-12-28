/* Opens all 114 games from their own pages, plays each for a moment, pauses, resumes and closes it.
   SHARD=1/3 PORT=4811 runs the first third only, so parts can run side by side. ONLY=sudoku,wing-it runs those games. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { website, SITE } from './servers.mjs';

test('every game opens, draws, takes input, pauses, resumes and closes without an error', { timeout: 900000 }, async () => {
  const site = await website({}), browser = await chromium.launch({ channel: 'chrome' }), bad = [];
  const list = readdirSync(new URL('../games', import.meta.url)).map(f => f.slice(0, -5)); assert.equal(list.length, 114);
  const one = async slug => {
    const ctx = await browser.newContext({ viewport: { width: 1100, height: 800 } }); await ctx.route(/^https?:\/\/(?!localhost)/, r => r.abort());
    const p = await ctx.newPage(), say = t => bad.push(slug + ': ' + t);
    p.on('pageerror', e => say(e.message)); p.on('response', r => { if (r.status() >= 400) say(r.status() + ' ' + r.url()); });
    try {
      await p.goto(SITE + '/games/' + slug + '.html'); await p.evaluate(() => { window.seen = []; document.addEventListener('gml-game', e => seen.push(e.detail.type)); });
      await p.click('.poster'); await p.waitForSelector('.stage.on', { timeout: 8000 });
      const box = await p.locator('.stage').boundingBox();
      for (let i = 0; i < 5; i++) { await p.mouse.click(box.x + box.width * (.2 + .15 * i), box.y + box.height * (.35 + .1 * (i % 4))); await p.keyboard.press(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' '][i]); await p.waitForTimeout(120); }
      const drawn = await p.evaluate(() => { const s = document.querySelector('.stage'), c = s.querySelector('canvas'); if (!c) return s.querySelectorAll('.board *').length > 5; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, seen = new Set(); for (let i = 0; i < d.length; i += 4004) seen.add(d[i] << 16 | d[i + 1] << 8 | d[i + 2]); return seen.size > 2; });
      if (!drawn) say('nothing drawn');
      if (await p.locator('.stage.on').count()) { await p.click('.b-pause'); if (!await p.isVisible('.over')) say('did not pause'); await p.click('.b-go'); }
      await p.click('.b-close'); await p.waitForFunction(() => !document.querySelector('.popup').open);
      const seen = await p.evaluate(() => window.seen); if (seen[0] !== 'open' || seen[1] !== 'start' || seen.at(-1) !== 'exit') say('events ' + seen);
    } catch (e) { say(e.message.split('\n')[0]); }
    await ctx.close();
  };
  const [part, parts] = (process.env.SHARD || '1/1').split('/').map(Number), queue = process.env.ONLY ? process.env.ONLY.split(',') : list.filter((_, i) => i % parts === part - 1); await Promise.all([...Array(4)].map(async () => { while (queue.length) await one(queue.shift()); }));
  await browser.close(); site.close(); assert.deepEqual(bad, []);
});
