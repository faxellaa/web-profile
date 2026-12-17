-- Pengaturan buka/tutup pendaftaran SPMB yang dikelola admin.
create table if not exists public.spmb_settings (
  id smallint primary key default 1 check (id = 1),
  is_open boolean not null default false,
  period_label text not null default 'Juni – Juli',
  updated_at timestamptz not null default now()
);

insert into public.spmb_settings (id, is_open, period_label)
values (1, false, 'Juni – Juli')
on conflict (id) do nothing;

alter table public.spmb_settings enable row level security;
revoke all on public.spmb_settings from public, anon, authenticated;
grant select on public.spmb_settings to anon, authenticated;
grant update (is_open, period_label, updated_at) on public.spmb_settings to authenticated;

drop policy if exists "anyone reads SPMB settings" on public.spmb_settings;
create policy "anyone reads SPMB settings"
  on public.spmb_settings for select
  to anon, authenticated
  using (true);

drop policy if exists "school admins update SPMB settings" on public.spmb_settings;
create policy "school admins update SPMB settings"
  on public.spmb_settings for update
  to authenticated
  using ((select public.is_school_admin()))
  with check ((select public.is_school_admin()));
