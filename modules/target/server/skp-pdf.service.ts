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
const MARGIN_TOP = 42;
const MARGIN_BOTTOM = 44;
const CONTENT_W = A4_LANDSCAPE_W - MARGIN_X * 2;
const BLACK = rgb(0, 0, 0);
const HEADER_BG = rgb(0.94, 0.96, 0.99);
const SECTION_BG = rgb(0.89, 0.93, 0.98);
const BORDER_COLOR = rgb(0.25, 0.25, 0.25);

export const OFFICIAL_SKP_SIGNER = {
  namaLengkap: "Mochamad Iqbal Ardimansyah, S.T., M.Kom.",
  nip: "920190219910328101",
  jabatan: "Ketua Program Studi Rekayasa Perangkat Lunak",
  unitKerja: "Kampus UPI di Cibiru",
} as const;

function toWinAnsiSafe(text: string): string {
  return (text ?? "")
    .replace(/\u2013|\u2014/g, "-")
    .replace(/\u2018|\u2019/g, "'")
    .replace(/\u201C|\u201D/g, '"')
    .replace(/\u2022|\u00B7/g, "-")
    .replace(/\u2264/g, "<=")
    .replace(/\u2265/g, ">=")
    .replace(/\u00B1/g, "+/-")
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, "");
}

function wrapLines(
  text: string,
  font: PDFFont,
  size: number,
  maxWidth: number,
): string[] {
  const safe = toWinAnsiSafe(text);
  const paragraphs = safe.split(/\r?\n/);
  const result: string[] = [];

  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) continue;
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
  }

  return result.length > 0 ? result : ["-"];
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

function drawTableRow(
  page: PDFPage,
  topY: number,
  rowHeight: number,
  colWidths: number[],
  cells: Array<{ lines: string[]; font: PDFFont; align?: "left" | "center" }>,
  fontSize: number,
  lineHeight: number,
  fillBg?: ReturnType<typeof rgb>,
) {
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
      borderWidth: 0.7,
    });

    const cell = cells[i];
    if (cell) {
      let textY = topY - 12;
      for (const line of cell.lines) {
        const textW = cell.font.widthOfTextAtSize(line, fontSize);
        const drawX =
          cell.align === "center"
            ? x + Math.max(4, (w - textW) / 2)
            : x + 6;
        page.drawText(line, {
          x: drawX,
          y: textY,
          size: fontSize,
          font: cell.font,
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
/* 1. Generator PDF Matriks Peran Hasil (A4 Landscape)                        */
/* ========================================================================== */

export async function generateMatriksPeranHasilPdf(
  rows: MatriksPeranHasilRow[],
  tahun: number,
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const regular = await pdfDoc.embedFont(StandardFonts.TimesRoman);
  const bold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);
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
    y -= logoSize + 14;
  }

  const headerLines = [
    `Matriks Peran Hasil ${tahun}`,
    "Ketua Program Studi Rekayasa Perangkat Lunak",
    "dengan",
    "Dosen Program Studi Rekayasa Perangkat Lunak",
  ];
  for (const line of headerLines) {
    const w = bold.widthOfTextAtSize(line, 12);
    page.drawText(line, {
      x: (A4_LANDSCAPE_W - w) / 2,
      y,
      size: 12,
      font: bold,
      color: BLACK,
    });
    y -= 16;
  }
  y -= 8;

  const colWidths = [185, 365, CONTENT_W - 185 - 365];
  const fontSize = 9.5;
  const lineH = 12.5;

  const drawHeader = (targetPage: PDFPage, startY: number): number =>
    drawTableRow(
      targetPage,
      startY,
      24,
      colWidths,
      [
        { lines: ["Indikator Kinerja (SKP)"], font: bold },
        {
          lines: [
            "Keterangan Indikator Target Program Studi & Ukuran Keberhasilan",
          ],
          font: bold,
        },
        { lines: ["Penanggung Jawab"], font: bold },
      ],
      9.5,
      12,
      HEADER_BG,
    );

  y = drawHeader(page, y);

  if (rows.length === 0) {
    y = drawTableRow(
      page,
      y,
      26,
      [CONTENT_W],
      [
        {
          lines: [`Belum ada data Master Target untuk tahun ${tahun}.`],
          font: regular,
          align: "center",
        },
      ],
      9.5,
      12,
    );
  } else {
    for (const row of rows) {
      const col1Lines = wrapLines(
        `[${row.kategori}] ${row.kodeTarget}\n${row.namaTarget}`,
        bold,
        fontSize,
        colWidths[0] - 12,
      );

      const ketParts = [
        row.deskripsiIndikator
          ? `Ukuran Keberhasilan:\n${row.deskripsiIndikator}`
          : `Jenis Hasil: ${row.jenisHasil}`,
        `Target Kuantitatif Prodi: ${row.kuantitasTotal.toLocaleString("id-ID")} ${row.satuan}`,
      ];
      const col2Lines = wrapLines(
        ketParts.join("\n"),
        regular,
        fontSize,
        colWidths[1] - 12,
      );

      const pjText =
        row.penanggungJawab.length > 0
          ? row.penanggungJawab
              .map(
                (pj, idx) =>
                  `${idx + 1}. ${pj.dosenNama} (${pj.kuantitasDitugaskan.toLocaleString("id-ID")} ${row.satuan})`,
              )
              .join("\n")
          : "Belum dibagi ke dosen";
      const col3Lines = wrapLines(pjText, regular, fontSize, colWidths[2] - 12);

      const maxLines = Math.max(
        col1Lines.length,
        col2Lines.length,
        col3Lines.length,
      );
      const rowH = Math.max(28, maxLines * lineH + 14);

      if (y - rowH < MARGIN_BOTTOM) {
        page = pdfDoc.addPage([A4_LANDSCAPE_W, A4_LANDSCAPE_H]);
        y = A4_LANDSCAPE_H - MARGIN_TOP;
        y = drawHeader(page, y);
      }

      y = drawTableRow(
        page,
        y,
        rowH,
        colWidths,
        [
          { lines: col1Lines, font: bold },
          { lines: col2Lines, font: regular },
          { lines: col3Lines, font: regular },
        ],
        fontSize,
        lineH,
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

export async function generateEvaluasiSkpPdf(
  data: EvaluasiSkpDosenData,
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  const regular = await pdfDoc.embedFont(StandardFonts.TimesRoman);
  const bold = await pdfDoc.embedFont(StandardFonts.TimesRomanBold);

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

  // Identitas 2 Kolom (Pegawai yang Dinilai vs Pejabat Penilai Kinerja)
  const halfW = CONTENT_W / 2;
  y = drawTableRow(
    page,
    y,
    20,
    [halfW, halfW],
    [
      { lines: ["PEGAWAI YANG DINILAI"], font: bold, align: "center" },
      { lines: ["PEJABAT PENILAI KINERJA"], font: bold, align: "center" },
    ],
    9,
    11,
    SECTION_BG,
  );

  const identityPairs: Array<[string, string]> = [
    [
      `Nama      : ${data.dosen.namaLengkap}`,
      `Nama      : ${OFFICIAL_SKP_SIGNER.namaLengkap}`,
    ],
    [`NIP       : ${data.dosen.nip}`, `NIP       : ${OFFICIAL_SKP_SIGNER.nip}`],
    [
      `Jabatan   : ${data.dosen.role}`,
      `Jabatan   : ${OFFICIAL_SKP_SIGNER.jabatan}`,
    ],
    [
      `Unit Kerja: ${OFFICIAL_SKP_SIGNER.unitKerja}`,
      `Unit Kerja: ${OFFICIAL_SKP_SIGNER.unitKerja}`,
    ],
  ];

  for (const [leftText, rightText] of identityPairs) {
    y = drawTableRow(
      page,
      y,
      18,
      [halfW, halfW],
      [
        { lines: [toWinAnsiSafe(leftText)], font: regular },
        { lines: [toWinAnsiSafe(rightText)], font: regular },
      ],
      9,
      11,
    );
  }

  y -= 10;

  const colWidths = [28, 235, 185, 185, 95, CONTENT_W - 28 - 235 - 185 - 185 - 95];
  const fontSize = 8.8;
  const lineH = 11.5;

  const drawEvalHeader = (targetPage: PDFPage, startY: number): number =>
    drawTableRow(
      targetPage,
      startY,
      26,
      colWidths,
      [
        { lines: ["NO"], font: bold, align: "center" },
        { lines: ["HASIL KERJA & TARGET"], font: bold },
        { lines: ["REALISASI BERDASARKAN", "BUKTI DUKUNG"], font: bold },
        { lines: ["UMPAN BALIK BERKELANJUTAN", "KAPRODI"], font: bold },
        { lines: ["HASIL KERJA"], font: bold, align: "center" },
        { lines: ["ANGKA"], font: bold, align: "center" },
      ],
      8.5,
      10.5,
      HEADER_BG,
    );

  y = drawEvalHeader(page, y);

  const drawGroup = (label: string, items: EvaluasiSkpTicketRow[]) => {
    if (y - 22 < MARGIN_BOTTOM) {
      page = pdfDoc.addPage([A4_LANDSCAPE_W, A4_LANDSCAPE_H]);
      y = A4_LANDSCAPE_H - MARGIN_TOP;
      y = drawEvalHeader(page, y);
    }

    y = drawTableRow(
      page,
      y,
      20,
      [CONTENT_W],
      [{ lines: [label], font: bold }],
      9,
      11,
      SECTION_BG,
    );

    if (items.length === 0) {
      y = drawTableRow(
        page,
        y,
        22,
        [CONTENT_W],
        [{ lines: ["Tidak ada penugasan pada bagian ini."], font: regular, align: "center" }],
        8.8,
        11,
      );
      return;
    }

    items.forEach((tk, idx) => {
      const targetLines = wrapLines(
        `[${tk.kategori}] ${tk.namaTarget}\nTarget: ${tk.kuantitasDitugaskan.toLocaleString("id-ID")} ${tk.satuan}${tk.deskripsiIndikator ? `\n${tk.deskripsiIndikator}` : ""}`,
        regular,
        fontSize,
        colWidths[1] - 12,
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
      const realisasiText = [
        `Realisasi: ${achieved.toLocaleString("id-ID")} / ${tk.kuantitasDitugaskan.toLocaleString("id-ID")} ${tk.satuan} (${pct}%)`,
        ...tk.buktiRingkasan.map((b) => `- ${b}`),
      ].join("\n");
      const realisasiLines = wrapLines(
        realisasiText,
        regular,
        fontSize,
        colWidths[2] - 12,
      );

      const umpanText =
        tk.umpanBalikKaprodi ||
        tk.catatanKaprodi ||
        "Belum ada catatan umpan balik.";
      const umpanLines = wrapLines(
        umpanText,
        regular,
        fontSize,
        colWidths[3] - 12,
      );

      const rating = formatRatingCell(tk.ratingEkspektasi);
      const ratingLines = wrapLines(
        rating.label,
        bold,
        8.2,
        colWidths[4] - 8,
      );

      const maxLines = Math.max(
        targetLines.length,
        realisasiLines.length,
        umpanLines.length,
        ratingLines.length,
      );
      const rowH = Math.max(26, maxLines * lineH + 12);

      if (y - rowH < MARGIN_BOTTOM) {
        page = pdfDoc.addPage([A4_LANDSCAPE_W, A4_LANDSCAPE_H]);
        y = A4_LANDSCAPE_H - MARGIN_TOP;
        y = drawEvalHeader(page, y);
      }

      y = drawTableRow(
        page,
        y,
        rowH,
        colWidths,
        [
          { lines: [String(idx + 1)], font: regular, align: "center" },
          { lines: targetLines, font: regular },
          { lines: realisasiLines, font: regular },
          { lines: umpanLines, font: regular },
          { lines: ratingLines, font: bold, align: "center" },
          { lines: [rating.score], font: bold, align: "center" },
        ],
        fontSize,
        lineH,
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

  if (y - 28 < MARGIN_BOTTOM) {
    page = pdfDoc.addPage([A4_LANDSCAPE_W, A4_LANDSCAPE_H]);
    y = A4_LANDSCAPE_H - MARGIN_TOP;
  }

  y = drawTableRow(
    page,
    y,
    24,
    [CONTENT_W - 140, 140],
    [
      { lines: [`RATING HASIL KERJA* : ${overallLabel}`], font: bold },
      {
        lines: [
          avgScore !== null ? `Rata-rata: ${avgScore.toFixed(2)}` : "Rata-rata: -",
        ],
        font: bold,
        align: "center",
      },
    ],
    9.5,
    12,
    HEADER_BG,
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
