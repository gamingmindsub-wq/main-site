import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { supabaseStandIn, website, SITE, API, PASSWORD } from './servers.mjs';

const SHOTS = process.env.SHOTS; if (SHOTS) mkdirSync(SHOTS, { recursive: true });
let api, site, browser;
const errors = [];
const open = async (path, o = {}) => {
  const ctx = o.ctx || await browser.newContext({ viewport: { width: 1360, height: 900 }, ...o.context });
  await ctx.route(/^https?:\/\/(?!localhost)/, r => r.abort()); // nothing leaves this PC
  if (o.consent) await ctx.addInitScript(() => localStorage.setItem('gml-consent', 'yes'));
  const p = await ctx.newPage();
  p.on('pageerror', e => errors.push(path + ': ' + e.message));
  p.on('console', m => { if (/Content Security Policy/.test(m.text())) errors.push(path + ': ' + m.text()); });
  await p.goto(SITE + path); return p;
};
const listed = p => p.waitForFunction(() => window.GML_CATALOG);
const slugs = (p, sel) => p.$$eval(sel + ' .card[data-slug]', l => l.filter(c => !c.hidden).map(c => c.dataset.slug));
const status = (slug, s) => api.db.query('update games set status = $2 where slug = $1', [slug, s]);
const shot = (p, name) => SHOTS && p.screenshot({ path: SHOTS + '/' + name + '.png' });
const events = p => p.evaluate(() => (window.dataLayer || []).map(a => [...a]).filter(a => a[0] === 'event').map(a => ({ name: a[1], ...a[2] })));

before(async () => {
  api = await supabaseStandIn();
  site = await website({ SUPABASE_URL: API, SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_test', GA4_MEASUREMENT_ID: 'G-TEST12345' });
  browser = await chromium.launch({ channel: 'chrome' });
});
after(async () => { await browser.close(); site.close(); api.close(); });

test('with everything published, no list on any page changes', async () => {
  for (const f of ['index', 'games', 'arcade-games', 'racing-car-games', 'shooting-action-games', 'multiplayer-io-games', 'puzzle-brain-games', 'adventure-platformer-games', 'simulation-management-games', 'sports-games', 'casual-clicker-games', 'dress-up-creative-kids-games', 'games/attic-tidy']) {
    const html = readFileSync(new URL('../' + f + '.html', import.meta.url), 'utf8').replace(/<script.*?<\/script>/gs, '');
    const strip = s => s.replace(/ data-words="[^"]*"/g, '');
    const p = await open('/' + f + '.html'), read = () => [...document.querySelectorAll('main .cards')].map(e => [...e.children].map(c => [c.dataset.slug, c.dataset.type, c.pathname, c.querySelector('img').src, c.querySelector('b').textContent, c.querySelector('small').textContent].join('|')));
    await listed(p); const now = await p.evaluate(read), text = await p.evaluate(() => document.querySelector('main').innerText);
    const plain = await (await browser.newContext({ javaScriptEnabled: false })).newPage(); await plain.route(/^https?:\/\/(?!localhost)/, r => r.abort());
    await plain.goto(SITE + '/' + f + '.html'); assert.deepEqual(now, await plain.evaluate(read), f);
    assert.equal(text, await p.evaluate(() => document.querySelector('main').innerText)); assert.ok(strip(html));
    await p.context().close(); await plain.context().close();
  }
});

test('unpublished games leave lists, search, featured, the next button and their own page', async () => {
  await status('goose-patrol', 'draft'); await status('sky-stack', 'disabled'); await status('tic-tac-toe', 'draft');
  let p = await open('/games.html'); await listed(p);
  let all = await slugs(p, 'main'); assert.equal(all.length, 111); assert.ok(!all.includes('goose-patrol'));
  assert.match(await p.textContent('main .lead'), /^111 games/);
  await p.fill('#q', 'goose'); assert.equal(await p.isVisible('.none'), true); await p.context().close();
  p = await open('/index.html'); await listed(p);
  assert.ok(!(await slugs(p, 'main')).includes('goose-patrol'));
  assert.notEqual(await p.getAttribute('.screen', 'data-play'), 'sky-stack'); assert.equal((await p.$$('.strip:nth-of-type(4) .card')).length, 6);
  await shot(p, 'home-hero-replaced'); await p.context().close();
  p = await open('/shooting-action-games.html'); await listed(p); assert.equal((await slugs(p, 'main')).includes('goose-patrol'), false); await p.context().close();
  p = await open('/games/goose-patrol.html'); await p.waitForSelector('.gone');
  assert.equal(await p.isVisible('.poster'), false); assert.equal(await p.getAttribute('meta[name=robots]', 'content'), 'noindex'); await shot(p, 'game-unavailable');
  // It comes back without clearing anything once published again
  await status('goose-patrol', 'published'); await p.evaluate(() => localStorage.setItem('gml-catalog', JSON.stringify({ ...JSON.parse(localStorage.getItem('gml-catalog')), at: 0 })));
  await p.reload(); await p.waitForSelector('.poster', { state: 'visible' }); assert.equal(await p.$('.gone'), null);
  await p.context().close();
  // Memory Match comes just before Tic-Tac-Toe in the engine's order
  p = await open('/games/memory-match.html'); await listed(p); await p.click('.poster'); await p.waitForSelector('.popup .b-next', { state: 'attached' });
  assert.equal(await p.textContent('.popup .b-next'), 'Try Brick Breaker'); await p.context().close();
  await status('sky-stack', 'published'); await status('tic-tac-toe', 'published');
});

test('names, pictures, text, order, categories and new games follow the database', async () => {
  await api.db.exec(`update games set name = 'Sudoku <b>Plus</b>', description = 'New text', seo_title = 'New title', seo_description = 'New meta', sort_order = 1, thumbnail_url = 'assets/img/wing-it.jpg', is_featured = true where slug = 'sudoku';
    insert into categories (slug, name, short_name) values ('word', 'Word games', 'Word');
    insert into games (name, slug, card_label, category, thumbnail_url, game_url, script_path, status) values ('Brand New', 'brand-new', 'Spelling', 'word', 'assets/img/wing-it.jpg', 'games/brand-new.html', 'assets/js/games/brand-new.js', 'published');`);
  let p = await open('/games.html'); await listed(p);
  assert.equal((await slugs(p, 'main'))[0], 'sudoku'); assert.equal(await p.textContent('.card[data-slug=sudoku] b'), 'Sudoku <b>Plus</b>'); assert.match(await p.getAttribute('.card[data-slug=sudoku] img', 'src'), /wing-it/);
  await p.click('[data-filter=word]'); assert.deepEqual(await slugs(p, 'main'), ['brand-new']);
  await p.click('[data-filter=all]'); await p.fill('#q', 'spelling'); assert.deepEqual(await slugs(p, 'main'), ['brand-new']); await p.context().close();
  p = await open('/index.html'); await listed(p); assert.equal((await slugs(p, 'main .band:nth-of-type(2)'))[0], 'sudoku'); await p.context().close();
  p = await open('/games/sudoku.html'); await p.waitForFunction(() => document.title === 'New title');
  assert.equal(await p.textContent('.play .lead'), 'New text'); assert.equal(await p.getAttribute('meta[name=description]', 'content'), 'New meta'); assert.equal(await p.getAttribute('link[rel=canonical]', 'href'), 'https://www.gamingmindlabs.com/games/sudoku.html');
  await p.click('.poster'); assert.equal(await p.textContent('.popup .hud strong'), 'Sudoku <b>Plus</b>'); await p.context().close();
  await api.db.exec("delete from games where slug = 'brand-new'; delete from categories where slug = 'word'; update games set name = 'Sudoku', sort_order = 100, is_featured = false, thumbnail_url = 'assets/img/sudoku.svg' where slug = 'sudoku'");
});

test('a database that is down or empty leaves the page as it was', async () => {
  api.state.down = true;
  let p = await open('/games.html'); await p.waitForTimeout(800); assert.equal((await slugs(p, 'main')).length, 114);
  await p.click('.card[data-slug=sudoku]'); await p.waitForSelector('.popup[open]'); await p.context().close();
  api.state.down = false;
  // The last known list is still used while the database is down
  await status('sudoku', 'draft'); p = await open('/games.html'); await listed(p); api.state.down = true;
  await p.evaluate(() => localStorage.setItem('gml-catalog', JSON.stringify({ ...JSON.parse(localStorage.getItem('gml-catalog')), at: 0 }))); await p.reload(); await listed(p);
  assert.equal((await slugs(p, 'main')).length, 113); await p.context().close(); api.state.down = false; await status('sudoku', 'published');
  await api.db.query("update games set status = 'draft'"); p = await open('/games.html'); await p.waitForTimeout(800); assert.equal((await slugs(p, 'main')).length, 114); await p.context().close();
  await api.db.query("update games set status = 'published'");
});

test('analytics: nothing before consent, nothing after no, nothing on kids\' pages', async () => {
  let p = await open('/index.html'); await p.waitForSelector('.consent'); assert.equal(await p.evaluate(() => typeof window.gtag + document.querySelectorAll('script[src*=googletagmanager]').length), 'undefined0');
  await shot(p, 'consent'); await p.click('.consent button:nth-child(2)'); await p.reload(); await p.waitForTimeout(400);
  assert.equal(await p.$('.consent'), null); assert.equal(await p.evaluate(() => typeof window.gtag), 'undefined');
  await p.click('.legal [data-consent]'); await p.click('.consent button:nth-child(1)'); assert.equal(await p.evaluate(() => typeof window.gtag), 'function');
  await listed(p); await p.click('.card[data-slug=lion-barber]'); await p.waitForSelector('.popup[open]'); assert.deepEqual(await events(p), []); await p.context().close();
  p = await open('/games/lion-barber.html', { consent: true }); await p.waitForTimeout(400); assert.equal(await p.evaluate(() => typeof window.gtag), 'undefined'); await p.context().close();
  const ctx = await browser.newContext(); await ctx.addInitScript(() => Object.defineProperty(navigator, 'globalPrivacyControl', { value: true }));
  p = await open('/index.html', { ctx, consent: true }); await p.waitForTimeout(400); assert.equal(await p.evaluate(() => typeof window.gtag), 'undefined'); await ctx.close();
});

test('analytics: each game event is sent once, in order, with its facts', async () => {
  const p = await open('/games.html?utm_source=news&email=someone@example.test', { consent: true }); await listed(p); await p.waitForFunction(() => window.gtag);
  const configs = await p.evaluate(() => dataLayer.map(a => [...a]).filter(a => a[0] === 'config')); assert.equal(configs.length, 1); assert.equal(configs[0][2].page_location, SITE + '/games.html?utm_source=news'); assert.equal(configs[0][2].allow_google_signals, false);
  const began = Date.now(); await p.click('.card[data-slug=wing-it]'); await p.waitForSelector('.stage.on', { timeout: 5000 });
  await p.click('.b-pause'); await p.waitForTimeout(3000); await p.click('.b-go'); await p.keyboard.press(' '); // Wing It waits for a first tap
  await p.waitForFunction(() => document.querySelector('.over strong').textContent === 'Game over' && !document.querySelector('.over').hidden, null, { timeout: 20000 }); const wall = (Date.now() - began) / 1000;
  await p.waitForTimeout(600); await p.click('.b-go'); await p.click('.b-close');
  const e = await events(p); assert.deepEqual(e.map(x => x.name), ['game_card_click', 'game_open', 'game_start', 'game_pause', 'game_resume', 'game_over', 'game_start', 'game_exit']);
  for (const x of e) { assert.equal(x.game_id, 'wing-it'); assert.equal(x.game_name, 'Wing It'); assert.equal(x.game_category, 'arcade'); assert.equal(x.device_type, 'desktop'); }
  const over = e[5]; assert.equal(typeof over.score, 'number'); assert.ok(over.duration_seconds >= 1 && over.duration_seconds < wall - 2, 'time in pause is not counted'); assert.equal(new Set(e.slice(1).map(x => x.play_session_id)).size, 1);
  // A broken tag never reaches the player
  await p.evaluate(() => { window.gtag = () => { throw new Error('tag broke'); }; }); await p.click('.card[data-slug=wing-it]'); await p.waitForSelector('.stage.on', { timeout: 5000 }); await p.context().close();
});

const signIn = async (p, email, pass = PASSWORD) => { await p.fill('input[type=email]', email); await p.fill('input[type=password]', pass); await p.click('.gate button'); };
test('admin: sign-in is needed, and only administrators get in', async () => {
  const p = await open('/admin/'); await p.waitForSelector('.gate form');
  await signIn(p, 'admin@example.test', 'wrong'); await p.waitForFunction(() => /do not match/.test(document.querySelector('.error').textContent));
  await signIn(p, 'other@example.test'); await p.waitForFunction(() => /not an administrator/.test(document.querySelector('.error').textContent)); assert.equal(await p.$('.frame'), null);
  await shot(p, 'admin-login'); await signIn(p, 'admin@example.test'); await p.waitForSelector('.tiles'); assert.deepEqual(await p.$$eval('.tile b', l => l.map(x => x.textContent)), ['114', '114', '0', '0']); await shot(p, 'admin-overview');
  await p.reload(); await p.waitForSelector('.tiles'); await p.click('.foot button'); await p.waitForSelector('.gate'); await p.context().close();
});

test('admin: filter, publish, feature, add with picture, edit, delete, categories', async () => {
  const p = await open('/admin/#games'); await signIn(p, 'admin@example.test'); await p.waitForSelector('tbody tr'); assert.equal((await p.$$('tbody tr')).length, 114); await shot(p, 'admin-games');
  const toast = re => p.waitForFunction(s => new RegExp(s).test(document.getElementById('toast').textContent), re);
  const row = async slug => (await api.db.query('select * from games where slug = $1', [slug])).rows[0];
  await p.selectOption('.filters select >> nth=0', 'racing'); assert.equal((await p.$$('tbody tr')).length, 11); await p.selectOption('.filters select >> nth=0', '');
  await p.fill('input[type=search]', 'sudoku'); assert.equal((await p.$$('tbody tr')).length, 1);
  await p.click('text=Unpublish'); await toast('off the website'); assert.equal((await row('sudoku')).status, 'draft');
  await p.click('button:text-is("Publish")'); await toast('is on the website'); assert.equal((await row('sudoku')).status, 'published');
  await p.click('button:text-is("Disable")'); await toast('is disabled'); await p.click('button:text-is("Enable")'); await toast('enabled as a draft'); await p.click('button:text-is("Publish")'); await toast('is on the website');
  await p.click('.star'); await toast('now featured'); assert.equal((await row('sudoku')).is_featured, true); await p.click('.star'); await toast('no longer');
  // New game
  await p.click('nav >> text=Add New Game'); const f = label => p.getByLabel(label, { exact: false }).first();
  await f('Title').fill('Test Game!'); assert.equal(await f('Slug').inputValue(), 'test-game'); assert.equal(await f('Game script').inputValue(), 'assets/js/games/test-game.js');
  await f('Category').selectOption('io'); await p.locator('fieldset:has-text("Publishing") select').selectOption('published');
  await p.setInputFiles('input[type=file]', { name: 'evil.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('<script>alert(1)</script>') }); await toast('not a JPG');
  await p.setInputFiles('input[type=file]', new URL('../assets/img/wing-it.jpg', import.meta.url).pathname.slice(1)); await p.waitForSelector('.preview img');
  await p.click('.end .go'); await toast('not on the website yet'); assert.equal(await row('test-game'), undefined); assert.equal(api.files.size, 0);
  site.extra.set('/games/test-game.html', '<button data-play="test-game">'); site.extra.set('/assets/js/games/test-game.js', "GML.register('test-game', {})");
  await shot(p, 'admin-edit'); await p.click('.end .go'); await toast('Test Game! was saved'); const g = await row('test-game'); assert.equal(g.status, 'published'); assert.match(g.thumbnail_url, /game-thumbnails\/[a-z0-9-]+\.jpg$/); assert.equal(api.files.size, 1);
  const pub = await open('/multiplayer-io-games.html'); await listed(pub); assert.ok((await slugs(pub, 'main')).includes('test-game')); await pub.waitForFunction(() => { const i = document.querySelector('.card[data-slug=test-game] img'); i.scrollIntoView(); return i.naturalWidth === 800; }); await pub.context().close();
  // Edit, clash, new picture, delete
  await p.fill('input[type=search]', 'test game'); await p.click('tbody >> text=Edit'); await f('Slug').fill('sudoku'); await p.click('.end .go'); await toast('already uses this slug'); await f('Slug').fill('test-game');
  await p.setInputFiles('input[type=file]', new URL('../assets/img/sky-stack.jpg', import.meta.url).pathname.slice(1)); await p.waitForSelector('.preview img[alt="New picture"]'); await p.click('.end .go'); await toast('was saved'); assert.equal(api.files.size, 1); assert.notEqual((await row('test-game')).thumbnail_url, g.thumbnail_url);
  await p.waitForSelector('tbody'); await p.click('tbody >> text=Delete'); await p.waitForSelector('dialog'); await p.click('dialog >> text=Cancel'); assert.ok(await row('test-game')); await p.click('tbody >> text=Delete'); await p.click('dialog .danger'); await toast('was deleted'); assert.equal(await row('test-game'), undefined); assert.equal(api.files.size, 0);
  // Categories
  await p.click('nav >> text=Categories'); await p.waitForSelector('.cats'); await shot(p, 'admin-categories'); const add = p.locator('main > .cat'); await add.getByLabel('Name', { exact: true }).first().fill('Word games'); await add.getByLabel('Short name').fill('Word'); await add.locator('button').click(); await toast('Word games was saved'); assert.equal((await p.$$('.cats .cat')).length, 11);
  assert.equal(await p.locator('.cats .cat').first().locator('.danger').isDisabled(), true); await p.locator('.cats .cat').last().locator('.danger').click(); await p.click('dialog .danger'); await toast('Word games was deleted');
  // Rights taken away in the middle of a session
  await p.click('nav >> text=Featured'); await p.waitForSelector('.star'); await api.db.query('delete from admin_users'); await p.click('.star'); await toast('Nothing was changed'); await p.context().close();
  await api.db.query("insert into admin_users (user_id) values ('11111111-1111-4111-8111-111111111111')");
});

test('phone layouts do not scroll sideways', async () => {
  const context = { viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true };
  for (const path of ['/index.html', '/games.html', '/games/attic-tidy.html', '/privacy.html']) { const p = await open(path, { context }); await p.waitForSelector('.consent'); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), path); await shot(p, 'phone' + path.replace(/\W/g, '-')); await p.context().close(); }
  const p = await open('/admin/', { context }); await signIn(p, 'admin@example.test');
  for (const v of ['overview', 'games', 'new', 'categories', 'featured', 'settings']) { await p.waitForSelector('nav'); await p.evaluate(v => { location.hash = v; }, v); await p.waitForTimeout(200); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), v); await shot(p, 'phone-admin-' + v); }
  await p.context().close();
});

test('no page threw an error or broke the admin security policy', () => assert.deepEqual(errors, []));
