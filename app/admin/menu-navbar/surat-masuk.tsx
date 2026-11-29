'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronLeft, ChevronRight, Download, Mail, Trash2 } from 'lucide-react';
import { useLang } from '@/lib/i18n';
import { supabase } from '@/lib/supabase';
import { exportAdminReportToPdf, type AdminReport } from '@/lib/admin-report-pdf';
import { exportAdminReportToDocx } from '@/lib/admin-report-docx';
import { exportAdminReportToXlsx } from '@/lib/admin-report-xlsx';
import AdminNavbar from '../components/navbar';
import AdminStatBox from '../components/AdminStatBox';
import useConfirmDialog from '../components/useConfirmDialog';
import AdminFormModal from '../components/AdminFormModal';
import AdminExportMenu, { type ExportFormat } from '../components/AdminExportMenu';

type LetterStatus = 'Baru' | 'Diproses' | 'Selesai';
type StatusFilter = 'Semua' | LetterStatus;

type IncomingLetter = {
  id: string;
  sender_name: string;
  institution: string;
  contact: string;
  letter_number: string;
  letter_date: string | null;
  recipient: string;
  subject: string;
  summary: string;
  attachment_path: string | null;
  attachment_name: string | null;
  status: LetterStatus;
  submitted_at: string;
};

type ReportRow = Pick<
  IncomingLetter,
  | 'sender_name'
  | 'institution'
  | 'contact'
  | 'letter_number'
  | 'letter_date'
  | 'recipient'
  | 'subject'
  | 'summary'
  | 'attachment_path'
  | 'attachment_name'
  | 'status'
  | 'submitted_at'
>;

const PAGE_SIZE = 5;
const reportDate = (value: string | Date, withTime = false) => {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  const pad = (n: number) => String(n).padStart(2, '0');
  const day = `${pad(date.getDate())}-${pad(date.getMonth() + 1)}-${date.getFullYear()}`;
  return withTime ? `${day} ${pad(date.getHours())}.${pad(date.getMinutes())}` : day;
};
const EXPORT_BATCH_SIZE = 500;
const SIGNED_URL_EXPIRY_SECONDS = 30 * 24 * 60 * 60;
const SIGNED_URL_BATCH_SIZE = 100;
const statuses = ['Baru', 'Diproses', 'Selesai'] as const;

function letterStatusLabel(status: LetterStatus, t: (id: string, en: string) => string): string {
  if (status === 'Baru') return t('Baru', 'New');
  if (status === 'Diproses') return t('Diproses', 'In progress');
  return t('Selesai', 'Completed');
}

export default function AdminSuratMasukPage() {
  const router = useRouter();
  const { t } = useLang();
  const { confirmAction, confirmDialog } = useConfirmDialog();
  const [letters, setLetters] = useState<IncomingLetter[]>([]);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('Semua');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [filteredCount, setFilteredCount] = useState(0);
  const [totalLetters, setTotalLetters] = useState(0);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [busyId, setBusyId] = useState('');
  const [busyAttachmentPath, setBusyAttachmentPath] = useState('');
  const [exporting, setExporting] = useState<'' | ExportFormat>('');
  const [selectedLetter, setSelectedLetter] = useState<IncomingLetter | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let active = true;

    const loadLetters = async () => {
      setLoading(true);
      setErrorMessage('');

      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) {
        console.error('Failed to read incoming mail admin session:', sessionError);
        if (active) {
          setErrorMessage(t('Sesi admin tidak dapat diverifikasi.', 'The admin session could not be verified.'));
          setLoading(false);
        }
        return;
      }
      if (!sessionData.session) {
        router.replace('/admin/login');
        return;
      }

      let query = supabase
        .from('incoming_letters')
        .select('id,sender_name,institution,contact,letter_number,letter_date,recipient,subject,summary,attachment_path,attachment_name,status,submitted_at', { count: 'exact' })
        .order('submitted_at', { ascending: false })
        .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);
      if (statusFilter !== 'Semua') query = query.eq('status', statusFilter);
      if (search.trim()) query = query.ilike('sender_name', `%${search.trim()}%`);

      const [lettersResult, totalResult] = await Promise.all([
        query,
        supabase.from('incoming_letters').select('id', { count: 'exact', head: true }),
      ]);

      if (lettersResult.error) {
        console.error('Failed to load incoming mail:', lettersResult.error);
        if (active) setErrorMessage(t('Data surat masuk belum dapat dimuat.', 'Incoming mail could not be loaded.'));
      } else if (active) {
        setLetters(lettersResult.data || []);
        setFilteredCount(lettersResult.count || 0);
      }

      if (totalResult.error) {
        console.error('Failed to count incoming mail:', totalResult.error);
        if (active) setErrorMessage(t('Jumlah surat masuk belum dapat dihitung.', 'The number of incoming letters could not be counted.'));
      } else if (active) {
        setTotalLetters(totalResult.count || 0);
      }

      if (active) setLoading(false);
    };

    void loadLetters();
    return () => { active = false; };
  }, [page, reloadKey, router, search, statusFilter, t]);

  const deleteLetter = async (letter: IncomingLetter) => {
    if (!await confirmAction(t(
      `Hapus permanen surat dari ${letter.sender_name} (perihal: ${letter.subject})? Lampirannya juga akan dihapus dan tindakan ini tidak dapat dibatalkan.`,
      `Permanently delete the letter from ${letter.sender_name} (subject: ${letter.subject})? Its attachment will also be deleted, and this cannot be undone.`,
    ))) return;

    setBusyId(letter.id);
    setErrorMessage('');

    try {
      const { data, error } = await supabase
        .from('incoming_letters')
        .delete()
        .eq('id', letter.id)
        .select('id')
        .maybeSingle();

      if (error) {
        console.error('Failed to delete incoming letter:', error);
        setErrorMessage(t('Surat masuk belum berhasil dihapus.', 'The incoming letter could not be deleted.'));
        return;
      }
      if (!data) {
        setErrorMessage(t('Surat tidak ditemukan. Muat ulang daftar lalu coba lagi.', 'The letter was not found. Reload the list and try again.'));
        return;
      }

      setSelectedLetter((current) => current?.id === letter.id ? null : current);
      if (letters.length === 1 && page > 0) {
        setPage((current) => current - 1);
      } else {
        setReloadKey((current) => current + 1);
      }

      if (letter.attachment_path) {
        const { error: storageError } = await supabase.storage
          .from('incoming-mail-attachments')
          .remove([letter.attachment_path]);
        if (storageError) {
          console.error('Failed to remove deleted incoming letter attachment:', storageError);
          setErrorMessage(t(
            `Surat sudah dihapus, tetapi lampirannya belum terhapus. Hubungi administrator dan sebutkan ID ${letter.id}.`,
            `The letter was deleted, but its attachment could not be removed. Contact an administrator and provide ID ${letter.id}.`,
          ));
        }
      }
    } catch (error) {
      console.error('Unexpected error while deleting an incoming letter:', error);
      setErrorMessage(t('Terjadi kesalahan saat menghapus surat masuk.', 'An error occurred while deleting the incoming letter.'));
    } finally {
      setBusyId('');
    }
  };

  const updateStatus = async (letter: IncomingLetter, status: LetterStatus) => {
    setBusyId(letter.id);
    setErrorMessage('');

    try {
      const { error } = await supabase
        .from('incoming_letters')
        .update({ status, updated_at: new Date().toISOString() })
        .eq('id', letter.id);

      if (error) {
        console.error('Failed to update incoming mail status:', error);
        setErrorMessage(t('Status surat belum berhasil diperbarui.', 'The letter status could not be updated.'));
        return;
      }

      setLetters((current) => current.map((item) => item.id === letter.id ? { ...item, status } : item));
    } catch (error) {
      console.error('Unexpected error while updating incoming mail status:', error);
      setErrorMessage(t('Terjadi kesalahan saat memperbarui status surat.', 'An error occurred while updating the letter status.'));
    } finally {
      setBusyId('');
    }
  };

  const downloadAttachment = async (path: string) => {
    setBusyAttachmentPath(path);
    setErrorMessage('');

    try {
      const { data, error } = await supabase.storage.from('incoming-mail-attachments').download(path);
      if (error) {
        console.error('Failed to download incoming mail attachment:', error);
        setErrorMessage(t('Lampiran gagal diunduh. Pastikan akun Anda memiliki akses admin.', 'The attachment could not be downloaded. Confirm that your account has admin access.'));
        return;
      }

      const objectUrl = URL.createObjectURL(data);
      const anchor = document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = path.split('/').pop() || 'lampiran-surat';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch (error) {
      console.error('Unexpected error while downloading incoming mail attachment:', error);
      setErrorMessage(t('Terjadi kesalahan saat mengunduh lampiran.', 'An error occurred while downloading the attachment.'));
    } finally {
      setBusyAttachmentPath('');
    }
  };

  const exportReport = async (format: ExportFormat) => {
    setExporting(format);
    setErrorMessage('');

    try {
      const allLetters: ReportRow[] = [];
      for (let offset = 0; ; offset += EXPORT_BATCH_SIZE) {
        const { data, error } = await supabase
          .from('incoming_letters')
          .select('sender_name,institution,contact,letter_number,letter_date,recipient,subject,summary,attachment_path,attachment_name,status,submitted_at')
          .order('submitted_at', { ascending: false })
          .range(offset, offset + EXPORT_BATCH_SIZE - 1);

        if (error) {
          console.error('Failed to export incoming mail report:', error);
          setErrorMessage(t('Laporan surat masuk gagal dibuat. Coba lagi.', 'The incoming mail report could not be created. Please try again.'));
          return;
        }

        const batch = data || [];
        allLetters.push(...batch);
        if (batch.length < EXPORT_BATCH_SIZE) break;
      }

      const lettersWithAttachments = allLetters.filter((letter) => letter.attachment_path);
      const signedUrls = new Map<string, string>();
      for (let offset = 0; offset < lettersWithAttachments.length; offset += SIGNED_URL_BATCH_SIZE) {
        const batch = lettersWithAttachments.slice(offset, offset + SIGNED_URL_BATCH_SIZE);
        const paths = batch.map((letter) => letter.attachment_path).filter((path): path is string => Boolean(path));
        const { data, error } = await supabase
          .storage
          .from('incoming-mail-attachments')
          .createSignedUrls(paths, SIGNED_URL_EXPIRY_SECONDS);

        if (error) {
          console.error('Failed to create signed incoming mail attachment links:', error);
          setErrorMessage(t('Tautan unduh lampiran gagal dibuat. Coba lagi.', 'Download links for attachments could not be created. Please try again.'));
          return;
        }

        for (const item of data || []) {
          if (item.error || !item.path || !item.signedUrl) {
            console.error('Supabase returned an invalid signed incoming mail attachment link:', item.error);
            setErrorMessage(t('Salah satu tautan unduh lampiran tidak berhasil dibuat.', 'A download link for one of the attachments could not be created.'));
            return;
          }
          signedUrls.set(item.path, item.signedUrl);
        }

        if (paths.some((path) => !signedUrls.has(path))) {
          setErrorMessage(t('Tautan unduh salah satu lampiran tidak tersedia.', 'A download link for one of the attachments is unavailable.'));
          return;
        }
      }

      const report: AdminReport = {
        title: 'Laporan Data Surat Masuk',
        fileName: `surat-masuk-${new Date().toISOString().slice(0, 10)}`,
        period: `Periode: Keseluruhan Data / ${new Date().toLocaleDateString('id-ID', { dateStyle: 'long' })}`,
        signerRole: 'Petugas Tata Usaha',
        columns: [
          { header: 'No.', width: 7, align: 'center' },
          { header: 'Tgl Diterima', width: 15, align: 'center' },
          { header: 'Nama Pengirim', width: 20 },
          { header: 'Instansi / Organisasi', width: 20 },
          { header: 'No. WhatsApp', width: 21 },
          { header: 'No. Surat', width: 16 },
          { header: 'Tgl Surat', width: 15, align: 'center' },
          { header: 'Ditujukan Kepada', width: 18 },
          { header: 'Perihal', width: 24 },
          { header: 'Ringkasan / Isi Surat', width: 44 },
          { header: 'Lampiran', width: 24 },
          { header: 'Status', width: 13, align: 'center' },
        ],
        rows: allLetters.map((letter, index) => {
          const attachment = letter.attachment_path
            ? {
              text: letter.attachment_name || t('Unduh lampiran', 'Download attachment'),
              hyperlink: signedUrls.get(letter.attachment_path),
              tooltip: t('Tautan berlaku selama 30 hari', 'Link expires in 30 days'),
            }
            : '—';
          return [
            String(index + 1),
            reportDate(letter.submitted_at, true),
            letter.sender_name,
            letter.institution,
            letter.contact,
            letter.letter_number,
            letter.letter_date ? reportDate(`${letter.letter_date}T00:00:00`) : '—',
            letter.recipient,
            letter.subject,
            letter.summary,
            attachment,
            letterStatusLabel(letter.status, t),
          ];
        }),
      };

      if (format === 'docx') await exportAdminReportToDocx(report);
      else if (format === 'xlsx') await exportAdminReportToXlsx(report);
      else await exportAdminReportToPdf(report);
    } catch (error) {
      console.error('Unexpected error while creating the incoming mail report:', error);
      setErrorMessage(t('Terjadi kesalahan saat membuat laporan surat masuk.', 'An error occurred while creating the incoming mail report.'));
    } finally {
      setExporting('');
    }
  };

  const totalPages = Math.max(1, Math.ceil(filteredCount / PAGE_SIZE));

  return (
    <div className="min-h-screen bg-slate-50 p-3 text-slate-800 dark:bg-slate-950 dark:text-slate-100 sm:p-6">
      <div className="mx-auto max-w-6xl space-y-7 pt-20 sm:pt-24">
        <AdminNavbar />
        <header className="flex flex-col gap-4 border-b border-slate-200/70 pb-5 dark:border-white/10 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-600 dark:text-sky-400">{t('Layanan Publik', 'Public Services')}</p>
            <h1 className="mt-2 text-2xl font-black text-blue-950 dark:text-white sm:text-3xl">{t('Surat Masuk', 'Incoming Mail')}</h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500 dark:text-slate-400">
              {t('Kelola surat masuk langsung di admin. Data baru disimpan di database sekolah, bukan spreadsheet online.', 'Manage incoming mail in the admin panel. New submissions are stored in the school database, not an online spreadsheet.')}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 sm:justify-end">
            <AdminStatBox icon={Mail} value={totalLetters} label={t('Total surat', 'Total letters')} />
            <AdminExportMenu exporting={exporting} onExport={(format) => void exportReport(format)} />
          </div>
        </header>

        {errorMessage && (
          <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-400/20 dark:bg-red-400/10 dark:text-red-200">
            {errorMessage}
          </p>
        )}

        <section className="overflow-hidden rounded-xl border border-slate-200/80 bg-white/85 shadow-sm dark:border-white/10 dark:bg-white/[0.04]">
          <div className="grid gap-3 border-b border-slate-200/80 p-3 dark:border-white/10 sm:grid-cols-[minmax(0,1fr)_14rem_auto] sm:items-end sm:p-4">
          <label className="grid gap-2 text-xs font-bold text-slate-600 dark:text-slate-300">
            {t('Cari nama pengirim', 'Search sender name')}
            <input
              type="search"
              value={search}
              onChange={(event) => { setSearch(event.target.value); setPage(0); }}
              placeholder={t('Ketik nama pengirim…', 'Type a sender name…')}
              className="min-h-10 rounded-lg border border-slate-300/80 bg-white px-3 text-base font-normal text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-white/15 dark:bg-slate-950 dark:text-white sm:text-sm"
            />
          </label>
          <label className="grid gap-2 text-xs font-bold text-slate-600 dark:text-slate-300">
            {t('Status surat', 'Letter status')}
            <select
              value={statusFilter}
              onChange={(event) => { setStatusFilter(event.target.value as StatusFilter); setPage(0); }}
              className="min-h-10 rounded-lg border border-slate-300/80 bg-white px-3 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-white/15 dark:bg-slate-950 dark:text-white"
            >
              <option value="Semua">{t('Semua status', 'All statuses')}</option>
              {statuses.map((status) => <option key={status} value={status}>{letterStatusLabel(status, t)}</option>)}
            </select>
          </label>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {filteredCount} {t('surat', 'letters')}
          </p>
          </div>

        {loading ? (
          <div className="admin-loading" role="status"><span>{t('Memuat surat masuk…', 'Loading incoming mail…')}</span></div>
        ) : letters.length === 0 ? (
          <p className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            {t('Belum ada surat masuk yang sesuai.', 'No matching incoming letters were found.')}
          </p>
        ) : (
          <div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] table-fixed border-collapse text-left">
                <thead className="border-b border-slate-200/80 text-[11px] font-bold text-slate-500 dark:border-white/10 dark:text-slate-400">
                  <tr>
                    <th scope="col" className="w-12 px-3 py-3">{t('No.', 'No.')}</th>
                    <th scope="col" className="w-48 px-4 py-3">{t('Tanggal diterima', 'Received')}</th>
                    <th scope="col" className="px-4 py-3">{t('Pengirim / perihal', 'Sender / subject')}</th>
                    <th scope="col" className="w-[22rem] px-4 py-3 text-right">{t('Status surat', 'Letter status')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/80 dark:divide-white/10">
                  {letters.map((letter, index) => {
                    return (
                      <tr key={letter.id} className="transition-colors hover:bg-slate-50/70 dark:hover:bg-white/[0.03]">
                          <td className="px-3 py-3 align-middle text-xs font-medium text-slate-500 dark:text-slate-400">
                            {page * PAGE_SIZE + index + 1}
                          </td>
                          <td className="px-4 py-3 align-middle text-xs font-medium text-slate-500 dark:text-slate-400">
                            {new Date(letter.submitted_at).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}
                          </td>
                          <td className="min-w-0 px-4 py-3 align-middle">
                            <p className="break-words text-sm font-bold text-slate-950 dark:text-white">{letter.sender_name}</p>
                            <p className="mt-0.5 break-words text-xs text-slate-500 dark:text-slate-400">{letter.subject}</p>
                          </td>
                          <td className="px-4 py-3 align-middle">
                            <div className="flex items-center justify-end gap-2">
                              <label className="sr-only" htmlFor={`letter-status-${letter.id}`}>
                                {t(`Status surat dari ${letter.sender_name}`, `Letter status for ${letter.sender_name}`)}
                              </label>
                              <select
                                id={`letter-status-${letter.id}`}
                                value={letter.status}
                                disabled={busyId === letter.id}
                                onChange={(event) => void updateStatus(letter, event.target.value as LetterStatus)}
                                className="min-h-9 w-full max-w-56 rounded-lg border border-slate-300/80 bg-white px-3 text-sm font-semibold text-slate-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 disabled:opacity-60 dark:border-white/15 dark:bg-slate-950 dark:text-white"
                              >
                                {statuses.map((status) => (
                                  <option key={status} value={status}>{letterStatusLabel(status, t)}</option>
                                ))}
                              </select>
                              <button
                                type="button"
                                onClick={() => setSelectedLetter(letter)}
                                className="inline-flex min-h-9 shrink-0 items-center justify-center whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 outline-none transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 focus-visible:ring-2 focus-visible:ring-blue-500 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200 dark:hover:border-sky-400/40 dark:hover:bg-sky-400/10 dark:hover:text-sky-200"
                              >
                                {t('Lihat selengkapnya', 'See more')}
                              </button>
                              <button
                                type="button"
                                disabled={busyId === letter.id}
                                onClick={() => void deleteLetter(letter)}
                                aria-label={t(`Hapus surat dari ${letter.sender_name}`, `Delete letter from ${letter.sender_name}`)}
                                title={t('Hapus', 'Delete')}
                                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-red-200 bg-white text-red-700 outline-none transition-colors hover:border-red-300 hover:bg-red-50 focus-visible:ring-2 focus-visible:ring-red-500 disabled:cursor-not-allowed disabled:opacity-60 dark:border-red-400/30 dark:bg-white/[0.04] dark:text-red-300 dark:hover:bg-red-400/10"
                              >
                                <Trash2 aria-hidden="true" className="h-4 w-4" />
                              </button>
                            </div>
                          </td>
                        </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
        </section>

        {!loading && letters.length > 0 && (
          <nav aria-label={t('Halaman surat masuk', 'Incoming mail pages')} className="flex items-center justify-center gap-3">
            <button
              type="button"
              disabled={page === 0}
              onClick={() => setPage((current) => current - 1)}
              aria-label={t('Halaman sebelumnya', 'Previous page')}
              className="flex h-10 w-10 items-center justify-center rounded-lg text-blue-700 transition-colors hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-40 dark:text-sky-300 dark:hover:bg-sky-400/10"
            >
              <ChevronLeft aria-hidden="true" className="h-5 w-5" />
            </button>
            <span className="flex items-center gap-3 text-sm text-slate-600 dark:text-slate-300">
              <span
                aria-current="page"
                className="flex h-10 min-w-14 items-center justify-center rounded-md border border-blue-200 bg-blue-50 px-3 font-semibold text-blue-800 dark:border-sky-400/40 dark:bg-sky-400/10 dark:text-sky-200"
              >
                {page + 1}
              </span>
              <span>{t('dari', 'of')} {totalPages}</span>
            </span>
            <button
              type="button"
              disabled={page + 1 >= totalPages}
              onClick={() => setPage((current) => current + 1)}
              aria-label={t('Halaman berikutnya', 'Next page')}
              className="flex h-10 w-10 items-center justify-center rounded-lg text-blue-700 transition-colors hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-40 dark:text-sky-300 dark:hover:bg-sky-400/10"
            >
              <ChevronRight aria-hidden="true" className="h-5 w-5" />
            </button>
          </nav>
        )}
      </div>

      <AdminFormModal
        open={selectedLetter !== null}
        title={t('Detail surat masuk', 'Incoming letter details')}
        onClose={() => setSelectedLetter(null)}
      >
        {selectedLetter && (
          <div className="grid gap-3">
            <div className="overflow-hidden rounded-xl border border-slate-200/80 dark:border-white/10">
              <table className="w-full border-collapse text-left text-sm">
                <tbody className="divide-y divide-slate-200/80 dark:divide-white/10">
                  {([
                    { label: t('Nama pengirim', 'Sender name'), value: selectedLetter.sender_name },
                    { label: t('Instansi / organisasi', 'Institution / organization'), value: selectedLetter.institution },
                    { label: t('Nomor WhatsApp', 'WhatsApp number'), value: /^\d+$/.test(selectedLetter.contact) ? `+${selectedLetter.contact}` : selectedLetter.contact },
                    { label: t('Nomor surat', 'Letter number'), value: selectedLetter.letter_number },
                    {
                      label: t('Tanggal surat', 'Letter date'),
                      value: selectedLetter.letter_date
                        ? new Date(`${selectedLetter.letter_date}T00:00:00`).toLocaleDateString('id-ID', { dateStyle: 'long' })
                        : '',
                    },
                    { label: t('Ditujukan kepada', 'Attention to'), value: selectedLetter.recipient },
                    { label: t('Perihal', 'Subject'), value: selectedLetter.subject },
                    { label: t('Ringkasan / isi surat', 'Letter summary / message'), value: selectedLetter.summary, multiline: true },
                    { label: t('Status', 'Status'), value: letterStatusLabel(selectedLetter.status, t) },
                  ] satisfies { label: string; value: string; multiline?: boolean }[]).map(({ label, value, multiline }) => (
                    <tr key={label}>
                      <th scope="row" className="w-40 px-4 py-2.5 align-top text-xs font-semibold text-slate-500 dark:text-slate-400 sm:w-52">
                        {label}
                      </th>
                      <td className={`px-4 py-2.5 align-top font-medium text-slate-900 dark:text-slate-100 ${multiline ? 'whitespace-pre-wrap' : ''} break-words`}>
                        {value || '—'}
                      </td>
                    </tr>
                  ))}
                  <tr>
                    <th scope="row" className="px-4 py-2.5 align-middle text-xs font-semibold text-slate-500 dark:text-slate-400">
                      {t('Lampiran', 'Attachment')}
                    </th>
                    <td className="px-4 py-2 align-middle">
                      {selectedLetter.attachment_path ? (
                        <div className="flex items-center justify-between gap-3">
                          <span className="min-w-0 break-all font-medium text-slate-900 dark:text-slate-100">
                            {selectedLetter.attachment_name || t('Lampiran surat', 'Letter attachment')}
                          </span>
                          <button
                            type="button"
                            disabled={busyAttachmentPath === selectedLetter.attachment_path}
                            onClick={() => void downloadAttachment(selectedLetter.attachment_path!)}
                            aria-label={t('Unduh lampiran', 'Download attachment')}
                            title={t('Unduh', 'Download')}
                            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-blue-700 outline-none transition-colors hover:bg-blue-50 focus-visible:ring-2 focus-visible:ring-blue-500 disabled:cursor-wait disabled:opacity-50 dark:text-sky-300 dark:hover:bg-sky-400/10"
                          >
                            <Download aria-hidden="true" className={`h-4 w-4 ${busyAttachmentPath === selectedLetter.attachment_path ? 'animate-pulse' : ''}`} />
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-slate-500 dark:text-slate-400">{t('Belum ada lampiran', 'No attachment')}</span>
                      )}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        )}
      </AdminFormModal>
      {confirmDialog}
    </div>
  );
}
