create function mutuals_private.demo_email(candidate text) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(candidate ~ '^seat([1-9]|1[0-4])@mutuals-demo\.example$'
    or candidate = 'admin@mutuals-demo.example', false);
$$;
revoke all on function mutuals_private.demo_email(text) from public, anon, authenticated, service_role;

create or replace function mutuals_private.demo_workspace_ready() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from mutuals_private.demo_workspace)
    and not exists (select 1 from auth.users where not mutuals_private.demo_email(email))
    and not exists (select 1 from public.tables where not is_demo)
    and not exists (select 1 from public.experiences where not is_demo);
$$;

create or replace function mutuals_private.reject_real_demo_identity() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from mutuals_private.demo_workspace) and not mutuals_private.demo_email(new.email) then
    raise exception 'This project is reserved for synthetic demo identities' using errcode = '42501';
  end if;
  return new;
end;
$$;

create function mutuals_private.is_demo_operator() returns boolean
language sql stable security definer set search_path = '' as $$
  select mutuals_private.demo_workspace_ready() and mutuals_private.is_admin()
    and exists (select 1 from auth.users where id = auth.uid() and email = 'admin@mutuals-demo.example');
$$;
revoke all on function mutuals_private.is_demo_operator() from public, anon, authenticated, service_role;

create function mutuals_private.demo_table_key(scenario text) returns text
language sql immutable set search_path = '' as $$
  select case scenario when 'bengaluru' then 'demo:sunday-corner' when 'chennai' then 'demo:filter-coffee' end;
$$;
revoke all on function mutuals_private.demo_table_key(text) from public, anon, authenticated, service_role;

create function mutuals_private.install_demo_table(scenario text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  table_key uuid;
  cycle date := timezone('Asia/Kolkata', statement_timestamp())::date;
  opens timestamptz := statement_timestamp() - interval '1 hour';
  roster uuid[];
  first_seat integer := case scenario when 'bengaluru' then 1 else 7 end;
begin
  if mutuals_private.demo_table_key(scenario) is null or not mutuals_private.demo_workspace_ready() then return null; end if;
  select array_agg(u.id order by n) into roster from generate_series(first_seat, first_seat + 5) n
    join auth.users u on u.email = 'seat' || n || '@mutuals-demo.example' and u.email_confirmed_at is not null;
  if cardinality(roster) is distinct from 6 then return null; end if;
  select t.id into table_key from public.tables t where t.allocation_key = mutuals_private.demo_table_key(scenario) and t.is_demo;
  if found then return table_key; end if;
  insert into public.tables (market, cycle_start, name, status, opens_at, picks_open_at, closes_at, is_demo, allocation_key)
  values (scenario, cycle, case scenario when 'bengaluru' then 'The Sunday Corner' else 'Filter Coffee & First Chapters' end,
    'active', opens, opens + interval '96 hours', opens + interval '120 hours', true, mutuals_private.demo_table_key(scenario))
  returning id into table_key;
  insert into public.table_members (table_id, user_id, cycle_start, seat)
    select table_key, id, cycle, seat::smallint from unnest(roster) with ordinality as m(id, seat);
  insert into public.table_messages (table_id, sender_id, body, created_at) values
    (table_key, roster[1], 'Fictional demo conversation: my ideal weekend starts with filter coffee and a long walk.', opens + interval '2 minutes'),
    (table_key, roster[2], 'I’m bringing a book recommendation. What is everyone reading?', opens + interval '4 minutes');
  insert into public.table_prompts (table_id, day, body) values
    (table_key, 1, 'Share a small weekend ritual you always make time for.'),
    (table_key, 2, 'What is a book or café you would revisit with this Table?'),
    (table_key, 3, 'Describe your ideal Sunday in three words.'),
    (table_key, 4, 'Explore a fictional event together and share one idea.'),
    (table_key, 5, 'Reflect privately. If you want to keep talking, use private picks.');
  insert into public.table_polls (table_id, day, question, options)
    values (table_key, 4, 'Which demo outing sounds good?', array['Filter coffee', 'Book club', 'Weekend walk']);
  return table_key;
end;
$$;
revoke all on function mutuals_private.install_demo_table(text) from public, anon, authenticated, service_role;

create or replace function public.seed_demo_table() returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  regulars uuid[];
  admin_id uuid;
  bengaluru_id uuid;
begin
  perform pg_advisory_xact_lock(585012362);
  if not mutuals_private.demo_workspace_ready() then return null; end if;
  select array_agg(u.id order by n) into regulars from generate_series(1, 14) n
    join auth.users u on u.email = 'seat' || n || '@mutuals-demo.example' and u.email_confirmed_at is not null;
  select u.id into admin_id from auth.users u where u.email = 'admin@mutuals-demo.example' and u.email_confirmed_at is not null;
  if cardinality(regulars) is distinct from 14 or admin_id is null then return null; end if;
  update public.profiles p set display_name = f.name, age = 27,
    birth_date = make_date(extract(year from current_date)::int - 27, 1, 1), gender = 'Prefer not to say',
    current_city = case when f.seat between 7 and 13 then 'Chennai' else 'Bengaluru' end,
    hometown = case when f.seat between 7 and 13 then 'Madurai' else 'Mysuru' end,
    graduation_year = 2021, college = 'Fictional Sample College', professional_domain = 'Design',
    biography = 'Fictional Mutuals demo profile.', photo_path = 'synthetic/initials', onboarding_completed_at = statement_timestamp()
  from unnest(regulars, array['Ari','Dev','Ira','Kiran','Mira','Noor','Anu','Bala','Diya','Hari','Leela','Vik','Reva','Sam'])
    with ordinality as f(id, name, seat) where p.user_id = f.id and p.onboarding_completed_at is null;
  insert into public.user_preferences (user_id, connection_intents, intention)
    select id, array['friendship']::public.connection_intent[], 'friendship_only' from unnest(regulars) u(id) on conflict do nothing;
  insert into public.user_languages (user_id, language)
    select id, 'English' from unnest(regulars) u(id) on conflict do nothing;
  insert into public.user_interests (user_id, interest)
    select id, label from unnest(regulars) u(id) cross join unnest(array['Board games','Books','Filter coffee']) i(label) on conflict do nothing;
  insert into public.member_settings (user_id, share_table_overlaps, share_profile_summary)
    select id, true, true from unnest(regulars) u(id) on conflict do nothing;
  insert into public.consent_records (user_id, purpose, policy_version, granted)
    select u.id, p.purpose, '2026-12-11', true
    from unnest(regulars) u(id) cross join unnest(array['terms','privacy']) p(purpose)
    where not exists (select 1 from public.consent_records c where c.user_id = u.id and c.purpose = p.purpose);
  delete from public.user_roles where user_id = any(regulars) and role = 'admin';
  insert into public.user_roles (user_id, role) values (admin_id, 'admin') on conflict do nothing;
  insert into public.table_queue (user_id, cycle_start, market)
    select p.user_id, c.cycle_start, lower(p.current_city) from public.profiles p cross join public.next_table_cycle() c
    where p.user_id in (regulars[13], regulars[14]) on conflict do nothing;
  bengaluru_id := mutuals_private.install_demo_table('bengaluru');
  perform mutuals_private.install_demo_table('chennai');
  perform public.seed_demo_experiences();
  -- Preserve existing bookings and use a spare pair of synthetic IDs for seeded receipts.
  insert into public.bookings (experience_id, user_id, status, price_paise, idempotency_key, confirmed_at)
    select e.id, case when e.fixture_key = 'books-blr' then regulars[13] else regulars[14] end,
      'simulated_confirmed', e.price_paise, gen_random_uuid(), statement_timestamp()
    from public.experiences e where e.is_demo and e.fixture_key in ('books-blr','roots-pnq')
    on conflict (user_id, experience_id) do nothing;
  return bengaluru_id;
end;
$$;

create function public.evaluator_scenarios()
returns table (id uuid, name text, market text, phase public.table_status, is_operator boolean, is_member boolean)
language sql stable security definer set search_path = '' as $$
  select t.id, t.name, t.market, mutuals_private.table_phase(t), mutuals_private.is_demo_operator(),
    mutuals_private.is_table_member(t.id)
  from public.tables t where t.is_demo and t.allocation_key in ('demo:sunday-corner','demo:filter-coffee')
    and mutuals_private.demo_workspace_ready() and mutuals_private.has_verified_account()
  order by t.market;
$$;
revoke all on function public.evaluator_scenarios() from public, anon, authenticated, service_role;
grant execute on function public.evaluator_scenarios() to authenticated;

create or replace function public.move_demo_table_to_picking(target_table uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare start_time timestamptz := clock_timestamp() - interval '96 hours 1 minute';
begin
  if not mutuals_private.is_demo_operator() then return false; end if;
  perform pg_advisory_xact_lock(585012362);
  update public.tables t set status = 'picking', opens_at = start_time,
    picks_open_at = start_time + interval '96 hours', closes_at = start_time + interval '120 hours'
    where t.id = target_table and t.is_demo and t.allocation_key in ('demo:sunday-corner','demo:filter-coffee')
      and mutuals_private.table_phase(t) in ('forming','active')
      and (select count(*) from public.table_members where table_id = target_table and left_at is null) = 6;
  return found;
end;
$$;

create function public.reset_evaluator_table(target_table uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  scenario text;
  roster uuid[];
  seed_offset integer;
  replacement uuid;
begin
  if not mutuals_private.is_demo_operator() then return null; end if;
  perform pg_advisory_xact_lock(585012362);
  select t.market into scenario from public.tables t where t.id = target_table and t.is_demo
    and t.allocation_key = mutuals_private.demo_table_key(t.market) for update;
  if not found then return null; end if;
  seed_offset := case scenario when 'bengaluru' then 0 else 6 end;
  select array_agg(u.id order by m.seat) into roster from public.table_members m join auth.users u on u.id = m.user_id
    where m.table_id = target_table and u.email = 'seat' || (seed_offset + m.seat) || '@mutuals-demo.example'
      and u.email_confirmed_at is not null;
  if cardinality(roster) is distinct from 6 then return null; end if;
  perform 1 from public.profiles where user_id = any(roster) order by user_id for update;
  delete from public.reports r where r.table_id = target_table or exists
    (select 1 from public.mutual_matches m where m.id = r.match_id and m.table_id = target_table);
  delete from public.blocked_users b where b.blocker_id = any(roster) and b.blocked_id = any(roster);
  delete from public.tables where id = target_table;
  replacement := mutuals_private.install_demo_table(scenario);
  if replacement is null then raise exception 'Synthetic fixture could not be rebuilt'; end if;
  return replacement;
end;
$$;
revoke all on function public.reset_evaluator_table(uuid) from public, anon, authenticated, service_role;
grant execute on function public.reset_evaluator_table(uuid) to authenticated;
