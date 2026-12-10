alter table public.profiles add column birth_date date;
alter table public.user_preferences add column intention text
  check (intention in ('serious', 'friends_first', 'exploring', 'friendship_only'));

create table public.onboarding_drafts (
  user_id uuid primary key references auth.users (id) on delete cascade,
  answers jsonb not null check (jsonb_typeof(answers) = 'object' and octet_length(answers::text) <= 6000),
  step smallint not null check (step between 1 and 4),
  revision integer not null default 1 check (revision > 0),
  updated_at timestamptz not null default now()
);

create table public.member_settings (
  user_id uuid primary key references auth.users (id) on delete cascade,
  table_alerts boolean not null default true,
  experience_alerts boolean not null default true,
  share_pronouns boolean not null default true,
  share_hometown boolean not null default false,
  updated_at timestamptz not null default now()
);

alter table public.onboarding_drafts enable row level security;
alter table public.member_settings enable row level security;
revoke all on public.onboarding_drafts, public.member_settings from public, anon, authenticated;
grant select on public.onboarding_drafts, public.member_settings to authenticated;
grant insert (user_id, table_alerts, experience_alerts, share_pronouns, share_hometown),
  update (user_id, table_alerts, experience_alerts, share_pronouns, share_hometown) on public.member_settings to authenticated;
create policy read_own_draft on public.onboarding_drafts for select to authenticated using (user_id = (select auth.uid()));
create policy manage_own_settings on public.member_settings to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create trigger member_settings_updated before update on public.member_settings
for each row execute function mutuals_private.touch_updated_at();

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('profile-photos', 'profile-photos', false, 2097152, '{image/jpeg,image/png,image/webp}');

-- This bucket permits one fixed object per account. The application never uses a supplied path.
create policy profile_photo_owner_read on storage.objects for select to authenticated
  using (bucket_id = 'profile-photos' and name = (select auth.uid()::text) || '/profile');
create policy profile_photo_owner_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'profile-photos' and name = (select auth.uid()::text) || '/profile');
create policy profile_photo_owner_update on storage.objects for update to authenticated
  using (bucket_id = 'profile-photos' and name = (select auth.uid()::text) || '/profile')
  with check (bucket_id = 'profile-photos' and name = (select auth.uid()::text) || '/profile');

create function mutuals_private.verified_member(member_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from auth.users u where u.id = member_id and u.email_confirmed_at is not null
      and coalesce(u.banned_until <= statement_timestamp(), true)
  );
$$;
revoke all on function mutuals_private.verified_member(uuid) from public, anon, authenticated;

create or replace function mutuals_private.eligible(member_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select mutuals_private.verified_member(member_id) and exists (
    select 1 from public.profiles p where p.user_id = member_id and p.onboarding_completed_at is not null
    and case when p.birth_date is null then p.age >= 18
      else extract(year from age(timezone('UTC', statement_timestamp())::date, p.birth_date)) >= 18 end
  );
$$;

create function public.save_onboarding_draft(payload jsonb, next_step integer, expected_revision integer)
returns integer language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  next_revision integer;
  completed timestamptz;
begin
  if not mutuals_private.verified_member(actor) then
    raise exception 'Verified email required' using errcode = '42501';
  end if;
  select onboarding_completed_at into completed from public.profiles where user_id = actor for update;
  if not found or completed is not null then
    raise exception 'Onboarding is already closed' using errcode = '22023';
  end if;
  if expected_revision = 0 then
    insert into public.onboarding_drafts (user_id, answers, step) values (actor, payload, next_step)
    on conflict (user_id) do nothing returning revision into next_revision;
  else
    update public.onboarding_drafts set answers = payload, step = next_step, revision = revision + 1,
      updated_at = statement_timestamp() where user_id = actor and revision = expected_revision
    returning revision into next_revision;
  end if;
  return next_revision;
end;
$$;
revoke all on function public.save_onboarding_draft(jsonb, integer, integer) from public, anon, authenticated;
grant execute on function public.save_onboarding_draft(jsonb, integer, integer) to authenticated;

create function public.save_member_profile(
  payload jsonb, completing boolean, expected_revision integer, expected_profile_version timestamptz
)
returns timestamptz language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  current_profile public.profiles;
  current_revision integer;
  dob date;
  years integer;
  path text := actor::text || '/profile';
  intention_value text := payload->>'intention';
  connection_value text := payload->>'connection';
  chosen_interests text[];
  chosen_languages text[];
  chosen_genders text[];
  connection_values public.connection_intent[];
  relationship_values public.relationship_intent[];
  profile_version timestamptz;
begin
  if not mutuals_private.verified_member(actor) then
    raise exception 'Verified email required' using errcode = '42501';
  end if;
  select * into current_profile from public.profiles where user_id = actor for update;
  if not found then raise exception 'Missing profile' using errcode = '22023'; end if;

  if completing then
    if current_profile.onboarding_completed_at is not null then return current_profile.updated_at; end if;
    select revision into current_revision from public.onboarding_drafts where user_id = actor;
    if coalesce(current_revision, 0) is distinct from expected_revision then return null; end if;
    if payload->'guidelines' is distinct from 'true'::jsonb or payload->'privacy' is distinct from 'true'::jsonb then
      raise exception 'Consent required' using errcode = '22023';
    end if;
  else
    if current_profile.onboarding_completed_at is null then
      raise exception 'Onboarding is incomplete' using errcode = '22023';
    end if;
    if current_profile.updated_at is distinct from expected_profile_version then return null; end if;
  end if;

  if coalesce(payload->>'birthDate', '') !~ '^\d{4}-\d{2}-\d{2}$' then
    raise exception 'Date of birth required' using errcode = '22023';
  end if;
  dob := (payload->>'birthDate')::date;
  years := extract(year from age(timezone('UTC', statement_timestamp())::date, dob));
  if years not between 18 and 120 then
    raise exception 'Adult age required' using errcode = '22023';
  end if;
  if not exists (select 1 from storage.objects where bucket_id = 'profile-photos' and name = path) then
    raise exception 'Profile photo required' using errcode = '22023';
  end if;

  if coalesce(payload->>'gender', '') not in ('Woman', 'Man', 'Non-binary', 'Another identity', 'Prefer not to say')
     or nullif(btrim(payload->>'bio'), '') is null
     or payload->>'graduationYear' is null then
    raise exception 'Profile fields required' using errcode = '22023';
  end if;

  select coalesce(array_agg(distinct btrim(value)), '{}') into chosen_interests
  from jsonb_array_elements_text(payload->'interests') as label(value) where btrim(value) <> '';
  select coalesce(array_agg(name), '{}') into chosen_languages from (
    select distinct on (lower(btrim(value))) btrim(value) as name
    from jsonb_array_elements_text(payload->'languages') as label(value) where btrim(value) <> ''
    order by lower(btrim(value)), btrim(value)
  ) as languages;
  select coalesce(array_agg(distinct value), '{}') into chosen_genders
  from jsonb_array_elements_text(payload->'preferredGenders') as label(value);
  if cardinality(chosen_interests) not between 3 and 12 or cardinality(chosen_languages) not between 1 and 8
    or not chosen_genders <@ array['Woman', 'Man', 'Non-binary', 'Another identity', 'Prefer not to say'] then
    raise exception 'Interests, languages, or preferences are invalid' using errcode = '22023';
  end if;
  if coalesce(intention_value, '') not in ('serious', 'friends_first', 'exploring', 'friendship_only')
    or coalesce(connection_value, '') not in ('friends', 'dating', 'both')
    or (intention_value = 'friendship_only' and connection_value <> 'friends')
    or (intention_value = 'friends_first' and connection_value = 'dating')
    or (intention_value = 'serious' and connection_value = 'friends') then
    raise exception 'Connection intention is invalid' using errcode = '22023';
  end if;

  connection_values := case connection_value
    when 'friends' then array['friendship']::public.connection_intent[]
    when 'dating' then array['dating']::public.connection_intent[]
    else array['friendship', 'dating']::public.connection_intent[] end;
  relationship_values := case
    when connection_value = 'friends' then '{}'::public.relationship_intent[]
    when intention_value = 'serious' then array['long_term']::public.relationship_intent[]
    when intention_value = 'friends_first' then array['long_term', 'open_to_explore']::public.relationship_intent[]
    else array['long_term', 'short_term', 'open_to_explore']::public.relationship_intent[] end;

  update public.profiles set display_name = btrim(payload->>'name'), birth_date = dob, age = years,
    gender = payload->>'gender', pronouns = nullif(btrim(payload->>'pronouns'), ''), biography = btrim(payload->>'bio'),
    current_city = btrim(payload->>'city'), hometown = btrim(payload->>'hometown'), college = btrim(payload->>'college'),
    graduation_year = (payload->>'graduationYear')::smallint, professional_domain = btrim(payload->>'domain'),
    photo_path = path, onboarding_completed_at = coalesce(current_profile.onboarding_completed_at, statement_timestamp())
  where user_id = actor returning updated_at into profile_version;

  insert into public.user_preferences (user_id, intention, connection_intents, relationship_intents,
    preferred_genders, minimum_age, maximum_age)
  values (actor, intention_value, connection_values, relationship_values, chosen_genders,
    (payload->>'minimumAge')::smallint, (payload->>'maximumAge')::smallint)
  on conflict (user_id) do update set intention = excluded.intention, connection_intents = excluded.connection_intents,
    relationship_intents = excluded.relationship_intents, preferred_genders = excluded.preferred_genders,
    minimum_age = excluded.minimum_age, maximum_age = excluded.maximum_age;

  delete from public.user_interests where user_id = actor;
  insert into public.user_interests (user_id, interest) select actor, item from unnest(chosen_interests) as label(item);
  delete from public.user_languages where user_id = actor;
  insert into public.user_languages (user_id, language) select actor, item from unnest(chosen_languages) as label(item);

  if completing then
    insert into public.consent_records (user_id, purpose, policy_version, granted)
    values (actor, 'terms', '2026-12-10', true), (actor, 'privacy', '2026-12-10', true);
    delete from public.onboarding_drafts where user_id = actor;
  end if;
  return profile_version;
end;
$$;
revoke all on function public.save_member_profile(jsonb, boolean, integer, timestamptz) from public, anon, authenticated;
grant execute on function public.save_member_profile(jsonb, boolean, integer, timestamptz) to authenticated;

create function public.next_table_cycle() returns table (cycle_start date, starts_at timestamptz)
language sql stable set search_path = '' as $$
  with local_now as (select timezone('Asia/Kolkata', statement_timestamp()) as instant),
  next_start as (
    select date_trunc('week', instant) + interval '19 hours'
      + case when instant >= date_trunc('week', instant) + interval '19 hours'
        then interval '7 days' else interval '0 days' end as local_start
    from local_now
  )
  select local_start::date, local_start at time zone 'Asia/Kolkata' from next_start;
$$;
revoke all on function public.next_table_cycle() from public, anon, authenticated;
grant execute on function public.next_table_cycle() to authenticated;

create function public.join_weekly_queue() returns date
language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  target_cycle date;
begin
  perform 1 from public.profiles where user_id = actor for update;
  if not found or not mutuals_private.eligible(actor) then
    raise exception 'Complete adult onboarding before joining' using errcode = '42501';
  end if;
  select cycle_start into target_cycle from public.next_table_cycle();
  insert into public.table_queue (user_id, cycle_start, market)
  select actor, target_cycle, lower(btrim(current_city)) from public.profiles where user_id = actor
  on conflict (user_id, cycle_start) do update set market = excluded.market;
  return target_cycle;
end;
$$;
revoke all on function public.join_weekly_queue() from public, anon, authenticated;
grant execute on function public.join_weekly_queue() to authenticated;

create function public.my_connections() returns table (id uuid, display_name text, connected_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select m.id, coalesce(p.display_name, 'Mutuals member'), m.created_at from public.mutual_matches m
  join public.profiles p on p.user_id = case when m.first_user_id = (select auth.uid()) then m.second_user_id else m.first_user_id end
  where (select auth.uid()) in (m.first_user_id, m.second_user_id) and mutuals_private.can_access_match(m.id)
  order by m.created_at desc limit 30;
$$;
revoke all on function public.my_connections() from public, anon, authenticated;
grant execute on function public.my_connections() to authenticated;

create function public.my_blocked_members() returns table (id uuid, display_name text)
language sql stable security definer set search_path = '' as $$
  select b.id, coalesce(p.display_name, 'Mutuals member') from public.blocked_users b
  left join public.profiles p on p.user_id = b.blocked_id where b.blocker_id = (select auth.uid())
  order by b.created_at desc;
$$;
revoke all on function public.my_blocked_members() from public, anon, authenticated;
grant execute on function public.my_blocked_members() to authenticated;

create function public.my_table_people(target_table uuid)
returns table (display_name text, pronouns text, hometown text, seat smallint)
language sql stable security definer set search_path = '' as $$
  select coalesce(p.display_name, 'Mutuals member'),
    case when coalesce(s.share_pronouns, true) then p.pronouns end,
    case when coalesce(s.share_hometown, false) then p.hometown end, m.seat
  from public.table_members m join public.profiles p on p.user_id = m.user_id
  left join public.member_settings s on s.user_id = m.user_id
  where m.table_id = target_table and m.user_id <> (select auth.uid())
    and mutuals_private.is_table_member(target_table) and mutuals_private.eligible(m.user_id)
    and not mutuals_private.is_blocked((select auth.uid()), m.user_id)
  order by m.seat;
$$;
revoke all on function public.my_table_people(uuid) from public, anon, authenticated;
grant execute on function public.my_table_people(uuid) to authenticated;
