-- Phase 6.5: Recruiter notes (internal-only, never visible to candidates)

create table if not exists public.recruiter_notes (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.applications(id) on delete cascade,
  author_id uuid references auth.users(id) on delete set null,
  body text not null check (char_length(body) between 1 and 4000),
  created_at timestamptz not null default now()
);

create index if not exists idx_recruiter_notes_application_created
  on public.recruiter_notes(application_id, created_at desc);

alter table public.recruiter_notes enable row level security;

-- Only organization members who can see the application may read recruiter notes.
-- Candidates never have SELECT access to recruiter_notes.
create policy "recruiter_notes_select_org_member"
  on public.recruiter_notes
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.applications a
      join public.opportunities o on o.id = a.opportunity_id
      where a.id = recruiter_notes.application_id
        and o.organization_id is not null
        and public.is_org_member(o.organization_id, (select auth.uid()))
    )
  );

create policy "recruiter_notes_insert_org_recruiter"
  on public.recruiter_notes
  for insert
  to authenticated
  with check (
    author_id = (select auth.uid())
    and exists (
      select 1
      from public.applications a
      join public.opportunities o on o.id = a.opportunity_id
      where a.id = recruiter_notes.application_id
        and o.organization_id is not null
        and public.has_org_role(o.organization_id, (select auth.uid()), array['owner', 'admin', 'recruiter'])
    )
  );

create policy "recruiter_notes_delete_author_or_admin"
  on public.recruiter_notes
  for delete
  to authenticated
  using (
    author_id = (select auth.uid())
    or exists (
      select 1
      from public.applications a
      join public.opportunities o on o.id = a.opportunity_id
      where a.id = recruiter_notes.application_id
        and o.organization_id is not null
        and public.has_org_role(o.organization_id, (select auth.uid()), array['owner', 'admin'])
    )
  );
