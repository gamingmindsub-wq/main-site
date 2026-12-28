/* Copies the website into dist/ and writes the public settings from the environment variables.
   Vercel runs this on every deployment. The site's own files are never changed.
   On this PC:  node --env-file=.env tools/build.mjs */
import { cpSync, rmSync, writeFileSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url)), name = process.argv[2] || 'dist', out = join(root, name);
const env = k => (process.env[k] || '').trim();
const url = env('SUPABASE_URL').replace(/\/+$/, ''), key = env('SUPABASE_PUBLISHABLE_KEY');
// The two Google IDs come from config.js, unless the hosting sets others
const own = k => readFileSync(join(root, 'assets/js/config.js'), 'utf8').match(new RegExp(k + ": '([^']*)'"))[1];
const ga = env('GA4_MEASUREMENT_ID').toUpperCase() || own('ga4Id'), gtm = env('GTM_CONTAINER_ID').toUpperCase() || own('gtmId');
const stop = why => { console.error('Build stopped: ' + why); process.exit(1); };

if (!/^dist(-\w+)?$/.test(name)) stop('the output folder must be called dist or dist-something.'); // it is emptied first
if (!url !== !key) stop('set both SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY, or neither.');
if (url && !/^https:\/\/[a-z0-9.-]+$/.test(url) && !/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(url)) stop('SUPABASE_URL should look like https://abcdefgh.supabase.co');
if (ga && !/^G-[A-Z0-9]+$/.test(ga)) stop('GA4_MEASUREMENT_ID should look like G-ABC123DEF4');
if (gtm && !/^GTM-[A-Z0-9]+$/.test(gtm)) stop('GTM_CONTAINER_ID should look like GTM-ABC1234');
if (key) {
  // Only the key meant for browsers may ever reach the website
  let role = key.startsWith('sb_publishable_') ? 'anon' : '';
  try { role = role || JSON.parse(Buffer.from(key.split('.')[1], 'base64url')).role; } catch (e) { /* not a key we know */ }
  if (role !== 'anon') stop('SUPABASE_PUBLISHABLE_KEY is not a publishable (or anon) key. ' + (key.startsWith('sb_secret_') ? 'It is a secret key (sb_secret_...). ' : role ? 'Its role is ' + role + '. ' : '') + 'It should start with sb_publishable_. Never use a secret or service_role key here.');
}

const skip = new Set(['tests', 'tools', 'docs', 'supabase', 'node_modules', 'README.md', 'GAME-PLAN.md', 'vercel.json']);
rmSync(out, { recursive: true, force: true });
for (const f of readdirSync(root)) if (!skip.has(f) && !f.startsWith('.') && !/^dist(-|$)/.test(f)) cpSync(join(root, f), join(out, f), { recursive: true });
writeFileSync(join(out, 'assets/js/config.js'), 'window.GML_CONFIG = ' + JSON.stringify({ supabaseUrl: url, supabaseKey: key, ga4Id: ga, gtmId: gtm }) + ';\n');
console.log('Site copied to ' + name + '/. Game database: ' + (url ? 'on' : 'off') + '. Google Analytics: ' + (ga ? 'on' : 'off') + '.');
