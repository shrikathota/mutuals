alter table public.tables add column name text not null default 'Your Mutuals Table'
  check (char_length(btrim(name)) between 1 and 80);
alter table public.tables add column is_demo boolean not null default false;
alter table public.tables add column allocation_key text unique;
alter table public.table_members add column left_at timestamptz;
alter table public.reports add column table_id uuid references public.tables (id) on delete set null;
create unique index reports_table_once on public.reports (table_id, reporter_id, reported_user_id)
  where table_id is not null;

alter table public.member_settings add column share_table_overlaps boolean not null default false;
grant insert (share_table_overlaps), update (share_table_overlaps) on public.member_settings to authenticated;

create table mutuals_private.demo_workspace (enabled boolean primary key check (enabled));
revoke all on mutuals_private.demo_workspace from public, anon, authenticated, service_role;

create function public.current_table_cycle() returns table (cycle_start date, opens_at timestamptz, allocation_ends_at timestamptz)
language sql stable set search_path = '' as $$
  with cycle as (
    select date_trunc('week', timezone('Asia/Kolkata', statement_timestamp())) + interval '19 hours' as local_start
  )
  select local_start::date, local_start at time zone 'Asia/Kolkata',
    (local_start at time zone 'Asia/Kolkata') + interval '24 hours' from cycle;
$$;
revoke all on function public.current_table_cycle() from public, anon, authenticated, service_role;
grant execute on function public.current_table_cycle() to authenticated, service_role;

create function mutuals_private.separated(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select mutuals_private.is_blocked(a, b) or exists (
    select 1 from public.reports r
    where (r.reporter_id = a and r.reported_user_id = b) or (r.reporter_id = b and r.reported_user_id = a)
  );
$$;
revoke all on function mutuals_private.separated(uuid, uuid) from public, anon, authenticated, service_role;

-- Safety writes and Table commits use the same ordered profile locks.
create function mutuals_private.lock_separation_pair() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  first_user uuid;
  second_user uuid;
begin
  if tg_table_name = 'reports' then
    first_user := new.reporter_id;
    second_user := new.reported_user_id;
  else
    first_user := new.blocker_id;
    second_user := new.blocked_id;
  end if;
  if auth.uid() is not null and auth.uid() <> first_user then return new; end if;
  perform 1 from public.profiles where user_id in (first_user, second_user) order by user_id for update;
  return new;
end;
$$;
revoke all on function mutuals_private.lock_separation_pair() from public, anon, authenticated, service_role;
create trigger table_safety_report_lock before insert on public.reports
for each row execute function mutuals_private.lock_separation_pair();
create trigger table_safety_block_lock before insert on public.blocked_users
for each row execute function mutuals_private.lock_separation_pair();

create function mutuals_private.market_key(city text) returns text
language sql immutable set search_path = '' as $$
  select btrim(regexp_replace(lower(normalize(city, NFKC)), '[[:space:]]+', ' ', 'g'));
$$;
revoke all on function mutuals_private.market_key(text) from public, anon, authenticated, service_role;

create function mutuals_private.queue_candidates(target_cycle date, specific_members uuid[] default null)
returns table (
  user_id uuid, market text, joined_at timestamptz, hometown text, interests text[], languages text[],
  graduation_year smallint, domain text, modes public.connection_intent[], excluded_ids uuid[], pass_id uuid,
  fingerprint text
) language sql stable security definer set search_path = '' as $$
  with inputs as (
    select q.user_id, mutuals_private.market_key(q.market) as market, q.created_at as joined_at, p.hometown,
      array(select i.interest from public.user_interests i where i.user_id = q.user_id order by i.interest) as interests,
      array(select l.language from public.user_languages l where l.user_id = q.user_id order by l.language) as languages,
      p.graduation_year, p.professional_domain as domain, pref.connection_intents as modes,
      array(
        select related.id from (
          select b.blocked_id as id from public.blocked_users b where b.blocker_id = q.user_id
          union select b.blocker_id from public.blocked_users b where b.blocked_id = q.user_id
          union select r.reported_user_id from public.reports r where r.reporter_id = q.user_id
          union select r.reporter_id from public.reports r where r.reported_user_id = q.user_id
        ) as related order by related.id
      ) as excluded_ids,
      (
        exists (select 1 from public.table_members tm where tm.user_id = q.user_id
          and tm.cycle_start = target_cycle and tm.extra_pass_id is null)
        or exists (select 1 from public.table_members tm join public.tables t on t.id = tm.table_id
          where tm.user_id = q.user_id and tm.left_at is null and t.status in ('forming', 'active', 'picking')
          and t.closes_at > statement_timestamp()
          and t.opens_at < ((target_cycle::timestamp + interval '19 hours') at time zone 'Asia/Kolkata') + interval '120 hours')
      ) as requires_pass,
      available_pass.id as pass_id
    from public.table_queue q
    join public.profiles p on p.user_id = q.user_id
    join public.user_preferences pref on pref.user_id = q.user_id
    left join public.extra_table_passes available_pass
      on available_pass.user_id = q.user_id and available_pass.cycle_start = target_cycle
      and not exists (select 1 from public.table_members tm where tm.extra_pass_id = available_pass.id)
    where q.cycle_start = target_cycle and (specific_members is null or q.user_id = any(specific_members))
      and mutuals_private.market_key(q.market) = mutuals_private.market_key(p.current_city)
      and mutuals_private.eligible(q.user_id)
  )
  select i.user_id, i.market, i.joined_at, i.hometown, i.interests, i.languages, i.graduation_year, i.domain, i.modes,
    i.excluded_ids, case when requires_pass then i.pass_id end,
    md5(jsonb_build_array(i.market, i.hometown, i.interests, i.languages, i.graduation_year, i.domain,
      i.modes, i.excluded_ids, case when requires_pass then i.pass_id end)::text)
  from inputs i where not requires_pass or i.pass_id is not null;
$$;
revoke all on function mutuals_private.queue_candidates(date, uuid[]) from public, anon, authenticated, service_role;

create function public.table_allocation_candidates(target_cycle date)
returns table (
  user_id uuid, market text, joined_at timestamptz, hometown text, interests text[], languages text[],
  graduation_year smallint, domain text, modes public.connection_intent[], excluded_ids uuid[], pass_id uuid,
  fingerprint text
) language sql stable security definer set search_path = '' as $$
  select candidates.* from public.current_table_cycle() cycle
  cross join lateral mutuals_private.queue_candidates(cycle.cycle_start) candidates
  where target_cycle = cycle.cycle_start and statement_timestamp() >= cycle.opens_at
    and statement_timestamp() < cycle.allocation_ends_at
    and not exists (select 1 from mutuals_private.demo_workspace)
  order by candidates.joined_at, candidates.user_id;
$$;
revoke all on function public.table_allocation_candidates(date) from public, anon, authenticated, service_role;
grant execute on function public.table_allocation_candidates(date) to service_role;

create function mutuals_private.commit_table(
  target_cycle date, target_market text, members uuid[], fingerprints text[], table_name text
) returns uuid language plpgsql security definer set search_path = '' as $$
declare
  start_time timestamptz := (target_cycle::timestamp + interval '19 hours') at time zone 'Asia/Kolkata';
  group_key text;
  table_key uuid;
  valid_members integer;
  common_mode boolean;
  pass_keys jsonb;
begin
  if cardinality(members) is distinct from 6 or cardinality(fingerprints) is distinct from 6
    or (select count(distinct id) from unnest(members) as u(id)) <> 6 then return null; end if;

  perform 1 from public.profiles where user_id = any(members) order by user_id for update;
  group_key := target_cycle::text || ':' || (select string_agg(id::text, ',' order by id) from unnest(members) as u(id));
  select id into table_key from public.tables where allocation_key = group_key;
  if found then return table_key; end if;

  with candidates as materialized (
    select c.* from mutuals_private.queue_candidates(target_cycle, members) c
    join unnest(members, fingerprints) incoming(id, fingerprint)
      on incoming.id = c.user_id and incoming.fingerprint = c.fingerprint
    where c.market = target_market and not (c.excluded_ids && members)
  )
  select count(*),
    coalesce(bool_and('friendship' = any(modes)), false) or coalesce(bool_and('dating' = any(modes)), false),
    jsonb_object_agg(user_id::text, pass_id)
  into valid_members, common_mode, pass_keys from candidates;
  if valid_members <> 6 or not common_mode then return null; end if;

  insert into public.tables (market, cycle_start, name, status, opens_at, picks_open_at, closes_at, allocation_key)
  values (target_market, target_cycle, table_name,
    case when statement_timestamp() < start_time then 'forming'::public.table_status
      when statement_timestamp() >= start_time + interval '120 hours' then 'completed'::public.table_status
      when statement_timestamp() >= start_time + interval '96 hours' then 'picking'::public.table_status
      else 'active'::public.table_status end,
    start_time, start_time + interval '96 hours', start_time + interval '120 hours', group_key)
  returning id into table_key;

  insert into public.table_members (table_id, user_id, cycle_start, seat, extra_pass_id)
  select table_key, item.id, target_cycle, item.seat::smallint, (pass_keys->>item.id::text)::uuid
  from unnest(members) with ordinality as item(id, seat);
  insert into public.notifications (user_id, kind, body)
  select id, 'table_assigned', 'Your weekly Table is ready.' from unnest(members) as item(id);
  return table_key;
end;
$$;
revoke all on function mutuals_private.commit_table(date, text, uuid[], text[], text) from public, anon, authenticated, service_role;

create function public.allocate_weekly_table(
  target_cycle date, target_market text, members uuid[], fingerprints text[], table_name text
) returns uuid language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from mutuals_private.demo_workspace)
    or not exists (select 1 from public.current_table_cycle() c where c.cycle_start = target_cycle
    and statement_timestamp() >= c.opens_at and statement_timestamp() < c.allocation_ends_at) then return null; end if;
  return mutuals_private.commit_table(target_cycle, target_market, members, fingerprints, table_name);
end;
$$;
revoke all on function public.allocate_weekly_table(date, text, uuid[], text[], text) from public, anon, authenticated, service_role;
grant execute on function public.allocate_weekly_table(date, text, uuid[], text[], text) to service_role;
