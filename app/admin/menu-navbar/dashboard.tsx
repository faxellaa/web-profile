'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useLang } from '@/lib/i18n';
import { supabase } from '@/lib/supabase';
import AdminNavbar from '../components/navbar';
import AdminVisitorChart from '../components/AdminVisitorChart';

type Activity = { id: string; action: 'insert' | 'update' | 'delete'; entity_type: string; entity_title: string; actor_id: string | null; created_at: string };

const ACTIVITY_RETENTION_DAYS = 7;
const ACTIVITY_PAGE_SIZE = 5;

export default function AdminDashboard() {
  const router = useRouter();
  const { lang, t } = useLang();
  const [loading, setLoading] = useState(true);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [activityPage, setActivityPage] = useState(0);
  const [activityTotal, setActivityTotal] = useState(0);
  const [activityLoading, setActivityLoading] = useState(true);
  const activityPages = Math.max(1, Math.ceil(activityTotal / ACTIVITY_PAGE_SIZE));

  useEffect(() => {
    let active = true;
    const loadActivities = async () => {
      setActivityLoading(true);
      const { data: activityData, count, error } = await supabase
        .from('admin_activity_log')
        .select('id,action,entity_type,entity_title,actor_id,created_at', { count: 'exact' })
        .gte('created_at', new Date(Date.now() - ACTIVITY_RETENTION_DAYS * 24 * 60 * 60 * 1000).toISOString())
        .order('created_at', { ascending: false })
        .range(activityPage * ACTIVITY_PAGE_SIZE, (activityPage + 1) * ACTIVITY_PAGE_SIZE - 1);
      if (!active) return;
      if (error) {
        console.error('Failed to load admin activity log:', error);
      } else {
        setActivities(activityData || []);
        setActivityTotal(count || 0);
      }
      setActivityLoading(false);
    };
    void loadActivities();
    return () => { active = false; };
  }, [activityPage]);

  useEffect(() => {
    const loadDashboard = async () => {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) {
        console.error('Failed to read dashboard admin session:', sessionError);
        setLoading(false);
        return;
      }
      if (!sessionData.session) {
        router.replace('/admin/login');
        return;
      }

      setLoading(false);
    };
    void loadDashboard();
  }, [router]);

  if (loading) return <div className="admin-loading" role="status" aria-label={t('Memuat dashboard', 'Loading dashboard')}><span>{t('Memuat data admin...', 'Loading admin data...')}</span></div>;

  return (
    <div className="min-h-screen bg-slate-50 p-3 text-slate-800 transition-colors duration-500 dark:bg-slate-950 dark:text-slate-100 sm:p-6">
      <div className="mx-auto max-w-6xl space-y-7 pt-20 sm:pt-24">
        <AdminNavbar />
        <header className="border-b border-slate-200/70 pb-5 text-center dark:border-white/10">
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-600 dark:text-sky-400">{t('Panel Pengelola Resmi', 'Official Management Panel')}</p>
          <h1 className="mt-2 text-2xl font-black tracking-tight text-blue-950 dark:text-white sm:text-3xl">{t('Ringkasan Data Admin', 'Admin Data Summary')}</h1>
          <p className="mx-auto mt-2 max-w-2xl text-sm leading-relaxed text-slate-500 dark:text-slate-400">{t('Pantau seluruh data yang tersimpan dan buka menu terkait untuk melakukan perubahan.', 'Monitor all stored data and open the related menu to make changes.')}</p>
        </header>


        <AdminVisitorChart />

        <section>
          <div className="rounded-2xl border border-slate-200/80 bg-white/80 p-5 shadow-sm dark:border-white/10 dark:bg-white/5 sm:p-7">
            <div className="border-b border-slate-200/70 pb-4 dark:border-white/10"><p className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-sky-400">{t('Data terbaru', 'Latest data')}</p><h2 className="mt-1 text-lg font-black text-blue-950 dark:text-white">{t('Aktivitas Terbaru', 'Recent Activity')}</h2><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{t('Kiriman pengunjung dan perubahan data oleh admin dalam 7 hari terakhir.', 'Visitor submissions and admin changes from the last 7 days.')}</p></div>
            <div className="divide-y divide-slate-200/70 dark:divide-white/10">
              {activities.map((activity) => {
                // Kiriman dari pengunjung (SPMB / surat masuk) tercatat tanpa admin.
                const isPublicSubmission = activity.action === 'insert' && !activity.actor_id;
                const actionLabel = isPublicSubmission
                  ? t('Masuk', 'Received')
                  : activity.action === 'insert'
                  ? t('Ditambahkan', 'Added')
                  : activity.action === 'update'
                    ? t('Diubah', 'Updated')
                    : t('Dihapus', 'Deleted');
                const actionStyle = isPublicSubmission
                  ? 'bg-amber-50 text-amber-700 dark:bg-amber-400/10 dark:text-amber-300'
                  : activity.action === 'insert'
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300'
                  : activity.action === 'update'
                    ? 'bg-blue-50 text-blue-700 dark:bg-sky-400/10 dark:text-sky-300'
                    : 'bg-red-50 text-red-700 dark:bg-red-400/10 dark:text-red-300';
                return (
                  <div key={activity.id} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                    <div className="min-w-0">
                      <p className="flex flex-wrap items-center gap-2 text-sm font-bold text-slate-700 dark:text-slate-200">
                        <span className={`rounded-md px-2 py-1 text-[10px] font-bold uppercase tracking-wide ${actionStyle}`}>{actionLabel}</span>
                        <span>{activity.entity_type}</span>
                      </p>
                      <p className="mt-1 break-words text-sm text-slate-600 dark:text-slate-300">{activity.entity_title}</p>
                    </div>
                    <time dateTime={activity.created_at} className="shrink-0 text-xs text-slate-500 dark:text-slate-400">
                      {new Date(activity.created_at).toLocaleString(lang === 'id' ? 'id-ID' : 'en-US', { dateStyle: 'medium', timeStyle: 'short' })}
                    </time>
                  </div>
                );
              })}
              {!activityLoading && activities.length === 0 && <p className="py-8 text-center text-sm text-slate-400">{t('Belum ada aktivitas admin yang tercatat.', 'No admin activity has been recorded yet.')}</p>}
            </div>
            {activityTotal > ACTIVITY_PAGE_SIZE && (
              <nav aria-label={t('Halaman aktivitas', 'Activity pages')} className="mt-4 flex items-center justify-center gap-3 border-t border-slate-200/70 pt-4 dark:border-white/10">
                <button
                  type="button"
                  disabled={activityPage === 0 || activityLoading}
                  onClick={() => setActivityPage((current) => current - 1)}
                  aria-label={t('Halaman sebelumnya', 'Previous page')}
                  className="flex h-10 w-10 items-center justify-center rounded-lg text-blue-700 transition-colors hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-40 dark:text-sky-300 dark:hover:bg-sky-400/10"
                >
                  <ChevronLeft aria-hidden="true" className="h-5 w-5" />
                </button>
                <span className="flex items-center gap-3 text-sm text-slate-600 dark:text-slate-300">
                  <span aria-current="page" className="flex h-10 min-w-14 items-center justify-center rounded-md border border-blue-200 bg-blue-50 px-3 font-semibold text-blue-800 dark:border-sky-400/40 dark:bg-sky-400/10 dark:text-sky-200">
                    {activityPage + 1}
                  </span>
                  <span>{t('dari', 'of')} {activityPages}</span>
                </span>
                <button
                  type="button"
                  disabled={activityPage + 1 >= activityPages || activityLoading}
                  onClick={() => setActivityPage((current) => current + 1)}
                  aria-label={t('Halaman berikutnya', 'Next page')}
                  className="flex h-10 w-10 items-center justify-center rounded-lg text-blue-700 transition-colors hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-40 dark:text-sky-300 dark:hover:bg-sky-400/10"
                >
                  <ChevronRight aria-hidden="true" className="h-5 w-5" />
                </button>
              </nav>
            )}
          </div>
        </section>


      </div>
    </div>
  );
}
