-- Only the Edge Function's service role can invoke this RPC.
begin;
create or replace function public.tinycorner_oauth(op text, ticket text default '', payload text default null)
returns text language plpgsql security invoker set search_path = '' as $$
declare
  label text;
  result text;
begin
  if op in ('config','register') then
    label := 'tinycorner_github_app';
  elsif op in ('start','read','end') and ticket ~ '^[0-9a-f]{64}$' then
    label := 'tinycorner_login_' || encode(sha256(convert_to(ticket,'utf8')),'hex');
  else
    raise exception 'Invalid operation';
  end if;
  if op in ('register','start') then
    if payload is null then raise exception 'Missing secret'; end if;
    -- Vault enforces unique names. The registration cannot replace an existing app.
    perform vault.create_secret(payload,label);
    delete from vault.secrets where name like 'tinycorner!_login!_%' escape '!' and created_at < now()-interval '4 hours';
    return 'ok';
  elsif op='end' then
    delete from vault.secrets where name=label;
    return 'ok';
  end if;
  select decrypted_secret into result from vault.decrypted_secrets
    where name=label and (op='config' or created_at > now()-interval '4 hours');
  return result;
end;
$$;
revoke all on function public.tinycorner_oauth(text,text,text) from public,anon,authenticated;
grant execute on function public.tinycorner_oauth(text,text,text) to service_role;
commit;
