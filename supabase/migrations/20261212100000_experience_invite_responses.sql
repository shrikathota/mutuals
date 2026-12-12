-- Members accept or decline experience invitations shared with their Table.
-- A decline hides the invitation for that member only and does not notify the sharer.
-- An accept keeps it on the member's Experiences page as an accepted plan and notifies the sharer.

create table public.experience_invite_responses (
  invite_id uuid not null references public.experience_invites(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  status text not null check (status in ('accepted', 'declined')),
  created_at timestamptz not null default now(),
  primary key (invite_id, user_id)
);
alter table public.experience_invite_responses enable row level security;
revoke all on public.experience_invite_responses from public, anon, authenticated, service_role;

alter table public.notifications drop constraint notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check check (kind in
  ('table_assigned', 'day_prompt', 'picks_open', 'mutual_match', 'booking_confirmed', 'invite_accepted'));

drop function public.my_table_experience_invites(uuid);
create function public.my_table_experience_invites(target_table uuid)
returns table (id uuid, experience_id uuid, title text, author text, is_demo boolean, is_mine boolean, accepted boolean)
language sql stable security definer set search_path = '' as $$
  select i.id, e.id, e.title, coalesce(p.display_name, 'Table member'), e.is_demo,
    i.inviter_id = auth.uid(), coalesce(r.status = 'accepted', false)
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

create function public.respond_to_experience_invite(target_invite uuid, accept boolean)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  actor uuid := auth.uid();
  invite public.experience_invites;
  event_name text;
  responder text;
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
  if not found then return false; end if;
  if accept then
    select coalesce(p.display_name, 'A Table member') into responder from public.profiles p where p.user_id = actor;
    insert into public.notifications (user_id, kind, body) values (invite.inviter_id, 'invite_accepted',
      left(coalesce(responder, 'A Table member') || ' accepted your invitation to ' || event_name || '.', 500));
  end if;
  return true;
end;
$$;
revoke all on function public.respond_to_experience_invite(uuid, boolean) from public, anon, authenticated, service_role;
grant execute on function public.respond_to_experience_invite(uuid, boolean) to authenticated;
