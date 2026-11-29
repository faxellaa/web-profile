import type { CellHookData } from 'jspdf-autotable';
import type { jsPDF } from 'jspdf';
import {
  HEADMASTER_SIGNER, LETTERHEAD_LINES, LOGO_LEFT_RATIO, LOGO_LEFT_URL, LOGO_RIGHT_RATIO, LOGO_RIGHT_URL,
  NIP_DOTS, NIP_NIK_DOTS, SIGNATURE_DOTS, cellText, downloadBlob, fetchBytes, signatureDate,
  type AdminReport,
} from '@/lib/admin-report-layout';

export type { AdminReport, AdminReportCell, AdminReportColumn } from '@/lib/admin-report-layout';

// A4 landscape, satuan point.
const MARGIN_X = 40;
const LETTERHEAD_TOP = 22;
const LOGO_HEIGHT = 58;
const LETTERHEAD_BOTTOM = 102;
const TABLE_TOP_NEXT_PAGES = LETTERHEAD_BOTTOM + 12;
const TITLE_Y = LETTERHEAD_BOTTOM + 22;
const TABLE_TOP_FIRST_PAGE = TITLE_Y + 24;
const SIGNATURE_HEIGHT = 120;

function drawLetterhead(doc: jsPDF, logoLeft: Uint8Array, logoRight: Uint8Array): void {
  const pageWidth = doc.internal.pageSize.getWidth();
  const leftWidth = LOGO_HEIGHT * LOGO_LEFT_RATIO;
  const rightWidth = LOGO_HEIGHT * LOGO_RIGHT_RATIO;
  doc.addImage(logoLeft, 'PNG', MARGIN_X + 40 - leftWidth / 2, LETTERHEAD_TOP + 4, leftWidth, LOGO_HEIGHT);
  doc.addImage(logoRight, 'PNG', pageWidth - MARGIN_X - 40 - rightWidth / 2, LETTERHEAD_TOP + 4, rightWidth, LOGO_HEIGHT);

  doc.setTextColor(0, 0, 0);
  // Posisi baris kop (baseline), disesuaikan dengan ukuran huruf tiap baris.
  const baselines = [LETTERHEAD_TOP + 10, LETTERHEAD_TOP + 23, LETTERHEAD_TOP + 41, LETTERHEAD_TOP + 55, LETTERHEAD_TOP + 67];
  LETTERHEAD_LINES.forEach((line, index) => {
    doc.setFont('helvetica', line.bold ? 'bold' : 'normal');
    doc.setFontSize(line.size);
    doc.text(line.text, pageWidth / 2, baselines[index], { align: 'center' });
  });

  doc.setDrawColor(0, 0, 0);
  doc.setLineWidth(2);
  doc.line(MARGIN_X, LETTERHEAD_BOTTOM - 4, pageWidth - MARGIN_X, LETTERHEAD_BOTTOM - 4);
  doc.setLineWidth(0.6);
  doc.line(MARGIN_X, LETTERHEAD_BOTTOM - 1, pageWidth - MARGIN_X, LETTERHEAD_BOTTOM - 1);
}

function drawSignature(doc: jsPDF, top: number, signerRole: string): void {
  const pageWidth = doc.internal.pageSize.getWidth();
  const contentWidth = pageWidth - MARGIN_X * 2;
  const leftX = MARGIN_X + contentWidth * 0.2;
  const rightX = MARGIN_X + contentWidth * 0.8;

  doc.setTextColor(0, 0, 0);
  doc.setFont('times', 'normal');
  doc.setFontSize(10.5);
  doc.text(HEADMASTER_SIGNER.title, leftX, top, { align: 'center' });
  doc.text(signatureDate(), rightX, top, { align: 'center' });
  doc.text(HEADMASTER_SIGNER.role, leftX, top + 14, { align: 'center' });
  doc.text(signerRole, rightX, top + 14, { align: 'center' });

  const nameY = top + 74;
  doc.setFont('times', 'bold');
  doc.text(HEADMASTER_SIGNER.name, leftX, nameY, { align: 'center' });
  const nameWidth = doc.getTextWidth(HEADMASTER_SIGNER.name);
  doc.setLineWidth(0.6);
  doc.line(leftX - nameWidth / 2, nameY + 2, leftX + nameWidth / 2, nameY + 2);
  doc.text(SIGNATURE_DOTS, rightX, nameY, { align: 'center' });

  doc.setFont('times', 'normal');
  doc.text(NIP_DOTS, leftX, nameY + 14, { align: 'center' });
  doc.text(NIP_NIK_DOTS, rightX, nameY + 14, { align: 'center' });
}

export async function exportAdminReportToPdf(report: AdminReport): Promise<void> {
  const [{ jsPDF }, { autoTable }, logoLeft, logoRight] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
    fetchBytes(LOGO_LEFT_URL),
    fetchBytes(LOGO_RIGHT_URL),
  ]);
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4', compress: true });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const contentWidth = pageWidth - MARGIN_X * 2;
  const totalWeight = report.columns.reduce((sum, column) => sum + column.width, 0);
  const columnStyles = Object.fromEntries(
    report.columns.map((column, index) => [
      index,
      { cellWidth: contentWidth * column.width / totalWeight, halign: column.align ?? 'left' },
    ]),
  );

  // Halaman pertama: judul dan periode di bawah kop.
  drawLetterhead(doc, logoLeft, logoRight);
  doc.setTextColor(0, 0, 0);
  doc.setFont('times', 'bold');
  doc.setFontSize(12);
  doc.text(report.title.toLocaleUpperCase('id-ID'), pageWidth / 2, TITLE_Y, { align: 'center' });
  doc.setFont('times', 'normal');
  doc.setFontSize(9.5);
  doc.text(report.period, pageWidth / 2, TITLE_Y + 13, { align: 'center' });

  autoTable(doc, {
    head: [report.columns.map(({ header }) => header)],
    body: report.rows.map((row) => report.columns.map((_, index) => cellText(row[index]))),
    startY: TABLE_TOP_FIRST_PAGE,
    margin: { top: TABLE_TOP_NEXT_PAGES, right: MARGIN_X, bottom: 40, left: MARGIN_X },
    tableWidth: contentWidth,
    theme: 'grid',
    showHead: 'everyPage',
    styles: {
      font: 'times',
      fontSize: 8.5,
      cellPadding: { top: 2.5, bottom: 2.5, left: 3, right: 3 },
      overflow: 'linebreak',
      textColor: [0, 0, 0],
      lineColor: [0, 0, 0],
      lineWidth: 0.5,
      valign: 'middle',
    },
    headStyles: {
      fillColor: [242, 242, 242],
      textColor: [0, 0, 0],
      fontStyle: 'bold',
      halign: 'center',
      valign: 'middle',
    },
    bodyStyles: { fillColor: [255, 255, 255] },
    columnStyles,
    willDrawPage: (data) => {
      if (data.pageNumber > 1) drawLetterhead(doc, logoLeft, logoRight);
    },
    didDrawCell: (data: CellHookData) => {
      if (data.section !== 'body') return;
      const value = report.rows[data.row.index]?.[data.column.index];
      if (typeof value !== 'string' && value?.hyperlink) {
        doc.link(data.cell.x, data.cell.y, data.cell.width, data.cell.height, { url: value.hyperlink });
      }
    },
  });

  // Blok tanda tangan; pindah ke halaman baru bila tidak cukup ruang.
  const finalY = (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? TABLE_TOP_FIRST_PAGE;
  let signatureTop = finalY + 30;
  if (signatureTop + SIGNATURE_HEIGHT > pageHeight - 40) {
    doc.addPage();
    drawLetterhead(doc, logoLeft, logoRight);
    signatureTop = TABLE_TOP_NEXT_PAGES + 20;
  }
  drawSignature(doc, signatureTop, report.signerRole);

  const pageCount = doc.getNumberOfPages();
  for (let page = 1; page <= pageCount; page += 1) {
    doc.setPage(page);
    doc.setFont('times', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(0, 0, 0);
    doc.text(`Halaman ${page} dari ${pageCount}`, pageWidth / 2, pageHeight - 18, { align: 'center' });
  }

  downloadBlob(doc.output('blob'), `${report.fileName}.pdf`);
}
