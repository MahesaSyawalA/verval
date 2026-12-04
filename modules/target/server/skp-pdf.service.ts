import { readFile } from "node:fs/promises";
import path from "node:path";
import {
  PDFDocument,
  rgb,
  StandardFonts,
  type PDFFont,
  type PDFImage,
  type PDFPage,
} from "pdf-lib";
import type {
  EvaluasiSkpDosenData,
  EvaluasiSkpTicketRow,
  MatriksPeranHasilRow,
} from "./skp-pdf.repository";

const A4_LANDSCAPE_W = 841.89;
const A4_LANDSCAPE_H = 595.28;
const MARGIN_X = 42;
const MARGIN_TOP = 40;
const MARGIN_BOTTOM = 44;
const CONTENT_W = A4_LANDSCAPE_W - MARGIN_X * 2;
const BLACK = rgb(0, 0, 0);
const HEADER_BG = rgb(0.95, 0.97, 0.99);
const SECTION_BG = rgb(0.89, 0.93, 0.98);
const BORDER_COLOR = rgb(0.2, 0.2, 0.2);

export const OFFICIAL_SKP_SIGNER = {
  namaLengkap: "Mochamad Iqbal Ardimansyah, S.T., M.Kom.",
  nip: "920190219910328101",
  pangkatGolongan: "Penata - III/c",
  jabatan: "Ketua Program Studi Rekayasa Perangkat Lunak",
  unitKerja: "Kampus UPI di Cibiru",
} as const;

interface StyledLine {
  text: string;
  bold?: boolean;
  italic?: boolean;
  indentX?: number;
  isSpacer?: boolean;
}

/**
 * Membersihkan karakter non-WinAnsi sambil mempertahankan newline (\n / \r).
 */
function toWinAnsiSafe(text: string): string {
  return (text ?? "")
    .replace(/\u2013|\u2014/g, "-")
    .replace(/\u2018|\u2019/g, "'")
    .replace(/\u201C|\u201D/g, '"')
    .replace(/\u2022|\u00B7/g, "-")
    .replace(/\u2264/g, "<=")
    .replace(/\u2265/g, ">=")
    .replace(/\u00B1/g, "+/-")
    .replace(/[^\x0A\x0D\x20-\x7E\xA0-\xFF]/g, "");
}

function wrapSingleParagraph(
  paragraph: string,
  font: PDFFont,
  size: number,
  maxWidth: number,
): string[] {
  const words = paragraph.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const result: string[] = [];
  let current = "";

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      current = candidate;
    } else {
      if (current) result.push(current);
      current = word;
    }
  }
  if (current) result.push(current);
  return result;
}

function wrapPlainLines(
  text: string,
  font: PDFFont,
  size: number,
  maxWidth: number,
): StyledLine[] {
  const safe = toWinAnsiSafe(text);
  const paragraphs = safe.split(/\r?\n/);
  const result: StyledLine[] = [];

  for (const para of paragraphs) {
    if (!para.trim()) {
      result.push({ text: "", isSpacer: true });
      continue;
    }
    const wrapped = wrapSingleParagraph(para, font, size, maxWidth);
    for (const line of wrapped) {
      result.push({ text: line });
    }
  }

  return result.length > 0 ? result : [{ text: "-" }];
}

function wrapNumberedList(
  items: string[],
  font: PDFFont,
  size: number,
  maxWidth: number,
): StyledLine[] {
  if (items.length === 0) return [{ text: "Belum dibagi ke dosen" }];
  const lines: StyledLine[] = [];
  const hangingIndent = 14;

  items.forEach((item, idx) => {
    const prefix = `${idx + 1}. `;
    const safeItem = toWinAnsiSafe(item).replace(/\r?\n/g, " ");
    const firstLineMaxW = maxWidth - font.widthOfTextAtSize(prefix, size);
    const words = safeItem.split(/\s+/).filter(Boolean);

    let firstLine = "";
    let restStartIdx = words.length;
    for (let i = 0; i < words.length; i += 1) {
      const candidate = firstLine ? `${firstLine} ${words[i]}` : words[i];
      if (font.widthOfTextAtSize(candidate, size) <= firstLineMaxW || !firstLine) {
        firstLine = candidate;
      } else {
        restStartIdx = i;
        break;
      }
    }

    lines.push({ text: `${prefix}${firstLine}`, indentX: 0 });

    if (restStartIdx < words.length) {
      const restText = words.slice(restStartIdx).join(" ");
      const wrappedRest = wrapSingleParagraph(
        restText,
        font,
        size,
        maxWidth - hangingIndent,
      );
      for (const r of wrappedRest) {
        lines.push({ text: r, indentX: hangingIndent });
      }
    }
  });

  return lines;
}

function formatQuantityDisplay(qty: number, satuan: string): string {
  const formatted = qty.toLocaleString("id-ID");
  if (/^rupiah$/i.test(satuan.trim())) {
    return `Rp${formatted}`;
  }
  return `${formatted} ${satuan}`;
}

function formatLongIndoDate(date: Date): string {
  return date.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

async function embedUpiLogo(pdfDoc: PDFDocument): Promise<PDFImage | null> {
  try {
    const logoPath = path.join(
      process.cwd(),
      "public",
      "assets",
      "logos",
      "upi-logos.png",
    );
    const bytes = await readFile(logoPath);
    return await pdfDoc.embedPng(bytes);
  } catch {
    return null;
  }
}

function computeCellHeight(
  lines: StyledLine[],
  lineHeight: number,
  spacerHeight: number,
): number {
  let h = 0;
  for (const l of lines) {
    h += l.isSpacer ? spacerHeight : lineHeight;
  }
  return h;
}

function drawStyledTableRow(
  page: PDFPage,
  topY: number,
  rowHeight: number,
  colWidths: number[],
  cells: Array<{ lines: StyledLine[]; align?: "left" | "center" }>,
  fonts: { regular: PDFFont; bold: PDFFont; italic?: PDFFont },
  fontSize: number,
  lineHeight: number,
  spacerHeight = 6,
  paddingTop = 10,
  fillBg?: ReturnType<typeof rgb>,
): number {
  const bottomY = topY - rowHeight;
  let x = MARGIN_X;

  for (let i = 0; i < colWidths.length; i += 1) {
    const w = colWidths[i];
    page.drawRectangle({
      x,
      y: bottomY,
      width: w,
      height: rowHeight,
      color: fillBg,
      borderColor: BORDER_COLOR,
      borderWidth: 0.75,
    });

    const cell = cells[i];
    if (cell) {
      let textY = topY - paddingTop - fontSize * 0.75;
      for (const line of cell.lines) {
        if (line.isSpacer) {
          textY -= spacerHeight;
          continue;
        }
        const activeFont = line.bold
          ? fonts.bold
          : line.italic && fonts.italic
            ? fonts.italic
            : fonts.regular;
        const textW = activeFont.widthOfTextAtSize(line.text, fontSize);
        const drawX =
          cell.align === "center"
            ? x + Math.max(4, (w - textW) / 2)
            : x + 8 + (line.indentX ?? 0);

        page.drawText(line.text, {
          x: drawX,
          y: textY,
          size: fontSize,
          font: activeFont,
          color: BLACK,
        });
        textY -= lineHeight;
      }
    }

    x += w;
  }

  return bottomY;
}

/* ========================================================================== */
/* 1. Generator PDF Matriks Peran Hasil (A4 Landscape — sesuai sampel 2026)   */
/* ========================================================================== */

export async function generateMatriksPeranHasilPdf(
  rows: MatriksPeranHasilRow[],
  tahun: number,
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const regular = await pdfDoc.embedFont(StandardFonts.TimesRoman);
  const bold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
  const fonts = { regular, bold };
  const logo = await embedUpiLogo(pdfDoc);

  let page = pdfDoc.addPage([A4_LANDSCAPE_W, A4_LANDSCAPE_H]);
  let y = A4_LANDSCAPE_H - MARGIN_TOP;

  // Logo UPI center top
  if (logo) {
    const logoSize = 48;
    page.drawImage(logo, {
      x: (A4_LANDSCAPE_W - logoSize) / 2,
      y: y - logoSize,
      width: logoSize,
      height: logoSize,
    });
    y -= logoSize + 16;
  }

  const headerLines = [
    `Matriks Peran Hasil ${tahun}`,
    "Ketua Program Studi Rekayasa Perangkat Lunak",
    "dengan",
    "Dosen Program Studi Rekayasa Perangkat Lunak",
  ];
  for (const line of headerLines) {
    const w = bold.widthOfTextAtSize(line, 11.5);
    page.drawText(line, {
      x: (A4_LANDSCAPE_W - w) / 2,
      y,
      size: 11.5,
      font: bold,
      color: BLACK,
    });
    y -= 15.5;
  }
  y -= 8;

  const colWidths = [180, 360, CONTENT_W - 180 - 360];
  const fontSize = 9.5;
  const lineH = 13;
  const spacerH = 7;
  const padY = 9;

  const drawHeader = (targetPage: PDFPage, startY: number): number =>
    drawStyledTableRow(
      targetPage,
      startY,
      26,
      colWidths,
      [
        { lines: [{ text: "Indikator Kinerja Utama", bold: true }] },
        {
          lines: [
            {
              text: "Keterangan Indikator Target Program Studi dan Ukuran Keberhasilan Individu",
              bold: true,
            },
          ],
        },
        { lines: [{ text: "Penanggung Jawab", bold: true }] },
      ],
      fonts,
      9.5,
      12.5,
      5,
      8,
      HEADER_BG,
    );

  y = drawHeader(page, y);

  if (rows.length === 0) {
    y = drawStyledTableRow(
      page,
      y,
      28,
      [CONTENT_W],
      [
        {
          lines: [
            { text: `Belum ada data Master Target untuk tahun ${tahun}.` },
          ],
          align: "center",
        },
      ],
      fonts,
      9.5,
      12.5,
    );
  } else {
    for (const row of rows) {
      // Kolom 1: Hanya Nama Indikator / Target (tanpa kode [IKU] IKU-xx di dokumen PDF resmi)
      const col1Lines: StyledLine[] = wrapSingleParagraph(
        toWinAnsiSafe(row.namaTarget),
        regular,
        fontSize,
        colWidths[0] - 16,
      ).map((text) => ({ text }));

      // Kolom 2: Terstruktur per seksi sesuai sampel (Bold heading + regular body + spasi antar seksi)
      const col2Lines: StyledLine[] = [];
      col2Lines.push({
        text: "Ukuran Keberhasilan / Indikator Kinerja Individu:",
        bold: true,
      });
      if (row.deskripsiIndikator && row.deskripsiIndikator.trim()) {
        col2Lines.push(
          ...wrapPlainLines(
            row.deskripsiIndikator,
            regular,
            fontSize,
            colWidths[1] - 16,
          ),
        );
      } else {
        col2Lines.push({
          text: `${toWinAnsiSafe(row.namaTarget)} (${row.jenisHasil}).`,
        });
      }

      if (row.targetNarasi && row.targetNarasi.trim()) {
        col2Lines.push({ text: "", isSpacer: true });
        col2Lines.push({ text: "Target:", bold: true });
        col2Lines.push(
          ...wrapPlainLines(
            row.targetNarasi,
            regular,
            fontSize,
            colWidths[1] - 16,
          ),
        );
      }

      col2Lines.push({ text: "", isSpacer: true });
      col2Lines.push({ text: "Target Kuantitatif:", bold: true });
      col2Lines.push({
        text: `${formatQuantityDisplay(row.kuantitasTotal, row.satuan)} (${row.jenisHasil})`,
      });

      // Kolom 3: Daftar bernomor Penanggung Jawab (tiap dosen baris baru + hanging indent)
      const pjItems = row.penanggungJawab.map(
        (pj) =>
          `${pj.dosenNama} (${formatQuantityDisplay(pj.kuantitasDitugaskan, row.satuan)})`,
      );
      const col3Lines = wrapNumberedList(
        pjItems,
        regular,
        fontSize,
        colWidths[2] - 16,
      );

      const maxContentH = Math.max(
        computeCellHeight(col1Lines, lineH, spacerH),
        computeCellHeight(col2Lines, lineH, spacerH),
        computeCellHeight(col3Lines, lineH, spacerH),
      );
      const rowH = Math.max(36, maxContentH + padY * 2);

      if (y - rowH < MARGIN_BOTTOM) {
        page = pdfDoc.addPage([A4_LANDSCAPE_W, A4_LANDSCAPE_H]);
        y = A4_LANDSCAPE_H - MARGIN_TOP;
        y = drawHeader(page, y);
      }

      y = drawStyledTableRow(
        page,
        y,
        rowH,
        colWidths,
        [{ lines: col1Lines }, { lines: col2Lines }, { lines: col3Lines }],
        fonts,
        fontSize,
        lineH,
        spacerH,
        padY,
      );
    }
  }

  // Blok Tanda Tangan Kaprodi
  if (y < 135) {
    page = pdfDoc.addPage([A4_LANDSCAPE_W, A4_LANDSCAPE_H]);
    y = A4_LANDSCAPE_H - MARGIN_TOP - 20;
  }

  y -= 26;
  const sigX = A4_LANDSCAPE_W - MARGIN_X - 245;
  page.drawText(`Bandung, ${formatLongIndoDate(new Date())}`, {
    x: sigX,
    y,
    size: 10.5,
    font: regular,
    color: BLACK,
  });
  y -= 15;
  page.drawText("Ketua Program Studi RPL,", {
    x: sigX,
    y,
    size: 10.5,
    font: regular,
    color: BLACK,
  });
  y -= 54;
  page.drawText(OFFICIAL_SKP_SIGNER.namaLengkap, {
    x: sigX,
    y,
    size: 10.5,
    font: bold,
    color: BLACK,
  });
  y -= 15;
  page.drawText(`NIP. ${OFFICIAL_SKP_SIGNER.nip}`, {
    x: sigX,
    y,
    size: 10.5,
    font: regular,
    color: BLACK,
  });

  return pdfDoc.save();
}

/* ========================================================================== */
/* 2. Generator PDF Rekap Evaluasi Kinerja SKP Akhir Tahun (A4 Landscape)     */
/* ========================================================================== */

function formatRatingCell(rating: EvaluasiSkpTicketRow["ratingEkspektasi"]): {
  label: string;
  score: string;
} {
  if (rating === "Di_Atas_Ekspektasi") {
    return { label: "DI ATAS EKSPEKTASI", score: "3" };
  }
  if (rating === "Sesuai_Ekspektasi") {
    return { label: "SESUAI EKSPEKTASI", score: "2" };
  }
  if (rating === "Di_Bawah_Ekspektasi") {
    return { label: "DI BAWAH EKSPEKTASI", score: "1" };
  }
  return { label: "BELUM DINILAI", score: "-" };
}

/**
 * Tabel Identitas 6 Kolom (NO | LABEL | NILAI | NO | LABEL | NILAI) sesuai sampel resmi SKP.
 */
function drawSkpIdentityTable(
  page: PDFPage,
  startY: number,
  dosen: EvaluasiSkpDosenData["dosen"],
  fonts: { regular: PDFFont; bold: PDFFont; italic?: PDFFont },
): number {
  const halfW = CONTENT_W / 2;
  const noW = 24;
  const labelW = 118;
  const valW = halfW - noW - labelW;

  let y = drawStyledTableRow(
    page,
    startY,
    19,
    [noW, halfW - noW, noW, halfW - noW],
    [
      { lines: [{ text: "NO", bold: true }], align: "center" },
      { lines: [{ text: "PEGAWAI YANG DINILAI", bold: true }], align: "center" },
      { lines: [{ text: "NO", bold: true }], align: "center" },
      {
        lines: [{ text: "PEJABAT PENILAI KINERJA", bold: true }],
        align: "center",
      },
    ],
    fonts,
    8.8,
    11,
    4,
    5,
    SECTION_BG,
  );

  const rows: Array<[string, string, string, string]> = [
    ["1", "NAMA", dosen.namaLengkap, OFFICIAL_SKP_SIGNER.namaLengkap],
    ["2", "NIP", dosen.nip, OFFICIAL_SKP_SIGNER.nip],
    [
      "3",
      "PANGKAT/ GOL. RUANG",
      dosen.pangkatGolongan || "-",
      OFFICIAL_SKP_SIGNER.pangkatGolongan,
    ],
    ["4", "JABATAN", dosen.jabatan || dosen.role, OFFICIAL_SKP_SIGNER.jabatan],
    ["5", "UNIT KERJA", OFFICIAL_SKP_SIGNER.unitKerja, OFFICIAL_SKP_SIGNER.unitKerja],
  ];

  const fontSize = 8.6;
  const lineH = 11;

  for (const [num, label, leftVal, rightVal] of rows) {
    const leftLines = wrapSingleParagraph(
      toWinAnsiSafe(leftVal),
      fonts.regular,
      fontSize,
      valW - 14,
    ).map((text) => ({ text }));
    const rightLines = wrapSingleParagraph(
      toWinAnsiSafe(rightVal),
      fonts.regular,
      fontSize,
      valW - 14,
    ).map((text) => ({ text }));

    const maxLines = Math.max(1, leftLines.length, rightLines.length);
    const rowH = Math.max(17, maxLines * lineH + 7);

    y = drawStyledTableRow(
      page,
      y,
      rowH,
      [noW, labelW, valW, noW, labelW, valW],
      [
        { lines: [{ text: num }], align: "center" },
        { lines: [{ text: label }] },
        { lines: leftLines },
        { lines: [{ text: num }], align: "center" },
        { lines: [{ text: label }] },
        { lines: rightLines },
      ],
      fonts,
      fontSize,
      lineH,
      4,
      4,
    );
  }

  return y;
}

export async function generateEvaluasiSkpPdf(
  data: EvaluasiSkpDosenData,
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const regular = await pdfDoc.embedFont(StandardFonts.TimesRoman);
  const bold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
  const fonts = { regular, bold };

  let page = pdfDoc.addPage([A4_LANDSCAPE_W, A4_LANDSCAPE_H]);
  let y = A4_LANDSCAPE_H - MARGIN_TOP;

  // Judul Resmi Evaluasi Kinerja Pegawai
  const titles = [
    "EVALUASI KINERJA PEGAWAI",
    "PENDEKATAN HASIL KERJA KUANTITATIF",
    `PERIODE PENILAIAN: 01 JANUARI S.D. 31 DESEMBER TAHUN ${data.tahun}`,
  ];
  titles.forEach((t, idx) => {
    const size = idx === 0 ? 12 : 10;
    const w = bold.widthOfTextAtSize(t, size);
    page.drawText(t, {
      x: (A4_LANDSCAPE_W - w) / 2,
      y,
      size,
      font: bold,
      color: BLACK,
    });
    y -= 14;
  });
  y -= 6;

  // Identitas 6 Kolom (Pegawai yang Dinilai vs Pejabat Penilai Kinerja)
  y = drawSkpIdentityTable(page, y, data.dosen, fonts);

  y -= 10;

  const colWidths = [
    28,
    235,
    185,
    185,
    95,
    CONTENT_W - 28 - 235 - 185 - 185 - 95,
  ];
  const fontSize = 8.8;
  const lineH = 12;
  const spacerH = 5;
  const padY = 7;

  const drawEvalHeader = (targetPage: PDFPage, startY: number): number =>
    drawStyledTableRow(
      targetPage,
      startY,
      28,
      colWidths,
      [
        { lines: [{ text: "NO", bold: true }], align: "center" },
        { lines: [{ text: "HASIL KERJA & TARGET", bold: true }] },
        {
          lines: [
            { text: "REALISASI BERDASARKAN", bold: true },
            { text: "BUKTI DUKUNG", bold: true },
          ],
        },
        {
          lines: [
            { text: "UMPAN BALIK BERKELANJUTAN", bold: true },
            { text: "KAPRODI", bold: true },
          ],
        },
        { lines: [{ text: "HASIL KERJA", bold: true }], align: "center" },
        { lines: [{ text: "ANGKA", bold: true }], align: "center" },
      ],
      fonts,
      8.5,
      10.5,
      4,
      6,
      HEADER_BG,
    );

  y = drawEvalHeader(page, y);

  const drawGroup = (label: string, items: EvaluasiSkpTicketRow[]) => {
    if (y - 22 < MARGIN_BOTTOM) {
      page = pdfDoc.addPage([A4_LANDSCAPE_W, A4_LANDSCAPE_H]);
      y = A4_LANDSCAPE_H - MARGIN_TOP;
      y = drawEvalHeader(page, y);
    }

    y = drawStyledTableRow(
      page,
      y,
      20,
      [CONTENT_W],
      [{ lines: [{ text: label, bold: true }] }],
      fonts,
      9,
      11,
      4,
      6,
      SECTION_BG,
    );

    if (items.length === 0) {
      y = drawStyledTableRow(
        page,
        y,
        22,
        [CONTENT_W],
        [
          {
            lines: [{ text: "Tidak ada penugasan pada bagian ini." }],
            align: "center",
          },
        ],
        fonts,
        8.8,
        11,
        4,
        6,
      );
      return;
    }

    items.forEach((tk, idx) => {
      const targetLines: StyledLine[] = [
        ...wrapSingleParagraph(
          `[${tk.kategori}] ${toWinAnsiSafe(tk.namaTarget)}`,
          bold,
          fontSize,
          colWidths[1] - 16,
        ).map((text) => ({ text, bold: true })),
        {
          text: `Target: ${formatQuantityDisplay(tk.kuantitasDitugaskan, tk.satuan)}`,
        },
      ];
      if (tk.deskripsiIndikator) {
        targetLines.push({ text: "", isSpacer: true });
        targetLines.push(
          ...wrapPlainLines(
            tk.deskripsiIndikator,
            regular,
            fontSize,
            colWidths[1] - 16,
          ),
        );
      }

      const achieved =
        tk.realisasiKuantitas !== null
          ? tk.realisasiKuantitas
          : tk.status === "Tercapai"
            ? tk.kuantitasDitugaskan
            : 0;
      const pct =
        tk.kuantitasDitugaskan > 0
          ? Math.round((achieved / tk.kuantitasDitugaskan) * 100)
          : 0;

      const realisasiLines: StyledLine[] = [
        {
          text: `Realisasi: ${achieved.toLocaleString("id-ID")} / ${tk.kuantitasDitugaskan.toLocaleString("id-ID")} ${toWinAnsiSafe(tk.satuan)} (${pct}%)`,
          bold: true,
        },
      ];
      for (const b of tk.buktiRingkasan) {
        realisasiLines.push(
          ...wrapPlainLines(`- ${b}`, regular, fontSize, colWidths[2] - 16),
        );
      }

      const umpanText =
        tk.umpanBalikKaprodi ||
        tk.catatanKaprodi ||
        "Belum ada catatan umpan balik.";
      const umpanLines = wrapPlainLines(
        umpanText,
        regular,
        fontSize,
        colWidths[3] - 16,
      );

      const rating = formatRatingCell(tk.ratingEkspektasi);
      const ratingLines = wrapSingleParagraph(
        rating.label,
        bold,
        8.2,
        colWidths[4] - 12,
      ).map((text) => ({ text, bold: true }));

      const maxContentH = Math.max(
        computeCellHeight(targetLines, lineH, spacerH),
        computeCellHeight(realisasiLines, lineH, spacerH),
        computeCellHeight(umpanLines, lineH, spacerH),
        computeCellHeight(ratingLines, lineH, spacerH),
      );
      const rowH = Math.max(30, maxContentH + padY * 2);

      if (y - rowH < MARGIN_BOTTOM) {
        page = pdfDoc.addPage([A4_LANDSCAPE_W, A4_LANDSCAPE_H]);
        y = A4_LANDSCAPE_H - MARGIN_TOP;
        y = drawEvalHeader(page, y);
      }

      y = drawStyledTableRow(
        page,
        y,
        rowH,
        colWidths,
        [
          { lines: [{ text: String(idx + 1) }], align: "center" },
          { lines: targetLines },
          { lines: realisasiLines },
          { lines: umpanLines },
          { lines: ratingLines, align: "center" },
          { lines: [{ text: rating.score, bold: true }], align: "center" },
        ],
        fonts,
        fontSize,
        lineH,
        spacerH,
        padY,
      );
    });
  };

  const utamaItems = data.tickets.filter((t) => t.jenisHasil === "Utama");
  const tambahanItems = data.tickets.filter((t) => t.jenisHasil === "Tambahan");

  drawGroup("A. UTAMA", utamaItems);
  drawGroup("B. TAMBAHAN", tambahanItems);

  // Ringkasan Rating Hasil Kerja
  const scores = data.tickets
    .map((t) =>
      t.ratingEkspektasi === "Di_Atas_Ekspektasi"
        ? 3
        : t.ratingEkspektasi === "Sesuai_Ekspektasi"
          ? 2
          : t.ratingEkspektasi === "Di_Bawah_Ekspektasi"
            ? 1
            : null,
    )
    .filter((n): n is number => n !== null);
  const avgScore =
    scores.length > 0
      ? scores.reduce((a, b) => a + b, 0) / scores.length
      : null;
  const overallLabel =
    avgScore === null
      ? "BELUM DIEVALUASI"
      : avgScore >= 2.5
        ? "DI ATAS EKSPEKTASI"
        : avgScore >= 1.5
          ? "SESUAI EKSPEKTASI"
          : "DI BAWAH EKSPEKTASI";

  // Predikat Kinerja Pegawai sesuai Matriks 3x3 SKP (dengan asumsi Perilaku Kerja Sesuai/Di Atas Ekspektasi)
  const predikatKinerja =
    avgScore === null
      ? "BELUM DINILAI"
      : avgScore >= 2.5
        ? "SANGAT BAIK"
        : avgScore >= 1.5
          ? "BAIK"
          : "BUTUH PERBAIKAN";

  if (y - 48 < MARGIN_BOTTOM) {
    page = pdfDoc.addPage([A4_LANDSCAPE_W, A4_LANDSCAPE_H]);
    y = A4_LANDSCAPE_H - MARGIN_TOP;
  }

  y = drawStyledTableRow(
    page,
    y,
    24,
    [CONTENT_W - 140, 140],
    [
      { lines: [{ text: `RATING HASIL KERJA* : ${overallLabel}`, bold: true }] },
      {
        lines: [
          {
            text:
              avgScore !== null
                ? `Rata-rata: ${avgScore.toFixed(2)}`
                : "Rata-rata: -",
            bold: true,
          },
        ],
        align: "center",
      },
    ],
    fonts,
    9.5,
    12,
    4,
    7,
    HEADER_BG,
  );

  y = drawStyledTableRow(
    page,
    y,
    24,
    [CONTENT_W],
    [
      {
        lines: [
          {
            text: `PREDIKAT KINERJA PEGAWAI* : ${predikatKinerja}`,
            bold: true,
          },
        ],
      },
    ],
    fonts,
    9.5,
    12,
    4,
    7,
    SECTION_BG,
  );

  // Blok Tanda Tangan Kiri (Pegawai) & Kanan (Pejabat Penilai / Kaprodi)
  if (y < 130) {
    page = pdfDoc.addPage([A4_LANDSCAPE_W, A4_LANDSCAPE_H]);
    y = A4_LANDSCAPE_H - MARGIN_TOP - 20;
  }

  y -= 24;
  const leftSigX = MARGIN_X + 36;
  const rightSigX = A4_LANDSCAPE_W - MARGIN_X - 245;
  const dateStr = formatLongIndoDate(new Date());

  page.drawText(`Bandung, ${dateStr}`, {
    x: leftSigX,
    y,
    size: 10,
    font: regular,
    color: BLACK,
  });
  page.drawText(`Bandung, ${dateStr}`, {
    x: rightSigX,
    y,
    size: 10,
    font: regular,
    color: BLACK,
  });
  y -= 14;
  page.drawText("Pegawai yang Dinilai,", {
    x: leftSigX,
    y,
    size: 10,
    font: regular,
    color: BLACK,
  });
  page.drawText("Pejabat Penilai Kinerja,", {
    x: rightSigX,
    y,
    size: 10,
    font: regular,
    color: BLACK,
  });
  y -= 50;
  page.drawText(toWinAnsiSafe(data.dosen.namaLengkap), {
    x: leftSigX,
    y,
    size: 10,
    font: bold,
    color: BLACK,
  });
  page.drawText(OFFICIAL_SKP_SIGNER.namaLengkap, {
    x: rightSigX,
    y,
    size: 10,
    font: bold,
    color: BLACK,
  });
  y -= 14;
  page.drawText(`NIP ${toWinAnsiSafe(data.dosen.nip)}`, {
    x: leftSigX,
    y,
    size: 10,
    font: regular,
    color: BLACK,
  });
  page.drawText(`NIP ${OFFICIAL_SKP_SIGNER.nip}`, {
    x: rightSigX,
    y,
    size: 10,
    font: regular,
    color: BLACK,
  });

  return pdfDoc.save();
}

/* ========================================================================== */
/* 3. Generator PDF Rencana SKP Dosen (A4 Landscape — sesuai sampel 2026)     */
/* ========================================================================== */

const BERAKHLAK_ITEMS: Array<{
  aspek: string;
  butir: string[];
  ekspektasi: string;
}> = [
  {
    aspek: "Berorientasi pelayanan",
    butir: [
      "- Memahami dan memenuhi kebutuhan masyarakat",
      "- Ramah, cekatan, solutif, dan dapat diandalkan",
      "- Melakukan perbaikan tiada henti",
    ],
    ekspektasi:
      "Dosen dapat berorientasi pelayanan dengan bersikap ramah, cekatan, solutif, dan dapat diandalkan.",
  },
  {
    aspek: "Akuntabel",
    butir: [
      "- Melaksanakan tugas dengan jujur, bertanggung jawab, cermat, disiplin, dan berintegritas tinggi",
      "- Menggunakan kekayaan dan barang milik negara secara bertanggung jawab, efektif, dan efisien",
      "- Tidak menyalahgunakan kewenangan jabatan",
    ],
    ekspektasi:
      "Dosen dapat berperilaku Akuntabel dengan melaksanakan tugas penuh tanggung jawab, jujur, dan cermat.",
  },
  {
    aspek: "Kompeten",
    butir: [
      "- Meningkatkan kompetensi diri untuk menjawab tantangan yang selalu berubah",
      "- Membantu orang lain belajar",
      "- Melaksanakan tugas dengan kualitas terbaik",
    ],
    ekspektasi:
      "Dosen dapat berperilaku kompeten dengan mampu meningkatkan kompetensi diri untuk menjawab tantangan yang selalu berubah.",
  },
  {
    aspek: "Harmonis",
    butir: [
      "- Menghargai setiap orang apapun latar belakangnya",
      "- Suka menolong orang lain",
      "- Membangun lingkungan kerja yang kondusif",
    ],
    ekspektasi:
      "Dosen berperilaku Harmonis dengan menghargai setiap orang apapun latar belakangnya.",
  },
  {
    aspek: "Loyal",
    butir: [
      "- Memegang teguh ideologi Pancasila, UUD 1945, setia pada NKRI serta pemerintahan yang sah",
      "- Menjaga nama baik sesama ASN, Pimpinan, Instansi, dan Negara",
      "- Menjaga rahasia jabatan dan negara",
    ],
    ekspektasi:
      "Dosen berperilaku Loyal dengan menjaga nama baik sesama ASN, Pimpinan, Instansi, dan Negara.",
  },
  {
    aspek: "Adaptif",
    butir: [
      "- Cepat menyesuaikan diri menghadapi perubahan",
      "- Terus berinovasi dan mengembangkan kreativitas",
      "- Bertindak proaktif",
    ],
    ekspektasi: "Dosen berperilaku Adaptif selalu bertindak proaktif.",
  },
  {
    aspek: "Kolaboratif",
    butir: [
      "- Memberi kesempatan kepada berbagai pihak untuk berkontribusi",
      "- Terbuka dalam bekerja sama untuk menghasilkan nilai tambah",
      "- Menggerakkan pemanfaatan berbagai sumberdaya untuk tujuan bersama",
    ],
    ekspektasi:
      "Dosen berperilaku Kolaboratif dengan memberi kesempatan kepada berbagai pihak untuk berkontribusi positif.",
  },
];

const LAMPIRAN_SKP_SECTIONS = [
  {
    title: "DUKUNGAN SUMBER DAYA (pegawai, sarpras, anggaran, metode)",
    items: [
      "Dukungan sarana prasarana pengajaran yang memadai",
      "Tenaga pendidik yang membantu dalam menyiapkan ruangan yang baik",
      "Dukungan sarana prasarana IT yang memadai",
      "Adanya SDM yang menunjang dalam setiap kegiatan",
      "Dukungan Anggaran yang proporsional",
    ],
  },
  {
    title: "SKEMA PERTANGGUNGJAWABAN",
    items: [
      "Daftar kehadiran mengajar diserahkan ke Program Studi setiap akhir semester ke Kepala Seksi Administrasi Umum dan Sumber Daya",
      "Dokumen pencapaian sasaran kinerja diserahkan ke Kepala Seksi Administrasi Umum dan Sumber Daya",
      "Pencapaian IKU sesuai dengan target",
    ],
  },
  {
    title: "KONSEKUENSI",
    items: [
      "Rekomendasi peringkat hasil kerja akan kurang apabila tidak sesuai dengan ekspektasi",
      "Hasil kerja yang baik akan menunjang kesejahteraan pegawai",
      "Kinerja yang baik akan mendukung setiap kegiatan",
    ],
  },
] as const;

export async function generateRencanaSkpPdf(
  data: EvaluasiSkpDosenData,
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const regular = await pdfDoc.embedFont(StandardFonts.TimesRoman);
  const bold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
  const italic = await pdfDoc.embedFont(StandardFonts.TimesRomanItalic);
  const fonts = { regular, bold, italic };

  let page = pdfDoc.addPage([A4_LANDSCAPE_W, A4_LANDSCAPE_H]);
  let y = A4_LANDSCAPE_H - MARGIN_TOP;

  // Judul Resmi Rencana SKP
  const titles = [
    "SASARAN KINERJA PEGAWAI",
    "PENDEKATAN HASIL KERJA KUALITATIF",
    "BAGI PEJABAT ADMINISTRASI / FUNGSIONAL",
  ];
  titles.forEach((t, idx) => {
    const size = idx === 0 ? 12 : 10;
    const w = bold.widthOfTextAtSize(t, size);
    page.drawText(t, {
      x: (A4_LANDSCAPE_W - w) / 2,
      y,
      size,
      font: bold,
      color: BLACK,
    });
    y -= 14;
  });
  y -= 4;

  // Bar Unit Kerja & Periode Penilaian
  const halfW = CONTENT_W / 2;
  y = drawStyledTableRow(
    page,
    y,
    18,
    [halfW, halfW],
    [
      { lines: [{ text: "KAMPUS UPI DI CIBIRU", bold: true }] },
      {
        lines: [
          {
            text: `PERIODE PENILAIAN: 05 JANUARI S.D. 31 DESEMBER TAHUN ${data.tahun}`,
            bold: true,
          },
        ],
      },
    ],
    fonts,
    8.8,
    11,
    4,
    5,
    HEADER_BG,
  );

  // Identitas 6 Kolom (Pegawai yang Dinilai vs Pejabat Penilai Kinerja)
  y = drawSkpIdentityTable(page, y, data.dosen, fonts);

  // Seksi HASIL KERJA
  y = drawStyledTableRow(
    page,
    y,
    19,
    [CONTENT_W],
    [{ lines: [{ text: "HASIL KERJA", bold: true }] }],
    fonts,
    9.2,
    11,
    4,
    5,
    HEADER_BG,
  );

  const fontSize = 9;
  const lineH = 12.5;
  const spacerH = 6;
  const padY = 7;
  const colNoW = 30;
  const colDescW = CONTENT_W - colNoW;

  const ensurePage = (neededH: number) => {
    if (y - neededH < MARGIN_BOTTOM) {
      page = pdfDoc.addPage([A4_LANDSCAPE_W, A4_LANDSCAPE_H]);
      y = A4_LANDSCAPE_H - MARGIN_TOP;
    }
  };

  const drawPlanGroup = (label: string, items: EvaluasiSkpTicketRow[]) => {
    ensurePage(22);
    y = drawStyledTableRow(
      page,
      y,
      19,
      [CONTENT_W],
      [{ lines: [{ text: label, bold: true }] }],
      fonts,
      9,
      11,
      4,
      5,
      SECTION_BG,
    );

    if (items.length === 0) {
      y = drawStyledTableRow(
        page,
        y,
        22,
        [CONTENT_W],
        [
          {
            lines: [{ text: "Belum ada rencana hasil kerja pada bagian ini." }],
            align: "center",
          },
        ],
        fonts,
        fontSize,
        lineH,
      );
      return;
    }

    items.forEach((tk, idx) => {
      // Baris 1: Nomor & Judul Hasil Kerja (tanpa prefix kategori [IKU]/[IKK], satu baris dengan nomor)
      const titleLines: StyledLine[] = wrapSingleParagraph(
        toWinAnsiSafe(tk.namaTarget),
        italic,
        fontSize,
        colDescW - 16,
      ).map((text) => ({ text, italic: true }));
      const titleRowH = Math.max(
        20,
        computeCellHeight(titleLines, lineH, spacerH) + 10,
      );

      // Baris 2: Ukuran keberhasilan / Indikator Kinerja Individu & Target
      const detailLines: StyledLine[] = [
        {
          text: "Ukuran keberhasilan / Indikator Kinerja Individu, Target:",
          bold: true,
        },
        ...wrapPlainLines(
          tk.deskripsiIndikator || tk.namaTarget,
          regular,
          fontSize,
          colDescW - 16,
        ),
      ];

      if (tk.targetNarasi || tk.kuantitasTargetTotal) {
        detailLines.push({ text: "", isSpacer: true });
        detailLines.push({ text: "Target Program Studi:", bold: true });
        detailLines.push(
          ...wrapPlainLines(
            tk.targetNarasi ||
              formatQuantityDisplay(tk.kuantitasTargetTotal ?? 0, tk.satuan),
            regular,
            fontSize,
            colDescW - 16,
          ),
        );
      }

      detailLines.push({ text: "", isSpacer: true });
      detailLines.push({ text: "Target Kuantitatif per Dosen:", bold: true });
      const dosenTargetText = tk.catatanKaprodi
        ? `${formatQuantityDisplay(tk.kuantitasDitugaskan, tk.satuan)} - ${tk.catatanKaprodi}`
        : formatQuantityDisplay(tk.kuantitasDitugaskan, tk.satuan);
      detailLines.push(
        ...wrapPlainLines(dosenTargetText, regular, fontSize, colDescW - 16),
      );

      const detailRowH = Math.max(
        30,
        computeCellHeight(detailLines, lineH, spacerH) + padY * 2,
      );

      // Jaga agar baris judul & detail tidak terpisah di halaman berbeda bila muat
      if (titleRowH + detailRowH < A4_LANDSCAPE_H - MARGIN_TOP - MARGIN_BOTTOM) {
        ensurePage(titleRowH + detailRowH);
      } else {
        ensurePage(titleRowH);
      }

      y = drawStyledTableRow(
        page,
        y,
        titleRowH,
        [colNoW, colDescW],
        [
          { lines: [{ text: String(idx + 1) }], align: "center" },
          { lines: titleLines },
        ],
        fonts,
        fontSize,
        lineH,
        spacerH,
        5,
      );

      ensurePage(detailRowH);
      y = drawStyledTableRow(
        page,
        y,
        detailRowH,
        [colNoW, colDescW],
        [{ lines: [] }, { lines: detailLines }],
        fonts,
        fontSize,
        lineH,
        spacerH,
        padY,
      );
    });
  };

  drawPlanGroup(
    "A. UTAMA",
    data.tickets.filter((t) => t.jenisHasil === "Utama"),
  );
  drawPlanGroup(
    "B. TAMBAHAN",
    data.tickets.filter((t) => t.jenisHasil === "Tambahan"),
  );

  // Seksi PERILAKU KERJA* (7 Aspek BerAKHLAK)
  ensurePage(44);
  y = drawStyledTableRow(
    page,
    y,
    19,
    [CONTENT_W],
    [{ lines: [{ text: "PERILAKU KERJA*", bold: true }] }],
    fonts,
    9.2,
    11,
    4,
    5,
    SECTION_BG,
  );

  const colPerilakuW = Math.floor((CONTENT_W - colNoW) * 0.55);
  const colEkspektasiW = CONTENT_W - colNoW - colPerilakuW;

  BERAKHLAK_ITEMS.forEach((item, idx) => {
    const leftLines: StyledLine[] = [
      { text: item.aspek, bold: true },
      ...item.butir.flatMap((b) =>
        wrapPlainLines(b, regular, 8.6, colPerilakuW - 16),
      ),
    ];
    const rightLines: StyledLine[] = [
      { text: "Ekspektasi Khusus Pimpinan:", bold: true },
      ...wrapPlainLines(item.ekspektasi, regular, 8.6, colEkspektasiW - 16),
    ];
    const rowH =
      Math.max(
        computeCellHeight(leftLines, 11.5, 4),
        computeCellHeight(rightLines, 11.5, 4),
      ) + 12;

    ensurePage(rowH);
    y = drawStyledTableRow(
      page,
      y,
      rowH,
      [colNoW, colPerilakuW, colEkspektasiW],
      [
        { lines: [{ text: String(idx + 1) }], align: "center" },
        { lines: leftLines },
        { lines: rightLines },
      ],
      fonts,
      8.6,
      11.5,
      4,
      6,
    );
  });

  // Helper tanda tangan ganda
  const drawDualSignature = () => {
    if (y < 125) {
      page = pdfDoc.addPage([A4_LANDSCAPE_W, A4_LANDSCAPE_H]);
      y = A4_LANDSCAPE_H - MARGIN_TOP - 20;
    }
    y -= 22;
    const leftSigX = MARGIN_X + 36;
    const rightSigX = A4_LANDSCAPE_W - MARGIN_X - 245;
    const dateStr = formatLongIndoDate(new Date());

    page.drawText(`Bandung, ${dateStr}`, {
      x: rightSigX,
      y,
      size: 10,
      font: regular,
      color: BLACK,
    });
    y -= 14;
    page.drawText("Pegawai yang Dinilai,", {
      x: leftSigX,
      y,
      size: 10,
      font: regular,
      color: BLACK,
    });
    page.drawText("Pejabat Penilai Kinerja,", {
      x: rightSigX,
      y,
      size: 10,
      font: regular,
      color: BLACK,
    });
    y -= 48;
    page.drawText(toWinAnsiSafe(data.dosen.namaLengkap), {
      x: leftSigX,
      y,
      size: 10,
      font: bold,
      color: BLACK,
    });
    page.drawText(OFFICIAL_SKP_SIGNER.namaLengkap, {
      x: rightSigX,
      y,
      size: 10,
      font: bold,
      color: BLACK,
    });
    y -= 14;
    page.drawText(`NIP ${toWinAnsiSafe(data.dosen.nip)}`, {
      x: leftSigX,
      y,
      size: 10,
      font: regular,
      color: BLACK,
    });
    page.drawText(`NIP ${OFFICIAL_SKP_SIGNER.nip}`, {
      x: rightSigX,
      y,
      size: 10,
      font: regular,
      color: BLACK,
    });
  };

  drawDualSignature();

  // Halaman Baru: LAMPIRAN SASARAN KINERJA PEGAWAI
  page = pdfDoc.addPage([A4_LANDSCAPE_W, A4_LANDSCAPE_H]);
  y = A4_LANDSCAPE_H - MARGIN_TOP;

  const lampiranTitle = "LAMPIRAN SASARAN KINERJA PEGAWAI";
  const ltW = bold.widthOfTextAtSize(lampiranTitle, 11.5);
  page.drawText(lampiranTitle, {
    x: (A4_LANDSCAPE_W - ltW) / 2,
    y,
    size: 11.5,
    font: bold,
    color: BLACK,
  });
  y -= 22;

  for (const sec of LAMPIRAN_SKP_SECTIONS) {
    ensurePage(22);
    y = drawStyledTableRow(
      page,
      y,
      20,
      [CONTENT_W],
      [{ lines: [{ text: sec.title, bold: true }] }],
      fonts,
      9,
      11,
      4,
      5,
      SECTION_BG,
    );

    sec.items.forEach((item, idx) => {
      const lines = wrapPlainLines(item, regular, 9, CONTENT_W - colNoW - 16);
      const rowH = Math.max(20, computeCellHeight(lines, 12, 4) + 10);
      ensurePage(rowH);
      y = drawStyledTableRow(
        page,
        y,
        rowH,
        [colNoW, CONTENT_W - colNoW],
        [
          { lines: [{ text: String(idx + 1) }], align: "center" },
          { lines },
        ],
        fonts,
        9,
        12,
        4,
        5,
      );
    });
  }

  drawDualSignature();

  return pdfDoc.save();
}
