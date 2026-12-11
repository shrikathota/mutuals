create function public.admin_business_metrics() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not mutuals_private.is_admin() then
    raise exception 'Administration access required' using errcode = '42501';
  end if;
  return (
    with bounds as (
      select date_trunc('week', timezone('Asia/Kolkata', statement_timestamp())) as week_start,
        statement_timestamp() - interval '7 days' as active_since,
        case when statement_timestamp() between c.opens_at and c.allocation_ends_at
          then c.cycle_start else n.cycle_start end as queue_cycle
      from public.current_table_cycle() c cross join public.next_table_cycle() n
    ), engagement_events as (
      select table_id, sender_id as user_id, created_at from public.table_messages where kind = 'member'
      union all select table_id, voter_id, created_at from public.poll_votes
      union all select table_id, user_id, created_at from mutuals_private.table_activity_marks
    ), participants as (
      select distinct table_id, user_id from engagement_events
    ), weekly_active as (
      select user_id from engagement_events, bounds where created_at >= active_since
      union select user_id from public.table_queue, bounds where created_at >= active_since
      union select user_id from public.profiles, bounds where onboarding_completed_at >= active_since
      union select user_id from public.bookings, bounds where confirmed_at >= active_since
      union select user_id from public.extra_table_passes, bounds where created_at >= active_since and is_simulated_purchase
    ), city_queue as (
      select initcap(q.market) as name, count(*) as value
      from bounds b cross join lateral mutuals_private.queue_candidates(b.queue_cycle) q
      group by q.market
    ), acquisition as (
      select to_char(d, 'DD Mon') as name,
        (select count(*) from auth.users u where u.created_at >= d at time zone 'Asia/Kolkata'
          and u.created_at < (d + interval '7 days') at time zone 'Asia/Kolkata') as value, d
      from bounds cross join lateral generate_series(week_start - interval '49 days', week_start, interval '7 days') d
    ), member_stages as (
      select u.id, p.onboarding_completed_at is not null as completed,
        exists (select 1 from public.table_queue q where q.user_id = u.id) as queued,
        exists (select 1 from public.table_members m where m.user_id = u.id) as seated,
        exists (select 1 from participants e where e.user_id = u.id) as participated
      from auth.users u left join public.profiles p on p.user_id = u.id
    ), stages as (
      select count(*) as accounts, count(*) filter (where completed) as completed,
        count(*) filter (where completed and (queued or seated)) as opted_in,
        count(*) filter (where completed and seated) as seated,
        count(*) filter (where completed and seated and participated) as engaged from member_stages
    )
    select jsonb_build_object(
      'demo', exists (select 1 from mutuals_private.demo_workspace),
      'registered', s.accounts, 'completed', s.completed, 'weeklyActive', (select count(*) from weekly_active),
      'queueCycle', (select queue_cycle from bounds),
      'queueSize', (select coalesce(sum(value), 0) from city_queue),
      'cities', coalesce((select jsonb_agg(jsonb_build_object('name', name, 'value', value) order by value desc, name) from city_queue), '[]'),
      'acquisition', (select jsonb_agg(jsonb_build_object('name', name, 'value', value) order by d) from acquisition),
      'tables', (select count(*) from public.tables),
      'seats', (select count(*) from public.table_members),
      'participated', (select count(*) from participants),
      'messages', (select count(*) from public.table_messages where kind = 'member'),
      'matches', (select count(*) from public.mutual_matches),
      'bookings', (select count(*) from public.bookings where status = 'simulated_confirmed'),
      'bookingPaise', (select coalesce(sum(price_paise), 0) from public.bookings where status = 'simulated_confirmed'),
      'passPaise', (select coalesce(sum(price_paise), 0) from public.extra_table_passes where is_simulated_purchase),
      'funnel', jsonb_build_array(
        jsonb_build_object('name','Registered','value',s.accounts),
        jsonb_build_object('name','Profile complete','value',s.completed),
        jsonb_build_object('name','Opted in or seated','value',s.opted_in),
        jsonb_build_object('name','Seated','value',s.seated),
        jsonb_build_object('name','Participated','value',s.engaged))
    ) from stages s
  );
end;
$$;
revoke all on function public.admin_business_metrics() from public, anon, authenticated, service_role;
grant execute on function public.admin_business_metrics() to authenticated;
