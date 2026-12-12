-- Event hosting with admin-reviewed host verification.
-- Account types: individuals use Mutuals as members and may apply to host; organisations
-- (clubs and brands) can only host. Only approved hosts can publish events. Mutuals takes a
-- platform fee on tickets actually sold; the rate lives in application config (src/lib/hosting/fees.ts).

-- 1. Account types --------------------------------------------------------------------------------
create type public.account_type as enum ('individual', 'organisation');
alter table public.profiles add column account_type public.account_type not null default 'individual';

-- Keep this list in sync with freeEmailDomains in src/lib/validation/hosting.ts.
create function mutuals_private.is_free_email_domain(candidate text) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(
    lower(split_part(candidate, '@', 2)) = any (array[
      'gmail.com','googlemail.com','yahoo.com','yahoo.co.in','yahoo.in','ymail.com','rocketmail.com',
      'outlook.com','outlook.in','hotmail.com','hotmail.co.in','live.com','live.in','msn.com',
      'icloud.com','me.com','mac.com','proton.me','protonmail.com','pm.me','aol.com','gmx.com','gmx.net',
      'mail.com','zoho.com','zohomail.in','yandex.com','rediffmail.com','tutanota.com','tuta.io','fastmail.com'])
    or lower(split_part(candidate, '@', 2)) ~ '^(gmail|googlemail|yahoo|ymail|hotmail|outlook|live|icloud|proton|protonmail|aol|gmx|yandex|rediffmail)\.',
    true);
$$;
revoke all on function mutuals_private.is_free_email_domain(text) from public, anon, authenticated, service_role;

-- The account type is chosen at sign-up (user metadata) and fixed afterwards: profiles grants no
-- update on account_type. Organisation sign-ups must use a work email; Supabase Auth still requires
-- email confirmation before the account counts as verified.
create or replace function mutuals_private.create_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  kind public.account_type := case when new.raw_user_meta_data ->> 'account_type' = 'organisation'
    then 'organisation' else 'individual' end;
begin
  if kind = 'organisation' and mutuals_private.is_free_email_domain(new.email) then
    raise exception 'Organisation accounts require an official work email address' using errcode = '22023';
  end if;
  insert into public.profiles (user_id, account_type) values (new.id, kind) on conflict (user_id) do nothing;
  return new;
end;
$$;

-- Organisations can only host: they are never eligible for Tables, bookings, picks or chat.
create or replace function mutuals_private.eligible(member_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select mutuals_private.verified_member(member_id) and exists (
    select 1 from public.profiles p where p.user_id = member_id and p.onboarding_completed_at is not null
    and p.account_type = 'individual'
    and case when p.birth_date is null then p.age >= 18
      else extract(year from age(timezone('UTC', statement_timestamp())::date, p.birth_date)) >= 18 end
  );
$$;

-- 2. Host verification ----------------------------------------------------------------------------
create table public.host_applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  host_kind public.account_type not null,
  display_name text not null check (char_length(btrim(display_name)) between 2 and 120),
  city text not null check (char_length(btrim(city)) between 1 and 100),
  about text check (char_length(about) <= 1000),
  social_link text check (social_link is null or (char_length(social_link) <= 300 and social_link ~ '^https://[^[:space:]]+$')),
  proof_links text[] not null default '{}'
    check (cardinality(proof_links) <= 3 and array_position(proof_links, null) is null),
  proof_paths text[] not null default '{}'
    check (cardinality(proof_paths) <= 3 and array_position(proof_paths, null) is null),
  address_line text check (address_line is null or char_length(btrim(address_line)) between 5 and 300),
  address_locality text check (address_locality is null or char_length(btrim(address_locality)) between 2 and 120),
  postal_code text check (postal_code is null or postal_code ~ '^[1-9][0-9]{5}$'),
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  review_note text check (char_length(review_note) <= 1000),
  reviewed_by uuid references auth.users (id) on delete set null,
  reviewed_at timestamptz,
  submitted_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (cardinality(proof_links) + cardinality(proof_paths) <= 3),
  check (host_kind <> 'organisation' or (social_link is not null and cardinality(proof_links) + cardinality(proof_paths) >= 1)),
  check (host_kind <> 'individual' or (address_line is not null and address_locality is not null and postal_code is not null)),
  check (status <> 'rejected' or review_note is not null)
);
create index host_applications_queue_idx on public.host_applications (status, submitted_at);

alter table public.host_applications enable row level security;
revoke all on public.host_applications from public, anon, authenticated, service_role;
grant select on public.host_applications to authenticated;
grant select, insert, update, delete on public.host_applications to service_role;
-- Writes go through submit_host_application (owner) and review_host_application (admin).
create policy host_application_owner_read on public.host_applications for select to authenticated
  using (user_id = (select auth.uid()));
create policy host_application_admin_read on public.host_applications for select to authenticated
  using ((select mutuals_private.is_admin()));

create function mutuals_private.is_verified_host(member_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select mutuals_private.verified_member(member_id) and exists (
    select 1 from public.host_applications h
    join public.profiles p on p.user_id = h.user_id
    join auth.users u on u.id = h.user_id
    where h.user_id = member_id and h.status = 'approved' and h.host_kind = p.account_type
      and ((h.host_kind = 'individual' and mutuals_private.eligible(member_id))
        or (h.host_kind = 'organisation' and not mutuals_private.is_free_email_domain(u.email)))
  );
$$;
revoke all on function mutuals_private.is_verified_host(uuid) from public, anon, authenticated, service_role;

create function mutuals_private.current_user_is_verified_host() returns boolean
language sql stable security definer set search_path = '' as $$
  select mutuals_private.is_verified_host((select auth.uid()));
$$;
revoke all on function mutuals_private.current_user_is_verified_host() from public, anon, authenticated, service_role;
grant execute on function mutuals_private.current_user_is_verified_host() to authenticated;

-- Private bucket for past-event screenshots. One folder per applicant; the admin can read all.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('host-proofs', 'host-proofs', false, 2097152, '{image/jpeg,image/png,image/webp}')
on conflict (id) do nothing;
create policy host_proof_owner_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'host-proofs' and name like (select auth.uid())::text || '/%'
    and (select mutuals_private.has_verified_account()));
create policy host_proof_owner_admin_read on storage.objects for select to authenticated
  using (bucket_id = 'host-proofs' and (
    (name like (select auth.uid())::text || '/%' and (select mutuals_private.has_verified_account()))
    or (select mutuals_private.is_admin())));

create function public.submit_host_application(host_name text, host_city text, host_about text, host_social_link text,
  host_proof_links text[], host_proof_paths text[], host_address_line text, host_address_locality text, host_postal_code text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  kind public.account_type;
  path text;
  result uuid;
begin
  if not mutuals_private.verified_member(actor) then return null; end if;
  -- Serialize submissions per account.
  select p.account_type into kind from public.profiles p where p.user_id = actor for update;
  if not found then return null; end if;
  if kind = 'individual' and not mutuals_private.eligible(actor) then return null; end if;
  if kind = 'organisation' and mutuals_private.is_free_email_domain((select u.email from auth.users u where u.id = actor)) then
    return null;
  end if;
  host_proof_links := coalesce(host_proof_links, '{}');
  host_proof_paths := coalesce(host_proof_paths, '{}');
  if exists (select 1 from unnest(host_proof_links) l where l is null or char_length(l) > 300 or l !~ '^https://[^[:space:]]+$') then
    return null;
  end if;
  foreach path in array host_proof_paths loop
    if path is null or path !~ ('^' || actor::text || '/[0-9a-f-]{36}\.(jpg|png|webp)$')
      or not exists (select 1 from storage.objects o where o.bucket_id = 'host-proofs' and o.name = path) then
      return null;
    end if;
  end loop;
  begin
    insert into public.host_applications as h (user_id, host_kind, display_name, city, about, social_link, proof_links,
      proof_paths, address_line, address_locality, postal_code)
    values (actor, kind, btrim(host_name), btrim(host_city), nullif(btrim(host_about), ''), nullif(btrim(host_social_link), ''),
      host_proof_links, host_proof_paths,
      case when kind = 'individual' then nullif(btrim(host_address_line), '') end,
      case when kind = 'individual' then nullif(btrim(host_address_locality), '') end,
      case when kind = 'individual' then nullif(btrim(host_postal_code), '') end)
    on conflict (user_id) do update set display_name = excluded.display_name, city = excluded.city, about = excluded.about,
      social_link = excluded.social_link, proof_links = excluded.proof_links, proof_paths = excluded.proof_paths,
      address_line = excluded.address_line, address_locality = excluded.address_locality, postal_code = excluded.postal_code,
      status = 'pending', review_note = null, reviewed_by = null, reviewed_at = null,
      submitted_at = clock_timestamp(), updated_at = clock_timestamp()
      where h.status <> 'approved'
    returning h.id into result;
  exception when check_violation or not_null_violation then
    return null;
  end;
  return result;
end;
$$;
revoke all on function public.submit_host_application(text, text, text, text, text[], text[], text, text, text)
  from public, anon, authenticated, service_role;
grant execute on function public.submit_host_application(text, text, text, text, text[], text[], text, text, text) to authenticated;

create function public.admin_host_applications(status_filter text, page_offset integer default 0)
returns table (id uuid, host_kind text, display_name text, email text, city text, about text, social_link text,
  proof_links text[], proof_paths text[], address_line text, address_locality text, postal_code text, status text,
  review_note text, submitted_at timestamptz, reviewed_at timestamptz, updated_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not mutuals_private.is_admin() then raise exception 'Administration access required' using errcode = '42501'; end if;
  return query
    select h.id, h.host_kind::text, h.display_name, u.email::text, h.city, h.about, h.social_link, h.proof_links,
      h.proof_paths, h.address_line, h.address_locality, h.postal_code, h.status, h.review_note, h.submitted_at,
      h.reviewed_at, h.updated_at
    from public.host_applications h join auth.users u on u.id = h.user_id
    where status_filter = 'all' or h.status = status_filter
    order by h.submitted_at, h.id limit 26 offset greatest(0, least(page_offset, 100000));
end;
$$;
revoke all on function public.admin_host_applications(text, integer) from public, anon, authenticated, service_role;
grant execute on function public.admin_host_applications(text, integer) to authenticated;

alter table public.notifications drop constraint notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind in
  ('table_assigned', 'day_prompt', 'picks_open', 'mutual_match', 'booking_confirmed', 'invite_accepted', 'host_review'));

create function public.review_host_application(target_application uuid, expected_updated_at timestamptz,
  approve boolean, note text)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  applicant uuid;
begin
  if not mutuals_private.is_admin() then raise exception 'Administration access required' using errcode = '42501'; end if;
  if approve is null or coalesce(char_length(note), 0) > 1000
    or (not approve and (note is null or note !~ '[^[:space:]]')) then return false; end if;
  update public.host_applications h set status = case when approve then 'approved' else 'rejected' end,
    review_note = nullif(btrim(note), ''), reviewed_by = auth.uid(), reviewed_at = clock_timestamp(),
    updated_at = clock_timestamp()
  where h.id = target_application and h.updated_at = expected_updated_at
  returning h.user_id into applicant;
  if not found then return false; end if;
  insert into public.notifications (user_id, kind, body) values (applicant, 'host_review', case when approve
    then 'Your host verification was approved. You can now create events.'
    else left('Your host verification was not approved: ' || btrim(note), 500) end);
  return true;
end;
$$;
revoke all on function public.review_host_application(uuid, timestamptz, boolean, text) from public, anon, authenticated, service_role;
grant execute on function public.review_host_application(uuid, timestamptz, boolean, text) to authenticated;

-- 3. Hosted events --------------------------------------------------------------------------------
alter table public.experiences
  add column host_id uuid references auth.users (id) on delete set null,
  add column address text check (address is null or char_length(btrim(address)) between 5 and 300),
  add column request_key uuid,
  add constraint experiences_host_request_unique unique (host_id, request_key),
  add constraint experiences_capacity_limit check (capacity <= 1000);
create index experiences_host_idx on public.experiences (host_id, starts_at desc) where host_id is not null;

-- Hosts set their own ticket price (₹49 to ₹5,000). Mutuals mixers stay within this range.
alter table public.experiences drop constraint experiences_price_paise_check;
alter table public.experiences add constraint experiences_price_paise_check check (price_paise between 4900 and 500000);
alter table public.bookings drop constraint bookings_price_paise_check;
alter table public.bookings add constraint bookings_price_paise_check check (price_paise between 4900 and 500000);
alter table public.experiences drop constraint experiences_category_check;
alter table public.experiences add constraint experiences_category_check check (category in
  ('coffee','board_games','badminton','pottery','books','walks','tech','language_roots',
   'running','fitness','food','music','arts','community'));

-- Server-owned fields of a hosted event: the public host name comes from the approved application,
-- and events created inside an isolated demo workspace stay marked as demo data.
create function mutuals_private.prepare_hosted_experience() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  approved_name text;
begin
  if new.host_id is not null and not new.is_demo then
    select h.display_name into approved_name from public.host_applications h
      where h.user_id = new.host_id and h.status = 'approved';
    if approved_name is null then
      raise exception 'Only verified hosts can create events' using errcode = '42501';
    end if;
    new.host_name := approved_name;
    new.is_demo := exists (select 1 from mutuals_private.demo_workspace);
  end if;
  return new;
end;
$$;
revoke all on function mutuals_private.prepare_hosted_experience() from public, anon, authenticated, service_role;
create trigger experiences_prepare_host before insert on public.experiences
for each row execute function mutuals_private.prepare_hosted_experience();

grant insert (title, description, city, venue, address, starts_at, capacity, price_paise, category, host_id,
  request_key, is_published) on public.experiences to authenticated;
create policy experiences_verified_host_insert on public.experiences for insert to authenticated
  with check (host_id = (select auth.uid()) and (select mutuals_private.current_user_is_verified_host())
    and starts_at > statement_timestamp() + interval '1 hour' and starts_at < statement_timestamp() + interval '1 year');
create policy experiences_host_read on public.experiences for select to authenticated
  using (host_id = (select auth.uid()));

-- Feed: hosted events show only while their host stays approved.
drop function public.experience_catalog(uuid, text, text, integer);
create function public.experience_catalog(target_id uuid default null, city_filter text default null,
  category_filter text default null, max_price integer default null)
returns table (id uuid, title text, description text, city text, venue text, starts_at timestamptz,
  price_paise integer, capacity integer, available_slots integer, category text, host_name text,
  cancellation_policy text, safety_information text, is_demo boolean, is_upcoming boolean,
  address text, host_kind text)
language sql stable security definer set search_path = '' as $$
  select e.id, e.title, e.description, e.city, e.venue, e.starts_at, e.price_paise, e.capacity,
    greatest(0, e.capacity - (select count(*)::integer from public.bookings b
      where b.experience_id = e.id and b.status in ('pending','simulated_confirmed'))),
    e.category, e.host_name, e.cancellation_policy, e.safety_information, e.is_demo, e.starts_at > statement_timestamp(),
    e.address, h.host_kind::text
  from public.experiences e
  left join public.host_applications h on h.user_id = e.host_id and h.status = 'approved'
  where mutuals_private.eligible(auth.uid()) and e.is_published
    and (e.host_id is null or h.id is not null)
    and (target_id is null and e.starts_at > statement_timestamp() or e.id = target_id)
    and (city_filter is null or lower(e.city) = lower(city_filter))
    and (category_filter is null or e.category = category_filter)
    and (max_price is null or e.price_paise <= max_price)
  order by e.starts_at, e.id;
$$;
revoke all on function public.experience_catalog(uuid, text, text, integer) from public, anon, authenticated, service_role;
grant execute on function public.experience_catalog(uuid, text, text, integer) to authenticated;

create function public.my_hosted_events()
returns table (id uuid, title text, category text, city text, venue text, address text, starts_at timestamptz,
  capacity integer, price_paise integer, is_published boolean, is_demo boolean, tickets_sold integer, gross_paise integer)
language sql stable security definer set search_path = '' as $$
  select e.id, e.title, e.category, e.city, e.venue, e.address, e.starts_at, e.capacity, e.price_paise,
    e.is_published, e.is_demo,
    (select count(*)::integer from public.bookings b where b.experience_id = e.id and b.status = 'simulated_confirmed'),
    (select coalesce(sum(b.price_paise), 0)::integer from public.bookings b
      where b.experience_id = e.id and b.status = 'simulated_confirmed')
  from public.experiences e
  where e.host_id = auth.uid() and mutuals_private.verified_member(auth.uid())
  order by e.starts_at desc, e.id limit 200;
$$;
revoke all on function public.my_hosted_events() from public, anon, authenticated, service_role;
grant execute on function public.my_hosted_events() to authenticated;

-- Hosts see each attendee's first name and booking status, nothing else.
create function public.hosted_event_attendees(target_experience uuid)
returns table (booking_id uuid, first_name text, status public.booking_status, confirmed_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select b.id, coalesce(nullif(split_part(btrim(p.display_name), ' ', 1), ''), 'Member'), b.status, b.confirmed_at
  from public.bookings b
  join public.experiences e on e.id = b.experience_id
  left join public.profiles p on p.user_id = b.user_id
  where e.id = target_experience and e.host_id = auth.uid() and mutuals_private.verified_member(auth.uid())
    and b.status in ('simulated_confirmed', 'cancelled')
  order by b.confirmed_at nulls last, b.id limit 1000;
$$;
revoke all on function public.hosted_event_attendees(uuid) from public, anon, authenticated, service_role;
grant execute on function public.hosted_event_attendees(uuid) to authenticated;

-- 4. Business metrics: host-fee model -------------------------------------------------------------
create or replace function public.admin_business_metrics() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not mutuals_private.is_admin() then
    raise exception 'Administration access required' using errcode = '42501';
  end if;
  return (
    with bounds as (
      select date_trunc('week', timezone('Asia/Kolkata', statement_timestamp())) as week_start,
        statement_timestamp() - interval '7 days' as active_since,
        case when statement_timestamp() between c.opens_at and c.allocation_ends_at
          then c.cycle_start else n.cycle_start end as queue_cycle
      from public.current_table_cycle() c cross join public.next_table_cycle() n
    ), engagement_events as (
      select table_id, sender_id as user_id, created_at from public.table_messages where kind = 'member'
      union all select table_id, voter_id, created_at from public.poll_votes
      union all select table_id, user_id, created_at from mutuals_private.table_activity_marks
    ), participants as (
      select distinct table_id, user_id from engagement_events
    ), weekly_active as (
      select user_id from engagement_events, bounds where created_at >= active_since
      union select user_id from public.table_queue, bounds where created_at >= active_since
      union select user_id from public.profiles, bounds where onboarding_completed_at >= active_since
      union select user_id from public.bookings, bounds where confirmed_at >= active_since
      union select user_id from public.extra_table_passes, bounds where created_at >= active_since and is_simulated_purchase
    ), city_queue as (
      select initcap(q.market) as name, count(*) as value
      from bounds b cross join lateral mutuals_private.queue_candidates(b.queue_cycle) q
      group by q.market
    ), acquisition as (
      select to_char(d, 'DD Mon') as name,
        (select count(*) from auth.users u where u.created_at >= d at time zone 'Asia/Kolkata'
          and u.created_at < (d + interval '7 days') at time zone 'Asia/Kolkata') as value, d
      from bounds cross join lateral generate_series(week_start - interval '49 days', week_start, interval '7 days') d
    ), member_stages as (
      select u.id, p.onboarding_completed_at is not null as completed,
        exists (select 1 from public.table_queue q where q.user_id = u.id) as queued,
        exists (select 1 from public.table_members m where m.user_id = u.id) as seated,
        exists (select 1 from participants e where e.user_id = u.id) as participated
      from auth.users u left join public.profiles p on p.user_id = u.id
      where coalesce(p.account_type, 'individual') = 'individual'
    ), stages as (
      select count(*) as accounts, count(*) filter (where completed) as completed,
        count(*) filter (where completed and (queued or seated)) as opted_in,
        count(*) filter (where completed and seated) as seated,
        count(*) filter (where completed and seated and participated) as engaged from member_stages
    ), confirmed as (
      select b.price_paise, e.host_id is not null as hosted from public.bookings b
      join public.experiences e on e.id = b.experience_id where b.status = 'simulated_confirmed'
    )
    select jsonb_build_object(
      'demo', exists (select 1 from mutuals_private.demo_workspace),
      'registered', s.accounts, 'completed', s.completed, 'weeklyActive', (select count(*) from weekly_active),
      'queueCycle', (select queue_cycle from bounds),
      'queueSize', (select coalesce(sum(value), 0) from city_queue),
      'cities', coalesce((select jsonb_agg(jsonb_build_object('name', name, 'value', value) order by value desc, name) from city_queue), '[]'),
      'acquisition', (select jsonb_agg(jsonb_build_object('name', name, 'value', value) order by d) from acquisition),
      'tables', (select count(*) from public.tables),
      'seats', (select count(*) from public.table_members),
      'participated', (select count(*) from participants),
      'messages', (select count(*) from public.table_messages where kind = 'member'),
      'matches', (select count(*) from public.mutual_matches),
      'bookings', (select count(*) from confirmed),
      'bookingPaise', (select coalesce(sum(price_paise), 0) from confirmed),
      'hostedBookings', (select count(*) from confirmed where hosted),
      'hostedBookingPaise', (select coalesce(sum(price_paise), 0) from confirmed where hosted),
      'passes', (select count(*) from public.extra_table_passes where is_simulated_purchase),
      'verifiedHosts', (select count(*) from public.host_applications where status = 'approved'),
      'pendingHosts', (select count(*) from public.host_applications where status = 'pending'),
      'hostedEvents', (select count(*) from public.experiences where host_id is not null and is_published),
      'funnel', jsonb_build_array(
        jsonb_build_object('name','Registered','value',s.accounts),
        jsonb_build_object('name','Profile complete','value',s.completed),
        jsonb_build_object('name','Opted in or seated','value',s.opted_in),
        jsonb_build_object('name','Seated','value',s.seated),
        jsonb_build_object('name','Participated','value',s.engaged))
    ) from stages s
  );
end;
$$;

-- 5. Demo hosts -----------------------------------------------------------------------------------
-- Two reserved synthetic host identities own the fictional catalog in an isolated demo workspace.
create or replace function mutuals_private.demo_email(candidate text) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(candidate ~ '^seat([1-9]|1[0-4])@mutuals-demo\.example$'
    or candidate in ('admin@mutuals-demo.example', 'host-club@mutuals-demo.example', 'host-individual@mutuals-demo.example'), false);
$$;

create function mutuals_private.install_demo_hosts() returns integer
language plpgsql security definer set search_path = '' as $$
declare
  club uuid;
  person uuid;
  club_name constant text := 'Weekend Wanderers Collective (demo club)';
  person_name constant text := 'Asha R. (demo host)';
  affected integer := 0;
  moved integer;
begin
  if not mutuals_private.demo_workspace_ready() then return 0; end if;
  select u.id into club from auth.users u where u.email = 'host-club@mutuals-demo.example' and u.email_confirmed_at is not null;
  select u.id into person from auth.users u where u.email = 'host-individual@mutuals-demo.example' and u.email_confirmed_at is not null;
  update public.experiences set address = venue || ', ' || city || ' (fictional address)' where is_demo and address is null;
  if club is not null then
    update public.profiles set account_type = 'organisation' where user_id = club;
    insert into public.host_applications (user_id, host_kind, display_name, city, about, social_link, proof_links,
      status, review_note, reviewed_at)
    values (club, 'organisation', club_name, 'Chennai', 'A fictional community club used for the evaluator demo.',
      'https://www.instagram.com/mutuals_demo_club', array['https://example.com/mutuals-demo-club-recap'],
      'approved', 'Synthetic demo host.', statement_timestamp())
    on conflict (user_id) do nothing;
    update public.experiences set host_id = club, host_name = club_name
      where is_demo and host_id is null and fixture_key in ('games-chn','badminton-hyd','walks-chn','tech-hyd');
    get diagnostics moved = row_count;
    affected := affected + moved;
  end if;
  if person is not null then
    update public.profiles set display_name = 'Asha R.', age = 29,
      birth_date = make_date(extract(year from current_date)::int - 29, 1, 1), gender = 'Prefer not to say',
      current_city = 'Bengaluru', hometown = 'Mysuru', graduation_year = 2020, college = 'Fictional Sample College',
      professional_domain = 'Design', biography = 'Fictional Mutuals demo host.', photo_path = 'synthetic/initials',
      onboarding_completed_at = statement_timestamp()
    where user_id = person and onboarding_completed_at is null;
    insert into public.user_preferences (user_id, connection_intents, intention)
      values (person, array['friendship']::public.connection_intent[], 'friendship_only') on conflict do nothing;
    insert into public.host_applications (user_id, host_kind, display_name, city, about, address_line, address_locality,
      postal_code, status, review_note, reviewed_at)
    values (person, 'individual', person_name, 'Bengaluru', 'A fictional individual host used for the evaluator demo.',
      '12 Fictional Sample Street', 'Indiranagar', '560038', 'approved', 'Synthetic demo host.', statement_timestamp())
    on conflict (user_id) do nothing;
    update public.experiences set host_id = person, host_name = person_name
      where is_demo and host_id is null and fixture_key in ('coffee-blr','pottery-pnq','books-blr','roots-pnq');
    get diagnostics moved = row_count;
    affected := affected + moved;
  end if;
  return affected;
end;
$$;
revoke all on function mutuals_private.install_demo_hosts() from public, anon, authenticated, service_role;

create or replace function public.seed_demo_experiences() returns integer
language plpgsql security definer set search_path = '' as $$
declare affected integer;
begin
  if not mutuals_private.demo_workspace_ready() then return 0; end if;
  insert into public.experiences (fixture_key, title, description, city, venue, starts_at, capacity, price_paise,
    category, host_name, safety_information, is_demo, is_published)
  select fixture.key, fixture.title, fixture.description, fixture.city, fixture.venue,
    (timezone('Asia/Kolkata', statement_timestamp())::date + fixture.days + fixture.hour * interval '1 hour')
      at time zone 'Asia/Kolkata',
    fixture.capacity, fixture.price, fixture.category, 'Fictional Mutuals demo host',
    'This venue and event are fictional. For real meetups, choose public venues and tell someone you trust about your plans.',
    true, true
  from (values
    ('coffee-blr','Filter Coffee & First Hellos','A slow morning with filter coffee and conversation cards.','Bengaluru','Sample Courtyard Café',7,11,8,19900,'coffee'),
    ('games-chn','The Friendly Game Night','Small teams, easy rules and a rotating board game table.','Chennai','Demo River Room',8,18,12,24900,'board_games'),
    ('badminton-hyd','Sunday Shuttle Club','Casual doubles for all skill levels and shared warm-ups.','Hyderabad','Sample Shuttle Hall',9,9,12,19900,'badminton'),
    ('pottery-pnq','Clay & Conversation','A relaxed introduction to hand-building small clay pieces.','Pune','Fictional Kiln Studio',10,15,10,29900,'pottery'),
    ('books-blr','One More Chapter','Bring a short passage you love for a low-pressure book discussion.','Bengaluru','Demo Reading Nook',11,17,10,19900,'books'),
    ('walks-chn','The Weekend Wandering Club','An easy-paced group stroll with time for conversation.','Chennai','Sample Garden Gate',12,8,12,19900,'walks'),
    ('tech-hyd','After the Standup','A small-group community mixer around side projects and what we are learning.','Hyderabad','Demo Workshop Loft',13,18,16,24900,'tech'),
    ('roots-pnq','Languages & Local Stories','Share a favourite saying or story from the place you call home.','Pune','Sample Story Room',14,16,12,24900,'language_roots')
  ) as fixture(key,title,description,city,venue,days,hour,capacity,price,category)
  on conflict (fixture_key) do nothing;
  get diagnostics affected = row_count;
  perform mutuals_private.install_demo_hosts();
  return affected;
end;
$$;
