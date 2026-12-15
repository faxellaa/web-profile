-- Menghapus data dummy seminar KP (hanya baris dummy, data asli tidak tersentuh).
begin;
delete from public.spmb_applications where nik like '330299%';
delete from public.incoming_letters where contact in ('6281327745102', '6285726601457', '6281390824471', '6282136670328', '6285642217789', '6287823390154', '6281225560913', '6285879904326');
commit;
