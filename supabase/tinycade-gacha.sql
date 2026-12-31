-- One shared machine. The client can submit a draw ID, never a total.
create table public.tinycade_gacha (
  id smallint primary key check (id = 1),
  total bigint not null default 0 check (total >= 0),
  draw_id uuid,
  recent_ids uuid[] not null default '{}'
);
insert into public.tinycade_gacha (id) values (1);
alter table public.tinycade_gacha enable row level security;
revoke all on public.tinycade_gacha from public, anon, authenticated;
grant select (id, total), update (draw_id) on public.tinycade_gacha to anon, authenticated;
create policy "Read shared total" on public.tinycade_gacha
  for select to anon, authenticated using (id = 1);
create policy "Submit a draw" on public.tinycade_gacha
  for update to anon, authenticated using (id = 1) with check (id = 1 and draw_id is not null);

-- Postgres serializes updates on the row. A short bounded list makes
-- network retries idempotent without keeping a permanent click history.
create function public.tinycade_draw() returns trigger
  language plpgsql security invoker set search_path = '' as $$
begin
  if new.draw_id = any(old.recent_ids) then
    return old;
  end if;
  new.total := old.total + 1;
  new.recent_ids := array_prepend(new.draw_id, old.recent_ids[1:127]);
  return new;
end;
$$;
revoke execute on function public.tinycade_draw() from public, anon, authenticated;
create trigger count_gacha_draw before update of draw_id on public.tinycade_gacha
  for each row execute function public.tinycade_draw();
