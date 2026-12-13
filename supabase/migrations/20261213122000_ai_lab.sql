alter table mutuals_private.table_host_plans add column force_fallback boolean not null default false;
create table mutuals_private.ai_lab_diagnostic (
  singleton boolean primary key default true check (singleton),
  last_attempt timestamptz not null default clock_timestamp(),
  last_success timestamptz,
  latency_ms integer check (latency_ms >= 0)
);

create function public.ai_lab_status() returns table(last_success timestamptz, latency_ms integer)
language sql stable security definer set search_path = '' as $$
  select d.last_success,d.latency_ms from (values (true)) s(id)
  left join mutuals_private.ai_lab_diagnostic d on d.singleton = s.id
  where mutuals_private.is_demo_operator();
$$;

create function public.ai_lab_claim_diagnostic() returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not mutuals_private.is_demo_operator() then return false; end if;
  insert into mutuals_private.ai_lab_diagnostic(singleton) values (true)
    on conflict (singleton) do update set last_attempt = clock_timestamp()
    where ai_lab_diagnostic.last_attempt < clock_timestamp() - interval '15 seconds';
  return found;
end;
$$;

create function public.ai_lab_record_success(actor uuid, latency integer) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not mutuals_private.demo_workspace_ready() or not exists (
    select 1 from auth.users u join public.user_roles r on r.user_id = u.id
    where u.id = actor and r.role = 'admin' and u.email = 'admin@mutuals-demo.example'
  ) then return false; end if;
  update mutuals_private.ai_lab_diagnostic set last_success = now(), latency_ms = latency
    where singleton and last_attempt > clock_timestamp() - interval '45 seconds';
  return found;
end;
$$;

create function public.ai_lab_hosts() returns table(table_id uuid, source text, day smallint)
language sql stable security definer set search_path = '' as $$
  select t.id,h.source,mutuals_private.live_table_day(t)
  from public.tables t left join mutuals_private.table_host_plans h on h.table_id = t.id
  where t.is_demo and t.allocation_key = mutuals_private.demo_table_key(t.market)
    and mutuals_private.is_demo_operator();
$$;

create function public.ai_lab_create(market_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
begin
  if not mutuals_private.is_demo_operator() then return null; end if;
  perform pg_advisory_xact_lock(585012362);
  return mutuals_private.install_demo_table(market_name);
end;
$$;

create function public.ai_lab_day(target_table uuid, demo_day integer) returns boolean
language plpgsql security definer set search_path = '' as $$
declare start_time timestamptz := clock_timestamp() - make_interval(hours => (demo_day - 1) * 24, mins => 1);
begin
  if not mutuals_private.is_demo_operator() or demo_day not between 1 and 5 then return false; end if;
  perform pg_advisory_xact_lock(585012362);
  update public.tables t set status = case when demo_day = 5 then 'picking'::public.table_status else 'active'::public.table_status end,
    opens_at = start_time, picks_open_at = start_time + interval '96 hours', closes_at = start_time + interval '120 hours'
    where t.id = target_table and t.is_demo and t.allocation_key = mutuals_private.demo_table_key(t.market)
      and (select count(*) from public.table_members where table_id = t.id and left_at is null) = 6;
  return found;
end;
$$;

create function public.ai_lab_regenerate(target_table uuid, use_fallback boolean) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not mutuals_private.is_demo_operator() then return false; end if;
  perform pg_advisory_xact_lock(585012362);
  if not exists(select 1 from public.tables t where t.id = target_table and t.is_demo
      and t.allocation_key = mutuals_private.demo_table_key(t.market) and mutuals_private.live_table_day(t) is not null)
    then return false; end if;
  insert into mutuals_private.table_host_plans (table_id, claimed_at, force_fallback)
    values (target_table, '-infinity', use_fallback)
    on conflict (table_id) do update set claimed_at = '-infinity', force_fallback = excluded.force_fallback,
      lease = null, source = null, plan = null, title = null, prepared_at = null;
  delete from public.table_messages where table_id = target_table and kind = 'host' and event_key = 'host-welcome';
  delete from public.table_prompts where table_id = target_table;
  return true;
end;
$$;

create function public.host_generation_options(target_table uuid) returns table(force_fallback boolean)
language sql stable security definer set search_path = '' as $$
  select (p.force_fallback and t.is_demo) from mutuals_private.table_host_plans p
  join public.tables t on t.id = p.table_id where t.id = target_table;
$$;

create function public.pending_table_hosts() returns table (id uuid)
language sql stable security definer set search_path = '' as $$
  select t.id from public.tables t left join mutuals_private.table_host_plans p on p.table_id = t.id
    where mutuals_private.live_table_day(t) is not null and not t.is_demo
      and (p.table_id is null or (p.prepared_at is null and p.claimed_at < clock_timestamp() - interval '45 seconds'))
    order by t.opens_at,t.id limit 8;
$$;

revoke all on function public.ai_lab_status(), public.ai_lab_claim_diagnostic(), public.ai_lab_record_success(uuid,integer),
  public.ai_lab_hosts(), public.ai_lab_create(text), public.ai_lab_day(uuid,integer), public.ai_lab_regenerate(uuid,boolean),
  public.host_generation_options(uuid), public.pending_table_hosts() from public, anon, authenticated, service_role;
grant execute on function public.ai_lab_status(), public.ai_lab_claim_diagnostic(), public.ai_lab_hosts(),
  public.ai_lab_create(text), public.ai_lab_day(uuid,integer), public.ai_lab_regenerate(uuid,boolean) to authenticated;
grant execute on function public.ai_lab_record_success(uuid,integer), public.host_generation_options(uuid),
  public.pending_table_hosts() to service_role;
