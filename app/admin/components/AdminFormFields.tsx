'use client';

import type { ReactNode } from 'react';
import { Pencil, Trash2 } from 'lucide-react';
import { useLang } from '@/lib/i18n';

// Isian tanpa garis yang menyatu dengan tabel; latar tipis saat disorot,
// cincin biru saat diketik.
export const adminInputClass =
  'admin-inline-input -mx-2 min-h-8 w-[calc(100%+1rem)] rounded-md border-0 bg-transparent px-2 py-1.5 text-base font-medium text-slate-900 outline-none transition placeholder:font-normal placeholder:text-slate-400 hover:bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500/30 dark:text-slate-100 dark:placeholder:text-slate-500 dark:hover:bg-white/[0.04] dark:focus:bg-slate-950 sm:text-sm';

export const adminTextareaClass =
  'admin-inline-input -mx-2 w-[calc(100%+1rem)] resize-y rounded-md border-0 bg-transparent px-2 py-1.5 text-base font-medium leading-relaxed text-slate-900 outline-none transition placeholder:font-normal placeholder:text-slate-400 hover:bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500/30 dark:text-slate-100 dark:placeholder:text-slate-500 dark:hover:bg-white/[0.04] dark:focus:bg-slate-950 sm:text-sm';

/** Wadah form bergaya tabel: label di kiri, isian di kanan, dipisah garis tipis. */
export function AdminFormTable({ children }: { children: ReactNode }) {
  return (
    <div className="divide-y divide-slate-200/80 overflow-hidden rounded-xl border border-slate-200/80 dark:divide-white/10 dark:border-white/10">
      {children}
    </div>
  );
}

/** Satu baris form: label (kolom kiri) dan isian (kolom kanan). */
export function AdminField({
  label,
  hint,
  children,
  className = '',
}: {
  label: string;
  hint?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={`grid gap-1 px-4 py-1.5 sm:grid-cols-[13rem_minmax(0,1fr)] sm:items-start sm:gap-0 ${className}`}>
      <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 sm:pt-2">{label}</span>
      <span className="grid min-w-0 gap-1">
        {children}
        {hint && <span className="pb-1 text-[11px] leading-4 text-slate-500 dark:text-slate-400">{hint}</span>}
      </span>
    </label>
  );
}

export function AdminFormAlert({ message }: { message: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-400/20 dark:bg-red-950/40 dark:text-red-300">
      {message}
    </p>
  );
}

export function AdminFormActions({
  saving,
  submitLabel,
  onCancel,
}: {
  saving: boolean;
  submitLabel: string;
  onCancel: () => void;
}) {
  const { t } = useLang();
  return (
    <div className="mt-1 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
      <button
        type="button"
        onClick={onCancel}
        className="inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200 dark:hover:bg-white/[0.08]"
      >
        {t('Batal', 'Cancel')}
      </button>
      <button
        type="submit"
        disabled={saving}
        className="inline-flex min-h-10 items-center justify-center rounded-xl bg-blue-700 px-5 text-sm font-bold text-white transition-colors hover:bg-blue-800 disabled:cursor-wait disabled:opacity-60"
      >
        {saving ? t('Menyimpan…', 'Saving…') : submitLabel}
      </button>
    </div>
  );
}

const iconButtonBase =
  'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border outline-none transition-colors focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-50';

export function AdminEditButton({ onClick, disabled, label }: { onClick: () => void; disabled?: boolean; label?: string }) {
  const { t } = useLang();
  const text = label || t('Edit', 'Edit');
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={text}
      title={text}
      className={`${iconButtonBase} border-blue-200 bg-white text-blue-700 hover:bg-blue-50 focus-visible:ring-blue-500 dark:border-sky-400/30 dark:bg-white/[0.04] dark:text-sky-300 dark:hover:bg-sky-400/10`}
    >
      <Pencil aria-hidden="true" className="h-4 w-4" />
    </button>
  );
}

export function AdminDeleteButton({ onClick, disabled, label }: { onClick: () => void; disabled?: boolean; label?: string }) {
  const { t } = useLang();
  const text = label || t('Hapus', 'Delete');
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={text}
      title={text}
      className={`${iconButtonBase} border-red-200 bg-white text-red-700 hover:bg-red-50 focus-visible:ring-red-500 dark:border-red-400/30 dark:bg-white/[0.04] dark:text-red-300 dark:hover:bg-red-400/10`}
    >
      <Trash2 aria-hidden="true" className="h-4 w-4" />
    </button>
  );
}
