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
  "kode_target,kategori,jenis_hasil,nama_target,target_narasi,kuantitas_total,satuan,tahun,deskripsi_indikator,isian_bukti",
  'IKU-01,IKU,Utama,"Persentase mahasiswa Diploma dan Sarjana berprestasi di luar Program Studi","30% dari total mahasiswa aktif (405 mahasiswa)",121,Mahasiswa,2026,"Persentase mahasiswa aktif Diploma dan Sarjana yang meraih prestasi di tingkat regional, nasional, atau internasional di luar Program Studi dalam satu tahun akademik.","Sertifikat Prestasi|Tautan Bukti"',
  'IKU-02,IKU,Utama,"Persentase mahasiswa Diploma dan Sarjana yang berwirausaha","40% dari total mahasiswa aktif (405 mahasiswa)",161,Mahasiswa,2026,"Persentase mahasiswa aktif Diploma dan Sarjana yang menjalankan kegiatan wirausaha aktif dalam satu tahun akademik.","Bukti Legalitas / Penjualan"',
  'IKK-01,IKK,Utama,"Jumlah donasi alumni & mitra","Minimal Rp10.000.000 dalam bentuk in cash dan/atau in kind",10000000,Rupiah,2026,"Jumlah dana dan/atau kontribusi dari alumni dan mitra dalam satu tahun anggaran.","Berita Acara / Bukti Terima"',
  'IKF-01,IKF,Utama,"Pemanfaatan SPOT UPI sebagai sarana blended learning","100% mata kuliah menggunakan SPOT UPI",13,Mata Kuliah,2026,"Mata kuliah diselenggarakan secara blended learning melalui SPOT UPI dengan 16 pertemuan.","Tautan SPOT / BAP Perkuliahan"',
  'IKP-01,IKP,Tambahan,"Pengelola / editorial board jurnal prodi SEICT & TEKMULOGI","Terbit tepat waktu 2 issue dalam 1 tahun",2,Issue,2026,"Pengelolaan jurnal ilmiah SEICT dan TEKMULOGI terbit tepat waktu periode Juni dan Desember.","Tautan Jurnal Terbit"',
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

function normalizeKategori(raw: string | undefined): KategoriTargetType | null {
  const upper = (raw ?? "").trim().toUpperCase();
  if (!upper) return "IKU";
  if ((KATEGORI_TARGET_VALUES as readonly string[]).includes(upper)) {
    return upper as KategoriTargetType;
  }
  return null;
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
  const idxTargetNarasi = colIndex(["target_narasi", "target_persen", "target_keterangan"]);
  const idxKuantitas = colIndex(["kuantitas_total", "kuantitas", "target"]);
  const idxSatuan = colIndex(["satuan"]);
  const idxTahun = colIndex(["tahun", "periode"]);
  const idxDeskripsi = colIndex(["deskripsi_indikator", "deskripsi", "ukuran_keberhasilan"]);
  const idxBukti = colIndex(["isian_bukti", "format_bukti", "bukti"]);

  const results: ParsedCsvRow[] = [];
  const seenCodes = new Set<string>();

  for (let i = 1; i < rawLines.length; i += 1) {
    const cols = splitCsvLine(rawLines[i], delimiter);
    const get = (idx: number) => (idx >= 0 ? (cols[idx] ?? "").trim() : "");

    const rawKode = get(idxKode);
    const normalizedCode = rawKode.toUpperCase();
    const rawKategori = get(idxKategori);
    const kategori = normalizeKategori(rawKategori);
    const rawKuantitasStr = get(idxKuantitas);
    const rawTahun = get(idxTahun) || String(new Date().getFullYear());

    // DEF-26: Deteksi duplikasi kode target dalam satu file CSV
    if (normalizedCode && seenCodes.has(normalizedCode)) {
      results.push({
        rowNumber: i + 1,
        rawKode,
        error: `Kode target "${rawKode}" duplikat di dalam berkas CSV.`,
      });
      continue;
    }

    // DEF-25: Tolak kategori tak dikenal (mis. 'XYZ') dan kuantitas desimal/negatif (1.5, -3, 10,5)
    if (!kategori) {
      results.push({
        rowNumber: i + 1,
        rawKode: rawKode || `(Baris ${i + 1})`,
        error: `Kategori "${rawKategori}" tidak valid (gunakan IKU, IKK, IKF, atau IKP).`,
      });
      continue;
    }

    if (!/^\d+$/.test(rawKuantitasStr) || Number(rawKuantitasStr) < 1) {
      results.push({
        rowNumber: i + 1,
        rawKode: rawKode || `(Baris ${i + 1})`,
        error: `Kuantitas "${rawKuantitasStr || "-"}" harus berupa bilangan bulat positif (>= 1).`,
      });
      continue;
    }

    // DEF-26: Validasi tahun ramah pengguna (hindari pesan mentah Zod NaN)
    if (!/^\d{4}$/.test(rawTahun)) {
      results.push({
        rowNumber: i + 1,
        rawKode: rawKode || `(Baris ${i + 1})`,
        error: `Tahun "${rawTahun}" harus berupa angka 4 digit (contoh: 2026).`,
      });
      continue;
    }

    const candidate = {
      kodeTarget: rawKode,
      kategori,
      jenisHasil: normalizeJenisHasil(get(idxJenis)),
      namaTarget: get(idxNama),
      deskripsiIndikator: get(idxDeskripsi) || undefined,
      targetNarasi: get(idxTargetNarasi) || undefined,
      kuantitasTotal: Number(rawKuantitasStr),
      satuan: get(idxSatuan) || "Kegiatan",
      tahun: Number(rawTahun),
      formatBukti: parseBuktiFields(get(idxBukti)),
    };

    const parsed = masterTargetSchema.safeParse(candidate);
    if (parsed.success) {
      if (normalizedCode) seenCodes.add(normalizedCode);
      results.push({
        rowNumber: i + 1,
        rawKode,
        input: parsed.data,
      });
    } else {
      const rawMsg = parsed.error.issues[0]?.message ?? "Data tidak valid.";
      const friendlyMsg = /received NaN|expected number/i.test(rawMsg)
        ? "Nilai numerik tidak valid. Periksa kolom kuantitas dan tahun."
        : rawMsg;
      results.push({
        rowNumber: i + 1,
        rawKode: rawKode || `(Baris ${i + 1})`,
        error: friendlyMsg,
      });
    }
  }

  return results;
}
