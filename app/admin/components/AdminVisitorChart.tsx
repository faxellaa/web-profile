'use client';

import { useEffect, useMemo, useState } from 'react';
import { useLang } from '@/lib/i18n';
import { supabase } from '@/lib/supabase';

type WeeklyVisitorStats = { daily: Record<string, number>; unique_visitors: number };

function isWeeklyVisitorStats(value: unknown): value is WeeklyVisitorStats {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return false;
  const stats = value as Record<string, unknown>;
  const daily = stats.daily;
  if (typeof daily !== 'object' || daily === null || Array.isArray(daily)) return false;
  if (typeof stats.unique_visitors !== 'number') return false;
  return Object.values(daily).every((count) => typeof count === 'number' && count >= 0);
}

/** Tanggal (YYYY-MM-DD) di zona waktu Asia/Jakarta, sama seperti di database. */
function jakartaDate(offsetDays: number): Date {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta', year: 'numeric', month: '2-digit', day: '2-digit' })
    .format(new Date())
    .split('-')
    .map(Number);
  return new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] - offsetDays));
}

export default function AdminVisitorChart() {
  const { lang, t } = useLang();
  const [stats, setStats] = useState<WeeklyVisitorStats | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    void (async () => {
      const { data, error } = await supabase.rpc('get_site_weekly_visits');
      if (!active) return;
      if (error || !isWeeklyVisitorStats(data)) {
        console.error('Failed to load weekly visitor stats:', error ?? data);
        setFailed(true);
        return;
      }
      setStats(data);
    })();
    return () => { active = false; };
  }, []);

  const days = useMemo(() => Array.from({ length: 7 }, (_, index) => {
    const date = jakartaDate(6 - index);
    const key = date.toISOString().slice(0, 10);
    return {
      key,
      count: stats?.daily[key] ?? 0,
      label: date.toLocaleDateString(lang === 'id' ? 'id-ID' : 'en-US', { weekday: 'short', timeZone: 'UTC' }),
      fullLabel: date.toLocaleDateString(lang === 'id' ? 'id-ID' : 'en-US', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }),
    };
  }), [lang, stats]);

  const max = Math.max(1, ...days.map((day) => day.count));
  const today = days[days.length - 1]?.count ?? 0;

  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white/80 p-5 shadow-sm dark:border-white/10 dark:bg-white/5 sm:p-7">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200/70 pb-4 dark:border-white/10">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-sky-400">{t('Statistik website', 'Website statistics')}</p>
          <h2 className="mt-1 text-lg font-black text-blue-950 dark:text-white">{t('Pengunjung 7 Hari Terakhir', 'Visitors in the Last 7 Days')}</h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{t('Jumlah pengunjung unik website per hari.', 'Unique website visitors per day.')}</p>
        </div>
        <dl className="flex gap-6 text-right">
          <div>
            <dt className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">{t('Hari ini', 'Today')}</dt>
            <dd className="text-2xl font-black text-blue-700 dark:text-sky-300">{stats ? today : '–'}</dd>
          </div>
          <div>
            <dt className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">{t('7 hari', '7 days')}</dt>
            <dd className="text-2xl font-black text-blue-700 dark:text-sky-300">{stats ? stats.unique_visitors : '–'}</dd>
          </div>
        </dl>
      </div>

      {failed ? (
        <p className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">{t('Statistik pengunjung belum dapat dimuat.', 'Visitor statistics could not be loaded.')}</p>
      ) : (
        <div className="mt-5 grid h-48 grid-cols-7 items-end gap-2 sm:gap-4" role="img" aria-label={t('Grafik pengunjung 7 hari terakhir', 'Visitor chart for the last 7 days')}>
          {days.map((day, index) => {
            const isToday = index === days.length - 1;
            const height = stats ? Math.max(4, (day.count / max) * 100) : 4;
            return (
              <div key={day.key} className="flex h-full flex-col items-center justify-end gap-1.5" title={`${day.fullLabel}: ${day.count}`}>
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200">{stats ? day.count : ''}</span>
                <div className="flex w-full flex-1 items-end">
                  <div
                    className={`w-full rounded-t-md transition-[height] duration-500 ${isToday ? 'bg-blue-600 dark:bg-sky-400' : 'bg-blue-200 dark:bg-sky-400/35'}`}
                    style={{ height: `${height}%` }}
                  />
                </div>
                <span className={`text-[11px] ${isToday ? 'font-bold text-blue-700 dark:text-sky-300' : 'text-slate-500 dark:text-slate-400'}`}>{day.label}</span>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
