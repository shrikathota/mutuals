alter table public.reports add column match_id uuid references public.mutual_matches(id) on delete set null;
create unique index reports_connection_once on public.reports (match_id, reporter_id) where match_id is not null;

alter table public.direct_messages add column request_id uuid;
alter table public.direct_messages add constraint direct_messages_nonblank check (body ~ '[^[:space:]]') not valid;
create unique index direct_messages_retry on public.direct_messages (match_id, sender_id, request_id) where request_id is not null;
create index direct_messages_recent_sender on public.direct_messages (match_id, sender_id, created_at desc);
revoke insert (match_id, sender_id, body) on public.direct_messages from authenticated;
revoke all on public.direct_messages from service_role;
drop policy private_message_participant_send on public.direct_messages;

create function public.my_connection_cards()
returns table (id uuid, display_name text, connected_at timestamptz, shared_overlaps text[], last_message_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select m.id, coalesce(p.display_name, 'Mutuals member'), m.created_at,
    mutuals_private.pair_overlaps(m.first_user_id, m.second_user_id),
    (select max(d.created_at) from public.direct_messages d where d.match_id = m.id)
  from public.mutual_matches m
  join public.profiles p on p.user_id = case when m.first_user_id = (select auth.uid()) then m.second_user_id else m.first_user_id end
  where (select auth.uid()) in (m.first_user_id, m.second_user_id) and mutuals_private.can_access_match(m.id)
  order by coalesce((select max(d.created_at) from public.direct_messages d where d.match_id = m.id), m.created_at) desc, m.id;
$$;
revoke all on function public.my_connection_cards() from public, anon, authenticated, service_role;
grant execute on function public.my_connection_cards() to authenticated;

create function public.my_connection_detail(target_match uuid)
returns table (id uuid, connected_at timestamptz, shared_overlaps text[], profiles jsonb)
language sql stable security definer set search_path = '' as $$
  select m.id, m.created_at, mutuals_private.pair_overlaps(m.first_user_id, m.second_user_id),
    (select jsonb_agg(jsonb_build_object(
      'display_name', coalesce(p.display_name, 'Mutuals member'),
      'pronouns', case when p.user_id = (select auth.uid()) or coalesce(s.share_pronouns, true) then p.pronouns end,
      'hometown', case when p.user_id = (select auth.uid()) or s.share_hometown then p.hometown end,
      'biography', case when p.user_id = (select auth.uid()) or s.share_profile_summary then p.biography end,
      'is_self', p.user_id = (select auth.uid())
    ) order by p.user_id = (select auth.uid()) desc)
    from public.profiles p left join public.member_settings s on s.user_id = p.user_id
    where p.user_id in (m.first_user_id, m.second_user_id))
  from public.mutual_matches m where m.id = target_match and mutuals_private.can_access_match(m.id);
$$;
revoke all on function public.my_connection_detail(uuid) from public, anon, authenticated, service_role;
grant execute on function public.my_connection_detail(uuid) to authenticated;

create function mutuals_private.lock_connection(target_match uuid) returns public.mutual_matches
language plpgsql security definer set search_path = '' as $$
declare connection public.mutual_matches;
begin
  select * into connection from public.mutual_matches where id = target_match
    and auth.uid() in (first_user_id, second_user_id) and ended_at is null;
  if not found then return null; end if;
  -- Same order as safety writes and settlement. Recheck after waiting.
  perform 1 from public.profiles where user_id in (connection.first_user_id, connection.second_user_id)
    order by user_id for update;
  select * into connection from public.mutual_matches where id = target_match for update;
  if not mutuals_private.can_access_match(target_match) then return null; end if;
  return connection;
end;
$$;
revoke all on function mutuals_private.lock_connection(uuid) from public, anon, authenticated, service_role;

create function public.close_connection(target_match uuid, operation text, reason text default null) returns boolean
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
      on conflict (match_id, reporter_id) where match_id is not null do nothing;
  end if;
  update public.mutual_matches set ended_at = clock_timestamp() where id = target_match;
  return true;
end;
$$;
revoke all on function public.close_connection(uuid, text, text) from public, anon, authenticated, service_role;
grant execute on function public.close_connection(uuid, text, text) to authenticated;

create function public.send_private_message(target_match uuid, message text, client_request uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  connection public.mutual_matches;
begin
  if client_request is null or coalesce(char_length(message), 0) not between 1 and 2000
    or message !~ '[^[:space:]]' then return false; end if;
  connection := mutuals_private.lock_connection(target_match);
  if connection.id is null then return false; end if;
  if exists (select 1 from public.direct_messages where match_id = target_match
    and sender_id = actor and request_id = client_request) then return true; end if;
  if (select count(*) from public.direct_messages where match_id = target_match
    and sender_id = actor and created_at >= clock_timestamp() - interval '10 seconds') >= 5
    then raise exception 'Private message rate limit' using errcode = 'P0001'; end if;
  insert into public.direct_messages (match_id, sender_id, body, request_id)
    values (target_match, actor, btrim(message), client_request);
  return true;
end;
$$;
revoke all on function public.send_private_message(uuid, text, uuid) from public, anon, authenticated, service_role;
grant execute on function public.send_private_message(uuid, text, uuid) to authenticated;

create function public.read_private_feed(target_match uuid, before_at timestamptz default null,
  before_id uuid default null, page_size integer default 25)
returns table (id uuid, body text, created_at timestamptz, author text, is_self boolean)
language sql stable security definer set search_path = '' as $$
  select d.id, d.body, d.created_at, coalesce(p.display_name, 'Mutuals member'), d.sender_id = (select auth.uid())
  from public.direct_messages d join public.profiles p on p.user_id = d.sender_id
  where d.match_id = target_match and mutuals_private.can_access_match(target_match)
    and ((before_at is null and before_id is null) or (d.created_at, d.id) < (before_at, before_id))
  order by d.created_at desc, d.id desc limit greatest(1, least(page_size, 51));
$$;
revoke all on function public.read_private_feed(uuid, timestamptz, uuid, integer) from public, anon, authenticated, service_role;
grant execute on function public.read_private_feed(uuid, timestamptz, uuid, integer) to authenticated;

create function public.my_live_connection_topic(target_match uuid) returns text
language sql stable security definer set search_path = '' as $$
  select 'connection:' || target_match::text || ':' || auth.uid()::text
  where mutuals_private.can_access_match(target_match);
$$;
revoke all on function public.my_live_connection_topic(uuid) from public, anon, authenticated, service_role;
grant execute on function public.my_live_connection_topic(uuid) to authenticated;

create function mutuals_private.can_receive_connection_signal(channel text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.mutual_matches m where (select auth.uid()) in (m.first_user_id, m.second_user_id)
      and channel = 'connection:' || m.id::text || ':' || (select auth.uid())::text
      and mutuals_private.can_access_match(m.id)
  );
$$;
revoke all on function mutuals_private.can_receive_connection_signal(text) from public, anon, authenticated, service_role;
grant execute on function mutuals_private.can_receive_connection_signal(text) to authenticated;
create policy connection_live_signal_receive on realtime.messages for select to authenticated
  using (extension = 'broadcast' and topic = (select realtime.topic())
    and mutuals_private.can_receive_connection_signal((select realtime.topic())));

create function mutuals_private.send_connection_signal() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  connection public.mutual_matches;
begin
  if tg_table_name = 'direct_messages' then
    select * into connection from public.mutual_matches where id = new.match_id and ended_at is null;
    if not found or mutuals_private.separated(connection.first_user_id, connection.second_user_id) then return new; end if;
  else
    connection := new;
  end if;
  perform realtime.send('{}'::jsonb, 'connection-changed',
    'connection:' || connection.id::text || ':' || connection.first_user_id::text, true);
  perform realtime.send('{}'::jsonb, 'connection-changed',
    'connection:' || connection.id::text || ':' || connection.second_user_id::text, true);
  return new;
exception when others then
  raise warning 'Private conversation signal could not be queued';
  return new;
end;
$$;
revoke all on function mutuals_private.send_connection_signal() from public, anon, authenticated, service_role;
create trigger direct_message_signal after insert on public.direct_messages
for each row execute function mutuals_private.send_connection_signal();
create trigger connection_closed_signal after update of ended_at on public.mutual_matches
for each row when (old.ended_at is null and new.ended_at is not null)
execute function mutuals_private.send_connection_signal();
