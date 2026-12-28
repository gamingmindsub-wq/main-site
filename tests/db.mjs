/* A real Postgres (PGlite) with just enough of Supabase around it to run the project's migration and seed. */
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
const sql = f => readFileSync(new URL('../supabase/' + f, import.meta.url), 'utf8');
export const ADMIN = '11111111-1111-4111-8111-111111111111', OTHER = '22222222-2222-4222-8222-222222222222';

export async function database() {
  const db = new PGlite();
  // The parts Supabase provides. Like older Supabase projects, everything in public is granted by default,
  // so the test proves that the migration takes those rights away.
  await db.exec(`
    create role anon nologin; create role authenticated nologin;
    create schema auth; create schema storage;
    create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb default '{}', raw_app_meta_data jsonb default '{"provider":"email"}', created_at timestamptz default now(), last_sign_in_at timestamptz, email_confirmed_at timestamptz default now());
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
    grant usage on schema auth, storage, public to anon, authenticated;
    grant execute on function auth.uid() to anon, authenticated;
    create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
    create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text, unique (bucket_id, name));
    alter table storage.objects enable row level security;
    grant all on storage.objects to anon, authenticated;
    alter default privileges in schema public grant all on tables to anon, authenticated;`);
  await db.exec(sql('migrations/20261228000000_games_cms.sql'));
  await db.exec(sql('seed.sql'));
  await db.exec(sql('migrations/20261228100000_players_and_uploads.sql'));
  await db.exec(sql('migrations/20261229000000_profiles_and_previews.sql'));
  await db.query('insert into auth.users (id, email) values ($1, $2), ($3, $4)', [ADMIN, 'admin@example.test', OTHER, 'other@example.test']);
  await db.query('insert into public.admin_users (user_id) values ($1)', [ADMIN]);
  // Runs one statement as a visitor (uid null) or a signed-in account
  const as = (uid, text, args) => db.transaction(async tx => {
    await tx.query("select set_config('request.uid', $1, true)", [uid || '']);
    await tx.exec('set local role ' + (uid ? 'authenticated' : 'anon'));
    return tx.query(text, args);
  });
  return { db, as, seed: () => db.exec(sql('seed.sql')) };
}
