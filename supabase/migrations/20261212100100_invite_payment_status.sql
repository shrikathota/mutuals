-- An accepted invitation counts as accepted only after the member completes the demo payment.
-- Until then it is listed as in progress. The sharer is notified when the payment completes, not on the Accept click.

drop function public.my_table_experience_invites(uuid);
create function public.my_table_experience_invites(target_table uuid)
returns table (id uuid, experience_id uuid, title text, author text, is_demo boolean, is_mine boolean, accepted boolean, paid boolean)
language sql stable security definer set search_path = '' as $$
  select i.id, e.id, e.title, coalesce(p.display_name, 'Table member'), e.is_demo,
    i.inviter_id = auth.uid(), coalesce(r.status = 'accepted', false),
    exists (select 1 from public.bookings b where b.experience_id = e.id and b.user_id = auth.uid() and b.status = 'simulated_confirmed')
  from public.experience_invites i
  join public.experiences e on e.id = i.experience_id
  join public.profiles p on p.user_id = i.inviter_id
  left join public.experience_invite_responses r on r.invite_id = i.id and r.user_id = auth.uid()
  where i.table_id = target_table and e.is_published and e.starts_at > statement_timestamp()
    and mutuals_private.is_table_member(target_table)
    and not mutuals_private.separated(auth.uid(), i.inviter_id)
    and r.status is distinct from 'declined'
  order by i.created_at desc, i.id limit 40;
$$;
revoke all on function public.my_table_experience_invites(uuid) from public, anon, authenticated, service_role;
grant execute on function public.my_table_experience_invites(uuid) to authenticated;

create or replace function public.respond_to_experience_invite(target_invite uuid, accept boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  invite public.experience_invites;
begin
  if accept is null or not mutuals_private.eligible(actor) then return false; end if;
  select * into invite from public.experience_invites where id = target_invite;
  if not found or invite.inviter_id = actor or not mutuals_private.is_table_member(invite.table_id)
    or mutuals_private.separated(actor, invite.inviter_id) then return false; end if;
  perform 1 from public.experiences e
    where e.id = invite.experience_id and e.is_published and e.starts_at > clock_timestamp();
  if not found then return false; end if;
  insert into public.experience_invite_responses (invite_id, user_id, status)
    values (target_invite, actor, case when accept then 'accepted' else 'declined' end)
    on conflict (invite_id, user_id) do nothing;
  -- Accepting again (e.g. returning to finish payment) is fine; a declined invite stays declined.
  return found or (accept and exists (select 1 from public.experience_invite_responses r
    where r.invite_id = target_invite and r.user_id = actor and r.status = 'accepted'));
end;
$$;

create or replace function public.checkout_experience(target_experience uuid, request_key uuid, reviewed_price integer)
returns uuid language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  offer public.experiences;
  booking public.bookings;
  responder text;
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
  select coalesce(p.display_name, 'A Table member') into responder from public.profiles p where p.user_id = actor;
  insert into public.notifications (user_id, kind, body)
    select distinct i.inviter_id, 'invite_accepted',
      left(coalesce(responder, 'A Table member') || ' accepted your invitation to ' || offer.title || '.', 500)
    from public.experience_invite_responses r
    join public.experience_invites i on i.id = r.invite_id
    where r.user_id = actor and r.status = 'accepted' and i.experience_id = target_experience
      and i.inviter_id <> actor and not mutuals_private.separated(actor, i.inviter_id);
  return booking.id;
end;
$$;
