/* Game manager. Every change goes through Supabase with the signed-in person's own session, and the database
   decides whether it is allowed (row level security in supabase/migrations). Hiding a button here is never the protection. */
(() => {
  'use strict';
  const C = window.GML_CONFIG || {}, app = document.getElementById('app'), BUCKET = 'game-thumbnails', SCRIPTS = 'game-scripts', CLIPS = 'game-previews';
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
  const ICON = { overview: 'M4 4h7v7H4zM13 4h7v4h-7zM13 10h7v10h-7zM4 13h7v7H4z', games: 'M7 7h10a5 5 0 0 1 5 5 5 5 0 0 1-8.500 3.600h-3A5 5 0 1 1 7 7zM7 9.500v5M4.500 12h5M16 11h.01M18.500 13h.01', new: 'M12 4v16M4 12h16', categories: 'M4 5h6l2 3h8v11H4z', featured: 'M12 3l2.700 5.800 6.300.8-4.700 4.300 1.300 6.300L12 17l-5.600 3.200 1.300-6.300L3 9.600l6.300-.8z', files: 'M4 5h6l2 3h8v11H4zM10.500 11v5l4-2.500z', players: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21c0-4 3-6.500 7-6.500s7 2.500 7 6.500M16 3.500a4 4 0 0 1 0 7M18 15c2.500.8 4 3 4 6', signin: 'M14 4h6v16h-6M3 12h12M11 8l4 4-4 4', settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.500v5M9 14.500v5', live: 'M4 12l5 5L20 6', draft: 'M5 19l1-4L16 5l3 3L9 18z', off: 'M6 6l12 12M18 6L6 18' };
  const icon = name => { const NS = 'http://www.w3.org/2000/svg', s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', 'icon'); p.setAttribute('d', ICON[name]); s.append(p); return s; };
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
  const db = supabase.createClient(C.supabaseUrl, C.supabaseKey, { auth: { storageKey: 'gml-admin' } }); // kept apart from a player login on the website
  let games = [], cats = [], switches = {}, playerCount = 0, email = '', userId = '', filter = { q: '', cat: '', status: '' }, dirty = false;

  // ---------- Talking to the database ----------

  const EXPLAIN = [
    [/games_slug_key/, 'Another game already uses this slug.'], [/games_game_url_key/, 'Another game already uses this page.'], [/games_script_(path|key)_key/, 'Another game already uses this script name.'],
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
    const [g, c, s, p] = await Promise.all([db.from('games').select('*').order('sort_order').order('name'), db.from('categories').select('*').order('sort_order').order('name'), db.from('site_settings').select('*'), db.rpc('admin_players')]);
    for (const x of [g, c, s, p]) if (x.error) throw fail(x.error);
    games = g.data; cats = c.data; switches = s.data[0] || {}; playerCount = p.data.length ? +p.data[0].total : 0;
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
      const r = await fetch(isUpload(path) ? path : '/' + path, { cache: 'no-store' }).catch(() => null);
      if (!r || !r.ok) throw new Error((isUpload(path) ? 'The uploaded script' : '/' + path) + ' is not on the website yet. ' + (isUpload(path) ? 'Upload it again.' : 'Upload the game file here, or deploy it first.'));
      return r.text();
    };
    const key = keyOf(g.script_path), [page, script] = await Promise.all([get(g.game_url), get(g.script_path)]);
    // A game without a page file of its own is shown by the shared page, game.html
    if (!page.includes('data-play="' + key + '"') && !page.includes('data-game-page')) throw new Error('/' + g.game_url + ' has no Play button for "' + key + '".');
    if (!new RegExp('GML\\.register\\(\\s*[\'"`]' + key + '[\'"`]').test(script)) throw new Error('The script does not register a game called "' + key + '".');
  }

  // ---------- Game scripts ----------

  const PLACE = C.supabaseUrl + '/storage/v1/object/public/' + SCRIPTS + '/';
  const isUpload = path => !!path && path.startsWith(PLACE), keyOf = path => path.split('/').pop().split('.')[0];
  // A game has no reason to use any of these. This catches mistakes and copied code; the sealed test below does the rest.
  const FORBIDDEN = [[/\b(fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|importScripts)\b/, 'It connects to the internet'], [/\bimport\s*[({"'*\w]/, 'It loads other files'], [/\b(localStorage|sessionStorage|indexedDB)\b|document\s*\.\s*cookie/, 'It uses browser storage. Use GML.kit.save and GML.kit.load, so progress goes to the player\'s account'],
    [/\beval\s*\(|\bnew\s+Function\b|\bFunction\s*\(/, 'It builds code while running'], [/<\s*(script|iframe)|createElement\(\s*['"`](script|iframe)/i, 'It adds scripts or frames'], [/https?:\/\/(?!www\.w3\.org\/)/, 'It contains a web address'], [/\b(top|parent|opener)\s*\.\s*\w|window\s*\.\s*open\s*\(/, 'It reaches outside the game']];
  async function readScript(file) {
    if (!/\.js$/i.test(file.name)) throw new Error('Choose a .js file.');
    if (file.size > 1048576) throw new Error('That file is over 1 MB. A game script is much smaller.');
    const code = await file.text(), plain = code.replace(/\/\*[\s\S]*?\*\/|(^|\s)\/\/[^\n]*/g, ' ');
    for (const [re, why] of FORBIDDEN) if (re.test(plain)) throw new Error('This file was not accepted. ' + why + '.');
    return code;
  }
  // Runs the game in a sealed frame (game-test.html) and waits for its report
  const testScript = (code, place) => new Promise((ok, no) => {
    const frame = h('iframe', { className: 'trial', title: 'Test run of the game', src: '/game-test.html' });
    frame.setAttribute('sandbox', 'allow-scripts');
    const end = fn => { clearTimeout(t); removeEventListener('message', hear); fn(); }, t = setTimeout(() => end(() => { frame.remove(); no(new Error('The test took too long. The game may be stuck in a loop.')); }), 15000);
    const hear = e => {
      if (e.source !== frame.contentWindow || !e.data || !e.data.gmlTest || e.data.late) return;
      if (e.data.ready) return frame.contentWindow.postMessage({ code }, '*');
      end(() => e.data.ok ? ok({ key: e.data.names[0], title: String(e.data.title).slice(0, 80), hint: String(e.data.hint).slice(0, 1000), picture: e.data.picture instanceof Blob ? e.data.picture : null }) : no(new Error('The game did not pass the test. ' + (e.data.errors[0] || ''))));
    };
    addEventListener('message', hear); place.replaceChildren(frame);
  });
  const sendScript = async (key, code) => {
    const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code)))].slice(0, 4).map(b => b.toString(16).padStart(2, '0')).join(''), name = key + '.' + hash + '.js';
    const { error } = await db.storage.from(SCRIPTS).upload(name, new Blob([code], { type: 'text/javascript' }), { contentType: 'text/javascript', cacheControl: '31536000' });
    if (error && !/exists|duplicate/i.test(error.message)) throw new Error('The script was not uploaded: ' + fail(error).message);
    return PLACE + name;
  };
  const dropScript = async path => { if (isUpload(path)) await db.storage.from(SCRIPTS).remove([path.slice(PLACE.length)]).catch(() => {}); };

  // ---------- Preview videos ----------

  const ROOM = C.supabaseUrl + '/storage/v1/object/public/' + CLIPS + '/';
  const shortHash = async bytes => [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].slice(0, 4).map(b => b.toString(16).padStart(2, '0')).join('');
  // Checks that the file really is a short video this browser can play
  async function readClip(file) {
    if (file.size > 10485760) throw new Error('That video is over 10 MB. A few seconds at a small size is enough.');
    const b = new Uint8Array(await file.slice(0, 12).arrayBuffer()), mp4 = String.fromCharCode(...b.slice(4, 8)) === 'ftyp', webm = b[0] === 0x1A && b[1] === 0x45 && b[2] === 0xDF && b[3] === 0xA3;
    if (!mp4 && !webm) throw new Error('That is not an MP4 or WebM video.');
    const v = document.createElement('video'), url = URL.createObjectURL(file);
    try {
      await new Promise((ok, no) => { const t = setTimeout(no, 8000); v.onloadedmetadata = () => { clearTimeout(t); ok(); }; v.onerror = no; v.preload = 'metadata'; v.src = url; }).catch(() => { throw new Error('That video cannot be played. Save it as MP4 (H.264) and try again.'); });
      if (!v.videoWidth) throw new Error('That file has no picture in it.');
      if (v.duration > 30) throw new Error('That video is longer than 30 seconds. Please make it shorter.');
    } finally { v.removeAttribute('src'); URL.revokeObjectURL(url); }
    return { file, end: mp4 ? 'mp4' : 'webm' };
  }
  const sendClip = async (key, clip) => {
    const name = key + '.' + await shortHash(await clip.file.arrayBuffer()) + '.' + clip.end, { error } = await db.storage.from(CLIPS).upload(name, clip.file, { contentType: 'video/' + clip.end, cacheControl: '31536000' });
    if (error && !/exists|duplicate/i.test(error.message)) throw new Error('The video was not uploaded: ' + fail(error).message);
    return ROOM + name;
  };
  const dropClip = async url => { if (url && url.startsWith(ROOM)) await db.storage.from(CLIPS).remove([url.slice(ROOM.length)]).catch(() => {}); };
  const setClip = async (g, file) => {
    const url = file ? await sendClip(keyOf(g.script_path), await readClip(file)) : null;
    if (url === g.preview_url) return;
    try { await run(db.from('games').update({ preview_url: url }).eq('id', g.id).select('id')); } catch (e) { await dropClip(url); throw e; }
    await dropClip(g.preview_url); await load();
  };
  const clipView = (g, cls) => h('video', { className: cls, controls: true, muted: true, loop: true, playsInline: true, preload: 'none', poster: src(g.thumbnail_url), src: g.preview_url, 'aria-label': 'Preview of ' + g.name });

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
  const when = t => t ? new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : 'Never';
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
    if (!await ask('Delete ' + g.name + '?', 'This removes the record and any picture uploaded here, and cannot be undone. A script uploaded here is removed too; files in the website project stay. The page will say the game is not available. To hide a game for a while, disable it instead.', 'Delete game')) return false;
    if (!await attempt(async () => { await run(db.from('games').delete().eq('id', g.id).select('id')); await dropPicture(g.thumbnail_url); await dropScript(g.script_path); await dropClip(g.preview_url); await load(); }, g.name + ' was deleted.')) return false;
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
    const tile = (label, value, go, look, sign) => h('a', { className: 'tile ' + look, href: '#games', onclick: () => { filter = { q: '', cat: '', status: go }; } }, icon(sign), h('b', {}, String(value)), h('span', {}, label));
    const most = Math.max(1, ...cats.map(c => games.filter(g => g.category === c.slug).length));
    return [head('Overview', h('a', { className: 'button go', href: '#new' }, 'Add new game')),
      h('div', { className: 'tiles' }, tile('Total games', games.length, '', 'all', 'games'), tile('Published', n('published'), 'published', 'live', 'live'), tile('Drafts', n('draft'), 'draft', 'draft', 'draft'), tile('Disabled', n('disabled'), 'disabled', 'off', 'off'),
        h('a', { className: 'tile people', href: '#players' }, icon('players'), h('b', {}, String(playerCount)), h('span', {}, 'Players'))),
      h('div', { className: 'two' },
        h('section', { className: 'panel' }, h('h2', {}, 'On the home page'), h('div', { className: 'shelf' }, games.filter(g => g.is_featured && g.status === 'published').map(g => h('a', { href: '#edit/' + g.id, title: g.name }, thumb(g, 'cover'), h('span', {}, g.name))))),
        h('section', { className: 'panel' }, h('h2', {}, 'Games in each category'), h('ul', { className: 'bars' }, cats.map(c => { const k = games.filter(g => g.category === c.slug).length; return h('li', {}, h('a', { href: '#games', onclick: () => { filter = { q: '', cat: c.slug, status: '' }; } }, c.short_name), h('progress', { max: most, value: k, 'aria-hidden': 'true' }), h('b', {}, String(k))); })))),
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

  // A ready-made text for an AI, so the file it writes passes the upload test
  const promptBox = () => {
    const idea = h('textarea', { rows: 3, maxLength: 2000, placeholder: 'A hedgehog delivers pizza on a skateboard. Jump over puddles and catch the slices.' });
    const text = h('textarea', { className: 'prompt-text', readOnly: true, rows: 14, 'aria-label': 'The prompt' }), full = h('details', {}, h('summary', {}, 'Read the prompt'), text);
    const fill = () => { text.value = GML_PROMPT({ idea: idea.value.trim(), names: games.map(g => g.name), categories: cats.map(c => c.name) }); };
    idea.addEventListener('input', fill); fill();
    const copy = h('button', { type: 'button', className: 'go', onclick: async () => {
      try { await navigator.clipboard.writeText(text.value); }
      catch (e) { full.open = true; text.focus(); text.select(); if (!document.execCommand('copy')) return toast('Press Ctrl + C to copy the marked text.', true); }
      copy.textContent = 'Copied'; setTimeout(() => { copy.textContent = 'Copy prompt'; }, 2500); toast('The prompt is copied. Paste it into an AI such as Claude or ChatGPT.');
    } }, 'Copy prompt');
    return h('section', { className: 'panel prompt' }, h('h2', {}, 'Let an AI make the game'),
      h('p', {}, 'Write your idea, copy the prompt and paste it into an AI. Save its answer as a .js file and upload it below.'),
      field('Your game idea', idea, 'Leave it empty and the AI chooses one.'), h('div', { className: 'row' }, copy), full);
  };

  const editor = old => {
    const g = old || { name: '', slug: '', description: '', card_label: '', category: '', second_category: '', game_url: '', script_path: '', thumbnail_url: null, preview_url: null, status: 'draft', is_featured: false, sort_order: 100, seo_title: '', seo_description: '' };
    const I = {
      name: h('input', { required: true, maxLength: 80, value: g.name }), slug: h('input', { required: true, maxLength: 80, pattern: '[a-z0-9]+(-[a-z0-9]+)*', title: 'Small letters, numbers and single dashes', value: g.slug }),
      description: h('textarea', { rows: 4, maxLength: 1000, value: g.description }), card_label: h('input', { maxLength: 40, value: g.card_label, placeholder: 'Endless runner' }),
      category: h('select', {}, catOptions(g.category, 'Choose a category')), second_category: h('select', {}, catOptions(g.second_category, 'None')),
      game_url: h('input', { value: g.game_url || '', placeholder: 'games/my-game.html', pattern: 'games/[a-z0-9-]+\\.html', title: 'games/name.html' }), script_path: h('input', { value: g.script_path || '', placeholder: 'assets/js/games/my-game.js', title: 'assets/js/games/name.js' }),
      status: h('select', {}, options(Object.entries(STATUS), g.status)), is_featured: h('input', { type: 'checkbox', checked: g.is_featured }), sort_order: h('input', { type: 'number', required: true, step: 1, min: -9999, max: 9999, value: String(g.sort_order) }),
      seo_title: h('input', { maxLength: 120, value: g.seo_title }), seo_description: h('textarea', { rows: 3, maxLength: 320, value: g.seo_description })
    };
    const counter = (el, good) => { const s = h('small'), say = () => { s.textContent = el.value.length + ' characters. Search results usually show about ' + good + '.'; }; el.addEventListener('input', say); say(); return s; };
    if (!old) I.name.addEventListener('input', () => { const s = slugify(I.name.value); I.slug.value = s; I.game_url.value = s && 'games/' + s + '.html'; I.script_path.value = s && 'assets/js/games/' + s + '.js'; });
    let blob = null, code = null, madePicture = false;
    const trial = h('div', { className: 'trial-box' }), said = h('p', { className: 'trial-say', role: 'status' }), scriptNow = h('p', { className: 'file-now' }, g.script_path ? 'In use now: ' + g.script_path.split('/').pop() : '');
    const jsFile = h('input', { type: 'file', accept: '.js,text/javascript', onchange: async () => {
      if (!jsFile.files[0]) return;
      code = null; said.className = 'trial-say'; said.textContent = 'Testing the game. This takes a few seconds.'; save.disabled = true;
      try {
        const text = await readScript(jsFile.files[0]), t = await testScript(text, trial);
        if (old && old.script_path && keyOf(old.script_path) !== t.key) throw new Error('This file is for a game called "' + t.key + '". This record belongs to "' + keyOf(old.script_path) + '".');
        const other = games.find(x => x !== old && x.script_path && keyOf(x.script_path) === t.key);
        if (other) throw new Error('"' + t.key + '" is already used by ' + other.name + '. Open that game to upload a new version.');
        code = { text, key: t.key }; dirty = true;
        if (!old) { I.name.value = I.name.value || t.title; I.slug.value = t.key; I.game_url.value = 'games/' + t.key + '.html'; if (!I.description.value) I.description.value = t.hint; }
        I.script_path.value = t.key + '.js (uploaded when you save)'; I.script_path.disabled = true;
        if (t.picture && !blob && !g.thumbnail_url) { blob = await picture(t.picture); madePicture = true; showPicture(); }
        said.className = 'trial-say good'; said.textContent = 'The game works. You can play it here before you save.' + (madePicture ? ' A picture was taken from it; upload your own if you like.' : '');
      } catch (e) { trial.replaceChildren(); jsFile.value = ''; said.className = 'trial-say bad'; said.textContent = e.message; }
      save.disabled = false;
    } });
    const preview = h('div', { className: 'preview' }, thumb(g, 'big'));
    const file = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp', onchange: async () => {
      if (!file.files[0]) return;
      if (await attempt(async () => { blob = await picture(file.files[0]); })) { madePicture = false; showPicture(); }
      else file.value = '';
    } });
    const showPicture = () => { const img = h('img', { className: 'big', alt: 'New picture', src: URL.createObjectURL(blob) }); img.onload = () => URL.revokeObjectURL(img.src); preview.replaceChildren(img); };
    let clip = null, noClip = false;
    const film = h('div', { className: 'preview' }), showFilm = () => {
      const made = clip ? h('video', { className: 'big', controls: true, muted: true, loop: true, playsInline: true, src: URL.createObjectURL(clip.file) }) : g.preview_url && !noClip ? clipView(g, 'big') : h('span', { className: 'big none' }, 'No video');
      film.replaceChildren(made, ...(clip || (g.preview_url && !noClip)) ? [h('button', { type: 'button', className: 'danger', onclick: () => { clip = null; noClip = true; filmFile.value = ''; dirty = true; showFilm(); } }, 'Remove video')] : []);
    };
    const filmFile = h('input', { type: 'file', accept: 'video/mp4,video/webm', onchange: async () => { if (!filmFile.files[0]) return; if (await attempt(async () => { clip = await readClip(filmFile.files[0]); noClip = false; })) showFilm(); else filmFile.value = ''; } });
    showFilm();
    const save = h('button', { className: 'go' }, old ? 'Save changes' : 'Add game');
    const form = h('form', { className: 'form', oninput: () => { dirty = true; }, onsubmit: async e => {
      e.preventDefault(); save.disabled = true;
      let sent = null, sentScript = null, sentClip = null;
      const ok = await attempt(async () => {
        const v = Object.fromEntries(Object.entries(I).map(([k, el]) => [k, k === 'is_featured' ? el.checked : k === 'sort_order' ? +el.value : el.value.trim()]));
        for (const k of ['category', 'second_category', 'game_url', 'script_path']) v[k] = v[k] || null;
        v.thumbnail_url = g.thumbnail_url;
        if (code) { v.script_path = await sendScript(code.key, code.text); if (v.script_path !== g.script_path) sentScript = v.script_path; }
        try {
        if (v.status === 'published') await checkFiles({ ...v, thumbnail_url: blob ? 'new' : g.thumbnail_url });
        if (blob) v.thumbnail_url = sent = await upload(blob);
        v.preview_url = noClip ? null : g.preview_url;
        if (clip) { if (!v.script_path) throw new Error('Add the game script first. The video is stored under its name.'); v.preview_url = await sendClip(keyOf(v.script_path), clip); if (v.preview_url !== g.preview_url) sentClip = v.preview_url; }
        try { await run(old ? db.from('games').update(v).eq('id', old.id).select('id') : db.from('games').insert(v).select('id')); }
        catch (err) { if (sent) await dropPicture(sent); throw err; }
        } catch (err) { if (sentScript) await dropScript(sentScript); if (sentClip) await dropClip(sentClip); throw err; }
        if (g.preview_url && v.preview_url !== g.preview_url) await dropClip(g.preview_url);
        if (sent) await dropPicture(g.thumbnail_url);
        dirty = false; await load();
      }, I.name.value + ' was saved.');
      save.disabled = false;
      if (ok) location.hash = '#games';
    } },
      h('fieldset', { className: 'wide' }, h('legend', {}, 'Game file'), h('div', { className: 'upload' }, h('div', {}, field(old ? 'Upload a new version' : 'Upload the game script', jsFile, 'Only the .js file. The page is made for you.'), scriptNow, said), trial)),
      h('fieldset', {}, h('legend', {}, 'Picture'), preview, field('Upload a picture', file, 'JPG, PNG or WebP. It is cropped to 4:3 and saved at 800 by 600.')),
      h('fieldset', {}, h('legend', {}, 'Preview video ', h('small', {}, 'optional')), film, field('Upload a video', filmFile, 'MP4 or WebM, up to 30 seconds and 10 MB. It plays without sound on the game card and the game page.')),
      h('fieldset', {}, h('legend', {}, 'Game'), field('Title', I.name), field('Description', I.description, 'The introduction at the top of the game page.'), field('Type of game', I.card_label, 'The small text under the name on the card.'),
        field('Category', I.category), field('Second category', I.second_category, 'Only if the game belongs in two lists.')),
      h('fieldset', {}, h('legend', {}, 'Publishing'), field('Status', I.status, 'Draft and disabled games are hidden from the website.'), h('label', { className: 'check' }, I.is_featured, ' Feature on the home page'), field('Order', I.sort_order, 'Lower numbers come first. Games with the same number keep the order they have on the website now.')),
      h('fieldset', {}, h('legend', {}, 'Address'), field('Slug', I.slug), field('Game page', I.game_url, 'If the website project has no such file, the shared game page is used.'), field('Game script', I.script_path, 'Filled in by the upload above, or the path of a script in the website project.'),
        h('button', { type: 'button', onclick: () => attempt(() => checkFiles({ category: 'x', thumbnail_url: 'x', game_url: I.game_url.value.trim(), script_path: I.script_path.value.trim() }), 'The page and the script are on the website and match.') }, 'Check files')),
      h('fieldset', {}, h('legend', {}, 'Search engines'), field('SEO title', I.seo_title), counter(I.seo_title, 60), field('SEO description', I.seo_description), counter(I.seo_description, 155)),
      h('div', { className: 'row end' }, save, h('a', { className: 'button', href: '#games' }, 'Cancel'), old && h('button', { type: 'button', className: 'danger', onclick: async () => { if (await remove(old)) { dirty = false; location.hash = '#games'; } } }, 'Delete game')));
    return [head(old ? 'Edit ' + old.name : 'Add new game', old && old.status === 'published' && old.game_url && h('a', { className: 'button', href: '/' + old.game_url, target: '_blank', rel: 'noopener' }, 'View page')), !old && promptBox(), form].filter(Boolean);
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

  // Every game with its three files. A file of the website project can be replaced by an upload, and brought back.
  let fileFilter = '';
  const nameOf = path => path.split('/').pop();
  const download = async (path, name) => {
    const r = await fetch(src(path), { cache: 'no-store' }).catch(() => null);
    if (!r || !r.ok) throw new Error('That file could not be downloaded.');
    const a = h('a', { href: URL.createObjectURL(await r.blob()), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 20000);
  };
  const update = async (g, patch) => { await run(db.from('games').update(patch).eq('id', g.id).select('id')); await load(); };
  const files = () => {
    const box = h('div', { className: 'films' }), count = h('p', { className: 'count', role: 'status' }), q = h('input', { type: 'search', placeholder: 'Name' });
    const which = h('select', {}, options([['novideo', 'Without a video'], ['video', 'With a video'], ['uploaded', 'With an uploaded script']], fileFilter, 'All games'));
    const card = g => {
      let el;
      const key = g.script_path && keyOf(g.script_path), work = async (fn, done) => { el.classList.add('busy'); const ok = await attempt(fn, done); if (ok) el.replaceWith(card(games.find(x => x.id === g.id))); else el.classList.remove('busy'); };
      const pick = (what, accept, has, fn) => { const f = h('input', { type: 'file', className: 'sr', accept, 'aria-label': (has ? 'Replace the ' : 'Add a ') + what + ' of ' + g.name, onchange: () => { const x = f.files[0]; f.value = ''; if (x) work(() => fn(x), 'The ' + what + ' of ' + g.name + ' is saved.'); } }); return h('label', { className: 'button' + (has ? '' : ' go') }, has ? 'Replace' : 'Add', f); };
      const button = (text, label, fn, cls) => h('button', { type: 'button', className: cls || '', 'aria-label': label + ' of ' + g.name, onclick: fn }, text);
      const row = (what, path, buttons) => h('div', { className: 'file-row', 'data-file': what }, h('div', {}, h('b', {}, what[0].toUpperCase() + what.slice(1)), h('small', {}, path ? (/^https?:/.test(path) ? 'Uploaded' : 'From the website project') : 'None yet')), h('div', { className: 'row' }, path && button('Download', 'Download the ' + what, () => attempt(() => download(path, nameOf(path)))), buttons));
      // Offered only when an uploaded file stands in for one that is still in the project
      const original = (what, paths, now, fn) => { const place = h('span', { hidden: true }); if (key && /^https?:/.test(now || '')) paths.forEach(path => fetch('/' + path, { method: 'HEAD' }).then(r => { if (r.ok) { place.hidden = false; place.append(button('Original', 'Bring back the original ' + what, async () => { if (await ask('Bring back the original ' + what + '?', 'The uploaded ' + what + ' of ' + g.name + ' is no longer used.', 'Bring it back')) work(() => fn(path), 'The original ' + what + ' of ' + g.name + ' is back.'); })); } }).catch(() => {})); return place; };
      const oldPic = g.thumbnail_url;
      el = h('article', { className: 'film' }, g.preview_url ? clipView(g, 'cover') : thumb(g, 'cover'), h('a', { href: '#edit/' + g.id }, g.name),
        row('script', g.script_path, [key && pick('script', '.js,text/javascript', true, async file => {
          const code = await readScript(file), place = h('div', { className: 'trial-box' }), d = h('dialog', { className: 'test-box' }, h('h2', {}, 'Testing ' + g.name), place); document.body.append(d); d.showModal();
          try { const t = await testScript(code, place); if (t.key !== key) throw new Error('This file is for a game called "' + t.key + '". This game is called "' + key + '".'); } finally { d.close(); d.remove(); }
          await update(g, { script_path: await sendScript(key, code) });
        }), original('script', ['assets/js/games/' + key + '.js'], g.script_path, path => update(g, { script_path: path }))]),
        row('picture', g.thumbnail_url, [pick('picture', 'image/jpeg,image/png,image/webp', !!g.thumbnail_url, async file => { const url = await upload(await picture(file)); try { await update(g, { thumbnail_url: url }); } catch (e) { await dropPicture(url); throw e; } await dropPicture(oldPic); }),
          original('picture', ['assets/img/' + key + '.jpg', 'assets/img/' + key + '.svg'], oldPic, async path => { await update(g, { thumbnail_url: path }); await dropPicture(oldPic); })]),
        row('video', g.preview_url, [key ? pick('video', 'video/mp4,video/webm', !!g.preview_url, file => setClip(g, file)) : h('small', {}, 'Add the script first'), g.preview_url && button('Remove', 'Remove the video', async () => { if (await ask('Remove the video of ' + g.name + '?', 'The video file is deleted from storage. The game itself stays.', 'Remove video')) work(() => setClip(g, null), 'The video of ' + g.name + ' was removed.'); }, 'danger')]),
        h('button', { type: 'button', className: 'danger', 'aria-label': 'Delete the game ' + g.name, onclick: async () => { if (await remove(g)) el.remove(); } }, 'Delete game'));
      return el;
    };
    const fits = { '': () => true, novideo: g => !g.preview_url, video: g => !!g.preview_url, uploaded: g => isUpload(g.script_path) };
    const show = () => { fileFilter = which.value; const w = q.value.trim().toLowerCase(), list = games.filter(g => (!w || g.name.toLowerCase().includes(w)) && fits[which.value](g)); count.textContent = list.length + (list.length === 1 ? ' game' : ' games'); box.replaceChildren(...list.length ? list.map(card) : [h('p', { className: 'empty' }, 'No games here.')]); };
    q.addEventListener('input', show); which.addEventListener('change', show); show();
    return [head('Game files', h('a', { className: 'button go', href: '#new' }, 'Add new game')), h('p', {}, 'The script, picture and preview video of every game. Download a file, change it and upload the new version here. A new script is tested before it goes live.'), h('div', { className: 'filters' }, field('Search', q), field('Show', which)), count, box];
  };

  const players = () => {
    const box = h('div', {}, h('p', { className: 'empty' }, 'Loading')), q = h('input', { type: 'search', placeholder: 'Name, email or phone' }), WAY = { email: 'Email', google: 'Google', linkedin_oidc: 'LinkedIn', facebook: 'Facebook' };
    const show = async () => {
      const { data, error } = await db.rpc('admin_players', { search: q.value.trim() });
      if (error) return toast(fail(error).message, true);
      const role = async p => {
        if (p.is_admin ? !await ask('Remove ' + (p.name || p.email) + ' as administrator?', 'They keep their player account but can no longer open this dashboard.', 'Remove') : !await ask('Make ' + (p.name || p.email) + ' an administrator?', 'They will be able to change, publish and delete every game, upload scripts, and see all players. Only do this for people you trust completely.', 'Make administrator')) return;
        if (await attempt(() => run(p.is_admin ? db.from('admin_users').delete().eq('user_id', p.id).select('user_id') : db.from('admin_users').insert({ user_id: p.id }).select('user_id')), p.is_admin ? 'They are no longer an administrator.' : 'They are an administrator now.')) show();
      };
      const total = data.length ? +data[0].total : 0;
      box.replaceChildren(h('p', { className: 'count', role: 'status' }, total + (total === 1 ? ' player' : ' players') + (total > data.length ? ', showing the newest ' + data.length : '')), data.length ? h('table', {}, h('thead', {}, h('tr', {}, ['Player', 'Phone', 'Joined with', 'Joined', 'Last login', 'Games', 'Dashboard'].map(t => h('th', { scope: 'col' }, t)))),
        h('tbody', {}, data.map(p => h('tr', {}, h('td', { className: 'game' }, h('span', { className: 'face' }, (p.name || p.email || '?')[0].toUpperCase()), h('div', {}, h('b', {}, p.name || 'No name'), h('small', {}, p.email))),
          h('td', { 'data-label': 'Phone' }, p.phone || 'Not given', p.country && h('small', {}, p.country)), h('td', { 'data-label': 'Joined with' }, WAY[p.provider] || p.provider, !p.confirmed && h('small', {}, 'email not confirmed')), h('td', { 'data-label': 'Joined' }, when(p.created_at)), h('td', { 'data-label': 'Last login' }, when(p.last_sign_in_at)), h('td', { 'data-label': 'Games' }, String(p.games)),
          h('td', { className: 'acts' }, p.id === userId ? h('span', { className: 'pill published' }, 'You') : h('button', { type: 'button', className: p.is_admin ? 'danger' : '', onclick: () => role(p) }, p.is_admin ? 'Remove administrator' : 'Make administrator')))))) : h('p', { className: 'empty' }, 'Nobody here yet.'));
    };
    let t; q.addEventListener('input', () => { clearTimeout(t); t = setTimeout(show, 300); }); show();
    return [head('Players'), h('div', { className: 'filters' }, field('Search', q)), box];
  };

  const signin = () => {
    const list = h('div', { className: 'switches' }), WAYS = [['login_google', 'google', 'Google'], ['login_linkedin', 'linkedin_oidc', 'LinkedIn'], ['login_facebook', 'facebook', 'Facebook']];
    const row = (key, title, text, ready, warn) => {
      const b = h('button', { type: 'button', className: 'switch', role: 'switch', 'aria-checked': String(!!switches[key]), 'aria-label': title, onclick: async () => {
        const to = !switches[key];
        if (to && !ready) return toast(warn, true);
        if (await attempt(async () => { await run(db.from('site_settings').update({ [key]: to }).eq('id', true).select('id')); await load(); }, title + (to ? ' is on.' : ' is off.'))) draw();
      } }, h('i'));
      return h('div', { className: 'switch-row' }, h('div', {}, h('b', {}, title), h('small', {}, text), !ready && h('small', { className: 'warn' }, warn)), b);
    };
    fetch(C.supabaseUrl + '/auth/v1/settings', { headers: { apikey: C.supabaseKey } }).then(r => r.json()).then(a => {
      const open = a.external.email && !a.disable_signup;
      list.replaceChildren(row('accounts_on', 'Player accounts', 'Shows "Log in" on the website and asks guests to sign up when they start a game. Progress is then kept in the account and no longer in the browser.', open, 'New sign-ups are closed in Supabase. Open them under Authentication > Sign In / Providers first.'),
        ...open && !a.mailer_autoconfirm ? [h('p', { className: 'tip' }, 'New players must open a link in an email. Supabase only sends these to your own team until you add an email service under Authentication > Emails > SMTP Settings.')] : [],
        ...WAYS.map(([k, p, name]) => row(k, name, 'Shows a "Continue with ' + name + '" button on the login and sign-up pages.', !!a.external[p], name + ' is not set up in Supabase yet. Add its keys under Authentication > Sign In / Providers first.')));
    }).catch(() => list.replaceChildren(h('p', { className: 'empty' }, 'Could not reach Supabase. Reload the page to try again.')));
    return [head('Sign-in options'), h('p', {}, 'Changes show on the website within about a minute.'), list, h('p', {}, 'The step-by-step setup for each one is in docs/accounts-setup.md.')];
  };

  const settings = () => {
    const pass = h('input', { type: 'password', autocomplete: 'new-password', required: true, minLength: 12 });
    return [head('Settings'),
      h('dl', {}, [['Signed in as', email], ['Database', C.supabaseUrl], ['Google Analytics', C.ga4Id || 'Not set up']].map(([k, v]) => h('div', {}, h('dt', {}, k), h('dd', {}, v)))),
      h('p', {}, 'The database address and the Analytics ID are set as environment variables on the hosting, not here.'),
      h('h2', {}, 'Change password'), h('form', { className: 'filters', onsubmit: async e => { e.preventDefault(); if (await attempt(async () => { const { error } = await db.auth.updateUser({ password: pass.value }); if (error) throw error; }, 'Your password was changed.')) pass.value = ''; } }, field('New password', pass, 'At least 12 characters.'), h('button', {}, 'Change password'))];
  };

  // ---------- Frame, address and sign-in ----------

  const MENU = [['overview', 'Overview', overview], ['games', 'All Games', listing], ['new', 'Add New Game', () => editor()], ['categories', 'Categories', categories], ['featured', 'Featured Games', featured], ['files', 'Game Files', files], ['players', 'Players', players], ['signin', 'Sign-in Options', signin], ['settings', 'Settings', settings]];
  let shown = '', signedIn = false;
  function draw(focus) {
    if (!signedIn) return;
    const [page, id] = (location.hash.slice(1) || 'overview').split('/'), g = page === 'edit' && games.find(x => x.id === id), item = MENU.find(m => m[0] === page) || MENU[g ? 1 : 0];
    const y = scrollY; dirty = false; shown = location.hash;
    app.replaceChildren(h('div', { className: 'frame' },
      h('aside', {}, h('button', { type: 'button', className: 'menu', 'aria-expanded': 'false', onclick: e => { const a = e.currentTarget.parentElement, open = a.classList.toggle('open'); e.currentTarget.setAttribute('aria-expanded', String(open)); } }, h('span', {}, item ? item[1] : 'Menu'), h('i', {})), h('a', { className: 'logo', href: '#overview' }, h('img', { src: '/assets/img/logo.png', alt: 'Gaming Mind Labs', width: 1015, height: 270 })), h('nav', { 'aria-label': 'Game manager', onclick: e => { const a = e.currentTarget.parentElement; if (e.target.closest('a')) { a.classList.remove('open'); a.querySelector('.menu').setAttribute('aria-expanded', 'false'); } } }, MENU.map(m => h('a', { href: '#' + m[0], 'aria-current': m === item ? 'page' : null }, icon(m[0]), m[1]))),
        h('div', { className: 'foot' }, h('a', { href: '/', target: '_blank', rel: 'noopener' }, 'Open website'), h('button', { type: 'button', onclick: () => db.auth.signOut({ scope: 'local' }) }, 'Sign out'))),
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
    const covers = h('div', { className: 'covers', 'aria-hidden': 'true' }, ['seabed-sprint', 'goose-patrol', 'hungry-pond', 'lava-ledge', 'curling-cats', 'cloud-sheep', 'lion-barber', 'lantern-sort', 'treehouse-inn', 'wing-it', 'sky-stack', 'fruit-splash'].map(s => h('img', { src: '/assets/img/' + s + '.jpg', alt: '' })));
    const mail = h('input', { type: 'email', required: true, autocomplete: 'username' }), pass = h('input', { type: 'password', required: true, autocomplete: 'current-password' }), say = h('p', { className: 'error', role: 'alert' }, note || ''), go = h('button', { className: 'go' }, 'Sign in');
    const eye = h('button', { type: 'button', className: 'eye', 'aria-label': 'Show what I type', onclick: () => { const hide = pass.type === 'text'; pass.type = hide ? 'password' : 'text'; eye.textContent = hide ? 'Show' : 'Hide'; eye.setAttribute('aria-label', hide ? 'Show what I type' : 'Hide what I type'); } }, 'Show');
    app.replaceChildren(h('div', { className: 'door' }, covers, h('main', { className: 'gate' }, h('img', { className: 'gate-logo', src: '/assets/img/logo.png', alt: 'Gaming Mind Labs', width: 1015, height: 270 }), h('h1', {}, 'Game manager'), h('form', { onsubmit: async e => {
      e.preventDefault(); go.disabled = true; say.textContent = '';
      const { data, error } = await db.auth.signInWithPassword({ email: mail.value, password: pass.value });
      go.disabled = false; pass.value = '';
      if (error) say.textContent = error.status === 400 ? 'That email and password do not match.' : 'Could not sign in: ' + error.message;
      else enter(data.session);
    } }, field('Email', mail), field('Password', h('span', { className: 'secret' }, pass, eye)), say, go))));
  }
  async function enter(session) {
    // The list of administrators only ever shows a person their own entry
    const { data, error } = await db.from('admin_users').select('user_id').eq('user_id', session.user.id);
    if (error) return login('Could not reach the database: ' + error.message);
    if (!data.length) { await db.auth.signOut(); return login('This account is not an administrator.'); }
    try { await load(); } catch (e) { return login(e.message); }
    email = session.user.email; userId = session.user.id; signedIn = true; draw(true);
  }
  db.auth.onAuthStateChange(event => { if (event === 'SIGNED_OUT' && signedIn) login('You are signed out.'); });
  db.auth.getSession().then(({ data }) => data.session ? enter(data.session) : login());
})();
