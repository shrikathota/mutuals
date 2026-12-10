create sequence mutuals_private.table_host_name_number;

create table mutuals_private.table_host_plans (
  table_id uuid primary key references public.tables (id) on delete cascade,
  lease uuid,
  claimed_at timestamptz not null default now(),
  source text check (source in ('gemini', 'fallback')),
  plan jsonb check (jsonb_typeof(plan) = 'object' and octet_length(plan::text) <= 4096),
  title text unique,
  prepared_at timestamptz
);
revoke all on mutuals_private.table_host_plans from public, anon, authenticated, service_role;

create function public.claim_table_host(target_table uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare claimed uuid;
begin
  if not exists (select 1 from public.tables t where t.id = target_table
      and mutuals_private.live_table_day(t) is not null) then return null; end if;
  insert into mutuals_private.table_host_plans (table_id, lease) values (target_table, gen_random_uuid())
  on conflict (table_id) do update set lease = gen_random_uuid(), claimed_at = clock_timestamp()
    where table_host_plans.prepared_at is null and table_host_plans.claimed_at < clock_timestamp() - interval '45 seconds'
  returning lease into claimed;
  return claimed;
end;
$$;
revoke all on function public.claim_table_host(uuid) from public, anon, authenticated, service_role;
grant execute on function public.claim_table_host(uuid) to service_role;

create function public.table_host_inputs(target_table uuid)
returns table (kind text, label text, member_count integer)
language sql stable security definer set search_path = '' as $$
  with eligible as (
    select m.user_id from public.table_members m join public.member_settings s on s.user_id = m.user_id
    where m.table_id = target_table and m.left_at is null and s.share_table_overlaps and s.share_host_context
      and mutuals_private.eligible(m.user_id)
  ), labels as (
    select e.user_id, 'activity'::text kind, i.interest label
      from eligible e join public.user_interests i on i.user_id = e.user_id
    union all select e.user_id, 'language'::text, l.language
      from eligible e join public.user_languages l on l.user_id = e.user_id
  )
  select labels.kind, min(labels.label), count(distinct user_id)::integer
    from labels group by labels.kind, lower(btrim(labels.label))
    having count(distinct user_id) >= 2
    order by count(distinct user_id) desc, min(labels.label), labels.kind limit 16;
$$;
revoke all on function public.table_host_inputs(uuid) from public, anon, authenticated, service_role;
grant execute on function public.table_host_inputs(uuid) to service_role;

create function public.finish_table_host(target_table uuid, claim uuid, host_source text, host_plan jsonb,
  title_base text, welcome_line text, activity_prompts text[], poll_question text default null,
  poll_options text[] default null) returns boolean
language plpgsql security definer set search_path = '' as $$
declare generated_title text;
begin
  perform 1 from mutuals_private.table_host_plans h
    where h.table_id = target_table and h.lease = claim and h.prepared_at is null for update;
  if not found then return false; end if;
  if char_length(btrim(title_base)) not between 1 and 50 then return false; end if;
  generated_title := btrim(title_base) || ' · ' || nextval('mutuals_private.table_host_name_number'::regclass);
  update mutuals_private.table_host_plans set source = host_source, plan = host_plan, title = generated_title,
    prepared_at = clock_timestamp(), lease = null where table_id = target_table;
  update public.tables set name = generated_title where id = target_table;
  insert into public.table_prompts (table_id, day, body)
    select target_table, ordinal::smallint, prompt from unnest(activity_prompts) with ordinality as activity(prompt, ordinal)
    on conflict (table_id, day) do nothing;
  insert into public.table_messages (table_id, body, kind, event_key)
    values (target_table, welcome_line, 'host', 'host-welcome')
    on conflict (table_id, event_key) where event_key is not null do nothing;
  if poll_question is not null and poll_options is not null then
    insert into public.table_polls (table_id, day, question, options)
    values (target_table, 4, poll_question, poll_options) on conflict (table_id, day) do nothing;
  end if;
  return true;
end;
$$;
revoke all on function public.finish_table_host(uuid, uuid, text, jsonb, text, text, text[], text, text[]) from public, anon, authenticated, service_role;
grant execute on function public.finish_table_host(uuid, uuid, text, jsonb, text, text, text[], text, text[]) to service_role;

create function public.read_table_host(target_table uuid)
returns table (title text, source text, plan jsonb)
language sql stable security definer set search_path = '' as $$
  select h.title, h.source, h.plan from mutuals_private.table_host_plans h
    where h.table_id = target_table and h.prepared_at is not null and mutuals_private.is_table_member(target_table);
$$;
revoke all on function public.read_table_host(uuid) from public, anon, authenticated, service_role;
grant execute on function public.read_table_host(uuid) to authenticated;
