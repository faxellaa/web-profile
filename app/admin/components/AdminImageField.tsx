'use client';

import { useEffect, useId, useMemo } from 'react';
import { ImagePlus, Pencil, RotateCcw, Trash2 } from 'lucide-react';
import { useLang } from '@/lib/i18n';

type AdminImageFieldProps = {
  label: string;
  imageUrl?: string | null;
  file: File | null;
  removeImage: boolean;
  allowRemoveImage?: boolean;
  onFileChange: (file: File | null) => void;
  onRemoveImage: () => void;
  onRestoreImage: () => void;
  unavailableLabel: string;
  chooseImageLabel: string;
  removeImageLabel: string;
  restoreImageLabel: string;
  hint?: string;
};

export default function AdminImageField({
  label,
  imageUrl,
  file,
  removeImage,
  allowRemoveImage = true,
  onFileChange,
  onRemoveImage,
  onRestoreImage,
  unavailableLabel,
  chooseImageLabel,
  removeImageLabel,
  restoreImageLabel,
  hint,
}: AdminImageFieldProps) {
  const { t } = useLang();
  const inputId = useId();
  const filePreview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);

  useEffect(() => () => {
    if (filePreview) URL.revokeObjectURL(filePreview);
  }, [filePreview]);

  const previewUrl = filePreview || (!removeImage ? imageUrl : null);
  const canRemove = Boolean(file) || (Boolean(imageUrl) && allowRemoveImage && !removeImage);
  const iconButton = 'inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg outline-none transition-colors focus-visible:ring-2';

  return (
    <div className="grid gap-1.5 px-4 py-2.5 sm:grid-cols-[13rem_minmax(0,1fr)] sm:items-center sm:gap-0">
      <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">{label}</span>
      <div className="flex min-w-0 items-center gap-3">
        <div className="relative aspect-[4/3] w-20 shrink-0 overflow-hidden rounded-md border border-slate-200 bg-slate-50 dark:border-white/10 dark:bg-slate-950">
          {previewUrl ? (
            <label
              htmlFor={inputId}
              title={t('Ganti foto', 'Change photo')}
              aria-label={t('Ganti foto', 'Change photo')}
              className="group block h-full w-full cursor-pointer"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={previewUrl} alt="" className="h-full w-full object-cover" />
              <span className="absolute inset-0 flex items-center justify-center bg-black/45 text-white opacity-0 transition-opacity group-hover:opacity-100 [@media(hover:none)]:bg-black/25 [@media(hover:none)]:opacity-100">
                <Pencil aria-hidden="true" className="h-5 w-5" />
              </span>
            </label>
          ) : (
            <label
              htmlFor={inputId}
              title={chooseImageLabel}
              aria-label={unavailableLabel}
              className="flex h-full w-full cursor-pointer flex-col items-center justify-center gap-1 text-slate-400 transition-colors hover:bg-blue-50 hover:text-blue-600 dark:text-slate-500 dark:hover:bg-sky-400/10 dark:hover:text-sky-300"
            >
              <ImagePlus aria-hidden="true" className="h-5 w-5" />
              <span className="text-[11px] font-semibold">{chooseImageLabel}</span>
            </label>
          )}
        </div>
        <input
          id={inputId}
          type="file"
          accept="image/jpeg,image/png"
          onChange={(event) => {
            onFileChange(event.target.files?.[0] ?? null);
            event.target.value = '';
          }}
          className="sr-only"
        />
        <div className="grid min-w-0 flex-1 gap-0.5 text-[11px] leading-4 text-slate-500 dark:text-slate-400">
          {file && <p className="break-all text-sm font-medium text-slate-900 dark:text-slate-100">{file.name}</p>}
          {!file && removeImage && <p>{t('Foto akan dihapus saat disimpan.', 'The photo will be removed when you save.')}</p>}
          <p>{hint || t('JPG atau PNG · maks. 10 MB', 'JPG or PNG · max. 10 MB')}</p>
          {!file && removeImage && imageUrl && (
            <button type="button" onClick={onRestoreImage} className="inline-flex w-fit items-center gap-1 font-semibold text-blue-700 hover:underline dark:text-sky-300">
              <RotateCcw aria-hidden="true" className="h-3 w-3" />
              {restoreImageLabel}
            </button>
          )}
        </div>
        {canRemove && (
          <button
            type="button"
            onClick={() => (file ? onFileChange(null) : onRemoveImage())}
            aria-label={file ? t('Batalkan pilihan foto', 'Undo photo selection') : removeImageLabel}
            title={file ? t('Batalkan pilihan foto', 'Undo photo selection') : removeImageLabel}
            className={`${iconButton} text-red-600 hover:bg-red-50 focus-visible:ring-red-500 dark:text-red-300 dark:hover:bg-red-400/10`}
          >
            <Trash2 aria-hidden="true" className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}
