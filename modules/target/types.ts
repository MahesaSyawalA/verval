export const KATEGORI_TARGET_VALUES = ["IKU", "IKK", "IKF", "IKP"] as const;

export type KategoriTargetType = (typeof KATEGORI_TARGET_VALUES)[number];

export const KATEGORI_TARGET_META: Record<
  KategoriTargetType,
  { label: string; fullName: string; source: string }
> = {
  IKU: {
    label: "IKU",
    fullName: "Indikator Kinerja Utama",
    source: "Kementerian",
  },
  IKK: {
    label: "IKK",
    fullName: "Indikator Kinerja Khusus",
    source: "Universitas",
  },
  IKF: {
    label: "IKF",
    fullName: "Indikator Kinerja Fakultas",
    source: "Kampus Cibiru / Fakultas",
  },
  IKP: {
    label: "IKP",
    fullName: "Indikator Kinerja Prodi",
    source: "Program Studi RPL",
  },
};

export const JENIS_HASIL_SKP_VALUES = ["Utama", "Tambahan"] as const;

export type JenisHasilSkpType = (typeof JENIS_HASIL_SKP_VALUES)[number];

export const TIPE_DATA_BUKTI_VALUES = [
  "Teks",
  "Angka",
  "Tanggal",
  "Tautan",
  "File",
] as const;

export type TipeDataBuktiType = (typeof TIPE_DATA_BUKTI_VALUES)[number];

export const STATUS_ISIAN_BUKTI_VALUES = ["Wajib", "Opsional"] as const;

export type StatusIsianBuktiType = (typeof STATUS_ISIAN_BUKTI_VALUES)[number];

export interface FormatBuktiItem {
  id: string;
  namaField: string;
  tipeData: TipeDataBuktiType;
  statusIsian: StatusIsianBuktiType;
}

export interface MasterTargetItem {
  id: string;
  kodeTarget: string;
  kategori: KategoriTargetType;
  jenisHasil: JenisHasilSkpType;
  namaTarget: string;
  deskripsiIndikator: string | null;
  targetNarasi?: string | null;
  kuantitasTotal: number;
  kuantitasDitugaskan: number;
  satuan: string;
  tahun: number;
  formatBukti: FormatBuktiItem[];
}

export interface TargetFilterParams {
  tahun?: number;
  kategori?: KategoriTargetType;
  jenisHasil?: JenisHasilSkpType;
  search?: string;
}

export interface ImportTargetsResult {
  createdCount: number;
  skippedCount: number;
  errors: Array<{
    row: number;
    kodeTarget: string;
    reason: string;
  }>;
}
