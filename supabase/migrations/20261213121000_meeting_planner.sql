alter table public.notifications add column dismissed_at timestamptz;
alter table public.notifications drop constraint notifications_kind_check, drop constraint notifications_match_link;
alter table public.notifications add constraint notifications_kind_check check (kind in
  ('table_assigned','day_prompt','picks_open','mutual_match','booking_confirmed','invite_accepted','host_review',
   'reservation_confirmed','connection_request','connection_accepted','meeting_suggestions'));
alter table public.notifications add constraint notifications_match_link
  check ((kind in ('mutual_match','connection_accepted','meeting_suggestions')) = (match_id is not null));
create unique index notifications_meeting_once on public.notifications (user_id, match_id) where kind = 'meeting_suggestions';

create function mutuals_private.enqueue_meeting_notice() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.ended_at is not null or mutuals_private.separated(new.first_user_id, new.second_user_id)
    or not mutuals_private.eligible(new.first_user_id) or not mutuals_private.eligible(new.second_user_id)
    or not mutuals_private.preferences_align(new.first_user_id, new.second_user_id) then return new; end if;
  insert into public.notifications (user_id, kind, body, match_id)
    select member, 'meeting_suggestions', 'You’re connected. Explore a few places to meet when you’re ready.', new.id
    from unnest(array[new.first_user_id,new.second_user_id]) member
    on conflict (user_id, match_id) where kind = 'meeting_suggestions' do nothing;
  return new;
end;
$$;
revoke all on function mutuals_private.enqueue_meeting_notice() from public, anon, authenticated, service_role;
create trigger enqueue_meeting_notice after insert on public.mutual_matches
for each row execute function mutuals_private.enqueue_meeting_notice();

create function public.dismiss_meeting_notice(notice uuid) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  update public.notifications set dismissed_at = now(), read_at = coalesce(read_at, now())
    where id = notice and user_id = auth.uid() and kind = 'meeting_suggestions'
      and mutuals_private.can_access_match(match_id);
  return found;
end;
$$;

create function public.meeting_inventory(target_match uuid, chosen_city text, weekend_only boolean default false)
returns table (id uuid, kind text, title text, category text, city text, locality text,
  starts_at timestamptz, price_paise integer, is_demo boolean)
language sql stable security definer set search_path = '' as $$
  with scope as (
    select t.is_demo from public.mutual_matches m join public.tables t on t.id = m.table_id
    where m.id = target_match and mutuals_private.can_access_match(m.id)
  ), events as (
    select e.id, 'experience'::text kind, e.title, e.category, e.city, null::text locality, e.starts_at, e.price_paise, e.is_demo
    from public.experience_catalog(city_filter => chosen_city) e join scope s on s.is_demo = e.is_demo
    where e.is_upcoming and e.available_slots > 0 and (e.is_demo or e.host_kind is not null)
      and (not weekend_only or extract(isodow from e.starts_at at time zone 'Asia/Kolkata') in (6,7))
    order by e.starts_at, e.id limit 18
  ), dining as (
    select r.id, r.kind, r.name, r.kind, r.city, r.area, null::timestamptz, r.cost_for_two_paise, r.is_demo
    from public.restaurant_catalog(city_filter => chosen_city) r join scope s on s.is_demo = r.is_demo
    where r.max_party_size >= 2 and exists (
      select 1 from generate_series(0, 7) d cross join lateral public.restaurant_slots(r.id,
        timezone('Asia/Kolkata', statement_timestamp())::date + d) s2 where s2.remaining > 0
        and (not weekend_only or extract(isodow from s2.starts_at at time zone 'Asia/Kolkata') in (6,7))
    ) order by r.name, r.id limit 18
  )
  select * from events union all select * from dining;
$$;

create table public.meeting_saved (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users on delete cascade,
  match_id uuid not null references public.mutual_matches on delete cascade,
  item_id uuid not null,
  created_at timestamptz not null default now(),
  unique (user_id, match_id, item_id)
);
alter table public.meeting_saved enable row level security;
revoke all on public.meeting_saved from public, anon, authenticated, service_role;
grant select on public.meeting_saved to authenticated;
create policy meeting_saved_owner on public.meeting_saved for select to authenticated
using (user_id = (select auth.uid()) and mutuals_private.can_access_match(match_id));

create function public.save_meeting_item(target_match uuid, chosen_city text, target_item uuid, save boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not mutuals_private.can_access_match(target_match) then return false; end if;
  if save then
    if not exists (select 1 from public.meeting_inventory(target_match, chosen_city) where id = target_item) then return false; end if;
    insert into public.meeting_saved (user_id, match_id, item_id) values (auth.uid(),target_match,target_item) on conflict do nothing;
  else
    delete from public.meeting_saved where user_id = auth.uid() and match_id = target_match and item_id = target_item;
  end if;
  return true;
end;
$$;

-- Service-owned cache contains only a fingerprint and anonymous slot numbers.
create table mutuals_private.meeting_rank (
  user_id uuid primary key references auth.users on delete cascade,
  match_id uuid not null references public.mutual_matches on delete cascade,
  fingerprint text not null,
  claim uuid not null,
  requested_at timestamptz not null default clock_timestamp(),
  slots integer[]
);
create function mutuals_private.invalidate_meeting_rank() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.purpose = 'meeting_gemini' and not new.granted then
    update mutuals_private.meeting_rank set slots = null, claim = gen_random_uuid() where user_id = new.user_id;
  end if;
  return new;
end;
$$;
revoke all on function mutuals_private.invalidate_meeting_rank() from public, anon, authenticated, service_role;
create trigger invalidate_meeting_rank after insert on public.consent_records
for each row execute function mutuals_private.invalidate_meeting_rank();

create function public.claim_meeting_rank(actor uuid, connection uuid, fingerprint text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare token uuid;
begin
  if not mutuals_private.ai_consent(actor, 'meeting_gemini') or not exists (
    select 1 from public.mutual_matches m where id = connection and ended_at is null
      and actor in (m.first_user_id,m.second_user_id)
      and mutuals_private.eligible(m.first_user_id) and mutuals_private.eligible(m.second_user_id)
      and not mutuals_private.separated(m.first_user_id,m.second_user_id)
  ) then return null; end if;
  insert into mutuals_private.meeting_rank (user_id, match_id, fingerprint, claim)
    values (actor, connection, fingerprint, gen_random_uuid())
    on conflict (user_id) do update set match_id = excluded.match_id, fingerprint = excluded.fingerprint,
      claim = excluded.claim, requested_at = clock_timestamp(), slots = null
    where meeting_rank.requested_at < clock_timestamp() - interval '1 minute'
  returning claim into token;
  return token;
end;
$$;

create function public.finish_meeting_rank(actor uuid, token uuid, result integer[])
returns boolean language plpgsql security definer set search_path = '' as $$
begin
  update mutuals_private.meeting_rank set slots = result where user_id = actor and claim = token
    and mutuals_private.ai_consent(actor,'meeting_gemini')
    and exists (select 1 from public.mutual_matches m where m.id = meeting_rank.match_id and m.ended_at is null
      and actor in (m.first_user_id,m.second_user_id)
      and mutuals_private.eligible(m.first_user_id) and mutuals_private.eligible(m.second_user_id)
      and not mutuals_private.separated(m.first_user_id,m.second_user_id));
  return found;
end;
$$;

create function public.cached_meeting_rank(connection uuid, lookup text)
returns integer[] language sql stable security definer set search_path = '' as $$
  select r.slots from mutuals_private.meeting_rank r
    where r.user_id = auth.uid() and r.match_id = connection and r.fingerprint = lookup
      and r.requested_at > statement_timestamp() - interval '30 minutes'
      and mutuals_private.can_access_match(connection) and mutuals_private.ai_consent(auth.uid(),'meeting_gemini');
$$;

revoke all on function public.dismiss_meeting_notice(uuid), public.meeting_inventory(uuid,text,boolean),
  public.save_meeting_item(uuid,text,uuid,boolean), public.cached_meeting_rank(uuid,text),
  public.claim_meeting_rank(uuid,uuid,text), public.finish_meeting_rank(uuid,uuid,integer[])
from public, anon, authenticated, service_role;
grant execute on function public.dismiss_meeting_notice(uuid), public.meeting_inventory(uuid,text,boolean),
  public.save_meeting_item(uuid,text,uuid,boolean), public.cached_meeting_rank(uuid,text) to authenticated;
grant execute on function public.claim_meeting_rank(uuid,uuid,text), public.finish_meeting_rank(uuid,uuid,integer[]) to service_role;

create table mutuals_private.meeting_city_proposals (
  match_id uuid not null references public.mutual_matches on delete cascade,
  user_id uuid not null references auth.users on delete cascade,
  city text not null check (char_length(btrim(city)) between 1 and 70),
  primary key (match_id,user_id)
);
create function public.meeting_city(connection uuid, proposal text default null)
returns table (mine text, agreed text)
language plpgsql security definer set search_path = '' as $$
declare actor uuid := auth.uid(); own_city text;
begin
  if not mutuals_private.can_access_match(connection) then return; end if;
  if proposal is not null and char_length(btrim(proposal)) between 1 and 70
    and btrim(proposal) !~ '[[:digit:][:cntrl:]]' then
    insert into mutuals_private.meeting_city_proposals (match_id,user_id,city) values (connection,actor,btrim(proposal))
      on conflict (match_id,user_id) do update set city = excluded.city;
  end if;
  select p.city into own_city from mutuals_private.meeting_city_proposals p where p.match_id = connection and p.user_id = actor;
  return query select own_city, case when exists (
    select 1 from mutuals_private.meeting_city_proposals p where p.match_id = connection and p.user_id <> actor
      and lower(p.city) = lower(own_city)
  ) then own_city end;
end;
$$;
revoke all on function public.meeting_city(uuid,text) from public, anon, authenticated, service_role;
grant execute on function public.meeting_city(uuid,text) to authenticated;
