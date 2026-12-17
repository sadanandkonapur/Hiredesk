-- HireDesk migration 0009: Organizations, memberships, and invitations (Phase 6.1).
--
-- Depends on 0001 (profiles, set_updated_at).
-- RLS enabled on every table. Membership helper functions use security definer
-- with fixed search_path = ''.

-- ---------------------------------------------------------------------------
-- organizations
-- ---------------------------------------------------------------------------
create table public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null
    check (char_length(name) between 2 and 140),
  slug text not null unique
    check (slug ~ '^[a-z0-9](?:[a-z0-9-]{1,58}[a-z0-9])$'),
  website text
    check (website is null or char_length(website) between 1 and 200),
  description text
    check (description is null or char_length(description) between 1 and 2000),
  logo_path text
    check (logo_path is null or char_length(logo_path) between 1 and 300),
  verification_status text not null default 'unverified'
    check (verification_status in ('unverified', 'verified')),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger organizations_set_updated_at
  before update on public.organizations
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- organization_members
-- ---------------------------------------------------------------------------
create table public.organization_members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null
    check (role in ('owner', 'admin', 'recruiter', 'viewer')),
  status text not null default 'active'
    check (status in ('active', 'removed')),
  joined_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, user_id)
);

create index organization_members_user_id_idx on public.organization_members (user_id, status);
create index organization_members_org_id_idx on public.organization_members (organization_id, status);

create trigger organization_members_set_updated_at
  before update on public.organization_members
  for each row execute function public.set_updated_at();

-- Ensure an organization cannot lose its last active owner without transferring ownership.
create or replace function public.ensure_org_has_active_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_org_id uuid;
  v_owner_count integer;
begin
  v_org_id := coalesce(old.organization_id, new.organization_id);
  if not exists (select 1 from public.organizations where id = v_org_id) then
    return null;
  end if;

  select count(*) into v_owner_count
  from public.organization_members
  where organization_id = v_org_id
    and role = 'owner'
    and status = 'active';

  if v_owner_count < 1 then
    raise exception 'Organization must retain at least one active owner';
  end if;
  return null;
end;
$$;

create constraint trigger org_must_have_owner
  after update or delete on public.organization_members
  deferrable initially deferred
  for each row execute function public.ensure_org_has_active_owner();

-- ---------------------------------------------------------------------------
-- organization_invitations (tokens stored hashed only)
-- ---------------------------------------------------------------------------
create table public.organization_invitations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations (id) on delete cascade,
  email text not null
    check (char_length(email) between 3 and 254),
  role text not null
    check (role in ('admin', 'recruiter', 'viewer')),
  token_hash text not null unique
    check (token_hash ~ '^[0-9a-f]{64}$'),
  expires_at timestamptz not null,
  accepted_at timestamptz,
  revoked_at timestamptz,
  invited_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create index organization_invitations_org_idx
  on public.organization_invitations (organization_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Security-definer membership helpers with fixed search_path
-- ---------------------------------------------------------------------------
create or replace function public.is_org_member(p_org_id uuid, p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.organization_members
    where organization_id = p_org_id
      and user_id = p_user_id
      and status = 'active'
  );
$$;

create or replace function public.has_org_role(p_org_id uuid, p_user_id uuid, p_roles text[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.organization_members
    where organization_id = p_org_id
      and user_id = p_user_id
      and status = 'active'
      and role = any(p_roles)
  );
$$;

revoke all on function public.is_org_member(uuid, uuid) from public;
revoke all on function public.has_org_role(uuid, uuid, text[]) from public;
grant execute on function public.is_org_member(uuid, uuid) to authenticated, service_role;
grant execute on function public.has_org_role(uuid, uuid, text[]) to authenticated, service_role;

-- ---------------------------------------------------------------------------
-- Privileges. verification_status is never granted for update to authenticated.
-- ---------------------------------------------------------------------------
revoke all on
  public.organizations,
  public.organization_members,
  public.organization_invitations
  from anon, authenticated;

grant select, insert on public.organizations to authenticated;
grant update (name, website, description, logo_path) on public.organizations to authenticated;

grant select, insert, delete on public.organization_members to authenticated;
grant update (role, status) on public.organization_members to authenticated;

grant select, insert on public.organization_invitations to authenticated;
grant update (revoked_at) on public.organization_invitations to authenticated;

grant select, insert, update, delete on
  public.organizations,
  public.organization_members,
  public.organization_invitations
  to service_role;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.organizations enable row level security;
alter table public.organization_members enable row level security;
alter table public.organization_invitations enable row level security;

-- organizations: members read their orgs; any authenticated user may register a new org.
create policy organizations_select_member
  on public.organizations for select
  to authenticated
  using (
    public.is_org_member(id, (select auth.uid()))
    or created_by = (select auth.uid())
  );

create policy organizations_insert_authenticated
  on public.organizations for insert
  to authenticated
  with check (
    created_by = (select auth.uid())
    and verification_status = 'unverified'
  );

create policy organizations_update_admin
  on public.organizations for update
  to authenticated
  using (public.has_org_role(id, (select auth.uid()), array['owner', 'admin']))
  with check (public.has_org_role(id, (select auth.uid()), array['owner', 'admin']));

-- organization_members: members read their org; owners/admins manage members.
create policy organization_members_select_member
  on public.organization_members for select
  to authenticated
  using (public.is_org_member(organization_id, (select auth.uid())));

create policy organization_members_insert_owner_or_admin
  on public.organization_members for insert
  to authenticated
  with check (
    (
      user_id = (select auth.uid())
      and role = 'owner'
      and exists (
        select 1 from public.organizations o
        where o.id = organization_id and o.created_by = (select auth.uid())
      )
    )
    or public.has_org_role(organization_id, (select auth.uid()), array['owner', 'admin'])
  );

create policy organization_members_update_admin
  on public.organization_members for update
  to authenticated
  using (public.has_org_role(organization_id, (select auth.uid()), array['owner', 'admin']))
  with check (public.has_org_role(organization_id, (select auth.uid()), array['owner', 'admin']));

create policy organization_members_delete_admin
  on public.organization_members for delete
  to authenticated
  using (public.has_org_role(organization_id, (select auth.uid()), array['owner', 'admin']));

-- organization_invitations: owners/admins manage invitations for their org.
create policy organization_invitations_select_admin
  on public.organization_invitations for select
  to authenticated
  using (public.has_org_role(organization_id, (select auth.uid()), array['owner', 'admin']));

create policy organization_invitations_insert_admin
  on public.organization_invitations for insert
  to authenticated
  with check (
    invited_by = (select auth.uid())
    and public.has_org_role(organization_id, (select auth.uid()), array['owner', 'admin'])
  );

create policy organization_invitations_update_admin
  on public.organization_invitations for update
  to authenticated
  using (public.has_org_role(organization_id, (select auth.uid()), array['owner', 'admin']))
  with check (public.has_org_role(organization_id, (select auth.uid()), array['owner', 'admin']));
