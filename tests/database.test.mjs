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
  for (const t of ['games', 'categories', 'admin_users']) assert.equal((await as(OTHER, 'select * from ' + t)).rows.length, 0, t);
  await assert.rejects(as(null, 'select * from admin_users'), denied);
  await assert.rejects(as(null, 'select private.is_admin()'), denied);
});
test('an administrator can add, edit, publish and delete, but not add administrators', async () => {
  const g = (await as(ADMIN, "insert into games (name, slug) values ('New', 'new-game') returning *")).rows[0];
  assert.equal(g.status, 'draft');
  await assert.rejects(as(ADMIN, "update games set status = 'published' where slug = 'new-game'"), /games_published_is_complete/);
  await as(ADMIN, "update games set status = 'published', category = 'io', thumbnail_url = 'assets/img/sudoku.svg', game_url = 'games/new-game.html', script_path = 'assets/js/games/new-game.js' where slug = 'new-game'");
  assert.equal((await as(null, "select slug from games where slug = 'new-game'")).rows.length, 1);
  assert.equal((await as(ADMIN, "delete from games where slug = 'new-game'")).affectedRows, 1);
  await assert.rejects(as(ADMIN, `insert into admin_users (user_id) values ('${OTHER}')`), denied);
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
