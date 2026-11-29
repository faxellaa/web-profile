import { supabase } from '@/lib/supabase';

type TextFields = Record<string, string>;

async function requestTranslations(texts: string[]): Promise<string[] | null> {
  try {
    const { data } = await supabase.auth.getSession();
    const token = data.session?.access_token;
    if (!token) return null;

    const response = await fetch('/api/translate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ texts }),
    });
    if (!response.ok) return null;

    const result = (await response.json()) as { translations?: unknown };
    const translations = result.translations;
    if (!Array.isArray(translations) || translations.length !== texts.length) return null;
    return translations.map((value, index) => (typeof value === 'string' && value.trim() ? value : texts[index]));
  } catch (error) {
    console.error('Automatic translation failed:', error);
    return null;
  }
}

/**
 * Membuat versi Bahasa Inggris dari kolom-kolom Bahasa Indonesia lewat /api/translate.
 *
 * - Saat mengedit, kolom yang teks Indonesianya tidak berubah tetap memakai
 *   terjemahan lama (`previous`), jadi tidak diterjemahkan ulang.
 * - Jika layanan terjemahan gagal, teks Indonesia dipakai sementara dan `ok` = false,
 *   supaya penyimpanan data tetap berjalan.
 */
export async function englishFor<T extends TextFields>(
  fields: T,
  previous?: { id: Partial<Record<keyof T, string | null>>; en: Partial<Record<keyof T, string | null>> },
): Promise<{ english: T; ok: boolean }> {
  const english = { ...fields };
  const keysToTranslate: (keyof T)[] = [];

  (Object.keys(fields) as (keyof T)[]).forEach((key) => {
    const text = fields[key].trim();
    const previousEnglish = previous?.en[key]?.trim();
    if (!text) {
      english[key] = '' as T[keyof T];
    } else if (previousEnglish && previous?.id[key]?.trim() === text) {
      english[key] = previousEnglish as T[keyof T];
    } else {
      keysToTranslate.push(key);
    }
  });

  if (keysToTranslate.length === 0) return { english, ok: true };

  const translations = await requestTranslations(keysToTranslate.map((key) => fields[key].trim()));
  keysToTranslate.forEach((key, index) => {
    english[key] = (translations?.[index] ?? fields[key].trim()) as T[keyof T];
  });
  return { english, ok: translations !== null };
}
