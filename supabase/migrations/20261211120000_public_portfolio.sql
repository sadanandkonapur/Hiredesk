-- HireDesk migration 0006: profile_settings and restricted public portfolio read path.
--
-- Depends on 0001 (profiles, set_updated_at), 0002 (profile core), 0003 (skills, projects),
-- and 0005 (evidence).
-- RLS is enabled on profile_settings (owner only). Public portfolio reads go exclusively
-- through get_public_portfolio(p_handle), which selects explicit public columns only.

-- ---------------------------------------------------------------------------
-- profile_settings
-- ---------------------------------------------------------------------------
create table public.profile_settings (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  handle text unique
    check (handle is null or handle ~ '^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$'),
  public_profile boolean not null default false,
  show_about boolean not null default true,
  show_skills boolean not null default true,
  show_projects boolean not null default true,
  show_evidence boolean not null default true,
  discoverable_for_recruiters boolean not null default false,
  discoverable_for_collaborators boolean not null default false,
  timezone text not null default 'Asia/Kolkata'
    check (char_length(timezone) between 1 and 64),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger profile_settings_set_updated_at
  before update on public.profile_settings
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Privileges. user_id is never granted for update.
-- ---------------------------------------------------------------------------
revoke all on public.profile_settings from anon, authenticated;

grant select, insert on public.profile_settings to authenticated;
grant update (
  handle,
  public_profile,
  show_about,
  show_skills,
  show_projects,
  show_evidence,
  discoverable_for_recruiters,
  discoverable_for_collaborators,
  timezone
) on public.profile_settings to authenticated;

grant select, insert, update, delete on public.profile_settings to service_role;

-- ---------------------------------------------------------------------------
-- Row Level Security: owner only. No anon table access.
-- ---------------------------------------------------------------------------
alter table public.profile_settings enable row level security;

create policy profile_settings_select_own
  on public.profile_settings for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy profile_settings_insert_own
  on public.profile_settings for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy profile_settings_update_own
  on public.profile_settings for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy profile_settings_delete_own
  on public.profile_settings for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- Restricted public portfolio read path.
-- Returns null when the handle does not exist or public_profile is false.
-- Never returns email, phone, resumes, career_goals, or private items.
-- ---------------------------------------------------------------------------
create or replace function public.get_public_portfolio(p_handle text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_settings public.profile_settings%rowtype;
  v_profile jsonb;
  v_skills jsonb := '[]'::jsonb;
  v_projects jsonb := '[]'::jsonb;
  v_evidence jsonb := '[]'::jsonb;
begin
  if p_handle is null or p_handle !~ '^[a-z0-9](?:[a-z0-9-]{1,38}[a-z0-9])$' then
    return null;
  end if;

  select * into v_settings
  from public.profile_settings
  where handle = lower(p_handle)
    and public_profile = true;

  if not found then
    return null;
  end if;

  select jsonb_build_object(
    'full_name', p.full_name,
    'headline', p.headline,
    'about', case when v_settings.show_about then p.about else null end,
    'location', p.location,
    'github_url', p.github_url,
    'portfolio_url', p.portfolio_url
  ) into v_profile
  from public.profiles p
  where p.id = v_settings.user_id;

  if v_profile is null then
    return null;
  end if;

  if v_settings.show_skills then
    select coalesce(jsonb_agg(jsonb_build_object(
      'name', coalesce(s.name, cs.custom_name),
      'proficiency', cs.proficiency,
      'source', cs.source
    ) order by cs.created_at desc), '[]'::jsonb)
    into v_skills
    from public.candidate_skills cs
    left join public.skills s on s.id = cs.skill_id
    where cs.user_id = v_settings.user_id;
  end if;

  if v_settings.show_projects then
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', pr.id,
      'title', pr.title,
      'role', pr.role,
      'description', pr.description,
      'start_date', pr.start_date,
      'end_date', pr.end_date,
      'technologies', pr.technologies,
      'links', pr.links
    ) order by pr.start_date desc nulls last, pr.created_at desc), '[]'::jsonb)
    into v_projects
    from public.projects pr
    where pr.user_id = v_settings.user_id
      and pr.visibility = 'public';
  end if;

  if v_settings.show_evidence then
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', ev.id,
      'title', ev.title,
      'description', ev.description,
      'evidence_type', ev.evidence_type,
      'url', ev.url,
      'occurred_on', ev.occurred_on,
      'verification_status', ev.verification_status
    ) order by ev.created_at desc), '[]'::jsonb)
    into v_evidence
    from public.evidence ev
    where ev.user_id = v_settings.user_id
      and ev.visibility = 'public';
  end if;

  return jsonb_build_object(
    'handle', v_settings.handle,
    'profile', v_profile,
    'skills', v_skills,
    'projects', v_projects,
    'evidence', v_evidence
  );
end;
$$;

revoke all on function public.get_public_portfolio(text) from public;
grant execute on function public.get_public_portfolio(text) to anon, authenticated, service_role;
