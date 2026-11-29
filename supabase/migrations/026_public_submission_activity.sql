-- Catat kiriman dari pengunjung (pendaftaran SPMB dan surat masuk) ke
-- Aktivitas Terbaru di dashboard admin, plus perubahan status/hapus oleh admin.

-- 1) Kiriman publik: dicatat tanpa actor (dikirim lewat server, bukan admin).
create or replace function public.capture_public_submission_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  activity_title text;
begin
  if tg_table_name = 'spmb_applications' then
    activity_title := coalesce(nullif(new.full_name, ''), 'Pendaftar baru');
  elsif tg_table_name = 'incoming_letters' then
    activity_title := concat_ws(' — ', nullif(new.sender_name, ''), nullif(new.subject, ''));
  else
    activity_title := tg_argv[0];
  end if;

  insert into public.admin_activity_log (action, entity_type, entity_title, actor_id)
  values ('insert', tg_argv[0], left(coalesce(nullif(activity_title, ''), tg_argv[0]), 300), null);

  return null;
end;
$$;

revoke all on function public.capture_public_submission_activity() from public, anon, authenticated;

drop trigger if exists capture_public_submission_activity on public.spmb_applications;
create trigger capture_public_submission_activity
  after insert on public.spmb_applications
  for each row execute function public.capture_public_submission_activity('Pendaftaran SPMB');

drop trigger if exists capture_public_submission_activity on public.incoming_letters;
create trigger capture_public_submission_activity
  after insert on public.incoming_letters
  for each row execute function public.capture_public_submission_activity('Surat Masuk');

-- 2) Aktivitas admin: judul yang jelas untuk SPMB dan surat masuk.
create or replace function public.capture_school_admin_activity()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  changed_row jsonb;
  activity_title text;
  current_actor uuid;
begin
  current_actor := (select auth.uid());
  if current_actor is null or not (select public.is_school_admin()) then
    return null;
  end if;

  if tg_op = 'UPDATE' and to_jsonb(new) is not distinct from to_jsonb(old) then
    return null;
  end if;

  changed_row := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  activity_title := coalesce(
    nullif(changed_row ->> 'title', ''),
    nullif(changed_row ->> 'name', ''),
    nullif(changed_row ->> 'full_name', ''),
    nullif(changed_row ->> 'nickname', ''),
    tg_argv[0]
  );

  if tg_table_name = 'school_stats' then
    activity_title := tg_argv[0];
  elsif tg_table_name = 'school_gallery_items' then
    activity_title := concat(
      case when changed_row ->> 'media_type' = 'video' then 'Video YouTube: ' else 'Foto: ' end,
      activity_title
    );
  elsif tg_table_name = 'spmb_applications' then
    activity_title := case
      when tg_op = 'UPDATE' then concat(changed_row ->> 'full_name', ' — status: ', coalesce(changed_row ->> 'status', ''))
      else coalesce(nullif(changed_row ->> 'full_name', ''), tg_argv[0])
    end;
  elsif tg_table_name = 'incoming_letters' then
    activity_title := case
      when tg_op = 'UPDATE' then concat(changed_row ->> 'sender_name', ' — status: ', coalesce(changed_row ->> 'status', ''))
      else concat_ws(' — ', nullif(changed_row ->> 'sender_name', ''), nullif(changed_row ->> 'subject', ''))
    end;
  end if;

  insert into public.admin_activity_log (action, entity_type, entity_title, actor_id)
  values (lower(tg_op), tg_argv[0], left(coalesce(nullif(activity_title, ''), tg_argv[0]), 300), current_actor);

  return null;
end;
$$;

revoke all on function public.capture_school_admin_activity() from public, anon, authenticated;

drop trigger if exists capture_school_admin_activity on public.spmb_applications;
create trigger capture_school_admin_activity
  after update of status or delete on public.spmb_applications
  for each row execute function public.capture_school_admin_activity('Pendaftaran SPMB');

drop trigger if exists capture_school_admin_activity on public.incoming_letters;
create trigger capture_school_admin_activity
  after update of status or delete on public.incoming_letters
  for each row execute function public.capture_school_admin_activity('Surat Masuk');
