alter table public.table_queue add column extra_requested boolean not null default false;
alter table public.extra_table_passes add column is_simulated_purchase boolean not null default false;

create function public.purchase_extra_table_pass(reviewed_cycle date, reviewed_price integer)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  result uuid;
begin
  perform 1 from public.profiles where user_id = actor for update;
  if not found or not mutuals_private.eligible(actor) or reviewed_price is distinct from 9900 then return null; end if;
  select id into result from public.extra_table_passes where user_id = actor and cycle_start = reviewed_cycle;
  if found then return result; end if;
  if reviewed_cycle is distinct from (select cycle_start from public.next_table_cycle()) then return null; end if;
  insert into public.extra_table_passes (user_id, cycle_start, is_simulated_purchase)
    values (actor, reviewed_cycle, true) returning id into result;
  return result;
end;
$$;
revoke all on function public.purchase_extra_table_pass(date, integer) from public, anon, authenticated, service_role;
grant execute on function public.purchase_extra_table_pass(date, integer) to authenticated;

create function public.queue_extra_table(target_pass uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  cycle date;
begin
  perform 1 from public.profiles where user_id = actor for update;
  if not found or not mutuals_private.eligible(actor) then return false; end if;
  select p.cycle_start into cycle from public.extra_table_passes p
    where p.id = target_pass and p.user_id = actor
    and not exists (select 1 from public.table_members m where m.extra_pass_id = p.id);
  if not found or not (cycle = (select cycle_start from public.next_table_cycle())
    or exists (select 1 from public.current_table_cycle() c where c.cycle_start = cycle
      and clock_timestamp() >= c.opens_at and clock_timestamp() < c.allocation_ends_at)) then return false; end if;
  insert into public.table_queue (user_id, cycle_start, market, extra_requested)
    select actor, cycle, lower(btrim(current_city)), true from public.profiles where user_id = actor
  on conflict (user_id, cycle_start) do update set market = excluded.market, extra_requested = true;
  return true;
end;
$$;
revoke all on function public.queue_extra_table(uuid) from public, anon, authenticated, service_role;
grant execute on function public.queue_extra_table(uuid) to authenticated;

create function public.my_extra_table_passes()
returns table (id uuid, cycle_start date, price_paise integer, created_at timestamptz, is_simulated_purchase boolean, status text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.cycle_start, p.price_paise, p.created_at, p.is_simulated_purchase,
    case
      when exists (select 1 from public.table_members m where m.extra_pass_id = p.id) then 'used'
      when p.cycle_start <> (select cycle_start from public.next_table_cycle())
        and not exists (select 1 from public.current_table_cycle() c where c.cycle_start = p.cycle_start
          and statement_timestamp() >= c.opens_at and statement_timestamp() < c.allocation_ends_at) then 'expired'
      when exists (select 1 from public.table_queue q where q.user_id = p.user_id and q.cycle_start = p.cycle_start
        and q.extra_requested) then 'queued'
      else 'available' end
  from public.extra_table_passes p where p.user_id = auth.uid() and mutuals_private.eligible(auth.uid())
  order by p.cycle_start desc;
$$;
revoke all on function public.my_extra_table_passes() from public, anon, authenticated, service_role;
grant execute on function public.my_extra_table_passes() to authenticated;

create or replace function mutuals_private.queue_candidates(target_cycle date, specific_members uuid[] default null)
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
          union select other.user_id from public.table_members mine
            join public.table_members other on other.table_id = mine.table_id and other.user_id <> mine.user_id
            where mine.user_id = q.user_id and mine.cycle_start = target_cycle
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
      on q.extra_requested and available_pass.user_id = q.user_id and available_pass.cycle_start = target_cycle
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
