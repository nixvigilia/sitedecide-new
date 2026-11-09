-- Platform layer for the Prisma-owned tables created by
-- prisma/migrations/20261102120000_init. Apply after `pnpm db:deploy`.
-- No table, column, constraint, or ordinary index is defined here.

-- ---------------------------------------------------------------------------
-- Extensions
-- ---------------------------------------------------------------------------
create extension if not exists postgis with schema extensions;

-- Security-definer functions live outside the Data API's exposed schemas.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- auth.users -> public.profiles
-- ---------------------------------------------------------------------------
create or replace function private.sync_profile_from_auth_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    delete from public.profiles where id = old.id;
    return old;
  end if;

  insert into public.profiles (id, email, full_name, avatar_url, created_at, updated_at)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    coalesce(new.raw_user_meta_data ->> 'avatar_url', new.raw_user_meta_data ->> 'picture'),
    now(),
    now()
  )
  on conflict (id) do update
    set email = excluded.email,
        full_name = coalesce(excluded.full_name, public.profiles.full_name),
        avatar_url = coalesce(excluded.avatar_url, public.profiles.avatar_url),
        updated_at = now();

  return new;
end;
$$;

revoke all on function private.sync_profile_from_auth_user() from public, anon, authenticated;

-- auth.users survives a local Prisma reset, so these triggers must be
-- replaceable when scripts/supabase-sync-local.mjs reapplies this file.
drop trigger if exists on_auth_user_created on auth.users;
drop trigger if exists on_auth_user_updated on auth.users;
drop trigger if exists on_auth_user_deleted on auth.users;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.sync_profile_from_auth_user();

create trigger on_auth_user_updated
  after update of email, raw_user_meta_data on auth.users
  for each row execute function private.sync_profile_from_auth_user();

create trigger on_auth_user_deleted
  after delete on auth.users
  for each row execute function private.sync_profile_from_auth_user();

-- Backfill users that signed up before this migration.
insert into public.profiles (id, email, full_name, avatar_url, created_at, updated_at)
select
  u.id,
  u.email,
  coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name'),
  coalesce(u.raw_user_meta_data ->> 'avatar_url', u.raw_user_meta_data ->> 'picture'),
  now(),
  now()
from auth.users u
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- The app reads and writes through Prisma on a privileged connection and
-- enforces ownership in lib/data. These policies are defense in depth for
-- any Data API access with a user JWT.
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.chats enable row level security;
alter table public.messages enable row level security;
alter table public.votes enable row level security;
alter table public.analyses enable row level security;
alter table public._prisma_migrations enable row level security;

revoke all on public.profiles, public.chats, public.messages, public.votes, public.analyses from anon;
revoke all on public._prisma_migrations from anon, authenticated;

create policy profiles_select_own on public.profiles
  for select to authenticated
  using (id = (select auth.uid()));

create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy chats_select_own on public.chats
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy chats_insert_own on public.chats
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy chats_update_own on public.chats
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy chats_delete_own on public.chats
  for delete to authenticated
  using (user_id = (select auth.uid()));

create policy messages_select_own on public.messages
  for select to authenticated
  using (exists (
    select 1 from public.chats c
    where c.id = messages.chat_id and c.user_id = (select auth.uid())
  ));

create policy messages_insert_own on public.messages
  for insert to authenticated
  with check (exists (
    select 1 from public.chats c
    where c.id = messages.chat_id and c.user_id = (select auth.uid())
  ));

create policy messages_delete_own on public.messages
  for delete to authenticated
  using (exists (
    select 1 from public.chats c
    where c.id = messages.chat_id and c.user_id = (select auth.uid())
  ));

create policy votes_all_own on public.votes
  for all to authenticated
  using (exists (
    select 1 from public.chats c
    where c.id = votes.chat_id and c.user_id = (select auth.uid())
  ))
  with check (exists (
    select 1 from public.chats c
    where c.id = votes.chat_id and c.user_id = (select auth.uid())
  ));

create policy analyses_select_own on public.analyses
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy analyses_insert_own on public.analyses
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy analyses_update_own on public.analyses
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy analyses_delete_own on public.analyses
  for delete to authenticated
  using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Specialized index (Prisma cannot represent PostGIS expression indexes).
-- findAnalysesNearPoint in lib/data/analysis.ts uses this exact expression.
-- ---------------------------------------------------------------------------
create index analyses_location_geography_idx
  on public.analyses
  using gist (
    extensions.geography(
      extensions.st_setsrid(extensions.st_makepoint(longitude, latitude), 4326)
    )
  );
