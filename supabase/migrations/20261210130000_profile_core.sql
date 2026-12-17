-- HireDesk migration 0002: profile core, education, work experience, profile photo bucket.
--
-- Depends on 0001 (profiles, set_updated_at). Every new table has RLS enabled.
-- Access is granted explicitly per role. Owners only: no policy grants access to anon.
-- The photo bucket is private. Reads use short-lived signed URLs created by server code.

-- ---------------------------------------------------------------------------
-- profiles: profile core fields. Each is a nullable or empty-default column.
-- Length limits are enforced here and again in the app (Zod).
-- Element length for preferred_locations is app-enforced: CHECK cannot use subqueries.
-- ---------------------------------------------------------------------------
alter table public.profiles
  add column about text
    check (about is null or char_length(about) between 1 and 2000),
  add column location text
    check (location is null or char_length(location) between 1 and 120),
  add column preferred_locations text[] not null default '{}'
    check (cardinality(preferred_locations) <= 10),
  add column work_preferences text[] not null default '{}'
    check (work_preferences <@ array['remote', 'hybrid', 'on_site']::text[]),
  add column career_goals text
    check (career_goals is null or char_length(career_goals) between 1 and 1000),
  add column github_url text
    check (github_url is null or char_length(github_url) between 1 and 200),
  add column portfolio_url text
    check (portfolio_url is null or char_length(portfolio_url) between 1 and 200),
  -- Storage object path inside the profile-photos bucket: "<user id>/<file>".
  -- The app writes it only after the upload succeeds, and checks the prefix.
  add column photo_path text
    check (photo_path is null or char_length(photo_path) between 1 and 300);

-- profiles: owner may update the new editable columns. platform_role stays unchanged.
grant update (about, location, preferred_locations, work_preferences, career_goals, github_url, portfolio_url, photo_path)
  on public.profiles to authenticated;

-- ---------------------------------------------------------------------------
-- educations
-- ---------------------------------------------------------------------------
create table public.educations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  institution text not null
    check (char_length(institution) between 1 and 200),
  degree text
    check (degree is null or char_length(degree) between 1 and 200),
  field_of_study text
    check (field_of_study is null or char_length(field_of_study) between 1 and 200),
  start_date date not null,
  end_date date,
  description text
    check (description is null or char_length(description) between 1 and 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint educations_dates_in_order check (end_date is null or end_date >= start_date)
);

create index educations_user_id_idx on public.educations (user_id);

create trigger educations_set_updated_at
  before update on public.educations
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- work_experiences
-- ---------------------------------------------------------------------------
create table public.work_experiences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  company text not null
    check (char_length(company) between 1 and 200),
  job_title text not null
    check (char_length(job_title) between 1 and 200),
  location text
    check (location is null or char_length(location) between 1 and 120),
  start_date date not null,
  end_date date,
  is_current boolean not null default false,
  description text
    check (description is null or char_length(description) between 1 and 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint work_experiences_dates_in_order check (end_date is null or end_date >= start_date),
  constraint work_experiences_current_has_no_end check (not is_current or end_date is null)
);

create index work_experiences_user_id_idx on public.work_experiences (user_id);

create trigger work_experiences_set_updated_at
  before update on public.work_experiences
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Privileges for the new tables. Start from nothing for API roles, then grant the minimum.
-- user_id is never granted for update, so an entry cannot be moved to another user.
-- ---------------------------------------------------------------------------
revoke all on public.educations, public.work_experiences from anon, authenticated;

grant select, insert, delete on public.educations to authenticated;
grant update (institution, degree, field_of_study, start_date, end_date, description)
  on public.educations to authenticated;

grant select, insert, delete on public.work_experiences to authenticated;
grant update (company, job_title, location, start_date, end_date, is_current, description)
  on public.work_experiences to authenticated;

grant select, insert, update, delete on public.educations, public.work_experiences to service_role;

-- ---------------------------------------------------------------------------
-- Row Level Security: owner only, for every operation, on both tables.
-- ---------------------------------------------------------------------------
alter table public.educations enable row level security;
alter table public.work_experiences enable row level security;

create policy educations_select_own
  on public.educations for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy educations_insert_own
  on public.educations for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy educations_update_own
  on public.educations for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy educations_delete_own
  on public.educations for delete
  to authenticated
  using ((select auth.uid()) = user_id);

create policy work_experiences_select_own
  on public.work_experiences for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy work_experiences_insert_own
  on public.work_experiences for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy work_experiences_update_own
  on public.work_experiences for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy work_experiences_delete_own
  on public.work_experiences for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- Profile photo bucket. Private. MIME allowlist and a 2 MiB limit are enforced by
-- Storage itself, in addition to the checks in the app.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('profile-photos', 'profile-photos', false, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- Owner-only access to objects in the user's own folder. No policy for anon, and no public read.
create policy profile_photos_select_own
  on storage.objects for select
  to authenticated
  using (bucket_id = 'profile-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy profile_photos_insert_own
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'profile-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy profile_photos_update_own
  on storage.objects for update
  to authenticated
  using (bucket_id = 'profile-photos' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'profile-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy profile_photos_delete_own
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'profile-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
