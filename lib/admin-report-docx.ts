import {
  HEADMASTER_SIGNER, LETTERHEAD_LINES, LOGO_LEFT_RATIO, LOGO_LEFT_URL, LOGO_RIGHT_RATIO, LOGO_RIGHT_URL,
  NIP_DOTS, NIP_NIK_DOTS, SIGNATURE_DOTS, cellText, downloadBlob, fetchBytes, signatureDate,
  type AdminReport,
} from '@/lib/admin-report-layout';

// Ekspor laporan admin ke Word (.docx): A4 landscape, kop di header setiap
// halaman, "Halaman x dari y" di footer, tabel, lalu blok tanda tangan.

const LOGO_HEIGHT_PX = 70;
const FONT_BODY = 'Times New Roman';
const FONT_HEAD = 'Arial';

export async function exportAdminReportToDocx(report: AdminReport): Promise<void> {
  const [docx, logoLeft, logoRight] = await Promise.all([
    import('docx'),
    fetchBytes(LOGO_LEFT_URL),
    fetchBytes(LOGO_RIGHT_URL),
  ]);
  const {
    AlignmentType, BorderStyle, Document, ExternalHyperlink, Footer, Header, ImageRun, Packer, PageNumber,
    PageOrientation, Paragraph, ShadingType, Table, TableCell, TableLayoutType, TableRow, TextRun,
    VerticalAlign, WidthType,
  } = docx;

  // A4 (twip) ditulis potret, diputar jadi landscape.
  const pageWidthPortrait = 11906;
  const pageHeightPortrait = 16838;
  const marginX = 850;
  const contentWidth = pageHeightPortrait - marginX * 2; // 15138
  const totalWeight = report.columns.reduce((sum, column) => sum + column.width, 0);
  const columnWidths = report.columns.map((column) => Math.floor(contentWidth * column.width / totalWeight));

  const none = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
  const noBorders = { top: none, bottom: none, left: none, right: none };
  const line = { style: BorderStyle.SINGLE, size: 4, color: '000000' };
  const cellBorders = { top: line, bottom: line, left: line, right: line };
  const alignOf = (align?: 'left' | 'center' | 'right') => (
    align === 'center' ? AlignmentType.CENTER : align === 'right' ? AlignmentType.RIGHT : AlignmentType.LEFT
  );

  const logoCell = (data: Uint8Array, ratio: number) => new TableCell({
    width: { size: 2000, type: WidthType.DXA },
    borders: noBorders,
    verticalAlign: VerticalAlign.CENTER,
    children: [new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [new ImageRun({
        type: 'png',
        data,
        transformation: { width: Math.round(LOGO_HEIGHT_PX * ratio), height: LOGO_HEIGHT_PX },
      })],
    })],
  });

  const header = new Header({
    children: [
      new Table({
        width: { size: contentWidth, type: WidthType.DXA },
        columnWidths: [2000, contentWidth - 4000, 2000],
        layout: TableLayoutType.FIXED,
        borders: { ...noBorders, insideHorizontal: none, insideVertical: none },
        rows: [new TableRow({
          children: [
            logoCell(logoLeft, LOGO_LEFT_RATIO),
            new TableCell({
              width: { size: contentWidth - 4000, type: WidthType.DXA },
              borders: noBorders,
              verticalAlign: VerticalAlign.CENTER,
              children: LETTERHEAD_LINES.map((item) => new Paragraph({
                alignment: AlignmentType.CENTER,
                spacing: { after: 20 },
                children: [new TextRun({ text: item.text, bold: item.bold, size: Math.round(item.size * 2), font: FONT_HEAD })],
              })),
            }),
            logoCell(logoRight, LOGO_RIGHT_RATIO),
          ],
        })],
      }),
      new Paragraph({
        spacing: { before: 40, after: 60 },
        border: { bottom: { style: BorderStyle.THICK_THIN_SMALL_GAP, size: 18, color: '000000', space: 1 } },
        children: [],
      }),
    ],
  });

  const footer = new Footer({
    children: [new Paragraph({
      alignment: AlignmentType.CENTER,
      children: [
        new TextRun({ children: ['Halaman ', PageNumber.CURRENT, ' dari ', PageNumber.TOTAL_PAGES], size: 18, font: FONT_BODY }),
      ],
    })],
  });

  const headerRow = new TableRow({
    tableHeader: true,
    cantSplit: true,
    children: report.columns.map((column, index) => new TableCell({
      width: { size: columnWidths[index], type: WidthType.DXA },
      borders: cellBorders,
      shading: { type: ShadingType.CLEAR, color: 'auto', fill: 'F2F2F2' },
      verticalAlign: VerticalAlign.CENTER,
      margins: { top: 30, bottom: 30, left: 50, right: 50 },
      children: [new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [new TextRun({ text: column.header, bold: true, size: 18, font: FONT_BODY })],
      })],
    })),
  });

  const bodyRows = report.rows.map((row) => new TableRow({
    cantSplit: true,
    children: report.columns.map((column, index) => {
      const cell = row[index];
      const text = cellText(cell);
      const run = new TextRun({ text, size: 18, font: FONT_BODY, ...(typeof cell !== 'string' && cell?.hyperlink ? { color: '1D4ED8', underline: {} } : {}) });
      return new TableCell({
        width: { size: columnWidths[index], type: WidthType.DXA },
        borders: cellBorders,
        verticalAlign: VerticalAlign.CENTER,
        margins: { top: 30, bottom: 30, left: 50, right: 50 },
        children: [new Paragraph({
          alignment: alignOf(column.align),
          children: [typeof cell !== 'string' && cell?.hyperlink ? new ExternalHyperlink({ link: cell.hyperlink, children: [run] }) : run],
        })],
      });
    }),
  }));

  const signatureParagraph = (text: string, options: { bold?: boolean; underline?: boolean; before?: number } = {}) => new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: options.before ?? 0 },
    children: [new TextRun({ text, bold: options.bold, underline: options.underline ? {} : undefined, size: 21, font: FONT_BODY })],
  });
  const half = Math.floor(contentWidth / 2);
  const signature = new Table({
    width: { size: contentWidth, type: WidthType.DXA },
    columnWidths: [half, contentWidth - half],
    layout: TableLayoutType.FIXED,
    borders: { ...noBorders, insideHorizontal: none, insideVertical: none },
    rows: [new TableRow({
      cantSplit: true,
      children: [
        new TableCell({
          width: { size: half, type: WidthType.DXA },
          borders: noBorders,
          children: [
            signatureParagraph(HEADMASTER_SIGNER.title),
            signatureParagraph(HEADMASTER_SIGNER.role),
            signatureParagraph(HEADMASTER_SIGNER.name, { bold: true, underline: true, before: 1100 }),
            signatureParagraph(NIP_DOTS),
          ],
        }),
        new TableCell({
          width: { size: contentWidth - half, type: WidthType.DXA },
          borders: noBorders,
          children: [
            signatureParagraph(signatureDate()),
            signatureParagraph(report.signerRole),
            signatureParagraph(SIGNATURE_DOTS, { bold: true, before: 1100 }),
            signatureParagraph(NIP_NIK_DOTS),
          ],
        }),
      ],
    })],
  });

  const document = new Document({
    creator: 'SMP Muhammadiyah Kembaran',
    title: report.title,
    sections: [{
      properties: {
        page: {
          size: { width: pageWidthPortrait, height: pageHeightPortrait, orientation: PageOrientation.LANDSCAPE },
          margin: { top: 2500, bottom: 900, left: marginX, right: marginX, header: 400, footer: 400 },
        },
      },
      headers: { default: header },
      footers: { default: footer },
      children: [
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { before: 60, after: 20 },
          children: [new TextRun({ text: report.title.toLocaleUpperCase('id-ID'), bold: true, size: 24, font: FONT_BODY })],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 160 },
          children: [new TextRun({ text: report.period, size: 19, font: FONT_BODY })],
        }),
        new Table({
          width: { size: contentWidth, type: WidthType.DXA },
          columnWidths,
          layout: TableLayoutType.FIXED,
          rows: [headerRow, ...bodyRows],
        }),
        new Paragraph({ spacing: { after: 300 }, children: [] }),
        signature,
      ],
    }],
  });

  downloadBlob(await Packer.toBlob(document), `${report.fileName}.docx`);
}
