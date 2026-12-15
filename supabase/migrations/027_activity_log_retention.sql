-- Hapus otomatis riwayat Aktivitas Terbaru yang lebih lama dari 7 hari.
-- Hanya menghapus catatan riwayat di admin_activity_log, BUKAN data pendaftar
-- SPMB, surat masuk, atau konten sekolah.

create extension if not exists pg_cron;

create or replace function public.purge_old_admin_activity()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.admin_activity_log
  where created_at < now() - interval '7 days';
$$;

revoke all on function public.purge_old_admin_activity() from public, anon, authenticated;

-- Jadwal harian pukul 00.00 WIB (17.00 UTC).
select cron.unschedule('purge-admin-activity-log')
where exists (select 1 from cron.job where jobname = 'purge-admin-activity-log');

select cron.schedule(
  'purge-admin-activity-log',
  '0 17 * * *',
  $$select public.purge_old_admin_activity();$$
);

-- Bersihkan sekali sekarang.
select public.purge_old_admin_activity();
