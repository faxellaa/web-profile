import {
  HEADMASTER_SIGNER, LETTERHEAD_LINES, LOGO_LEFT_RATIO, LOGO_LEFT_URL, LOGO_RIGHT_RATIO, LOGO_RIGHT_URL,
  NIP_DOTS, NIP_NIK_DOTS, SIGNATURE_DOTS, cellText, downloadBlob, fetchBytes, signatureDate,
  type AdminReport,
} from '@/lib/admin-report-layout';

// Ekspor laporan admin ke Excel (.xlsx) dengan tata letak yang sama:
// kop (baris 1-6), judul (8), periode (9), header tabel (11), data, tanda tangan.

const TOTAL_WIDTH_CHARS = 170;
const LOGO_HEIGHT_PX = 78;
const HEADER_ROW = 11;

export async function exportAdminReportToXlsx(report: AdminReport): Promise<void> {
  const [excelModule, logoLeft, logoRight] = await Promise.all([
    import('exceljs'),
    fetchBytes(LOGO_LEFT_URL),
    fetchBytes(LOGO_RIGHT_URL),
  ]);
  const ExcelJS = (excelModule as unknown as { default?: typeof excelModule }).default ?? excelModule;

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'SMP Muhammadiyah Kembaran';
  const sheet = workbook.addWorksheet('Laporan', {
    pageSetup: {
      paperSize: 9,
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      horizontalCentered: true,
      margins: { left: 0.4, right: 0.4, top: 0.4, bottom: 0.5, header: 0.2, footer: 0.2 },
      printTitlesRow: `1:${HEADER_ROW}`,
    },
    headerFooter: { oddFooter: '&C&"Times New Roman"&9Halaman &P dari &N' },
    views: [{ showGridLines: false }],
  });

  const columnCount = report.columns.length;
  const totalWeight = report.columns.reduce((sum, column) => sum + column.width, 0);
  sheet.columns = report.columns.map((column) => ({ width: Math.max(4, TOTAL_WIDTH_CHARS * column.width / totalWeight) }));
  const lastColumn = sheet.getColumn(columnCount).letter;
  const merge = (row: number) => sheet.mergeCells(`A${row}:${lastColumn}${row}`);

  // Kop surat.
  const letterheadHeights = [15, 15, 20, 14, 14];
  LETTERHEAD_LINES.forEach((line, index) => {
    const rowNumber = index + 1;
    merge(rowNumber);
    const cell = sheet.getCell(`A${rowNumber}`);
    cell.value = line.text;
    cell.font = { name: 'Arial', size: line.size, bold: line.bold };
    cell.alignment = { horizontal: 'center', vertical: 'middle' };
    sheet.getRow(rowNumber).height = letterheadHeights[index];
  });
  sheet.getRow(6).height = 6;
  for (let column = 1; column <= columnCount; column += 1) {
    sheet.getRow(6).getCell(column).border = { bottom: { style: 'double', color: { argb: 'FF000000' } } };
  }
  sheet.getRow(7).height = 8;

  const leftLogo = workbook.addImage({ buffer: logoLeft.buffer as ArrayBuffer, extension: 'png' });
  const rightLogo = workbook.addImage({ buffer: logoRight.buffer as ArrayBuffer, extension: 'png' });
  sheet.addImage(leftLogo, { tl: { col: 0.15, row: 0.1 }, ext: { width: Math.round(LOGO_HEIGHT_PX * LOGO_LEFT_RATIO), height: LOGO_HEIGHT_PX } });
  sheet.addImage(rightLogo, {
    tl: { col: Math.max(columnCount - 1.1, 0), row: 0.1 },
    ext: { width: Math.round(LOGO_HEIGHT_PX * LOGO_RIGHT_RATIO), height: LOGO_HEIGHT_PX },
  });

  // Judul dan periode.
  merge(8);
  Object.assign(sheet.getCell('A8'), {
    value: report.title.toLocaleUpperCase('id-ID'),
    font: { name: 'Arial', size: 12, bold: true },
    alignment: { horizontal: 'center', vertical: 'middle' },
  });
  sheet.getRow(8).height = 18;
  merge(9);
  Object.assign(sheet.getCell('A9'), {
    value: report.period,
    font: { name: 'Arial', size: 9.5 },
    alignment: { horizontal: 'center', vertical: 'middle' },
  });
  sheet.getRow(10).height = 8;

  // Tabel.
  const thin = { style: 'thin' as const, color: { argb: 'FF000000' } };
  const borders = { top: thin, bottom: thin, left: thin, right: thin };
  const headerRow = sheet.getRow(HEADER_ROW);
  headerRow.height = 26;
  report.columns.forEach((column, index) => {
    const cell = headerRow.getCell(index + 1);
    cell.value = column.header;
    cell.font = { name: 'Times New Roman', size: 10, bold: true };
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF2F2F2' } };
    cell.border = borders;
  });

  report.rows.forEach((row, rowIndex) => {
    const sheetRow = sheet.getRow(HEADER_ROW + 1 + rowIndex);
    report.columns.forEach((column, index) => {
      const source = row[index];
      const cell = sheetRow.getCell(index + 1);
      const text = cellText(source);
      cell.value = typeof source !== 'string' && source?.hyperlink
        ? { text, hyperlink: source.hyperlink, tooltip: source.tooltip }
        : text;
      cell.font = typeof source !== 'string' && source?.hyperlink
        ? { name: 'Times New Roman', size: 10, color: { argb: 'FF1D4ED8' }, underline: true }
        : { name: 'Times New Roman', size: 10 };
      cell.alignment = { horizontal: column.align ?? 'left', vertical: 'middle', wrapText: true };
      cell.border = borders;
    });
  });

  // Tanda tangan.
  const signatureTop = HEADER_ROW + report.rows.length + 3;
  const leftEnd = sheet.getColumn(Math.max(1, Math.floor(columnCount / 2))).letter;
  const rightStart = sheet.getColumn(Math.min(columnCount, Math.floor(columnCount / 2) + 1)).letter;
  const signatureRows: [string, string, { bold?: boolean; underline?: boolean }][] = [
    [HEADMASTER_SIGNER.title, signatureDate(), {}],
    [HEADMASTER_SIGNER.role, report.signerRole, {}],
    ['', '', {}],
    [HEADMASTER_SIGNER.name, SIGNATURE_DOTS, { bold: true }],
    [NIP_DOTS, NIP_NIK_DOTS, {}],
  ];
  signatureRows.forEach(([left, right, style], index) => {
    const rowNumber = signatureTop + index;
    sheet.mergeCells(`A${rowNumber}:${leftEnd}${rowNumber}`);
    sheet.mergeCells(`${rightStart}${rowNumber}:${lastColumn}${rowNumber}`);
    const leftCell = sheet.getCell(`A${rowNumber}`);
    const rightCell = sheet.getCell(`${rightStart}${rowNumber}`);
    leftCell.value = left;
    rightCell.value = right;
    leftCell.font = { name: 'Times New Roman', size: 10.5, bold: style.bold, underline: index === 3 };
    rightCell.font = { name: 'Times New Roman', size: 10.5, bold: style.bold };
    leftCell.alignment = { horizontal: 'center', vertical: 'middle' };
    rightCell.alignment = { horizontal: 'center', vertical: 'middle' };
    sheet.getRow(rowNumber).height = index === 2 ? 48 : 16;
  });

  const buffer = await workbook.xlsx.writeBuffer();
  downloadBlob(
    new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }),
    `${report.fileName}.xlsx`,
  );
}
