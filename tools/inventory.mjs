/* Reads the site's own files, checks every game and writes:
     docs/game-inventory.csv   the full list of games
     supabase/seed.sql         the first import into the database
   Run from the project folder:  node tools/inventory.mjs           (check and write)
                                 node tools/inventory.mjs --check   (check only)
   Nothing here is invented: every value is copied from the existing pages. */
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';

const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const here = f => existsSync(new URL('../' + f, import.meta.url));
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const plain = s => s.replace(/<[^>]+>/g, '').replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (all, e) =>
  e[0] === '#' ? String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : +e.slice(1)) : ENT[e] ?? all).trim();
const pick = (s, re) => { const m = s.match(re); return m ? plain(m[1]) : ''; };

const list = read('games.html'), home = read('index.html'), problems = [];

// Categories: key and short name from the buttons on the games page, full name and page from the menu
const menu = [...home.split('class="drop"')[1].split('</details>')[0].matchAll(/<a href="([^"]+)".*?<\/svg>(.*?)<\/a>/gs)].map(m => ({ page: m[1], name: plain(m[2]) }));
const chips = [...list.matchAll(/data-filter="([^"]+)"[^>]*>(.*?)<\/button>/g)].filter(m => m[1] !== 'all').map(m => ({ slug: m[1], short: plain(m[2]) }));
const categories = chips.map((c, i) => ({ ...c, ...menu[i], sort: (i + 1) * 10 }));
for (const c of categories) if (!c.page || !here(c.page) || !c.name.startsWith(c.short)) problems.push('category ' + c.slug + ' does not match the menu');

const featured = new Set([...home.split('Good places to start')[1].split('</section>')[0].matchAll(/data-slug="([^"]+)"/g)].map(m => m[1]));

const games = [...list.matchAll(/<a class="card"([^>]*)>(.*?)<\/a>/gs)].map(([, head, body]) => {
  const slug = head.match(/data-slug="([^"]+)"/)[1], types = head.match(/data-type="([^"]+)"/)[1].split(' ');
  const g = { slug, name: pick(body, /<b>(.*?)<\/b>/s), label: pick(body, /<small>(.*?)<\/small>/s), thumb: body.match(/src="([^"]+)"/)[1], page: head.match(/href="([^"]+)"/)[1], script: 'assets/js/games/' + slug + '.js', featured: featured.has(slug) };
  for (const f of [g.page, g.script, g.thumb]) if (!here(f)) problems.push(slug + ': missing ' + f);
  if (!here(g.page) || !here(g.script)) return g;
  const page = read(g.page), crumb = page.match(/class="crumbs".*?<\/a>.*?<a href="\.\.\/([^"]+)"/s)?.[1];
  g.category = categories.find(c => c.page === crumb)?.slug;
  g.second = types.find(t => t !== g.category) || null;
  g.description = pick(page, /<p class="lead"[^>]*>(.*?)<\/p>/s);
  g.seoTitle = pick(page, /<title>(.*?)<\/title>/s);
  g.seoText = pick(page, /<meta name="description" content="([^"]*)"/);
  if (!g.category || !types.includes(g.category)) problems.push(slug + ': category on the page and on the card differ');
  if (pick(page, /<h1>(.*?)<\/h1>/s) !== g.name) problems.push(slug + ': name on the page and on the card differ');
  if (!page.includes('data-play="' + slug + '"')) problems.push(slug + ': page has no Play button for this game');
  if (!read(g.script).includes("GML.register('" + slug + "'")) problems.push(slug + ': script does not register this game');
  if (!here('assets/preview/' + slug + '.mp4')) problems.push(slug + ': no preview clip');
  for (const k of ['name', 'description', 'seoTitle', 'seoText', 'label']) if (!g[k]) problems.push(slug + ': no ' + k);
  return g;
});

const known = new Set(games.map(g => g.slug));
for (const f of readdirSync(new URL('../games', import.meta.url))) if (f.endsWith('.html') && !known.has(f.slice(0, -5))) problems.push('games/' + f + ' is not listed in games.html');
for (const f of readdirSync(new URL('../assets/js/games', import.meta.url))) if (f.endsWith('.js') && !known.has(f.slice(0, -3))) problems.push('assets/js/games/' + f + ' is not listed in games.html');
if (known.size !== games.length) problems.push('a slug is listed twice');

console.log(games.length + ' games, ' + categories.length + ' categories, ' + featured.size + ' featured, ' + problems.length + ' problems');
problems.forEach(p => console.log('  - ' + p));
if (problems.length) process.exit(1);

if (!process.argv.includes('--check')) {
  const cell = v => /[",\n]/.test(v ?? '') ? '"' + v.replace(/"/g, '""') + '"' : v ?? '';
  writeFileSync(new URL('../docs/game-inventory.csv', import.meta.url), 'number,name,slug,category,second_category,card_label,game_url,script_path,thumbnail_url,is_featured,seo_title,seo_description\n' +
    games.map((g, i) => [String(i + 1), g.name, g.slug, g.category, g.second, g.label, g.page, g.script, g.thumb, String(g.featured), g.seoTitle, g.seoText].map(cell).join(',')).join('\n') + '\n');
  const q = v => v === null || v === undefined ? 'null' : typeof v === 'boolean' || typeof v === 'number' ? String(v) : "'" + v.replace(/'/g, "''") + "'";
  const row = l => '  (' + l.map(q).join(', ') + ')';
  writeFileSync(new URL('../supabase/seed.sql', import.meta.url), `-- First import of the ${games.length} existing games. Written by tools/inventory.mjs from the site's own pages.
-- Safe to run again: records that already exist are left as they are.
begin;

insert into public.categories (slug, name, short_name, page_url, sort_order) values
${categories.map(c => row([c.slug, c.name, c.short, c.page, c.sort])).join(',\n')}
on conflict do nothing;

insert into public.games (slug, name, card_label, description, category, second_category, thumbnail_url, game_url, script_path, status, is_featured, sort_order, seo_title, seo_description) values
${games.map(g => row([g.slug, g.name, g.label, g.description, g.category, g.second, g.thumb, g.page, g.script, 'published', g.featured, 100, g.seoTitle, g.seoText])).join(',\n')}
on conflict do nothing;

commit;
`);
}
