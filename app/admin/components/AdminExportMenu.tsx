'use client';

import { useEffect, useRef, useState } from 'react';
import { ChevronDown, FileDown, FileSpreadsheet, FileText, FileType } from 'lucide-react';
import { useLang } from '@/lib/i18n';

export type ExportFormat = 'pdf' | 'docx' | 'xlsx';

export default function AdminExportMenu({
  exporting,
  onExport,
}: {
  exporting: '' | ExportFormat;
  onExport: (format: ExportFormat) => void;
}) {
  const { t } = useLang();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (event: MouseEvent | KeyboardEvent) => {
      if (event instanceof KeyboardEvent) {
        if (event.key === 'Escape') setOpen(false);
        return;
      }
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    window.addEventListener('mousedown', close);
    window.addEventListener('keydown', close);
    return () => {
      window.removeEventListener('mousedown', close);
      window.removeEventListener('keydown', close);
    };
  }, [open]);

  const items: { format: ExportFormat; label: string; icon: typeof FileText; color: string }[] = [
    { format: 'pdf', label: 'PDF', icon: FileType, color: 'text-red-600 dark:text-red-300' },
    { format: 'docx', label: 'Word', icon: FileText, color: 'text-blue-700 dark:text-sky-300' },
    { format: 'xlsx', label: 'Excel', icon: FileSpreadsheet, color: 'text-emerald-700 dark:text-emerald-300' },
  ];
  const busyLabel = items.find((item) => item.format === exporting)?.label;

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        disabled={exporting !== ''}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-blue-800 disabled:cursor-wait disabled:opacity-60"
      >
        <FileDown aria-hidden="true" className="h-4 w-4" />
        {busyLabel ? t(`Menyiapkan ${busyLabel}…`, `Preparing ${busyLabel}…`) : t('Ekspor', 'Export')}
        <ChevronDown aria-hidden="true" className={`h-4 w-4 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 z-30 mt-2 w-40 overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-white/10 dark:bg-slate-900"
        >
          {items.map(({ format, label, icon: Icon, color }) => (
            <button
              key={format}
              type="button"
              role="menuitem"
              onClick={() => {
                setOpen(false);
                onExport(format);
              }}
              className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm font-semibold text-slate-900 transition-colors hover:bg-slate-50 dark:text-white dark:hover:bg-white/[0.06]"
            >
              <Icon aria-hidden="true" className={`h-4 w-4 shrink-0 ${color}`} />
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
