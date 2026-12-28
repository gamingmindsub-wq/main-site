/* Loads the real Tag Manager container on the built site and prints every hit it tries to send to Google Analytics.
   The hits are answered on this PC, so nothing reaches the reports.  node gtm.probe.mjs   (needs internet) */
import { chromium } from 'playwright-core';
import { website, SITE } from './servers.mjs';
const site = await website({}), browser = await chromium.launch({ channel: 'chrome' });
const visit = async (path, act, consent = 'yes') => {
  const ctx = await browser.newContext(), hits = [], loads = [];
  await ctx.addInitScript(c => localStorage.setItem('gml-consent', c), consent);
  await ctx.route(/^https?:\/\/(?!localhost)/, r => {
    const u = new URL(r.request().url());
    if (u.host === 'www.googletagmanager.com') { loads.push(u.pathname + '?id=' + u.searchParams.get('id')); return r.continue(); }
    if (u.pathname.includes('/collect')) { const base = Object.fromEntries(u.searchParams), body = r.request().postData(); for (const l of body ? body.split('\r\n') : ['']) { const q = { ...base, ...Object.fromEntries(new URLSearchParams(l)) }; hits.push([q.en, q.tid, q.dl, 'game=' + (q['ep.game_id'] || ''), 'secs=' + (q['epn.duration_seconds'] ?? ''), 'signals=' + (q.are === undefined ? '' : q.are), 'keys=' + Object.keys(q).filter(k => /dbg|debug|dma|npa|gcs|_ng|ngs/.test(k)).map(k => k + ':' + q[k]), 'n=' + q._s, 'dbg=' + (q['ep.debug_mode'] || q._dbg || ''), 'personal=' + Object.keys(q).filter(k => /^(em|ph|ecid|uid|ec_mode)$/.test(k))].join('  ')); } return r.fulfill({ status: 204, headers: { 'access-control-allow-origin': SITE, 'access-control-allow-credentials': 'true' } }); }
    return r.abort();
  });
  const p = await ctx.newPage(); p.on('pageerror', e => console.log('PAGE ERROR', e.message)); await p.goto(SITE + path); await p.waitForTimeout(2500); if (act) await act(p); await p.waitForTimeout(6000);
  console.log('\n' + path + ' (' + consent + ')\n  loaded: ' + (loads.join(', ') || 'nothing') + '\n  ' + (hits.join('\n  ') || 'no hits')); await ctx.close();
};
await Promise.all([
  visit('/games.html?ga_debug=1', async p => { await p.click('[data-filter=arcade]'); await p.waitForTimeout(1500); await p.click('.card[data-slug=wing-it]'); await p.waitForSelector('.stage.on'); await p.click('.b-pause'); await p.click('.b-go'); await p.click('.b-close'); }),
  visit('/contact.html?x=secret&utm_source=news&ga_debug=1', async p => { await p.evaluate(() => { document.querySelectorAll('#contact-form input, #contact-form textarea').forEach(i => { i.value = 'someone@example.test'; i.dispatchEvent(new Event('change', { bubbles: true })); }); document.querySelector('#contact-form').addEventListener('submit', e => { e.preventDefault(); e.stopImmediatePropagation(); }, true); }); await p.click('#contact-form button'); }),
  visit('/games/lion-barber.html'), visit('/index.html', null, 'no')]);
await browser.close(); site.close();
