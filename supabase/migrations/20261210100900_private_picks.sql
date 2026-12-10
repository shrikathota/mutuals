alter table public.mutual_matches add column ended_at timestamptz;
alter table public.member_settings add column share_profile_summary boolean not null default false;
grant insert (share_profile_summary), update (share_profile_summary) on public.member_settings to authenticated;

-- Raw picks have no public role readers or writers, including service_role.
revoke all on public.private_picks from public, anon, authenticated, service_role;
revoke insert (table_id, picker_id, target_id) on public.private_picks from authenticated;
drop policy pick_owner_read on public.private_picks;
drop policy pick_owner_insert on public.private_picks;
drop policy pick_owner_delete on public.private_picks;
revoke execute on function mutuals_private.can_edit_pick(uuid, uuid, boolean) from authenticated;

create or replace function mutuals_private.can_access_match(target_match uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.mutual_matches m
    where m.id = target_match and m.ended_at is null and (select auth.uid()) in (m.first_user_id, m.second_user_id)
      and mutuals_private.eligible(m.first_user_id) and mutuals_private.eligible(m.second_user_id)
      and not mutuals_private.separated(m.first_user_id, m.second_user_id)
  );
$$;

create function mutuals_private.pair_overlaps(first_id uuid, second_id uuid) returns text[]
language sql stable set search_path = '' as $$
  select array(
    select kind || ': ' || label from (
      select 'Activity' as kind, min(a.interest) as label
      from public.user_interests a join public.user_interests b
        on lower(btrim(a.interest)) = lower(btrim(b.interest))
      where a.user_id = first_id and b.user_id = second_id group by lower(btrim(a.interest))
      union all
      select 'Language', min(a.language)
      from public.user_languages a join public.user_languages b
        on lower(btrim(a.language)) = lower(btrim(b.language))
      where a.user_id = first_id and b.user_id = second_id group by lower(btrim(a.language))
    ) as labels
    where (select count(*) from public.member_settings s
      where s.user_id in (first_id, second_id) and s.share_table_overlaps) = 2
    order by kind, label limit 6
  );
$$;
revoke all on function mutuals_private.pair_overlaps(uuid, uuid) from public, anon, authenticated, service_role;

create function mutuals_private.pick_window_is_open(t public.tables) returns boolean
language sql volatile set search_path = '' as $$
  select t.status in ('active', 'picking') and clock_timestamp() >= t.picks_open_at and clock_timestamp() < t.closes_at;
$$;
revoke all on function mutuals_private.pick_window_is_open(public.tables) from public, anon, authenticated, service_role;

create function public.my_pick_options(target_table uuid)
returns table (seat smallint, display_name text, pronouns text, hometown text, biography text, shared_overlaps text[], selected boolean)
language sql security definer set search_path = '' as $$
  select m.seat, coalesce(p.display_name, 'Mutuals member'),
    case when coalesce(s.share_pronouns, true) then p.pronouns end,
    case when s.share_hometown then p.hometown end,
    case when s.share_profile_summary then p.biography end,
    mutuals_private.pair_overlaps((select auth.uid()), m.user_id),
    exists (select 1 from public.private_picks mine
      where mine.table_id = target_table and mine.picker_id = (select auth.uid()) and mine.target_id = m.user_id)
  from public.tables t join public.table_members m on m.table_id = t.id
  join public.profiles p on p.user_id = m.user_id
  left join public.member_settings s on s.user_id = m.user_id
  where t.id = target_table and mutuals_private.pick_window_is_open(t)
    and mutuals_private.is_table_member(target_table) and m.left_at is null and m.user_id <> (select auth.uid())
    and mutuals_private.eligible(m.user_id) and not mutuals_private.separated((select auth.uid()), m.user_id)
  order by m.seat;
$$;
revoke all on function public.my_pick_options(uuid) from public, anon, authenticated, service_role;
grant execute on function public.my_pick_options(uuid) to authenticated;

-- Callers already hold the Table and both profile locks.
create function mutuals_private.try_create_match(target_table uuid, member_a uuid, member_b uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  user_a uuid := least(member_a, member_b);
  user_b uuid := greatest(member_a, member_b);
  match_key uuid;
begin
  if user_a = user_b or not mutuals_private.eligible(user_a) or not mutuals_private.eligible(user_b)
    or mutuals_private.separated(user_a, user_b)
    or (select count(*) from public.table_members where table_id = target_table and left_at is null
      and user_id in (user_a, user_b)) <> 2 then return null; end if;

  perform 1 from public.user_preferences where user_id in (user_a, user_b) order by user_id for share;
  if not exists (
    select 1 from public.private_picks a join public.private_picks b
      on b.table_id = a.table_id and b.picker_id = a.target_id and b.target_id = a.picker_id
    where a.table_id = target_table and a.picker_id = user_a and a.target_id = user_b
  ) or not exists (
    select 1 from public.user_preferences a join public.profiles pa on pa.user_id = a.user_id
    join public.user_preferences b on b.user_id = user_b join public.profiles pb on pb.user_id = b.user_id
    where a.user_id = user_a
      and coalesce(extract(year from age(timezone('UTC', clock_timestamp())::date, pb.birth_date)), pb.age)
        between a.minimum_age and a.maximum_age
      and coalesce(extract(year from age(timezone('UTC', clock_timestamp())::date, pa.birth_date)), pa.age)
        between b.minimum_age and b.maximum_age
      and (cardinality(a.preferred_genders) = 0 or pb.gender = any(a.preferred_genders))
      and (cardinality(b.preferred_genders) = 0 or pa.gender = any(b.preferred_genders))
      and (('friendship' = any(a.connection_intents) and 'friendship' = any(b.connection_intents))
        or ('dating' = any(a.connection_intents) and 'dating' = any(b.connection_intents)
          and a.relationship_intents && b.relationship_intents))
  ) then return null; end if;

  insert into public.mutual_matches (table_id, first_user_id, second_user_id)
    values (target_table, user_a, user_b) on conflict (first_user_id, second_user_id) do nothing
    returning id into match_key;
  if match_key is not null then
    insert into public.notifications (user_id, kind, body)
      values (user_a, 'mutual_match', 'You found common ground. View your new connection.'),
      (user_b, 'mutual_match', 'You found common ground. View your new connection.');
  else
    select id into match_key from public.mutual_matches
      where first_user_id = user_a and second_user_id = user_b and ended_at is null;
  end if;
  return match_key;
end;
$$;
revoke all on function mutuals_private.try_create_match(uuid, uuid, uuid) from public, anon, authenticated, service_role;

create function public.submit_private_picks(target_table uuid, chosen_seats integer[]) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  t public.tables;
  targets uuid[];
  person uuid;
begin
  if actor is null or chosen_seats is null or cardinality(chosen_seats) > 5
    or (select count(distinct seat) from unnest(chosen_seats) as choice(seat)) <> cardinality(chosen_seats)
    or exists (select 1 from unnest(chosen_seats) as choice(seat) where seat not between 1 and 6) then return false; end if;

  -- Each submission sees the last committed selection set for this Table.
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
    and not (p.target_id = any(targets));
  insert into public.private_picks (table_id, picker_id, target_id)
    select target_table, actor, person_id from unnest(targets) as choice(person_id)
    on conflict (table_id, picker_id, target_id) do nothing;
  foreach person in array targets loop
    perform mutuals_private.try_create_match(target_table, actor, person);
  end loop;
  return true;
end;
$$;
revoke all on function public.submit_private_picks(uuid, integer[]) from public, anon, authenticated, service_role;
grant execute on function public.submit_private_picks(uuid, integer[]) to authenticated;

-- Preserve the restricted retry path for older Tables with saved selections.
create or replace function public.record_mutual_match(target_table uuid, member_a uuid, member_b uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.tables where id = target_table and status in ('active', 'picking', 'completed')
    and closes_at <= clock_timestamp() for update;
  if not found then return null; end if;
  perform 1 from public.profiles where user_id in (member_a, member_b) order by user_id for update;
  return mutuals_private.try_create_match(target_table, member_a, member_b);
end;
$$;
