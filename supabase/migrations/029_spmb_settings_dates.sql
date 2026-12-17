-- Tanggal mulai dan selesai pendaftaran SPMB (diisi admin lewat kalender).
alter table public.spmb_settings
  add column if not exists start_date date,
  add column if not exists end_date date;

alter table public.spmb_settings
  drop constraint if exists spmb_settings_date_order;
alter table public.spmb_settings
  add constraint spmb_settings_date_order
  check (start_date is null or end_date is null or end_date >= start_date);

grant update (start_date, end_date) on public.spmb_settings to authenticated;
