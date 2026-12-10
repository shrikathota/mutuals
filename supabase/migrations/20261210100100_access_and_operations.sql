create schema mutuals_private;
revoke all on schema mutuals_private from public, anon, authenticated;
grant usage on schema mutuals_private to authenticated;
alter default privileges in schema mutuals_private revoke execute on functions from public;

create function mutuals_private.create_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (user_id) values (new.id) on conflict (user_id) do nothing;
  return new;
end;
$$;

create trigger mutuals_create_profile after insert on auth.users
for each row execute function mutuals_private.create_profile();

insert into public.profiles (user_id)
select id from auth.users on conflict (user_id) do nothing;

create function mutuals_private.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := statement_timestamp();
  return new;
end;
$$;
create trigger profiles_touch before update on public.profiles
for each row execute function mutuals_private.touch_updated_at();
create trigger preferences_touch before update on public.user_preferences
for each row execute function mutuals_private.touch_updated_at();

create function mutuals_private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.user_roles r join auth.users u on u.id = r.user_id
    where r.user_id = (select auth.uid()) and r.role = 'admin'
      and u.email_confirmed_at is not null and coalesce(u.banned_until <= statement_timestamp(), true)
  );
$$;

create function mutuals_private.eligible(member_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p
    join auth.users u on u.id = p.user_id
    where p.user_id = member_id and p.age >= 18 and p.onboarding_completed_at is not null
      and u.email_confirmed_at is not null and coalesce(u.banned_until <= statement_timestamp(), true)
  );
$$;

create function mutuals_private.is_blocked(first_id uuid, second_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.blocked_users b
    where (b.blocker_id = first_id and b.blocked_id = second_id)
       or (b.blocker_id = second_id and b.blocked_id = first_id)
  );
$$;

create function mutuals_private.is_table_member(target_table uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select mutuals_private.eligible((select auth.uid())) and exists (
    select 1 from public.table_members m where m.table_id = target_table and m.user_id = (select auth.uid())
  );
$$;

create function mutuals_private.can_post_at_table(target_table uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select mutuals_private.is_table_member(target_table) and exists (
    select 1 from public.tables t where t.id = target_table
      and t.status in ('active', 'picking')
      and statement_timestamp() >= t.opens_at and statement_timestamp() < t.closes_at
  ) and not exists (
    select 1 from public.table_members other
    where other.table_id = target_table and mutuals_private.is_blocked((select auth.uid()), other.user_id)
  );
$$;

create function mutuals_private.poll_option_is_open(target_poll uuid, target_table uuid, option_number smallint)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.table_polls p join public.tables t on t.id = p.table_id
    where p.id = target_poll and p.table_id = target_table
      and option_number between 1 and cardinality(p.options)
      and statement_timestamp() >= t.opens_at + (p.day - 1) * interval '24 hours'
  );
$$;

create function mutuals_private.can_edit_pick(target_table uuid, target_member uuid, removing boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  table_row public.tables;
begin
  if not mutuals_private.is_table_member(target_table) then return false; end if;
  -- Serialize pick changes with settlement. Check the clock after acquiring the lock.
  select * into table_row from public.tables where id = target_table for share;
  if not found or table_row.status not in ('active', 'picking') or
    clock_timestamp() < table_row.picks_open_at or clock_timestamp() >= table_row.closes_at then
    return false;
  end if;
  return removing or (
    mutuals_private.eligible(target_member) and not mutuals_private.is_blocked(auth.uid(), target_member)
    and exists (
      select 1 from public.table_members where table_id = target_table and user_id = target_member
    )
  );
end;
$$;

create function mutuals_private.can_access_match(target_match uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.mutual_matches m
    where m.id = target_match and (select auth.uid()) in (m.first_user_id, m.second_user_id)
      and mutuals_private.eligible(m.first_user_id) and mutuals_private.eligible(m.second_user_id)
      and not mutuals_private.is_blocked(m.first_user_id, m.second_user_id)
  );
$$;

revoke all on all functions in schema mutuals_private from public, anon, authenticated;
grant execute on function mutuals_private.is_admin(), mutuals_private.is_table_member(uuid),
  mutuals_private.can_post_at_table(uuid), mutuals_private.poll_option_is_open(uuid, uuid, smallint),
  mutuals_private.can_edit_pick(uuid, uuid, boolean), mutuals_private.can_access_match(uuid) to authenticated;

-- Supabase projects can have different default grants. Establish explicit permissions.
do $$
declare
  relation_name text;
begin
  foreach relation_name in array array[
    'profiles', 'user_preferences', 'user_interests', 'user_languages', 'user_roles',
    'table_queue', 'tables', 'table_members', 'table_messages', 'table_prompts',
    'table_polls', 'poll_votes', 'private_picks', 'mutual_matches', 'direct_messages',
    'experiences', 'bookings', 'extra_table_passes', 'reports', 'blocked_users',
    'notifications', 'analytics_events', 'consent_records'
  ] loop
    execute format('alter table public.%I enable row level security', relation_name);
    execute format('revoke all on public.%I from public, anon, authenticated, service_role', relation_name);
    execute format('grant select on public.%I to authenticated', relation_name);
    execute format('grant select, insert, update, delete on public.%I to service_role', relation_name);
  end loop;
end;
$$;

revoke select on public.analytics_events from authenticated;
revoke insert, update on public.mutual_matches from service_role;
revoke insert on public.bookings from service_role;
revoke insert, update on public.table_messages, public.direct_messages, public.poll_votes from service_role;
revoke select, insert, update on public.private_picks from service_role;
grant select on public.experiences to anon;
grant update (display_name, age, gender, pronouns, current_city, hometown, graduation_year,
  college, professional_domain, biography, photo_path) on public.profiles to authenticated;
grant insert (user_id, connection_intents, relationship_intents, preferred_genders, minimum_age, maximum_age)
  on public.user_preferences to authenticated;
grant update (connection_intents, relationship_intents, preferred_genders, minimum_age, maximum_age)
  on public.user_preferences to authenticated;
grant insert (user_id, interest) on public.user_interests to authenticated;
grant insert (user_id, language) on public.user_languages to authenticated;
grant insert (table_id, sender_id, body) on public.table_messages to authenticated;
grant insert (poll_id, table_id, voter_id, option_index) on public.poll_votes to authenticated;
grant insert (table_id, picker_id, target_id) on public.private_picks to authenticated;
grant insert (match_id, sender_id, body) on public.direct_messages to authenticated;
grant insert (reporter_id, reported_user_id, reason) on public.reports to authenticated;
grant insert (blocker_id, blocked_id) on public.blocked_users to authenticated;
grant delete on public.user_interests, public.user_languages, public.private_picks, public.blocked_users to authenticated;
grant update (read_at) on public.notifications to authenticated;

create policy profile_owner_read on public.profiles for select to authenticated using (user_id = (select auth.uid()));
create policy profile_owner_update on public.profiles for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy preferences_owner on public.user_preferences to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy interests_owner on public.user_interests to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy languages_owner on public.user_languages to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy own_roles_read on public.user_roles for select to authenticated using (user_id = (select auth.uid()));
create policy own_queue_read on public.table_queue for select to authenticated using (user_id = (select auth.uid()));
create policy table_member_read on public.tables for select to authenticated using (mutuals_private.is_table_member(id));
create policy roster_member_read on public.table_members for select to authenticated using (mutuals_private.is_table_member(table_id));
create policy group_message_read on public.table_messages for select to authenticated using (mutuals_private.is_table_member(table_id));
create policy group_message_send on public.table_messages for insert to authenticated
  with check (sender_id = (select auth.uid()) and mutuals_private.can_post_at_table(table_id));
create policy prompt_member_read on public.table_prompts for select to authenticated using (mutuals_private.is_table_member(table_id));
create policy poll_member_read on public.table_polls for select to authenticated using (mutuals_private.is_table_member(table_id));
create policy own_vote_read on public.poll_votes for select to authenticated
  using (voter_id = (select auth.uid()) and mutuals_private.is_table_member(table_id));
create policy vote_member_insert on public.poll_votes for insert to authenticated with check (
  voter_id = (select auth.uid()) and mutuals_private.can_post_at_table(table_id)
    and mutuals_private.poll_option_is_open(poll_id, table_id, option_index)
);
create policy pick_owner_read on public.private_picks for select to authenticated using (picker_id = (select auth.uid()));
create policy pick_owner_insert on public.private_picks for insert to authenticated
  with check (picker_id = (select auth.uid()) and mutuals_private.can_edit_pick(table_id, target_id, false));
create policy pick_owner_delete on public.private_picks for delete to authenticated
  using (picker_id = (select auth.uid()) and mutuals_private.can_edit_pick(table_id, target_id, true));
create policy match_participant_read on public.mutual_matches for select to authenticated
  using (mutuals_private.can_access_match(id));
create policy private_message_participant_read on public.direct_messages for select to authenticated
  using (mutuals_private.can_access_match(match_id));
create policy private_message_participant_send on public.direct_messages for insert to authenticated
  with check (sender_id = (select auth.uid()) and mutuals_private.can_access_match(match_id));
create policy experiences_published_read on public.experiences for select to anon, authenticated using (is_published);
create policy experiences_admin_read on public.experiences for select to authenticated using ((select mutuals_private.is_admin()));
create policy bookings_owner_admin_read on public.bookings for select to authenticated
  using (user_id = (select auth.uid()) or (select mutuals_private.is_admin()));
create policy passes_owner_read on public.extra_table_passes for select to authenticated using (user_id = (select auth.uid()));
create policy reports_reporter_admin_read on public.reports for select to authenticated
  using (reporter_id = (select auth.uid()) or (select mutuals_private.is_admin()));
create policy reports_reporter_insert on public.reports for insert to authenticated
  with check (reporter_id = (select auth.uid()));
create policy blocks_owner on public.blocked_users to authenticated
  using (blocker_id = (select auth.uid())) with check (blocker_id = (select auth.uid()));
create policy notifications_owner_read on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy notifications_owner_update on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy consent_owner_read on public.consent_records for select to authenticated using (user_id = (select auth.uid()));

create function public.record_mutual_match(target_table uuid, member_a uuid, member_b uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  user_a uuid := least(member_a, member_b);
  user_b uuid := greatest(member_a, member_b);
  match_key uuid;
begin
  perform 1 from public.tables
  where id = target_table and status in ('active', 'picking', 'completed') and closes_at <= clock_timestamp()
  for update;
  if not found or user_a = user_b
    or not mutuals_private.eligible(user_a) or not mutuals_private.eligible(user_b)
    or mutuals_private.is_blocked(user_a, user_b) then
    return null;
  end if;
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
      and pb.age between a.minimum_age and a.maximum_age and pa.age between b.minimum_age and b.maximum_age
      and (cardinality(a.preferred_genders) = 0 or pb.gender = any(a.preferred_genders))
      and (cardinality(b.preferred_genders) = 0 or pa.gender = any(b.preferred_genders))
      and (
        ('friendship' = any(a.connection_intents) and 'friendship' = any(b.connection_intents))
        or ('dating' = any(a.connection_intents) and 'dating' = any(b.connection_intents)
          and a.relationship_intents && b.relationship_intents)
      )
  ) then
    return null;
  end if;

  insert into public.mutual_matches (table_id, first_user_id, second_user_id)
  values (target_table, user_a, user_b) on conflict (first_user_id, second_user_id) do nothing;
  select id into match_key from public.mutual_matches where first_user_id = user_a and second_user_id = user_b;
  return match_key;
end;
$$;
revoke all on function public.record_mutual_match(uuid, uuid, uuid) from public, anon, authenticated, service_role;
grant execute on function public.record_mutual_match(uuid, uuid, uuid) to service_role;

create function public.confirm_simulated_booking(target_experience uuid, request_key uuid)
returns public.bookings language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  event_row public.experiences;
  booking_row public.bookings;
begin
  if not mutuals_private.eligible(actor) or request_key is null then
    raise exception 'Booking is unavailable' using errcode = '42501';
  end if;
  select * into event_row from public.experiences where id = target_experience for update;
  if not found then raise exception 'Experience is unavailable' using errcode = '22023'; end if;

  select * into booking_row from public.bookings
  where experience_id = target_experience and user_id = actor for update;
  if found and booking_row.status = 'simulated_confirmed' then return booking_row; end if;
  if not event_row.is_published or event_row.starts_at <= clock_timestamp() or booking_row.status = 'cancelled' then
    raise exception 'Experience is unavailable' using errcode = '22023';
  end if;

  if booking_row.id is not null then
    update public.bookings set status = 'simulated_confirmed', confirmed_at = clock_timestamp()
    where id = booking_row.id returning * into booking_row;
    return booking_row;
  end if;

  if (select count(*) from public.bookings
      where experience_id = target_experience and status in ('pending', 'simulated_confirmed')) >= event_row.capacity then
    raise exception 'Experience is full' using errcode = '22023';
  end if;
  insert into public.bookings (experience_id, user_id, status, price_paise, idempotency_key, confirmed_at)
    values (target_experience, actor, 'simulated_confirmed', event_row.price_paise, request_key, clock_timestamp())
    returning * into booking_row;
  return booking_row;
end;
$$;
revoke all on function public.confirm_simulated_booking(uuid, uuid) from public, anon, authenticated, service_role;
grant execute on function public.confirm_simulated_booking(uuid, uuid) to authenticated;
