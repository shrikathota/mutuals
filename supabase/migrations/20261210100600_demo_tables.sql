create function mutuals_private.demo_workspace_ready() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from mutuals_private.demo_workspace)
    and not exists (select 1 from auth.users where coalesce(email, '') !~ '^seat[1-6]@mutuals-demo\.example$')
    and not exists (select 1 from public.tables where not is_demo);
$$;
revoke all on function mutuals_private.demo_workspace_ready() from public, anon, authenticated, service_role;

create function mutuals_private.reject_real_demo_identity() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from mutuals_private.demo_workspace)
    and coalesce(new.email, '') !~ '^seat[1-6]@mutuals-demo\.example$' then
    raise exception 'This project is reserved for synthetic demo identities' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function mutuals_private.reject_real_demo_identity() from public, anon, authenticated, service_role;
create trigger mutuals_restrict_demo_identity before insert or update of email on auth.users
for each row execute function mutuals_private.reject_real_demo_identity();

create function public.demo_workspace_ready() returns boolean
language sql stable security definer set search_path = '' as $$
  select mutuals_private.demo_workspace_ready();
$$;
revoke all on function public.demo_workspace_ready() from public, anon, authenticated, service_role;
grant execute on function public.demo_workspace_ready() to service_role;

create function public.seed_demo_table() returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  members uuid[];
  table_key uuid;
  cycle date := timezone('Asia/Kolkata', statement_timestamp())::date;
  opens timestamptz := statement_timestamp() - interval '1 hour';
begin
  perform pg_advisory_xact_lock(585012362);
  if not mutuals_private.demo_workspace_ready() then
    raise exception 'A dedicated enabled demo database is required' using errcode = '42501';
  end if;
  select array_agg(id order by email) into members from auth.users where email_confirmed_at is not null;
  if cardinality(members) is distinct from 6 then
    raise exception 'Exactly six verified synthetic Auth users are required' using errcode = '22023';
  end if;
  select id into table_key from public.tables where allocation_key = 'demo:sunday-corner';
  if found then return table_key; end if;

  update public.profiles p set display_name = fixture.name, age = 27, birth_date = make_date(extract(year from current_date)::int - 27, 1, 1),
    gender = 'Prefer not to say', current_city = 'Bengaluru', hometown = fixture.hometown, graduation_year = 2021,
    college = 'Sample College', professional_domain = 'Design', biography = 'Fictional Mutuals demo profile.',
    photo_path = 'synthetic/initials', onboarding_completed_at = statement_timestamp()
  from unnest(members, array['Ari', 'Dev', 'Ira', 'Kiran', 'Mira', 'Noor'],
    array['Mysuru', 'Mysuru', 'Bengaluru', 'Kochi', 'Mysuru', 'Kochi']) as fixture(id, name, hometown)
  where p.user_id = fixture.id;
  insert into public.user_preferences (user_id, connection_intents, intention)
    select id, array['friendship']::public.connection_intent[], 'friendship_only' from unnest(members) as u(id)
    on conflict (user_id) do nothing;
  insert into public.user_languages (user_id, language)
    select id, 'English' from unnest(members) as u(id) on conflict do nothing;
  insert into public.user_interests (user_id, interest)
    select id, item from unnest(members) as u(id)
    cross join unnest(array['Board games', 'Books', 'Filter coffee']) as interest(item) on conflict do nothing;
  insert into public.member_settings (user_id, share_table_overlaps)
    select id, true from unnest(members) as u(id) on conflict (user_id) do nothing;
  insert into public.consent_records (user_id, purpose, policy_version, granted)
    select id, purpose, '2026-12-10', true from unnest(members) as u(id)
    cross join unnest(array['terms', 'privacy']) as kind(purpose);
  insert into public.user_roles (user_id, role) values (members[1], 'admin') on conflict do nothing;

  insert into public.tables (market, cycle_start, name, status, opens_at, picks_open_at, closes_at, is_demo, allocation_key)
    values ('bengaluru', cycle, 'The Sunday Corner', 'active', opens, opens + interval '96 hours',
      opens + interval '120 hours', true, 'demo:sunday-corner') returning id into table_key;
  insert into public.table_members (table_id, user_id, cycle_start, seat)
    select table_key, id, cycle, seat::smallint from unnest(members) with ordinality as u(id, seat);
  return table_key;
end;
$$;
revoke all on function public.seed_demo_table() from public, anon, authenticated, service_role;
grant execute on function public.seed_demo_table() to service_role;

create function public.move_demo_table_to_picking(target_table uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  start_time timestamptz := clock_timestamp() - interval '96 hours 1 minute';
begin
  if not (mutuals_private.demo_workspace_ready() and mutuals_private.is_admin()
    and mutuals_private.is_table_member(target_table)) then return false; end if;
  update public.tables t set status = 'picking', opens_at = start_time,
    picks_open_at = start_time + interval '96 hours', closes_at = start_time + interval '120 hours'
    where t.id = target_table and t.is_demo and mutuals_private.table_phase(t) in ('forming', 'active')
      and (select count(*) from public.table_members where table_id = target_table) = 6;
  return found;
end;
$$;
revoke all on function public.move_demo_table_to_picking(uuid) from public, anon, authenticated, service_role;
grant execute on function public.move_demo_table_to_picking(uuid) to authenticated;
