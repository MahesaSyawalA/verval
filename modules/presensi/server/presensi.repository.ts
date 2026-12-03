import prisma from "@/lib/db";
import { deleteStorageFile } from "@/lib/storage";
import type { SaveDaftarHadirBuktiInput } from "../schemas/presensi.schema";
import type {
  MetodePresensiType,
  PresensiSubmissionResult,
  RapatPresensiContext,
  StatusKehadiranType,
} from "../types";

export async function findRapatPresensiContext(
  rapatId: string,
): Promise<RapatPresensiContext | null> {
  const row = await prisma.rapat.findUnique({
    where: { id: rapatId },
    include: {
      peserta_rapat: {
        include: { dosen: true },
      },
    },
  });

  if (!row) return null;

  return {
    rapatId: row.id,
    judulRapat: row.judul_rapat,
    statusRapat: row.status_rapat,
    kodePresensi: row.kode_presensi,
    peserta: row.peserta_rapat.map((p) => ({
      id: p.id,
      dosenId: p.dosen_id,
      dosenNama: p.dosen.nama_lengkap,
      dosenNip: p.dosen.nip,
      dosenRole: p.dosen.role,
      statusKehadiran: p.status_kehadiran,
      waktuPresensi: p.waktu_presensi ? p.waktu_presensi.toISOString() : null,
      metodePresensi: p.metode_presensi,
      keteranganAbsen: p.keterangan_absen,
    })),
  };
}

export async function upsertPesertaPresensiRecord(params: {
  rapatId: string;
  judulRapat: string;
  dosenId: string;
  statusKehadiran: StatusKehadiranType;
  metodePresensi: MetodePresensiType;
  keteranganAbsen?: string;
}): Promise<PresensiSubmissionResult> {
  const now = new Date();

  const updated = await prisma.peserta_rapat.upsert({
    where: {
      dosen_id_rapat_id: {
        dosen_id: params.dosenId,
        rapat_id: params.rapatId,
      },
    },
    update: {
      status_kehadiran: params.statusKehadiran,
      metode_presensi: params.metodePresensi,
      waktu_presensi: now,
      keterangan_absen: params.keteranganAbsen ?? null,
    },
    create: {
      dosen_id: params.dosenId,
      rapat_id: params.rapatId,
      status_kehadiran: params.statusKehadiran,
      metode_presensi: params.metodePresensi,
      waktu_presensi: now,
      keterangan_absen: params.keteranganAbsen ?? null,
    },
    include: {
      dosen: true,
    },
  });

  return {
    rapatId: params.rapatId,
    judulRapat: params.judulRapat,
    dosenId: updated.dosen_id,
    dosenNama: updated.dosen.nama_lengkap,
    statusKehadiran: updated.status_kehadiran,
    metodePresensi: updated.metode_presensi ?? params.metodePresensi,
    waktuPresensi: (updated.waktu_presensi ?? now).toISOString(),
    keteranganAbsen: updated.keterangan_absen,
  };
}

export async function findRapatDaftarHadirMeta(rapatId: string) {
  const row = await prisma.rapat.findUnique({
    where: { id: rapatId },
    select: {
      id: true,
      judul_rapat: true,
      notulis_id: true,
      file_daftar_hadir: true,
      peserta_rapat: {
        select: { dosen_id: true, status_kehadiran: true },
      },
    },
  });
  if (!row) return null;
  return {
    rapatId: row.id,
    judulRapat: row.judul_rapat,
    notulisId: row.notulis_id,
    fileDaftarHadir: row.file_daftar_hadir,
    existingHadirDosenIds: row.peserta_rapat
      .filter((p) => p.status_kehadiran === "Hadir")
      .map((p) => p.dosen_id),
  };
}

export async function saveDaftarHadirBuktiRecord(
  rapatId: string,
  input: SaveDaftarHadirBuktiInput,
  previousFileDaftarHadir: string | null,
): Promise<{ rapatId: string; fileDaftarHadir: string | null; updatedCount: number }> {
  const now = new Date();
  const nextFile =
    input.fileDaftarHadir !== undefined
      ? input.fileDaftarHadir || null
      : previousFileDaftarHadir;

  await prisma.$transaction(async (tx) => {
    await tx.rapat.update({
      where: { id: rapatId },
      data: {
        file_daftar_hadir: nextFile,
        peserta_tambahan: input.pesertaTambahan,
      },
    });

    for (const item of input.pesertaStatuses) {
      await tx.peserta_rapat.updateMany({
        where: { rapat_id: rapatId, dosen_id: item.dosenId },
        data: {
          status_kehadiran: item.statusKehadiran,
          metode_presensi:
            item.statusKehadiran === "Belum_Hadir" ? null : "Manual",
          waktu_presensi: item.statusKehadiran === "Belum_Hadir" ? null : now,
          keterangan_absen: item.keteranganAbsen || null,
        },
      });
    }
  });

  if (
    previousFileDaftarHadir &&
    nextFile !== previousFileDaftarHadir
  ) {
    await deleteStorageFile(previousFileDaftarHadir);
  }

  return {
    rapatId,
    fileDaftarHadir: nextFile,
    updatedCount: input.pesertaStatuses.length,
  };
}
