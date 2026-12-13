alter table public.consent_records drop constraint consent_records_purpose_check;
alter table public.consent_records add check (purpose in
  ('terms','privacy','recruitment_data_reuse','table_overlap_sharing','gemini_overlap_processing','tasha_gemini','meeting_gemini'));

create table public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  title text not null default 'New conversation' check (char_length(btrim(title)) between 1 and 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index ai_conversations_owner_idx on public.ai_conversations (user_id, updated_at desc);

create table public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.ai_conversations on delete cascade,
  request_id uuid not null,
  role text not null check (role in ('user','assistant')),
  body text not null check (char_length(btrim(body)) between 1 and 8000),
  created_at timestamptz not null default clock_timestamp(),
  unique (conversation_id, request_id, role)
);
create index ai_messages_conversation_idx on public.ai_messages (conversation_id, created_at desc, id);

create table mutuals_private.ai_runs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  conversation_id uuid not null references public.ai_conversations on delete cascade,
  request_id uuid not null,
  lease uuid not null,
  status text not null check (status in ('running','failed','completed')),
  started_at timestamptz not null default clock_timestamp(),
  unique (conversation_id, request_id)
);
create unique index ai_runs_single_pending on mutuals_private.ai_runs (user_id) where status = 'running';
-- Usage outlives conversation deletion and contains no prompts or replies.
create table mutuals_private.ai_usage (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  used_at timestamptz not null default clock_timestamp()
);
create index ai_usage_owner_idx on mutuals_private.ai_usage (user_id, used_at desc);

alter table public.ai_conversations enable row level security;
alter table public.ai_messages enable row level security;
revoke all on public.ai_conversations, public.ai_messages from public, anon, authenticated, service_role;
grant select on public.ai_conversations, public.ai_messages to authenticated;
create policy ai_conversations_owner on public.ai_conversations for select to authenticated
  using (user_id = (select auth.uid()) and (select mutuals_private.has_verified_account()));
create policy ai_messages_owner on public.ai_messages for select to authenticated
  using (exists (select 1 from public.ai_conversations c where c.id = conversation_id));

create function mutuals_private.ai_consent(actor uuid, scope text) returns boolean
language sql stable set search_path = '' as $$
  select coalesce((select c.granted from public.consent_records c
    where c.user_id = actor and c.purpose = scope order by c.created_at desc, c.id desc limit 1), false);
$$;
revoke all on function mutuals_private.ai_consent(uuid,text) from public, anon, authenticated, service_role;

-- Consent is an explicit action, separate from the Table Host opt-in.
create function public.my_ai_consent(scope text, decision boolean default null) returns boolean
language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid();
begin
  if not mutuals_private.eligible(actor) or scope not in ('tasha_gemini','meeting_gemini') then
    raise exception 'Account access required' using errcode = '42501';
  end if;
  perform pg_advisory_xact_lock(hashtextextended(actor::text, 381));
  if decision is not null and decision is distinct from mutuals_private.ai_consent(actor, scope) then
    insert into public.consent_records (user_id, purpose, policy_version, granted, created_at)
      values (actor, scope, '2026-12-13', decision, clock_timestamp());
    if scope = 'tasha_gemini' and not decision then
      update mutuals_private.ai_runs set status = 'failed' where user_id = actor and status = 'running';
    end if;
  end if;
  return mutuals_private.ai_consent(actor, scope);
end;
$$;

create function public.manage_tasha(operation text, target uuid default null, heading text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid(); result uuid;
begin
  if not mutuals_private.eligible(actor) then return null; end if;
  perform pg_advisory_xact_lock(hashtextextended(actor::text, 381));
  if operation = 'create' and mutuals_private.ai_consent(actor, 'tasha_gemini') and
    (select count(*) from public.ai_conversations where user_id = actor) < 100 then
    insert into public.ai_conversations (user_id) values (actor) returning id into result;
  elsif operation = 'rename' and char_length(btrim(heading)) between 1 and 80 then
    update public.ai_conversations set title = btrim(heading) where id = target and user_id = actor returning id into result;
  elsif operation = 'delete' then
    delete from public.ai_conversations where id = target and user_id = actor returning id into result;
  elsif operation = 'clear' then
    delete from public.ai_conversations where user_id = actor;
    result := actor;
  end if;
  return result;
end;
$$;

create function public.begin_tasha(actor uuid, target uuid, request_key uuid, message text, hourly_limit integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  pending mutuals_private.ai_runs%rowtype;
  saved text;
  token uuid := gen_random_uuid();
  history jsonb;
begin
  perform pg_advisory_xact_lock(hashtextextended(actor::text, 381));
  if not mutuals_private.eligible(actor) or not mutuals_private.ai_consent(actor,'tasha_gemini')
    or not exists(select 1 from public.ai_conversations where id = target and user_id = actor) then
    return jsonb_build_object('status','denied');
  end if;
  if message is null or char_length(btrim(message)) not between 1 and 2000 or hourly_limit not between 1 and 120 then
    return jsonb_build_object('status','invalid');
  end if;
  select body into saved from public.ai_messages
    where conversation_id = target and request_id = request_key and role = 'user';
  if found and saved <> message then return jsonb_build_object('status','invalid'); end if;
  select * into pending from mutuals_private.ai_runs where conversation_id = target and request_id = request_key;
  if pending.status = 'completed' then
    return jsonb_build_object('status','completed','body', (select body from public.ai_messages
      where conversation_id = target and request_id = request_key and role = 'assistant'));
  end if;
  update mutuals_private.ai_runs set status = 'failed' where user_id = actor and status = 'running'
    and started_at < clock_timestamp() - interval '2 minutes';
  if exists(select 1 from mutuals_private.ai_runs where user_id = actor and status = 'running') then
    return jsonb_build_object('status','busy');
  end if;
  delete from mutuals_private.ai_usage where user_id = actor and used_at < clock_timestamp() - interval '1 hour';
  if (select count(*) from mutuals_private.ai_usage where user_id = actor) >= hourly_limit then
    return jsonb_build_object('status','limited');
  end if;
  if (select count(*) from public.ai_messages where conversation_id = target and role = 'user') >= 250 and saved is null then
    return jsonb_build_object('status','full');
  end if;
  insert into mutuals_private.ai_usage (user_id) values (actor);
  insert into mutuals_private.ai_runs (user_id, conversation_id, request_id, lease, status)
    values (actor, target, request_key, token, 'running')
    on conflict (conversation_id, request_id) do update set lease = token, status = 'running', started_at = clock_timestamp();
  insert into public.ai_messages (conversation_id, request_id, role, body)
    values (target, request_key, 'user', message) on conflict do nothing;
  update public.ai_conversations set updated_at = clock_timestamp() where id = target;
  select coalesce(jsonb_agg(jsonb_build_object('user', turns.question, 'assistant', turns.answer)
    order by turns.answered_at), '[]'::jsonb) into history
  from (select q.body question, a.body answer, a.created_at answered_at
    from public.ai_messages a join public.ai_messages q using (conversation_id, request_id)
    where a.conversation_id = target and a.role = 'assistant' and q.role = 'user'
    order by a.created_at desc limit 6) turns;
  return jsonb_build_object('status','running','lease',token,'history',history);
end;
$$;

create function public.finish_tasha(actor uuid, target uuid, request_key uuid, token uuid, reply text default null)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(hashtextextended(actor::text, 381));
  update mutuals_private.ai_runs set status = case when reply is null then 'failed' else 'completed' end
    where user_id = actor and conversation_id = target and request_id = request_key and lease = token and status = 'running'
      and mutuals_private.eligible(actor) and mutuals_private.ai_consent(actor,'tasha_gemini');
  if not found then return false; end if;
  if reply is not null then
    insert into public.ai_messages (conversation_id, request_id, role, body) values (target, request_key, 'assistant', reply);
  end if;
  return true;
end;
$$;

revoke all on function public.my_ai_consent(text,boolean), public.manage_tasha(text,uuid,text),
  public.begin_tasha(uuid,uuid,uuid,text,integer), public.finish_tasha(uuid,uuid,uuid,uuid,text)
  from public, anon, authenticated, service_role;
grant execute on function public.my_ai_consent(text,boolean), public.manage_tasha(text,uuid,text) to authenticated;
grant execute on function public.begin_tasha(uuid,uuid,uuid,text,integer), public.finish_tasha(uuid,uuid,uuid,uuid,text) to service_role;
