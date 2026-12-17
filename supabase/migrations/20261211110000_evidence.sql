-- HireDesk migration 0005: Proof-of-Work Passport (evidence and evidence_skills).
--
-- Depends on 0001 (profiles, set_updated_at) and 0003 (skills).
-- RLS enabled. Owner-only access. verification_status defaults to 'unverified' and
-- cannot be changed by authenticated users.

-- ---------------------------------------------------------------------------
-- evidence
-- ---------------------------------------------------------------------------
create table public.evidence (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  title text not null
    check (char_length(title) between 1 and 160),
  description text
    check (description is null or char_length(description) between 1 and 2000),
  evidence_type text not null
    check (evidence_type in (
      'project',
      'github_repo',
      'live_demo',
      'certificate',
      'work_sample',
      'challenge',
      'contribution',
      'achievement'
    )),
  url text
    check (url is null or char_length(url) between 1 and 300),
  storage_path text
    check (storage_path is null or char_length(storage_path) between 1 and 300),
  occurred_on date,
  source text not null default 'self_reported'
    check (source in ('self_reported')),
  verification_status text not null default 'unverified'
    check (verification_status in ('unverified', 'link_checked', 'verified')),
  verified_by uuid references public.profiles (id) on delete set null,
  verified_at timestamptz,
  visibility text not null default 'private'
    check (visibility in ('private', 'public')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint evidence_has_url_or_file check (url is not null or storage_path is not null),
  constraint evidence_verified_fields check (
    (verification_status = 'verified' and verified_by is not null and verified_at is not null)
    or (verification_status <> 'verified' and verified_by is null and verified_at is null)
  )
);

create index evidence_user_id_idx on public.evidence (user_id);

create trigger evidence_set_updated_at
  before update on public.evidence
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- evidence_skills
-- ---------------------------------------------------------------------------
create table public.evidence_skills (
  evidence_id uuid not null references public.evidence (id) on delete cascade,
  skill_id uuid not null references public.skills (id) on delete restrict,
  primary key (evidence_id, skill_id)
);

create index evidence_skills_skill_id_idx on public.evidence_skills (skill_id);

-- ---------------------------------------------------------------------------
-- Privileges. user_id, source, verification_status, verified_by, verified_at
-- are never granted for update to authenticated.
-- ---------------------------------------------------------------------------
revoke all on public.evidence, public.evidence_skills from anon, authenticated;

grant select, insert, delete on public.evidence to authenticated;
grant update (title, description, evidence_type, url, storage_path, occurred_on, visibility)
  on public.evidence to authenticated;

grant select, insert, delete on public.evidence_skills to authenticated;

grant select, insert, update, delete on public.evidence, public.evidence_skills to service_role;

-- ---------------------------------------------------------------------------
-- Row Level Security: owner only.
-- ---------------------------------------------------------------------------
alter table public.evidence enable row level security;
alter table public.evidence_skills enable row level security;

create policy evidence_select_own
  on public.evidence for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy evidence_insert_own
  on public.evidence for insert
  to authenticated
  with check (
    (select auth.uid()) = user_id
    and verification_status = 'unverified'
    and verified_by is null
    and verified_at is null
  );

create policy evidence_update_own
  on public.evidence for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy evidence_delete_own
  on public.evidence for delete
  to authenticated
  using ((select auth.uid()) = user_id);

create policy evidence_skills_select_own
  on public.evidence_skills for select
  to authenticated
  using (
    exists (
      select 1 from public.evidence e
      where e.id = evidence_id and e.user_id = (select auth.uid())
    )
  );

create policy evidence_skills_insert_own
  on public.evidence_skills for insert
  to authenticated
  with check (
    exists (
      select 1 from public.evidence e
      where e.id = evidence_id and e.user_id = (select auth.uid())
    )
  );

create policy evidence_skills_delete_own
  on public.evidence_skills for delete
  to authenticated
  using (
    exists (
      select 1 from public.evidence e
      where e.id = evidence_id and e.user_id = (select auth.uid())
    )
  );
