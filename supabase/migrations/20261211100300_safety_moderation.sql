alter table public.reports
  add column category text not null default 'other' check (category in ('harassment','inappropriate','impersonation','spam','underage','other')),
  add column status text not null default 'open' check (status in ('open','reviewing','resolved','dismissed')),
  add column resolution_note text check (char_length(resolution_note) <= 1500),
  add column updated_at timestamptz not null default statement_timestamp(),
  add column reviewed_by uuid references auth.users(id) on delete set null,
  add column table_message_id uuid references public.table_messages(id) on delete set null,
  add column direct_message_id uuid references public.direct_messages(id) on delete set null,
  add column evidence text check (char_length(evidence) <= 2000),
  add check (table_message_id is null or direct_message_id is null);
drop index public.reports_table_once;
drop index public.reports_connection_once;
create unique index reports_member_at_table_once on public.reports (table_id, reporter_id, reported_user_id)
  where table_id is not null and evidence is null;
create unique index reports_connection_once on public.reports (match_id, reporter_id)
  where match_id is not null and evidence is null;
create unique index reports_table_message_once on public.reports (table_message_id, reporter_id) where table_message_id is not null;
create unique index reports_direct_message_once on public.reports (direct_message_id, reporter_id) where direct_message_id is not null;
create index reports_moderation_queue on public.reports (status, created_at desc, id);
drop policy reports_reporter_insert on public.reports;
revoke insert (reporter_id, reported_user_id, reason) on public.reports from authenticated;
revoke select on public.reports from authenticated;
grant select (id, reporter_id, reported_user_id, table_id, match_id, reason, category, status, created_at) on public.reports to authenticated;
revoke insert (blocker_id, blocked_id) on public.blocked_users from authenticated;

alter table public.notifications add column match_id uuid references public.mutual_matches(id) on delete cascade;
-- Old match notices have no safe way to identify their pair.
delete from public.notifications where kind = 'mutual_match' and match_id is null;
alter table public.notifications add check ((kind = 'mutual_match') = (match_id is not null));
alter policy notifications_owner_read on public.notifications using (
  user_id = (select auth.uid()) and (match_id is null or mutuals_private.can_access_match(match_id))
);
alter policy notifications_owner_update on public.notifications using (
  user_id = (select auth.uid()) and (match_id is null or mutuals_private.can_access_match(match_id))
) with check (
  user_id = (select auth.uid()) and (match_id is null or mutuals_private.can_access_match(match_id))
);

create function public.submit_safety_report(scope text, context_id uuid, target_seat integer, message_id uuid,
  report_category text, description text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  target_user uuid;
  snippet text;
  matched public.mutual_matches;
begin
  if not mutuals_private.eligible(actor) or report_category is null
    or report_category not in ('harassment','inappropriate','impersonation','spam','underage','other')
    or coalesce(char_length(description), 0) not between 1 and 1000 or description !~ '[^[:space:]]' then return false; end if;
  if scope = 'table' then
    perform 1 from public.tables t where t.id = context_id and mutuals_private.is_table_member(t.id) for update;
    if not found then return false; end if;
    if message_id is not null then
      select m.sender_id, m.body into target_user, snippet from public.table_messages m
        where m.id = message_id and m.table_id = context_id and m.kind = 'member'
          and mutuals_private.can_read_table_message(context_id, m.sender_id);
    else
      select m.user_id into target_user from public.table_members m
        where m.table_id = context_id and m.seat = target_seat and m.left_at is null;
    end if;
    if target_user is null or actor = target_user then return false; end if;
    insert into public.reports (table_id, reporter_id, reported_user_id, table_message_id, evidence, category, reason)
      values (context_id, actor, target_user, message_id, snippet, report_category, btrim(description)) on conflict do nothing;
    return true;
  elsif scope = 'connection' then
    matched := mutuals_private.lock_connection(context_id);
    if matched.id is null then return false; end if;
    target_user := case when matched.first_user_id = actor then matched.second_user_id else matched.first_user_id end;
    if message_id is not null then
      select m.body into snippet from public.direct_messages m where m.id = message_id
        and m.match_id = context_id and m.sender_id = target_user;
      if not found then return false; end if;
    end if;
    insert into public.reports (match_id, reporter_id, reported_user_id, direct_message_id, evidence, category, reason)
      values (context_id, actor, target_user, message_id, snippet, report_category, btrim(description)) on conflict do nothing;
    update public.mutual_matches set ended_at = clock_timestamp() where id = context_id;
    return true;
  end if;
  return false;
end;
$$;
revoke all on function public.submit_safety_report(text, uuid, integer, uuid, text, text) from public, anon, authenticated, service_role;
grant execute on function public.submit_safety_report(text, uuid, integer, uuid, text, text) to authenticated;

create function public.block_table_member(target_table uuid, target_seat integer) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  target_user uuid;
begin
  perform 1 from public.tables t where t.id = target_table and mutuals_private.is_table_member(t.id) for update;
  if not found then return false; end if;
  select m.user_id into target_user from public.table_members m where m.table_id = target_table
    and m.seat = target_seat and m.left_at is null;
  if target_user is null or target_user = actor then return false; end if;
  insert into public.blocked_users (blocker_id, blocked_id) values (actor, target_user) on conflict do nothing;
  update public.mutual_matches set ended_at = clock_timestamp() where ended_at is null
    and first_user_id = least(actor, target_user) and second_user_id = greatest(actor, target_user);
  return true;
end;
$$;
revoke all on function public.block_table_member(uuid, integer) from public, anon, authenticated, service_role;
grant execute on function public.block_table_member(uuid, integer) to authenticated;

create function public.moderation_queue(status_filter text, page_offset integer default 0)
returns table (id uuid, category text, status text, reason text, evidence text, resolution_note text,
  reported_name text, source text, created_at timestamptz, updated_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not mutuals_private.is_admin() then raise exception 'Moderation requires an administrator' using errcode = '42501'; end if;
  return query
    select r.id, r.category, r.status, r.reason, r.evidence, r.resolution_note,
      coalesce(p.display_name, 'Member'), case when r.match_id is not null then 'Private conversation'
        when r.table_id is not null then 'Table' else 'Member' end,
      r.created_at, r.updated_at
    from public.reports r left join public.profiles p on p.user_id = r.reported_user_id
    where (status_filter = 'all' or r.status = status_filter)
    order by r.created_at desc, r.id limit 26 offset greatest(0, least(page_offset, 100000));
end;
$$;
revoke all on function public.moderation_queue(text, integer) from public, anon, authenticated, service_role;
grant execute on function public.moderation_queue(text, integer) to authenticated;

create function public.resolve_safety_report(target_report uuid, expected_updated_at timestamptz, next_status text, note text)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not mutuals_private.is_admin() then raise exception 'Moderation requires an administrator' using errcode = '42501'; end if;
  if next_status is null or next_status not in ('open','reviewing','resolved','dismissed') or coalesce(char_length(note), 0) > 1500
    or (next_status in ('resolved','dismissed') and (note is null or note !~ '[^[:space:]]')) then return false; end if;
  update public.reports r set status = next_status, resolution_note = nullif(btrim(note), ''),
    updated_at = clock_timestamp(), reviewed_by = auth.uid() where r.id = target_report and r.updated_at = expected_updated_at;
  return found;
end;
$$;
revoke all on function public.resolve_safety_report(uuid, timestamptz, text, text) from public, anon, authenticated, service_role;
grant execute on function public.resolve_safety_report(uuid, timestamptz, text, text) to authenticated;

create or replace function public.report_table_member(target_table uuid, target_seat integer, message text) returns boolean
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
    on conflict (table_id, reporter_id, reported_user_id) where table_id is not null and evidence is null do nothing;
  return true;
end;
$$;

create or replace function public.close_connection(target_match uuid, operation text, reason text default null) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  connection public.mutual_matches;
  other_user uuid;
begin
  if operation is null or operation not in ('unmatch', 'block', 'report')
    or (operation = 'report' and (coalesce(char_length(reason), 0) not between 1 and 1000 or reason !~ '[^[:space:]]'))
    then return false; end if;
  connection := mutuals_private.lock_connection(target_match);
  if connection.id is null then return false; end if;
  other_user := case when connection.first_user_id = actor then connection.second_user_id else connection.first_user_id end;
  if operation = 'block' then
    insert into public.blocked_users (blocker_id, blocked_id) values (actor, other_user) on conflict do nothing;
  elsif operation = 'report' then
    insert into public.reports (match_id, reporter_id, reported_user_id, reason)
      values (target_match, actor, other_user, btrim(reason))
      on conflict (match_id, reporter_id) where match_id is not null and evidence is null do nothing;
  end if;
  update public.mutual_matches set ended_at = clock_timestamp() where id = target_match;
  return true;
end;
$$;

create or replace function mutuals_private.try_create_match(target_table uuid, member_a uuid, member_b uuid)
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
    insert into public.notifications (user_id, kind, body, match_id)
      values (user_a, 'mutual_match', 'You found common ground. View your new connection.', match_key),
      (user_b, 'mutual_match', 'You found common ground. View your new connection.', match_key);
  else
    select id into match_key from public.mutual_matches
      where first_user_id = user_a and second_user_id = user_b and ended_at is null;
  end if;
  return match_key;
end;
$$;
