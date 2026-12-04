import { db } from "@/lib/db";
import type { PerilakuKerjaEvaluationMap } from "../perilaku-kerja";
import type {
  JenisHasilSkpType,
  KategoriTargetType,
} from "../types";
import { findEvaluasiPerilakuSkp } from "./perilaku-skp.repository";

export interface MatriksPeranHasilRow {
  kodeTarget: string;
  kategori: KategoriTargetType;
  jenisHasil: JenisHasilSkpType;
  namaTarget: string;
  deskripsiIndikator: string | null;
  targetNarasi?: string | null;
  kuantitasTotal: number;
  satuan: string;
  tahun: number;
  penanggungJawab: Array<{
    dosenNama: string;
    kuantitasDitugaskan: number;
  }>;
}

export interface EvaluasiSkpTicketRow {
  kodeTiket: string;
  kodeTarget: string;
  kategori: KategoriTargetType;
  jenisHasil: JenisHasilSkpType;
  namaTarget: string;
  deskripsiIndikator: string | null;
  targetNarasi?: string | null;
  kuantitasTargetTotal?: number;
  kuantitasDitugaskan: number;
  realisasiKuantitas: number | null;
  satuan: string;
  status: string;
  ratingEkspektasi:
    | "Di_Bawah_Ekspektasi"
    | "Sesuai_Ekspektasi"
    | "Di_Atas_Ekspektasi"
    | null;
  perilakuKerjaRatings: {
    berorientasiPelayanan: "Di_Bawah_Ekspektasi" | "Sesuai_Ekspektasi" | "Di_Atas_Ekspektasi" | null;
    akuntabel: "Di_Bawah_Ekspektasi" | "Sesuai_Ekspektasi" | "Di_Atas_Ekspektasi" | null;
    kompeten: "Di_Bawah_Ekspektasi" | "Sesuai_Ekspektasi" | "Di_Atas_Ekspektasi" | null;
    harmonis: "Di_Bawah_Ekspektasi" | "Sesuai_Ekspektasi" | "Di_Atas_Ekspektasi" | null;
    loyal: "Di_Bawah_Ekspektasi" | "Sesuai_Ekspektasi" | "Di_Atas_Ekspektasi" | null;
    adaptif: "Di_Bawah_Ekspektasi" | "Sesuai_Ekspektasi" | "Di_Atas_Ekspektasi" | null;
    kolaboratif: "Di_Bawah_Ekspektasi" | "Sesuai_Ekspektasi" | "Di_Atas_Ekspektasi" | null;
  };
  umpanBalikKaprodi: string | null;
  catatanKaprodi: string | null;
  buktiRingkasan: string[];
}

export type CapaianOrganisasiLabel = "ISTIMEWA" | "BAIK" | "BUTUH PERBAIKAN";

export interface EvaluasiSkpDosenData {
  tahun: number;
  capaianOrganisasi?: CapaianOrganisasiLabel;
  dosen: {
    id: string;
    namaLengkap: string;
    nip: string;
    pangkatGolongan?: string | null;
    jabatan?: string | null;
    role: string;
  };
  tickets: EvaluasiSkpTicketRow[];
  perilakuKerja?: PerilakuKerjaEvaluationMap | null;
}

export async function fetchMatriksPeranHasilData(
  tahun?: number,
): Promise<MatriksPeranHasilRow[]> {
  const targets = await db.master_target.findMany({
    where: tahun ? { tahun } : undefined,
    include: {
      tiket_penugasan: {
        include: {
          dosen: {
            select: { nama_lengkap: true },
          },
        },
        orderBy: {
          dosen: { nama_lengkap: "asc" },
        },
      },
    },
    orderBy: [{ kategori: "asc" }, { kode_target: "asc" }],
  });

  return targets.map((t) => ({
    kodeTarget: t.kode_target,
    kategori: t.kategori,
    jenisHasil: t.jenis_hasil,
    namaTarget: t.nama_target,
    deskripsiIndikator: t.deskripsi_indikator ?? null,
    targetNarasi: t.target_narasi ?? null,
    kuantitasTotal: t.kuantitas_total,
    satuan: t.satuan,
    tahun: t.tahun,
    penanggungJawab: t.tiket_penugasan.map((tk) => ({
      dosenNama: tk.dosen.nama_lengkap,
      kuantitasDitugaskan: tk.kuantitas_ditugaskan,
    })),
  }));
}

export async function fetchEvaluasiSkpDosenData(
  dosenId: string,
  tahun?: number,
): Promise<EvaluasiSkpDosenData | null> {
  const dosen = await db.users.findUnique({
    where: { id: dosenId },
    select: {
      id: true,
      nama_lengkap: true,
      nip: true,
      pangkat_golongan: true,
      jabatan: true,
      role: true,
    },
  });

  if (!dosen) return null;

  const tickets = await db.tiket_penugasan.findMany({
    where: {
      dosen_id: dosenId,
      ...(tahun ? { master_target: { tahun } } : {}),
    },
    include: {
      master_target: true,
      isian_bukti: {
        include: {
          format_bukti: { select: { nama_field: true } },
        },
        orderBy: { urutan_submisi: "asc" },
      },
    },
    orderBy: [
      { master_target: { jenis_hasil: "asc" } },
      { master_target: { kode_target: "asc" } },
    ],
  });

  const resolvedYear =
    tahun ?? tickets[0]?.master_target.tahun ?? new Date().getFullYear();

  // Hitung Capaian Kinerja Organisasi (Prodi RPL) berdasarkan rata-rata rating seluruh dosen di tahun tersebut
  const orgRatings = await db.tiket_penugasan.findMany({
    where: {
      master_target: { tahun: resolvedYear },
      rating_ekspektasi: { not: null },
    },
    select: { rating_ekspektasi: true },
  });
  let capaianOrganisasi: CapaianOrganisasiLabel = "BAIK";
  if (orgRatings.length > 0) {
    const totalScore = orgRatings.reduce((acc, r) => {
      if (r.rating_ekspektasi === "Di_Atas_Ekspektasi") return acc + 3;
      if (r.rating_ekspektasi === "Sesuai_Ekspektasi") return acc + 2;
      return acc + 1;
    }, 0);
    const avgOrg = totalScore / orgRatings.length;
    capaianOrganisasi =
      avgOrg >= 2.5 ? "ISTIMEWA" : avgOrg >= 1.5 ? "BAIK" : "BUTUH PERBAIKAN";
  }

  const perilakuRecord = await findEvaluasiPerilakuSkp(dosenId, resolvedYear);

  return {
    tahun: resolvedYear,
    capaianOrganisasi,
    perilakuKerja: perilakuRecord?.items ?? null,
    dosen: {
      id: dosen.id,
      namaLengkap: dosen.nama_lengkap,
      nip: dosen.nip,
      pangkatGolongan: dosen.pangkat_golongan ?? null,
      jabatan: dosen.jabatan ?? null,
      role: dosen.role,
    },
    tickets: tickets.map((tk) => {
      const buktiRingkasan = tk.isian_bukti.slice(0, 4).map((ib) => {
        const cleanedValue = /^(bukti|surat-tugas|undangan|lampiran|dokumentasi|absensi)\//.test(
          ib.nilai_isian,
        )
          ? (ib.nilai_isian.split("/").pop() ?? ib.nilai_isian).replace(
              /^\d{10,}-/,
              "",
            )
          : ib.nilai_isian;
        return `${ib.format_bukti.nama_field}: ${cleanedValue}`;
      });
      return {
        kodeTiket: tk.kode_tiket,
        kodeTarget: tk.master_target.kode_target,
        kategori: tk.master_target.kategori,
        jenisHasil: tk.master_target.jenis_hasil,
        namaTarget: tk.master_target.nama_target,
        deskripsiIndikator: tk.master_target.deskripsi_indikator ?? null,
        targetNarasi: tk.master_target.target_narasi ?? null,
        kuantitasTargetTotal: tk.master_target.kuantitas_total,
        kuantitasDitugaskan: tk.kuantitas_ditugaskan,
        realisasiKuantitas: tk.realisasi_kuantitas ?? null,
        satuan: tk.master_target.satuan,
        status: tk.status,
        ratingEkspektasi: tk.rating_ekspektasi ?? null,
        perilakuKerjaRatings: {
          berorientasiPelayanan: tk.perilaku_berorientasi_pelayanan ?? null,
          akuntabel: tk.perilaku_akuntabel ?? null,
          kompeten: tk.perilaku_kompeten ?? null,
          harmonis: tk.perilaku_harmonis ?? null,
          loyal: tk.perilaku_loyal ?? null,
          adaptif: tk.perilaku_adaptif ?? null,
          kolaboratif: tk.perilaku_kolaboratif ?? null,
        },
        umpanBalikKaprodi: tk.umpan_balik_kaprodi ?? null,
        catatanKaprodi: tk.catatan_kaprodi ?? null,
        buktiRingkasan,
      };
    }),
  };
}
