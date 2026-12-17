-- Phase 6.6: Candidate discovery RPC (opt-in only, summary fields, org-member gated)

create or replace function public.search_discoverable_candidates(
  p_skill text default null,
  p_location text default null,
  p_work_mode text default null,
  p_verification_status text default null,
  p_has_portfolio boolean default null,
  p_limit int default 12,
  p_offset int default 0
)
returns table (
  candidate_id uuid,
  full_name text,
  headline text,
  location text,
  work_mode text,
  has_public_portfolio boolean,
  public_handle text,
  matched_skills text[],
  verified_evidence_count bigint
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_caller uuid := (select auth.uid());
  v_limit int := greatest(1, least(coalesce(p_limit, 12), 25));
  v_offset int := greatest(0, coalesce(p_offset, 0));
begin
  if v_caller is null then
    raise exception 'Authentication required';
  end if;

  if not exists (
    select 1
    from public.organization_members om
    where om.user_id = v_caller
      and om.status = 'active'
  ) then
    raise exception 'Active organization membership required for candidate discovery';
  end if;

  return query
  select
    p.id as candidate_id,
    p.full_name,
    p.headline,
    p.location,
    p.preferred_work_mode as work_mode,
    coalesce(ps.portfolio_public, false) as has_public_portfolio,
    case when coalesce(ps.portfolio_public, false) then ps.public_handle else null end as public_handle,
    coalesce(
      (
        select array_agg(distinct s.name order by s.name)
        from public.candidate_skills cs
        join public.skills s on s.id = cs.skill_id
        where cs.user_id = p.id
      ),
      array[]::text[]
    ) as matched_skills,
    (
      select count(*)
      from public.evidence ev
      where ev.user_id = p.id
        and ev.verification_status in ('link_checked', 'verified')
    ) as verified_evidence_count
  from public.profiles p
  join public.profile_settings ps on ps.user_id = p.id
  where ps.discoverable_by_recruiters = true
    and (p_location is null or p_location = '' or p.location ilike '%' || p_location || '%')
    and (p_work_mode is null or p_work_mode = '' or p.preferred_work_mode = p_work_mode)
    and (p_has_portfolio is null or coalesce(ps.portfolio_public, false) = p_has_portfolio)
    and (
      p_skill is null or p_skill = '' or exists (
        select 1
        from public.candidate_skills cs2
        join public.skills s2 on s2.id = cs2.skill_id
        where cs2.user_id = p.id
          and s2.name ilike '%' || p_skill || '%'
      )
    )
    and (
      p_verification_status is null or p_verification_status = '' or exists (
        select 1
        from public.evidence ev2
        where ev2.user_id = p.id
          and ev2.verification_status = p_verification_status
      )
    )
  order by p.updated_at desc
  limit v_limit
  offset v_offset;
end;
$$;

revoke all on function public.search_discoverable_candidates(text, text, text, text, boolean, int, int) from public, anon;
grant execute on function public.search_discoverable_candidates(text, text, text, text, boolean, int, int) to authenticated;
