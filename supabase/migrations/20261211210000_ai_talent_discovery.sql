-- Phase 7: AI Talent Discovery (confirmed job requirements & audited match runs)

create table if not exists public.job_requirements (
  id uuid primary key default gen_random_uuid(),
  opportunity_id uuid not null references public.opportunities(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  label text not null check (char_length(label) between 1 and 120),
  importance text not null check (importance in ('must_have', 'nice_to_have')),
  ambiguous boolean not null default false,
  confirmed boolean not null default false,
  confirmed_by uuid references auth.users(id) on delete set null,
  confirmed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_job_requirements_opportunity on public.job_requirements(opportunity_id);

alter table public.job_requirements enable row level security;

create policy "job_requirements_select_org_member"
  on public.job_requirements
  for select
  to authenticated
  using (public.is_org_member(organization_id, (select auth.uid())));

create policy "job_requirements_manage_org_recruiter"
  on public.job_requirements
  for all
  to authenticated
  using (public.has_org_role(organization_id, (select auth.uid()), array['owner', 'admin', 'recruiter']))
  with check (public.has_org_role(organization_id, (select auth.uid()), array['owner', 'admin', 'recruiter']));

create table if not exists public.candidate_match_runs (
  id uuid primary key default gen_random_uuid(),
  opportunity_id uuid not null references public.opportunities(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  application_id uuid not null references public.applications(id) on delete cascade,
  breakdown jsonb not null,
  explanation jsonb,
  prompt_version text not null default 'deterministic-v1',
  model text,
  input_hash text not null,
  flagged_for_review boolean not null default false,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists idx_candidate_match_runs_app on public.candidate_match_runs(application_id, created_at desc);

alter table public.candidate_match_runs enable row level security;

-- Match runs are visible only to organization members, never to candidates.
create policy "candidate_match_runs_select_org_member"
  on public.candidate_match_runs
  for select
  to authenticated
  using (public.is_org_member(organization_id, (select auth.uid())));

create policy "candidate_match_runs_insert_org_recruiter"
  on public.candidate_match_runs
  for insert
  to authenticated
  with check (
    created_by = (select auth.uid())
    and public.has_org_role(organization_id, (select auth.uid()), array['owner', 'admin', 'recruiter'])
  );
