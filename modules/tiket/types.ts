import type {
  FormatBuktiItem,
  JenisHasilSkpType,
  KategoriTargetType,
} from "@/modules/target";

export const STATUS_TIKET_VALUES = [
  "Ditugaskan",
  "Dikerjakan",
  "Menunggu_Verifikasi",
  "Tercapai",
  "Ditolak",
] as const;

export type StatusTiketType = (typeof STATUS_TIKET_VALUES)[number];

export const PRIORITAS_TIKET_VALUES = ["Normal", "Tinggi"] as const;

export type PrioritasTiketType = (typeof PRIORITAS_TIKET_VALUES)[number];

export const RATING_EKSPEKTASI_VALUES = [
  "Di_Bawah_Ekspektasi",
  "Sesuai_Ekspektasi",
  "Di_Atas_Ekspektasi",
] as const;

export type RatingEkspektasiType = (typeof RATING_EKSPEKTASI_VALUES)[number];

export const PERILAKU_KERJA_ASPECTS = [
  { key: "berorientasiPelayanan", label: "Berorientasi Pelayanan" },
  { key: "akuntabel", label: "Akuntabel" },
  { key: "kompeten", label: "Kompeten" },
  { key: "harmonis", label: "Harmonis" },
  { key: "loyal", label: "Loyal" },
  { key: "adaptif", label: "Adaptif" },
  { key: "kolaboratif", label: "Kolaboratif" },
] as const;

export type PerilakuKerjaAspectKey =
  (typeof PERILAKU_KERJA_ASPECTS)[number]["key"];

export type PerilakuKerjaRatings = Record<
  PerilakuKerjaAspectKey,
  RatingEkspektasiType | null
>;

export const EMPTY_PERILAKU_KERJA_RATINGS: PerilakuKerjaRatings = {
  berorientasiPelayanan: null,
  akuntabel: null,
  kompeten: null,
  harmonis: null,
  loyal: null,
  adaptif: null,
  kolaboratif: null,
};

export const RATING_EKSPEKTASI_META: Record<
  RatingEkspektasiType,
  { label: string; score: 1 | 2 | 3; shortLabel: string }
> = {
  Di_Bawah_Ekspektasi: {
    label: "Di Bawah Ekspektasi",
    shortLabel: "Di Bawah",
    score: 1,
  },
  Sesuai_Ekspektasi: {
    label: "Sesuai Ekspektasi",
    shortLabel: "Sesuai",
    score: 2,
  },
  Di_Atas_Ekspektasi: {
    label: "Di Atas Ekspektasi",
    shortLabel: "Di Atas",
    score: 3,
  },
};

export interface DosenOption {
  id: string;
  nip: string;
  namaLengkap: string;
  email: string;
}

export const STATUS_VERIFIKASI_BUKTI_VALUES = [
  "Menunggu",
  "Disetujui",
  "Ditolak",
] as const;

export type StatusVerifikasiBuktiType =
  (typeof STATUS_VERIFIKASI_BUKTI_VALUES)[number];

export interface IsianBuktiEntry {
  id: string;
  formatBuktiId: string;
  namaField: string;
  tipeData: string;
  urutanSubmisi: number;
  nilaiIsian: string;
  statusVerifikasi?: StatusVerifikasiBuktiType;
  catatanVerifikasi?: string | null;
}

export interface RiwayatTiketEntry {
  id: string;
  statusRiwayat: string;
  createdAt: string;
  aktorId: string;
  aktorNama: string;
  aktorRole: string;
}

export interface TicketItem {
  id: string;
  kodeTiket: string;
  targetId: string;
  kodeTarget: string;
  kategoriTarget?: KategoriTargetType;
  jenisHasilTarget?: JenisHasilSkpType;
  namaTarget: string;
  satuan: string;
  tahunTarget: number;
  kuantitasTargetTotal: number;
  kuantitasDitugaskan: number;
  realisasiKuantitas?: number | null;
  ratingEkspektasi?: RatingEkspektasiType | null;
  perilakuKerjaRatings?: PerilakuKerjaRatings;
  umpanBalikKaprodi?: string | null;
  tanggalEvaluasi?: string | null;
  progresSubmisiCount: number;
  progresPersen: number;
  tenggatWaktu: string;
  prioritas: PrioritasTiketType;
  isReminderActive: boolean;
  status: StatusTiketType;
  catatanKaprodi: string | null;
  fileSuratTugas?: string | null;
  tanggalDibuat: string;
  dosenId: string;
  dosenNama: string;
  dosenNip: string;
  dosenEmail: string;
  formatBukti: FormatBuktiItem[];
  isianBukti: IsianBuktiEntry[];
  riwayatTiket: RiwayatTiketEntry[];
}

export interface TicketFilterParams {
  status?: StatusTiketType;
  dosenId?: string;
  search?: string;
}
