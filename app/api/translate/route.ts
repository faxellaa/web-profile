import { createClient } from '@supabase/supabase-js';

// Terjemahan otomatis Indonesia -> Inggris untuk form admin.
// Memakai layanan Google Translate publik (tanpa API key, gratis).
// Hanya admin sekolah yang sudah login yang boleh memakai endpoint ini.

export const runtime = 'nodejs';

const MAX_TEXTS = 10;
const MAX_TEXT_LENGTH = 5000;
const TRANSLATE_TIMEOUT_MS = 15_000;

async function isSchoolAdmin(request: Request): Promise<boolean> {
  const authorization = request.headers.get('authorization') || '';
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
  if (!token) return false;

  const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    || process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) return false;

  const supabase = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) return false;
  return data.user.app_metadata?.role === 'admin';
}

async function translateOne(text: string): Promise<string> {
  if (!text.trim()) return '';

  const response = await fetch('https://translate.googleapis.com/translate_a/single?client=gtx&sl=id&tl=en&dt=t', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8' },
    body: new URLSearchParams({ q: text }).toString(),
    signal: AbortSignal.timeout(TRANSLATE_TIMEOUT_MS),
    cache: 'no-store',
  });
  if (!response.ok) throw new Error(`Translate request failed with status ${response.status}`);

  const result: unknown = await response.json();
  if (!Array.isArray(result) || !Array.isArray(result[0])) throw new Error('Unexpected translate response');

  const translated = (result[0] as unknown[])
    .map((segment) => (Array.isArray(segment) && typeof segment[0] === 'string' ? segment[0] : ''))
    .join('');
  if (!translated.trim()) throw new Error('Empty translation');
  return translated;
}

export async function POST(request: Request) {
  if (!(await isSchoolAdmin(request))) {
    return Response.json({ error: 'Akses ditolak.' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Format permintaan tidak valid.' }, { status: 400 });
  }

  const texts = (body as { texts?: unknown })?.texts;
  if (
    !Array.isArray(texts)
    || texts.length === 0
    || texts.length > MAX_TEXTS
    || texts.some((text) => typeof text !== 'string' || text.length > MAX_TEXT_LENGTH)
  ) {
    return Response.json({ error: 'Teks yang akan diterjemahkan tidak valid.' }, { status: 400 });
  }

  try {
    const translations = await Promise.all((texts as string[]).map(translateOne));
    return Response.json({ translations });
  } catch (error) {
    console.error('Automatic translation failed:', error);
    return Response.json({ error: 'Terjemahan otomatis sedang tidak tersedia.' }, { status: 502 });
  }
}
