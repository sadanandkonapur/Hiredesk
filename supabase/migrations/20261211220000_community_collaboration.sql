-- Phase 8: Community & Collaboration (connections, mentorship, teams, communities, reports/moderation)

alter table public.profile_settings
  add column if not exists discoverable_collaborator boolean not null default false,
  add column if not exists discoverable_mentor boolean not null default false,
  add column if not exists discoverable_cofounder boolean not null default false,
  add column if not exists cofounder_stage text,
  add column if not exists cofounder_commitment text;

create table if not exists public.connections (
  id uuid primary key default gen_random_uuid(),
  requester_id uuid not null references auth.users(id) on delete cascade,
  addressee_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'declined', 'withdrawn', 'blocked')),
  created_at timestamptz not null default now(),
  responded_at timestamptz,
  check (requester_id <> addressee_id)
);

-- Unique on the unordered pair of users
create unique index if not exists idx_connections_unordered_pair
  on public.connections (least(requester_id, addressee_id), greatest(requester_id, addressee_id));

alter table public.connections enable row level security;

-- Only the two parties see non-block rows; blocked rows are visible ONLY to the blocker (requester_id).
create policy "connections_select_parties_or_blocker"
  on public.connections
  for select
  to authenticated
  using (
    (status = 'blocked' and requester_id = (select auth.uid()))
    or (
      status <> 'blocked'
      and (requester_id = (select auth.uid()) or addressee_id = (select auth.uid()))
    )
  );

create policy "connections_insert_requester"
  on public.connections
  for insert
  to authenticated
  with check (requester_id = (select auth.uid()));

create policy "connections_update_parties"
  on public.connections
  for update
  to authenticated
  using (requester_id = (select auth.uid()) or addressee_id = (select auth.uid()))
  with check (requester_id = (select auth.uid()) or addressee_id = (select auth.uid()));

create table if not exists public.mentorship_requests (
  id uuid primary key default gen_random_uuid(),
  mentee_id uuid not null references auth.users(id) on delete cascade,
  mentor_id uuid not null references auth.users(id) on delete cascade,
  message text not null check (char_length(message) between 1 and 1000),
  status text not null default 'pending'
    check (status in ('pending', 'accepted', 'declined', 'withdrawn')),
  created_at timestamptz not null default now(),
  check (mentee_id <> mentor_id)
);

alter table public.mentorship_requests enable row level security;

create policy "mentorship_requests_select_parties"
  on public.mentorship_requests
  for select
  to authenticated
  using (mentee_id = (select auth.uid()) or mentor_id = (select auth.uid()));

create policy "mentorship_requests_insert_mentee"
  on public.mentorship_requests
  for insert
  to authenticated
  with check (mentee_id = (select auth.uid()));

create policy "mentorship_requests_update_parties"
  on public.mentorship_requests
  for update
  to authenticated
  using (mentee_id = (select auth.uid()) or mentor_id = (select auth.uid()))
  with check (mentee_id = (select auth.uid()) or mentor_id = (select auth.uid()));

create table if not exists public.teams (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  description text,
  visibility text not null default 'private' check (visibility in ('private', 'members_only')),
  created_by uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table if not exists public.team_members (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member' check (role in ('lead', 'member')),
  status text not null default 'active' check (status in ('active', 'left', 'removed')),
  joined_at timestamptz not null default now(),
  unique (team_id, user_id)
);

create table if not exists public.team_invitations (
  id uuid primary key default gen_random_uuid(),
  team_id uuid not null references public.teams(id) on delete cascade,
  invitee_id uuid not null references auth.users(id) on delete cascade,
  invited_by uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now()
);

alter table public.teams enable row level security;
alter table public.team_members enable row level security;
alter table public.team_invitations enable row level security;

create policy "teams_select_member"
  on public.teams
  for select
  to authenticated
  using (
    created_by = (select auth.uid())
    or exists (
      select 1 from public.team_members tm
      where tm.team_id = teams.id and tm.user_id = (select auth.uid()) and tm.status = 'active'
    )
  );

create policy "teams_insert_creator"
  on public.teams
  for insert
  to authenticated
  with check (created_by = (select auth.uid()));

create policy "team_members_select_member"
  on public.team_members
  for select
  to authenticated
  using (
    user_id = (select auth.uid())
    or exists (
      select 1 from public.team_members tm2
      where tm2.team_id = team_members.team_id and tm2.user_id = (select auth.uid()) and tm2.status = 'active'
    )
  );

create policy "team_invitations_select_parties"
  on public.team_invitations
  for select
  to authenticated
  using (invitee_id = (select auth.uid()) or invited_by = (select auth.uid()));

create table if not exists public.communities (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 120),
  slug text not null unique,
  description text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.community_members (
  id uuid primary key default gen_random_uuid(),
  community_id uuid not null references public.communities(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  unique (community_id, user_id)
);

alter table public.communities enable row level security;
alter table public.community_members enable row level security;

create policy "communities_select_authenticated"
  on public.communities
  for select
  to authenticated
  using (true);

create policy "community_members_select_own"
  on public.community_members
  for select
  to authenticated
  using (user_id = (select auth.uid()));

create policy "community_members_insert_own"
  on public.community_members
  for insert
  to authenticated
  with check (user_id = (select auth.uid()));

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users(id) on delete cascade,
  target_type text not null
    check (target_type in ('profile', 'team', 'challenge', 'opportunity', 'mentorship_request')),
  target_id uuid not null,
  reason_code text not null check (char_length(reason_code) between 2 and 60),
  details text check (details is null or char_length(details) <= 2000),
  status text not null default 'open' check (status in ('open', 'actioned', 'dismissed')),
  moderation_action text
    check (moderation_action is null or moderation_action in ('dismiss', 'warn', 'hide_content', 'suspend_account')),
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_reports_status_created on public.reports(status, created_at desc);

alter table public.reports enable row level security;

-- Reporter sees only their own submitted reports; reported users NEVER see reporter_id.
create policy "reports_select_own"
  on public.reports
  for select
  to authenticated
  using (reporter_id = (select auth.uid()));

create policy "reports_insert_own"
  on public.reports
  for insert
  to authenticated
  with check (reporter_id = (select auth.uid()));
