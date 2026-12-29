-- Server-only, short-lived lookups. No provider credentials in this table.
begin;
create table if not exists public.market_cache (
  key text primary key,
  payload jsonb,
  expires_at timestamptz not null
);
alter table public.market_cache enable row level security;
revoke all on public.market_cache from public, anon, authenticated;
grant select,insert,update,delete on public.market_cache to service_role;

-- Serialize cache misses across workers. A short lease prevents duplicate
-- calls and automatically expires after failed requests.
create or replace function public.claim_market_lookup(entry text, provider text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare
  result jsonb;
begin
  perform pg_advisory_xact_lock(hashtext('tinycorner.market'));
  delete from public.market_cache where expires_at<=clock_timestamp();
  select payload into result from public.market_cache where key=entry;
  if found then return coalesce(result,'{"status":"busy"}'::jsonb); end if;
  if provider='pricecharting' then
    if exists(select 1 from public.market_cache where key='chart-limit') then
      return '{"status":"busy"}'::jsonb;
    end if;
    insert into public.market_cache values ('chart-limit',null,clock_timestamp()+interval '1.2 seconds');
  end if;
  insert into public.market_cache values (entry,null,clock_timestamp()+interval '30 seconds');
  return '{"status":"fetch"}'::jsonb;
end;
$$;
revoke all on function public.claim_market_lookup(text,text) from public,anon,authenticated;
grant execute on function public.claim_market_lookup(text,text) to service_role;
commit;
