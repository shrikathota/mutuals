create function mutuals_private.sync_open_queue_market() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.table_queue q
  set market = lower(btrim(new.current_city))
  where q.user_id = new.user_id
    and q.cycle_start = (select cycle_start from public.next_table_cycle());
  return new;
end;
$$;
revoke all on function mutuals_private.sync_open_queue_market() from public, anon, authenticated;

create trigger profiles_sync_open_queue after update of current_city on public.profiles
for each row
when (old.current_city is distinct from new.current_city and new.current_city is not null)
execute function mutuals_private.sync_open_queue_market();
