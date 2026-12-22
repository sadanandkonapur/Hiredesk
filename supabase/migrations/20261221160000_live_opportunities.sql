-- Retain historical references while retiring any demo listings from older installations.
update public.opportunities set status = 'closed'
where is_sample and status = 'published';

alter table public.opportunities add constraint opportunities_no_published_samples
  check (not is_sample or status <> 'published');

-- Organization rows are private. Expose only whether a given posting is open,
-- even when the caller can separately read draft/closed rows as an org member.
create function public.is_open_opportunity(p_id uuid)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.opportunities o
    join public.organizations org on org.id = o.organization_id
    where o.id = p_id
      and org.verification_status = 'verified'
      and o.status = 'published'
      and not o.is_sample
      and o.published_at <= now()
      and (o.deadline is null or o.deadline >= (now() at time zone 'UTC')::date)
  );
$$;

revoke all on function public.is_open_opportunity(uuid) from public;
grant execute on function public.is_open_opportunity(uuid) to anon, authenticated, service_role;

alter policy opportunities_select_published on public.opportunities
  using (status = 'published' and public.is_open_opportunity(id));

alter policy opportunity_skills_select_published on public.opportunity_skills
  using (public.is_open_opportunity(opportunity_id));

alter policy saved_opportunities_insert_own on public.saved_opportunities
  with check ((select auth.uid()) = user_id and public.is_open_opportunity(opportunity_id));

-- Replace the function behind the existing applications_only_published trigger.
create or replace function public.check_application_opportunity_published()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
begin
  if not public.is_open_opportunity(new.opportunity_id) then
    raise exception 'This opportunity is no longer accepting applications';
  end if;
  return new;
end;
$$;
