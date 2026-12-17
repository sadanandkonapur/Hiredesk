-- HireDesk migration 0011: Organization-scoped application review policies (Phase 6.4).
--
-- Depends on 0007 (opportunities, applications, application_events) and 0009 (is_org_member, has_org_role).
-- Recruiters see applications ONLY for jobs in organizations they belong to.

create policy applications_select_org_member
  on public.applications for select
  to authenticated
  using (
    exists (
      select 1 from public.opportunities o
      where o.id = opportunity_id
        and o.organization_id is not null
        and public.is_org_member(o.organization_id, (select auth.uid()))
    )
  );

create policy applications_update_org_recruiter
  on public.applications for update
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

create policy application_events_select_org_member
  on public.application_events for select
  to authenticated
  using (
    exists (
      select 1
      from public.applications a
      join public.opportunities o on o.id = a.opportunity_id
      where a.id = application_id
        and o.organization_id is not null
        and public.is_org_member(o.organization_id, (select auth.uid()))
    )
  );

create policy application_events_insert_org_recruiter
  on public.application_events for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.applications a
      join public.opportunities o on o.id = a.opportunity_id
      where a.id = application_id
        and o.organization_id is not null
        and public.has_org_role(o.organization_id, (select auth.uid()), array['owner', 'admin', 'recruiter'])
    )
  );
