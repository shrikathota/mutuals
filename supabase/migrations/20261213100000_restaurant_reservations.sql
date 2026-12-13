-- Restaurant and café reservations inside Experiences.
-- Members reserve a table through Mutuals and settle the bill with a simulated payment. A Mutuals
-- reservation earns the member a 10% discount on the total bill, funded by the restaurant, and the
-- restaurant pays Mutuals a 6% commission on the total bill (before the discount). The rates live in
-- mutuals_private.dining_amounts() and are mirrored for display in src/lib/dining/rates.ts. Each paid
-- reservation stores the amounts it was charged, so a later rate change never rewrites history.

-- 1. Restaurants ----------------------------------------------------------------------------------
create table public.restaurants (
  id uuid primary key default gen_random_uuid(),
  fixture_key text unique,
  name text not null check (char_length(btrim(name)) between 2 and 120),
  kind text not null check (kind in ('restaurant', 'cafe')),
  cuisine text not null check (char_length(btrim(cuisine)) between 2 and 120),
  description text not null check (char_length(btrim(description)) between 10 and 600),
  city text not null check (char_length(btrim(city)) between 1 and 100),
  area text not null check (char_length(btrim(area)) between 1 and 120),
  address text not null check (char_length(btrim(address)) between 5 and 300),
  cost_for_two_paise integer not null check (cost_for_two_paise between 10000 and 2000000),
  opens_at time not null,
  closes_at time not null,
  max_party_size integer not null default 8 check (max_party_size between 1 and 20),
  reservations_per_slot integer not null default 4 check (reservations_per_slot between 1 and 50),
  is_demo boolean not null default false,
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  check (fixture_key is null or is_demo),
  -- Last seating is an hour before closing; same-day hours only.
  check (closes_at >= opens_at + interval '90 minutes'),
  check (extract(minute from opens_at) in (0, 30) and extract(second from opens_at) = 0)
);
alter table public.restaurants enable row level security;
revoke all on public.restaurants from public, anon, authenticated, service_role;
grant select, insert, update, delete on public.restaurants to service_role;
-- Members read restaurants through restaurant_catalog().

-- 2. Reservations ---------------------------------------------------------------------------------
create type public.reservation_status as enum ('confirmed', 'paid', 'cancelled');

create table public.restaurant_reservations (
  id uuid primary key default gen_random_uuid(),
  restaurant_id uuid not null references public.restaurants (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  request_key uuid not null,
  fixture_key text unique,
  reserved_for timestamptz not null,
  party_size integer not null check (party_size between 1 and 20),
  note text check (note is null or char_length(note) <= 300),
  status public.reservation_status not null default 'confirmed',
  bill_paise integer check (bill_paise between 100 and 10000000),
  discount_paise integer check (discount_paise >= 0),
  commission_paise integer check (commission_paise >= 0),
  paid_paise integer check (paid_paise >= 0),
  paid_at timestamptz,
  cancelled_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, request_key),
  check ((status = 'paid') = (bill_paise is not null and discount_paise is not null and commission_paise is not null
    and paid_paise is not null and paid_at is not null)),
  check (paid_paise is null or paid_paise = bill_paise - discount_paise),
  check ((status = 'cancelled') = (cancelled_at is not null))
);
-- One live reservation per member, restaurant and time; capacity counts live reservations per slot.
create unique index restaurant_reservations_member_slot_idx on public.restaurant_reservations (user_id, restaurant_id, reserved_for)
  where status <> 'cancelled';
create index restaurant_reservations_slot_idx on public.restaurant_reservations (restaurant_id, reserved_for)
  where status <> 'cancelled';
create index restaurant_reservations_member_idx on public.restaurant_reservations (user_id, reserved_for desc);
alter table public.restaurant_reservations enable row level security;
revoke all on public.restaurant_reservations from public, anon, authenticated, service_role;
grant select, insert, update, delete on public.restaurant_reservations to service_role;
-- Members read and write reservations only through the functions below.

alter table public.notifications drop constraint notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind in
  ('table_assigned', 'day_prompt', 'picks_open', 'mutual_match', 'booking_confirmed', 'invite_accepted', 'host_review',
   'reservation_confirmed'));

-- 3. Pricing --------------------------------------------------------------------------------------
-- Keep these rates in sync with src/lib/dining/rates.ts.
create function mutuals_private.dining_amounts(bill integer,
  out discount_paise integer, out commission_paise integer, out paid_paise integer)
language sql immutable set search_path = '' as $$
  select round(bill * 0.10)::integer, round(bill * 0.06)::integer, bill - round(bill * 0.10)::integer;
$$;
revoke all on function mutuals_private.dining_amounts(integer) from public, anon, authenticated, service_role;

-- 4. Member reads ---------------------------------------------------------------------------------
create function public.restaurant_catalog(target_id uuid default null, city_filter text default null,
  kind_filter text default null)
returns table (id uuid, name text, kind text, cuisine text, description text, city text, area text, address text,
  cost_for_two_paise integer, opens_at text, closes_at text, max_party_size integer, is_demo boolean)
language sql stable security definer set search_path = '' as $$
  select r.id, r.name, r.kind, r.cuisine, r.description, r.city, r.area, r.address, r.cost_for_two_paise,
    to_char(r.opens_at, 'HH24:MI'), to_char(r.closes_at, 'HH24:MI'), r.max_party_size, r.is_demo
  from public.restaurants r
  where mutuals_private.eligible(auth.uid()) and r.is_published
    and (target_id is null or r.id = target_id)
    and (city_filter is null or lower(r.city) = lower(city_filter))
    and (kind_filter is null or r.kind = kind_filter)
  order by r.city, r.name, r.id;
$$;
revoke all on function public.restaurant_catalog(uuid, text, text) from public, anon, authenticated, service_role;
grant execute on function public.restaurant_catalog(uuid, text, text) to authenticated;

create function public.restaurant_cities() returns table (city text)
language sql stable security definer set search_path = '' as $$
  select distinct r.city from public.restaurants r
  where r.is_published and mutuals_private.eligible(auth.uid()) order by r.city;
$$;
revoke all on function public.restaurant_cities() from public, anon, authenticated, service_role;
grant execute on function public.restaurant_cities() to authenticated;

-- Bookable half-hour slots on one IST date: from opening until an hour before closing, at least
-- 30 minutes ahead, within the next 30 days, with a table still free.
create function public.restaurant_slots(target_restaurant uuid, target_date date)
returns table (slot text, starts_at timestamptz, remaining integer)
language sql stable security definer set search_path = '' as $$
  select to_char(local_slot, 'HH24:MI'), local_slot at time zone 'Asia/Kolkata',
    r.reservations_per_slot - (select count(*)::integer from public.restaurant_reservations x
      where x.restaurant_id = r.id and x.reserved_for = local_slot at time zone 'Asia/Kolkata' and x.status <> 'cancelled')
  from public.restaurants r
  cross join lateral generate_series(target_date + r.opens_at, target_date + r.closes_at - interval '1 hour',
    interval '30 minutes') local_slot
  where r.id = target_restaurant and r.is_published and mutuals_private.eligible(auth.uid())
    and local_slot at time zone 'Asia/Kolkata' > statement_timestamp() + interval '30 minutes'
    and local_slot at time zone 'Asia/Kolkata' < statement_timestamp() + interval '30 days'
  order by local_slot;
$$;
revoke all on function public.restaurant_slots(uuid, date) from public, anon, authenticated, service_role;
grant execute on function public.restaurant_slots(uuid, date) to authenticated;

create function public.my_restaurant_reservations()
returns table (id uuid, restaurant_id uuid, name text, kind text, city text, area text, address text,
  reserved_for timestamptz, party_size integer, note text, status public.reservation_status, bill_paise integer,
  discount_paise integer, paid_paise integer, paid_at timestamptz, is_demo boolean, can_cancel boolean, can_pay boolean)
language sql stable security definer set search_path = '' as $$
  select x.id, r.id, r.name, r.kind, r.city, r.area, r.address, x.reserved_for, x.party_size, x.note, x.status,
    x.bill_paise, x.discount_paise, x.paid_paise, x.paid_at, r.is_demo,
    x.status = 'confirmed' and x.reserved_for > statement_timestamp(),
    x.status = 'confirmed' and x.reserved_for > statement_timestamp() - interval '2 days'
  from public.restaurant_reservations x join public.restaurants r on r.id = x.restaurant_id
  where x.user_id = auth.uid() and mutuals_private.eligible(auth.uid())
  order by x.reserved_for desc, x.id limit 200;
$$;
revoke all on function public.my_restaurant_reservations() from public, anon, authenticated, service_role;
grant execute on function public.my_restaurant_reservations() to authenticated;

-- 5. Member writes --------------------------------------------------------------------------------
-- Reserving is free. Retrying with the same request key returns the original reservation.
create function public.reserve_restaurant(target_restaurant uuid, reserved_at timestamptz, party integer,
  request_note text, request_key uuid)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  place public.restaurants;
  local_time timestamp;
  result uuid;
begin
  if not mutuals_private.eligible(actor) then raise exception 'Reservations are unavailable' using errcode = '42501'; end if;
  if request_key is null or reserved_at is null or party is null then return null; end if;
  select x.id into result from public.restaurant_reservations x where x.user_id = actor and x.request_key = reserve_restaurant.request_key;
  if found then return result; end if;
  -- Serialize reservations per restaurant so slot capacity holds under concurrent requests.
  select * into place from public.restaurants r where r.id = target_restaurant and r.is_published for update;
  if not found then return null; end if;
  local_time := timezone('Asia/Kolkata', reserved_at);
  if party < 1 or party > place.max_party_size
    or reserved_at <= clock_timestamp() + interval '30 minutes' or reserved_at >= clock_timestamp() + interval '30 days'
    or extract(second from local_time) <> 0 or extract(minute from local_time) not in (0, 30)
    or local_time::time < place.opens_at or local_time::time > place.closes_at - interval '1 hour'
    or char_length(coalesce(request_note, '')) > 300 then
    return null;
  end if;
  select x.id into result from public.restaurant_reservations x
    where x.user_id = actor and x.restaurant_id = place.id and x.reserved_for = reserved_at and x.status <> 'cancelled';
  if found then return result; end if;
  if (select count(*) from public.restaurant_reservations x
      where x.restaurant_id = place.id and x.reserved_for = reserved_at and x.status <> 'cancelled') >= place.reservations_per_slot then
    return null;
  end if;
  insert into public.restaurant_reservations (restaurant_id, user_id, request_key, reserved_for, party_size, note)
    values (place.id, actor, reserve_restaurant.request_key, reserved_at, party, nullif(btrim(request_note), ''))
    returning id into result;
  insert into public.notifications (user_id, kind, body) values (actor, 'reservation_confirmed',
    left('Your table at ' || place.name || ' is reserved. Pay the bill through Mutuals to get 10% off.', 500));
  return result;
end;
$$;
revoke all on function public.reserve_restaurant(uuid, timestamptz, integer, text, uuid) from public, anon, authenticated, service_role;
grant execute on function public.reserve_restaurant(uuid, timestamptz, integer, text, uuid) to authenticated;

-- Simulated bill payment. The member enters the total bill; the server applies the discount and
-- commission and refuses if the payable amount the member reviewed differs. Paying again with the
-- same bill is a no-op success, so retries are safe.
create function public.pay_restaurant_bill(target_reservation uuid, bill integer, reviewed_payable integer)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  booking public.restaurant_reservations;
  amounts record;
begin
  if not mutuals_private.eligible(actor) then return false; end if;
  if bill is null or reviewed_payable is null or bill < 100 or bill > 10000000 then return false; end if;
  select * into booking from public.restaurant_reservations x where x.id = target_reservation and x.user_id = actor for update;
  if not found then return false; end if;
  if booking.status = 'paid' then return booking.bill_paise = bill; end if;
  if booking.status <> 'confirmed' or booking.reserved_for <= clock_timestamp() - interval '2 days' then return false; end if;
  select * into amounts from mutuals_private.dining_amounts(bill);
  if amounts.paid_paise <> reviewed_payable then return false; end if;
  update public.restaurant_reservations set status = 'paid', bill_paise = bill, discount_paise = amounts.discount_paise,
    commission_paise = amounts.commission_paise, paid_paise = amounts.paid_paise, paid_at = clock_timestamp()
  where id = booking.id;
  return true;
end;
$$;
revoke all on function public.pay_restaurant_bill(uuid, integer, integer) from public, anon, authenticated, service_role;
grant execute on function public.pay_restaurant_bill(uuid, integer, integer) to authenticated;

create function public.cancel_restaurant_reservation(target_reservation uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not mutuals_private.eligible(auth.uid()) then return false; end if;
  update public.restaurant_reservations set status = 'cancelled', cancelled_at = clock_timestamp()
  where id = target_reservation and user_id = auth.uid() and status = 'confirmed' and reserved_for > clock_timestamp();
  if found then return true; end if;
  return exists (select 1 from public.restaurant_reservations
    where id = target_reservation and user_id = auth.uid() and status = 'cancelled');
end;
$$;
revoke all on function public.cancel_restaurant_reservation(uuid) from public, anon, authenticated, service_role;
grant execute on function public.cancel_restaurant_reservation(uuid) to authenticated;

-- 6. Demo data ------------------------------------------------------------------------------------
create or replace function mutuals_private.demo_workspace_ready() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from mutuals_private.demo_workspace)
    and not exists (select 1 from auth.users where not mutuals_private.demo_email(email))
    and not exists (select 1 from public.tables where not is_demo)
    and not exists (select 1 from public.experiences where not is_demo)
    and not exists (select 1 from public.restaurants where not is_demo);
$$;

-- Fictional partner restaurants and cafés, plus a short history of reservations by the synthetic
-- seat accounts so the business dashboard shows dining revenue in the demo workspace.
create function mutuals_private.seed_demo_restaurants() returns integer
language plpgsql security definer set search_path = '' as $$
declare
  affected integer;
begin
  if not mutuals_private.demo_workspace_ready() then return 0; end if;
  insert into public.restaurants (fixture_key, name, kind, cuisine, description, city, area, address, cost_for_two_paise,
    opens_at, closes_at, max_party_size, reservations_per_slot, is_demo)
  select f.key, f.name, f.kind, f.cuisine, f.description, f.city, f.area,
    f.area || ', ' || f.city || ' (fictional address)', f.cost, f.opens::time, f.closes::time, f.party, f.per_slot, true
  from (values
    ('dine-blr-courtyard','Sample Courtyard Kitchen (demo)','restaurant','South Indian, Karnataka thalis','Long tables, banana-leaf lunches and a slow Sunday thali that is easy to share with a group.','Bengaluru','Indiranagar',90000,'12:00','23:00',10,4),
    ('dine-blr-filter','Demo Filter House','cafe','Coffee, breakfast, bakes','A bright corner café with strong filter coffee, dosas till noon and quiet tables for long conversations.','Bengaluru','Jayanagar',50000,'08:00','21:00',6,5),
    ('dine-chn-leaf','Sample Banana Leaf Mess (demo)','restaurant','Chettinad','Fiery Chettinad curries and a generous meals service, best enjoyed with a hungry group.','Chennai','Mylapore',80000,'11:30','22:30',10,4),
    ('dine-chn-brew','Demo Beachside Brew','cafe','Coffee, sandwiches, desserts','Sea-breeze seating, cold brews and board games on the shelf for a lazy evening.','Chennai','Besant Nagar',60000,'09:00','22:00',6,5),
    ('dine-hyd-biryani','Sample Biryani Courtyard (demo)','restaurant','Hyderabadi','Dum biryani, kebabs and haleem in a courtyard built for big tables.','Hyderabad','Banjara Hills',120000,'12:00','23:30',12,4),
    ('dine-hyd-chai','Demo Irani Chai Room','cafe','Irani chai, Osmania biscuits, snacks','An old-style chai room with marble tables, bun maska and endless refills.','Hyderabad','Abids',30000,'07:00','22:00',6,6),
    ('dine-pnq-wada','Sample Wada House (demo)','restaurant','Maharashtrian','Misal, thalipeeth and a weekend Maharashtrian thali in a restored courtyard home.','Pune','Shaniwar Peth',70000,'11:00','22:30',8,4),
    ('dine-pnq-garden','Demo Garden Roastery','cafe','Specialty coffee, brunch','A leafy roastery café with brunch plates, pour-overs and shared garden tables.','Pune','Koregaon Park',90000,'08:00','22:00',8,4)
  ) as f(key, name, kind, cuisine, description, city, area, cost, opens, closes, party, per_slot)
  on conflict (fixture_key) do nothing;
  get diagnostics affected = row_count;

  -- Reservation history for the synthetic seats that exist: mostly paid visits in the past few
  -- weeks plus two upcoming reservations. Past times bypass the booking window on purpose.
  insert into public.restaurant_reservations (restaurant_id, user_id, request_key, fixture_key, reserved_for, party_size,
    status, bill_paise, discount_paise, commission_paise, paid_paise, paid_at)
  select r.id, u.id, gen_random_uuid(), h.key, t.local_at at time zone 'Asia/Kolkata', h.party,
    case when h.bill is null then 'confirmed' else 'paid' end::public.reservation_status,
    h.bill, a.discount_paise, a.commission_paise, a.paid_paise,
    case when h.bill is not null then t.local_at at time zone 'Asia/Kolkata' + interval '90 minutes' end
  from (values
    ('dine-hist-1','dine-blr-courtyard','seat1@mutuals-demo.example',-20,'13:00',4,184000),
    ('dine-hist-2','dine-blr-filter','seat2@mutuals-demo.example',-16,'10:00',2,46000),
    ('dine-hist-3','dine-chn-leaf','seat7@mutuals-demo.example',-13,'20:00',6,252000),
    ('dine-hist-4','dine-hyd-biryani','seat3@mutuals-demo.example',-10,'20:30',5,318000),
    ('dine-hist-5','dine-chn-brew','seat8@mutuals-demo.example',-8,'18:00',3,87000),
    ('dine-hist-6','dine-pnq-garden','seat4@mutuals-demo.example',-6,'11:30',2,112000),
    ('dine-hist-7','dine-hyd-chai','seat5@mutuals-demo.example',-4,'17:00',4,38000),
    ('dine-hist-8','dine-blr-courtyard','seat9@mutuals-demo.example',-2,'21:00',6,276000),
    ('dine-hist-9','dine-pnq-wada','seat6@mutuals-demo.example',3,'13:00',4,null),
    ('dine-hist-10','dine-blr-filter','seat10@mutuals-demo.example',5,'09:30',2,null)
  ) as h(key, restaurant_key, email, days, at, party, bill)
  cross join lateral (select timezone('Asia/Kolkata', statement_timestamp())::date + h.days + h.at::time as local_at) t
  join public.restaurants r on r.fixture_key = h.restaurant_key
  join auth.users u on u.email = h.email
  cross join lateral mutuals_private.dining_amounts(h.bill) a
  on conflict do nothing;
  return affected;
end;
$$;
revoke all on function mutuals_private.seed_demo_restaurants() from public, anon, authenticated, service_role;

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
  perform mutuals_private.seed_demo_restaurants();
  return affected;
end;
$$;

-- 7. Business metrics: dining commission ----------------------------------------------------------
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
      union select user_id from public.restaurant_reservations, bounds where created_at >= active_since or paid_at >= active_since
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
    ), dining as (
      select status, bill_paise, discount_paise, commission_paise, paid_paise from public.restaurant_reservations
      where status <> 'cancelled'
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
      'restaurants', (select count(*) from public.restaurants where is_published),
      'reservations', (select count(*) from dining),
      'paidReservations', (select count(*) from dining where status = 'paid'),
      'diningBillPaise', (select coalesce(sum(bill_paise), 0) from dining where status = 'paid'),
      'diningDiscountPaise', (select coalesce(sum(discount_paise), 0) from dining where status = 'paid'),
      'diningPaidPaise', (select coalesce(sum(paid_paise), 0) from dining where status = 'paid'),
      'diningCommissionPaise', (select coalesce(sum(commission_paise), 0) from dining where status = 'paid'),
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

-- Seed the fictional restaurants now when this is an enabled demo workspace (a no-op elsewhere).
select mutuals_private.seed_demo_restaurants();
