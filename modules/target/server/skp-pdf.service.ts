import { readFile } from "node:fs/promises";
import path from "node:path";
import {
  degrees,
  PDFDocument,
  rgb,
  StandardFonts,
  type PDFFont,
  type PDFImage,
  type PDFPage,
} from "pdf-lib";
import type {
  CapaianOrganisasiLabel,
  EvaluasiSkpDosenData,
  EvaluasiSkpTicketRow,
  MatriksPeranHasilRow,
} from "./skp-pdf.repository";
import { BERAKHLAK_PERILAKU_ITEMS } from "../perilaku-kerja";
import { RATING_EKSPEKTASI_META } from "@/modules/tiket/types";

const A4_LANDSCAPE_W = 841.89;
const A4_LANDSCAPE_H = 595.28;
const MARGIN_X = 42;
const MARGIN_TOP = 40;
const MARGIN_BOTTOM = 44;
const CONTENT_W = A4_LANDSCAPE_W - MARGIN_X * 2;
const BLACK = rgb(0, 0, 0);
const WHITE = rgb(1, 1, 1);
const HEADER_BG = rgb(0.95, 0.97, 0.99);
const SECTION_BG = rgb(0.89, 0.93, 0.98);
const GREEN_HEADER_BG = rgb(0.67, 0.82, 0.56);
const CHART_LINE_COLOR = rgb(0.28, 0.52, 0.82);
const CHART_GRID_COLOR = rgb(0.82, 0.85, 0.9);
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

function breakLongWord(
  word: string,
  font: PDFFont,
  size: number,
  maxWidth: number,
): string[] {
  const chunks: string[] = [];
  let chunk = "";
  for (const ch of word) {
    const next = chunk + ch;
    if (chunk && font.widthOfTextAtSize(next, size) > maxWidth) {
      chunks.push(chunk);
      chunk = ch;
    } else {
      chunk = next;
    }
  }
  if (chunk) chunks.push(chunk);
  return chunks;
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
    // Jika satu kata utuh (mis. nama file panjang atau URL) lebih lebar dari kolom, pecah per karakter
    if (font.widthOfTextAtSize(word, size) > maxWidth) {
      if (current) {
        result.push(current);
        current = "";
      }
      const chunks = breakLongWord(word, font, size, maxWidth);
      for (let i = 0; i < chunks.length - 1; i += 1) {
        result.push(chunks[i]);
      }
      current = chunks[chunks.length - 1] ?? "";
      continue;
    }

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

/**
 * Menggambar seksi CAPAIAN KINERJA ORGANISASI* & grafik vektor POLA DISTRIBUSI
 * sesuai standar resmi Evaluasi Kinerja Pegawai (PermenPANRB No. 6/2022).
 */
function drawPolaDistribusiSection(
  page: PDFPage,
  startY: number,
  capaian: CapaianOrganisasiLabel,
  fonts: { regular: PDFFont; bold: PDFFont; italic?: PDFFont },
): number {
  let y = drawStyledTableRow(
    page,
    startY,
    17,
    [CONTENT_W],
    [{ lines: [{ text: "CAPAIAN KINERJA ORGANISASI*", bold: true }] }],
    fonts,
    8.5,
    10.5,
    4,
    4,
    SECTION_BG,
  );

  y = drawStyledTableRow(
    page,
    y,
    17,
    [CONTENT_W],
    [{ lines: [{ text: capaian, bold: true }] }],
    fonts,
    8.5,
    10.5,
    4,
    4,
  );

  y = drawStyledTableRow(
    page,
    y,
    17,
    [CONTENT_W],
    [{ lines: [{ text: "POLA DISTRIBUSI:", bold: true }] }],
    fonts,
    8.5,
    10.5,
    4,
    4,
    SECTION_BG,
  );

  // Kotak kontainer grafik (background biru muda)
  const containerH = 148;
  const containerBottomY = y - containerH;
  page.drawRectangle({
    x: MARGIN_X,
    y: containerBottomY,
    width: CONTENT_W,
    height: containerH,
    color: SECTION_BG,
    borderColor: BORDER_COLOR,
    borderWidth: 0.75,
  });

  // Kartu putih grafik di tengah
  const cardW = 290;
  const cardH = 134;
  const cardX = MARGIN_X + (CONTENT_W - cardW) / 2;
  const cardY = containerBottomY + (containerH - cardH) / 2;

  page.drawRectangle({
    x: cardX,
    y: cardY,
    width: cardW,
    height: cardH,
    color: WHITE,
    borderColor: rgb(0.55, 0.6, 0.68),
    borderWidth: 0.75,
  });

  // Area plot di dalam kartu putih
  const plotLeft = cardX + 46;
  const plotRight = cardX + cardW - 14;
  const plotBottom = cardY + 28;
  const plotTop = cardY + cardH - 12;
  const plotW = plotRight - plotLeft;
  const plotH = plotTop - plotBottom;

  // Label vertikal sumbu Y: "FREKUENSI PEGAWAI"
  const yAxisTitle = "FREKUENSI PEGAWAI";
  const yAxisTitleW = fonts.regular.widthOfTextAtSize(yAxisTitle, 6.8);
  page.drawText(yAxisTitle, {
    x: cardX + 14,
    y: plotBottom + (plotH - yAxisTitleW) / 2,
    size: 6.8,
    font: fonts.regular,
    color: BLACK,
    rotate: degrees(90),
  });

  // Grid horizontal & angka sumbu Y (0..70)
  for (let val = 0; val <= 70; val += 10) {
    const gy = plotBottom + (val / 70) * plotH;
    page.drawLine({
      start: { x: plotLeft, y: gy },
      end: { x: plotRight, y: gy },
      thickness: val === 0 ? 0.75 : 0.45,
      color: val === 0 ? rgb(0.55, 0.58, 0.64) : CHART_GRID_COLOR,
    });

    const tickLabel = String(val);
    const tw = fonts.regular.widthOfTextAtSize(tickLabel, 6.8);
    page.drawText(tickLabel, {
      x: plotLeft - tw - 5,
      y: gy - 2.3,
      size: 6.8,
      font: fonts.regular,
      color: BLACK,
    });
  }

  // Kurva panduan distribusi sesuai Capaian Kinerja Organisasi
  const curveValues: Record<CapaianOrganisasiLabel, [number, number, number, number, number]> = {
    BAIK: [10, 16, 32, 58, 10],
    ISTIMEWA: [5, 10, 18, 36, 62],
    "BUTUH PERBAIKAN": [14, 24, 56, 26, 8],
  };
  const values = curveValues[capaian] ?? curveValues.BAIK;
  const xLabels: Array<[string, string?]> = [
    ["Sangat", "Kurang"],
    ["Kurang/", "Misconduct"],
    ["Butuh", "Perbaikan"],
    ["Baik"],
    ["Sangat", "Baik"],
  ];

  const points = values.map((v, idx) => {
    const px = plotLeft + ((idx + 0.5) / values.length) * plotW;
    const py = plotBottom + (v / 70) * plotH;
    return { x: px, y: py };
  });

  // Gambar label sumbu X
  xLabels.forEach(([line1, line2], idx) => {
    const cx = points[idx].x;
    const w1 = fonts.regular.widthOfTextAtSize(line1, 6.6);
    page.drawText(line1, {
      x: cx - w1 / 2,
      y: plotBottom - 10,
      size: 6.6,
      font: fonts.regular,
      color: BLACK,
    });
    if (line2) {
      const w2 = fonts.regular.widthOfTextAtSize(line2, 6.6);
      page.drawText(line2, {
        x: cx - w2 / 2,
        y: plotBottom - 18,
        size: 6.6,
        font: fonts.regular,
        color: BLACK,
      });
    }
  });

  // Interpolasi Catmull-Rom untuk kurva halus
  const smoothPts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];
    const steps = 12;
    for (let s = 0; s <= steps; s += 1) {
      if (i > 0 && s === 0) continue;
      const t = s / steps;
      const t2 = t * t;
      const t3 = t2 * t;
      const sx =
        0.5 *
        (2 * p1.x +
          (-p0.x + p2.x) * t +
          (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 +
          (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3);
      const sy =
        0.5 *
        (2 * p1.y +
          (-p0.y + p2.y) * t +
          (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 +
          (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3);
      smoothPts.push({
        x: sx,
        y: Math.max(plotBottom + 1, Math.min(plotTop - 1, sy)),
      });
    }
  }

  for (let i = 0; i < smoothPts.length - 1; i += 1) {
    page.drawLine({
      start: smoothPts[i],
      end: smoothPts[i + 1],
      thickness: 1.5,
      color: CHART_LINE_COLOR,
    });
  }

  return containerBottomY;
}

function drawTextLinesInRect(
  page: PDFPage,
  x: number,
  topY: number,
  width: number,
  height: number,
  lines: StyledLine[],
  fonts: { regular: PDFFont; bold: PDFFont; italic?: PDFFont },
  fontSize: number,
  lineHeight: number,
  spacerHeight: number,
  paddingTop: number,
  align: "left" | "center" = "left",
  verticalCenter = false,
) {
  const contentH = computeCellHeight(lines, lineHeight, spacerHeight);
  let textY = verticalCenter
    ? topY - (height - contentH) / 2 - fontSize * 0.78
    : topY - paddingTop - fontSize * 0.75;

  for (const line of lines) {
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
      align === "center"
        ? x + Math.max(3, (width - textW) / 2)
        : x + 7 + (line.indentX ?? 0);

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

export async function generateEvaluasiSkpPdf(
  data: EvaluasiSkpDosenData,
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const regular = await pdfDoc.embedFont(StandardFonts.TimesRoman);
  const bold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
  const italic = await pdfDoc.embedFont(StandardFonts.TimesRomanItalic);
  const fonts = { regular, bold, italic };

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

  // Capaian Kinerja Organisasi & Grafik Vektor Pola Distribusi
  y = drawPolaDistribusiSection(
    page,
    y,
    data.capaianOrganisasi ?? "BAIK",
    fonts,
  );

  // Lebar kolom presisi (kolom Angka = 48pt agar header "Angka" & nilai duduk lega di tengah)
  const colNoW = 26;
  const colHasilW = 236;
  const colRealW = 166;
  const colUmpanW = 178;
  const colRatingW = 104;
  const colAngkaW = CONTENT_W - colNoW - colHasilW - colRealW - colUmpanW - colRatingW;

  const fontSize = 8.5;
  const lineH = 11.5;
  const spacerH = 5;
  const padY = 6;

  const drawEvalHeader = (targetPage: PDFPage, startY: number): number => {
    const headerH = 44;
    const bottomY = startY - headerH;
    const headerDefs: Array<{
      w: number;
      bg: ReturnType<typeof rgb>;
      align: "left" | "center";
      lines: StyledLine[];
    }> = [
      {
        w: colNoW + colHasilW,
        bg: SECTION_BG,
        align: "left",
        lines: [{ text: "HASIL KERJA", bold: true }],
      },
      {
        w: colRealW,
        bg: SECTION_BG,
        align: "center",
        lines: [
          { text: "REALISASI BERDASARKAN", bold: true },
          { text: "BUKTI DUKUNG", bold: true },
        ],
      },
      {
        w: colUmpanW,
        bg: SECTION_BG,
        align: "center",
        lines: [
          { text: "UMPAN BALIK BERKELANJUTAN", bold: true },
          { text: "BERDASARKAN BUKTI DUKUNG", bold: true },
        ],
      },
      {
        w: colRatingW,
        bg: GREEN_HEADER_BG,
        align: "center",
        lines: [
          { text: "HASIL KERJA", bold: true },
          { text: "1-Dibawah Ekspektasi" },
          { text: "2-Sesuai Ekspektasi" },
          { text: "3-Diatas Ekspektasi" },
        ],
      },
      {
        w: colAngkaW,
        bg: GREEN_HEADER_BG,
        align: "center",
        lines: [{ text: "Angka", bold: true }],
      },
    ];

    let x = MARGIN_X;
    for (const def of headerDefs) {
      targetPage.drawRectangle({
        x,
        y: bottomY,
        width: def.w,
        height: headerH,
        color: def.bg,
        borderColor: BORDER_COLOR,
        borderWidth: 0.75,
      });
      drawTextLinesInRect(
        targetPage,
        x,
        startY,
        def.w,
        headerH,
        def.lines,
        fonts,
        8,
        10,
        3,
        4,
        def.align,
        true,
      );
      x += def.w;
    }
    return bottomY;
  };

  if (y - 68 < MARGIN_BOTTOM) {
    page = pdfDoc.addPage([A4_LANDSCAPE_W, A4_LANDSCAPE_H]);
    y = A4_LANDSCAPE_H - MARGIN_TOP;
  }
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
      19,
      [CONTENT_W],
      [{ lines: [{ text: label, bold: true }] }],
      fonts,
      8.8,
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
            lines: [{ text: "Tidak ada penugasan pada bagian ini." }],
            align: "center",
          },
        ],
        fonts,
        8.6,
        11,
        4,
        6,
      );
      return;
    }

    items.forEach((tk, idx) => {
      // Sub-baris 1 (Kolom 1 & 2): Nomor + Judul Target (tanpa prefix [IKU])
      const titleLines: StyledLine[] = wrapSingleParagraph(
        toWinAnsiSafe(tk.namaTarget),
        regular,
        fontSize,
        colHasilW - 14,
      ).map((text) => ({ text }));
      const subRow1H = Math.max(
        18,
        computeCellHeight(titleLines, lineH, spacerH) + 8,
      );

      // Sub-baris 2 (Kolom 1 & 2): Ukuran keberhasilan / Indikator Kinerja Individu, Target
      const detailLines: StyledLine[] = [
        {
          text: "Ukuran keberhasilan / Indikator Kinerja Individu, Target:",
          bold: true,
        },
        ...wrapPlainLines(
          tk.deskripsiIndikator || tk.namaTarget,
          regular,
          fontSize,
          colHasilW - 14,
        ),
        { text: "", isSpacer: true },
        {
          text: `Target: ${formatQuantityDisplay(tk.kuantitasDitugaskan, tk.satuan)}`,
          bold: true,
        },
      ];
      const baseSubRow2H = Math.max(
        26,
        computeCellHeight(detailLines, lineH, spacerH) + padY * 2,
      );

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
          ...wrapPlainLines(`- ${b}`, regular, fontSize, colRealW - 14),
        );
      }

      const umpanText =
        tk.umpanBalikKaprodi || "Belum ada umpan balik Kaprodi.";
      const umpanLines = wrapPlainLines(
        umpanText,
        regular,
        fontSize,
        colUmpanW - 14,
      );

      const rating = formatRatingCell(tk.ratingEkspektasi);
      const ratingLines = wrapSingleParagraph(
        rating.label,
        bold,
        8,
        colRatingW - 10,
      ).map((text) => ({ text, bold: true }));

      const rightMinH = Math.max(
        computeCellHeight(realisasiLines, lineH, spacerH) + padY * 2,
        computeCellHeight(umpanLines, lineH, spacerH) + padY * 2,
        computeCellHeight(ratingLines, lineH, spacerH) + padY * 2,
      );
      const totalRowH = Math.max(subRow1H + baseSubRow2H, rightMinH);
      const subRow2H = totalRowH - subRow1H;

      if (y - totalRowH < MARGIN_BOTTOM) {
        page = pdfDoc.addPage([A4_LANDSCAPE_W, A4_LANDSCAPE_H]);
        y = A4_LANDSCAPE_H - MARGIN_TOP;
        y = drawEvalHeader(page, y);
      }

      const topY = y;
      const midY = topY - subRow1H;
      const bottomY = topY - totalRowH;

      // Kolom 1 Sub-baris 1 (No)
      page.drawRectangle({
        x: MARGIN_X,
        y: midY,
        width: colNoW,
        height: subRow1H,
        borderColor: BORDER_COLOR,
        borderWidth: 0.75,
      });
      drawTextLinesInRect(
        page,
        MARGIN_X,
        topY,
        colNoW,
        subRow1H,
        [{ text: String(idx + 1) }],
        fonts,
        fontSize,
        lineH,
        spacerH,
        4,
        "center",
        true,
      );

      // Kolom 2 Sub-baris 1 (Judul Target)
      const col2X = MARGIN_X + colNoW;
      page.drawRectangle({
        x: col2X,
        y: midY,
        width: colHasilW,
        height: subRow1H,
        borderColor: BORDER_COLOR,
        borderWidth: 0.75,
      });
      drawTextLinesInRect(
        page,
        col2X,
        topY,
        colHasilW,
        subRow1H,
        titleLines,
        fonts,
        fontSize,
        lineH,
        spacerH,
        4,
        "left",
        false,
      );

      // Kolom 1 Sub-baris 2 (kosong)
      page.drawRectangle({
        x: MARGIN_X,
        y: bottomY,
        width: colNoW,
        height: subRow2H,
        borderColor: BORDER_COLOR,
        borderWidth: 0.75,
      });

      // Kolom 2 Sub-baris 2 (Ukuran Keberhasilan & Target)
      page.drawRectangle({
        x: col2X,
        y: bottomY,
        width: colHasilW,
        height: subRow2H,
        borderColor: BORDER_COLOR,
        borderWidth: 0.75,
      });
      drawTextLinesInRect(
        page,
        col2X,
        midY,
        colHasilW,
        subRow2H,
        detailLines,
        fonts,
        fontSize,
        lineH,
        spacerH,
        padY,
        "left",
        false,
      );

      // Kolom 3..6 menyatu vertikal penuh (rowSpan = totalRowH)
      const mergedCols: Array<{
        w: number;
        lines: StyledLine[];
        align: "left" | "center";
        vCenter: boolean;
        size: number;
      }> = [
        { w: colRealW, lines: realisasiLines, align: "left", vCenter: false, size: fontSize },
        { w: colUmpanW, lines: umpanLines, align: "left", vCenter: false, size: fontSize },
        { w: colRatingW, lines: ratingLines, align: "center", vCenter: true, size: 8 },
        {
          w: colAngkaW,
          lines: [{ text: rating.score, bold: true }],
          align: "center",
          vCenter: true,
          size: fontSize,
        },
      ];

      let cx = col2X + colHasilW;
      for (const mc of mergedCols) {
        page.drawRectangle({
          x: cx,
          y: bottomY,
          width: mc.w,
          height: totalRowH,
          borderColor: BORDER_COLOR,
          borderWidth: 0.75,
        });
        drawTextLinesInRect(
          page,
          cx,
          topY,
          mc.w,
          totalRowH,
          mc.lines,
          fonts,
          mc.size,
          lineH,
          spacerH,
          padY,
          mc.align,
          mc.vCenter,
        );
        cx += mc.w;
      }

      y = bottomY;
    });
  };

  const utamaItems = data.tickets.filter((t) => t.jenisHasil === "Utama");
  const tambahanItems = data.tickets.filter((t) => t.jenisHasil === "Tambahan");

  drawGroup("A. UTAMA", utamaItems);
  drawGroup("B. TAMBAHAN", tambahanItems);

  // Ringkasan Rating Hasil Kerja (ditempatkan tepat di atas blok PERILAKU KERJA)
  const scores: number[] = data.tickets
    .map<number | null>((t) =>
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
  const formatAverageNumber = (val: number | null): string => {
    if (val === null) return "-";
    return Number.isInteger(val) ? String(val) : val.toFixed(2);
  };

  if (y - 54 < MARGIN_BOTTOM) {
    page = pdfDoc.addPage([A4_LANDSCAPE_W, A4_LANDSCAPE_H]);
    y = A4_LANDSCAPE_H - MARGIN_TOP;
    y = drawEvalHeader(page, y);
  }

  y = drawStyledTableRow(
    page,
    y,
    28,
    [colNoW + colHasilW + colRealW + colUmpanW, colRatingW, colAngkaW],
    [
      {
        lines: [
          { text: "RATING HASIL KERJA*", bold: true },
          { text: overallLabel, bold: true },
        ],
      },
      { lines: [{ text: overallLabel, bold: true }], align: "center" },
      {
        lines: [{ text: formatAverageNumber(avgScore), bold: true }],
        align: "center",
      },
    ],
    fonts,
    8.2,
    11,
    3,
    5,
    SECTION_BG,
  );

  // Blok PERILAKU KERJA — menyambung langsung dengan 6 kolom tabel Hasil Kerja di atasnya
  // (tanpa membuat header baru untuk kolom Rating & Angka)
  const drawPerilakuSectionHeader = (
    targetPage: PDFPage,
    startY: number,
  ): number =>
    drawStyledTableRow(
      targetPage,
      startY,
      20,
      [colNoW + colHasilW + colRealW, colUmpanW, colRatingW, colAngkaW],
      [
        { lines: [{ text: "PERILAKU KERJA", bold: true }] },
        {
          lines: [
            { text: "UMPAN BALIK BERKELANJUTAN BERDASARKAN", bold: true },
          ],
          align: "center",
        },
        { lines: [{ text: "" }], align: "center" },
        { lines: [{ text: "" }], align: "center" },
      ],
      fonts,
      7.8,
      10,
      3,
      5,
      SECTION_BG,
    );

  y = drawPerilakuSectionHeader(page, y);

  const fallbackBehaviorRatings = data.tickets[0]?.perilakuKerjaRatings;
  const behaviorScores: number[] = [];

  BERAKHLAK_PERILAKU_ITEMS.forEach((item, idx) => {
    const entry = data.perilakuKerja?.[item.key];
    const ratingValue =
      entry?.rating ?? fallbackBehaviorRatings?.[item.key] ?? null;
    const ratingCell = formatRatingCell(ratingValue);
    if (ratingValue) {
      behaviorScores.push(RATING_EKSPEKTASI_META[ratingValue].score);
    }

    const aspekLines: StyledLine[] = [
      { text: item.aspek, bold: true },
      ...item.butir.flatMap((b) =>
        wrapPlainLines(b, regular, 8, colHasilW - 14),
      ),
    ];
    const ekspektasiLines: StyledLine[] = [
      { text: "Ekspektasi Khusus Pimpinan:", bold: true },
      ...wrapPlainLines(item.ekspektasi, regular, 8, colRealW - 14),
    ];
    const umpanText =
      entry?.umpanBalik?.trim() || "Belum ada umpan balik Kaprodi.";
    const umpanLines = wrapPlainLines(umpanText, regular, 8, colUmpanW - 14);
    const ratingLines = wrapSingleParagraph(
      ratingCell.label,
      bold,
      7.8,
      colRatingW - 10,
    ).map((text) => ({ text, bold: true }));

    const rowH =
      Math.max(
        computeCellHeight(aspekLines, 10.5, 3),
        computeCellHeight(ekspektasiLines, 10.5, 3),
        computeCellHeight(umpanLines, 10.5, 3),
        computeCellHeight(ratingLines, 10.5, 3),
      ) + 12;

    if (y - rowH < MARGIN_BOTTOM) {
      page = pdfDoc.addPage([A4_LANDSCAPE_W, A4_LANDSCAPE_H]);
      y = A4_LANDSCAPE_H - MARGIN_TOP;
      y = drawPerilakuSectionHeader(page, y);
    }

    y = drawStyledTableRow(
      page,
      y,
      rowH,
      [colNoW, colHasilW, colRealW, colUmpanW, colRatingW, colAngkaW],
      [
        { lines: [{ text: String(idx + 1) }], align: "center" },
        { lines: aspekLines },
        { lines: ekspektasiLines },
        { lines: umpanLines },
        { lines: ratingLines, align: "center" },
        { lines: [{ text: ratingCell.score, bold: true }], align: "center" },
      ],
      fonts,
      8,
      10.5,
      3,
      6,
    );
  });

  const behaviorAverage =
    behaviorScores.length > 0
      ? behaviorScores.reduce((total, score) => total + score, 0) /
        behaviorScores.length
      : null;
  const behaviorOverallLabel =
    behaviorAverage === null
      ? "BELUM DINILAI"
      : behaviorAverage >= 2.5
        ? "DI ATAS EKSPEKTASI"
        : behaviorAverage >= 1.5
          ? "SESUAI EKSPEKTASI"
          : "DI BAWAH EKSPEKTASI";

  // Predikat Kinerja Pegawai sesuai Matriks 3x3 SKP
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
    [colNoW + colHasilW + colRealW + colUmpanW, colRatingW, colAngkaW],
    [
      {
        lines: [
          {
            text: `RATING PERILAKU KERJA* : ${behaviorOverallLabel}`,
            bold: true,
          },
        ],
      },
      { lines: [{ text: behaviorOverallLabel, bold: true }], align: "center" },
      {
        lines: [{ text: formatAverageNumber(behaviorAverage), bold: true }],
        align: "center",
      },
    ],
    fonts,
    8.5,
    11,
    4,
    6,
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

  BERAKHLAK_PERILAKU_ITEMS.forEach((item, idx) => {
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
