-- Phase 6.7: Interview scheduling & internal interview feedback

create table if not exists public.interviews (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications(id) on delete cascade,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  scheduled_at timestamptz not null,
  duration_minutes int not null default 45 check (duration_minutes between 15 and 240),
  format text not null check (format in ('video', 'phone', 'onsite')),
  location_or_link text not null check (char_length(location_or_link) between 1 and 500),
  interviewer_ids uuid[] not null default array[]::uuid[],
  status text not null default 'scheduled' check (status in ('scheduled', 'completed', 'cancelled')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_interviews_application on public.interviews(application_id, scheduled_at desc);
create index if not exists idx_interviews_org_time on public.interviews(organization_id, scheduled_at);

alter table public.interviews enable row level security;

create policy "interviews_select_org_member"
  on public.interviews
  for select
  to authenticated
  using (public.is_org_member(organization_id, (select auth.uid())));

-- Candidate sees scheduled time and link for their own applications.
create policy "interviews_select_applicant"
  on public.interviews
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.applications a
      where a.id = interviews.application_id
        and a.applicant_id = (select auth.uid())
    )
  );

create policy "interviews_insert_org_recruiter"
  on public.interviews
  for insert
  to authenticated
  with check (
    created_by = (select auth.uid())
    and public.has_org_role(organization_id, (select auth.uid()), array['owner', 'admin', 'recruiter'])
  );

create policy "interviews_update_org_recruiter"
  on public.interviews
  for update
  to authenticated
  using (public.has_org_role(organization_id, (select auth.uid()), array['owner', 'admin', 'recruiter']))
  with check (public.has_org_role(organization_id, (select auth.uid()), array['owner', 'admin', 'recruiter']));

create table if not exists public.interview_feedback (
  id uuid primary key default gen_random_uuid(),
  interview_id uuid not null references public.interviews(id) on delete cascade,
  author_id uuid references auth.users(id) on delete set null,
  outcome text not null check (outcome in ('strong_yes', 'yes', 'neutral', 'no')),
  notes text not null check (char_length(notes) between 1 and 4000),
  created_at timestamptz not null default now()
);

create index if not exists idx_interview_feedback_interview on public.interview_feedback(interview_id, created_at desc);

alter table public.interview_feedback enable row level security;

-- Feedback is visible to organization members ONLY. Candidates never have SELECT access.
create policy "interview_feedback_select_org_member"
  on public.interview_feedback
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.interviews i
      where i.id = interview_feedback.interview_id
        and public.is_org_member(i.organization_id, (select auth.uid()))
    )
  );

create policy "interview_feedback_insert_org_recruiter"
  on public.interview_feedback
  for insert
  to authenticated
  with check (
    author_id = (select auth.uid())
    and exists (
      select 1
      from public.interviews i
      where i.id = interview_feedback.interview_id
        and public.has_org_role(i.organization_id, (select auth.uid()), array['owner', 'admin', 'recruiter'])
    )
  );
