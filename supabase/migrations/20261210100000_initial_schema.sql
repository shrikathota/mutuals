create type public.table_status as enum ('forming', 'active', 'picking', 'completed', 'cancelled');
create type public.booking_status as enum ('pending', 'simulated_confirmed', 'cancelled');
create type public.app_role as enum ('admin');
create type public.connection_intent as enum ('friendship', 'dating');
create type public.relationship_intent as enum ('long_term', 'short_term', 'open_to_explore');

create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  display_name text check (char_length(btrim(display_name)) between 1 and 80),
  age smallint check (age between 18 and 120),
  gender text check (char_length(btrim(gender)) between 1 and 40),
  pronouns text check (char_length(pronouns) <= 40),
  current_city text check (char_length(btrim(current_city)) between 1 and 100),
  hometown text check (char_length(btrim(hometown)) between 1 and 100),
  graduation_year smallint check (graduation_year between 1900 and 2200),
  college text check (char_length(btrim(college)) between 1 and 160),
  professional_domain text check (char_length(btrim(professional_domain)) between 1 and 120),
  biography text check (char_length(biography) <= 500),
  photo_path text check (char_length(btrim(photo_path)) between 1 and 512),
  onboarding_completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint complete_profile_required check (
    onboarding_completed_at is null or (
      display_name is not null and age is not null and gender is not null and
      current_city is not null and hometown is not null and graduation_year is not null and
      college is not null and professional_domain is not null and biography is not null and photo_path is not null
    )
  )
);

create table public.user_preferences (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  connection_intents public.connection_intent[] not null,
  relationship_intents public.relationship_intent[] not null default '{}',
  preferred_genders text[] not null default '{}',
  minimum_age smallint not null default 18 check (minimum_age between 18 and 120),
  maximum_age smallint not null default 120 check (maximum_age between minimum_age and 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (cardinality(connection_intents) between 1 and 2 and array_position(connection_intents, null) is null),
  check (cardinality(relationship_intents) <= 3 and array_position(relationship_intents, null) is null),
  check (cardinality(preferred_genders) <= 12 and array_position(preferred_genders, null) is null),
  check ('dating' <> all(connection_intents) or cardinality(relationship_intents) > 0)
);

create table public.user_interests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  interest text not null check (char_length(btrim(interest)) between 1 and 80),
  created_at timestamptz not null default now()
);
create unique index user_interests_unique on public.user_interests (user_id, lower(btrim(interest)));

create table public.user_languages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  language text not null check (char_length(btrim(language)) between 1 and 60),
  created_at timestamptz not null default now()
);
create unique index user_languages_unique on public.user_languages (user_id, lower(btrim(language)));

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);

create table public.table_queue (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  cycle_start date not null,
  market text not null check (char_length(btrim(market)) between 1 and 100),
  created_at timestamptz not null default now(),
  unique (user_id, cycle_start)
);
create index table_queue_allocation_idx on public.table_queue (market, cycle_start, created_at);

create table public.tables (
  id uuid primary key default gen_random_uuid(),
  market text not null check (char_length(btrim(market)) between 1 and 100),
  cycle_start date not null,
  status public.table_status not null default 'forming',
  opens_at timestamptz not null,
  picks_open_at timestamptz not null,
  closes_at timestamptz not null,
  shared_overlaps text[] not null default '{}',
  created_at timestamptz not null default now(),
  unique (id, cycle_start),
  check (picks_open_at = opens_at + interval '96 hours' and closes_at = opens_at + interval '120 hours')
);
create index tables_lifecycle_idx on public.tables (status, opens_at, closes_at);
create index tables_cycle_idx on public.tables (market, cycle_start);

create table public.extra_table_passes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  cycle_start date not null,
  price_paise integer not null default 9900 check (price_paise = 9900),
  created_at timestamptz not null default now(),
  unique (user_id, cycle_start),
  unique (id, user_id, cycle_start)
);

create table public.table_members (
  id uuid primary key default gen_random_uuid(),
  table_id uuid not null,
  user_id uuid not null references auth.users (id) on delete cascade,
  cycle_start date not null,
  seat smallint not null check (seat between 1 and 6),
  extra_pass_id uuid unique,
  created_at timestamptz not null default now(),
  unique (table_id, user_id),
  unique (table_id, seat),
  foreign key (table_id, cycle_start) references public.tables (id, cycle_start) on delete cascade,
  foreign key (extra_pass_id, user_id, cycle_start) references public.extra_table_passes (id, user_id, cycle_start)
);
create index table_members_user_idx on public.table_members (user_id, table_id);
create unique index table_members_one_free_idx on public.table_members (user_id, cycle_start) where extra_pass_id is null;

create table public.table_messages (
  id uuid primary key default gen_random_uuid(),
  table_id uuid not null,
  sender_id uuid not null,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now(),
  foreign key (table_id, sender_id) references public.table_members (table_id, user_id) on delete cascade
);
create index table_messages_timeline_idx on public.table_messages (table_id, created_at, id);

create table public.table_prompts (
  id uuid primary key default gen_random_uuid(),
  table_id uuid not null references public.tables (id) on delete cascade,
  day smallint not null check (day between 1 and 5),
  body text not null check (char_length(btrim(body)) between 1 and 1600),
  created_at timestamptz not null default now(),
  unique (table_id, day)
);

create table public.table_polls (
  id uuid primary key default gen_random_uuid(),
  table_id uuid not null references public.tables (id) on delete cascade,
  day smallint not null check (day between 1 and 5),
  question text not null check (char_length(btrim(question)) between 1 and 300),
  options text[] not null check (cardinality(options) between 2 and 8 and array_position(options, null) is null),
  created_at timestamptz not null default now(),
  unique (table_id, day),
  unique (id, table_id)
);

create table public.poll_votes (
  id uuid primary key default gen_random_uuid(),
  poll_id uuid not null,
  table_id uuid not null,
  voter_id uuid not null,
  option_index smallint not null check (option_index between 1 and 8),
  created_at timestamptz not null default now(),
  unique (poll_id, voter_id),
  foreign key (poll_id, table_id) references public.table_polls (id, table_id) on delete cascade,
  foreign key (table_id, voter_id) references public.table_members (table_id, user_id) on delete cascade
);
create index poll_votes_membership_idx on public.poll_votes (table_id, voter_id);

create table public.private_picks (
  id uuid primary key default gen_random_uuid(),
  table_id uuid not null,
  picker_id uuid not null,
  target_id uuid not null,
  created_at timestamptz not null default now(),
  check (picker_id <> target_id),
  unique (table_id, picker_id, target_id),
  foreign key (table_id, picker_id) references public.table_members (table_id, user_id) on delete cascade,
  foreign key (table_id, target_id) references public.table_members (table_id, user_id) on delete cascade
);
create index private_picks_owner_idx on public.private_picks (picker_id, table_id);
create index private_picks_target_idx on public.private_picks (table_id, target_id);

create table public.mutual_matches (
  id uuid primary key default gen_random_uuid(),
  table_id uuid not null,
  first_user_id uuid not null,
  second_user_id uuid not null,
  created_at timestamptz not null default now(),
  check (first_user_id < second_user_id),
  unique (first_user_id, second_user_id),
  foreign key (table_id, first_user_id) references public.table_members (table_id, user_id) on delete cascade,
  foreign key (table_id, second_user_id) references public.table_members (table_id, user_id) on delete cascade
);
create index mutual_matches_second_idx on public.mutual_matches (second_user_id);
create index mutual_matches_table_idx on public.mutual_matches (table_id);

create table public.direct_messages (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.mutual_matches (id) on delete cascade,
  sender_id uuid not null references auth.users (id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index direct_messages_timeline_idx on public.direct_messages (match_id, created_at, id);
create index direct_messages_sender_idx on public.direct_messages (sender_id);

create table public.experiences (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 1 and 150),
  description text not null check (char_length(description) <= 2400),
  city text not null check (char_length(btrim(city)) between 1 and 100),
  venue text not null check (char_length(btrim(venue)) between 1 and 160),
  starts_at timestamptz not null,
  capacity integer not null check (capacity > 0),
  price_paise integer not null check (price_paise between 19900 and 29900),
  is_published boolean not null default false,
  created_at timestamptz not null default now()
);
create index experiences_discovery_idx on public.experiences (city, starts_at) where is_published;

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  experience_id uuid not null references public.experiences (id) on delete restrict,
  user_id uuid not null references auth.users (id) on delete cascade,
  status public.booking_status not null default 'pending',
  price_paise integer not null check (price_paise between 19900 and 29900),
  idempotency_key uuid not null,
  confirmed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (user_id, experience_id),
  unique (user_id, idempotency_key),
  check (status = 'cancelled' or (status = 'simulated_confirmed') = (confirmed_at is not null))
);
create index bookings_capacity_idx on public.bookings (experience_id) where status in ('pending', 'simulated_confirmed');

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users (id) on delete cascade,
  reported_user_id uuid not null references auth.users (id) on delete cascade,
  reason text not null check (char_length(btrim(reason)) between 1 and 1000),
  created_at timestamptz not null default now(),
  check (reporter_id <> reported_user_id)
);
create index reports_reporter_idx on public.reports (reporter_id, created_at);
create index reports_subject_idx on public.reports (reported_user_id);

create table public.blocked_users (
  id uuid primary key default gen_random_uuid(),
  blocker_id uuid not null references auth.users (id) on delete cascade,
  blocked_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index blocked_users_target_idx on public.blocked_users (blocked_id, blocker_id);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('table_assigned', 'day_prompt', 'picks_open', 'mutual_match', 'booking_confirmed')),
  body text not null check (char_length(btrim(body)) between 1 and 500),
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_inbox_idx on public.notifications (user_id, created_at desc);

create table public.analytics_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  kind text not null check (kind in ('onboarding_completed', 'table_allocated', 'table_participation',
    'checkout_started', 'simulated_checkout_completed')),
  created_at timestamptz not null default now()
);
create index analytics_events_timeline_idx on public.analytics_events (kind, created_at);
create index analytics_events_user_idx on public.analytics_events (user_id);

create table public.consent_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  purpose text not null check (purpose in ('terms', 'privacy', 'recruitment_data_reuse')),
  policy_version text not null check (char_length(btrim(policy_version)) between 1 and 40),
  granted boolean not null,
  created_at timestamptz not null default now()
);
create index consent_records_history_idx on public.consent_records (user_id, purpose, created_at desc);
