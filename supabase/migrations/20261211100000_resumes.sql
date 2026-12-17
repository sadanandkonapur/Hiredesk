-- HireDesk migration 0004: resumes table and private resumes storage bucket.
--
-- Depends on 0001 (profiles, set_updated_at). RLS enabled. Owner-only access.
-- No parsing in Phase 3.3: files are stored and listed only.

-- ---------------------------------------------------------------------------
-- resumes
-- ---------------------------------------------------------------------------
create table public.resumes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  storage_path text not null unique
    check (char_length(storage_path) between 1 and 300),
  original_filename text not null
    check (char_length(original_filename) between 1 and 180),
  mime_type text not null
    check (mime_type in (
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    )),
  byte_size integer not null
    check (byte_size between 1 and 5242880),
  sha256 text not null
    check (sha256 ~ '^[0-9a-f]{64}$'),
  is_primary boolean not null default false,
  status text not null default 'stored'
    check (status in ('stored')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index resumes_user_id_idx on public.resumes (user_id);

-- At most one primary resume per user.
create unique index resumes_one_primary_per_user_idx
  on public.resumes (user_id)
  where is_primary;

create trigger resumes_set_updated_at
  before update on public.resumes
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Privileges. Start from nothing for API roles, then grant the minimum.
-- user_id and status are never granted for update.
-- ---------------------------------------------------------------------------
revoke all on public.resumes from anon, authenticated;

grant select, insert, delete on public.resumes to authenticated;
grant update (is_primary, storage_path, original_filename, mime_type, byte_size, sha256)
  on public.resumes to authenticated;

grant select, insert, update, delete on public.resumes to service_role;

-- ---------------------------------------------------------------------------
-- Row Level Security: owner only, for every operation.
-- ---------------------------------------------------------------------------
alter table public.resumes enable row level security;

create policy resumes_select_own
  on public.resumes for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy resumes_insert_own
  on public.resumes for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy resumes_update_own
  on public.resumes for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy resumes_delete_own
  on public.resumes for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- Private resumes bucket: 5 MiB limit, PDF and DOCX only.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'resumes',
  'resumes',
  false,
  5242880,
  array[
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]
)
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

create policy resumes_storage_select_own
  on storage.objects for select
  to authenticated
  using (bucket_id = 'resumes' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy resumes_storage_insert_own
  on storage.objects for insert
  to authenticated
  with check (bucket_id = 'resumes' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy resumes_storage_update_own
  on storage.objects for update
  to authenticated
  using (bucket_id = 'resumes' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'resumes' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy resumes_storage_delete_own
  on storage.objects for delete
  to authenticated
  using (bucket_id = 'resumes' and (storage.foldername(name))[1] = (select auth.uid())::text);
