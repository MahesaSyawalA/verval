import fs from "node:fs/promises";
import path from "node:path";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import type { RapatItem } from "../types";

export interface KaprodiSignerInfo {
  namaLengkap: string;
  nip: string;
}

/** Penanda tangan resmi Prodi RPL UPI Cibiru (statis sesuai sampel resmi). */
export const OFFICIAL_KAPRODI_SIGNER: KaprodiSignerInfo = {
  namaLengkap: "Mochamad Iqbal Ardimansyah, S.T., M.Kom.",
  nip: "920190219910328101",
};

const A4_WIDTH = 595.28;
const A4_HEIGHT = 841.89;
const MARGIN_X = 56;
const CONTENT_WIDTH = A4_WIDTH - MARGIN_X * 2;
const BLACK = rgb(0, 0, 0);

/**
 * Normalisasi karakter Unicode non-WinAnsi agar font standar pdf-lib (TimesRoman)
 * tidak melempar error encoding saat merender teks dari input pengguna.
 */
function toWinAnsiSafe(text: string): string {
  return text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/\u00A0/g, " ")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, "");
}

function formatLongIndonesianDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleDateString("id-ID", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

function formatShortIndonesianDate(date: Date): string {
  return date.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

function wrapText(
  text: string,
  font: PDFFont,
  fontSize: number,
  maxWidth: number,
): string[] {
  const safe = toWinAnsiSafe(text).trim();
  if (!safe) return [""];

  const paragraphs = safe.split(/\r?\n/);
  const lines: string[] = [];

  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push("");
      continue;
    }

    let current = words[0];
    for (let i = 1; i < words.length; i++) {
      const candidate = `${current} ${words[i]}`;
      if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
        current = candidate;
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
  }

  return lines;
}

async function loadUpiLogoBytes(): Promise<Uint8Array | null> {
  const candidates = [
    path.resolve(process.cwd(), "public/assets/logos/upi-logos.png"),
    path.resolve(process.cwd(), "public/logo-upi.png"),
  ];
  for (const candidate of candidates) {
    try {
      const buf = await fs.readFile(candidate);
      return new Uint8Array(buf);
    } catch {
      // Lanjut ke kandidat berikutnya
    }
  }
  return null;
}

/**
 * Menggambar Kop Surat Resmi Program Studi RPL Kampus UPI di Cibiru
 * sesuai sampel PDF resmi dari Kaprodi, dan mengembalikan koordinat Y di bawah garis kop.
 */
async function drawKopSurat(
  pdfDoc: PDFDocument,
  page: PDFPage,
  fonts: { regular: PDFFont; bold: PDFFont; italic: PDFFont },
): Promise<number> {
  const topY = A4_HEIGHT - 36;
  const logoSize = 68;
  const logoBytes = await loadUpiLogoBytes();

  if (logoBytes) {
    try {
      const pngImage = await pdfDoc.embedPng(logoBytes);
      page.drawImage(pngImage, {
        x: MARGIN_X,
        y: topY - logoSize - 4,
        width: logoSize,
        height: logoSize,
      });
    } catch {
      // Lewati jika format PNG tidak valid
    }
  }

  const textAreaLeft = MARGIN_X + logoSize + 12;
  const textAreaWidth = A4_WIDTH - MARGIN_X - textAreaLeft;

  const drawCentered = (
    text: string,
    y: number,
    font: PDFFont,
    size: number,
  ) => {
    const safe = toWinAnsiSafe(text);
    const w = font.widthOfTextAtSize(safe, size);
    const x = textAreaLeft + Math.max(0, (textAreaWidth - w) / 2);
    page.drawText(safe, { x, y, size, font, color: BLACK });
  };

  let cursorY = topY - 10;
  drawCentered("KEMENTERIAN PENDIDIKAN TINGGI, SAINS,", cursorY, fonts.regular, 11.5);
  cursorY -= 14;
  drawCentered("DAN TEKNOLOGI", cursorY, fonts.regular, 11.5);
  cursorY -= 14;
  drawCentered("UNIVERSITAS PENDIDIKAN INDONESIA", cursorY, fonts.regular, 11.5);
  cursorY -= 14;
  drawCentered("REKAYASA PERANGKAT LUNAK", cursorY, fonts.bold, 11.5);
  cursorY -= 13;
  drawCentered(
    "Jalan Raya Cibiru Km. 15 Bandung 40393 Telepon: (022) 7801840,",
    cursorY,
    fonts.regular,
    9,
  );
  cursorY -= 11;
  drawCentered(
    "Laman http://kd-cibiru.upi.edu; surel/e-mail: kampus_cibiru@upi.edu",
    cursorY,
    fonts.regular,
    9,
  );

  const lineY = Math.min(cursorY - 8, topY - logoSize - 10);
  page.drawLine({
    start: { x: MARGIN_X, y: lineY },
    end: { x: A4_WIDTH - MARGIN_X, y: lineY },
    thickness: 2.2,
    color: BLACK,
  });

  return lineY - 22;
}

export function buildNomorSurat(rapat: RapatItem): string {
  const date = new Date(rapat.tanggal);
  const year = Number.isNaN(date.getTime())
    ? new Date().getFullYear()
    : date.getUTCFullYear();
  const suffix = rapat.id.replace(/[^0-9]/g, "").slice(0, 3) || "360";
  return `${suffix.padStart(3, "0")}/UN40.C1.4.4/JM.01.03/${year}`;
}

/**
 * Menghasilkan PDF A4 Surat Undangan Rapat resmi sesuai sampel Kaprodi RPL.
 */
export async function generateUndanganPdf(
  rapat: RapatItem,
  kaprodi: KaprodiSignerInfo = OFFICIAL_KAPRODI_SIGNER,
  options?: { nomorSurat?: string; tanggalSurat?: Date },
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const regular = await pdfDoc.embedFont(StandardFonts.TimesRoman);
  const bold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
  const italic = await pdfDoc.embedFont(StandardFonts.TimesRomanItalic);

  const page = pdfDoc.addPage([A4_WIDTH, A4_HEIGHT]);
  let y = await drawKopSurat(pdfDoc, page, { regular, bold, italic });

  const fontSize = 11;
  const lineHeight = 16;
  const nomorSurat =
    options?.nomorSurat?.trim() ||
    rapat.nomorSurat?.trim() ||
    buildNomorSurat(rapat);
  const tanggalSuratStr = formatShortIndonesianDate(
    options?.tanggalSurat ?? new Date(),
  );

  // Baris Nomor + Tanggal Surat kanan
  page.drawText("Nomor", { x: MARGIN_X, y, size: fontSize, font: regular, color: BLACK });
  page.drawText(`: ${toWinAnsiSafe(nomorSurat)}`, {
    x: MARGIN_X + 68,
    y,
    size: fontSize,
    font: regular,
    color: BLACK,
  });
  const dateW = regular.widthOfTextAtSize(tanggalSuratStr, fontSize);
  page.drawText(tanggalSuratStr, {
    x: A4_WIDTH - MARGIN_X - dateW,
    y,
    size: fontSize,
    font: regular,
    color: BLACK,
  });

  y -= lineHeight;
  page.drawText("Lampiran", { x: MARGIN_X, y, size: fontSize, font: regular, color: BLACK });
  page.drawText(": -", { x: MARGIN_X + 68, y, size: fontSize, font: regular, color: BLACK });

  y -= lineHeight;
  page.drawText("Perihal", { x: MARGIN_X, y, size: fontSize, font: regular, color: BLACK });
  const perihalLines = wrapText(
    `Undangan ${rapat.judulRapat}`,
    regular,
    fontSize,
    CONTENT_WIDTH - 76,
  );
  perihalLines.forEach((line, idx) => {
    page.drawText(idx === 0 ? `: ${line}` : `  ${line}`, {
      x: MARGIN_X + 68,
      y,
      size: fontSize,
      font: regular,
      color: BLACK,
    });
    if (idx < perihalLines.length - 1) y -= lineHeight;
  });

  // Tujuan
  y -= lineHeight * 2;
  page.drawText("Yth. Bapak/Ibu Dosen & Staf", {
    x: MARGIN_X,
    y,
    size: fontSize,
    font: regular,
    color: BLACK,
  });
  y -= lineHeight;
  page.drawText("Program Studi Rekayasa Perangkat Lunak", {
    x: MARGIN_X,
    y,
    size: fontSize,
    font: regular,
    color: BLACK,
  });
  y -= lineHeight;
  page.drawText("Kampus UPI di Cibiru", {
    x: MARGIN_X,
    y,
    size: fontSize,
    font: regular,
    color: BLACK,
  });

  // Pembuka
  y -= lineHeight * 2;
  page.drawText("Dengan hormat,", {
    x: MARGIN_X,
    y,
    size: fontSize,
    font: regular,
    color: BLACK,
  });

  y -= lineHeight * 1.25;
  const introText = `${rapat.deskripsiAgenda} Sehubungan dengan hal tersebut, kami mengundang Bapak/Ibu Dosen dan Staf Program Studi Rekayasa Perangkat Lunak untuk hadir dalam ${rapat.judulRapat} yang akan dilaksanakan pada:`;
  for (const line of wrapText(introText, regular, fontSize, CONTENT_WIDTH)) {
    page.drawText(line, { x: MARGIN_X, y, size: fontSize, font: regular, color: BLACK });
    y -= lineHeight;
  }

  // Detail Jadwal (terindentasi)
  y -= 8;
  const indentX = MARGIN_X + 36;
  const colonX = indentX + 100;
  const scheduleRows: Array<[string, string]> = [
    ["Hari/Tanggal", formatLongIndonesianDate(rapat.tanggal)],
    ["Waktu", `${rapat.waktuMulai} - ${rapat.waktuSelesai} WIB`],
    ["Tempat", `${rapat.lokasi} (${rapat.format})`],
  ];

  for (const [label, value] of scheduleRows) {
    page.drawText(label, { x: indentX, y, size: fontSize, font: regular, color: BLACK });
    const valLines = wrapText(value, regular, fontSize, A4_WIDTH - MARGIN_X - colonX - 10);
    valLines.forEach((line, idx) => {
      page.drawText(idx === 0 ? `: ${line}` : `  ${line}`, {
        x: colonX,
        y,
        size: fontSize,
        font: regular,
        color: BLACK,
      });
      y -= lineHeight + 2;
    });
  }

  // Penutup
  y -= 8;
  const closingText =
    "Mengingat pentingnya agenda tersebut, kami mengharapkan kehadiran Bapak/Ibu tepat waktu. Demikian undangan ini kami sampaikan. Atas perhatian dan kehadiran Bapak/Ibu, kami ucapkan terima kasih.";
  for (const line of wrapText(closingText, regular, fontSize, CONTENT_WIDTH)) {
    page.drawText(line, { x: MARGIN_X, y, size: fontSize, font: regular, color: BLACK });
    y -= lineHeight;
  }

  // Blok Tanda Tangan Kanan
  y -= lineHeight * 2.2;
  const sigX = A4_WIDTH - MARGIN_X - 200;
  page.drawText("Ketua Prodi RPL,", {
    x: sigX,
    y,
    size: fontSize,
    font: regular,
    color: BLACK,
  });

  y -= 64;
  page.drawText(toWinAnsiSafe(kaprodi.namaLengkap), {
    x: sigX,
    y,
    size: fontSize,
    font: bold,
    color: BLACK,
  });
  if (kaprodi.nip) {
    y -= lineHeight;
    page.drawText(`NIP. ${toWinAnsiSafe(kaprodi.nip)}`, {
      x: sigX,
      y,
      size: fontSize,
      font: regular,
      color: BLACK,
    });
  }

  return pdfDoc.save();
}

/**
 * Menghasilkan PDF A4 Daftar Hadir resmi sesuai sampel Kaprodi RPL,
 * lengkap dengan baris seluruh peserta undangan + 2 baris kosong bernomor
 * untuk peserta di luar undangan (mis. Direktur).
 */
export async function generateDaftarHadirPdf(
  rapat: RapatItem,
  kaprodi: KaprodiSignerInfo = OFFICIAL_KAPRODI_SIGNER,
  blankRowsCount: number = 2,
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const regular = await pdfDoc.embedFont(StandardFonts.TimesRoman);
  const bold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
  const italic = await pdfDoc.embedFont(StandardFonts.TimesRomanItalic);

  let page = pdfDoc.addPage([A4_WIDTH, A4_HEIGHT]);
  let y = await drawKopSurat(pdfDoc, page, { regular, bold, italic });

  // Judul DAFTAR HADIR (Bold + Underline, center)
  const titleText = "DAFTAR HADIR";
  const titleSize = 12;
  const titleW = bold.widthOfTextAtSize(titleText, titleSize);
  const titleX = (A4_WIDTH - titleW) / 2;
  page.drawText(titleText, {
    x: titleX,
    y,
    size: titleSize,
    font: bold,
    color: BLACK,
  });
  page.drawLine({
    start: { x: titleX, y: y - 2 },
    end: { x: titleX + titleW, y: y - 2 },
    thickness: 1,
    color: BLACK,
  });

  // Info Rapat (Bold)
  y -= 24;
  const infoSize = 10.5;
  const infoLineH = 15;
  const infoColonX = MARGIN_X + 105;
  const infoRows: Array<[string, string]> = [
    ["Hari/Tanggal", formatLongIndonesianDate(rapat.tanggal)],
    ["Waktu", `${rapat.waktuMulai.replace(":", ".")} Wib.`],
    ["Acara", rapat.judulRapat],
    ["Tempat", rapat.lokasi],
  ];

  for (const [label, value] of infoRows) {
    page.drawText(label, { x: MARGIN_X, y, size: infoSize, font: bold, color: BLACK });
    const lines = wrapText(value, bold, infoSize, A4_WIDTH - MARGIN_X - infoColonX - 8);
    lines.forEach((line, idx) => {
      page.drawText(idx === 0 ? `: ${line}` : `  ${line}`, {
        x: infoColonX,
        y,
        size: infoSize,
        font: bold,
        color: BLACK,
      });
      y -= infoLineH;
    });
  }

  // Tabel Daftar Hadir (No | Nama | Tanda Tangan)
  y -= 14;
  const colNoW = 36;
  const colTtdW = 160;
  const colNamaW = CONTENT_WIDTH - colNoW - colTtdW;
  const tableX = MARGIN_X;
  const headerH = 26;
  const rowH = 34;

  const drawTableHeader = (targetPage: PDFPage, topY: number): number => {
    const bottomY = topY - headerH;
    targetPage.drawRectangle({
      x: tableX,
      y: bottomY,
      width: CONTENT_WIDTH,
      height: headerH,
      borderColor: BLACK,
      borderWidth: 0.8,
    });
    // Vertical dividers
    targetPage.drawLine({
      start: { x: tableX + colNoW, y: topY },
      end: { x: tableX + colNoW, y: bottomY },
      thickness: 0.8,
      color: BLACK,
    });
    targetPage.drawLine({
      start: { x: tableX + colNoW + colNamaW, y: topY },
      end: { x: tableX + colNoW + colNamaW, y: bottomY },
      thickness: 0.8,
      color: BLACK,
    });

    const textY = bottomY + 9;
    const drawCellCentered = (text: string, cellX: number, cellW: number) => {
      const w = bold.widthOfTextAtSize(text, 10.5);
      targetPage.drawText(text, {
        x: cellX + (cellW - w) / 2,
        y: textY,
        size: 10.5,
        font: bold,
        color: BLACK,
      });
    };

    drawCellCentered("No", tableX, colNoW);
    drawCellCentered("Nama", tableX + colNoW, colNamaW);
    drawCellCentered("Tanda Tangan", tableX + colNoW + colNamaW, colTtdW);
    return bottomY;
  };

  y = drawTableHeader(page, y);

  // Baris 1 selalu Kaprodi RPL resmi (M. Iqbal Ardimansyah, S.T., M.Kom.),
  // diikuti peserta undangan lainnya (tanpa duplikasi Kaprodi), peserta tambahan,
  // lalu 2 baris kosong bernomor untuk peserta di luar undangan (mis. Direktur).
  const isMainKaprodi = (p: { dosenNip?: string; dosenRole?: string }) =>
    p.dosenNip ? p.dosenNip === kaprodi.nip : p.dosenRole === "Kaprodi";

  const rows: Array<{ no: number; nama: string }> = [
    { no: 1, nama: kaprodi.namaLengkap },
  ];
  rapat.peserta
    .filter((p) => !isMainKaprodi(p))
    .forEach((p) => {
      rows.push({ no: rows.length + 1, nama: p.dosenNama });
    });
  (rapat.pesertaTambahan ?? []).forEach((extra) => {
    const label = extra.jabatan ? `${extra.nama} (${extra.jabatan})` : extra.nama;
    rows.push({ no: rows.length + 1, nama: label });
  });
  for (let i = 0; i < blankRowsCount; i++) {
    rows.push({ no: rows.length + 1, nama: "" });
  }

  for (const row of rows) {
    if (y - rowH < 72) {
      page = pdfDoc.addPage([A4_WIDTH, A4_HEIGHT]);
      y = A4_HEIGHT - 56;
      y = drawTableHeader(page, y);
    }

    const bottomY = y - rowH;
    page.drawRectangle({
      x: tableX,
      y: bottomY,
      width: CONTENT_WIDTH,
      height: rowH,
      borderColor: BLACK,
      borderWidth: 0.8,
    });
    page.drawLine({
      start: { x: tableX + colNoW, y },
      end: { x: tableX + colNoW, y: bottomY },
      thickness: 0.8,
      color: BLACK,
    });
    page.drawLine({
      start: { x: tableX + colNoW + colNamaW, y },
      end: { x: tableX + colNoW + colNamaW, y: bottomY },
      thickness: 0.8,
      color: BLACK,
    });

    const noStr = String(row.no);
    const noW = regular.widthOfTextAtSize(noStr, 10.5);
    page.drawText(noStr, {
      x: tableX + (colNoW - noW) / 2,
      y: bottomY + 12,
      size: 10.5,
      font: regular,
      color: BLACK,
    });

    if (row.nama) {
      const safeName = toWinAnsiSafe(row.nama);
      page.drawText(safeName, {
        x: tableX + colNoW + 8,
        y: bottomY + 12,
        size: 10.5,
        font: regular,
        color: BLACK,
      });
    }

    y = bottomY;
  }

  // Blok Tanda Tangan Kaprodi di bawah tabel
  if (y < 140) {
    page = pdfDoc.addPage([A4_WIDTH, A4_HEIGHT]);
    y = A4_HEIGHT - 72;
  }

  y -= 28;
  const sigX = A4_WIDTH - MARGIN_X - 210;
  page.drawText("Kaprodi RPL,", {
    x: sigX,
    y,
    size: 10.5,
    font: regular,
    color: BLACK,
  });

  y -= 62;
  page.drawText(toWinAnsiSafe(kaprodi.namaLengkap), {
    x: sigX,
    y,
    size: 10.5,
    font: regular,
    color: BLACK,
  });
  y -= 15;
  page.drawText(`NIP. ${toWinAnsiSafe(kaprodi.nip)}`, {
    x: sigX,
    y,
    size: 10.5,
    font: regular,
    color: BLACK,
  });

  return pdfDoc.save();
}

/* ========================================================================== */
/* Generator PDF Notulensi Rapat Resmi + Lampiran Daftar Peserta Rapat        */
/* ========================================================================== */

interface RichBlock {
  marker?: string;
  indentLevel: number;
  isBoldParagraph?: boolean;
  text: string;
}

function decodeBasicEntities(str: string): string {
  return str
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'");
}

function formatListMarker(listType: "ol" | "ul", depth: number, index: number): string {
  if (listType === "ul") return "-";
  if (depth === 0) return `${index}.`;
  if (depth === 1) {
    const letter = String.fromCharCode(96 + (((index - 1) % 26) + 1));
    return `${letter}.`;
  }
  const romans = ["i", "ii", "iii", "iv", "v", "vi", "vii", "viii", "ix", "x"];
  return `${romans[(index - 1) % romans.length]}.`;
}

/**
 * Mengurai HTML bersih hasil Tiptap (atau teks polos lama) menjadi daftar blok
 * terstruktur dengan indentasi & penomoran bertingkat (1. -> a. -> i.) untuk pdf-lib.
 */
function parseRichHtmlToBlocks(raw: string): RichBlock[] {
  const input = (raw ?? "").trim();
  if (!input) return [];

  // Jika data lama berupa teks polos tanpa tag HTML
  if (!/<(p|ol|ul|li|strong|b|em|i|br)\b/i.test(input)) {
    return input
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((text) => ({ indentLevel: 0, text }));
  }

  const blocks: RichBlock[] = [];
  const tokenRegex = /(<\/?(?:ol|ul|li|p|br|strong|b|em|i|u)\b[^>]*>)/gi;
  const tokens = input.split(tokenRegex).filter((t) => t.length > 0);

  const listStack: Array<{ type: "ol" | "ul"; counter: number }> = [];
  let inBold = false;
  let currentText = "";
  let currentAllBold = true;
  let pendingMarker: string | undefined;
  let pendingIndent = 0;

  const flushCurrent = () => {
    const cleaned = decodeBasicEntities(currentText).replace(/\s+/g, " ").trim();
    if (cleaned) {
      blocks.push({
        marker: pendingMarker,
        indentLevel: pendingIndent,
        isBoldParagraph: currentAllBold && cleaned.length > 0,
        text: cleaned,
      });
      pendingMarker = undefined;
    }
    currentText = "";
    currentAllBold = true;
  };

  for (const token of tokens) {
    const tagMatch = /^<\s*(\/?)\s*([a-zA-Z0-9]+)\b[^>]*>$/.exec(token);
    if (!tagMatch) {
      const piece = decodeBasicEntities(token);
      if (piece.trim().length > 0 && !inBold) {
        currentAllBold = false;
      }
      currentText += piece;
      continue;
    }

    const isClose = tagMatch[1] === "/";
    const tag = tagMatch[2].toLowerCase();

    if (tag === "strong" || tag === "b") {
      inBold = !isClose;
    } else if (tag === "br") {
      flushCurrent();
    } else if (tag === "ol" || tag === "ul") {
      flushCurrent();
      if (!isClose) {
        listStack.push({ type: tag, counter: 0 });
      } else {
        listStack.pop();
      }
    } else if (tag === "li") {
      flushCurrent();
      if (!isClose && listStack.length > 0) {
        const top = listStack[listStack.length - 1];
        top.counter += 1;
        const depth = listStack.length - 1;
        pendingMarker = formatListMarker(top.type, depth, top.counter);
        pendingIndent = listStack.length;
      }
    } else if (tag === "p") {
      if (isClose) {
        flushCurrent();
      } else if (listStack.length === 0) {
        pendingIndent = 0;
        pendingMarker = undefined;
      }
    }
  }

  flushCurrent();
  return blocks;
}

function formatAttendanceStatusLabel(status: string): string {
  if (status === "Belum_Hadir") return "Belum Hadir";
  return status;
}

/**
 * Menghasilkan PDF A4 Notulensi Rapat resmi sesuai sampel Kaprodi RPL
 * lengkap dengan Kop Surat UPI, seksi A–E, blok TTD Kaprodi, dan
 * Lampiran Daftar Peserta Rapat.
 */
export async function generateNotulensiPdf(
  rapat: RapatItem,
  kaprodi: KaprodiSignerInfo = OFFICIAL_KAPRODI_SIGNER,
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const regular = await pdfDoc.embedFont(StandardFonts.TimesRoman);
  const bold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
  const italic = await pdfDoc.embedFont(StandardFonts.TimesRomanItalic);

  let page = pdfDoc.addPage([A4_WIDTH, A4_HEIGHT]);
  let y = await drawKopSurat(pdfDoc, page, { regular, bold, italic });

  const ensureSpace = (neededHeight: number) => {
    if (y - neededHeight < 64) {
      page = pdfDoc.addPage([A4_WIDTH, A4_HEIGHT]);
      y = A4_HEIGHT - 56;
    }
  };

  // Judul NOTULENSI RAPAT (Bold + Underline, center; tandai DRAF jika belum Final — DEF-08)
  const isDraftNotulensi =
    !rapat.notulensi || rapat.notulensi.statusNotulensi !== "Final";
  const titleText = isDraftNotulensi
    ? "NOTULENSI RAPAT (DRAF)"
    : "NOTULENSI RAPAT";
  const titleSize = 12;
  const titleW = bold.widthOfTextAtSize(titleText, titleSize);
  const titleX = (A4_WIDTH - titleW) / 2;
  page.drawText(titleText, { x: titleX, y, size: titleSize, font: bold, color: BLACK });
  page.drawLine({
    start: { x: titleX, y: y - 2 },
    end: { x: titleX + titleW, y: y - 2 },
    thickness: 1,
    color: BLACK,
  });

  // Info Rapat
  y -= 24;
  const fontSize = 10.5;
  const lineH = 15;
  const colonX = MARGIN_X + 112;
  const isMainKaprodiHeader = (p: { dosenNip?: string; dosenRole?: string }) =>
    p.dosenNip ? p.dosenNip === kaprodi.nip : p.dosenRole === "Kaprodi";
  const totalWithExtra =
    1 +
    rapat.peserta.filter((p) => !isMainKaprodiHeader(p)).length +
    (rapat.pesertaTambahan?.length ?? 0);

  const infoRows: Array<[string, string]> = [
    ["Hari/Tanggal", formatLongIndonesianDate(rapat.tanggal)],
    ["Waktu", `${rapat.waktuMulai.replace(":", ".")} WIB s.d. Selesai`],
    ["Tempat", rapat.lokasi],
    ["Acara", rapat.judulRapat],
    ["Pimpinan Rapat", `${kaprodi.namaLengkap} (Ketua Prodi RPL)`],
    ["Peserta", `Dosen dan Staf Prodi RPL (${totalWithExtra} orang, daftar terlampir)`],
  ];

  for (const [label, value] of infoRows) {
    ensureSpace(lineH);
    page.drawText(label, { x: MARGIN_X, y, size: fontSize, font: regular, color: BLACK });
    const lines = wrapText(value, regular, fontSize, A4_WIDTH - MARGIN_X - colonX - 6);
    lines.forEach((line, idx) => {
      ensureSpace(lineH);
      page.drawText(idx === 0 ? `: ${line}` : `  ${line}`, {
        x: colonX,
        y,
        size: fontSize,
        font: regular,
        color: BLACK,
      });
      y -= lineH;
    });
  }

  const drawSection = (heading: string, htmlContent: string) => {
    y -= 8;
    ensureSpace(lineH * 2);
    page.drawText(toWinAnsiSafe(heading), {
      x: MARGIN_X,
      y,
      size: fontSize,
      font: bold,
      color: BLACK,
    });
    y -= lineH + 2;

    const blocks = parseRichHtmlToBlocks(htmlContent);
    if (blocks.length === 0) {
      ensureSpace(lineH);
      page.drawText("-", { x: MARGIN_X, y, size: fontSize, font: regular, color: BLACK });
      y -= lineH;
      return;
    }

    for (const block of blocks) {
      const baseIndent = block.indentLevel > 0 ? (block.indentLevel - 1) * 18 : 0;
      const markerX = MARGIN_X + baseIndent;
      const textX = block.marker ? markerX + 18 : markerX;
      const maxW = A4_WIDTH - MARGIN_X - textX;
      const blockFont = block.isBoldParagraph ? bold : regular;
      const wrapped = wrapText(block.text, blockFont, fontSize, maxW);

      wrapped.forEach((line, idx) => {
        ensureSpace(lineH);
        if (idx === 0 && block.marker) {
          page.drawText(toWinAnsiSafe(block.marker), {
            x: markerX,
            y,
            size: fontSize,
            font: blockFont,
            color: BLACK,
          });
        }
        page.drawText(line, {
          x: textX,
          y,
          size: fontSize,
          font: blockFont,
          color: BLACK,
        });
        y -= lineH;
      });
      y -= 3;
    }
  };

  drawSection(
    "A. Pembukaan",
    rapat.notulensi?.agendaPembahasan ||
      `Rapat dibuka pukul ${rapat.waktuMulai.replace(":", ".")} WIB oleh Ketua Prodi RPL selaku pimpinan rapat.`,
  );
  drawSection("B. Pembahasan", rapat.notulensi?.halDibahas || "-");
  drawSection(
    "C. Hasil dan Kesimpulan Rapat",
    rapat.notulensi?.keputusan || "-",
  );
  drawSection("D. Tindak Lanjut", rapat.notulensi?.tindakLanjut || "-");
  drawSection("E. Penutup", "Rapat ditutup oleh pimpinan rapat.");

  // Blok Tanda Tangan Kaprodi
  ensureSpace(130);
  y -= 14;
  const sigX = A4_WIDTH - MARGIN_X - 210;
  const rapatDate = new Date(rapat.tanggal);
  const dateLabel = Number.isNaN(rapatDate.getTime())
    ? formatShortIndonesianDate(new Date())
    : formatShortIndonesianDate(rapatDate);

  page.drawText(`Bandung, ${dateLabel}`, {
    x: sigX,
    y,
    size: fontSize,
    font: regular,
    color: BLACK,
  });
  y -= lineH;
  page.drawText("Ketua Prodi RPL,", {
    x: sigX,
    y,
    size: fontSize,
    font: regular,
    color: BLACK,
  });

  y -= 58;
  const signerName = toWinAnsiSafe(kaprodi.namaLengkap);
  const signerW = bold.widthOfTextAtSize(signerName, fontSize);
  page.drawText(signerName, {
    x: sigX,
    y,
    size: fontSize,
    font: bold,
    color: BLACK,
  });
  page.drawLine({
    start: { x: sigX, y: y - 2 },
    end: { x: sigX + signerW, y: y - 2 },
    thickness: 0.8,
    color: BLACK,
  });
  y -= lineH;
  page.drawText(`NIP ${toWinAnsiSafe(kaprodi.nip)}`, {
    x: sigX,
    y,
    size: fontSize,
    font: regular,
    color: BLACK,
  });

  // Halaman Lampiran: Daftar Peserta Rapat
  page = pdfDoc.addPage([A4_WIDTH, A4_HEIGHT]);
  y = A4_HEIGHT - 56;
  page.drawText("Lampiran: Daftar Peserta Rapat", {
    x: MARGIN_X,
    y,
    size: 11.5,
    font: bold,
    color: BLACK,
  });
  y -= 20;

  const colNoW = 36;
  const colKetW = 165;
  const colNamaW = CONTENT_WIDTH - colNoW - colKetW;
  const headerH = 24;
  const rowH = 24;

  const drawAppendixHeader = (targetPage: PDFPage, topY: number): number => {
    const bottomY = topY - headerH;
    targetPage.drawRectangle({
      x: MARGIN_X,
      y: bottomY,
      width: CONTENT_WIDTH,
      height: headerH,
      borderColor: BLACK,
      borderWidth: 0.8,
    });
    targetPage.drawLine({
      start: { x: MARGIN_X + colNoW, y: topY },
      end: { x: MARGIN_X + colNoW, y: bottomY },
      thickness: 0.8,
      color: BLACK,
    });
    targetPage.drawLine({
      start: { x: MARGIN_X + colNoW + colNamaW, y: topY },
      end: { x: MARGIN_X + colNoW + colNamaW, y: bottomY },
      thickness: 0.8,
      color: BLACK,
    });
    const textY = bottomY + 8;
    const drawCenter = (t: string, cx: number, cw: number) => {
      const w = bold.widthOfTextAtSize(t, 10);
      targetPage.drawText(t, { x: cx + (cw - w) / 2, y: textY, size: 10, font: bold, color: BLACK });
    };
    drawCenter("No", MARGIN_X, colNoW);
    drawCenter("Nama", MARGIN_X + colNoW, colNamaW);
    drawCenter("Keterangan", MARGIN_X + colNoW + colNamaW, colKetW);
    return bottomY;
  };

  y = drawAppendixHeader(page, y);

  const isMainKaprodi = (p: { dosenNip?: string; dosenRole?: string }) =>
    p.dosenNip ? p.dosenNip === kaprodi.nip : p.dosenRole === "Kaprodi";

  const kaprodiPeserta =
    rapat.peserta.find((p) => isMainKaprodi(p)) ??
    rapat.peserta.find((p) => p.dosenRole === "Kaprodi");
  const kaprodiKet = (() => {
    if (!kaprodiPeserta) return "Hadir (Pimpinan Rapat)";
    if (kaprodiPeserta.statusKehadiran === "Hadir") {
      return kaprodiPeserta.keteranganAbsen
        ? `Hadir (${kaprodiPeserta.keteranganAbsen})`
        : "Hadir (Pimpinan Rapat)";
    }
    const statusLabel = formatAttendanceStatusLabel(
      kaprodiPeserta.statusKehadiran,
    );
    return kaprodiPeserta.keteranganAbsen
      ? `${statusLabel} (${kaprodiPeserta.keteranganAbsen})`
      : statusLabel;
  })();

  const appendixRows: Array<{ no: number; nama: string; ket: string }> = [
    { no: 1, nama: kaprodi.namaLengkap, ket: kaprodiKet },
  ];
  rapat.peserta
    .filter((p) => p !== kaprodiPeserta)
    .forEach((p) => {
      const statusLabel = formatAttendanceStatusLabel(p.statusKehadiran);
      const ket = p.keteranganAbsen
        ? `${statusLabel} (${p.keteranganAbsen})`
        : statusLabel;
      appendixRows.push({
        no: appendixRows.length + 1,
        nama: p.dosenNama,
        ket,
      });
    });
  (rapat.pesertaTambahan ?? []).forEach((extra) => {
    appendixRows.push({
      no: appendixRows.length + 1,
      nama: extra.nama,
      ket: extra.jabatan ? `Hadir (${extra.jabatan})` : "Hadir",
    });
  });

  for (const row of appendixRows) {
    if (y - rowH < 64) {
      page = pdfDoc.addPage([A4_WIDTH, A4_HEIGHT]);
      y = A4_HEIGHT - 56;
      y = drawAppendixHeader(page, y);
    }
    const bottomY = y - rowH;
    page.drawRectangle({
      x: MARGIN_X,
      y: bottomY,
      width: CONTENT_WIDTH,
      height: rowH,
      borderColor: BLACK,
      borderWidth: 0.8,
    });
    page.drawLine({
      start: { x: MARGIN_X + colNoW, y },
      end: { x: MARGIN_X + colNoW, y: bottomY },
      thickness: 0.8,
      color: BLACK,
    });
    page.drawLine({
      start: { x: MARGIN_X + colNoW + colNamaW, y },
      end: { x: MARGIN_X + colNoW + colNamaW, y: bottomY },
      thickness: 0.8,
      color: BLACK,
    });

    const noStr = String(row.no);
    const noW = regular.widthOfTextAtSize(noStr, 10);
    page.drawText(noStr, {
      x: MARGIN_X + (colNoW - noW) / 2,
      y: bottomY + 8,
      size: 10,
      font: regular,
      color: BLACK,
    });
    page.drawText(toWinAnsiSafe(row.nama), {
      x: MARGIN_X + colNoW + 8,
      y: bottomY + 8,
      size: 10,
      font: regular,
      color: BLACK,
    });
    const ketSafe = toWinAnsiSafe(row.ket);
    const ketW = regular.widthOfTextAtSize(ketSafe, 10);
    page.drawText(ketSafe, {
      x: MARGIN_X + colNoW + colNamaW + Math.max(6, (colKetW - ketW) / 2),
      y: bottomY + 8,
      size: 10,
      font: regular,
      color: BLACK,
    });
    y = bottomY;
  }

  return pdfDoc.save();
}
