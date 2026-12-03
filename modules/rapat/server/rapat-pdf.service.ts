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
  namaLengkap: "M. Iqbal Ardimansyah, S.T., M.Kom.",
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
  const rows: Array<{ no: number; nama: string }> = [
    { no: 1, nama: kaprodi.namaLengkap },
  ];
  rapat.peserta
    .filter((p) => p.dosenRole !== "Kaprodi")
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
