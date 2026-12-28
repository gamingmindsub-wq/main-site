/* Game manager. Every change goes through Supabase with the signed-in person's own session, and the database
   decides whether it is allowed (row level security in supabase/migrations). Hiding a button here is never the protection. */
(() => {
  'use strict';
  const C = window.GML_CONFIG || {}, app = document.getElementById('app'), BUCKET = 'game-thumbnails';
  const STATUS = { published: 'Published', draft: 'Draft', disabled: 'Disabled' };

  // Builds elements. Text always goes in as text, never as HTML.
  const h = (tag, props = {}, ...kids) => {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (v === undefined || v === null || v === false) continue;
      if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k in el && k !== 'list' && k !== 'form') el[k] = v;
      else el.setAttribute(k, v === true ? '' : v);
    }
    el.append(...kids.flat().filter(k => k !== null && k !== undefined && k !== false));
    return el;
  };
  let toastTimer;
  const toast = (text, bad) => {
    const t = document.getElementById('toast');
    t.textContent = text; t.className = bad ? 'show bad' : 'show';
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.className = ''; }, bad ? 9000 : 3500);
  };

  if (!C.supabaseUrl || !C.supabaseKey) {
    app.replaceChildren(h('main', { className: 'gate' }, h('h1', {}, 'Not connected yet'), h('p', {}, 'Add SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY to the hosting settings and deploy again. The steps are in docs/cms-setup.md.')));
    return;
  }
  const db = supabase.createClient(C.supabaseUrl, C.supabaseKey);
  let games = [], cats = [], email = '', filter = { q: '', cat: '', status: '' }, dirty = false;

  // ---------- Talking to the database ----------

  const EXPLAIN = [
    [/games_slug_key/, 'Another game already uses this slug.'], [/games_game_url_key/, 'Another game already uses this page.'], [/games_script_path_key/, 'Another game already uses this script.'],
    [/games_published_is_complete/, 'A published game needs a picture, a category, a page and a script.'], [/games_two_categories_differ/, 'The second category must be different from the first.'],
    [/foreign key/, 'This category still has games in it. Move them first.'], [/categories_(pkey|name_key|page_url_key)/, 'Another category already uses this name, key or page.'],
    [/check constraint "(\w+?)_(\w+?)_check"/, m => 'The database did not accept the ' + m[2].replace(/_/g, ' ') + '.'],
    [/row-level security|permission denied|JWT/i, 'Your account is not allowed to do that. Sign in again.'], [/fetch/i, 'No connection to the database. Nothing was changed.']
  ];
  const fail = error => {
    for (const [re, say] of EXPLAIN) { const m = error.message.match(re); if (m) return new Error(typeof say === 'string' ? say : say(m)); }
    return new Error(error.message);
  };
  // A change the database refuses by row level security comes back as "0 rows", so that counts as a failure too
  const run = async query => {
    const { data, error } = await query;
    if (error) throw fail(error);
    if (Array.isArray(data) && !data.length) throw new Error('Nothing was changed. The record is gone or your account is not allowed to change it.');
    return data;
  };
  const load = async () => {
    const [g, c] = await Promise.all([db.from('games').select('*').order('sort_order').order('name'), db.from('categories').select('*').order('sort_order').order('name')]);
    if (g.error || c.error) throw fail(g.error || c.error);
    games = g.data; cats = c.data;
  };
  const attempt = async (work, done) => {
    try { await work(); if (done) toast(done); return true; } catch (e) { toast(e.message, true); return false; }
  };
  const change = async (g, patch, done) => {
    if (await attempt(async () => {
      if (patch.status === 'published') await checkFiles({ ...g, ...patch });
      await run(db.from('games').update(patch).eq('id', g.id).select('id')); await load();
    }, done)) draw();
  };

  // A game can only go live when its page and script are already deployed on the website
  async function checkFiles(g) {
    if (!g.thumbnail_url || !g.category || !g.game_url || !g.script_path) throw new Error('A published game needs a picture, a category, a page and a script.');
    const get = async path => {
      const r = await fetch('/' + path, { cache: 'no-store' }).catch(() => null);
      if (!r || !r.ok) throw new Error('/' + path + ' is not on the website yet. Deploy the file first, then publish.');
      return r.text();
    };
    const key = g.script_path.split('/').pop().slice(0, -3), [page, script] = await Promise.all([get(g.game_url), get(g.script_path)]);
    if (!page.includes('data-play="' + key + '"')) throw new Error('/' + g.game_url + ' has no Play button for "' + key + '".');
    if (!new RegExp('GML\\.register\\(\\s*[\'"`]' + key + '[\'"`]').test(script)) throw new Error('/' + g.script_path + ' does not register a game called "' + key + '".');
  }

  // ---------- Pictures ----------

  const src = t => !t ? '' : /^https?:/.test(t) ? t : '/' + t;
  const thumb = (g, cls = 'thumb') => g.thumbnail_url ? h('img', { className: cls, src: src(g.thumbnail_url), alt: '', loading: 'lazy' }) : h('span', { className: cls + ' none' }, 'No picture');
  // Checks what the file really is (not just its name), then redraws it at card size. Redrawing also drops hidden data.
  async function picture(file) {
    if (file.size > 10 * 1048576) throw new Error('That picture is over 10 MB. Choose a smaller one.');
    const b = new Uint8Array(await file.slice(0, 12).arrayBuffer()), is = (at, ...v) => v.every((x, i) => b[at + i] === x);
    if (!is(0, 0xFF, 0xD8, 0xFF) && !is(0, 0x89, 0x50, 0x4E, 0x47) && !(is(0, 0x52, 0x49, 0x46, 0x46) && is(8, 0x57, 0x45, 0x42, 0x50))) throw new Error('That is not a JPG, PNG or WebP picture.');
    const img = await createImageBitmap(file).catch(() => { throw new Error('That picture is damaged and cannot be opened.'); });
    const c = document.createElement('canvas'); c.width = 800; c.height = 600;
    const k = Math.max(800 / img.width, 600 / img.height), w = img.width * k, t = img.height * k, x = c.getContext('2d');
    x.fillStyle = '#fff'; x.fillRect(0, 0, 800, 600); x.drawImage(img, (800 - w) / 2, (600 - t) / 2, w, t);
    const blob = await new Promise(ok => c.toBlob(ok, 'image/jpeg', .86));
    if (!blob) throw new Error('That picture could not be converted.');
    return blob;
  }
  const upload = async blob => {
    const name = crypto.randomUUID() + '.jpg', { error } = await db.storage.from(BUCKET).upload(name, blob, { contentType: 'image/jpeg', cacheControl: '31536000' });
    if (error) throw new Error('The picture was not uploaded: ' + fail(error).message);
    return db.storage.from(BUCKET).getPublicUrl(name).data.publicUrl;
  };
  const dropPicture = async url => {
    const at = '/object/public/' + BUCKET + '/';
    if (url && url.includes(at)) await db.storage.from(BUCKET).remove([url.split(at)[1]]).catch(() => {}); // a leftover picture does no harm
  };

  // ---------- Small parts ----------

  const catName = s => (cats.find(c => c.slug === s) || {}).name || 'No category';
  const pill = s => h('span', { className: 'pill ' + s }, STATUS[s]);
  const head = (title, ...right) => h('header', { className: 'head' }, h('h1', { tabIndex: -1 }, title), h('div', { className: 'row' }, right));
  const field = (label, input, note) => h('label', { className: 'field' }, h('span', {}, label), input, note && h('small', {}, note));
  const options = (list, value, empty) => [empty !== undefined && h('option', { value: '' }, empty), ...list.map(([v, t]) => h('option', { value: v, selected: v === value }, t))];
  const catOptions = (value, empty) => options(cats.map(c => [c.slug, c.name]), value, empty);
  const slugify = s => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const ask = (title, text, label) => new Promise(ok => {
    const d = h('dialog', { onclose: () => { d.remove(); ok(d.returnValue === 'yes'); } }, h('h2', {}, title), h('p', {}, text),
      h('div', { className: 'row' }, h('button', { type: 'button', className: 'danger', onclick: () => d.close('yes') }, label), h('button', { type: 'button', autofocus: true, onclick: () => d.close('') }, 'Cancel')));
    document.body.append(d); d.showModal();
  });
  const remove = async g => {
    if (!await ask('Delete ' + g.name + '?', 'This removes the record and any picture uploaded here, and cannot be undone. The game files stay on your hosting, but the page will say the game is not available. To hide a game for a while, disable it instead.', 'Delete game')) return false;
    if (!await attempt(async () => { await run(db.from('games').delete().eq('id', g.id).select('id')); await dropPicture(g.thumbnail_url); await load(); }, g.name + ' was deleted.')) return false;
    return true;
  };

  // ---------- Pages ----------

  const table = list => list.length ? h('table', {},
    h('thead', {}, h('tr', {}, ['Game', 'Category', 'Status', 'Featured', 'Order', 'Actions'].map(t => h('th', { scope: 'col' }, t)))),
    h('tbody', {}, list.map(g => h('tr', {},
      h('td', { className: 'game' }, thumb(g), h('div', {}, h('a', { href: '#edit/' + g.id }, g.name), h('small', {}, g.slug))),
      h('td', { 'data-label': 'Category' }, catName(g.category), g.second_category && h('small', {}, 'also ' + catName(g.second_category))),
      h('td', { 'data-label': 'Status' }, pill(g.status)),
      h('td', { 'data-label': 'Featured' }, h('button', { type: 'button', className: 'star', 'aria-pressed': String(g.is_featured), 'aria-label': (g.is_featured ? 'Stop featuring ' : 'Feature ') + g.name, onclick: () => change(g, { is_featured: !g.is_featured }, g.is_featured ? g.name + ' is no longer featured.' : g.name + ' is now featured.') }, g.is_featured ? '★' : '☆')),
      h('td', { 'data-label': 'Order' }, String(g.sort_order)),
      h('td', { className: 'acts' },
        h('a', { className: 'button', href: '#edit/' + g.id, 'aria-label': 'Edit ' + g.name }, 'Edit'),
        g.status === 'disabled'
          ? h('button', { type: 'button', 'aria-label': 'Enable ' + g.name, onclick: () => change(g, { status: 'draft' }, g.name + ' is enabled as a draft. Publish it when you are ready.') }, 'Enable')
          : [g.status === 'published'
              ? h('button', { type: 'button', 'aria-label': 'Unpublish ' + g.name, onclick: () => change(g, { status: 'draft' }, g.name + ' is off the website.') }, 'Unpublish')
              : h('button', { type: 'button', className: 'go', 'aria-label': 'Publish ' + g.name, onclick: () => change(g, { status: 'published' }, g.name + ' is on the website.') }, 'Publish'),
            h('button', { type: 'button', 'aria-label': 'Disable ' + g.name, onclick: () => change(g, { status: 'disabled' }, g.name + ' is disabled.') }, 'Disable')],
        h('button', { type: 'button', className: 'danger', 'aria-label': 'Delete ' + g.name, onclick: async () => { if (await remove(g)) draw(); } }, 'Delete'))
    )))) : h('p', { className: 'empty' }, 'No games here.');

  const overview = () => {
    const n = s => games.filter(g => g.status === s).length;
    const tile = (label, value, go) => h('a', { className: 'tile', href: '#games', onclick: () => { filter = { q: '', cat: '', status: go }; } }, h('b', {}, String(value)), h('span', {}, label));
    return [head('Overview', h('a', { className: 'button go', href: '#new' }, 'Add new game')),
      h('div', { className: 'tiles' }, tile('Total games', games.length, ''), tile('Published', n('published'), 'published'), tile('Drafts', n('draft'), 'draft'), tile('Disabled', n('disabled'), 'disabled')),
      h('h2', {}, 'Last edited'), table([...games].sort((a, b) => b.updated_at.localeCompare(a.updated_at)).slice(0, 5))];
  };

  const listing = () => {
    const box = h('div'), count = h('p', { className: 'count', role: 'status' });
    const show = () => {
      const words = filter.q.toLowerCase().split(/\s+/).filter(Boolean);
      const list = games.filter(g => (!filter.cat || g.category === filter.cat || g.second_category === filter.cat) && (!filter.status || g.status === filter.status) && words.every(w => (g.name + ' ' + g.slug + ' ' + g.card_label).toLowerCase().includes(w)));
      count.textContent = list.length + (list.length === 1 ? ' game' : ' games'); box.replaceChildren(table(list));
    };
    const set = k => e => { filter[k] = e.target.value; show(); };
    show();
    return [head('All games', h('a', { className: 'button go', href: '#new' }, 'Add new game')),
      h('div', { className: 'filters' }, field('Search', h('input', { type: 'search', value: filter.q, placeholder: 'Name, slug or type', oninput: set('q') })),
        field('Category', h('select', { onchange: set('cat') }, catOptions(filter.cat, 'All categories'))),
        field('Status', h('select', { onchange: set('status') }, options(Object.entries(STATUS), filter.status, 'Any status')))), count, box];
  };

  const editor = old => {
    const g = old || { name: '', slug: '', description: '', card_label: '', category: '', second_category: '', game_url: '', script_path: '', thumbnail_url: null, status: 'draft', is_featured: false, sort_order: 100, seo_title: '', seo_description: '' };
    const I = {
      name: h('input', { required: true, maxLength: 80, value: g.name }), slug: h('input', { required: true, maxLength: 80, pattern: '[a-z0-9]+(-[a-z0-9]+)*', title: 'Small letters, numbers and single dashes', value: g.slug }),
      description: h('textarea', { rows: 4, maxLength: 1000, value: g.description }), card_label: h('input', { maxLength: 40, value: g.card_label, placeholder: 'Endless runner' }),
      category: h('select', {}, catOptions(g.category, 'Choose a category')), second_category: h('select', {}, catOptions(g.second_category, 'None')),
      game_url: h('input', { value: g.game_url || '', placeholder: 'games/my-game.html', pattern: 'games/[a-z0-9-]+\\.html', title: 'games/name.html' }), script_path: h('input', { value: g.script_path || '', placeholder: 'assets/js/games/my-game.js', pattern: 'assets/js/games/[a-z0-9-]+\\.js', title: 'assets/js/games/name.js' }),
      status: h('select', {}, options(Object.entries(STATUS), g.status)), is_featured: h('input', { type: 'checkbox', checked: g.is_featured }), sort_order: h('input', { type: 'number', required: true, step: 1, min: -9999, max: 9999, value: String(g.sort_order) }),
      seo_title: h('input', { maxLength: 120, value: g.seo_title }), seo_description: h('textarea', { rows: 3, maxLength: 320, value: g.seo_description })
    };
    const counter = (el, good) => { const s = h('small'), say = () => { s.textContent = el.value.length + ' characters. Search results usually show about ' + good + '.'; }; el.addEventListener('input', say); say(); return s; };
    if (!old) I.name.addEventListener('input', () => { const s = slugify(I.name.value); I.slug.value = s; I.game_url.value = s && 'games/' + s + '.html'; I.script_path.value = s && 'assets/js/games/' + s + '.js'; });
    let blob = null;
    const preview = h('div', { className: 'preview' }, thumb(g, 'big'));
    const file = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', onchange: async () => {
      if (!file.files[0]) return;
      if (await attempt(async () => { blob = await picture(file.files[0]); })) { const img = h('img', { className: 'big', alt: 'New picture', src: URL.createObjectURL(blob) }); img.onload = () => URL.revokeObjectURL(img.src); preview.replaceChildren(img); }
      else file.value = '';
    } });
    const save = h('button', { className: 'go' }, old ? 'Save changes' : 'Add game');
    const form = h('form', { className: 'form', oninput: () => { dirty = true; }, onsubmit: async e => {
      e.preventDefault(); save.disabled = true;
      let sent = null;
      const ok = await attempt(async () => {
        const v = Object.fromEntries(Object.entries(I).map(([k, el]) => [k, k === 'is_featured' ? el.checked : k === 'sort_order' ? +el.value : el.value.trim()]));
        for (const k of ['category', 'second_category', 'game_url', 'script_path']) v[k] = v[k] || null;
        v.thumbnail_url = g.thumbnail_url;
        if (v.status === 'published') await checkFiles({ ...v, thumbnail_url: blob ? 'new' : g.thumbnail_url });
        if (blob) v.thumbnail_url = sent = await upload(blob);
        try { await run(old ? db.from('games').update(v).eq('id', old.id).select('id') : db.from('games').insert(v).select('id')); }
        catch (err) { if (sent) await dropPicture(sent); throw err; }
        if (sent) await dropPicture(g.thumbnail_url);
        dirty = false; await load();
      }, I.name.value + ' was saved.');
      save.disabled = false;
      if (ok) location.hash = '#games';
    } },
      h('fieldset', {}, h('legend', {}, 'Game'), field('Title', I.name), field('Description', I.description, 'The introduction at the top of the game page.'), field('Type of game', I.card_label, 'The small text under the name on the card.'),
        field('Category', I.category), field('Second category', I.second_category, 'Only if the game belongs in two lists.')),
      h('fieldset', {}, h('legend', {}, 'Picture'), preview, field('Upload a picture', file, 'JPG, PNG or WebP. It is cropped to 4:3 and saved at 800 by 600.')),
      h('fieldset', {}, h('legend', {}, 'Publishing'), field('Status', I.status, 'Draft and disabled games are hidden from the website.'), h('label', { className: 'check' }, I.is_featured, ' Feature on the home page'), field('Order', I.sort_order, 'Lower numbers come first. Games with the same number keep the order they have on the website now.')),
      h('fieldset', {}, h('legend', {}, 'Files on the website'), field('Slug', I.slug), field('Game page', I.game_url), field('Game script', I.script_path, 'These files are not uploaded here. Add them to the website project and deploy it first.'),
        h('button', { type: 'button', onclick: () => attempt(() => checkFiles({ category: 'x', thumbnail_url: 'x', game_url: I.game_url.value.trim(), script_path: I.script_path.value.trim() }), 'Both files are on the website and match.') }, 'Check files')),
      h('fieldset', {}, h('legend', {}, 'Search engines'), field('SEO title', I.seo_title), counter(I.seo_title, 60), field('SEO description', I.seo_description), counter(I.seo_description, 155)),
      h('div', { className: 'row end' }, save, h('a', { className: 'button', href: '#games' }, 'Cancel'), old && h('button', { type: 'button', className: 'danger', onclick: async () => { if (await remove(old)) { dirty = false; location.hash = '#games'; } } }, 'Delete game')));
    return [head(old ? 'Edit ' + old.name : 'Add new game', old && old.status === 'published' && old.game_url && h('a', { className: 'button', href: '/' + old.game_url, target: '_blank', rel: 'noopener' }, 'View page')), form];
  };

  const categories = () => {
    const row = c => {
      const name = h('input', { required: true, maxLength: 80, value: c ? c.name : '', 'aria-label': 'Name' }), short = h('input', { required: true, maxLength: 40, value: c ? c.short_name : '', 'aria-label': 'Short name' }), order = h('input', { type: 'number', required: true, step: 1, value: String(c ? c.sort_order : (cats.length + 1) * 10), 'aria-label': 'Order' });
      const used = c && games.filter(g => g.category === c.slug || g.second_category === c.slug).length;
      return h('form', { className: 'cat', onsubmit: async e => {
        e.preventDefault();
        const v = { name: name.value.trim(), short_name: short.value.trim(), sort_order: +order.value };
        if (await attempt(async () => { await run(c ? db.from('categories').update(v).eq('slug', c.slug).select('slug') : db.from('categories').insert({ ...v, slug: slugify(v.short_name) }).select('slug')); await load(); }, v.name + ' was saved.')) draw();
      } }, field('Name', name), field('Button on the games page', short), field('Order', order), h('div', { className: 'row' }, h('button', { className: c ? '' : 'go' }, c ? 'Save' : 'Add category'),
        c && h('button', { type: 'button', className: 'danger', disabled: used > 0, title: used ? 'Move its games first' : '', onclick: async () => {
          if (await ask('Delete ' + c.name + '?', 'No games use this category. This cannot be undone.', 'Delete category') && await attempt(async () => { await run(db.from('categories').delete().eq('slug', c.slug).select('slug')); await load(); }, c.name + ' was deleted.')) draw();
        } }, 'Delete')), c && h('small', {}, used + (used === 1 ? ' game' : ' games') + (c.page_url ? ', page ' + c.page_url : ', shown on the games page only')));
    };
    return [head('Categories'), h('div', { className: 'cats' }, cats.map(c => row(c))), h('h2', {}, 'Add a category'), h('p', {}, 'A new category gets a button on the games page. A page of its own, like the first ten have, is a website file and is added there.'), row(null)];
  };

  const featured = () => {
    const rest = games.filter(g => !g.is_featured), pick = h('select', {}, options(rest.map(g => [g.id, g.name]), '', 'Choose a game'));
    return [head('Featured games'), h('p', {}, 'These are shown under "Good places to start" on the home page. Drafts and disabled games stay hidden even when they are featured.'),
      h('form', { className: 'filters', onsubmit: e => { e.preventDefault(); const g = games.find(x => x.id === pick.value); if (g) change(g, { is_featured: true }, g.name + ' is now featured.'); } }, field('Add a game', pick), h('button', { className: 'go' }, 'Feature')), table(games.filter(g => g.is_featured))];
  };

  const settings = () => {
    const pass = h('input', { type: 'password', autocomplete: 'new-password', required: true, minLength: 12 });
    return [head('Settings'),
      h('dl', {}, [['Signed in as', email], ['Database', C.supabaseUrl], ['Google Analytics', C.ga4Id || 'Not set up']].map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v)))),
      h('p', {}, 'The database address and the Analytics ID are set as environment variables on the hosting, not here.'),
      h('h2', {}, 'Change password'), h('form', { className: 'filters', onsubmit: async e => { e.preventDefault(); if (await attempt(async () => { const { error } = await db.auth.updateUser({ password: pass.value }); if (error) throw error; }, 'Your password was changed.')) pass.value = ''; } }, field('New password', pass, 'At least 12 characters.'), h('button', {}, 'Change password'))];
  };

  // ---------- Frame, address and sign-in ----------

  const MENU = [['overview', 'Overview', overview], ['games', 'All Games', listing], ['new', 'Add New Game', () => editor()], ['categories', 'Categories', categories], ['featured', 'Featured Games', featured], ['settings', 'Settings', settings]];
  let shown = '', signedIn = false;
  function draw(focus) {
    if (!signedIn) return;
    const [page, id] = (location.hash.slice(1) || 'overview').split('/'), g = page === 'edit' && games.find(x => x.id === id), item = MENU.find(m => m[0] === page) || MENU[g ? 1 : 0];
    const y = scrollY; dirty = false; shown = location.hash;
    app.replaceChildren(h('div', { className: 'frame' },
      h('aside', {}, h('a', { className: 'logo', href: '#overview' }, 'Gaming Mind Labs'), h('nav', { 'aria-label': 'Game manager' }, MENU.map(m => h('a', { href: '#' + m[0], 'aria-current': m === item ? 'page' : null }, m[1]))),
        h('div', { className: 'foot' }, h('a', { href: '/', target: '_blank', rel: 'noopener' }, 'Open website'), h('button', { type: 'button', onclick: () => db.auth.signOut() }, 'Sign out'))),
      h('main', {}, g ? editor(g) : item[2]())));
    if (focus) { scrollTo(0, 0); app.querySelector('h1').focus({ preventScroll: true }); } else scrollTo(0, y);
  }
  addEventListener('hashchange', () => {
    if (location.hash === shown) return;
    if (dirty && !confirm('Leave without saving your changes?')) { location.hash = shown; return; }
    draw(true);
  });
  addEventListener('beforeunload', e => { if (dirty) e.preventDefault(); });

  function login(note) {
    signedIn = false; games = []; cats = [];
    const mail = h('input', { type: 'email', required: true, autocomplete: 'username' }), pass = h('input', { type: 'password', required: true, autocomplete: 'current-password' }), say = h('p', { className: 'error', role: 'alert' }, note || ''), go = h('button', { className: 'go' }, 'Sign in');
    app.replaceChildren(h('main', { className: 'gate' }, h('h1', {}, 'Game manager'), h('form', { onsubmit: async e => {
      e.preventDefault(); go.disabled = true; say.textContent = '';
      const { data, error } = await db.auth.signInWithPassword({ email: mail.value, password: pass.value });
      go.disabled = false; pass.value = '';
      if (error) say.textContent = error.status === 400 ? 'That email and password do not match.' : 'Could not sign in: ' + error.message;
      else enter(data.session);
    } }, field('Email', mail), field('Password', pass), say, go)));
  }
  async function enter(session) {
    // The list of administrators only ever shows a person their own entry
    const { data, error } = await db.from('admin_users').select('user_id').eq('user_id', session.user.id);
    if (error) return login('Could not reach the database: ' + error.message);
    if (!data.length) { await db.auth.signOut(); return login('This account is not an administrator.'); }
    try { await load(); } catch (e) { return login(e.message); }
    email = session.user.email; signedIn = true; draw(true);
  }
  db.auth.onAuthStateChange(event => { if (event === 'SIGNED_OUT' && signedIn) login('You are signed out.'); });
  db.auth.getSession().then(({ data }) => data.session ? enter(data.session) : login());
})();
