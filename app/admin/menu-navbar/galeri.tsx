'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Clapperboard, Images, Play } from 'lucide-react';
import { useLang } from '@/lib/i18n';
import { supabase } from '@/lib/supabase';
import { englishFor } from '@/lib/translate';
import { deleteSchoolImage, uploadSchoolImage } from '@/lib/storage';
import { getYouTubeVideoId } from '@/lib/youtube';
import AdminFormModal from '../components/AdminFormModal';
import AdminImageField from '../components/AdminImageField';
import { AdminDeleteButton, AdminEditButton, AdminField, AdminFormActions, AdminFormAlert, AdminFormTable, adminInputClass } from '../components/AdminFormFields';
import AdminNavbar from '../components/navbar';
import AdminStatBox from '../components/AdminStatBox';
import useConfirmDialog from '../components/useConfirmDialog';

type GalleryItem = {
  id: string;
  media_type: 'photo' | 'video';
  title: string;
  title_en?: string | null;
  media_url: string;
  storage_path: string | null;
  created_at: string;
};

type MediaType = GalleryItem['media_type'];

export default function AdminGalleryPage({ mediaType }: { mediaType: MediaType }) {
  const router = useRouter();
  const { t } = useLang();
  const { confirmAction, confirmDialog } = useConfirmDialog();
  const [items, setItems] = useState<GalleryItem[]>([]);
  const [editing, setEditing] = useState<GalleryItem | null>(null);
  const [title, setTitle] = useState('');
  const [videoUrl, setVideoUrl] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState('');
  const [message, setMessage] = useState('');
  const [formOpen, setFormOpen] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from('school_gallery_items')
      .select('*')
      .eq('media_type', mediaType)
      .order('media_type')
      .order('sort_order')
      .order('created_at', { ascending: false });
    if (error) {
      console.error('Failed to load school gallery items:', error);
      setMessage(t('Konten galeri belum dapat dimuat.', 'Gallery content could not be loaded.'));
      return false;
    }
    setItems(data || []);
    return true;
  }, [mediaType, t]);

  useEffect(() => {
    let active = true;
    const initialize = async () => {
      const { data: sessionData, error } = await supabase.auth.getSession();
      if (error) {
        console.error('Failed to read gallery admin session:', error);
        if (active) setMessage(t('Sesi admin tidak dapat diverifikasi.', 'The admin session could not be verified.'));
      } else if (!sessionData.session) {
        router.replace('/admin/login');
      } else if (active) {
        await load();
      }
      if (active) setLoading(false);
    };
    void initialize();
    return () => { active = false; };
  }, [load, router, t]);

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    setSaving(true);
    setMessage('');
    let uploadedPath: string | null = null;
    let mediaUrl = editing?.media_type === 'photo' ? editing.media_url : videoUrl.trim();
    let storagePath = editing?.media_type === 'photo' ? editing.storage_path : null;
    let translationFailed = false;

    try {
      if (!title.trim()) {
        throw new Error(t('Judul/keterangan wajib diisi.', 'A title or caption is required.'));
      }
      if (mediaType === 'photo') {
        if (!file && !editing) throw new Error(t('Pilih foto terlebih dahulu.', 'Choose a photo first.'));
        if (file && !['image/jpeg', 'image/png'].includes(file.type)) {
          throw new Error(t('Foto harus berupa JPG atau PNG.', 'Photos must be JPG or PNG.'));
        }
        if (file && file.size > 10 * 1024 * 1024) {
          throw new Error(t('Ukuran foto maksimal 10 MB.', 'Photos must be 10 MB or smaller.'));
        }
        if (file) {
          const uploaded = await uploadSchoolImage(file, 'galeri');
          uploadedPath = uploaded.filePath;
          storagePath = uploaded.filePath;
          mediaUrl = uploaded.publicUrl;
        }
      } else if (!mediaUrl || !getYouTubeVideoId(mediaUrl)) {
        throw new Error(t('Masukkan tautan video YouTube yang valid.', 'Enter a valid YouTube video link.'));
      }

      const { english, ok: translated } = await englishFor(
        { title },
        editing ? { id: { title: editing.title }, en: { title: editing.title_en } } : undefined,
      );
      translationFailed = !translated;
      const payload = {
        media_type: mediaType,
        title: title.trim(),
        title_en: english.title,
        media_url: mediaUrl,
        storage_path: storagePath,
      };
      const result = editing
        ? await supabase.from('school_gallery_items').update(payload).eq('id', editing.id)
        : await supabase.from('school_gallery_items').insert(payload);
      if (result.error) throw result.error;

      const cleanupSucceeded = !editing?.storage_path || !file || await deleteSchoolImage(editing.storage_path);
      setTitle('');
      setVideoUrl('');
      setFile(null);
      setEditing(null);
      form.reset();
      const refreshed = await load();
      const savedMessage = refreshed
        ? editing
          ? t('Konten galeri berhasil diperbarui.', 'Gallery item updated successfully.')
          : t('Konten galeri berhasil ditambahkan.', 'Gallery item added successfully.')
        : editing
          ? t('Konten galeri berhasil diperbarui, tetapi daftar belum dapat diperbarui.', 'Gallery item was updated, but the list could not be refreshed.')
          : t('Konten galeri berhasil ditambahkan, tetapi daftar belum dapat diperbarui.', 'Gallery item was added, but the list could not be refreshed.');
      setMessage(cleanupSucceeded
        ? savedMessage
        : `${savedMessage} ${t('Foto lama belum berhasil dihapus dari penyimpanan.', 'The old photo could not be deleted from storage.')}`);
      setFormOpen(false);
      if (translationFailed) setMessage((current) => `${current} ${t('Catatan: terjemahan Bahasa Inggris otomatis gagal, versi Inggris sementara memakai teks Bahasa Indonesia.', 'Note: automatic English translation failed, so the English version temporarily uses the Indonesian text.')}`);
    } catch (error) {
      console.error('Failed to save school gallery item:', error);
      if (uploadedPath) await deleteSchoolImage(uploadedPath);
      setMessage(error instanceof Error ? error.message : t('Konten galeri belum berhasil disimpan.', 'The gallery item could not be saved.'));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (item: GalleryItem): Promise<boolean> => {
    const confirmation = item.media_type === 'photo'
      ? t(`Hapus foto “${item.title}” dari galeri?`, `Remove photo “${item.title}” from the gallery?`)
      : t(`Hapus video YouTube “${item.title}” dari galeri?`, `Remove YouTube video “${item.title}” from the gallery?`);
    if (!await confirmAction(confirmation)) return false;
    setBusyId(item.id);
    setMessage('');

    const { error } = await supabase.from('school_gallery_items').delete().eq('id', item.id);
    if (error) {
      console.error('Failed to remove school gallery item:', error);
      setMessage(t('Konten galeri belum berhasil dihapus.', 'The gallery item could not be deleted.'));
      setBusyId('');
      return false;
    }

    setItems((current) => current.filter((currentItem) => currentItem.id !== item.id));
    const cleanupSucceeded = !item.storage_path || await deleteSchoolImage(item.storage_path);
    if (!cleanupSucceeded) {
      setMessage(t('Konten sudah dihapus, tetapi file foto belum berhasil dibersihkan dari penyimpanan.', 'The gallery item was removed, but its image file could not be deleted from storage.'));
    }
    setBusyId('');
    return true;
  };

  const openAddForm = () => {
    setMessage('');
    setEditing(null);
    setTitle('');
    setVideoUrl('');
    setFile(null);
    setFormOpen(true);
  };

  const openEditForm = (item: GalleryItem) => {
    setMessage('');
    setEditing(item);
    setTitle(item.title);
    setVideoUrl(item.media_type === 'video' ? item.media_url : '');
    setFile(null);
    setFormOpen(true);
  };

  return (
    <div className="min-h-screen bg-slate-50 p-3 text-slate-800 dark:bg-slate-950 dark:text-slate-100 sm:p-6">
      <div className="mx-auto max-w-6xl space-y-7 pt-20 sm:pt-24">
        <AdminNavbar />
        <header className="flex flex-col items-start justify-between gap-4 border-b border-slate-200/70 pb-5 dark:border-white/10 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-600 dark:text-sky-400">{t('Dokumentasi Sekolah', 'School Documentation')}</p>
            <h1 className="mt-2 text-2xl font-black text-blue-950 dark:text-white sm:text-3xl">{mediaType === 'photo' ? t('Kelola Galeri Foto', 'Manage Photo Gallery') : t('Kelola Video YouTube', 'Manage YouTube Videos')}</h1>
            <p className="mt-2 text-sm leading-6 text-slate-500 dark:text-slate-400">{mediaType === 'photo'
              ? t('Kelola foto kegiatan sekolah yang tampil di galeri foto.', 'Manage school photos shown in the photo gallery.')
              : t('Kelola tautan video YouTube. Thumbnail diambil otomatis dari YouTube.', 'Manage YouTube video links. Thumbnails are loaded automatically from YouTube.')}</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <AdminStatBox icon={mediaType === 'photo' ? Images : Clapperboard} value={items.length} label={mediaType === 'photo' ? t('Total foto', 'Total photos') : t('Total video', 'Total videos')} />
            <button type="button" onClick={openAddForm} className="rounded-xl bg-blue-700 px-4 py-3 text-sm font-bold text-white transition-colors hover:bg-blue-800">
              {mediaType === 'photo' ? t('Tambah Foto', 'Add Photo') : t('Tambah Video', 'Add Video')}
            </button>
          </div>
        </header>

        {message && <p role="status" className="rounded-xl border border-blue-200 bg-blue-50 p-3 text-sm text-blue-800 dark:border-sky-400/20 dark:bg-sky-400/10 dark:text-sky-200">{message}</p>}

        {loading ? (
          <div className="admin-loading" role="status"><span>{t('Memuat galeri…', 'Loading gallery…')}</span></div>
        ) : (
          <section className="rounded-2xl border border-slate-200/80 bg-white/85 p-5 shadow-sm dark:border-white/10 dark:bg-white/[0.04] sm:p-7">
            <h2 className="text-lg font-black text-slate-950 dark:text-white">{mediaType === 'photo' ? t('Foto yang dikelola', 'Managed photos') : t('Video yang dikelola', 'Managed videos')} ({items.length})</h2>
            {mediaType === 'video' && <p className="mt-2 text-xs leading-5 text-slate-500 dark:text-slate-400">{t('Cukup tempel tautan YouTube saat menambah atau mengedit video. Thumbnail akan mengikuti video secara otomatis.', 'Paste a YouTube link when adding or editing a video. Its thumbnail will update automatically.')}</p>}
            <div className="mt-5 grid gap-3">
              {items.map((item) => {
                const videoId = item.media_type === 'video' ? getYouTubeVideoId(item.media_url) : null;
                const thumbnail = item.media_type === 'photo'
                  ? item.media_url
                  : videoId ? `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg` : null;
                return (
                  <article key={item.id} className="flex flex-col gap-4 overflow-hidden rounded-2xl border border-slate-100 p-4 dark:border-white/10 sm:flex-row">
                    <div className="relative h-32 w-full shrink-0 overflow-hidden rounded-xl bg-slate-100 dark:bg-slate-900 sm:w-48">
                      {thumbnail ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={thumbnail} alt={item.title} className="h-full w-full object-cover" />
                      ) : (
                        <div className="flex h-full items-center justify-center px-2 text-center text-xs text-slate-500 dark:text-slate-400">
                          {t('Thumbnail tidak tersedia', 'Thumbnail unavailable')}
                        </div>
                      )}
                      {item.media_type === 'video' && thumbnail && (
                        <span className="absolute inset-0 flex items-center justify-center">
                          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-black/60 text-white">
                            <Play aria-hidden="true" className="ml-0.5 h-4 w-4 fill-current" />
                          </span>
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="break-words font-bold">{item.title}</h3>
                      {item.title_en && <p className="mt-1 break-words text-xs text-slate-500 dark:text-slate-400">{item.title_en}</p>}
                      {item.media_type === 'video' && (
                        <a href={item.media_url} target="_blank" rel="noopener noreferrer" className="mt-1 block truncate text-xs text-blue-700 underline dark:text-sky-300">
                          {item.media_url}
                        </a>
                      )}
                    </div>
                    <div className="flex shrink-0 gap-2 self-start sm:flex-col sm:self-center">
                      <AdminEditButton onClick={() => openEditForm(item)} disabled={busyId === item.id} />
                      <AdminDeleteButton onClick={() => void remove(item)} disabled={busyId === item.id} label={mediaType === 'photo' ? t('Hapus foto', 'Delete photo') : t('Hapus video', 'Delete video')} />
                    </div>
                  </article>
                );
              })}
              {items.length === 0 && <p className="py-8 text-center text-sm text-slate-500 dark:text-slate-400">{mediaType === 'photo' ? t('Belum ada foto.', 'No photos yet.') : t('Belum ada video.', 'No videos yet.')}</p>}
            </div>
          </section>
        )}

        <AdminFormModal open={formOpen} title={editing
          ? mediaType === 'photo' ? t('Edit Foto', 'Edit Photo') : t('Edit Video YouTube', 'Edit YouTube Video')
          : mediaType === 'photo' ? t('Tambah Foto', 'Add Photo') : t('Tambah Video YouTube', 'Add YouTube Video')} onClose={() => setFormOpen(false)}>
            <form onSubmit={save} className="grid gap-4">
              <AdminFormAlert message={message} />
              <AdminFormTable>
              {mediaType === 'photo' ? (
                <AdminImageField
                  label={t('Foto', 'Photo')}
                  imageUrl={editing?.media_type === 'photo' ? editing.media_url : null}
                  file={file}
                  removeImage={false}
                  allowRemoveImage={Boolean(editing)}
                  onFileChange={setFile}
                  onRemoveImage={() => {
                    // Foto adalah isi utama item galeri, jadi "hapus foto" menghapus item ini.
                    if (!editing) return;
                    void remove(editing).then((deleted) => {
                      if (deleted) {
                        setFormOpen(false);
                        setEditing(null);
                      }
                    });
                  }}
                  onRestoreImage={() => {}}
                  unavailableLabel={t('Klik untuk memilih foto', 'Click to choose a photo')}
                  chooseImageLabel={t('Pilih foto', 'Choose photo')}
                  removeImageLabel={t('Hapus foto dari galeri', 'Delete photo from gallery')}
                  restoreImageLabel={t('Batalkan', 'Cancel')}
                />
              ) : (
                <AdminField
                  label={t('Tautan video YouTube', 'YouTube video link')}
                  hint={t('Tempel tautan YouTube. Thumbnail diambil otomatis.', 'Paste the YouTube link. The thumbnail is loaded automatically.')}
                >
                  <input required type="url" value={videoUrl} onChange={(event) => setVideoUrl(event.target.value)} placeholder="https://youtu.be/…" className={adminInputClass} />
                  {getYouTubeVideoId(videoUrl) && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={`https://i.ytimg.com/vi/${getYouTubeVideoId(videoUrl)}/hqdefault.jpg`} alt="" className="mt-2 aspect-video w-full rounded-xl bg-slate-100 object-cover dark:bg-slate-900" />
                  )}
                </AdminField>
              )}
              <AdminField label={t('Judul / keterangan', 'Title / caption')}>
                <input required maxLength={180} placeholder={t('Contoh: Upacara Hari Pahlawan 2026', 'Example: Heroes Day Ceremony 2026')} value={title} onChange={(event) => setTitle(event.target.value)} className={adminInputClass} />
              </AdminField>
              </AdminFormTable>
              <AdminFormActions
                saving={saving}
                submitLabel={editing ? t('Simpan perubahan', 'Save changes') : t('Tambahkan ke galeri', 'Add to gallery')}
                onCancel={() => setFormOpen(false)}
              />
            </form>
        </AdminFormModal>
      </div>
      {confirmDialog}
    </div>
  );
}
