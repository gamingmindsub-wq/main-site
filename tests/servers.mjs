/* Two small local servers for the browser tests: the built website, and a stand-in for the Supabase web API
   on top of the test database, so row level security really decides what goes through. */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { readFileSync, rmSync } from 'node:fs';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { database, ADMIN, OTHER } from './db.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url)), PORT = +process.env.PORT || 4801, OUT = 'dist-' + PORT, DIST = join(ROOT, OUT);
const listen = (fn, port) => new Promise(ok => { const s = createServer(fn); s.listen(port, '127.0.0.1', () => ok(s)); });
export const SITE = 'http://localhost:' + PORT, API = 'http://localhost:' + (PORT + 1);
export const PEOPLE = { 'admin@example.test': ADMIN, 'other@example.test': OTHER }, PASSWORD = 'test-only-password';

export async function supabaseStandIn() {
  const { db, as } = await database(), files = new Map(), state = { down: false, hits: 0, google: false }, people = { ...PEOPLE }, passwords = {}, names = {};
  const b64 = o => Buffer.from(JSON.stringify(o)).toString('base64url');
  const session = email => { const id = people[email], exp = Math.floor(Date.now() / 1000) + 3600; return { access_token: [b64({ alg: 'HS256', typ: 'JWT' }), b64({ sub: id, exp, role: 'authenticated' }), 'c2ln'].join('.'), token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: email, user: { id, email, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: { display_name: names[email] }, created_at: '' } }; };
  const ident = s => { if (!/^[a-z_][a-z_0-9]*$/.test(s)) throw new Error('bad name ' + s); return s; };
  const server = await listen(async (q, r) => {
    const u = new URL(q.url, API), chunks = []; for await (const c of q) chunks.push(c);
    const body = Buffer.concat(chunks), done = (code, v, type = 'application/json') => { r.writeHead(code, { 'content-type': type, 'access-control-allow-origin': '*', 'access-control-allow-headers': '*, authorization, apikey, content-type, x-client-info, prefer, accept-profile, content-profile, x-upsert, cache-control, x-supabase-api-version', 'access-control-allow-methods': '*, PATCH, PUT, DELETE' }); r.end(type === 'application/json' ? JSON.stringify(v) : v); };
    if (q.method === 'OPTIONS') return done(200, {});
    state.hits++;
    if (state.down) return done(503, { message: 'down' });
    let uid = null; try { uid = JSON.parse(Buffer.from((q.headers.authorization || '').split('.')[1], 'base64url')).sub; } catch (e) { /* visitor */ }
    try {
      if (u.pathname === '/auth/v1/token') { const { email, password, refresh_token } = JSON.parse(body); if (refresh_token) return done(200, session(refresh_token)); return people[email] && password === (passwords[email] || PASSWORD) ? done(200, session(email)) : done(400, { error_code: 'invalid_credentials', msg: 'Invalid login credentials' }); }
      if (u.pathname === '/auth/v1/settings') return done(200, { external: { email: true, google: state.google, linkedin_oidc: false, facebook: false }, disable_signup: false, mailer_autoconfirm: true });
      if (u.pathname === '/auth/v1/signup') { const { email, password, data } = JSON.parse(body); const { rows } = await db.query('insert into auth.users (email, raw_user_meta_data) values ($1, $2) returning id', [email, JSON.stringify(data || {})]); people[email] = rows[0].id; passwords[email] = password; names[email] = data && data.display_name; return done(200, session(email)); }
      if (u.pathname === '/auth/v1/user') { const email = Object.keys(people).find(k => people[k] === uid), b = JSON.parse(body.toString() || '{}'); if (b.data) names[email] = b.data.display_name; if (b.password) passwords[email] = b.password; return done(200, session(email).user); }
      if (u.pathname.startsWith('/auth/')) return done(200, {});
      if (u.pathname.startsWith('/rest/v1/rpc/')) { const f = ident(u.pathname.split('/').pop()), a = Object.entries(JSON.parse(body.toString() || '{}')); return done(200, (await as(uid, 'select * from public.' + f + '(' + a.map(([k], i) => ident(k) + ' => $' + (i + 1)).join(', ') + ')', a.map(([, v]) => v))).rows); }
      const js = u.pathname.match(/^\/storage\/v1\/object\/(public\/)?game-scripts(?:\/([^/]+))?$/);
      if (js && js[1]) return files.has(js[2]) ? done(200, files.get(js[2]), 'text/javascript') : done(404, {});
      if (js && q.method === 'POST') { await as(uid, "insert into storage.objects (bucket_id, name) values ('game-scripts', $1)", [js[2]]); const t = body.toString(), at = t.indexOf('/*TEST GAME'), end = t.indexOf('/*END*/'); files.set(js[2], Buffer.from(t.slice(at, end))); return done(200, { Key: js[2], Id: js[2], path: js[2] }); }
      if (js) { for (const p of JSON.parse(body).prefixes) if ((await as(uid, "delete from storage.objects where bucket_id = 'game-scripts' and name = $1", [p])).affectedRows) files.delete(p); return done(200, []); }
      const film = u.pathname.match(/^\/storage\/v1\/object\/(public\/)?game-previews(?:\/([^/]+))?$/);
      if (film && film[1]) return files.has(film[2]) ? done(200, files.get(film[2]), 'video/mp4') : done(404, {});
      if (film && q.method === 'POST') { await as(uid, "insert into storage.objects (bucket_id, name) values ('game-previews', $1)", [film[2]]); files.set(film[2], body.subarray(body.indexOf('ftyp') - 4)); return done(200, { Key: film[2], Id: film[2], path: film[2] }); }
      if (film) { for (const p of JSON.parse(body).prefixes) if ((await as(uid, "delete from storage.objects where bucket_id = 'game-previews' and name = $1", [p])).affectedRows) files.delete(p); return done(200, []); }
      const pub = '/storage/v1/object/public/game-thumbnails/';
      if (u.pathname.startsWith(pub)) { const f = files.get(u.pathname.slice(pub.length)); return f ? done(200, f, 'image/jpeg') : done(404, {}); }
      if (u.pathname.startsWith('/storage/v1/object/game-thumbnails')) {
        if (q.method === 'POST') { const name = u.pathname.split('/').pop(); await as(uid, 'insert into storage.objects (bucket_id, name) values ($1, $2)', ['game-thumbnails', name]); const at = body.indexOf(Buffer.from([0xFF, 0xD8, 0xFF])); files.set(name, body.subarray(at)); return done(200, { Key: name, Id: name, path: name }); }
        for (const p of JSON.parse(body).prefixes) if ((await as(uid, 'delete from storage.objects where bucket_id = $1 and name = $2', ['game-thumbnails', p])).affectedRows) files.delete(p);
        return done(200, []);
      }
      const table = ident(u.pathname.replace('/rest/v1/', '')), P = u.searchParams, args = [], cols = (P.get('select') || '').split(',').filter(Boolean).map(c => c === '*' ? c : ident(c)).join(', ');
      const where = [...P].filter(([k]) => !['select', 'order', 'columns', 'on_conflict'].includes(k)).map(([k, v]) => { args.push(v.replace(/^eq\./, '')); return ident(k) + '::text = $' + args.length; }).join(' and ');
      const W = where ? ' where ' + where : '', ret = cols && q.method !== 'GET' ? ' returning ' + cols : '';
      let sql;
      if (q.method === 'GET') sql = 'select ' + cols + ' from public.' + table + W + (P.get('order') ? ' order by ' + P.get('order').split(',').map(o => ident(o.split('.')[0]) + (o.endsWith('.desc') ? ' desc' : '')).join(', ') : '');
      if (q.method === 'DELETE') { if (!where) throw new Error('no filter'); sql = 'delete from public.' + table + W + ret; }
      if (q.method === 'PATCH') { if (!where) throw new Error('no filter'); const v = JSON.parse(body); sql = 'update public.' + table + ' set ' + Object.keys(v).map(k => { args.push(v[k]); return ident(k) + ' = $' + args.length; }).join(', ') + W + ret; }
      if (q.method === 'POST' && P.get('on_conflict')) {
        for (const v of [].concat(JSON.parse(body))) { const k = Object.keys(v); await as(uid, 'insert into public.' + table + ' (' + k.map(ident).join(', ') + ') values (' + k.map((_, i) => '$' + (i + 1)).join(', ') + ') on conflict (' + P.get('on_conflict').split(',').map(ident).join(', ') + ') do update set ' + k.map(x => x + ' = excluded.' + x).join(', '), k.map(x => v[x] && typeof v[x] === 'object' ? JSON.stringify(v[x]) : v[x])); }
        return done(201, []);
      }
      if (q.method === 'POST') { const v = JSON.parse(body), k = Object.keys(v); sql = 'insert into public.' + table + ' (' + k.map(ident).join(', ') + ') values (' + k.map(x => { args.push(v[x]); return '$' + args.length; }).join(', ') + ')' + ret; }
      return done(q.method === 'POST' ? 201 : 200, (await as(uid, sql, args)).rows);
    } catch (e) { return done(/permission denied|row-level/.test(e.message) ? 403 : 400, { message: e.message, code: e.code || 'X', details: null, hint: null }); }
  }, PORT + 1);
  return { db, as, files, state, close: () => server.close() };
}

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.png': 'image/png', '.mp4': 'video/mp4', '.ico': 'image/x-icon' };
export async function website(env) {
  execFileSync(process.execPath, [join(ROOT, 'tools/build.mjs'), OUT], { env: { ...process.env, SUPABASE_URL: '', SUPABASE_PUBLISHABLE_KEY: '', GA4_MEASUREMENT_ID: '', ...env } });
  const all = JSON.parse(readFileSync(join(ROOT, 'vercel.json'), 'utf8')), rules = all.headers.map(r => [new RegExp('^' + r.source + '$'), r.headers]), shared = all.rewrites.map(r => [new RegExp('^' + r.source + '$'), r.destination]);
  const extra = new Map(); // files that "were deployed" during a test
  const server = await listen(async (q, r) => {
    let p = decodeURIComponent(new URL(q.url, SITE).pathname); if (p.endsWith('/')) p += 'index.html'; if (p === '/admin') p = '/admin/index.html';
    let f = extra.get(p) ?? await readFile(join(DIST, normalize(p))).catch(() => null); const h = { 'content-type': TYPES[extname(p)] || 'text/plain' };
    if (f === null) for (const [re, to] of shared) if (re.test(p)) f = await readFile(join(DIST, to));
    for (const [re, list] of rules) if (re.test(p)) for (const x of list) h[x.key] = x.value.replaceAll('https://*.supabase.co', API); // same policy, local database
    r.writeHead(f === null ? 404 : 200, h); r.end(f ?? 'Not found');
  }, PORT);
  return { extra, close: () => { server.closeAllConnections(); server.close(); rmSync(DIST, { recursive: true, force: true }); } };
}
