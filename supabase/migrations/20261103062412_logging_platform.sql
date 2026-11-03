-- Platform behavior for Prisma-owned logging tables and profiles.is_admin.
-- Apply after prisma/migrations/20261103143000_logging.
-- Does not create tables, columns, ordinary indexes, or constraints.

-- ---------------------------------------------------------------------------
-- is_admin cannot be flipped through a normal profile update.
-- Bootstrap and the admin grant action set app.allow_admin_change for one
-- transaction. Inserts without that setting are forced back to false.
-- ---------------------------------------------------------------------------
create or replace function private.protect_profile_is_admin()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.is_admin is true
       and current_setting('app.allow_admin_change', true) is distinct from 'on' then
      new.is_admin := false;
    end if;
    return new;
  end if;

  if new.is_admin is distinct from old.is_admin
     and current_setting('app.allow_admin_change', true) is distinct from 'on' then
    raise exception 'is_admin cannot be changed';
  end if;

  return new;
end;
$$;

revoke all on function private.protect_profile_is_admin() from public, anon, authenticated;

drop trigger if exists profiles_protect_is_admin on public.profiles;
create trigger profiles_protect_is_admin
  before insert or update on public.profiles
  for each row execute function private.protect_profile_is_admin();

-- ---------------------------------------------------------------------------
-- Audit, security, and application logs are append-only.
-- Deletes run only while app.allow_log_purge is set for the transaction.
-- ---------------------------------------------------------------------------
create or replace function private.reject_log_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE'
     and current_setting('app.allow_log_purge', true) = 'on' then
    return old;
  end if;

  raise exception 'log records are append-only';
end;
$$;

revoke all on function private.reject_log_mutation() from public, anon, authenticated;

drop trigger if exists audit_logs_append_only on public.audit_logs;
create trigger audit_logs_append_only
  before update or delete on public.audit_logs
  for each row execute function private.reject_log_mutation();

drop trigger if exists security_events_append_only on public.security_events;
create trigger security_events_append_only
  before update or delete on public.security_events
  for each row execute function private.reject_log_mutation();

drop trigger if exists app_logs_append_only on public.app_logs;
create trigger app_logs_append_only
  before update or delete on public.app_logs
  for each row execute function private.reject_log_mutation();

-- No policies: the Data API denies every row. The app uses the Prisma connection.
alter table public.audit_logs enable row level security;
alter table public.security_events enable row level security;
alter table public.app_logs enable row level security;

alter table public.audit_logs force row level security;
alter table public.security_events force row level security;
alter table public.app_logs force row level security;

revoke all on public.audit_logs, public.security_events, public.app_logs from anon, authenticated;
