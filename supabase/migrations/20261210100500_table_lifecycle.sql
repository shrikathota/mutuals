create or replace function mutuals_private.is_table_member(target_table uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select mutuals_private.eligible((select auth.uid())) and exists (
    select 1 from public.table_members m
    where m.table_id = target_table and m.user_id = (select auth.uid()) and m.left_at is null
  );
$$;

create function mutuals_private.table_phase(t public.tables) returns public.table_status
language sql stable set search_path = '' as $$
  select case when t.status = 'cancelled' then 'cancelled'::public.table_status
    when t.status = 'completed' or statement_timestamp() >= t.closes_at then 'completed'::public.table_status
    when statement_timestamp() >= t.picks_open_at then 'picking'::public.table_status
    when statement_timestamp() >= t.opens_at then 'active'::public.table_status
    else 'forming'::public.table_status end;
$$;
revoke all on function mutuals_private.table_phase(public.tables) from public, anon, authenticated, service_role;

create or replace function mutuals_private.can_post_at_table(target_table uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select mutuals_private.is_table_member(target_table) and exists (
    select 1 from public.tables t where t.id = target_table and mutuals_private.table_phase(t) in ('active', 'picking')
  ) and not exists (
    select 1 from public.table_members other where other.table_id = target_table and other.left_at is null
      and mutuals_private.separated((select auth.uid()), other.user_id)
  );
$$;

drop policy roster_member_read on public.table_members;
create policy own_table_seat on public.table_members for select to authenticated
  using (user_id = (select auth.uid()));

revoke select on public.tables from authenticated;
grant select (id, market, cycle_start, name, status, opens_at, picks_open_at, closes_at, is_demo, created_at)
  on public.tables to authenticated;

create function mutuals_private.can_read_table_message(target_table uuid, sender uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select mutuals_private.is_table_member(target_table)
    and not mutuals_private.separated((select auth.uid()), sender);
$$;
revoke all on function mutuals_private.can_read_table_message(uuid, uuid) from public, anon, authenticated, service_role;
grant execute on function mutuals_private.can_read_table_message(uuid, uuid) to authenticated;
drop policy group_message_read on public.table_messages;
create policy group_message_read on public.table_messages for select to authenticated
  using (mutuals_private.can_read_table_message(table_id, sender_id));

create or replace function mutuals_private.can_edit_pick(target_table uuid, target_member uuid, removing boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  t public.tables;
begin
  if not mutuals_private.is_table_member(target_table) then return false; end if;
  select * into t from public.tables where id = target_table for share;
  if not found or t.status in ('completed', 'cancelled') or
    clock_timestamp() < t.picks_open_at or clock_timestamp() >= t.closes_at then return false; end if;
  return removing or (mutuals_private.eligible(target_member)
    and not mutuals_private.separated(auth.uid(), target_member)
    and exists (select 1 from public.table_members
      where table_id = target_table and user_id = target_member and left_at is null));
end;
$$;

create or replace function mutuals_private.can_access_match(target_match uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.mutual_matches m
    where m.id = target_match and (select auth.uid()) in (m.first_user_id, m.second_user_id)
      and mutuals_private.eligible(m.first_user_id) and mutuals_private.eligible(m.second_user_id)
      and not mutuals_private.separated(m.first_user_id, m.second_user_id)
  );
$$;

create or replace function public.record_mutual_match(target_table uuid, member_a uuid, member_b uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  user_a uuid := least(member_a, member_b);
  user_b uuid := greatest(member_a, member_b);
  match_key uuid;
begin
  perform 1 from public.tables
    where id = target_table and status in ('active', 'picking', 'completed') and closes_at <= clock_timestamp()
    for update;
  if not found or user_a = user_b or not mutuals_private.eligible(user_a) or not mutuals_private.eligible(user_b)
    or mutuals_private.separated(user_a, user_b)
    or (select count(*) from public.table_members where table_id = target_table and user_id in (user_a, user_b)
      and left_at is null) <> 2 then return null; end if;

  if not exists (
    select 1 from public.private_picks a join public.private_picks b
      on b.table_id = a.table_id and b.picker_id = a.target_id and b.target_id = a.picker_id
    where a.table_id = target_table and a.picker_id = user_a and a.target_id = user_b
  ) or not exists (
    select 1 from public.user_preferences a
    join public.profiles pa on pa.user_id = a.user_id
    join public.user_preferences b on b.user_id = user_b
    join public.profiles pb on pb.user_id = b.user_id
    where a.user_id = user_a
      and coalesce(extract(year from age(timezone('UTC', statement_timestamp())::date, pb.birth_date)), pb.age)
        between a.minimum_age and a.maximum_age
      and coalesce(extract(year from age(timezone('UTC', statement_timestamp())::date, pa.birth_date)), pa.age)
        between b.minimum_age and b.maximum_age
      and (cardinality(a.preferred_genders) = 0 or pb.gender = any(a.preferred_genders))
      and (cardinality(b.preferred_genders) = 0 or pa.gender = any(b.preferred_genders))
      and (('friendship' = any(a.connection_intents) and 'friendship' = any(b.connection_intents))
        or ('dating' = any(a.connection_intents) and 'dating' = any(b.connection_intents)
          and a.relationship_intents && b.relationship_intents))
  ) then return null; end if;

  insert into public.mutual_matches (table_id, first_user_id, second_user_id)
  values (target_table, user_a, user_b) on conflict (first_user_id, second_user_id) do nothing;
  select id into match_key from public.mutual_matches where first_user_id = user_a and second_user_id = user_b;
  return match_key;
end;
$$;

create function public.advance_table_lifecycle() returns integer
language plpgsql security definer set search_path = '' as $$
declare touched integer;
begin
  update public.tables t set status = mutuals_private.table_phase(t)
    where status in ('forming', 'active', 'picking') and status <> mutuals_private.table_phase(t);
  get diagnostics touched = row_count;
  return touched;
end;
$$;
revoke all on function public.advance_table_lifecycle() from public, anon, authenticated, service_role;
grant execute on function public.advance_table_lifecycle() to service_role;

create function public.my_table_history()
returns table (id uuid, name text, cycle_start date, phase public.table_status, left_at timestamptz,
  opens_at timestamptz, picks_open_at timestamptz, closes_at timestamptz, is_demo boolean)
language sql stable security definer set search_path = '' as $$
  select t.id, t.name, t.cycle_start, mutuals_private.table_phase(t), m.left_at, t.opens_at, t.picks_open_at, t.closes_at, t.is_demo
  from public.table_members m join public.tables t on t.id = m.table_id
  where m.user_id = (select auth.uid()) and mutuals_private.eligible((select auth.uid()))
  order by t.opens_at desc, t.id limit 30;
$$;
revoke all on function public.my_table_history() from public, anon, authenticated, service_role;
grant execute on function public.my_table_history() to authenticated;

create function public.my_table_seats(target_table uuid)
returns table (seat smallint, display_name text, pronouns text, hometown text, is_self boolean)
language sql stable security definer set search_path = '' as $$
  select m.seat, coalesce(p.display_name, 'Mutuals member'),
    case when coalesce(s.share_pronouns, true) then p.pronouns end,
    case when coalesce(s.share_hometown, false) then p.hometown end,
    m.user_id = (select auth.uid())
  from public.table_members m join public.profiles p on p.user_id = m.user_id
  left join public.member_settings s on s.user_id = m.user_id
  where m.table_id = target_table and m.left_at is null
    and mutuals_private.is_table_member(target_table) and mutuals_private.eligible(m.user_id)
    and not mutuals_private.separated((select auth.uid()), m.user_id)
  order by m.seat;
$$;
revoke all on function public.my_table_seats(uuid) from public, anon, authenticated, service_role;
grant execute on function public.my_table_seats(uuid) to authenticated;

create or replace function public.my_table_people(target_table uuid)
returns table (display_name text, pronouns text, hometown text, seat smallint)
language sql stable security definer set search_path = '' as $$
  select display_name, pronouns, hometown, seat from public.my_table_seats(target_table) where not is_self;
$$;

create function public.my_table_overlaps(target_table uuid)
returns table (kind text, label text, member_count integer)
language sql stable security definer set search_path = '' as $$
  with members as (
    select m.user_id from public.table_members m join public.member_settings s on s.user_id = m.user_id
    where m.table_id = target_table and m.left_at is null and s.share_table_overlaps
      and mutuals_private.eligible(m.user_id) and mutuals_private.is_table_member(target_table)
      and not mutuals_private.separated((select auth.uid()), m.user_id)
  ), labels as (
    select m.user_id, 'activity'::text as kind, i.interest as label
    from members m join public.user_interests i on i.user_id = m.user_id
    union all
    select m.user_id, 'language'::text, l.language
    from members m join public.user_languages l on l.user_id = m.user_id
  )
  select labels.kind, min(labels.label), count(distinct user_id)::integer
  from labels group by labels.kind, lower(btrim(labels.label))
  having count(distinct user_id) >= 2
  order by count(distinct user_id) desc, min(labels.label), labels.kind limit 8;
$$;
revoke all on function public.my_table_overlaps(uuid) from public, anon, authenticated, service_role;
grant execute on function public.my_table_overlaps(uuid) to authenticated;

create function public.leave_table(target_table uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid();
begin
  if not mutuals_private.eligible(actor) then return false; end if;
  perform 1 from public.tables where id = target_table for update;
  update public.table_members set left_at = clock_timestamp()
    where table_id = target_table and user_id = actor and left_at is null
      and exists (select 1 from public.tables t where t.id = target_table
        and mutuals_private.table_phase(t) in ('forming', 'active', 'picking'));
  return found;
end;
$$;
revoke all on function public.leave_table(uuid) from public, anon, authenticated, service_role;
grant execute on function public.leave_table(uuid) to authenticated;

create function public.report_table_member(target_table uuid, target_seat integer, message text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  target_user uuid;
begin
  if not mutuals_private.is_table_member(target_table) or target_seat not between 1 and 6
    or coalesce(char_length(btrim(message)), 0) not between 1 and 1000 then return false; end if;
  select user_id into target_user from public.table_members
    where table_id = target_table and seat = target_seat and left_at is null;
  if not found or target_user = actor or mutuals_private.separated(actor, target_user) then return false; end if;
  insert into public.reports (table_id, reporter_id, reported_user_id, reason)
    values (target_table, actor, target_user, btrim(message))
    on conflict (table_id, reporter_id, reported_user_id) where table_id is not null do nothing;
  return true;
end;
$$;
revoke all on function public.report_table_member(uuid, integer, text) from public, anon, authenticated, service_role;
grant execute on function public.report_table_member(uuid, integer, text) to authenticated;

create function public.my_table_chat(target_table uuid)
returns table (id uuid, body text, created_at timestamptz, author text, is_self boolean)
language sql stable security definer set search_path = '' as $$
  select m.id, m.body, m.created_at, coalesce(p.display_name, 'Mutuals member'), m.sender_id = (select auth.uid())
  from public.table_messages m join public.profiles p on p.user_id = m.sender_id
  where m.table_id = target_table and mutuals_private.can_read_table_message(target_table, m.sender_id)
  order by m.created_at desc, m.id desc limit 60;
$$;
revoke all on function public.my_table_chat(uuid) from public, anon, authenticated, service_role;
grant execute on function public.my_table_chat(uuid) to authenticated;

create function public.can_send_table_chat(target_table uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select mutuals_private.can_post_at_table(target_table);
$$;
revoke all on function public.can_send_table_chat(uuid) from public, anon, authenticated, service_role;
grant execute on function public.can_send_table_chat(uuid) to authenticated;

create index table_messages_sender_recent on public.table_messages (table_id, sender_id, created_at desc);
create function mutuals_private.throttle_table_chat() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is distinct from new.sender_id then return new; end if;
  perform pg_advisory_xact_lock(hashtextextended(new.table_id::text || ':' || new.sender_id::text, 19));
  if (select count(*) from public.table_messages m where m.table_id = new.table_id and m.sender_id = new.sender_id
    and m.created_at >= clock_timestamp() - interval '10 seconds') >= 5 then
    raise exception 'Table chat rate limit' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function mutuals_private.throttle_table_chat() from public, anon, authenticated, service_role;
create trigger table_chat_rate_limit before insert on public.table_messages
for each row execute function mutuals_private.throttle_table_chat();
