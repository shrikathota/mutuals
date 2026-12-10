alter table public.member_settings add column share_host_context boolean not null default false;
grant insert (share_host_context), update (share_host_context) on public.member_settings to authenticated;

alter table public.table_messages alter column sender_id drop not null;
alter table public.table_messages add constraint table_messages_table
  foreign key (table_id) references public.tables(id) on delete cascade;
alter table public.table_messages add column kind text not null default 'member';
alter table public.table_messages add column event_key text;
alter table public.table_messages add constraint table_messages_nonblank check (body ~ '[^[:space:]]') not valid;
alter table public.table_messages add constraint table_messages_author_kind check (
  (kind = 'member' and sender_id is not null and event_key is null)
  or (kind in ('host', 'system') and sender_id is null and event_key is not null)
);
create unique index table_messages_event_once on public.table_messages (table_id, event_key) where event_key is not null;

create table mutuals_private.table_activity_marks (
  table_id uuid not null,
  user_id uuid not null,
  day smallint not null check (day between 1 and 5),
  created_at timestamptz not null default now(),
  primary key (table_id, user_id, day),
  foreign key (table_id, user_id) references public.table_members (table_id, user_id) on delete cascade
);
revoke all on mutuals_private.table_activity_marks from public, anon, authenticated, service_role;

create function mutuals_private.live_table_day(t public.tables) returns smallint
language sql stable set search_path = '' as $$
  select case when mutuals_private.table_phase(t) in ('active', 'picking')
    then least(5, floor(extract(epoch from (statement_timestamp() - t.opens_at)) / 86400)::integer + 1)::smallint
    end;
$$;
revoke all on function mutuals_private.live_table_day(public.tables) from public, anon, authenticated, service_role;

create or replace function mutuals_private.can_read_table_message(target_table uuid, sender uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select mutuals_private.is_table_member(target_table)
    and (sender is null or not mutuals_private.separated((select auth.uid()), sender));
$$;

create or replace function mutuals_private.poll_option_is_open(target_poll uuid, target_table uuid, option_number smallint)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.table_polls p join public.tables t on t.id = p.table_id
    where p.id = target_poll and p.table_id = target_table and p.day = mutuals_private.live_table_day(t)
      and option_number between 1 and cardinality(p.options)
  );
$$;

create function public.read_table_feed(target_table uuid, before_at timestamptz default null,
  before_id uuid default null, page_size integer default 25)
returns table (id uuid, body text, created_at timestamptz, author text, is_self boolean, kind text)
language sql stable security definer set search_path = '' as $$
  select m.id, m.body, m.created_at,
    case m.kind when 'host' then 'Table Host' when 'system' then 'Mutuals'
      else coalesce(p.display_name, 'Mutuals member') end,
    coalesce(m.sender_id = (select auth.uid()), false), m.kind
  from public.table_messages m left join public.profiles p on p.user_id = m.sender_id
  where m.table_id = target_table and mutuals_private.can_read_table_message(target_table, m.sender_id)
    and ((before_at is null and before_id is null) or (m.created_at, m.id) < (before_at, before_id))
  order by m.created_at desc, m.id desc limit greatest(1, least(page_size, 51));
$$;
revoke all on function public.read_table_feed(uuid, timestamptz, uuid, integer) from public, anon, authenticated, service_role;
grant execute on function public.read_table_feed(uuid, timestamptz, uuid, integer) to authenticated;

create function public.ensure_table_day_messages(target_table uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  day_number smallint;
  prompt_text text;
  activity_names text[] := array['Break the ice', 'Discover common ground', 'Share your personality',
    'Make a plan together', 'Private picks'];
begin
  if not mutuals_private.is_table_member(target_table) then return; end if;
  select mutuals_private.live_table_day(t) into day_number from public.tables t where t.id = target_table;
  if day_number is null then return; end if;
  select body into prompt_text from public.table_prompts where table_id = target_table and day = day_number;
  insert into public.table_messages (table_id, body, kind, event_key)
  values (target_table, 'Your five-day Table is open. Only members of this Table can read its group conversation.', 'system', 'table-open'),
    (target_table, 'Day ' || day_number || ' · ' || activity_names[day_number] || '. ' ||
      coalesce(prompt_text, 'Open the activity panel for today’s prompt.'),
      'host', 'daily-host-' || day_number)
  on conflict (table_id, event_key) where event_key is not null do nothing;
end;
$$;
revoke all on function public.ensure_table_day_messages(uuid) from public, anon, authenticated, service_role;
grant execute on function public.ensure_table_day_messages(uuid) to authenticated;

create function public.my_table_activity(target_table uuid)
returns table (day smallint, completed_days smallint[], can_participate boolean, poll_id uuid,
  question text, options text[], totals integer[], my_vote smallint)
language sql stable security definer set search_path = '' as $$
  select today.day, array(select a.day from mutuals_private.table_activity_marks a
      where a.table_id = t.id and a.user_id = (select auth.uid()) order by a.day),
    mutuals_private.can_post_at_table(t.id), poll.id, poll.question, poll.options,
    array(select (select count(*)::integer from public.poll_votes v where v.poll_id = poll.id and v.option_index = position)
      from generate_subscripts(poll.options, 1) as choice(position) order by position),
    (select v.option_index from public.poll_votes v where v.poll_id = poll.id and v.voter_id = (select auth.uid()))
  from public.tables t cross join lateral (select mutuals_private.live_table_day(t)) today(day)
  left join public.table_polls poll on poll.table_id = t.id and poll.day = today.day
  where t.id = target_table and mutuals_private.is_table_member(t.id);
$$;
revoke all on function public.my_table_activity(uuid) from public, anon, authenticated, service_role;
grant execute on function public.my_table_activity(uuid) to authenticated;

create function public.mark_table_activity(target_table uuid, expected_day integer) returns boolean
language plpgsql security definer set search_path = '' as $$
declare day_number smallint;
begin
  if not mutuals_private.can_post_at_table(target_table) then return false; end if;
  select mutuals_private.live_table_day(t) into day_number from public.tables t where t.id = target_table;
  if day_number is null or day_number is distinct from expected_day then return false; end if;
  insert into mutuals_private.table_activity_marks (table_id, user_id, day)
    values (target_table, auth.uid(), day_number) on conflict do nothing;
  return true;
end;
$$;
revoke all on function public.mark_table_activity(uuid, integer) from public, anon, authenticated, service_role;
grant execute on function public.mark_table_activity(uuid, integer) to authenticated;

create function public.vote_table_poll(target_table uuid, target_poll uuid, option_number smallint) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not mutuals_private.can_post_at_table(target_table)
    or not mutuals_private.poll_option_is_open(target_poll, target_table, option_number) then return false; end if;
  insert into public.poll_votes (table_id, poll_id, voter_id, option_index)
    values (target_table, target_poll, auth.uid(), option_number) on conflict (poll_id, voter_id) do nothing;
  if not found then return false; end if;
  insert into mutuals_private.table_activity_marks (table_id, user_id, day)
    select target_table, auth.uid(), day from public.table_polls where id = target_poll
    on conflict do nothing;
  return true;
end;
$$;
revoke all on function public.vote_table_poll(uuid, uuid, smallint) from public, anon, authenticated, service_role;
grant execute on function public.vote_table_poll(uuid, uuid, smallint) to authenticated;

create function public.my_live_table_topic(target_table uuid) returns text
language sql stable security definer set search_path = '' as $$
  select 'table:' || t.id::text || ':' || (select auth.uid())::text from public.tables t
  where t.id = target_table and mutuals_private.live_table_day(t) is not null
    and mutuals_private.is_table_member(t.id);
$$;
revoke all on function public.my_live_table_topic(uuid) from public, anon, authenticated, service_role;
grant execute on function public.my_live_table_topic(uuid) to authenticated;

create function mutuals_private.can_receive_table_signal(channel text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.table_members m join public.tables t on t.id = m.table_id
    where m.user_id = (select auth.uid()) and m.left_at is null
      and channel = 'table:' || m.table_id::text || ':' || m.user_id::text
      and mutuals_private.eligible(m.user_id) and mutuals_private.live_table_day(t) is not null
  );
$$;
revoke all on function mutuals_private.can_receive_table_signal(text) from public, anon, authenticated, service_role;
grant execute on function mutuals_private.can_receive_table_signal(text) to authenticated;

create policy table_live_signal_receive on realtime.messages for select to authenticated
  using (extension = 'broadcast' and topic = (select realtime.topic())
    and mutuals_private.can_receive_table_signal((select realtime.topic())));

create function mutuals_private.send_table_signal() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  recipient uuid;
  sender uuid;
begin
  if tg_table_name = 'table_messages' then sender := new.sender_id; end if;
  for recipient in
    select m.user_id from public.table_members m join public.tables t on t.id = m.table_id
    where m.table_id = new.table_id and m.left_at is null and mutuals_private.eligible(m.user_id)
      and mutuals_private.live_table_day(t) is not null
      and (sender is null or not mutuals_private.separated(m.user_id, sender))
  loop
    perform realtime.send('{}'::jsonb, 'table-changed',
      'table:' || new.table_id::text || ':' || recipient::text, true);
  end loop;
  return new;
exception when others then
  raise warning 'Table live signal could not be queued';
  return new;
end;
$$;
revoke all on function mutuals_private.send_table_signal() from public, anon, authenticated, service_role;
create trigger table_message_signal after insert on public.table_messages
for each row execute function mutuals_private.send_table_signal();
create trigger table_poll_signal after insert on public.poll_votes
for each row execute function mutuals_private.send_table_signal();
create trigger table_activity_signal after insert on mutuals_private.table_activity_marks
for each row execute function mutuals_private.send_table_signal();
