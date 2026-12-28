-- Player accounts with saved progress, sign-in switches, and game scripts uploaded in the dashboard.
-- Run after 20261228000000_games_cms.sql.
begin;

-- ---------- Game scripts uploaded in the dashboard ----------

alter table public.games drop constraint games_script_path_check;
alter table public.games add constraint games_script_path_check check (
  script_path ~ '^assets/js/games/[a-z0-9-]+\.js$'
  or script_path ~ '^https?://[a-z0-9.:-]+/storage/v1/object/public/game-scripts/[a-z0-9-]+\.[0-9a-f]{8}\.js$');
-- The name the engine knows a game by. It stays the same when a new version of the script is uploaded.
alter table public.games add column script_key text
  generated always as (substring(script_path from '/([a-z0-9-]+)(?:\.[0-9a-f]{8})?\.js$')) stored;
create unique index games_script_key_key on public.games (script_key);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('game-scripts', 'game-scripts', true, 1048576, array['text/javascript'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy "Admins see game scripts" on storage.objects for select to authenticated
  using (bucket_id = 'game-scripts' and (select private.is_admin()));
create policy "Admins add game scripts" on storage.objects for insert to authenticated
  with check (bucket_id = 'game-scripts' and name ~ '^[a-z0-9-]+\.[0-9a-f]{8}\.js$' and (select private.is_admin()));
create policy "Admins delete game scripts" on storage.objects for delete to authenticated
  using (bucket_id = 'game-scripts' and (select private.is_admin()));

-- ---------- Switches for the website ----------

create table public.site_settings (
  id             boolean primary key default true check (id),   -- only ever one row
  accounts_on    boolean not null default false,
  login_google   boolean not null default false,
  login_linkedin boolean not null default false,
  login_facebook boolean not null default false
);
insert into public.site_settings default values;
alter table public.site_settings enable row level security;
revoke all on public.site_settings from public, anon, authenticated;
grant select on public.site_settings to anon, authenticated;
grant update (accounts_on, login_google, login_linkedin, login_facebook) on public.site_settings to authenticated;
create policy "Everyone reads the switches" on public.site_settings for select to anon, authenticated using (true);
create policy "Admins change the switches" on public.site_settings for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

-- ---------- Players' scores and progress ----------

create table public.player_saves (
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  game_key   text not null,
  best       double precision not null default 0 check (best >= 0 and best < 1e12),
  data       jsonb not null default '{}' check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 100000),
  updated_at timestamptz not null default now(),
  primary key (user_id, game_key)
);

create function private.is_game(key text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.games where script_key = key)
$$;
revoke all on function private.is_game(text) from public, anon;
grant execute on function private.is_game(text) to authenticated;

-- A best score never goes down, also when two devices save at the same time
create function private.keep_best() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then new.best := greatest(new.best, old.best); end if;
  new.updated_at := now();
  return new;
end $$;
create trigger player_saves_keep_best before insert or update on public.player_saves
  for each row execute function private.keep_best();

alter table public.player_saves enable row level security;
revoke all on public.player_saves from public, anon, authenticated;
grant select, insert, update, delete on public.player_saves to authenticated;
create policy "Players read their own progress" on public.player_saves for select to authenticated
  using (user_id = (select auth.uid()));
-- Only for games that exist, so nobody can fill the table with other things
create policy "Players add their own progress" on public.player_saves for insert to authenticated
  with check (user_id = (select auth.uid()) and private.is_game(game_key));
create policy "Players change their own progress" on public.player_saves for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and private.is_game(game_key));
create policy "Players delete their own progress" on public.player_saves for delete to authenticated
  using (user_id = (select auth.uid()));

-- A player can delete their own account; their progress goes with it. Administrators step down first.
create function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'Not signed in' using errcode = '42501'; end if;
  if private.is_admin() then raise exception 'Administrators cannot delete their account here'; end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;

-- ---------- Administrators ----------

-- An administrator can let another registered person in, and take that away again, but never remove themselves
grant insert (user_id), delete on public.admin_users to authenticated;
create policy "Admins see all administrators" on public.admin_users for select to authenticated
  using ((select private.is_admin()));
create policy "Admins add administrators" on public.admin_users for insert to authenticated
  with check ((select private.is_admin()));
create policy "Admins remove other administrators" on public.admin_users for delete to authenticated
  using ((select private.is_admin()) and user_id <> (select auth.uid()));

-- The list of players for the dashboard. Email addresses are only ever given to an administrator.
create function public.admin_players(search text default '')
returns table (id uuid, email text, name text, provider text, created_at timestamptz, last_sign_in_at timestamptz,
               confirmed boolean, games bigint, is_admin boolean, total bigint)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'permission denied' using errcode = '42501'; end if;
  return query
    select u.id, u.email::text,
      left(coalesce(u.raw_user_meta_data ->> 'display_name', u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name', ''), 60),
      coalesce(u.raw_app_meta_data ->> 'provider', 'email'), u.created_at, u.last_sign_in_at, u.email_confirmed_at is not null,
      (select count(*) from public.player_saves s where s.user_id = u.id),
      exists (select 1 from public.admin_users a where a.user_id = u.id), count(*) over ()
    from auth.users u
    where search = '' or strpos(lower(coalesce(u.email, '') || ' ' || coalesce(u.raw_user_meta_data ->> 'display_name', u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name', '')), lower(search)) > 0
    order by u.created_at desc limit 200;
end $$;
revoke all on function public.admin_players(text) from public, anon;
grant execute on function public.admin_players(text) to authenticated;

commit;
