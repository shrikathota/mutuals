-- Run as the database operator in an empty, dedicated demo project only.
do $$
begin
  if exists (select 1 from auth.users where not mutuals_private.demo_email(email))
    or exists (select 1 from public.tables where not is_demo)
    or exists (select 1 from public.experiences where not is_demo) then
    raise exception 'This database contains non-demo data';
  end if;
  insert into mutuals_private.demo_workspace (enabled) values (true) on conflict do nothing;
end;
$$;
