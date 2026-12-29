-- Candidate discovery referenced columns that do not exist, so every search failed at run time.
-- Same signature and return columns; reads the real profile_settings and profiles columns.
-- Work mode now comes from profiles.work_preferences, and custom skills are searchable.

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
    p.id,
    p.full_name,
    p.headline,
    p.location,
    nullif(array_to_string(p.work_preferences, ','), ''),
    (ps.public_profile and ps.handle is not null),
    case when ps.public_profile then ps.handle else null end,
    coalesce(
      (
        select array_agg(distinct coalesce(s.name, cs.custom_name))
        from public.candidate_skills cs
        left join public.skills s on s.id = cs.skill_id
        where cs.user_id = p.id
      ),
      array[]::text[]
    ),
    (
      select count(*)
      from public.evidence ev
      where ev.user_id = p.id
        and ev.verification_status in ('link_checked', 'verified')
    )
  from public.profiles p
  join public.profile_settings ps on ps.user_id = p.id
  where ps.discoverable_for_recruiters = true
    and (p_location is null or p_location = '' or p.location ilike '%' || p_location || '%')
    and (p_work_mode is null or p_work_mode = '' or p_work_mode = any (p.work_preferences))
    and (p_has_portfolio is null or (ps.public_profile and ps.handle is not null) = p_has_portfolio)
    and (
      p_skill is null or p_skill = '' or exists (
        select 1
        from public.candidate_skills cs2
        left join public.skills s2 on s2.id = cs2.skill_id
        where cs2.user_id = p.id
          and coalesce(s2.name, cs2.custom_name) ilike '%' || p_skill || '%'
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
  order by p.updated_at desc, p.id
  limit v_limit
  offset v_offset;
end;
$$;

revoke all on function public.search_discoverable_candidates(text, text, text, text, boolean, int, int) from public, anon;
grant execute on function public.search_discoverable_candidates(text, text, text, text, boolean, int, int) to authenticated;
