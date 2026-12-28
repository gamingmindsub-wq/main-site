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
  p.on('pageerror', e => { if (path !== '/admin/#new') errors.push(path + ': ' + e.message); }); // there, broken games are tried on purpose
  p.on('console', m => { if (/not (loaded|saved|updated)|not available/.test(m.text()) && !o.quiet) errors.push(path + ': ' + m.text()); if (/Content Security Policy/.test(m.text())) errors.push(path + ': ' + m.text()); });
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
  let p = await open('/games.html', { quiet: true }); await p.waitForTimeout(800); assert.equal((await slugs(p, 'main')).length, 114);
  await p.click('.card[data-slug=sudoku]'); await p.waitForSelector('.popup[open]'); await p.context().close();
  api.state.down = false;
  // The last known list is still used while the database is down
  await status('sudoku', 'draft'); p = await open('/games.html', { quiet: true }); await listed(p); api.state.down = true;
  await p.evaluate(() => localStorage.setItem('gml-catalog', JSON.stringify({ ...JSON.parse(localStorage.getItem('gml-catalog')), at: 0 }))); await p.reload(); await listed(p);
  assert.equal((await slugs(p, 'main')).length, 113); await p.context().close(); api.state.down = false; await status('sudoku', 'published');
  await api.db.query("update games set status = 'draft'"); p = await open('/games.html', { quiet: true }); await p.waitForTimeout(800); assert.equal((await slugs(p, 'main')).length, 114); await p.context().close();
  await api.db.query("update games set status = 'published'");
});

test('analytics: nothing before consent, nothing after no, nothing on kids\' pages', async () => {
  let p = await open('/index.html'); await p.waitForSelector('.consent'); assert.equal(await p.evaluate(() => typeof window.gtag + document.querySelectorAll('script[src*=googletagmanager]').length), 'undefined0');
  await shot(p, 'consent'); await p.click('.consent button:nth-child(2)'); await p.reload(); await p.waitForTimeout(400);
  assert.equal(await p.$('.consent'), null); assert.equal(await p.evaluate(() => typeof window.gtag), 'undefined');
  assert.equal(await p.getByText(/cookie/i).count(), 0);
  await p.goto(SITE + '/privacy.html'); await p.click('#choice [data-consent]'); await p.click('.consent button:nth-child(1)'); assert.equal(await p.evaluate(() => typeof window.gtag), 'function');
  // Once enabled it is never asked again, on any page
  for (const f of ['/games.html', '/games/sudoku.html', '/about.html', '/index.html']) { await p.goto(SITE + f); await p.waitForFunction(() => window.gtag); assert.equal(await p.$('.consent'), null, f); assert.equal(await p.getByText(/cookie/i).count(), 0, f); }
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

const signIn = async (p, email, pass = PASSWORD) => { await p.fill('input[type=email]', email); await p.fill('input[type=password]', pass); await p.click('.gate .go'); };
test('admin: sign-in is needed, and only administrators get in', async () => {
  const p = await open('/admin/'); await p.waitForSelector('.gate form');
  await signIn(p, 'admin@example.test', 'wrong'); await p.waitForFunction(() => /do not match/.test(document.querySelector('.error').textContent));
  await signIn(p, 'other@example.test'); await p.waitForFunction(() => /not an administrator/.test(document.querySelector('.error').textContent)); assert.equal(await p.$('.frame'), null);
  await shot(p, 'admin-login'); await signIn(p, 'admin@example.test'); await p.waitForSelector('.tiles'); assert.deepEqual(await p.$$eval('.tile b', l => l.map(x => x.textContent)), ['114', '114', '0', '0', '2']); await shot(p, 'admin-overview');
  await p.reload(); await p.waitForSelector('.tiles'); await p.click('.foot button'); await p.waitForSelector('.gate'); assert.equal(await p.getByText(/create an account|sign up/i).count(), 0); await p.fill('input[type=password]', 'abc'); await p.click('.eye'); assert.equal(await p.locator('.secret input').getAttribute('type'), 'text'); await p.click('.eye'); assert.equal(await p.locator('.secret input').getAttribute('type'), 'password'); await p.context().close();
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
  await f('Title').fill('Test Game!'); assert.equal(await f('Slug').inputValue(), 'test-game'); assert.equal(await p.getByLabel(/^Game script/).inputValue(), 'assets/js/games/test-game.js');
  await f('Category').selectOption('io'); await p.locator('fieldset:has-text("Publishing") select').selectOption('published');
  await p.setInputFiles('input[type=file][accept^=image]', { name: 'evil.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('<script>alert(1)</script>') }); await toast('not a JPG');
  await p.setInputFiles('input[type=file][accept^=image]', new URL('../assets/img/wing-it.jpg', import.meta.url).pathname.slice(1)); await p.waitForSelector('.preview img');
  await p.click('.end .go'); await toast('not on the website yet'); assert.equal(await row('test-game'), undefined); assert.equal(api.files.size, 0);
  site.extra.set('/games/test-game.html', '<button data-play="test-game">'); site.extra.set('/assets/js/games/test-game.js', "GML.register('test-game', {})");
  await shot(p, 'admin-edit'); await p.click('.end .go'); await toast('Test Game! was saved'); const g = await row('test-game'); assert.equal(g.status, 'published'); assert.match(g.thumbnail_url, /game-thumbnails\/[a-z0-9-]+\.jpg$/); assert.equal(api.files.size, 1);
  const pub = await open('/multiplayer-io-games.html'); await listed(pub); assert.ok((await slugs(pub, 'main')).includes('test-game')); await pub.waitForFunction(() => { const i = document.querySelector('.card[data-slug=test-game] img'); i.scrollIntoView(); return i.naturalWidth === 800; }); await pub.context().close();
  // Edit, clash, new picture, delete
  await p.fill('input[type=search]', 'test game'); await p.click('tbody >> text=Edit'); await f('Slug').fill('sudoku'); await p.click('.end .go'); await toast('already uses this slug'); await f('Slug').fill('test-game');
  await p.setInputFiles('input[type=file][accept^=image]', new URL('../assets/img/sky-stack.jpg', import.meta.url).pathname.slice(1)); await p.waitForSelector('.preview img[alt="New picture"]'); await p.click('.end .go'); await toast('was saved'); assert.equal(api.files.size, 1); assert.notEqual((await row('test-game')).thumbnail_url, g.thumbnail_url);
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
  for (const path of ['/login.html', '/signup.html']) { await api.db.query('update site_settings set accounts_on = true'); const p = await open(path, { context }); await p.waitForSelector('.auth form'); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), path); await shot(p, 'phone' + path.replace(/\W/g, '-')); await p.context().close(); }
  { const p = await open('/games/sudoku.html', { context }); await p.waitForSelector('.guest-hint'); await p.click('.poster'); await p.waitForSelector('.guest'); await shot(p, 'phone-guest'); await p.context().close(); await api.db.query('update site_settings set accounts_on = false'); }
  for (const path of ['/index.html', '/games.html', '/games/attic-tidy.html', '/privacy.html']) { const p = await open(path, { context }); await p.waitForSelector('.consent'); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), path); await shot(p, 'phone' + path.replace(/\W/g, '-')); await p.context().close(); }
  const p = await open('/admin/', { context }); await signIn(p, 'admin@example.test');
  for (const v of ['overview', 'games', 'new', 'categories', 'featured', 'files', 'players', 'signin', 'settings']) { await p.waitForSelector('.menu'); if (v !== 'overview') { await p.click('.menu'); await p.waitForSelector('nav', { state: 'visible' }); await p.click('nav a[href="#' + v + '"]'); await p.waitForSelector('nav', { state: 'hidden' }); } await p.waitForTimeout(250); const small = await p.$$eval('main button:not(.switch), main .button, main select, main input:not([type=checkbox]):not(.sr)', l => l.filter(e => e.offsetParent && e.getBoundingClientRect().height < 44).map(e => e.outerHTML.slice(0, 80))); assert.deepEqual(small, [], v + ': big enough to tap'); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), v); await shot(p, 'phone-admin-' + v); }
  await p.context().close();
});

const TINY = `/*TEST GAME*/ GML.register('tiny-tap', { title: 'Tiny Tap', hint: 'Tap the red circle.', create(api) { let n = 0; const S = GML.kit.load('tiny', { all: 0 }); return { start() { n = 0; }, step() {}, tap() { n++; S.all++; GML.kit.save('tiny', S); api.add(1); if (n > 30) api.over(); }, draw(c) { c.fillStyle = '#ffd'; c.fillRect(0, 0, api.W, api.H); GML.kit.disc(c, api.W / 2, api.H / 2, 60, '#e33'); GML.ui.text(c, String(S.all), api.W / 2, api.H / 2, 40, '#fff'); } }; } });/*END*/`;
const js = (code, name = 'my.js') => ({ name, mimeType: 'text/javascript', buffer: Buffer.from(code) });
const accounts = v => api.db.query('update site_settings set accounts_on = $1', [v]);
const kept = p => p.evaluate(() => Object.keys(localStorage).filter(k => /^gml-(best|save)/.test(k)));
const saves = async email => (await api.db.query('select s.* from player_saves s join auth.users u on u.id = s.user_id where u.email = $1 order by game_key', [email])).rows;

test('uploads: only the script is needed, and bad scripts are refused', async () => {
  const p = await open('/admin/#new'); await signIn(p, 'admin@example.test'); await p.waitForSelector('.upload');
  const up = async f => { await p.setInputFiles('input[accept^=".js"]', f); await p.waitForFunction(() => /\b(good|bad)\b/.test(document.querySelector('.trial-say').className), null, { timeout: 20000 }); const t = await p.textContent('.trial-say'); return t; };
  for (const [code, why] of [["fetch('/x')", /internet/], ["localStorage.x = 1", /kit\.save/], ["const a = 1;", /does not call/], ["GML.register('a', {", /did not pass/], ["GML.register('a', { title: 'A', hint: 'b', create() { throw new Error('boom'); } })", /boom/], [TINY.replace('tiny-tap', 'sudoku'), /already used by Sudoku/]]) { assert.match(await up(js(code)), why); await p.evaluate(() => { document.querySelector('.trial-say').className = ''; }); }
  assert.match(await up(js(TINY.replace('api.add(1);', "api.add(1); try { window['local' + 'Storage'].x = 1; api.score(500); } catch (e) {}"))), /works/);
  const seal = await p.frames()[1].evaluate(() => { const out = {}; for (const [k, f] of Object.entries({ store: () => localStorage.length, cookie: () => document.cookie, up: () => parent.document.title })) try { f(); out[k] = 'open'; } catch (e) { out[k] = 'sealed'; } return out; }); assert.deepEqual(seal, { store: 'sealed', cookie: 'sealed', up: 'sealed' });
  await p.evaluate(() => { document.querySelector('.trial-say').className = ''; }); assert.match(await up(js(TINY)), /works.*picture was taken/); await shot(p, 'admin-upload');
  assert.equal(await p.getByLabel(/^Title/).inputValue(), 'Tiny Tap'); assert.equal(await p.getByLabel(/^Game page/).inputValue(), 'games/tiny-tap.html');
  await p.getByLabel(/^Category/).first().selectOption('io'); await p.locator('fieldset:has-text("Publishing") select').selectOption('published'); await p.click('.end .go');
  await p.waitForFunction(() => /was saved/.test(document.getElementById('toast').textContent)); assert.equal(api.files.size, 2);
  const first = (await api.db.query("select * from games where script_key = 'tiny-tap'")).rows[0]; assert.match(first.script_path, /game-scripts\/tiny-tap\.[0-9a-f]{8}\.js$/);
  // The page is there without a page file, and the game plays
  let v = await open('/games/tiny-tap.html'); await v.waitForSelector('.poster[data-play=tiny-tap]'); assert.equal(await v.textContent('h1'), 'Tiny Tap'); assert.equal(await v.getAttribute('link[rel=canonical]', 'href'), 'https://www.gamingmindlabs.com/games/tiny-tap.html'); assert.equal((await v.$$('.cards .card')).length, 5); await shot(v, 'uploaded-game-page');
  await v.click('.poster'); await v.waitForSelector('.stage.on'); await v.click('.stage'); assert.equal(await v.textContent('.hud b'), '1'); await v.context().close();
  v = await open('/multiplayer-io-games.html'); await listed(v); await v.click('.card[data-slug=tiny-tap]'); await v.waitForSelector('.popup[open]'); await v.context().close();
  v = await open('/games/no-such-game.html'); await v.waitForSelector('.gone'); assert.equal(await v.getAttribute('meta[name=robots]', 'content'), 'noindex'); await v.context().close();
  // A new version replaces the script under the same name
  await p.fill('input[type=search]', 'tiny tap'); await p.click('tbody >> text=Edit'); await p.waitForSelector('.upload'); assert.match(await up(js(TINY.replace("title: 'Tiny", "title: 'Big"))), /works/); await p.click('.end .go'); await p.waitForSelector('tbody');
  const second = (await api.db.query("select * from games where script_key = 'tiny-tap'")).rows[0]; assert.notEqual(second.script_path, first.script_path); assert.equal(second.name, 'Tiny Tap'); await p.context().close();
});

test('uploads: the prompt for an AI is copied, and its own example passes the upload test', async () => {
  const p = await open('/admin/#new', { context: { permissions: ['clipboard-read', 'clipboard-write'] } }); await signIn(p, 'admin@example.test'); await p.waitForSelector('.prompt');
  await p.getByLabel(/^Your game idea/).fill('A snail that delivers cakes'); await p.click('.prompt .go'); await p.waitForFunction(() => /prompt is copied/.test(document.getElementById('toast').textContent));
  const text = (await p.evaluate(() => navigator.clipboard.readText())).replace(/\r/g, ''); await shot(p, 'admin-prompt');
  assert.match(text, /A snail that delivers cakes/); assert.match(text, /Tic-Tac-Toe/); assert.match(text, /Puzzle and brain games/); assert.ok(!/undefined|\[object/.test(text));
  const code = text.slice(text.indexOf("GML.register('pond-hop'"), text.indexOf('BEFORE YOU ANSWER'));
  await p.setInputFiles('input[accept^=".js"]', js(code, 'pond-hop.js')); await p.waitForFunction(() => /\b(good|bad)\b/.test(document.querySelector('.trial-say').className), null, { timeout: 20000 }); assert.match(await p.textContent('.trial-say'), /works/); await shot(p, 'admin-prompt-example');
  // Every helper the prompt names really exists
  const v = await open('/games/sudoku.html'), used = [...new Set(text.match(/GML\.(kit|ui)\.\w+/g))]; assert.ok(used.length > 15); assert.deepEqual(await v.evaluate(l => l.filter(n => typeof n.split('.').slice(1).reduce((o, k) => o && o[k], GML) !== 'function'), used), []); await v.context().close(); await p.context().close();
});

test('accounts off: games save in the browser as before, and nothing asks for an account', async () => {
  await accounts(false); const p = await open('/games/sudoku.html'); await listed(p); await p.waitForTimeout(300);
  assert.equal(await p.$('.nav .me'), null); assert.equal(await p.$('.guest-hint'), null); await p.evaluate(() => GML.store.set('gml-best-sudoku', 7)); assert.deepEqual(await kept(p), ['gml-best-sudoku']);
  await p.goto(SITE + '/signup.html'); await p.waitForSelector('.auth h1'); assert.match(await p.textContent('.auth h1'), /not open yet/); await p.context().close();
});

test('a guest is asked to sign up, keeps the score when they do, and nothing stays in the browser', async () => {
  await accounts(true); await api.db.query('update site_settings set login_google = true');
  const ctx = await browser.newContext({ viewport: { width: 1360, height: 900 } }), p = await open('/games/tiny-tap.html', { ctx }); await p.waitForSelector('.guest-hint'); await shot(p, 'guest-hint');
  await p.click('.poster'); await p.waitForSelector('.popup .guest'); await p.waitForSelector('.stage.on'); for (let i = 0; i < 4; i++) await p.click('.stage'); await shot(p, 'guest-in-game');
  assert.deepEqual(await kept(p), []);
  await p.click('.guest >> text=Sign up free'); await p.waitForSelector('.auth-box[open]'); assert.equal(await p.isVisible('.popup .over'), true); await shot(p, 'guest-signup');
  await p.getByLabel(/^Name/).fill('Pip papa'); await p.getByLabel('Country code').selectOption('IN'); await p.getByLabel('Phone number').fill('12345'); await p.getByLabel('Email').fill('pip@example.test'); await p.getByLabel('Password').fill('short'); await p.click('.auth .btn'); assert.equal(await p.$eval('.auth-box', d => d.open), true); assert.match(await p.textContent('.over strong'), /Paused/);
  await p.getByLabel('Password').fill('longer-password'); await p.check('.tick input'); await p.click('.auth form > .btn'); await p.waitForTimeout(300); assert.equal(await p.$eval('.auth-box', d => d.open), true, 'a wrong phone number is refused'); await p.getByLabel('Phone number').fill('98765 43210'); await p.click('.auth form > .btn'); await p.waitForSelector('.auth-box', { state: 'detached' }); await p.waitForSelector('.popup .guest', { state: 'detached' });
  await p.click('.b-go'); await p.click('.stage'); assert.equal(await p.textContent('.hud b'), '5'); await p.click('.b-close'); await p.waitForTimeout(500);
  let mine = await saves('pip@example.test'); assert.equal(mine.length, 1); assert.equal(mine[0].best, 5); assert.deepEqual(mine[0].data, { tiny: { all: 5 } }); assert.deepEqual(await kept(p), []);
  assert.equal((await api.db.query("select p.phone from profiles p join auth.users u on u.id = p.user_id where u.email = 'pip@example.test'")).rows[0].phone, '+919876543210'); assert.ok(!(await p.evaluate(() => JSON.stringify(localStorage))).includes('9876543210'), 'the phone number is not kept in the browser');
  await p.goto(SITE + '/account.html#games'); await p.waitForSelector('.mine .card'); assert.match(await p.textContent('.mine .card small'), /5/); assert.match(await p.textContent('h1'), /Pip papa/); await shot(p, 'account'); await ctx.close();
  // Another device, with older scores in its browser: progress is there, old scores move over, and leave the browser
  const c2 = await browser.newContext(), q = await open('/login.html', { ctx: c2 }); await q.evaluate(() => { localStorage.setItem('gml-best-wing-it', '12'); localStorage.setItem('gml-best-tiny-tap', '2'); localStorage.setItem('gml-save-fossils', '{"coins":9}'); }); await q.waitForSelector('.auth form'); await shot(q, 'login');
  await q.getByLabel('Email').fill('pip@example.test'); await q.getByLabel('Password').fill('wrong-password'); await q.click('.auth form > .btn'); await q.waitForSelector('.auth-say.bad'); await q.getByLabel('Password').fill('longer-password'); await q.click('.auth form > .btn'); await q.waitForSelector('.mine'); await q.waitForTimeout(500);
  mine = await saves('pip@example.test'); assert.deepEqual(mine.map(r => [r.game_key, r.best]), [['fossil-diggers', 0], ['tiny-tap', 5], ['wing-it', 12]]); assert.deepEqual(mine[0].data, { fossils: { coins: 9 } }); assert.deepEqual(await kept(q), []);
  await q.goto(SITE + '/games/tiny-tap.html'); await q.waitForSelector('.poster[data-play]'); await q.click('.poster'); await q.waitForSelector('.stage.on'); assert.equal(await q.textContent('.hud span:nth-of-type(2) b'), '5'); await q.click('.stage'); await q.click('.b-close'); await q.waitForTimeout(400); assert.deepEqual((await saves('pip@example.test'))[1].data, { tiny: { all: 6 } });
  // Logging out leaves nothing; deleting removes everything
  await q.goto(SITE + '/account.html#delete'); await q.waitForSelector('.mine'); await q.click('.btn.danger'); await q.click('.btn.danger'); await q.waitForURL(/index\.html/); assert.deepEqual(await saves('pip@example.test'), []); assert.equal(await q.evaluate(() => localStorage.getItem('gml-player')), null); await c2.close();
});

test('accounts: the menu, the full profile and a new password', async () => {
  await accounts(true); const p = await open('/login.html'); await p.getByLabel('Email').fill('other@example.test'); await p.getByLabel('Password').fill(PASSWORD); await p.click('.auth form > .btn'); await p.waitForSelector('.mine .todo'); await shot(p, 'profile-empty');
  await p.getByLabel(/^Name/).fill('Olga Other'); await p.getByLabel('Country code').selectOption('GB'); await p.getByLabel('Phone number').fill('07911 123456'); await p.getByLabel('City').fill('Leeds'); await p.getByLabel('Country', { exact: true }).selectOption('GB'); await p.click('text=Save profile'); await p.waitForFunction(() => /is saved/.test(document.querySelector('.profile .auth-say').textContent));
  const row = (await api.db.query("select * from profiles where city = 'Leeds'")).rows[0]; assert.equal(row.phone, '+447911123456'); assert.equal(row.country, 'GB'); assert.equal(await p.textContent('.who h1'), 'Olga Other'); assert.equal(await p.$('.todo'), null);
  await p.reload(); await p.waitForSelector('.profile'); assert.equal(await p.getByLabel('Phone number').inputValue(), '7911123456'); assert.equal(await p.getByLabel(/^Name/).inputValue(), 'Olga Other'); await shot(p, 'profile');
  await p.goto(SITE + '/index.html'); await p.waitForSelector('.nav details.me'); await p.click('.nav details.me summary'); await shot(p, 'account-menu'); await p.click('.mini >> text=Change password'); await p.waitForSelector('#new-password'); await shot(p, 'password');
  const fill = async (a, b, c) => { const i = p.locator('#new-password .box input'); await i.nth(0).fill(a); await i.nth(1).fill(b); await i.nth(2).fill(c); await p.click('#new-password .btn'); }, says = re => p.waitForFunction(x => new RegExp(x).test(document.querySelector('#new-password .auth-say').textContent), re);
  await fill('wrong', 'a-new-password', 'a-new-password'); await says('current password is not right'); await fill(PASSWORD, 'a-new-password', 'another-one'); await says('not the same'); await fill(PASSWORD, 'a-new-password', 'a-new-password'); await says('new password is set');
  await p.click('.nav details.me summary'); await p.click('.mini >> text=Log out'); await p.waitForURL(/index/); await p.goto(SITE + '/login.html'); await p.getByLabel('Email').fill('other@example.test'); await p.getByLabel('Password').fill('a-new-password'); await p.click('.auth form > .btn'); await p.waitForSelector('.mine'); await p.context().close();
});

test('videos: add, replace and remove in the admin, and they play on cards, pages and phones', async () => {
  const at = n => new URL('./clip-' + n + '.mp4', import.meta.url).pathname.slice(1), row = async () => (await api.db.query("select preview_url v from games where slug = 'wing-it'")).rows[0].v, films = () => [...api.files.keys()].filter(k => k.endsWith('.mp4'));
  const p = await open('/admin/#files'), toast = re => p.waitForFunction(x => new RegExp(x).test(document.getElementById('toast').textContent), re); await signIn(p, 'admin@example.test'); await p.waitForSelector('.film'); await p.fill('input[type=search]', 'wing it'); assert.equal(await p.locator('.film').count(), 1); const card = p.locator('.film [data-file=video]');
  await card.locator('input').setInputFiles({ name: 'x.mp4', mimeType: 'video/mp4', buffer: Buffer.from('not a video at all') }); await toast('not an MP4'); assert.equal(films().length, 0);
  await card.locator('input').setInputFiles(at('a')); await toast('is saved'); const first = await row(); assert.match(first, /game-previews\/wing-it\.[0-9a-f]{8}\.mp4$/); await p.waitForSelector('.film video'); await shot(p, 'admin-files');
  await card.locator('input').setInputFiles(at('b')); await p.waitForFunction(v => document.querySelector('.film video').src !== v, first); assert.notEqual(await row(), first); assert.equal(films().length, 1);
  // On a computer it plays when pointed at, on its page, and on a phone by itself
  let v = await open('/arcade-games.html'); await listed(v); await v.hover('.card[data-slug=wing-it]'); await v.waitForSelector('.card[data-slug=wing-it] video.on', { timeout: 8000 }); await v.context().close();
  v = await open('/games/wing-it.html'); await v.waitForSelector('video.clip', { state: 'visible' }); assert.equal(await v.getAttribute('video.clip', 'src'), await row()); await v.context().close();
  v = await open('/games/sudoku.html'); await listed(v); await v.waitForTimeout(200); assert.equal(await v.isVisible('video.clip'), false); await v.context().close();
  v = await open('/arcade-games.html', { context: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } }); await listed(v); assert.equal(await v.$('.card video'), null); await v.locator('.card[data-slug=wing-it]').first().scrollIntoViewIfNeeded(); await v.evaluate(() => { document.querySelector('.card[data-slug=wing-it]').scrollIntoView({ block: 'center' }); }); await v.waitForSelector('.card[data-slug=wing-it] video.on', { timeout: 8000 }); assert.equal(await v.locator('.card video').count(), 1); await shot(v, 'phone-preview'); await v.context().close();
  // Remove, and once more from the edit form
  await card.locator('.danger').click(); await p.click('dialog .danger'); await toast('was removed');
  // The script and the picture: download, replace, and back to the original
  const wing = async () => (await api.db.query("select script_path s, thumbnail_url t from games where slug = 'wing-it'")).rows[0], part = n => p.locator('.film [data-file=' + n + ']'), { readFileSync: rd } = await import('node:fs'), code = rd(new URL('../assets/js/games/wing-it.js', import.meta.url), 'utf8');
  const [got] = await Promise.all([p.waitForEvent('download'), part('script').getByText('Download').click()]); assert.equal(got.suggestedFilename(), 'wing-it.js'); assert.equal(rd(await got.path(), 'utf8'), code);
  await part('script').locator('input').setInputFiles(js(TINY)); await toast('is for a game called'); assert.equal((await wing()).s, 'assets/js/games/wing-it.js');
  await part('script').locator('input').setInputFiles(js(code + '\n// newer', 'wing-it.js')); await toast('script of Wing It is saved'); assert.match((await wing()).s, /game-scripts\/wing-it\.[0-9a-f]{8}\.js$/);
  await part('script').getByText('Original').click(); await p.click('dialog .danger'); await toast('original script of Wing It is back'); assert.equal((await wing()).s, 'assets/js/games/wing-it.js');
  await part('picture').locator('input').setInputFiles(new URL('../assets/img/sky-stack.jpg', import.meta.url).pathname.slice(1)); await toast('picture of Wing It is saved'); assert.match((await wing()).t, /game-thumbnails/); await part('picture').getByText('Original').click(); await p.click('dialog .danger'); await toast('original picture'); assert.equal((await wing()).t, 'assets/img/wing-it.jpg'); assert.equal(await row(), null); assert.equal(films().length, 0);
  await p.click('.film a'); await p.waitForSelector('.form'); await p.setInputFiles('input[accept^=video]', at('a')); await p.waitForSelector('.preview video'); await p.click('.end .go'); await p.waitForSelector('tbody'); assert.equal(films().length, 1); await p.fill('input[type=search]', 'wing it'); await p.click('tbody >> text=Edit'); await p.click('text=Remove video'); await p.click('.end .go'); await p.waitForSelector('tbody'); await p.waitForTimeout(300); assert.equal(await row(), null); assert.equal(films().length, 0); await p.context().close();
});

test('children are not asked to sign up, and their pages are not counted', async () => {
  await accounts(true); await api.db.query('update site_settings set login_google = true');
  const p = await open('/games/lion-barber.html', { consent: true }); await listed(p); await p.waitForSelector('.nav .me', { state: 'attached' }); assert.equal(await p.$('.guest-hint'), null); assert.equal(await p.isVisible('a.join'), false); await p.click('.poster'); await p.waitForSelector('.popup[open]'); await p.waitForTimeout(300); assert.equal(await p.$('.guest'), null); await p.context().close();
  await api.db.query("update games set category = 'kids' where script_key = 'tiny-tap'"); const q = await open('/games/tiny-tap.html', { consent: true }); await q.waitForSelector('.poster[data-play]'); await q.waitForTimeout(300); assert.equal(await q.evaluate(() => typeof window.gtag), 'undefined'); assert.equal(await q.$('.guest-hint'), null); await q.context().close();
  const s = await open('/signup.html', { consent: true }); await s.waitForSelector('.auth form'); assert.equal(await s.evaluate(() => typeof window.gtag), 'undefined'); assert.equal((await s.$$('.with')).length, 1); await shot(s, 'signup'); await s.context().close();
});

test('admin: players, administrators and sign-in switches', async () => {
  const p = await open('/admin/#signin'), toast = re => p.waitForFunction(s => new RegExp(s).test(document.getElementById('toast').textContent), re); await signIn(p, 'admin@example.test'); await p.waitForSelector('.switch'); await shot(p, 'admin-signin');
  const flip = n => p.click('.switch[aria-label="' + n + '"]'); await api.db.query('update site_settings set login_google = false'); await p.reload(); await p.waitForSelector('.switch');
  await flip('Google'); await toast('not set up in Supabase'); api.state.google = true; await p.reload(); await p.waitForSelector('.switch'); await flip('Google'); await toast('Google is on'); assert.equal((await api.db.query('select login_google v from site_settings')).rows[0].v, true); await p.waitForSelector('.switch[aria-label=Google][aria-checked=true]'); await flip('Google'); await toast('Google is off');
  await p.click('nav >> text=Players'); await p.waitForSelector('.face'); await shot(p, 'admin-players'); await p.fill('input[type=search]', 'other@'); await p.waitForFunction(() => document.querySelectorAll('.face').length === 1);
  await p.click('text=Make administrator'); await p.click('dialog .danger'); await toast('administrator now'); await p.click('text=Remove administrator'); await p.click('dialog .danger'); await toast('no longer'); await p.context().close();
});

test('no page threw an error or broke the admin security policy', () => assert.deepEqual(errors, []));
