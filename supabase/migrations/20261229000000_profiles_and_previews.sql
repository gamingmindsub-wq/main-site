-- Player profiles, and preview videos in storage. Run after 20261228100000_players_and_uploads.sql.
begin;

-- ---------- Preview videos ----------

alter table public.games add column preview_url text check (
  preview_url ~ '^https?://[a-z0-9.:-]+/storage/v1/object/public/game-previews/[a-z0-9-]+\.[0-9a-f]{8}\.(mp4|webm)$');
grant select (preview_url) on public.games to anon;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('game-previews', 'game-previews', true, 10485760, array['video/mp4', 'video/webm'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

create policy "Admins see previews" on storage.objects for select to authenticated
  using (bucket_id = 'game-previews' and (select private.is_admin()));
create policy "Admins add previews" on storage.objects for insert to authenticated
  with check (bucket_id = 'game-previews' and name ~ '^[a-z0-9-]+\.[0-9a-f]{8}\.(mp4|webm)$' and (select private.is_admin()));
create policy "Admins delete previews" on storage.objects for delete to authenticated
  using (bucket_id = 'game-previews' and (select private.is_admin()));

-- ---------- Profiles ----------

-- The name stays in the account itself; everything here is private to the player and the administrators
create table public.profiles (
  user_id       uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  phone         text not null default '' check (phone = '' or phone ~ '^\+[1-9][0-9]{6,14}$'),
  phone_country text not null default '' check (phone_country = '' or phone_country ~ '^[A-Z]{2}$'),
  address_line1 text not null default '' check (length(address_line1) <= 120),
  address_line2 text not null default '' check (length(address_line2) <= 120),
  city          text not null default '' check (length(city) <= 80),
  region        text not null default '' check (length(region) <= 80),
  postal_code   text not null default '' check (length(postal_code) <= 20),
  country       text not null default '' check (country = '' or country ~ '^[A-Z]{2}$'),
  updated_at    timestamptz not null default now()
);

create function private.touch_profile() returns trigger
language plpgsql set search_path = '' as $$ begin new.updated_at := now(); return new; end $$;
create trigger profiles_touch before update on public.profiles for each row execute function private.touch_profile();

alter table public.profiles enable row level security;
revoke all on public.profiles from public, anon, authenticated;
grant select, insert, update on public.profiles to authenticated;
create policy "Players read their own profile" on public.profiles for select to authenticated using (user_id = (select auth.uid()));
create policy "Players add their own profile" on public.profiles for insert to authenticated with check (user_id = (select auth.uid()));
create policy "Players change their own profile" on public.profiles for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- The phone number typed at sign-up arrives with the new account. It is moved to the profile and taken out of the
-- account data, because that data is also kept in the player's browser. A problem here never stops a sign-up.
create function private.new_player() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  tel text := coalesce(new.raw_user_meta_data ->> 'phone', '');
  land text := coalesce(new.raw_user_meta_data ->> 'phone_country', '');
begin
  insert into public.profiles (user_id, phone, phone_country, country) values (new.id,
    case when tel ~ '^\+[1-9][0-9]{6,14}$' then tel else '' end,
    case when land ~ '^[A-Z]{2}$' then land else '' end, case when land ~ '^[A-Z]{2}$' then land else '' end)
  on conflict do nothing;
  if new.raw_user_meta_data ?| array['phone', 'phone_country'] then
    update auth.users set raw_user_meta_data = raw_user_meta_data - 'phone' - 'phone_country' where id = new.id;
  end if;
  return new;
exception when others then
  raise warning 'Profile not made for %: %', new.id, sqlerrm;
  return new;
end $$;
revoke all on function private.new_player() from public, anon, authenticated;
create trigger new_player after insert on auth.users for each row execute function private.new_player();

-- The dashboard's list of players, now with phone and country
drop function public.admin_players(text);
create function public.admin_players(search text default '')
returns table (id uuid, email text, name text, provider text, created_at timestamptz, last_sign_in_at timestamptz,
               confirmed boolean, games bigint, is_admin boolean, total bigint, phone text, country text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'permission denied' using errcode = '42501'; end if;
  return query
    select u.id, u.email::text,
      left(coalesce(u.raw_user_meta_data ->> 'display_name', u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name', ''), 60),
      coalesce(u.raw_app_meta_data ->> 'provider', 'email'), u.created_at, u.last_sign_in_at, u.email_confirmed_at is not null,
      (select count(*) from public.player_saves s where s.user_id = u.id),
      exists (select 1 from public.admin_users a where a.user_id = u.id), count(*) over (), coalesce(p.phone, ''), coalesce(p.country, '')
    from auth.users u left join public.profiles p on p.user_id = u.id
    where search = '' or strpos(lower(coalesce(u.email, '') || ' ' || coalesce(p.phone, '') || ' ' || coalesce(u.raw_user_meta_data ->> 'display_name', u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name', '')), lower(search)) > 0
    order by u.created_at desc limit 200;
end $$;
revoke all on function public.admin_players(text) from public, anon;
grant execute on function public.admin_players(text) to authenticated;

commit;
