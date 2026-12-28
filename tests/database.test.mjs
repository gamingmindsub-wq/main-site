import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { database, ADMIN, OTHER } from './db.mjs';
let db, as, seed;
before(async () => { ({ db, as, seed } = await database()); });
const denied = /permission denied|row-level security/;

test('all 114 games and 10 categories are imported once, and the seed can be repeated', async () => {
  await seed();
  assert.equal((await db.query('select count(*)::int n from games')).rows[0].n, 114);
  assert.equal((await db.query('select count(*)::int n from categories')).rows[0].n, 10);
  assert.equal((await db.query('select count(*)::int n from games where is_featured')).rows[0].n, 10);
});
test('visitors see published games only, and only the public columns', async () => {
  await db.query("update games set status = 'draft' where slug = 'sudoku'");
  await db.query("update games set status = 'disabled' where slug = 'wing-it'");
  const { rows } = await as(null, 'select slug from games');
  assert.equal(rows.length, 112);
  assert.ok(!rows.some(r => ['sudoku', 'wing-it'].includes(r.slug)));
  for (const c of ['*', 'id', 'status', 'created_at', 'updated_at']) await assert.rejects(as(null, `select ${c} from games`), denied, c);
  await db.query("update games set status = 'published'");
});
for (const [who, uid] of [['a visitor', null], ['a signed-in account that is not an administrator', OTHER]]) {
  test(who + ' cannot change anything', async () => {
    const tries = ["insert into games (name, slug) values ('x', 'x')", "update games set name = 'x' where slug = 'sudoku'", "delete from games where slug = 'sudoku'",
      "insert into categories (slug, name, short_name) values ('x', 'x', 'x')", "delete from categories where slug = 'io'",
      `insert into admin_users (user_id) values ('${OTHER}')`, "insert into storage.objects (bucket_id, name) values ('game-thumbnails', 'a.webp')"];
    for (const t of tries) {
      const r = await as(uid, t).catch(e => e);
      assert.ok(r instanceof Error ? denied.test(r.message) : r.affectedRows === 0, t + ' -> ' + (r.message || r.affectedRows));
    }
    assert.equal((await db.query('select count(*)::int n from games')).rows[0].n, 114);
    assert.equal((await db.query('select count(*)::int n from storage.objects')).rows[0].n, 0);
  });
}
test('a signed-in account that is not an administrator reads nothing', async () => {
  for (const t of ['games', 'categories', 'admin_users', 'player_saves']) assert.equal((await as(OTHER, 'select * from ' + t)).rows.length, 0, t);
  await assert.rejects(as(null, 'select * from admin_users'), denied);
  await assert.rejects(as(null, 'select private.is_admin()'), denied);
});
test('an administrator can add, edit, publish and delete', async () => {
  const g = (await as(ADMIN, "insert into games (name, slug) values ('New', 'new-game') returning *")).rows[0];
  assert.equal(g.status, 'draft');
  await assert.rejects(as(ADMIN, "update games set status = 'published' where slug = 'new-game'"), /games_published_is_complete/);
  await as(ADMIN, "update games set status = 'published', category = 'io', thumbnail_url = 'assets/img/sudoku.svg', game_url = 'games/new-game.html', script_path = 'assets/js/games/new-game.js' where slug = 'new-game'");
  assert.equal((await as(null, "select slug from games where slug = 'new-game'")).rows.length, 1);
  assert.equal((await as(ADMIN, "delete from games where slug = 'new-game'")).affectedRows, 1);
});
test('bad values are refused by the database itself', async () => {
  const bad = { slug: ['Has Space', 'sudoku', ''], game_url: ['https://evil.test/x.html', 'games/../x.html', 'javascript:alert(1)'], script_path: ['https://evil.test/x.js', 'assets/js/engine.js'],
    thumbnail_url: ['javascript:alert(1)', 'https://evil.test/x.png', 'https://a.supabase.co/storage/v1/object/public/game-thumbnails/x.svg'], status: ['live'], category: ['nope'] };
  for (const [col, list] of Object.entries(bad)) for (const v of list) await assert.rejects(as(ADMIN, `update games set ${col} = $1 where slug = 'lane-rush'`, [v]), undefined, col + ' ' + v);
  await assert.rejects(as(ADMIN, "delete from categories where slug = 'io'"), /foreign key/);
});
test('thumbnails: administrators only, plain file names, pictures only', async () => {
  const put = (b, n) => as(ADMIN, 'insert into storage.objects (bucket_id, name) values ($1, $2)', [b, n]);
  await put('game-thumbnails', 'a-1.webp');
  for (const n of ['a.svg', 'a.html', '../a.webp', 'x/a.webp']) await assert.rejects(put('game-thumbnails', n), denied, n);
  await assert.rejects(put('other', 'a.webp'), denied);
  const b = (await db.query('select * from storage.buckets')).rows[0];
  assert.equal(+b.file_size_limit, 2097152);
  assert.deepEqual(b.allowed_mime_types, ['image/jpeg', 'image/png', 'image/webp']);
});

test('administrators can let others in and out, but nobody else can, and not themselves', async () => {
  await assert.rejects(as(OTHER, `insert into admin_users (user_id) values ('${OTHER}')`), denied);
  await as(ADMIN, `insert into admin_users (user_id) values ('${OTHER}')`);
  assert.equal((await as(OTHER, 'select * from games')).rows.length, 114);
  assert.equal((await as(ADMIN, `delete from admin_users where user_id = '${ADMIN}'`)).affectedRows, 0);
  assert.equal((await as(ADMIN, `delete from admin_users where user_id = '${OTHER}'`)).affectedRows, 1);
  assert.equal((await as(OTHER, 'select * from games')).rows.length, 0);
});
test('players keep their own progress, and cannot touch anybody else\'s', async () => {
  const save = (who, key, best, data = '{}', owner = who) => as(who, 'insert into player_saves (user_id, game_key, best, data) values ($1, $2, $3, $4) on conflict (user_id, game_key) do update set best = excluded.best, data = excluded.data returning best', [owner, key, best, data]);
  await save(OTHER, 'sudoku', 5); assert.equal((await save(OTHER, 'sudoku', 3)).rows[0].best, 5);
  assert.equal((await as(ADMIN, 'select * from player_saves')).rows.length, 0);
  await assert.rejects(save(ADMIN, 'sudoku', 9, '{}', OTHER), denied); await assert.rejects(save(OTHER, 'no-such-game', 1), denied); await assert.rejects(save(null, 'sudoku', 1, '{}', OTHER), denied);
  assert.equal((await as(ADMIN, "update player_saves set best = 99")).affectedRows, 0);
  await assert.rejects(save(OTHER, 'sudoku', -1), /check/); await assert.rejects(save(OTHER, 'sudoku', 1, JSON.stringify({ a: 'x'.repeat(100001) })), /check/); await assert.rejects(save(OTHER, 'sudoku', 1, '[]'), /check/);
  await assert.rejects(as(null, 'select * from player_saves'), denied);
});
test('the player list and the switches', async () => {
  for (const who of [null, OTHER]) await assert.rejects(as(who, 'select * from admin_players()'), denied);
  const { rows } = await as(ADMIN, "select * from admin_players('OTHER')"); assert.equal(rows.length, 1); assert.equal(+rows[0].games, 1); assert.equal(rows[0].is_admin, false);
  assert.equal((await as(null, 'select * from site_settings')).rows[0].accounts_on, false);
  await assert.rejects(as(null, 'update site_settings set accounts_on = true'), denied); assert.equal((await as(OTHER, 'update site_settings set accounts_on = true')).affectedRows, 0);
  assert.equal((await as(ADMIN, 'update site_settings set login_google = true')).affectedRows, 1);
});
test('deleting an account takes its progress along', async () => {
  await assert.rejects(as(null, 'select delete_my_account()'), denied); await assert.rejects(as(ADMIN, 'select delete_my_account()'), /Administrators/);
  await as(OTHER, 'select delete_my_account()'); assert.equal((await db.query('select count(*)::int n from player_saves')).rows[0].n, 0); assert.equal((await db.query('select count(*)::int n from auth.users')).rows[0].n, 1);
});
test('uploaded scripts: administrators only, one script per game name', async () => {
  const put = (who, n) => as(who, "insert into storage.objects (bucket_id, name) values ('game-scripts', $1)", [n]), at = 'https://a.supabase.co/storage/v1/object/public/game-scripts/';
  await put(ADMIN, 'my-game.0a1b2c3d.js'); for (const n of ['my-game.js', 'x.html', 'a/b.0a1b2c3d.js']) await assert.rejects(put(ADMIN, n), denied); await assert.rejects(put(null, 'a.0a1b2c3d.js'), denied);
  assert.equal((await as(ADMIN, "insert into games (name, slug, script_path) values ('N', 'n', $1) returning script_key", [at + 'my-game.0a1b2c3d.js'])).rows[0].script_key, 'my-game');
  await assert.rejects(as(ADMIN, "insert into games (name, slug, script_path) values ('S', 's', $1)", [at + 'sudoku.0a1b2c3d.js']), /games_script_key_key/);
});
