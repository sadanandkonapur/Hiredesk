-- HireDesk: private LaTeX source for a job seeker's resume and portfolio.
-- Owner-only access through RLS. The source is stored as text and is not compiled on the server.

create table public.latex_documents (
  user_id uuid not null references public.profiles (id) on delete cascade,
  kind text not null
    check (kind in ('resume', 'portfolio')),
  source text not null
    check (char_length(source) between 1 and 100000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, kind)
);

create trigger latex_documents_set_updated_at
  before update on public.latex_documents
  for each row execute function public.set_updated_at();

revoke all on public.latex_documents from anon, authenticated;

grant select, insert, delete on public.latex_documents to authenticated;
grant update (source) on public.latex_documents to authenticated;

grant select, insert, update, delete on public.latex_documents to service_role;

alter table public.latex_documents enable row level security;

create policy latex_documents_select_own
  on public.latex_documents for select
  to authenticated
  using ((select auth.uid()) = user_id);

create policy latex_documents_insert_own
  on public.latex_documents for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

create policy latex_documents_update_own
  on public.latex_documents for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create policy latex_documents_delete_own
  on public.latex_documents for delete
  to authenticated
  using ((select auth.uid()) = user_id);
