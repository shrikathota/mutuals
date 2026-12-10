-- Run as the database operator in an empty, dedicated demo project only.
do $$
begin
  if exists (select 1 from auth.users where coalesce(email, '') !~ '^seat[1-6]@mutuals-demo\.example$')
    or exists (select 1 from public.tables where not is_demo) then
    raise exception 'This database contains non-demo data';
  end if;
  insert into mutuals_private.demo_workspace (enabled) values (true) on conflict do nothing;
end;
$$;
