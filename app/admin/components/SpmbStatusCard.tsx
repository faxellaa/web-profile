'use client';

import { useEffect, useState } from 'react';
import { useLang } from '@/lib/i18n';
import { supabase } from '@/lib/supabase';
import { formatSpmbPeriod } from '@/lib/spmb-period';

export default function SpmbStatusCard() {
  const { t, lang } = useLang();
  const [isOpen, setIsOpen] = useState(false);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [savedLabel, setSavedLabel] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    let active = true;
    supabase.from('spmb_settings').select('is_open, period_label, start_date, end_date').eq('id', 1).maybeSingle().then(({ data, error }) => {
      if (!active) return;
      if (error) setMessage(`${t('Status pendaftaran gagal dimuat', 'Registration status could not be loaded')}: ${error.message}`);
      if (data) {
        setIsOpen(data.is_open);
        setStartDate(data.start_date ?? '');
        setEndDate(data.end_date ?? '');
        setSavedLabel(data.period_label ?? '');
      }
      setLoading(false);
    });
    return () => { active = false; };
  }, [t]);

  const save = async (nextOpen: boolean) => {
    if ((startDate && !endDate) || (!startDate && endDate)) {
      setMessage(t('Isi tanggal mulai dan tanggal selesai.', 'Fill in both the start and end dates.'));
      return;
    }
    if (startDate && endDate && endDate < startDate) {
      setMessage(t('Tanggal selesai tidak boleh sebelum tanggal mulai.', 'The end date cannot be before the start date.'));
      return;
    }
    const label = formatSpmbPeriod({ start_date: startDate || null, end_date: endDate || null, period_label: savedLabel }, 'id');
    setSaving(true);
    setMessage('');
    const { data, error } = await supabase
      .from('spmb_settings')
      .update({
        is_open: nextOpen,
        start_date: startDate || null,
        end_date: endDate || null,
        period_label: label,
        updated_at: new Date().toISOString(),
      })
      .eq('id', 1)
      .select('id');
    setSaving(false);
    if (error || !data?.length) {
      setMessage(`${t('Status pendaftaran gagal disimpan', 'Registration status could not be saved')}: ${error?.message ?? t('akun ini tidak punya izin admin.', 'this account has no admin permission.')}`);
      return;
    }
    setIsOpen(nextOpen);
    setSavedLabel(label);
    setMessage(nextOpen ? t('Pendaftaran SPMB dibuka.', 'SPMB registration is now open.') : t('Pengaturan pendaftaran disimpan.', 'Registration settings saved.'));
  };

  const dateInput = 'min-h-10 w-40 rounded-lg border border-slate-300/80 bg-white px-3 text-base font-normal text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 dark:border-white/15 dark:bg-slate-950 dark:text-white dark:[color-scheme:dark] sm:text-sm';

  return (
    <section className="flex flex-col gap-4 rounded-xl border border-slate-200/80 bg-white/85 p-4 shadow-sm dark:border-white/10 dark:bg-white/[0.04] lg:flex-row lg:items-end lg:justify-between">
      <div className="grid gap-1">
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-slate-500 dark:text-slate-400">{t('Status pendaftaran', 'Registration status')}</p>
        <p className="flex items-center gap-2 text-lg font-black text-blue-950 dark:text-white">
          <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${loading ? 'bg-slate-300' : isOpen ? 'bg-emerald-500' : 'bg-red-500'}`} />
          {loading ? t('Memuat…', 'Loading…') : isOpen ? t('Dibuka', 'Open') : t('Ditutup', 'Closed')}
        </p>
        {!loading && (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t('Periode', 'Period')}: {formatSpmbPeriod({ start_date: startDate || null, end_date: endDate || null, period_label: savedLabel }, lang)}
          </p>
        )}
        {message && <p role="status" className="text-xs font-semibold text-slate-600 dark:text-slate-300">{message}</p>}
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <label className="grid gap-1 text-xs font-bold text-slate-600 dark:text-slate-300">
          {t('Tanggal mulai', 'Start date')}
          <input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} className={dateInput} />
        </label>
        <label className="grid gap-1 text-xs font-bold text-slate-600 dark:text-slate-300">
          {t('Tanggal selesai', 'End date')}
          <input type="date" value={endDate} min={startDate || undefined} onChange={(event) => setEndDate(event.target.value)} className={dateInput} />
        </label>
        <button
          type="button"
          disabled={loading || saving}
          onClick={() => void save(isOpen)}
          className="min-h-10 rounded-lg border border-slate-300/80 px-4 text-sm font-bold text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-60 dark:border-white/15 dark:text-slate-200 dark:hover:bg-white/10"
        >
          {t('Simpan periode', 'Save period')}
        </button>
        <button
          type="button"
          disabled={loading || saving}
          onClick={() => void save(!isOpen)}
          className={`min-h-10 rounded-lg px-4 text-sm font-bold text-white transition-colors disabled:opacity-60 ${isOpen ? 'bg-red-600 hover:bg-red-700' : 'bg-emerald-600 hover:bg-emerald-700'}`}
        >
          {saving ? t('Menyimpan…', 'Saving…') : isOpen ? t('Tutup Pendaftaran', 'Close Registration') : t('Buka Pendaftaran', 'Open Registration')}
        </button>
      </div>
    </section>
  );
}
