alter table public.consent_records drop constraint consent_records_purpose_check;
alter table public.consent_records add check (purpose in
  ('terms','privacy','recruitment_data_reuse','table_overlap_sharing','gemini_overlap_processing'));

create function mutuals_private.stamp_current_notice() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.user_id = auth.uid() and new.purpose in ('terms','privacy') then new.policy_version := '2026-12-11'; end if;
  return new;
end;
$$;
revoke all on function mutuals_private.stamp_current_notice() from public, anon, authenticated, service_role;
create trigger consent_current_notice before insert on public.consent_records
for each row execute function mutuals_private.stamp_current_notice();

create function mutuals_private.capture_consent_changes() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if new.share_table_overlaps then
      insert into public.consent_records (user_id, purpose, policy_version, granted)
      values (new.user_id, 'table_overlap_sharing', '2026-12-11', true);
    end if;
    if new.share_host_context then
      insert into public.consent_records (user_id, purpose, policy_version, granted)
      values (new.user_id, 'gemini_overlap_processing', '2026-12-11', true);
    end if;
  else
    if new.share_table_overlaps is distinct from old.share_table_overlaps then
      insert into public.consent_records (user_id, purpose, policy_version, granted)
      values (new.user_id, 'table_overlap_sharing', '2026-12-11', new.share_table_overlaps);
    end if;
    if new.share_host_context is distinct from old.share_host_context then
      insert into public.consent_records (user_id, purpose, policy_version, granted)
      values (new.user_id, 'gemini_overlap_processing', '2026-12-11', new.share_host_context);
    end if;
  end if;
  return new;
end;
$$;
revoke all on function mutuals_private.capture_consent_changes() from public, anon, authenticated, service_role;
create trigger consent_settings_history after insert or update of share_table_overlaps, share_host_context
on public.member_settings for each row execute function mutuals_private.capture_consent_changes();

create function mutuals_private.has_verified_account() returns boolean
language sql stable security definer set search_path = '' as $$
  select mutuals_private.verified_member((select auth.uid()));
$$;
revoke all on function mutuals_private.has_verified_account() from public, anon, authenticated, service_role;
grant execute on function mutuals_private.has_verified_account() to authenticated;
alter policy profile_photo_owner_read on storage.objects using (bucket_id = 'profile-photos'
  and name = (select auth.uid())::text || '/profile' and (select mutuals_private.has_verified_account()));
alter policy profile_photo_owner_insert on storage.objects with check (bucket_id = 'profile-photos'
  and name = (select auth.uid())::text || '/profile' and (select mutuals_private.has_verified_account()));
alter policy profile_photo_owner_update on storage.objects using (bucket_id = 'profile-photos'
  and name = (select auth.uid())::text || '/profile' and (select mutuals_private.has_verified_account()))
with check (bucket_id = 'profile-photos' and name = (select auth.uid())::text || '/profile'
  and (select mutuals_private.has_verified_account()));

create function public.my_account_export() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare actor uuid := auth.uid();
begin
  if not mutuals_private.has_verified_account() then raise exception 'Account access required' using errcode = '42501'; end if;
  return jsonb_build_object(
    'exported_at', statement_timestamp(),
    'account', (select jsonb_build_object('email', u.email, 'registered_at', u.created_at) from auth.users u where u.id = actor),
    'profile', (select to_jsonb(p) - array['id','user_id','photo_path'] from public.profiles p where p.user_id = actor),
    'draft', (select d.answers from public.onboarding_drafts d where d.user_id = actor),
    'preferences', (select to_jsonb(p) - 'user_id' from public.user_preferences p where p.user_id = actor),
    'settings', (select to_jsonb(s) - 'user_id' from public.member_settings s where s.user_id = actor),
    'languages', array(select l.language from public.user_languages l where l.user_id = actor order by l.language),
    'interests', array(select i.interest from public.user_interests i where i.user_id = actor order by i.interest),
    'consent_history', array(select jsonb_build_object('purpose', c.purpose, 'version', c.policy_version, 'granted', c.granted,
      'created_at', c.created_at) from public.consent_records c where c.user_id = actor order by c.created_at desc),
    'table_history', array(select jsonb_build_object('name', t.name, 'cycle_start', m.cycle_start, 'left_at', m.left_at)
      from public.table_members m join public.tables t on t.id = m.table_id where m.user_id = actor),
    'bookings', array(select jsonb_build_object('reference', b.id, 'experience', e.title, 'status', b.status, 'price_paise', b.price_paise,
      'created_at', b.created_at) from public.bookings b join public.experiences e on e.id = b.experience_id where b.user_id = actor),
    'passes', array(select jsonb_build_object('cycle_start', p.cycle_start, 'price_paise', p.price_paise, 'created_at', p.created_at)
      from public.extra_table_passes p where p.user_id = actor)
  );
end;
$$;
revoke all on function public.my_account_export() from public, anon, authenticated, service_role;
grant execute on function public.my_account_export() to authenticated;
