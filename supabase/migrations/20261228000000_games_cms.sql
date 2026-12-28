-- Gaming Mind Labs: game records, categories, administrators and thumbnail storage.
-- Run once in the Supabase SQL editor (or with "supabase db push"), then run seed.sql.
begin;

-- Helpers live outside "public", so the web API never exposes them
create schema if not exists private;
revoke all on schema private from public, anon;
grant usage on schema private to authenticated;

-- ---------- Tables ----------

create table public.categories (
  slug        text primary key check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name        text not null unique check (length(trim(name)) between 1 and 80),
  short_name  text not null check (length(trim(short_name)) between 1 and 40),
  page_url    text unique check (page_url ~ '^[a-z0-9-]+\.html$'),   -- empty when the category has no page of its own
  sort_order  integer not null default 100
);

create table public.games (
  id              uuid primary key default gen_random_uuid(),
  name            text not null check (length(trim(name)) between 1 and 80),
  slug            text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description     text not null default '' check (length(description) <= 1000),
  card_label      text not null default '' check (length(card_label) <= 40),          -- the small text under the name, e.g. "Endless runner"
  -- Either a picture already in the site's own folder or one uploaded to the bucket below
  thumbnail_url   text check (thumbnail_url ~ '^assets/img/[a-z0-9-]+\.(jpg|jpeg|png|webp|svg)$'
                           or thumbnail_url ~ '^https?://[a-z0-9.:-]+/storage/v1/object/public/game-thumbnails/[a-z0-9-]+\.(jpg|png|webp)$'),
  category        text references public.categories (slug) on update cascade on delete restrict,
  second_category text references public.categories (slug) on update cascade on delete restrict,
  -- Files are only ever referred to by a path on the site's own hosting, never by a web address
  game_url        text unique check (game_url ~ '^games/[a-z0-9-]+\.html$'),
  script_path     text unique check (script_path ~ '^assets/js/games/[a-z0-9-]+\.js$'),
  status          text not null default 'draft' check (status in ('draft', 'published', 'disabled')),
  is_featured     boolean not null default false,
  sort_order      integer not null default 100,
  seo_title       text not null default '' check (length(seo_title) <= 120),
  seo_description text not null default '' check (length(seo_description) <= 320),
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),
  constraint games_two_categories_differ check (second_category is distinct from category or category is null),
  constraint games_published_is_complete check (
    status <> 'published' or (thumbnail_url is not null and category is not null and game_url is not null and script_path is not null))
);

create index games_status_order_idx on public.games (status, sort_order, name);
create index games_category_idx on public.games (category);
create index games_second_category_idx on public.games (second_category) where second_category is not null;
create index games_featured_idx on public.games (sort_order) where is_featured;

-- Who may use the dashboard. Rows are added by hand in the SQL editor; the web API cannot write here.
create table public.admin_users (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create function private.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.created_at := old.created_at;
  new.updated_at := now();
  return new;
end $$;

create trigger games_touch before update on public.games
  for each row execute function private.touch_updated_at();

create function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admin_users where user_id = (select auth.uid()))
$$;
revoke all on function private.is_admin() from public, anon;
grant execute on function private.is_admin() to authenticated;

-- ---------- Who may do what ----------

alter table public.categories  enable row level security;
alter table public.games       enable row level security;
alter table public.admin_users enable row level security;

revoke all on public.categories, public.games, public.admin_users from public, anon, authenticated;

-- Visitors: published games only, and only the columns the website shows
grant select on public.categories to anon;
grant select (slug, name, description, card_label, thumbnail_url, category, second_category, game_url, script_path,
              is_featured, sort_order, seo_title, seo_description) on public.games to anon;

create policy "Visitors read categories" on public.categories for select to anon using (true);
create policy "Visitors read published games" on public.games for select to anon using (status = 'published');

-- Signed-in accounts get nothing unless they are on the administrator list
grant select, insert, update, delete on public.categories, public.games to authenticated;
grant select on public.admin_users to authenticated;

create policy "Admins manage categories" on public.categories for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "Admins manage games" on public.games for all to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
create policy "Admins see their own entry" on public.admin_users for select to authenticated
  using (user_id = (select auth.uid()));

-- ---------- Thumbnails ----------

-- Public to look at, 2 MB at most, pictures only (no SVG, because SVG files can carry scripts)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('game-thumbnails', 'game-thumbnails', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy "Admins see thumbnails" on storage.objects for select to authenticated
  using (bucket_id = 'game-thumbnails' and (select private.is_admin()));
create policy "Admins add thumbnails" on storage.objects for insert to authenticated
  with check (bucket_id = 'game-thumbnails' and name ~ '^[a-z0-9-]+\.(jpg|png|webp)$' and (select private.is_admin()));
create policy "Admins delete thumbnails" on storage.objects for delete to authenticated
  using (bucket_id = 'game-thumbnails' and (select private.is_admin()));

commit;
