import type { LucideIcon } from 'lucide-react';

/** Kotak kecil berikon untuk menampilkan jumlah data di header halaman kelola data. */
export default function AdminStatBox({ icon: Icon, value, label }: { icon: LucideIcon; value: number | string; label: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700 dark:bg-sky-400/10 dark:text-sky-300">
        <Icon aria-hidden="true" className="h-[18px] w-[18px]" />
      </span>
      <span className="grid leading-tight">
        <span className="text-xl font-black text-slate-900 dark:text-white">{value}</span>
        <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{label}</span>
      </span>
    </div>
  );
}
