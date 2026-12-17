'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronLeft, ChevronRight, Download, Trash2, UserPlus } from 'lucide-react';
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
import SpmbStatusCard from '../components/SpmbStatusCard';

type Application = {
  id: string;
  full_name: string;
  nickname: string;
  school_origin: string;
  birth_place: string;
  birth_date: string;
  nik: string;
  address: string | null;
  guardian_whatsapp: string | null;
  snsps_document_path: string | null;
  graduation_proof_path: string | null;
  status: 'Baru' | 'Diverifikasi' | 'Diterima';
  submitted_at: string;
};

const PAGE_SIZE = 5;
const reportDate = (value: string | Date, withTime = false) => {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  const pad = (n: number) => String(n).padStart(2, '0');
  const day = `${pad(date.getDate())}-${pad(date.getMonth() + 1)}-${date.getFullYear()}`;
  return withTime ? `${day} ${pad(date.getHours())}.${pad(date.getMinutes())}` : day;
};
const EXPORT_BATCH_SIZE = 500;
const statuses = ['Baru', 'Diverifikasi', 'Diterima'] as const;
type StatusFilter = 'Semua' | Application['status'];

const statusGuidance: Record<Application['status'], { en: string; id: string }> = {
  Baru: {
    id: 'Pendaftaran masuk dan menunggu pemeriksaan data serta berkas.',
    en: 'Application received and waiting for details and documents to be reviewed.',
  },
  Diverifikasi: {
    id: 'Data dan berkas sudah diperiksa; panitia dapat menghubungi jika ada tindak lanjut.',
    en: 'Details and documents have been reviewed; the committee can contact the family if follow-up is needed.',
  },
  Diterima: {
    id: 'Pendaftar diterima; kirim kabar dan informasi langkah berikutnya.',
    en: 'Applicant accepted; send the result and information about next steps.',
  },
};

export default function AdminSpmbPage() {
  const router = useRouter();
  const { t } = useLang();
  const { confirmAction, confirmDialog } = useConfirmDialog();
  const [applications, setApplications] = useState<Application[]>([]);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('Semua');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(0);
  const [totalCount, setTotalCount] = useState(0);
  const [totalApplications, setTotalApplications] = useState(0);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [busyId, setBusyId] = useState('');
  const [busyDocumentPath, setBusyDocumentPath] = useState('');
  const [exporting, setExporting] = useState<'' | ExportFormat>('');
  const [selectedApplication, setSelectedApplication] = useState<Application | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [whatsappMessage, setWhatsappMessage] = useState('');

  const whatsappTemplate = (application: Application) => {
    if (application.status === 'Baru') {
      return t(
        `Assalamu'alaikum, kami dari SMP Muhammadiyah Kembaran telah menerima pendaftaran SPMB atas nama ${application.full_name}. Pendaftaran sedang menunggu pemeriksaan data dan berkas. Terima kasih.`,
        `Hello, SMP Muhammadiyah Kembaran has received the SPMB application for ${application.full_name}. It is waiting for the details and documents to be reviewed. Thank you.`,
      );
    }
    if (application.status === 'Diverifikasi') {
      return t(
        `Assalamu'alaikum, data dan berkas pendaftaran SPMB atas nama ${application.full_name} sudah diverifikasi. Panitia akan menghubungi kembali jika ada informasi selanjutnya.`,
        `Hello, the SPMB details and documents for ${application.full_name} have been verified. The committee will contact you if there is an update.`,
      );
    }
    return t(
      `Assalamu'alaikum, selamat! Pendaftaran SPMB atas nama ${application.full_name} dinyatakan diterima di SMP Muhammadiyah Kembaran. Panitia akan menghubungi terkait langkah selanjutnya.`,
      `Hello, congratulations! ${application.full_name} has been accepted to SMP Muhammadiyah Kembaran. The committee will contact you about the next steps.`,
    );
  };

  const openApplication = (application: Application) => {
    setWhatsappMessage('');
    setSelectedApplication(application);
  };

  useEffect(() => {
    let active = true;
    const loadApplications = async () => {
      setLoading(true);
      setErrorMessage('');
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) {
        console.error('Failed to read SPMB admin session:', sessionError);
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
        .from('spmb_applications')
        .select('id,full_name,nickname,school_origin,birth_place,birth_date,nik,address,guardian_whatsapp,snsps_document_path,graduation_proof_path,status,submitted_at', { count: 'exact' })
        .order('submitted_at', { ascending: false })
        .range(page * PAGE_SIZE, (page + 1) * PAGE_SIZE - 1);
      if (statusFilter !== 'Semua') query = query.eq('status', statusFilter);
      if (search.trim()) query = query.ilike('full_name', `%${search.trim()}%`);

      const [{ data, count, error }, totalResult] = await Promise.all([
        query,
        supabase.from('spmb_applications').select('id', { count: 'exact', head: true }),
      ]);
      if (active && !totalResult.error) setTotalApplications(totalResult.count || 0);
      if (error) {
        console.error('Failed to load SPMB applications:', error);
        if (active) setErrorMessage(t('Data pendaftar belum dapat dimuat.', 'Applications could not be loaded.'));
      } else if (active) {
        setApplications(data || []);
        setTotalCount(count || 0);
      }
      if (active) setLoading(false);
    };

    void loadApplications();
    return () => { active = false; };
  }, [page, reloadKey, router, search, statusFilter, t]);

  const updateStatus = async (application: Application, status: Application['status']) => {
    setBusyId(application.id);
    setErrorMessage('');
    const { error } = await supabase
      .from('spmb_applications')
      .update({ status, updated_at: new Date().toISOString() })
      .eq('id', application.id);
    if (error) {
      console.error('Failed to update SPMB application status:', error);
      setErrorMessage(t('Status pendaftar belum berhasil diperbarui.', 'The application status could not be updated.'));
    } else {
      setApplications((current) => current.map((item) => item.id === application.id ? { ...item, status } : item));
    }
    setBusyId('');
  };

  const deleteApplication = async (application: Application) => {
    if (!await confirmAction(t(
      `Hapus permanen data pendaftar ${application.full_name}? Berkas yang diunggah juga akan dihapus dan tindakan ini tidak dapat dibatalkan.`,
      `Permanently delete ${application.full_name}'s application? Uploaded documents will also be deleted, and this cannot be undone.`,
    ))) return;

    setBusyId(application.id);
    setErrorMessage('');

    try {
      const { data, error } = await supabase
        .from('spmb_applications')
        .delete()
        .eq('id', application.id)
        .select('id')
        .maybeSingle();

      if (error) {
        console.error('Failed to delete SPMB application:', error);
        setErrorMessage(t('Data pendaftar belum berhasil dihapus.', 'The application could not be deleted.'));
        return;
      }
      if (!data) {
        setErrorMessage(t('Data pendaftar tidak ditemukan. Muat ulang daftar lalu coba lagi.', 'The application was not found. Reload the list and try again.'));
        return;
      }

      setSelectedApplication((current) => current?.id === application.id ? null : current);
      if (applications.length === 1 && page > 0) {
        setPage((current) => current - 1);
      } else {
        setReloadKey((current) => current + 1);
      }

      const filePaths = [application.snsps_document_path, application.graduation_proof_path]
        .filter((path): path is string => Boolean(path));
      if (filePaths.length) {
        const { error: storageError } = await supabase.storage.from('spmb-documents').remove(filePaths);
        if (storageError) {
          console.error('Failed to remove deleted SPMB application documents:', storageError);
          setErrorMessage(t(
            `Data pendaftar sudah dihapus, tetapi berkas belum terhapus. Hubungi administrator dan sebutkan ID ${application.id}.`,
            `The application was deleted, but its files could not be removed. Contact an administrator and provide ID ${application.id}.`,
          ));
        }
      }
    } catch (error) {
      console.error('Unexpected error while deleting an SPMB application:', error);
      setErrorMessage(t('Terjadi kesalahan saat menghapus data pendaftar.', 'An error occurred while deleting the application.'));
    } finally {
      setBusyId('');
    }
  };

  const downloadDocument = async (path: string) => {
    setBusyDocumentPath(path);
    setErrorMessage('');
    try {
      const { data, error } = await supabase.storage.from('spmb-documents').download(path);
      if (error) {
        console.error('Failed to download private SPMB document:', error);
        setErrorMessage(t('Berkas gagal diunduh. Pastikan akun Anda memiliki akses admin, lalu coba lagi.', 'The document could not be downloaded. Confirm that your account has admin access, then try again.'));
        return;
      }

      const objectUrl = URL.createObjectURL(data);
      const anchor = document.createElement('a');
      anchor.href = objectUrl;
      anchor.download = path.split('/').pop() || 'dokumen-spmb';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
    } catch (error) {
      console.error('Unexpected error while downloading a private SPMB document:', error);
      setErrorMessage(t('Terjadi kesalahan saat mengunduh berkas.', 'An error occurred while downloading the document.'));
    } finally {
      setBusyDocumentPath('');
    }
  };

  const exportReport = async (format: ExportFormat) => {
    setExporting(format);
    setErrorMessage('');

    try {
      const allApplications: Omit<Application, 'id'>[] = [];
      for (let offset = 0; ; offset += EXPORT_BATCH_SIZE) {
        const { data, error } = await supabase
          .from('spmb_applications')
          .select('full_name,nickname,school_origin,birth_place,birth_date,nik,address,guardian_whatsapp,snsps_document_path,graduation_proof_path,status,submitted_at')
          .order('submitted_at', { ascending: false })
          .range(offset, offset + EXPORT_BATCH_SIZE - 1);

        if (error) {
          console.error('Failed to export SPMB applications:', error);
          setErrorMessage(t('Laporan pendaftar SPMB gagal dibuat. Coba lagi.', 'The SPMB applications report could not be created. Please try again.'));
          return;
        }

        const batch = data || [];
        allApplications.push(...batch);
        if (batch.length < EXPORT_BATCH_SIZE) break;
      }

      const report: AdminReport = {
        title: 'Laporan Data Pendaftar SPMB',
        fileName: `pendaftar-spmb-${new Date().toISOString().slice(0, 10)}`,
        period: `Periode: Keseluruhan Data / ${new Date().toLocaleDateString('id-ID', { dateStyle: 'long' })}`,
        columns: [
          { header: 'No.', width: 7, align: 'center' },
          { header: 'Tgl Daftar', width: 15, align: 'center' },
          { header: 'Nama Lengkap', width: 22 },
          { header: 'Nama Panggilan', width: 13 },
          { header: 'Asal Sekolah', width: 18 },
          { header: 'Tempat Lahir', width: 14 },
          { header: 'Tgl Lahir', width: 15, align: 'center' },
          { header: 'NIK', width: 26 },
          { header: 'Alamat', width: 31 },
          { header: 'WhatsApp Orang Tua/Wali', width: 22 },
          { header: 'Status', width: 16, align: 'center' },
          { header: 'Berkas SNSP', width: 12, align: 'center' },
          { header: 'Bukti Kelulusan', width: 15, align: 'center' },
        ],
        rows: allApplications.map((application, index) => {
          const birthDate = new Date(`${application.birth_date}T00:00:00`);
          return [
            String(index + 1),
            reportDate(application.submitted_at, true),
            application.full_name,
            application.nickname,
            application.school_origin || '—',
            application.birth_place || '—',
            Number.isNaN(birthDate.getTime()) ? application.birth_date : reportDate(birthDate),
            application.nik,
            application.address || '—',
            application.guardian_whatsapp ? `+${application.guardian_whatsapp}` : '—',
            application.status,
            application.snsps_document_path ? 'Ada' : 'Tidak ada',
            application.graduation_proof_path ? 'Ada' : 'Tidak ada',
          ];
        }),
      };

      if (format === 'docx') await exportAdminReportToDocx(report);
      else if (format === 'xlsx') await exportAdminReportToXlsx(report);
      else await exportAdminReportToPdf(report);
    } catch (error) {
      console.error('Unexpected error while creating the SPMB report:', error);
      setErrorMessage(t('Terjadi kesalahan saat membuat laporan pendaftar SPMB.', 'An error occurred while creating the SPMB applications report.'));
    } finally {
      setExporting('');
    }
  };

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  return (
    <div className="min-h-screen bg-slate-50 p-3 text-slate-800 dark:bg-slate-950 dark:text-slate-100 sm:p-6">
      <div className="mx-auto max-w-6xl space-y-7 pt-20 sm:pt-24">
        <AdminNavbar />
        <header className="flex flex-col gap-4 border-b border-slate-200/70 pb-5 dark:border-white/10 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-600 dark:text-sky-400">
              {t('Layanan Publik', 'Public Services')}
            </p>
            <h1 className="mt-2 text-2xl font-black text-blue-950 dark:text-white sm:text-3xl">
              {t('Pendaftar SPMB', 'SPMB Applications')}
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500 dark:text-slate-400">
              {t('Periksa data dan berkas, ubah status proses, lalu gunakan tombol WhatsApp untuk menyiapkan kabar kepada orang tua/wali.', 'Review applicant details and documents, update the status, then use WhatsApp to prepare an update for the parent/guardian.')}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 sm:justify-end">
            <AdminStatBox icon={UserPlus} value={totalApplications} label={t('Total pendaftar', 'Total applicants')} />
            <AdminExportMenu exporting={exporting} onExport={(format) => void exportReport(format)} />
          </div>
        </header>

        <SpmbStatusCard />

        {errorMessage && (
          <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-400/20 dark:bg-red-400/10 dark:text-red-200">
            {errorMessage}
          </p>
        )}

        <section className="overflow-hidden rounded-xl border border-slate-200/80 bg-white/85 shadow-sm dark:border-white/10 dark:bg-white/[0.04]">
          <div className="grid gap-3 border-b border-slate-200/80 p-3 dark:border-white/10 sm:grid-cols-[minmax(0,1fr)_14rem_auto] sm:items-end sm:p-4">
          <label className="grid gap-2 text-xs font-bold text-slate-600 dark:text-slate-300">
            {t('Cari nama pendaftar', 'Search applicant name')}
            <input
              type="search"
              value={search}
              onChange={(event) => { setSearch(event.target.value); setPage(0); }}
              placeholder={t('Ketik nama lengkap…', 'Type a full name…')}
              className="min-h-10 rounded-lg border border-slate-300/80 bg-white px-3 text-base font-normal text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-white/15 dark:bg-slate-950 dark:text-white sm:text-sm"
            />
          </label>
          <label className="grid gap-2 text-xs font-bold text-slate-600 dark:text-slate-300">
            {t('Status', 'Status')}
            <select
              value={statusFilter}
              onChange={(event) => { setStatusFilter(event.target.value as StatusFilter); setPage(0); }}
              className="min-h-10 rounded-lg border border-slate-300/80 bg-white px-3 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-white/15 dark:bg-slate-950 dark:text-white"
            >
              <option value="Semua">{t('Semua status', 'All statuses')}</option>
              {statuses.map((status) => <option key={status} value={status}>{status}</option>)}
            </select>
          </label>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {totalCount} {t('pendaftar', 'applications')}
          </p>
          </div>

        {loading ? (
          <div className="admin-loading" role="status">
            <span>{t('Memuat data pendaftar…', 'Loading applications…')}</span>
          </div>
        ) : applications.length === 0 ? (
          <p className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
            {t('Belum ada data pendaftar yang sesuai.', 'No matching applications were found.')}
          </p>
        ) : (
          <div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] table-fixed border-collapse text-left">
                <thead className="border-b border-slate-200/80 text-[11px] font-bold text-slate-500 dark:border-white/10 dark:text-slate-400">
                  <tr>
                    <th scope="col" className="w-12 px-3 py-3">{t('No.', 'No.')}</th>
                    <th scope="col" className="w-48 px-4 py-3">{t('Tanggal daftar', 'Submitted')}</th>
                    <th scope="col" className="px-4 py-3">{t('Calon siswa', 'Applicant')}</th>
                    <th scope="col" className="w-[22rem] px-4 py-3 text-right">{t('Status pendaftaran', 'Application status')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/80 dark:divide-white/10">
                  {applications.map((application, index) => {
                    return (
                      <tr key={application.id} className="transition-colors hover:bg-slate-50/70 dark:hover:bg-white/[0.03]">
                          <td className="px-3 py-3 align-middle text-xs font-medium text-slate-500 dark:text-slate-400">
                            {page * PAGE_SIZE + index + 1}
                          </td>
                          <td className="px-4 py-3 align-middle text-xs font-medium text-slate-500 dark:text-slate-400">
                            {new Date(application.submitted_at).toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' })}
                          </td>
                          <td className="min-w-0 px-4 py-3 align-middle">
                            <p className="break-words text-sm font-bold text-slate-950 dark:text-white">{application.full_name}</p>
                            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                              {t('Nama panggilan:', 'Nickname:')} {application.nickname}
                            </p>
                          </td>
                          <td className="px-4 py-3 align-middle">
                            <div className="flex items-center justify-end gap-2">
                              <label className="sr-only" htmlFor={`application-status-${application.id}`}>
                                {t(`Status pendaftaran ${application.full_name}`, `Application status for ${application.full_name}`)}
                              </label>
                              <select
                                id={`application-status-${application.id}`}
                                value={application.status}
                                disabled={busyId === application.id}
                                onChange={(event) => void updateStatus(application, event.target.value as Application['status'])}
                                className="min-h-9 w-full max-w-56 rounded-lg border border-slate-300/80 bg-white px-3 text-sm font-semibold text-slate-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 disabled:opacity-60 dark:border-white/15 dark:bg-slate-950 dark:text-white"
                              >
                                {statuses.map((status) => (
                                  <option key={status} value={status}>
                                    {t(status, status === 'Baru' ? 'New' : status === 'Diverifikasi' ? 'Verified' : 'Accepted')}
                                  </option>
                                ))}
                              </select>
                              <button
                                type="button"
                                onClick={() => openApplication(application)}
                                className="inline-flex min-h-9 shrink-0 items-center justify-center whitespace-nowrap rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 outline-none transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 focus-visible:ring-2 focus-visible:ring-blue-500 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200 dark:hover:border-sky-400/40 dark:hover:bg-sky-400/10 dark:hover:text-sky-200"
                              >
                                {t('Lihat selengkapnya', 'See more')}
                              </button>
                              <button
                                type="button"
                                disabled={busyId === application.id}
                                onClick={() => void deleteApplication(application)}
                                aria-label={t(`Hapus pendaftar ${application.full_name}`, `Delete application from ${application.full_name}`)}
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

        {!loading && applications.length > 0 && (
          <nav aria-label={t('Halaman pendaftar', 'Application pages')} className="flex items-center justify-center gap-3">
            <button
              type="button"
              disabled={page === 0}
              onClick={() => setPage((value) => value - 1)}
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
              onClick={() => setPage((value) => value + 1)}
              aria-label={t('Halaman berikutnya', 'Next page')}
              className="flex h-10 w-10 items-center justify-center rounded-lg text-blue-700 transition-colors hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-40 dark:text-sky-300 dark:hover:bg-sky-400/10"
            >
              <ChevronRight aria-hidden="true" className="h-5 w-5" />
            </button>
          </nav>
        )}
      </div>

      <AdminFormModal
        open={selectedApplication !== null}
        title={t('Detail pendaftar SPMB', 'SPMB applicant details')}
        onClose={() => setSelectedApplication(null)}
      >
        {selectedApplication && (
          <div className="grid gap-3">
            <div className="overflow-hidden rounded-xl border border-slate-200/80 dark:border-white/10">
              <table className="w-full border-collapse text-left text-sm">
                <tbody className="divide-y divide-slate-200/80 dark:divide-white/10">
                  {([
                    { label: t('Nama lengkap', 'Full name'), value: selectedApplication.full_name },
                    { label: t('Nama panggilan', 'Nickname'), value: selectedApplication.nickname },
                    { label: t('Asal sekolah', 'Previous school'), value: selectedApplication.school_origin || '—' },
                    {
                      label: t('Tempat, tanggal lahir', 'Place and date of birth'),
                      value: `${selectedApplication.birth_place}, ${new Date(`${selectedApplication.birth_date}T00:00:00`).toLocaleDateString('id-ID', { dateStyle: 'long' })}`,
                    },
                    { label: 'NIK', value: selectedApplication.nik, mono: true },
                    { label: t('Alamat', 'Address'), value: selectedApplication.address || '—', multiline: true },
                    {
                      label: t('WhatsApp orang tua/wali', 'Parent/guardian WhatsApp'),
                      value: selectedApplication.guardian_whatsapp ? `+${selectedApplication.guardian_whatsapp}` : '—',
                    },
                  ] satisfies { label: string; value: string; mono?: boolean; multiline?: boolean }[]).map(({ label, value, mono, multiline }) => (
                    <tr key={label}>
                      <th scope="row" className="w-40 px-4 py-2.5 align-top text-xs font-semibold text-slate-500 dark:text-slate-400 sm:w-52">
                        {label}
                      </th>
                      <td className={`px-4 py-2.5 align-top font-medium text-slate-900 dark:text-slate-100 ${mono ? 'font-mono' : ''} ${multiline ? 'whitespace-pre-line' : ''} break-words`}>
                        {value}
                      </td>
                    </tr>
                  ))}
                  <tr>
                    <th scope="row" className="px-4 py-2.5 align-top text-xs font-semibold text-slate-500 dark:text-slate-400">
                      {t('Status', 'Status')}
                    </th>
                    <td className="px-4 py-2.5 align-top">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {t(selectedApplication.status, selectedApplication.status === 'Baru' ? 'New' : selectedApplication.status === 'Diverifikasi' ? 'Verified' : 'Accepted')}
                      </span>
                      <p className="mt-0.5 text-xs leading-5 text-slate-500 dark:text-slate-400">
                        {t(statusGuidance[selectedApplication.status].id, statusGuidance[selectedApplication.status].en)}
                      </p>
                    </td>
                  </tr>
                  {([
                    { path: selectedApplication.snsps_document_path, label: t('Foto/Scan SNSP', 'SNSP photo/scan') },
                    { path: selectedApplication.graduation_proof_path, label: t('Bukti tanda kelulusan', 'Graduation certificate') },
                  ] satisfies { path: string | null; label: string }[]).map(({ path, label }) => (
                    <tr key={label}>
                      <th scope="row" className="px-4 py-2.5 align-middle text-xs font-semibold text-slate-500 dark:text-slate-400">
                        {label}
                      </th>
                      <td className="px-4 py-2 align-middle">
                        {!path ? (
                          <span className="text-xs text-slate-500 dark:text-slate-400">{t('Belum ada', 'Missing')}</span>
                        ) : (
                          <div className="flex items-center justify-between gap-3">
                            <span className="min-w-0 break-all font-medium text-slate-900 dark:text-slate-100">
                              {path.split('/').pop()}
                            </span>
                            <button
                              type="button"
                              disabled={busyDocumentPath === path}
                              onClick={() => void downloadDocument(path)}
                              aria-label={t(`Unduh ${label}`, `Download ${label}`)}
                              title={t('Unduh', 'Download')}
                              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-blue-700 outline-none transition-colors hover:bg-blue-50 focus-visible:ring-2 focus-visible:ring-blue-500 disabled:cursor-wait disabled:opacity-50 dark:text-sky-300 dark:hover:bg-sky-400/10"
                            >
                              <Download aria-hidden="true" className={`h-4 w-4 ${busyDocumentPath === path ? 'animate-pulse' : ''}`} />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200/80 pt-3 dark:border-white/10">
              {selectedApplication.guardian_whatsapp ? (
                <div className="grid w-full gap-3">
                  <label className="grid gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
                    <span>
                      {t('Pesan WhatsApp untuk orang tua/wali', 'WhatsApp message for parent/guardian')}
                      {' '}
                      <span className="font-normal text-slate-500 dark:text-slate-400">
                        (+{selectedApplication.guardian_whatsapp})
                      </span>
                    </span>
                    <textarea
                      value={whatsappMessage}
                      onChange={(event) => setWhatsappMessage(event.target.value)}
                      placeholder={whatsappTemplate(selectedApplication)}
                      rows={4}
                      maxLength={1000}
                      className="w-full resize-y rounded-xl border border-slate-300/80 bg-white px-3 py-2.5 text-sm font-normal leading-6 text-slate-900 outline-none placeholder:text-slate-400 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-white/15 dark:bg-slate-950 dark:text-white dark:placeholder:text-slate-500"
                    />
                    <span className="font-normal text-slate-500 dark:text-slate-400">
                      {t('Kosongkan untuk memakai contoh pesan berwarna abu-abu di atas.', 'Leave empty to send the grey example message above.')}
                    </span>
                  </label>
                  <div className="flex justify-end">
                    <a
                      href={`https://wa.me/${selectedApplication.guardian_whatsapp}?text=${encodeURIComponent(
                        whatsappMessage.trim() || whatsappTemplate(selectedApplication),
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex min-h-9 items-center justify-center rounded-lg bg-emerald-700 px-3 py-2 text-xs font-bold text-white transition-colors hover:bg-emerald-800"
                    >
                      {t('Hubungi via WhatsApp', 'Contact via WhatsApp')}
                    </a>
                  </div>
                </div>
              ) : (
                <>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {t('Nomor WhatsApp belum tersedia pada data lama ini.', 'No WhatsApp number is available for this legacy application.')}
                  </p>
                </>
              )}
            </div>
          </div>
        )}
      </AdminFormModal>
      {confirmDialog}
    </div>
  );
}
