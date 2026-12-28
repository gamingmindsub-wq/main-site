import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync, rmSync } from 'node:fs';
const root = new URL('../', import.meta.url), at = f => new URL(f, root);
const build = env => {
  const r = spawnSync(process.execPath, ['tools/build.mjs', 'dist-check'], { cwd: root, encoding: 'utf8', env: { ...process.env, SUPABASE_URL: '', SUPABASE_PUBLISHABLE_KEY: '', GA4_MEASUREMENT_ID: '', GTM_CONTAINER_ID: '', ...env } });
  assert.equal(r.status, 0, r.stderr);
  const text = readFileSync(at('dist-check/assets/js/config.js'), 'utf8'); rmSync(at('dist-check'), { recursive: true, force: true });
  return { all: text + r.stdout + r.stderr, c: JSON.parse(text.slice(text.indexOf('{'), -2)) };
};
const jwt = role => 'x.' + Buffer.from(JSON.stringify({ role })).toString('base64url') + '.x', U = 'https://abc.supabase.co';
test('a secret key is never written or printed, and the build still works', () => {
  for (const key of ['sb_secret_abcdef123', jwt('service_role'), 'nonsense-key']) {
    const { all, c } = build({ SUPABASE_URL: U, SUPABASE_PUBLISHABLE_KEY: key });
    assert.ok(!all.includes(key)); assert.match(all, /Warning/); assert.match(c.supabaseKey, /^sb_publishable_/); assert.notEqual(c.supabaseUrl, U);
  }
});
test('correct settings are used, small slips are forgiven', () => {
  for (const [url, key] of [[U, 'sb_publishable_t'], [U + '/rest/v1/', '"sb_publishable_t"'], [U + '/', jwt('anon')]]) { const { c } = build({ SUPABASE_URL: url, SUPABASE_PUBLISHABLE_KEY: key }); assert.equal(c.supabaseUrl, U); assert.equal(c.supabaseKey, key.replace(/"/g, '')); }
  assert.match(build({ GA4_MEASUREMENT_ID: 'GTM-WRONG' }).c.ga4Id, /^G-/);
});
