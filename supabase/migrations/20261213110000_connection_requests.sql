-- Day 5 picks become connection requests. Each member may send up to five. The recipient accepts or
-- declines. Accepting opens a private conversation and notifies the sender. Declining tells nobody.
-- Two members who request each other connect at once.

alter table public.private_picks
  add column status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'expired')),
  add column responded_at timestamptz,
  -- The sender unticked a request that was already answered. The answer stands; the sender's list hides it.
  add column hidden_by_picker boolean not null default false;
create index private_picks_inbox_idx on public.private_picks (target_id, status);

-- Older data: reciprocal picks already produced a connection. One-sided picks from Tables that have
-- closed expire, so nobody receives a surprise request from a past week.
update public.private_picks p set status = 'accepted', responded_at = m.created_at
  from public.mutual_matches m
  where m.first_user_id = least(p.picker_id, p.target_id) and m.second_user_id = greatest(p.picker_id, p.target_id);
update public.private_picks p set status = 'expired'
  from public.tables t where t.id = p.table_id and p.status = 'pending'
    and (t.closes_at <= clock_timestamp() or t.status in ('completed', 'cancelled'));

create function mutuals_private.preferences_align(member_a uuid, member_b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.user_preferences a join public.profiles pa on pa.user_id = a.user_id
    join public.user_preferences b on b.user_id = member_b join public.profiles pb on pb.user_id = b.user_id
    where a.user_id = member_a
      and coalesce(extract(year from age(timezone('UTC', clock_timestamp())::date, pb.birth_date)), pb.age)
        between a.minimum_age and a.maximum_age
      and coalesce(extract(year from age(timezone('UTC', clock_timestamp())::date, pa.birth_date)), pa.age)
        between b.minimum_age and b.maximum_age
      and (cardinality(a.preferred_genders) = 0 or pb.gender = any(a.preferred_genders))
      and (cardinality(b.preferred_genders) = 0 or pa.gender = any(b.preferred_genders))
      and (('friendship' = any(a.connection_intents) and 'friendship' = any(b.connection_intents))
        or ('dating' = any(a.connection_intents) and 'dating' = any(b.connection_intents)
          and a.relationship_intents && b.relationship_intents))
  );
$$;
revoke all on function mutuals_private.preferences_align(uuid, uuid) from public, anon, authenticated, service_role;

-- A request reaches its recipient only while both members are eligible, still seated, not separated,
-- never previously connected, and their connection preferences align. Otherwise it stays silently unseen.
create function mutuals_private.request_is_open(target_request uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.private_picks p join public.tables t on t.id = p.table_id
    where p.id = target_request and p.status = 'pending' and t.status <> 'cancelled'
      and mutuals_private.eligible(p.picker_id) and mutuals_private.eligible(p.target_id)
      and not mutuals_private.separated(p.picker_id, p.target_id)
      and (select count(*) from public.table_members m where m.table_id = p.table_id and m.left_at is null
        and m.user_id in (p.picker_id, p.target_id)) = 2
      and not exists (select 1 from public.mutual_matches mm
        where mm.first_user_id = least(p.picker_id, p.target_id) and mm.second_user_id = greatest(p.picker_id, p.target_id)
          and mm.ended_at is not null)
      and mutuals_private.preferences_align(p.picker_id, p.target_id)
  );
$$;
revoke all on function mutuals_private.request_is_open(uuid) from public, anon, authenticated, service_role;
grant execute on function mutuals_private.request_is_open(uuid) to authenticated;

-- Notifications ------------------------------------------------------------------------------------
alter table public.notifications add column pick_id uuid references public.private_picks(id) on delete cascade;
do $$
declare constraint_name text;
begin
  for constraint_name in select conname from pg_constraint
    where conrelid = 'public.notifications'::regclass and contype = 'c'
      and (pg_get_constraintdef(oid) like '%match_id IS NOT NULL%' or conname = 'notifications_kind_check') loop
    execute format('alter table public.notifications drop constraint %I', constraint_name);
  end loop;
end;
$$;
alter table public.notifications add constraint notifications_kind_check check (kind in
  ('table_assigned', 'day_prompt', 'picks_open', 'mutual_match', 'booking_confirmed', 'invite_accepted', 'host_review',
   'reservation_confirmed', 'connection_request', 'connection_accepted'));
alter table public.notifications add constraint notifications_match_link
  check ((kind in ('mutual_match', 'connection_accepted')) = (match_id is not null));
alter table public.notifications add constraint notifications_request_link
  check ((kind = 'connection_request') = (pick_id is not null));
alter policy notifications_owner_read on public.notifications using (
  user_id = (select auth.uid()) and (match_id is null or mutuals_private.can_access_match(match_id))
    and (pick_id is null or mutuals_private.request_is_open(pick_id))
);
alter policy notifications_owner_update on public.notifications using (
  user_id = (select auth.uid()) and (match_id is null or mutuals_private.can_access_match(match_id))
    and (pick_id is null or mutuals_private.request_is_open(pick_id))
) with check (
  user_id = (select auth.uid()) and (match_id is null or mutuals_private.can_access_match(match_id))
    and (pick_id is null or mutuals_private.request_is_open(pick_id))
);

-- Connections --------------------------------------------------------------------------------------
-- Callers already hold both profile locks and have marked the request (or both requests) accepted.
-- With notify_user, only that member (the sender whose request was accepted) is notified.
drop function mutuals_private.try_create_match(uuid, uuid, uuid);
create function mutuals_private.try_create_match(target_table uuid, member_a uuid, member_b uuid,
  notify_user uuid default null)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  user_a uuid := least(member_a, member_b);
  user_b uuid := greatest(member_a, member_b);
  match_key uuid;
  accepter text;
begin
  if user_a = user_b or not mutuals_private.eligible(user_a) or not mutuals_private.eligible(user_b)
    or mutuals_private.separated(user_a, user_b)
    or (select count(*) from public.table_members where table_id = target_table and left_at is null
      and user_id in (user_a, user_b)) <> 2 then return null; end if;

  perform 1 from public.user_preferences where user_id in (user_a, user_b) order by user_id for share;
  if not exists (
    select 1 from public.private_picks p where p.table_id = target_table and p.status = 'accepted'
      and ((p.picker_id = user_a and p.target_id = user_b) or (p.picker_id = user_b and p.target_id = user_a))
  ) or not mutuals_private.preferences_align(user_a, user_b) then return null; end if;

  insert into public.mutual_matches (table_id, first_user_id, second_user_id)
    values (target_table, user_a, user_b) on conflict (first_user_id, second_user_id) do nothing
    returning id into match_key;
  if match_key is not null then
    if notify_user is null then
      insert into public.notifications (user_id, kind, body, match_id)
        values (user_a, 'mutual_match', 'You found common ground. View your new connection.', match_key),
        (user_b, 'mutual_match', 'You found common ground. View your new connection.', match_key);
    else
      select coalesce(p.display_name, 'A Table member') into accepter from public.profiles p
        where p.user_id = case when notify_user = user_a then user_b else user_a end;
      insert into public.notifications (user_id, kind, body, match_id)
        values (notify_user, 'connection_accepted',
          left(coalesce(accepter, 'A Table member') || ' accepted your connection request. Say hello in Connections.', 500),
          match_key);
    end if;
  else
    select id into match_key from public.mutual_matches
      where first_user_id = user_a and second_user_id = user_b and ended_at is null;
  end if;
  return match_key;
end;
$$;
revoke all on function mutuals_private.try_create_match(uuid, uuid, uuid, uuid) from public, anon, authenticated, service_role;

create or replace function public.my_pick_options(target_table uuid)
returns table (seat smallint, display_name text, pronouns text, hometown text, biography text, shared_overlaps text[], selected boolean)
language sql security definer set search_path = '' as $$
  select m.seat, coalesce(p.display_name, 'Mutuals member'),
    case when coalesce(s.share_pronouns, true) then p.pronouns end,
    case when s.share_hometown then p.hometown end,
    case when s.share_profile_summary then p.biography end,
    mutuals_private.pair_overlaps((select auth.uid()), m.user_id),
    exists (select 1 from public.private_picks mine
      where mine.table_id = target_table and mine.picker_id = (select auth.uid()) and mine.target_id = m.user_id
        and not mine.hidden_by_picker)
  from public.tables t join public.table_members m on m.table_id = t.id
  join public.profiles p on p.user_id = m.user_id
  left join public.member_settings s on s.user_id = m.user_id
  where t.id = target_table and mutuals_private.pick_window_is_open(t)
    and mutuals_private.is_table_member(target_table) and m.left_at is null and m.user_id <> (select auth.uid())
    and mutuals_private.eligible(m.user_id) and not mutuals_private.separated((select auth.uid()), m.user_id)
  order by m.seat;
$$;

-- Saving the request list: new names send a request, unticked pending requests are withdrawn (their
-- notification goes with them), and unticked answered requests are only hidden from the sender.
create or replace function public.submit_private_picks(target_table uuid, chosen_seats integer[]) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  t public.tables;
  targets uuid[];
  person uuid;
  new_request uuid;
  reverse_request uuid;
  reverse_status text;
  reverse_answered timestamptz;
  inserted boolean;
begin
  if actor is null or chosen_seats is null or cardinality(chosen_seats) > 5
    or (select count(distinct seat) from unnest(chosen_seats) as choice(seat)) <> cardinality(chosen_seats)
    or exists (select 1 from unnest(chosen_seats) as choice(seat) where seat not between 1 and 6) then return false; end if;

  -- Each submission sees the last committed request set for this Table.
  select * into t from public.tables where id = target_table for update;
  if not found or not mutuals_private.is_table_member(target_table)
    or not mutuals_private.pick_window_is_open(t) then return false; end if;
  select coalesce(array_agg(m.user_id order by m.user_id), '{}'::uuid[]) into targets
    from public.table_members m where m.table_id = target_table and m.seat = any(chosen_seats)
      and m.left_at is null and m.user_id <> actor;
  if cardinality(targets) <> cardinality(chosen_seats) then return false; end if;
  perform 1 from public.profiles where user_id = actor or user_id = any(targets) order by user_id for update;
  if not mutuals_private.pick_window_is_open(t) or not mutuals_private.eligible(actor)
    or exists (select 1 from unnest(targets) as choice(person_id)
      where not mutuals_private.eligible(person_id) or mutuals_private.separated(actor, person_id)) then return false; end if;

  delete from public.private_picks p where p.table_id = target_table and p.picker_id = actor
    and p.status = 'pending' and not (p.target_id = any(targets));
  update public.private_picks p set hidden_by_picker = not (p.target_id = any(targets))
    where p.table_id = target_table and p.picker_id = actor and p.status <> 'pending';

  foreach person in array targets loop
    new_request := null;
    insert into public.private_picks (table_id, picker_id, target_id) values (target_table, actor, person)
      on conflict (table_id, picker_id, target_id) do nothing returning id into new_request;
    inserted := new_request is not null;
    -- A retry rechecks an unanswered request, which may have become reciprocal or compatible since.
    if not inserted then
      select p.id into new_request from public.private_picks p
        where p.table_id = target_table and p.picker_id = actor and p.target_id = person and p.status = 'pending';
    end if;
    continue when new_request is null;

    -- They already asked for this connection: both said yes, so connect now.
    select p.id, p.status, p.responded_at into reverse_request, reverse_status, reverse_answered from public.private_picks p
      where p.table_id = target_table and p.picker_id = person and p.target_id = actor
        and (p.status = 'pending' or (p.status = 'declined' and not p.hidden_by_picker))
      for update;
    if found and mutuals_private.request_is_open(new_request) then
      update public.private_picks set status = 'accepted', responded_at = clock_timestamp()
        where id in (new_request, reverse_request);
      delete from public.notifications where pick_id = reverse_request;
      if mutuals_private.try_create_match(target_table, actor, person) is null then
        update public.private_picks set status = 'pending', responded_at = null where id = new_request;
        update public.private_picks set status = reverse_status, responded_at = reverse_answered
          where id = reverse_request;
      end if;
    elsif inserted and mutuals_private.request_is_open(new_request) then
      insert into public.notifications (user_id, kind, body, pick_id)
        values (person, 'connection_request', 'Someone from your Table sent you a connection request.', new_request);
    end if;
  end loop;
  return true;
end;
$$;

create function public.my_connection_requests()
returns table (id uuid, table_name text, display_name text, pronouns text, hometown text, biography text,
  shared_overlaps text[], requested_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select r.id, t.name, coalesce(p.display_name, 'Mutuals member'),
    case when coalesce(s.share_pronouns, true) then p.pronouns end,
    case when s.share_hometown then p.hometown end,
    case when s.share_profile_summary then p.biography end,
    mutuals_private.pair_overlaps((select auth.uid()), r.picker_id), r.created_at
  from public.private_picks r join public.tables t on t.id = r.table_id
  join public.profiles p on p.user_id = r.picker_id
  left join public.member_settings s on s.user_id = r.picker_id
  where r.target_id = (select auth.uid()) and r.status = 'pending' and mutuals_private.request_is_open(r.id)
  order by r.created_at desc, r.id;
$$;
revoke all on function public.my_connection_requests() from public, anon, authenticated, service_role;
grant execute on function public.my_connection_requests() to authenticated;

-- Answer a request. Returns the connection id on accept and the request id on decline; null when the
-- request is gone or no longer open. Retrying an answered request returns the same result.
create function public.answer_connection_request(target_request uuid, accept boolean) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  request public.private_picks;
  match_key uuid;
begin
  if actor is null or accept is null then return null; end if;
  select * into request from public.private_picks where id = target_request and target_id = actor;
  if not found then return null; end if;
  -- Same lock order as Table submissions, safety writes and settlement.
  perform 1 from public.profiles where user_id in (request.picker_id, request.target_id) order by user_id for update;
  select * into request from public.private_picks where id = target_request for update;
  if not found then return null; end if;

  if request.status = 'accepted' and accept then
    return (select id from public.mutual_matches where first_user_id = least(request.picker_id, actor)
      and second_user_id = greatest(request.picker_id, actor) and ended_at is null);
  elsif request.status = 'declined' and not accept then
    return request.id;
  elsif not mutuals_private.request_is_open(target_request) then
    return null;
  end if;

  delete from public.notifications where pick_id = target_request;
  if not accept then
    update public.private_picks set status = 'declined', responded_at = clock_timestamp() where id = target_request;
    return target_request;
  end if;

  update public.private_picks set status = 'accepted', responded_at = clock_timestamp() where id = target_request;
  -- Any request they sent the other way is answered by the same connection.
  delete from public.notifications n using public.private_picks p
    where n.pick_id = p.id and p.table_id = request.table_id and p.picker_id = actor and p.target_id = request.picker_id;
  update public.private_picks set status = 'accepted', responded_at = clock_timestamp()
    where table_id = request.table_id and picker_id = actor and target_id = request.picker_id and status = 'pending';
  match_key := mutuals_private.try_create_match(request.table_id, request.picker_id, actor, request.picker_id);
  if match_key is null then raise exception 'Connection could not be opened' using errcode = 'P0002'; end if;
  return match_key;
end;
$$;
revoke all on function public.answer_connection_request(uuid, boolean) from public, anon, authenticated, service_role;
grant execute on function public.answer_connection_request(uuid, boolean) to authenticated;
