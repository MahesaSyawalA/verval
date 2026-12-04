import { masterTargetSchema, type MasterTargetInput } from "./schemas/target.schema";
import {
  JENIS_HASIL_SKP_VALUES,
  KATEGORI_TARGET_VALUES,
  type JenisHasilSkpType,
  type KategoriTargetType,
} from "./types";

export interface ParsedCsvRow {
  rowNumber: number;
  rawKode: string;
  input?: MasterTargetInput;
  error?: string;
}

export const MASTER_TARGET_CSV_TEMPLATE = [
  "kode_target,kategori,jenis_hasil,nama_target,kuantitas_total,satuan,tahun,deskripsi_indikator,isian_bukti",
  'IKU-01,IKU,Utama,"Mahasiswa berprestasi di luar Program Studi",121,Mahasiswa,2026,"30% dari total 405 mahasiswa aktif meraih prestasi tingkat regional/nasional/internasional","Sertifikat Prestasi|Tautan Bukti"',
  'IKU-02,IKU,Utama,"Mahasiswa Diploma dan Sarjana yang berwirausaha",161,Mahasiswa,2026,"40% dari total 405 mahasiswa aktif menjalankan usaha aktif","Bukti Legalitas / Penjualan"',
  'IKK-01,IKK,Utama,"Jumlah donasi alumni & mitra",10000000,Rupiah,2026,"Minimal Rp10.000.000 dalam bentuk in cash dan/atau in kind per tahun anggaran","Berita Acara / Bukti Terima"',
  'IKF-01,IKF,Utama,"Pemanfaatan SPOT UPI sebagai sarana blended learning",13,Mata Kuliah,2026,"100% mata kuliah diselenggarakan secara blended learning melalui SPOT UPI","Tautan SPOT / BAP Perkuliahan"',
  'IKP-01,IKP,Tambahan,"Pengelola / editorial board jurnal prodi SEICT & TEKMULOGI",2,Issue,2026,"Jurnal terbit tepat waktu 2 issue dalam 1 tahun (Juni & Desember)","Tautan Jurnal Terbit"',
].join("\n");

function splitCsvLine(line: string, delimiter: string): string[] {
  const cells: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      cells.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

function normalizeKategori(raw: string | undefined): KategoriTargetType {
  const upper = (raw ?? "").trim().toUpperCase();
  if ((KATEGORI_TARGET_VALUES as readonly string[]).includes(upper)) {
    return upper as KategoriTargetType;
  }
  return "IKU";
}

function normalizeJenisHasil(raw: string | undefined): JenisHasilSkpType {
  const clean = (raw ?? "").trim().toLowerCase();
  if (clean === "tambahan") return "Tambahan";
  if ((JENIS_HASIL_SKP_VALUES as readonly string[]).includes(raw?.trim() ?? "")) {
    return raw!.trim() as JenisHasilSkpType;
  }
  return "Utama";
}

function parseBuktiFields(raw: string | undefined) {
  const names = (raw ?? "")
    .split("|")
    .map((s) => s.trim())
    .filter(Boolean);

  if (names.length === 0) {
    return [{ namaField: "Bukti Dukung", tipeData: "File" as const, statusIsian: "Wajib" as const }];
  }

  return names.map((namaField) => ({
    namaField,
    tipeData: /tautan|link|url/i.test(namaField)
      ? ("Tautan" as const)
      : ("File" as const),
    statusIsian: "Wajib" as const,
  }));
}

/**
 * Mengurai teks CSV (koma `,` atau titik koma `;` dari Excel Indonesia) menjadi baris MasterTargetInput tervalidasi.
 */
export function parseMasterTargetCsv(csvText: string): ParsedCsvRow[] {
  const cleanText = csvText.replace(/^\uFEFF/, "").trim();
  if (!cleanText) return [];

  const rawLines = cleanText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (rawLines.length < 2) return [];

  const headerLine = rawLines[0];
  const commaCount = (headerLine.match(/,/g) ?? []).length;
  const semiCount = (headerLine.match(/;/g) ?? []).length;
  const delimiter = semiCount > commaCount ? ";" : ",";

  const headers = splitCsvLine(headerLine, delimiter).map((h) =>
    h.toLowerCase().replace(/\s+/g, "_"),
  );

  const colIndex = (candidates: string[]) =>
    headers.findIndex((h) => candidates.includes(h));

  const idxKode = colIndex(["kode_target", "kode"]);
  const idxKategori = colIndex(["kategori", "kategori_target"]);
  const idxJenis = colIndex(["jenis_hasil", "jenis", "bagian"]);
  const idxNama = colIndex(["nama_target", "nama", "indikator"]);
  const idxKuantitas = colIndex(["kuantitas_total", "kuantitas", "target"]);
  const idxSatuan = colIndex(["satuan"]);
  const idxTahun = colIndex(["tahun", "periode"]);
  const idxDeskripsi = colIndex(["deskripsi_indikator", "deskripsi", "ukuran_keberhasilan"]);
  const idxBukti = colIndex(["isian_bukti", "format_bukti", "bukti"]);

  const results: ParsedCsvRow[] = [];

  for (let i = 1; i < rawLines.length; i += 1) {
    const cols = splitCsvLine(rawLines[i], delimiter);
    const get = (idx: number) => (idx >= 0 ? (cols[idx] ?? "").trim() : "");

    const rawKode = get(idxKode);
    const rawKuantitas = get(idxKuantitas).replace(/[^0-9]/g, "");
    const rawTahun = get(idxTahun) || String(new Date().getFullYear());

    const candidate = {
      kodeTarget: rawKode,
      kategori: normalizeKategori(get(idxKategori)),
      jenisHasil: normalizeJenisHasil(get(idxJenis)),
      namaTarget: get(idxNama),
      deskripsiIndikator: get(idxDeskripsi) || undefined,
      kuantitasTotal: rawKuantitas ? Number(rawKuantitas) : NaN,
      satuan: get(idxSatuan) || "Kegiatan",
      tahun: Number(rawTahun),
      formatBukti: parseBuktiFields(get(idxBukti)),
    };

    const parsed = masterTargetSchema.safeParse(candidate);
    if (parsed.success) {
      results.push({
        rowNumber: i + 1,
        rawKode,
        input: parsed.data,
      });
    } else {
      results.push({
        rowNumber: i + 1,
        rawKode: rawKode || `(Baris ${i + 1})`,
        error: parsed.error.issues[0]?.message ?? "Data tidak valid.",
      });
    }
  }

  return results;
}
