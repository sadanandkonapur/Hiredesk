-- HireDesk migration 0008: AI Career Twin tables
-- (ai_runs, ai_suggestions, career_plans, career_plan_steps, recommendations).
--
-- Depends on 0001 (profiles, set_updated_at) and 0007 (opportunities).
-- RLS enabled on every table. Only server code (service_role) writes ai_runs.

-- ---------------------------------------------------------------------------
-- ai_runs
-- ---------------------------------------------------------------------------
create table public.ai_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  feature text not null
    check (feature in (
      'resume_extraction',
      'profile_improvement',
      'skill_gap',
      'career_roadmap',
      'opportunity_explanation',
      'job_analysis',
      'interview_prep',
      'interview_feedback',
      'resume_improvement'
    )),
  prompt_version text not null
    check (char_length(prompt_version) between 1 and 40),
  model text
    check (model is null or char_length(model) between 1 and 80),
  input_hash text not null
    check (input_hash ~ '^[0-9a-f]{64}$'),
  status text not null
    check (status in ('queued', 'running', 'succeeded', 'failed', 'invalid_output', 'unavailable')),
  output_json jsonb,
  error_code text
    check (error_code is null or char_length(error_code) between 1 and 80),
  input_tokens integer,
  output_tokens integer,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);

create index ai_runs_user_feature_idx on public.ai_runs (user_id, feature, created_at desc);

-- Prevent duplicate in-flight runs for the same user, feature, and input hash.
create unique index ai_runs_in_flight_uniq
  on public.ai_runs (user_id, feature, input_hash)
  where status in ('queued', 'running');

-- ---------------------------------------------------------------------------
-- ai_suggestions: AI proposes; user accepts or dismisses.
-- ---------------------------------------------------------------------------
create table public.ai_suggestions (
  id uuid primary key default gen_random_uuid(),
  run_id uuid not null references public.ai_runs (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  target text not null
    check (char_length(target) between 1 and 80),
  proposed_value_json jsonb not null,
  status text not null default 'proposed'
    check (status in ('proposed', 'accepted', 'dismissed')),
  decided_at timestamptz,
  created_at timestamptz not null default now()
);

create index ai_suggestions_user_status_idx on public.ai_suggestions (user_id, status, created_at desc);

-- ---------------------------------------------------------------------------
-- career_plans and career_plan_steps
-- ---------------------------------------------------------------------------
create table public.career_plans (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  goal text not null
    check (char_length(goal) between 1 and 300),
  hours_per_week integer not null
    check (hours_per_week between 1 and 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index career_plans_user_id_idx on public.career_plans (user_id, created_at desc);

create trigger career_plans_set_updated_at
  before update on public.career_plans
  for each row execute function public.set_updated_at();

create table public.career_plan_steps (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references public.career_plans (id) on delete cascade,
  position integer not null check (position >= 1),
  description text not null check (char_length(description) between 1 and 500),
  reason text not null check (char_length(reason) between 1 and 500),
  suggested_evidence_type text not null check (char_length(suggested_evidence_type) between 1 and 40),
  completed_at timestamptz,
  created_at timestamptz not null default now()
);

create index career_plan_steps_plan_pos_idx on public.career_plan_steps (plan_id, position asc);

-- ---------------------------------------------------------------------------
-- recommendations: rule-based ranking + optional AI explanation
-- ---------------------------------------------------------------------------
create table public.recommendations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  opportunity_id uuid not null references public.opportunities (id) on delete cascade,
  score_basis_json jsonb not null,
  explanation text,
  created_at timestamptz not null default now(),
  dismissed_at timestamptz,
  unique (user_id, opportunity_id)
);

create index recommendations_user_id_idx on public.recommendations (user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Privileges
-- ---------------------------------------------------------------------------
revoke all on
  public.ai_runs,
  public.ai_suggestions,
  public.career_plans,
  public.career_plan_steps,
  public.recommendations
  from anon, authenticated;

-- ai_runs: read-only for owner; only service_role writes runs.
grant select on public.ai_runs to authenticated;

-- ai_suggestions: owner reads and decides status/decided_at only.
grant select on public.ai_suggestions to authenticated;
grant update (status, decided_at) on public.ai_suggestions to authenticated;

-- career_plans and steps: owner manages plans and step completion.
grant select, insert, delete on public.career_plans to authenticated;
grant select, insert, delete on public.career_plan_steps to authenticated;
grant update (completed_at) on public.career_plan_steps to authenticated;

-- recommendations: owner reads and can dismiss.
grant select on public.recommendations to authenticated;
grant update (dismissed_at) on public.recommendations to authenticated;

grant select, insert, update, delete on
  public.ai_runs,
  public.ai_suggestions,
  public.career_plans,
  public.career_plan_steps,
  public.recommendations
  to service_role;

-- ---------------------------------------------------------------------------
-- Row Level Security: owner only, explicit to authenticated.
-- ---------------------------------------------------------------------------
alter table public.ai_runs enable row level security;
alter table public.ai_suggestions enable row level security;
alter table public.career_plans enable row level security;
alter table public.career_plan_steps enable row level security;
alter table public.recommendations enable row level security;

create policy ai_runs_select_own
  on public.ai_runs for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy ai_suggestions_select_own
  on public.ai_suggestions for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy ai_suggestions_update_own
  on public.ai_suggestions for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy career_plans_select_own
  on public.career_plans for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy career_plans_insert_own
  on public.career_plans for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy career_plans_delete_own
  on public.career_plans for delete
  to authenticated
  using ((select auth.uid()) = user_id);

create policy career_plan_steps_select_own
  on public.career_plan_steps for select
  to authenticated
  using (
    exists (
      select 1 from public.career_plans p
      where p.id = plan_id and p.user_id = (select auth.uid())
    )
  );

create policy career_plan_steps_insert_own
  on public.career_plan_steps for insert
  to authenticated
  with check (
    exists (
      select 1 from public.career_plans p
      where p.id = plan_id and p.user_id = (select auth.uid())
    )
  );

create policy career_plan_steps_update_own
  on public.career_plan_steps for update
  to authenticated
  using (
    exists (
      select 1 from public.career_plans p
      where p.id = plan_id and p.user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.career_plans p
      where p.id = plan_id and p.user_id = (select auth.uid())
    )
  );

create policy recommendations_select_own
  on public.recommendations for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy recommendations_update_own
  on public.recommendations for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
