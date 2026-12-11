alter table public.experiences
  add column category text not null default 'coffee' check (category in
    ('coffee','board_games','badminton','pottery','books','walks','tech','language_roots')),
  add column host_name text not null default 'Mutuals community team',
  add column cancellation_policy text not null default 'Simulated reservations can be cancelled until 24 hours before the event.',
  add column safety_information text not null default 'Meet at the listed public venue, respect boundaries, and contact the host if you need support.',
  add column is_demo boolean not null default false,
  add column fixture_key text unique check (fixture_key is null or is_demo);

create function public.experience_catalog(target_id uuid default null, city_filter text default null,
  category_filter text default null, max_price integer default null)
returns table (id uuid, title text, description text, city text, venue text, starts_at timestamptz,
  price_paise integer, capacity integer, available_slots integer, category text, host_name text,
  cancellation_policy text, safety_information text, is_demo boolean, is_upcoming boolean)
language sql stable security definer set search_path = '' as $$
  select e.id, e.title, e.description, e.city, e.venue, e.starts_at, e.price_paise, e.capacity,
    greatest(0, e.capacity - (select count(*)::integer from public.bookings b
      where b.experience_id = e.id and b.status in ('pending','simulated_confirmed'))),
    e.category, e.host_name, e.cancellation_policy, e.safety_information, e.is_demo, e.starts_at > statement_timestamp()
  from public.experiences e
  where mutuals_private.eligible(auth.uid()) and e.is_published
    and (target_id is null and e.starts_at > statement_timestamp() or e.id = target_id)
    and (city_filter is null or lower(e.city) = lower(city_filter))
    and (category_filter is null or e.category = category_filter)
    and (max_price is null or e.price_paise <= max_price)
  order by e.starts_at, e.id;
$$;
revoke all on function public.experience_catalog(uuid, text, text, integer) from public, anon, authenticated, service_role;
grant execute on function public.experience_catalog(uuid, text, text, integer) to authenticated;

create function public.experience_cities() returns table (city text)
language sql stable security definer set search_path = '' as $$
  select distinct e.city from public.experiences e where e.is_published and e.starts_at > statement_timestamp()
    and mutuals_private.eligible(auth.uid()) order by e.city;
$$;
revoke all on function public.experience_cities() from public, anon, authenticated, service_role;
grant execute on function public.experience_cities() to authenticated;

revoke execute on function public.confirm_simulated_booking(uuid, uuid) from authenticated;
create function public.checkout_experience(target_experience uuid, request_key uuid, reviewed_price integer)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  offer public.experiences;
  booking public.bookings;
begin
  if not mutuals_private.eligible(actor) then raise exception 'Booking is unavailable' using errcode = '42501'; end if;
  if request_key is null or reviewed_price is null then raise exception 'Invalid review' using errcode = '22023'; end if;
  select * into offer from public.experiences where id = target_experience for update;
  if not found then raise exception 'Experience is unavailable' using errcode = '22023'; end if;
  select * into booking from public.bookings where experience_id = target_experience and user_id = actor;
  if booking.status = 'simulated_confirmed' then return booking.id; end if;
  if reviewed_price <> coalesce(booking.price_paise, offer.price_paise) then
    raise exception 'Price changed' using errcode = '22023';
  end if;
  booking := public.confirm_simulated_booking(target_experience, request_key);
  insert into public.notifications (user_id, kind, body)
    values (actor, 'booking_confirmed', 'Your simulated experience booking is confirmed.');
  return booking.id;
end;
$$;
revoke all on function public.checkout_experience(uuid, uuid, integer) from public, anon, authenticated, service_role;
grant execute on function public.checkout_experience(uuid, uuid, integer) to authenticated;

create function public.my_experience_bookings()
returns table (id uuid, experience_id uuid, title text, city text, venue text, starts_at timestamptz,
  status public.booking_status, price_paise integer, confirmed_at timestamptz, is_demo boolean, can_cancel boolean)
language sql stable security definer set search_path = '' as $$
  select b.id, e.id, e.title, e.city, e.venue, e.starts_at, b.status, b.price_paise, b.confirmed_at, e.is_demo,
    b.status = 'simulated_confirmed' and e.starts_at > statement_timestamp() + interval '24 hours'
  from public.bookings b join public.experiences e on e.id = b.experience_id
  where b.user_id = auth.uid() and mutuals_private.eligible(auth.uid())
  order by b.created_at desc, b.id;
$$;
revoke all on function public.my_experience_bookings() from public, anon, authenticated, service_role;
grant execute on function public.my_experience_bookings() to authenticated;

create function public.cancel_experience_booking(target_booking uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  event_id uuid;
  event_start timestamptz;
begin
  if not mutuals_private.eligible(actor) then return false; end if;
  select b.experience_id into event_id from public.bookings b where b.id = target_booking and b.user_id = actor;
  if not found then return false; end if;
  select e.starts_at into event_start from public.experiences e where e.id = event_id for update;
  if event_start <= clock_timestamp() + interval '24 hours' then return false; end if;
  update public.bookings set status = 'cancelled' where id = target_booking and user_id = actor
    and status in ('simulated_confirmed','cancelled');
  return found;
end;
$$;
revoke all on function public.cancel_experience_booking(uuid) from public, anon, authenticated, service_role;
grant execute on function public.cancel_experience_booking(uuid) to authenticated;

create table public.experience_invites (
  id uuid primary key default gen_random_uuid(),
  table_id uuid not null,
  inviter_id uuid not null,
  experience_id uuid not null references public.experiences(id) on delete cascade,
  created_at timestamptz not null default now(),
  foreign key (table_id, inviter_id) references public.table_members(table_id, user_id) on delete cascade,
  unique (table_id, inviter_id, experience_id)
);
create index experience_invites_table_idx on public.experience_invites (table_id, created_at desc);
alter table public.experience_invites enable row level security;
revoke all on public.experience_invites from public, anon, authenticated, service_role;

create function public.invite_table_to_experience(target_table uuid, target_experience uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  event_name text;
  invite_id uuid;
begin
  perform 1 from public.tables t where t.id = target_table and mutuals_private.is_table_member(t.id) for update;
  if not found then return false; end if;
  perform 1 from public.profiles p join public.table_members m on m.user_id = p.user_id
    where m.table_id = target_table and m.left_at is null order by p.user_id for update of p;
  if not mutuals_private.can_post_at_table(target_table) then return false; end if;
  select e.title into event_name from public.experiences e
    where e.id = target_experience and e.is_published and e.starts_at > clock_timestamp();
  if not found then return false; end if;
  insert into public.experience_invites (table_id, inviter_id, experience_id) values (target_table, actor, target_experience)
    on conflict (table_id, inviter_id, experience_id) do nothing returning id into invite_id;
  if invite_id is not null then
    insert into public.table_messages (table_id, sender_id, body) values
      (target_table, actor, 'I shared an experience with our Table: ' || event_name || '. See Experience invitations to decide if you’d like to go.');
  end if;
  return true;
end;
$$;
revoke all on function public.invite_table_to_experience(uuid, uuid) from public, anon, authenticated, service_role;
grant execute on function public.invite_table_to_experience(uuid, uuid) to authenticated;

create function public.my_table_experience_invites(target_table uuid)
returns table (id uuid, experience_id uuid, title text, author text, is_demo boolean)
language sql stable security definer set search_path = '' as $$
  select i.id, e.id, e.title, coalesce(p.display_name, 'Table member'), e.is_demo
  from public.experience_invites i
  join public.experiences e on e.id = i.experience_id
  join public.profiles p on p.user_id = i.inviter_id
  where i.table_id = target_table and e.is_published and e.starts_at > statement_timestamp()
    and mutuals_private.is_table_member(target_table)
    and not mutuals_private.separated(auth.uid(), i.inviter_id)
  order by i.created_at desc, i.id limit 40;
$$;
revoke all on function public.my_table_experience_invites(uuid) from public, anon, authenticated, service_role;
grant execute on function public.my_table_experience_invites(uuid) to authenticated;

create function public.seed_demo_experiences() returns integer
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
  return affected;
end;
$$;
revoke all on function public.seed_demo_experiences() from public, anon, authenticated, service_role;
grant execute on function public.seed_demo_experiences() to service_role;
