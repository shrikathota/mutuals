-- If a member accepts an invitation for an event they have already paid for, checkout is skipped,
-- so notify the sharer at accept time instead. Also send any notifications missed before this fix.

create or replace function public.respond_to_experience_invite(target_invite uuid, accept boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  invite public.experience_invites;
  event_name text;
  responder text;
  inserted boolean;
begin
  if accept is null or not mutuals_private.eligible(actor) then return false; end if;
  select * into invite from public.experience_invites where id = target_invite;
  if not found or invite.inviter_id = actor or not mutuals_private.is_table_member(invite.table_id)
    or mutuals_private.separated(actor, invite.inviter_id) then return false; end if;
  select e.title into event_name from public.experiences e
    where e.id = invite.experience_id and e.is_published and e.starts_at > clock_timestamp();
  if not found then return false; end if;
  insert into public.experience_invite_responses (invite_id, user_id, status)
    values (target_invite, actor, case when accept then 'accepted' else 'declined' end)
    on conflict (invite_id, user_id) do nothing;
  inserted := found;
  if inserted and accept and exists (select 1 from public.bookings b where b.experience_id = invite.experience_id
      and b.user_id = actor and b.status = 'simulated_confirmed') then
    select coalesce(p.display_name, 'A Table member') into responder from public.profiles p where p.user_id = actor;
    insert into public.notifications (user_id, kind, body) values (invite.inviter_id, 'invite_accepted',
      left(coalesce(responder, 'A Table member') || ' accepted your invitation to ' || event_name || '.', 500));
  end if;
  return inserted or (accept and exists (select 1 from public.experience_invite_responses r
    where r.invite_id = target_invite and r.user_id = actor and r.status = 'accepted'));
end;
$$;

insert into public.notifications (user_id, kind, body)
select i.inviter_id, 'invite_accepted',
  left(coalesce(p.display_name, 'A Table member') || ' accepted your invitation to ' || e.title || '.', 500)
from public.experience_invite_responses r
join public.experience_invites i on i.id = r.invite_id
join public.experiences e on e.id = i.experience_id
join public.bookings b on b.experience_id = i.experience_id and b.user_id = r.user_id and b.status = 'simulated_confirmed'
left join public.profiles p on p.user_id = r.user_id
where r.status = 'accepted' and i.inviter_id <> r.user_id
  and not mutuals_private.separated(r.user_id, i.inviter_id)
  and not exists (select 1 from public.notifications n where n.user_id = i.inviter_id and n.kind = 'invite_accepted'
    and n.body = left(coalesce(p.display_name, 'A Table member') || ' accepted your invitation to ' || e.title || '.', 500));
