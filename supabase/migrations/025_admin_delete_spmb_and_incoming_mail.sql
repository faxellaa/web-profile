-- Izinkan admin sekolah menghapus data pendaftar SPMB dan surat masuk
-- beserta berkas lampirannya dari halaman admin.

-- SPMB: sebelumnya hanya data lama tanpa nomor WhatsApp yang boleh dihapus.
grant delete on table public.spmb_applications to authenticated;

drop policy if exists "school admins delete SPMB applications without WhatsApp"
  on public.spmb_applications;
drop policy if exists "school admins delete SPMB applications"
  on public.spmb_applications;

create policy "school admins delete SPMB applications"
  on public.spmb_applications
  for delete
  to authenticated
  using (public.is_school_admin());

-- Surat masuk
grant delete on table public.incoming_letters to authenticated;

drop policy if exists "school admins delete incoming letters" on public.incoming_letters;
create policy "school admins delete incoming letters"
  on public.incoming_letters
  for delete
  to authenticated
  using (public.is_school_admin());

-- Lampiran surat masuk (bucket privat): admin boleh menghapus file.
drop policy if exists "school admins delete incoming mail attachments" on storage.objects;
create policy "school admins delete incoming mail attachments"
  on storage.objects
  for delete
  to authenticated
  using (bucket_id = 'incoming-mail-attachments' and public.is_school_admin());
