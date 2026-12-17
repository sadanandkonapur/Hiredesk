-- HireDesk migration 0010: Organization job creation, editing, publishing (Phase 6.3).
--
-- Depends on 0007 (opportunities, opportunity_skills) and 0009 (organizations, has_org_role).
-- Unverified organizations may create drafts only; publishing requires verification_status = 'verified'.

alter table public.opportunities
  add constraint opportunities_organization_id_fkey
  foreign key (organization_id) references public.organizations (id) on delete restrict;

-- Enforce decision D3 at the database level: only verified organizations can publish jobs.
create or replace function public.check_org_verified_before_publish()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status text;
begin
  if new.organization_id is not null and new.status = 'published' then
    select verification_status into v_status
    from public.organizations
    where id = new.organization_id;

    if v_status is distinct from 'verified' then
      raise exception 'Organization must be verified before publishing jobs';
    end if;
  end if;
  return new;
end;
$$;

create trigger opportunities_publish_requires_verified_org
  before insert or update on public.opportunities
  for each row execute function public.check_org_verified_before_publish();

-- Privileges: org members can insert/update jobs, never delete (close instead to preserve applications).
grant insert on public.opportunities to authenticated;
grant update (
  kind,
  title,
  summary,
  description,
  status,
  work_mode,
  locations,
  experience_min_years,
  experience_max_years,
  compensation_text,
  deadline,
  published_at
) on public.opportunities to authenticated;

grant insert, delete on public.opportunity_skills to authenticated;

-- RLS policies for organization jobs
create policy opportunities_select_org_member
  on public.opportunities for select
  to authenticated
  using (
    organization_id is not null
    and public.is_org_member(organization_id, (select auth.uid()))
  );

create policy opportunities_insert_org_recruiter
  on public.opportunities for insert
  to authenticated
  with check (
    organization_id is not null
    and created_by = (select auth.uid())
    and public.has_org_role(organization_id, (select auth.uid()), array['owner', 'admin', 'recruiter'])
  );

create policy opportunities_update_org_recruiter
  on public.opportunities for update
  to authenticated
  using (
    organization_id is not null
    and public.has_org_role(organization_id, (select auth.uid()), array['owner', 'admin', 'recruiter'])
  )
  with check (
    organization_id is not null
    and public.has_org_role(organization_id, (select auth.uid()), array['owner', 'admin', 'recruiter'])
  );

create policy opportunity_skills_manage_org_recruiter
  on public.opportunity_skills for all
  to authenticated
  using (
    exists (
      select 1 from public.opportunities o
      where o.id = opportunity_id
        and o.organization_id is not null
        and public.has_org_role(o.organization_id, (select auth.uid()), array['owner', 'admin', 'recruiter'])
    )
  )
  with check (
    exists (
      select 1 from public.opportunities o
      where o.id = opportunity_id
        and o.organization_id is not null
        and public.has_org_role(o.organization_id, (select auth.uid()), array['owner', 'admin', 'recruiter'])
    )
  );
