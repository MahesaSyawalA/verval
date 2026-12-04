import type { DonutSlice, TrendDataPoint } from "@/components/charts";
import type { KategoriTargetType } from "@/modules/target";
import type { RatingEkspektasiType, StatusTiketType } from "@/modules/tiket";

export interface SkpCategorySummaryItem {
  kategori: KategoriTargetType;
  totalTarget: number;
  totalTiket: number;
  tercapaiCount: number;
  capaianPersen: number;
}

export interface SkpEvaluasiSummary {
  evaluatedCount: number;
  totalCount: number;
  diAtasCount: number;
  sesuaiCount: number;
  diBawahCount: number;
}

export interface DosenRankingItem {
  dosenId: string;
  namaLengkap: string;
  inisial: string;
  keterangan: string;
  persentase: number;
}

export interface DashboardTicketSummaryRow {
  id: string;
  kodeTiket: string;
  kategoriTarget?: KategoriTargetType;
  namaTarget: string;
  kuantitasLabel: string;
  dosenNama: string;
  tenggatWaktu: string;
  status: StatusTiketType;
  ratingEkspektasi?: RatingEkspektasiType | null;
}

export interface KaprodiDashboardData {
  tahunAktif: number | null;
  availableYears: number[];
  skpCategories: SkpCategorySummaryItem[];
  skpEvaluasi: SkpEvaluasiSummary;
  stats: {
    targetTercapaiLabel: string;
    targetTercapaiDelta: string;
    capaianVsTargetPersen: number;
    capaianDelta: string;
    menungguVerifikasiCount: number;
    menungguVerifikasiDelta: string;
    dosenAktifLabel: string;
    dosenAktifDelta: string;
  };
  trend: {
    periodeLabel: string;
    capaianPersen: number;
    capaianDelta: string;
    targetPersen: number;
    tahunTarget: number;
    points: TrendDataPoint[];
  };
  statusDistribution: {
    totalTarget: number;
    slices: Array<DonutSlice & { percentage: number }>;
  };
  peringkatDosen: {
    palingProduktif: DosenRankingItem[];
    perluDipantau: DosenRankingItem[];
  };
  tiketTerbaru: DashboardTicketSummaryRow[];
  capaianProdi: {
    tahunTarget: number;
    targetPersen: number;
    realisasiPersen: number;
    subtitle: string;
  };
}

export interface DosenActionItem {
  id: string;
  judul: string;
  subjudul: string;
  badgeLabel: string;
  badgeTone: "danger" | "warning" | "primary";
  href: string;
}

export interface DosenDashboardData {
  tahunAktif: number | null;
  availableYears: number[];
  skpCategories: SkpCategorySummaryItem[];
  skpEvaluasi: SkpEvaluasiSummary;
  stats: {
    tugasSayaCount: number;
    tugasSayaDelta: string;
    targetTercapaiLabel: string;
    targetTercapaiDelta: string;
    menungguVerifikasiCount: number;
    menungguVerifikasiDelta: string;
    rapatDihadiriPersen: number;
    rapatDihadiriDelta: string;
  };
  trend: {
    periodeLabel: string;
    capaianPersen: number;
    capaianDelta: string;
    targetPersen: number;
    tahunTarget: number;
    points: TrendDataPoint[];
  };
  statusDistribution: {
    totalTugas: number;
    slices: Array<DonutSlice & { percentage: number }>;
  };
  perluTindakan: DosenActionItem[];
  tugasSaya: DashboardTicketSummaryRow[];
  capaianSaya: {
    tahunTarget: number;
    targetProdiPersen: number;
    realisasiPersen: number;
    subtitle: string;
  };
}
