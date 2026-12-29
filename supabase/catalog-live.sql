-- Short-lived copy of already-public GitHub data. No session or OAuth credentials.
begin;
create table if not exists public.catalog_live (
  id integer primary key default 1 check (id=1),
  revision uuid not null default gen_random_uuid(),
  sha text not null,
  catalog jsonb not null,
  feeds jsonb not null default '{}',
  published_at timestamptz not null default now()
);
alter table public.catalog_live enable row level security;
revoke all on public.catalog_live from public, anon, authenticated;
grant select on public.catalog_live to anon, authenticated;
grant select,insert,update,delete on public.catalog_live to service_role;
drop policy if exists "Recent public catalog" on public.catalog_live;
create policy "Recent public catalog" on public.catalog_live
  for select to anon, authenticated using (published_at > now()-interval '30 minutes');
commit;
