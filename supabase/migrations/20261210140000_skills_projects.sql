-- HireDesk migration 0003: canonical skills catalog, candidate skills, soft skills, projects.
--
-- Depends on 0001 (profiles, set_updated_at). Every new table has RLS enabled.
-- Access is granted explicitly per role. No policy grants access to anon.

-- ---------------------------------------------------------------------------
-- skills: canonical catalog, seeded. Read-only for authenticated users.
-- ---------------------------------------------------------------------------
create table public.skills (
  id uuid primary key default gen_random_uuid(),
  name text not null
    check (char_length(name) between 1 and 80),
  slug text not null unique
    check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' and char_length(slug) between 1 and 80),
  category text not null
    check (category in ('languages', 'frontend', 'backend', 'data', 'cloud', 'design', 'product', 'tools')),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create index skills_category_active_idx on public.skills (category, name) where is_active;

-- Seed canonical skills (idempotent on slug).
insert into public.skills (name, slug, category) values
  ('TypeScript', 'typescript', 'languages'),
  ('JavaScript', 'javascript', 'languages'),
  ('Python', 'python', 'languages'),
  ('Java', 'java', 'languages'),
  ('Go', 'go', 'languages'),
  ('Rust', 'rust', 'languages'),
  ('C++', 'cpp', 'languages'),
  ('SQL', 'sql', 'languages'),
  ('React', 'react', 'frontend'),
  ('Next.js', 'nextjs', 'frontend'),
  ('HTML & CSS', 'html-css', 'frontend'),
  ('Tailwind CSS', 'tailwind-css', 'frontend'),
  ('Vue.js', 'vuejs', 'frontend'),
  ('Accessibility (WCAG)', 'accessibility-wcag', 'frontend'),
  ('Node.js', 'nodejs', 'backend'),
  ('PostgreSQL', 'postgresql', 'backend'),
  ('REST APIs', 'rest-apis', 'backend'),
  ('GraphQL', 'graphql', 'backend'),
  ('Supabase', 'supabase', 'backend'),
  ('Django', 'django', 'backend'),
  ('Spring Boot', 'spring-boot', 'backend'),
  ('Data Analysis', 'data-analysis', 'data'),
  ('Machine Learning', 'machine-learning', 'data'),
  ('Pandas', 'pandas', 'data'),
  ('Power BI', 'power-bi', 'data'),
  ('Excel', 'excel', 'data'),
  ('AWS', 'aws', 'cloud'),
  ('Docker', 'docker', 'cloud'),
  ('Kubernetes', 'kubernetes', 'cloud'),
  ('Linux', 'linux', 'cloud'),
  ('CI/CD', 'ci-cd', 'cloud'),
  ('UI Design', 'ui-design', 'design'),
  ('UX Research', 'ux-research', 'design'),
  ('Figma', 'figma', 'design'),
  ('Design Systems', 'design-systems', 'design'),
  ('Product Management', 'product-management', 'product'),
  ('Agile Delivery', 'agile-delivery', 'product'),
  ('Technical Writing', 'technical-writing', 'product'),
  ('Git', 'git', 'tools'),
  ('Automated Testing', 'automated-testing', 'tools')
on conflict (slug) do nothing;

-- ---------------------------------------------------------------------------
-- candidate_skills: user's technical/domain skills.
-- Either references a canonical skill or stores a self-reported custom skill
-- flagged for later normalization.
-- ---------------------------------------------------------------------------
create table public.candidate_skills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  skill_id uuid references public.skills (id) on delete restrict,
  custom_name text
    check (custom_name is null or char_length(custom_name) between 1 and 80),
  proficiency text
    check (proficiency is null or proficiency in ('beginner', 'intermediate', 'advanced', 'expert')),
  source text not null default 'self_reported'
    check (source in ('self_reported')),
  needs_normalization boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint candidate_skills_catalog_or_custom check (
    (skill_id is not null and custom_name is null and not needs_normalization)
    or (skill_id is null and custom_name is not null and needs_normalization)
  )
);

create index candidate_skills_user_id_idx on public.candidate_skills (user_id);

create unique index candidate_skills_user_catalog_uniq
  on public.candidate_skills (user_id, skill_id)
  where skill_id is not null;

create unique index candidate_skills_user_custom_uniq
  on public.candidate_skills (user_id, lower(custom_name))
  where custom_name is not null;

create trigger candidate_skills_set_updated_at
  before update on public.candidate_skills
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- soft_skills: stored separately, always self-reported.
-- ---------------------------------------------------------------------------
create table public.soft_skills (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  name text not null
    check (char_length(name) between 1 and 80),
  source text not null default 'self_reported'
    check (source in ('self_reported')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index soft_skills_user_id_idx on public.soft_skills (user_id);

create unique index soft_skills_user_name_uniq
  on public.soft_skills (user_id, lower(name));

create trigger soft_skills_set_updated_at
  before update on public.soft_skills
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- projects
-- ---------------------------------------------------------------------------
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  title text not null
    check (char_length(title) between 1 and 160),
  description text
    check (description is null or char_length(description) between 1 and 2000),
  role text
    check (role is null or char_length(role) between 1 and 120),
  start_date date,
  end_date date,
  technologies text[] not null default '{}'
    check (cardinality(technologies) <= 15),
  links jsonb not null default '[]'::jsonb
    check (jsonb_typeof(links) = 'array' and jsonb_array_length(links) <= 5),
  visibility text not null default 'private'
    check (visibility in ('private', 'public')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint projects_dates_in_order check (end_date is null or start_date is null or end_date >= start_date)
);

create index projects_user_id_idx on public.projects (user_id);

create trigger projects_set_updated_at
  before update on public.projects
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Privileges. Start from nothing for API roles, then grant the minimum.
-- user_id and source are never granted for update.
-- ---------------------------------------------------------------------------
revoke all on public.skills, public.candidate_skills, public.soft_skills, public.projects
  from anon, authenticated;

grant select on public.skills to authenticated;

grant select, insert, delete on public.candidate_skills to authenticated;
grant update (proficiency) on public.candidate_skills to authenticated;

grant select, insert, delete on public.soft_skills to authenticated;
grant update (name) on public.soft_skills to authenticated;

grant select, insert, delete on public.projects to authenticated;
grant update (title, description, role, start_date, end_date, technologies, links, visibility)
  on public.projects to authenticated;

grant select, insert, update, delete
  on public.skills, public.candidate_skills, public.soft_skills, public.projects
  to service_role;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
alter table public.skills enable row level security;
alter table public.candidate_skills enable row level security;
alter table public.soft_skills enable row level security;
alter table public.projects enable row level security;

-- skills: authenticated users can read active catalog entries only.
create policy skills_select_active
  on public.skills for select
  to authenticated
  using (is_active);

-- candidate_skills: owner only.
create policy candidate_skills_select_own
  on public.candidate_skills for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy candidate_skills_insert_own
  on public.candidate_skills for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy candidate_skills_update_own
  on public.candidate_skills for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy candidate_skills_delete_own
  on public.candidate_skills for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- soft_skills: owner only.
create policy soft_skills_select_own
  on public.soft_skills for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy soft_skills_insert_own
  on public.soft_skills for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy soft_skills_update_own
  on public.soft_skills for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy soft_skills_delete_own
  on public.soft_skills for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- projects: owner only (public portfolio read path arrives in sub-gate 3.5).
create policy projects_select_own
  on public.projects for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy projects_insert_own
  on public.projects for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy projects_update_own
  on public.projects for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy projects_delete_own
  on public.projects for delete
  to authenticated
  using ((select auth.uid()) = user_id);
