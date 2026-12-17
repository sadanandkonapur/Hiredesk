-- HireDesk migration 0007: Opportunity Radar (opportunities, opportunity_skills,
-- saved_opportunities, applications, application_events, notifications) + 90-day purge.
--
-- Depends on 0001 (profiles, set_updated_at), 0003 (skills), 0004 (resumes).

-- ---------------------------------------------------------------------------
-- opportunities
-- ---------------------------------------------------------------------------
create table public.opportunities (
  id uuid primary key default gen_random_uuid(),
  kind text not null
    check (kind in (
      'full_time',
      'internship',
      'part_time',
      'freelance',
      'hackathon',
      'technical_challenge',
      'mentorship',
      'learning',
      'startup_collaboration',
      'cofounder'
    )),
  title text not null
    check (char_length(title) between 1 and 180),
  summary text not null
    check (char_length(summary) between 1 and 500),
  description text not null
    check (char_length(description) between 1 and 8000),
  organization_id uuid,
  status text not null default 'draft'
    check (status in ('draft', 'published', 'closed')),
  work_mode text not null
    check (work_mode in ('remote', 'hybrid', 'on_site')),
  locations text[] not null default '{}'
    check (cardinality(locations) <= 10),
  experience_min_years integer
    check (experience_min_years is null or experience_min_years between 0 and 50),
  experience_max_years integer
    check (experience_max_years is null or experience_max_years between 0 and 50),
  compensation_text text
    check (compensation_text is null or char_length(compensation_text) between 1 and 160),
  deadline date,
  published_at timestamptz,
  is_sample boolean not null default false,
  created_by uuid references public.profiles (id) on delete set null,
  search_vector tsvector generated always as (
    to_tsvector(
      'english',
      coalesce(title, '') || ' ' || coalesce(summary, '') || ' ' || coalesce(description, '')
    )
  ) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint opportunities_published_has_timestamp
    check (status <> 'published' or published_at is not null),
  constraint opportunities_experience_order
    check (
      experience_min_years is null
      or experience_max_years is null
      or experience_min_years <= experience_max_years
    )
);

create index opportunities_search_gin_idx on public.opportunities using gin (search_vector);
create index opportunities_status_published_idx on public.opportunities (status, published_at desc);
create index opportunities_kind_idx on public.opportunities (kind);
create index opportunities_work_mode_idx on public.opportunities (work_mode);
create index opportunities_deadline_idx on public.opportunities (deadline);

create trigger opportunities_set_updated_at
  before update on public.opportunities
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- opportunity_skills
-- ---------------------------------------------------------------------------
create table public.opportunity_skills (
  opportunity_id uuid not null references public.opportunities (id) on delete cascade,
  skill_id uuid not null references public.skills (id) on delete restrict,
  required boolean not null default true,
  primary key (opportunity_id, skill_id)
);

create index opportunity_skills_skill_id_idx on public.opportunity_skills (skill_id);

-- ---------------------------------------------------------------------------
-- saved_opportunities
-- ---------------------------------------------------------------------------
create table public.saved_opportunities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  opportunity_id uuid not null references public.opportunities (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_id, opportunity_id)
);

create index saved_opportunities_user_id_idx on public.saved_opportunities (user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- applications
-- ---------------------------------------------------------------------------
create table public.applications (
  id uuid primary key default gen_random_uuid(),
  opportunity_id uuid not null references public.opportunities (id) on delete restrict,
  applicant_id uuid references public.profiles (id) on delete set null,
  status text not null default 'submitted'
    check (status in (
      'submitted',
      'under_review',
      'shortlisted',
      'interview',
      'offer',
      'hired',
      'rejected',
      'withdrawn'
    )),
  cover_note text
    check (cover_note is null or char_length(cover_note) between 1 and 2000),
  resume_id uuid references public.resumes (id) on delete set null,
  resume_storage_path text
    check (resume_storage_path is null or char_length(resume_storage_path) between 1 and 300),
  submitted_at timestamptz not null default now(),
  withdrawn_at timestamptz,
  deletion_due_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint applications_detached_has_deletion_due
    check (applicant_id is not null or deletion_due_at is not null)
);

create unique index applications_opportunity_applicant_uniq
  on public.applications (opportunity_id, applicant_id)
  where applicant_id is not null;

create index applications_applicant_id_idx on public.applications (applicant_id, submitted_at desc);
create index applications_deletion_due_idx
  on public.applications (deletion_due_at)
  where applicant_id is null;

create trigger applications_set_updated_at
  before update on public.applications
  for each row execute function public.set_updated_at();

-- Enforce at database level that applications can only target published opportunities.
create or replace function public.check_application_opportunity_published()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status text;
begin
  select status into v_status
  from public.opportunities
  where id = new.opportunity_id;

  if v_status is distinct from 'published' then
    raise exception 'Applications are only allowed for published opportunities';
  end if;
  return new;
end;
$$;

create trigger applications_only_published
  before insert on public.applications
  for each row execute function public.check_application_opportunity_published();

-- ---------------------------------------------------------------------------
-- application_events (append-only)
-- ---------------------------------------------------------------------------
create table public.application_events (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications (id) on delete cascade,
  from_status text,
  to_status text not null,
  actor_id uuid references public.profiles (id) on delete set null,
  note text
    check (note is null or char_length(note) between 1 and 500),
  created_at timestamptz not null default now()
);

create index application_events_app_id_idx on public.application_events (application_id, created_at asc);

-- ---------------------------------------------------------------------------
-- notifications
-- ---------------------------------------------------------------------------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  type text not null
    check (char_length(type) between 1 and 60),
  title text not null
    check (char_length(title) between 1 and 160),
  body text not null
    check (char_length(body) between 1 and 500),
  link text
    check (link is null or char_length(link) between 1 and 200),
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index notifications_recipient_read_idx on public.notifications (recipient_id, read_at);

-- ---------------------------------------------------------------------------
-- 90-day purge function for detached applications (run manually until Phase 9).
-- ---------------------------------------------------------------------------
create or replace function public.purge_expired_deleted_applications()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_deleted integer;
begin
  delete from public.applications
  where applicant_id is null
    and deletion_due_at is not null
    and deletion_due_at <= now();
  get diagnostics v_deleted = row_count;
  return v_deleted;
end;
$$;

revoke all on function public.purge_expired_deleted_applications() from public;
grant execute on function public.purge_expired_deleted_applications() to service_role;

-- ---------------------------------------------------------------------------
-- Privileges
-- ---------------------------------------------------------------------------
revoke all on
  public.opportunities,
  public.opportunity_skills,
  public.saved_opportunities,
  public.applications,
  public.application_events,
  public.notifications
  from anon, authenticated;

grant select on public.opportunities, public.opportunity_skills to anon, authenticated;

grant select, insert, delete on public.saved_opportunities to authenticated;

grant select, insert on public.applications to authenticated;
grant update (status, withdrawn_at) on public.applications to authenticated;

grant select, insert on public.application_events to authenticated;

grant select, insert on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;

grant select, insert, update, delete on
  public.opportunities,
  public.opportunity_skills,
  public.saved_opportunities,
  public.applications,
  public.application_events,
  public.notifications
  to service_role;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.opportunities enable row level security;
alter table public.opportunity_skills enable row level security;
alter table public.saved_opportunities enable row level security;
alter table public.applications enable row level security;
alter table public.application_events enable row level security;
alter table public.notifications enable row level security;

-- opportunities: published rows visible to everyone; drafts/closed only to creator or admin.
create policy opportunities_select_published
  on public.opportunities for select
  to anon, authenticated
  using (status = 'published');

create policy opportunities_select_own_or_admin
  on public.opportunities for select
  to authenticated
  using (
    created_by = (select auth.uid())
    or exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.platform_role = 'platform_admin'
    )
  );

-- opportunity_skills: visible when parent opportunity is published.
create policy opportunity_skills_select_published
  on public.opportunity_skills for select
  to anon, authenticated
  using (
    exists (
      select 1 from public.opportunities o
      where o.id = opportunity_id and o.status = 'published'
    )
  );

-- saved_opportunities: owner only.
create policy saved_opportunities_select_own
  on public.saved_opportunities for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy saved_opportunities_insert_own
  on public.saved_opportunities for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy saved_opportunities_delete_own
  on public.saved_opportunities for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- applications: applicant sees and submits only their own; can only withdraw.
create policy applications_select_own
  on public.applications for select
  to authenticated
  using ((select auth.uid()) = applicant_id);

create policy applications_insert_own
  on public.applications for insert
  to authenticated
  with check ((select auth.uid()) = applicant_id and status = 'submitted');

create policy applications_withdraw_own
  on public.applications for update
  to authenticated
  using ((select auth.uid()) = applicant_id)
  with check ((select auth.uid()) = applicant_id and status = 'withdrawn');

-- application_events: append-only, applicant sees and inserts events for own applications.
create policy application_events_select_own
  on public.application_events for select
  to authenticated
  using (
    exists (
      select 1 from public.applications a
      where a.id = application_id and a.applicant_id = (select auth.uid())
    )
  );

create policy application_events_insert_own
  on public.application_events for insert
  to authenticated
  with check (
    exists (
      select 1 from public.applications a
      where a.id = application_id and a.applicant_id = (select auth.uid())
    )
  );

-- notifications: recipient only.
create policy notifications_select_own
  on public.notifications for select
  to authenticated
  using ((select auth.uid()) = recipient_id);

create policy notifications_insert_own
  on public.notifications for insert
  to authenticated
  with check ((select auth.uid()) = recipient_id);

create policy notifications_update_own
  on public.notifications for update
  to authenticated
  using ((select auth.uid()) = recipient_id)
  with check ((select auth.uid()) = recipient_id);

-- ---------------------------------------------------------------------------
-- Sample opportunities seed (clearly flagged is_sample = true).
-- ---------------------------------------------------------------------------
insert into public.opportunities (
  id, kind, title, summary, description, status, work_mode, locations,
  experience_min_years, experience_max_years, compensation_text, deadline,
  published_at, is_sample
) values
  (
    'a0000000-0000-4000-8000-000000000001',
    'full_time',
    'Frontend Engineer (Next.js & TypeScript)',
    'Build accessible web workflows for a B2B SaaS product team in Bengaluru.',
    'Sample listing for Opportunity Radar. Work with React, Next.js, TypeScript, and Tailwind CSS to ship accessible interfaces with strong automated test coverage.',
    'published', 'hybrid', array['Bengaluru', 'Remote (India)'],
    1, 4, '₹12L – ₹18L / year (sample)', current_date + 30, now(), true
  ),
  (
    'a0000000-0000-4000-8000-000000000002',
    'internship',
    'Backend & PostgreSQL Engineering Intern',
    'Six-month paid internship focusing on API design, SQL performance, and testing.',
    'Sample listing for Opportunity Radar. Pair with senior engineers on PostgreSQL schema design, Row Level Security, and Node.js services.',
    'published', 'remote', array['Remote (India)'],
    0, 1, '₹25,000 / month (sample)', current_date + 21, now(), true
  ),
  (
    'a0000000-0000-4000-8000-000000000003',
    'hackathon',
    'Civic Tech Accessibility Hackathon 2026',
    '48-hour online build sprint focused on WCAG 2.2 AA public-service tools.',
    'Sample listing for Opportunity Radar. Form a team of 2–4 builders and ship a working prototype with verified accessibility checks.',
    'published', 'remote', array['Online'],
    0, 10, 'Prize pool ₹2,00,000 (sample)', current_date + 14, now(), true
  ),
  (
    'a0000000-0000-4000-8000-000000000004',
    'mentorship',
    'Early-Career Systems Design Mentorship Cohort',
    'Eight-week structured mentorship with staff engineers reviewing real architecture docs.',
    'Sample listing for Opportunity Radar. Weekly small-group reviews covering data modeling, security boundaries, and testing strategies.',
    'published', 'remote', array['Online'],
    0, 3, 'Free cohort (sample)', current_date + 25, now(), true
  ),
  (
    'a0000000-0000-4000-8000-000000000005',
    'freelance',
    'Design Systems Audit & Component Documentation',
    'Four-week contract to audit contrast, keyboard navigation, and token usage.',
    'Sample listing for Opportunity Radar. Deliver a prioritized accessibility report and reusable component documentation.',
    'published', 'remote', array['Remote'],
    2, 6, '₹1,20,000 fixed (sample)', current_date + 18, now(), true
  ),
  (
    'a0000000-0000-4000-8000-000000000006',
    'startup_collaboration',
    'Founding Full-Stack Collaborator — Climate Data Tools',
    'Collaborate on an open-source emissions dashboard for small manufacturers.',
    'Sample listing for Opportunity Radar. Looking for a builder comfortable with TypeScript, PostgreSQL, and data visualization.',
    'published', 'hybrid', array['Pune', 'Remote'],
    1, 5, 'Equity / stipend negotiable (sample)', current_date + 40, now(), true
  )
on conflict (id) do nothing;
