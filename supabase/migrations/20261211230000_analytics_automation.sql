-- Phase 9: Analytics events, profile completion snapshots, notification preferences, and job locks

create table if not exists public.analytics_events (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references auth.users(id) on delete set null,
  event_name text not null check (
    event_name in (
      'opportunity_viewed',
      'application_submitted',
      'status_changed',
      'interview_scheduled',
      'profile_published',
      'report_filed'
    )
  ),
  entity_type text not null,
  entity_id uuid,
  occurred_at timestamptz not null default now(),
  properties jsonb not null default '{}'::jsonb
);

create index if not exists idx_analytics_events_name_time
  on public.analytics_events(event_name, occurred_at desc);

alter table public.analytics_events enable row level security;

create policy "analytics_events_select_own"
  on public.analytics_events
  for select
  to authenticated
  using (actor_id = (select auth.uid()));

create table if not exists public.profile_completion_snapshots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  snapshot_date date not null,
  completion_percent int not null check (completion_percent between 0 and 100),
  created_at timestamptz not null default now(),
  unique (user_id, snapshot_date)
);

alter table public.profile_completion_snapshots enable row level security;

create policy "profile_snapshots_select_own"
  on public.profile_completion_snapshots
  for select
  to authenticated
  using (user_id = (select auth.uid()));

create table if not exists public.notification_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  email_applications boolean not null default false,
  email_interviews boolean not null default false,
  email_recruiter_digest boolean not null default false,
  updated_at timestamptz not null default now()
);

alter table public.notification_preferences enable row level security;

create policy "notification_preferences_manage_own"
  on public.notification_preferences
  for all
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create table if not exists public.job_runs (
  id uuid primary key default gen_random_uuid(),
  job_name text not null,
  status text not null check (status in ('running', 'completed', 'failed')),
  processed_count int not null default 0,
  error_code text,
  started_at timestamptz not null default now(),
  finished_at timestamptz
);

-- Prevent overlapping runs of the same background job
create unique index if not exists idx_job_runs_active_lock
  on public.job_runs(job_name)
  where status = 'running';

alter table public.job_runs enable row level security;
