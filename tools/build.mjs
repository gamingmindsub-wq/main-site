/* Copies the website into dist/ and writes the public settings there. Vercel runs this on every deployment.
   The settings come from assets/js/config.js. Environment variables replace them when they are set and correct;
   a wrong one is skipped with a warning, and its value is never written anywhere.
   On this PC:  node tools/build.mjs   (or with --env-file=.env) */
import { cpSync, rmSync, writeFileSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url)), name = process.argv[2] || 'dist', out = join(root, name);
const stop = why => { console.error('Build stopped: ' + why); process.exit(1); };
if (!/^dist(-\w+)?$/.test(name)) stop('the output folder must be called dist or dist-something.'); // it is emptied first

const env = k => (process.env[k] || '').trim().replace(/^["']|["']$/g, '');
const own = k => readFileSync(join(root, 'assets/js/config.js'), 'utf8').match(new RegExp(k + ": '([^']*)'"))[1];

// Only a key made for browsers may ever reach the website
const publicKey = key => {
  if (key.startsWith('sb_publishable_')) return true;
  try { return JSON.parse(Buffer.from(key.split('.')[1], 'base64url')).role === 'anon'; } catch (e) { return false; }
};
const goodUrl = u => /^https:\/\/[a-z0-9.-]+$/.test(u) || /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(u);
const isGa = v => /^G-[A-Z0-9]+$/.test(v), isGtm = v => /^GTM-[A-Z0-9]+$/.test(v);

let supabaseUrl = env('SUPABASE_URL').replace(/\/+$/, '').replace(/\/rest\/v1$/, ''), supabaseKey = env('SUPABASE_PUBLISHABLE_KEY');
if (supabaseUrl || supabaseKey) {
  const wrong = !goodUrl(supabaseUrl) ? 'SUPABASE_URL is missing or does not look like https://abcdefgh.supabase.co'
    : !publicKey(supabaseKey) ? 'SUPABASE_PUBLISHABLE_KEY is ' + (supabaseKey.startsWith('sb_secret_') ? 'a SECRET key. Remove it from the hosting settings' : 'missing or not a publishable key') : '';
  if (wrong) { console.warn('Warning: ' + wrong + '. Using the database settings from config.js instead.'); supabaseUrl = supabaseKey = ''; }
}
if (!supabaseKey) { supabaseUrl = own('supabaseUrl'); supabaseKey = own('supabaseKey'); }
if (supabaseKey && !publicKey(supabaseKey)) stop('the key in assets/js/config.js is not a publishable key. Never put a secret or service_role key there.');

const google = (k, setting, good) => {
  const v = env(k).toUpperCase();
  if (v && !good(v)) console.warn('Warning: ' + k + ' does not look right. Using the one from config.js instead.');
  return good(v) ? v : own(setting);
};
const config = { supabaseUrl, supabaseKey, ga4Id: google('GA4_MEASUREMENT_ID', 'ga4Id', isGa), gtmId: google('GTM_CONTAINER_ID', 'gtmId', isGtm) };

const skip = new Set(['tests', 'tools', 'docs', 'supabase', 'node_modules', 'README.md', 'GAME-PLAN.md', 'vercel.json']);
rmSync(out, { recursive: true, force: true });
for (const f of readdirSync(root)) if (!skip.has(f) && !f.startsWith('.') && !/^dist(-|$)/.test(f)) cpSync(join(root, f), join(out, f), { recursive: true });
writeFileSync(join(out, 'assets/js/config.js'), 'window.GML_CONFIG = ' + JSON.stringify(config) + ';\n');
console.log('Site copied to ' + name + '/. Game database: ' + (supabaseUrl ? 'on' : 'off') + '. Google Analytics: ' + (config.ga4Id ? 'on' : 'off') + '.');
