'use client';

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Trash2 } from 'lucide-react';
import { useLang } from '@/lib/i18n';

type ConfirmOptions = {
  message: string;
  title?: string;
  confirmLabel?: string;
};

type PendingConfirm = ConfirmOptions & {
  resolve: (confirmed: boolean) => void;
};

/**
 * Pengganti window.confirm yang mengikuti tema admin (terang/gelap).
 * Pakai: const { confirmAction, confirmDialog } = useConfirmDialog();
 *        if (!await confirmAction({ message: '...' })) return;
 *        ...render {confirmDialog} di dalam halaman.
 */
export default function useConfirmDialog(): {
  confirmAction: (options: ConfirmOptions | string) => Promise<boolean>;
  confirmDialog: ReactNode;
} {
  const { t } = useLang();
  const [pending, setPending] = useState<PendingConfirm | null>(null);
  const titleId = useId();
  const messageId = useId();
  const cancelRef = useRef<HTMLButtonElement>(null);
  const pendingRef = useRef<PendingConfirm | null>(null);

  useEffect(() => {
    pendingRef.current = pending;
  }, [pending]);

  const close = useCallback((confirmed: boolean) => {
    pendingRef.current?.resolve(confirmed);
    pendingRef.current = null;
    setPending(null);
  }, []);

  const confirmAction = useCallback((options: ConfirmOptions | string) => {
    const normalized = typeof options === 'string' ? { message: options } : options;
    return new Promise<boolean>((resolve) => {
      pendingRef.current?.resolve(false);
      setPending({ ...normalized, resolve });
    });
  }, []);

  const open = pending !== null;
  useEffect(() => {
    if (!open) return;

    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close(false);
    };

    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    cancelRef.current?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
      previouslyFocused?.focus();
    };
  }, [open, close]);

  // Jika komponen dilepas saat dialog terbuka, anggap dibatalkan.
  useEffect(() => () => pendingRef.current?.resolve(false), []);

  const confirmDialog = pending ? (
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) close(false);
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={messageId}
        className="w-full max-w-md rounded-3xl border border-white/80 bg-white p-6 text-slate-800 shadow-2xl dark:border-white/10 dark:bg-slate-900 dark:text-slate-100 sm:p-7"
      >
        <div className="flex items-start gap-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-700 dark:bg-red-400/10 dark:text-red-300">
            <Trash2 aria-hidden="true" className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h2 id={titleId} className="text-lg font-black text-slate-950 dark:text-white">
              {pending.title ?? t('Hapus data?', 'Delete data?')}
            </h2>
            <p id={messageId} className="mt-2 break-words text-sm leading-6 text-slate-600 dark:text-slate-300">
              {pending.message}
            </p>
          </div>
        </div>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button
            ref={cancelRef}
            type="button"
            onClick={() => close(false)}
            className="inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 outline-none transition-colors hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-blue-500 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200 dark:hover:bg-white/[0.08]"
          >
            {t('Batal', 'Cancel')}
          </button>
          <button
            type="button"
            onClick={() => close(true)}
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-red-700 px-4 text-sm font-bold text-white outline-none transition-colors hover:bg-red-800 focus-visible:ring-2 focus-visible:ring-red-500 focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900"
          >
            <Trash2 aria-hidden="true" className="h-4 w-4" />
            {pending.confirmLabel ?? t('Ya, hapus', 'Yes, delete')}
          </button>
        </div>
      </div>
    </div>
  ) : null;

  return { confirmAction, confirmDialog };
}
