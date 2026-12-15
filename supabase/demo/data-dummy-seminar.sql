-- Data dummy untuk presentasi seminar KP.
-- Jalankan sekali di Supabase → SQL Editor → New query → Run.
-- Untuk menghapusnya lagi, jalankan supabase/demo/hapus-data-dummy-seminar.sql.
-- Semua NIK dummy diawali 330299 ; surat dummy dikenali dari nomor WhatsApp pengirimnya.

begin;

insert into public.spmb_applications
  (full_name, nickname, school_origin, birth_place, birth_date, nik, address, guardian_whatsapp, status, submitted_at, updated_at)
values
  ('Muhammad Rafa Aditya',   'Rafa',   'SD Negeri 1 Kembaran',          'Banyumas',   '2014-03-12', '3302990312140001', 'Jl. Raya Kembaran RT 02/RW 03, Kembaran, Banyumas',          '6281225841301', 'Diterima',     '2026-10-20 08:15+07', '2026-10-28 09:00+07'),
  ('Aisyah Nur Rahmawati',   'Aisyah', 'SD Muhammadiyah Kembaran',      'Purwokerto', '2014-07-25', '3302996507140002', 'Desa Ledug RT 01/RW 02, Kembaran, Banyumas',                  '6285640312877', 'Diterima',     '2026-10-22 10:42+07', '2026-10-30 10:15+07'),
  ('Fajar Satria Nugroho',   'Fajar',  'SD Negeri 2 Dukuhwaluh',        'Banyumas',   '2013-11-04', '3302990411130003', 'Desa Dukuhwaluh RT 04/RW 01, Kembaran, Banyumas',             '6281390457712', 'Diterima',     '2026-10-25 13:20+07', '2026-11-02 08:40+07'),
  ('Nabila Putri Azzahra',   'Nabila', 'MI Muhammadiyah Bojongsari',    'Banyumas',   '2014-01-18', '3302995801140004', 'Desa Bojongsari RT 03/RW 04, Kembaran, Banyumas',             '6287731205566', 'Diverifikasi', '2026-11-03 09:05+07', '2026-11-10 11:30+07'),
  ('Rizky Maulana Akbar',    'Rizky',  'SD Negeri 1 Karangsoka',        'Banyumas',   '2014-05-30', '3302993005140005', 'Desa Karangsoka RT 02/RW 05, Kembaran, Banyumas',             '6282137784590', 'Diverifikasi', '2026-11-08 15:48+07', '2026-11-15 09:20+07'),
  ('Salsabila Khairunnisa',  'Salsa',  'SD Negeri 1 Purbadana',         'Cilacap',    '2014-09-09', '3302994909140006', 'Desa Purbadana RT 01/RW 01, Kembaran, Banyumas',              '6285728836014', 'Diverifikasi', '2026-11-14 19:10+07', '2026-11-21 10:05+07'),
  ('Dimas Arya Pratama',     'Dimas',  'SD Negeri 3 Tambaksari Kidul',  'Banyumas',   '2013-12-21', '3302992112130007', 'Desa Tambaksari Kidul RT 05/RW 02, Kembaran, Banyumas',       '6281326690231', 'Baru',         '2026-11-27 07:55+07', '2026-11-27 07:55+07'),
  ('Zahra Aulia Fitriani',   'Zahra',  'MI Ma''arif Linggasari',        'Banyumas',   '2014-04-02', '3302994204140008', 'Desa Linggasari RT 03/RW 03, Kembaran, Banyumas',             '6289526617748', 'Baru',         '2026-12-02 16:30+07', '2026-12-02 16:30+07'),
  ('Ahmad Fauzan Hidayat',   'Fauzan', 'SD Negeri 1 Sambeng Kulon',     'Purbalingga','2014-08-16', '3302991608140009', 'Desa Sambeng Kulon RT 02/RW 01, Kembaran, Banyumas',         '6285290043315', 'Baru',         '2026-12-07 11:12+07', '2026-12-07 11:12+07'),
  ('Keisha Ramadhani',       'Keisha', 'SD Muhammadiyah Kembaran',      'Banyumas',   '2014-06-11', '3302995106140010', 'Desa Pliken RT 04/RW 02, Kembaran, Banyumas',                 '6281575502849', 'Baru',         '2026-12-11 20:05+07', '2026-12-11 20:05+07'),
  ('Bagas Wicaksono',        'Bagas',  'SD Negeri 2 Kramat',            'Banyumas',   '2014-02-27', '3302992702140011', 'Desa Kramat RT 01/RW 04, Kembaran, Banyumas',                 '6287837219960', 'Baru',         '2026-12-14 09:40+07', '2026-12-14 09:40+07'),
  ('Annisa Larasati',        'Laras',  'SD Negeri 1 Bantarwuni',        'Banyumas',   '2014-10-08', '3302994810140012', 'Desa Bantarwuni RT 03/RW 01, Kembaran, Banyumas',             '6282226504187', 'Baru',         '2026-12-15 18:25+07', '2026-12-15 18:25+07');

insert into public.incoming_letters
  (sender_name, institution, contact, letter_number, letter_date, recipient, subject, summary, status, submitted_at, updated_at)
values
  ('Dr. Hendra Kusuma, M.Kom.', 'Universitas Muhammadiyah Purwokerto', '6281327745102', '045/FT-UMP/X/2026', '2026-10-19', 'Kepala Sekolah', 'Permohonan Izin Kerja Praktik',
   'Permohonan izin pelaksanaan Kerja Praktik mahasiswa Program Studi Teknik Informatika di SMP Muhammadiyah Kembaran selama dua bulan.', 'Selesai', '2026-10-20 09:30+07', '2026-10-23 10:00+07'),
  ('Sri Wahyuni, S.Pd.', 'Dinas Pendidikan dan Kebudayaan Kab. Banyumas', '6285726601457', '421/1187/X/2026', '2026-10-28', 'Kepala Sekolah', 'Undangan Sosialisasi SPMB 2027',
   'Undangan sosialisasi petunjuk teknis Sistem Penerimaan Murid Baru (SPMB) tahun ajaran 2027/2028 bagi kepala SMP se-Kabupaten Banyumas.', 'Selesai', '2026-10-29 08:10+07', '2026-11-01 09:15+07'),
  ('Agus Santoso', 'Puskesmas Kembaran I', '6281390824471', '440/312/XI/2026', '2026-11-05', 'Waka Kesiswaan', 'Pemberitahuan Imunisasi dan Pemeriksaan Kesehatan',
   'Pemberitahuan jadwal pemeriksaan kesehatan dan imunisasi rutin bagi siswa kelas VII pada pekan kedua November 2026.', 'Selesai', '2026-11-06 10:45+07', '2026-11-12 13:00+07'),
  ('Ust. Ahmad Syarifuddin', 'PCM Kembaran', '6282136670328', '017/PCM/XI/2026', '2026-11-17', 'Kepala Sekolah', 'Undangan Pengajian Ahad Pagi',
   'Undangan kepada guru dan karyawan untuk menghadiri pengajian Ahad pagi Pimpinan Cabang Muhammadiyah Kembaran.', 'Diproses', '2026-11-18 14:20+07', '2026-11-19 08:30+07'),
  ('Rina Oktaviani', 'Komite Sekolah SMP Muhammadiyah Kembaran', '6285642217789', '009/KS/XI/2026', '2026-11-26', 'Kepala Sekolah', 'Usulan Rapat Pleno Komite',
   'Usulan pelaksanaan rapat pleno komite sekolah untuk membahas program semester genap dan rencana kegiatan akhir tahun.', 'Diproses', '2026-11-27 19:05+07', '2026-11-29 09:00+07'),
  ('Bayu Prasetyo', 'Kwartir Ranting Kembaran', '6287823390154', '112/Kwaran/XII/2026', '2026-12-04', 'Pembina Hizbul Wathan', 'Undangan Perkemahan Bersama',
   'Undangan mengikuti kegiatan perkemahan bersama tingkat kecamatan untuk anggota Hizbul Wathan dan Pramuka.', 'Baru', '2026-12-05 11:35+07', '2026-12-05 11:35+07'),
  ('Dewi Lestari', 'Bank Syariah Indonesia KCP Sokaraja', '6281225560913', '231/BSI-SKJ/XII/2026', '2026-12-10', 'Bendahara Sekolah', 'Penawaran Program Tabungan Pelajar',
   'Penawaran kerja sama program tabungan pelajar SimPel untuk siswa SMP Muhammadiyah Kembaran.', 'Baru', '2026-12-11 13:50+07', '2026-12-11 13:50+07'),
  ('Lutfi Hakim', 'SMP Negeri 1 Kembaran', '6285879904326', '800/341/XII/2026', '2026-12-14', 'Waka Kurikulum', 'Undangan Lomba Cerdas Cermat Antarsekolah',
   'Undangan mengirimkan perwakilan siswa dalam lomba cerdas cermat antarsekolah tingkat kecamatan.', 'Baru', '2026-12-15 08:20+07', '2026-12-15 08:20+07');

commit;
