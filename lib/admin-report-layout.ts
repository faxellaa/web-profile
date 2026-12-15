import { HEADMASTER_NAME } from '@/lib/school-content';

// Pengaturan bersama untuk laporan admin (PDF, Word, Excel) supaya ketiganya
// punya kop, judul, tabel, dan blok tanda tangan dengan posisi yang sama.

export type AdminReportCell = string | {
  text: string;
  hyperlink?: string;
  tooltip?: string;
};

export type AdminReportColumn = {
  header: string;
  width: number;
  align?: 'left' | 'center' | 'right';
};

export type AdminReport = {
  title: string;
  fileName: string;
  columns: AdminReportColumn[];
  rows: AdminReportCell[][];
  period: string;
  /**
   * Jabatan penanda tangan kedua di kanan, misalnya "Petugas Tata Usaha".
   * Kosongkan bila laporan cukup ditandatangani Kepala Sekolah saja.
   */
  signerRole?: string;
};

export const LETTERHEAD_LINES = [
  { text: 'MAJELIS PENDIDIKAN DASAR MENENGAH DAN PENDIDIKAN NON FORMAL', size: 10.5, bold: true },
  { text: 'PIMPINAN DAERAH MUHAMMADIYAH BANYUMAS', size: 10.5, bold: true },
  { text: 'SMP MUHAMMADIYAH KEMBARAN', size: 15, bold: true },
  { text: 'Alamat : Jl. Masjid No. 2 Kramat, Kembaran, Banyumas 53182', size: 9.5, bold: false },
  { text: 'Email : smpmkembaran@gmail.com', size: 9.5, bold: false },
] as const;

export const LOGO_LEFT_URL = '/img/laporan/logo-muhammadiyah.png';
export const LOGO_RIGHT_URL = '/img/laporan/logo-smp.png';
/** Rasio lebar/tinggi logo (lebar / tinggi piksel asli). */
export const LOGO_LEFT_RATIO = 246 / 298;
export const LOGO_RIGHT_RATIO = 400 / 382;

export const SIGNATURE_CITY = 'Kembaran';
export const HEADMASTER_SIGNER = { title: 'Mengetahui,', role: 'Kepala Sekolah', name: HEADMASTER_NAME };
export const SIGNATURE_DOTS = '....................................................';
export const NIP_DOTS = 'NIP. ........................................';
export const NIP_NIK_DOTS = 'NIP/NIK. ................................';

export type SignatureLine = { text: string; bold?: boolean; underline?: boolean };

/**
 * Isi blok tanda tangan. Baris ke-3 (indeks 2) adalah nama/garis tanda tangan.
 * Tanpa signerRole, hanya Kepala Sekolah di kanan bersama tempat dan tanggal.
 */
export function signatureBlocks(report: Pick<AdminReport, 'signerRole'>): { left: SignatureLine[] | null; right: SignatureLine[] } {
  const headmasterName = { text: HEADMASTER_SIGNER.name, bold: true, underline: true };
  if (!report.signerRole) {
    return {
      left: null,
      right: [{ text: signatureDate() }, { text: HEADMASTER_SIGNER.role }, headmasterName, { text: NIP_DOTS }],
    };
  }
  return {
    left: [{ text: HEADMASTER_SIGNER.title }, { text: HEADMASTER_SIGNER.role }, headmasterName, { text: NIP_DOTS }],
    right: [{ text: signatureDate() }, { text: report.signerRole }, { text: SIGNATURE_DOTS, bold: true }, { text: NIP_NIK_DOTS }],
  };
}

export function signatureDate(date = new Date()): string {
  return `${SIGNATURE_CITY}, ${date.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}`;
}

export function cellText(cell: AdminReportCell | undefined): string {
  if (cell === undefined || cell === '') return '—';
  return typeof cell === 'string' ? cell : cell.text;
}

export async function fetchBytes(url: string): Promise<Uint8Array> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Request for ${url} failed with status ${response.status}`);
  return new Uint8Array(await response.arrayBuffer());
}

export function downloadBlob(blob: Blob, fileName: string): void {
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}
