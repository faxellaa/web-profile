-- Kolom alamat calon siswa pada pendaftaran SPMB.
-- Dibuat nullable agar data pendaftar lama (sebelum kolom ini ada) tetap valid.
alter table public.spmb_applications
  add column if not exists address text;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'spmb_applications_address_length'
      and conrelid = 'public.spmb_applications'::regclass
  ) then
    alter table public.spmb_applications
      add constraint spmb_applications_address_length
      check (address is null or char_length(address) between 1 and 500);
  end if;
end;
$$;
