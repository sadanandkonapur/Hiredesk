-- HireDesk migration 0001: identity profiles, consents, audit log.
--
-- Identity source is auth.users. This migration adds application data only.
-- Every table here has RLS enabled. Access is granted explicitly per role,
-- because new public tables are no longer exposed to the Data API by default.
--
-- Deviation from docs/DATABASE_SCHEMA.md: profiles.onboarded_at is added so the
-- app can require onboarding before workspace routes. Recorded in the log.

-- ---------------------------------------------------------------------------
-- Shared trigger: keeps updated_at current on in-place edits.
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- profiles: one row per auth.users row, created by trigger.
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  platform_role text not null default 'member'
    check (platform_role in ('member', 'platform_admin')),
  primary_role text not null default 'individual'
    check (primary_role in ('individual', 'recruiter')),
  full_name text
    check (full_name is null or char_length(full_name) between 1 and 120),
  headline text
    check (headline is null or char_length(headline) between 1 and 120),
  onboarded_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- consents: what the user agreed to, and when. Withdrawal is an in-place edit.
-- ---------------------------------------------------------------------------
create table public.consents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  purpose text not null
    check (purpose in ('account', 'profile_publishing', 'ai_processing')),
  version text not null check (char_length(version) between 1 and 32),
  granted_at timestamptz not null default now(),
  withdrawn_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint consents_withdrawn_after_granted
    check (withdrawn_at is null or withdrawn_at >= granted_at)
);

create index consents_user_id_idx on public.consents (user_id);

create trigger consents_set_updated_at
  before update on public.consents
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- audit_logs: append-only. Written by the service role only.
-- metadata must never contain personal content (enforced by code review and
-- by the object check below; it is not a content filter).
-- ---------------------------------------------------------------------------
create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles (id) on delete set null,
  action text not null check (char_length(action) between 1 and 80),
  entity_type text not null check (char_length(entity_type) between 1 and 80),
  entity_id text check (entity_id is null or char_length(entity_id) between 1 and 120),
  metadata jsonb not null default '{}'::jsonb
    check (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz not null default now()
);

create index audit_logs_actor_id_idx on public.audit_logs (actor_id);
create index audit_logs_created_at_idx on public.audit_logs (created_at desc);

-- ---------------------------------------------------------------------------
-- Signup trigger: create the profile row, and the account consent record, for
-- every new auth user, in the same transaction as the signup.
-- SECURITY DEFINER is required because the trigger runs as supabase_auth_admin,
-- which cannot write to public tables. This is a trigger function: PostgREST
-- cannot call it as RPC. Execute is revoked from API roles as a second guard.
-- The role choice is self-declared and only sets a category, never permissions.
-- The consent version is recorded as sent by the app; the app validates acceptance.
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
  v_role text;
  v_privacy_version text;
begin
  v_name := nullif(left(btrim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), 120), '');
  v_role := coalesce(new.raw_user_meta_data ->> 'primary_role', 'individual');
  v_privacy_version := nullif(left(btrim(coalesce(new.raw_user_meta_data ->> 'privacy_notice_version', '')), 32), '');

  if v_role not in ('individual', 'recruiter') then
    v_role := 'individual';
  end if;

  insert into public.profiles (id, full_name, primary_role)
  values (new.id, v_name, v_role)
  on conflict (id) do nothing;

  if v_privacy_version is not null then
    insert into public.consents (user_id, purpose, version)
    values (new.id, 'account', v_privacy_version);
  end if;

  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Privileges. Start from nothing for the API roles, then grant the minimum.
-- ---------------------------------------------------------------------------
revoke all on public.profiles, public.consents, public.audit_logs
  from anon, authenticated;

-- profiles: read own row; update only editable columns.
-- platform_role is NOT granted to authenticated, so it cannot be changed by a user.
grant select on public.profiles to authenticated;
grant update (full_name, headline, primary_role, onboarded_at) on public.profiles to authenticated;

-- consents: read own rows, record new consent, withdraw (edit withdrawn_at only).
grant select, insert on public.consents to authenticated;
grant update (withdrawn_at) on public.consents to authenticated;

-- audit_logs: readable by platform admins through RLS. No write grant.
grant select on public.audit_logs to authenticated;

-- service_role bypasses RLS and is the only writer of audit_logs and platform_role.
grant select, insert, update, delete on public.profiles, public.consents, public.audit_logs
  to service_role;

-- ---------------------------------------------------------------------------
-- Row Level Security. Every policy names its role and checks ownership.
-- (select auth.uid()) is wrapped so Postgres evaluates it once per statement.
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.consents enable row level security;
alter table public.audit_logs enable row level security;

create policy profiles_select_own
  on public.profiles for select
  to authenticated
  using ((select auth.uid()) = id);

create policy profiles_update_own
  on public.profiles for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

create policy consents_select_own
  on public.consents for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy consents_insert_own
  on public.consents for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy consents_update_own
  on public.consents for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy audit_logs_select_platform_admin
  on public.audit_logs for select
  to authenticated
  using (
    exists (
      select 1
      from public.profiles p
      where p.id = (select auth.uid())
        and p.platform_role = 'platform_admin'
    )
  );

-- No insert, update or delete policy on audit_logs: append-only for every
-- non-service role. No delete policy on profiles or consents: deletion is
-- performed through the service role in Phase 3.
