import { isPrivilegedRole, type UserRole } from "@/config/roles";
import { AppError } from "@/lib/http";
import { recordMeetingAttendanceForTargetT03 } from "@/modules/tiket/server/tiket.service";
import type {
  SaveDaftarHadirBuktiInput,
  SubmitPresensiInput,
} from "../schemas/presensi.schema";
import type { PresensiSubmissionResult } from "../types";
import {
  findRapatDaftarHadirMeta,
  findRapatPresensiContext,
  saveDaftarHadirBuktiRecord,
  upsertPesertaPresensiRecord,
} from "./presensi.repository";

export interface PresensiRepositoryDeps {
  findContext: typeof findRapatPresensiContext;
  savePresensi: typeof upsertPesertaPresensiRecord;
  recordAttendanceToKinerja?: typeof recordMeetingAttendanceForTargetT03;
}

const defaultDeps: PresensiRepositoryDeps = {
  findContext: findRapatPresensiContext,
  savePresensi: upsertPesertaPresensiRecord,
  recordAttendanceToKinerja: recordMeetingAttendanceForTargetT03,
};

/**
 * Aturan bisnis 4 (Spec Bagian 8) & Integrasi Fase 15:
 * - Presensi hanya dapat diisi saat rapat berstatus Berlangsung.
 * - Metode: Kode, Scan_QR, atau Manual.
 * - Satu dosen satu presensi per rapat (menolak pengisian ganda bila sudah tercatat Hadir/Izin/Sakit).
 * - Kode presensi 6 karakter diverifikasi terhadap rapat.kode_presensi.
 * - Ketika dosen hadir, otomatis tercatat sebagai riwayat kinerja pada tiket target T-03.
 */
export async function submitPresensiRapat(
  rapatId: string,
  input: SubmitPresensiInput,
  actor: { id: string; role: UserRole },
  deps: PresensiRepositoryDeps = defaultDeps,
): Promise<PresensiSubmissionResult> {
  const ctx = await deps.findContext(rapatId);
  if (!ctx) {
    throw new AppError("NOT_FOUND", "Rapat tidak ditemukan.", 404);
  }

  if (ctx.statusRapat !== "Berlangsung") {
    throw new AppError(
      "CONFLICT",
      "Presensi hanya dapat diisi saat rapat berstatus Berlangsung.",
      409,
    );
  }

  const existing = ctx.peserta.find((p) => p.dosenId === actor.id);
  if (!existing) {
    throw new AppError(
      "FORBIDDEN",
      "Anda tidak terdaftar sebagai peserta rapat ini.",
      403,
    );
  }

  if (existing.statusKehadiran !== "Belum_Hadir") {
    throw new AppError(
      "CONFLICT",
      "Anda sudah mengisi presensi pada rapat ini.",
      409,
    );
  }

  if (input.statusKehadiran === "Hadir") {
    if (input.metodePresensi === "Manual") {
      throw new AppError(
        "BAD_REQUEST",
        "Kehadiran harus dicatat dengan Kode Presensi atau Scan QR.",
        400,
      );
    }

    const submittedCode = (input.kodePresensi ?? "").trim().toUpperCase();
    const expectedCode = ctx.kodePresensi.trim().toUpperCase();
    if (submittedCode !== expectedCode) {
      throw new AppError(
        "BAD_REQUEST",
        "Kode presensi tidak sesuai dengan kode rapat yang sedang berlangsung.",
        400,
      );
    }
  }

  const effectiveMetode =
    input.statusKehadiran === "Hadir" ? input.metodePresensi : "Manual";

  const result = await deps.savePresensi({
    rapatId: ctx.rapatId,
    judulRapat: ctx.judulRapat,
    dosenId: actor.id,
    statusKehadiran: input.statusKehadiran,
    metodePresensi: effectiveMetode,
    keteranganAbsen: input.keteranganAbsen,
  });

  if (input.statusKehadiran === "Hadir" && deps.recordAttendanceToKinerja) {
    try {
      await deps.recordAttendanceToKinerja(actor.id, ctx.judulRapat);
    } catch {
      // Non-fatal cross-module sync error
    }
  }

  return result;
}

/**
 * Mekanisme Absensi Resmi (Hasil Meeting Mitra):
 * Kaprodi, Admin, Staff Kaprodi, atau Notulis mengunggah bukti lembar Daftar Hadir
 * yang telah ditandatangani dosen, mencatat status kehadiran per peserta (+ peserta
 * tambahan di luar undangan seperti Direktur), dan menyinkronkan kehadiran dosen ke Target T-03.
 */
export async function saveDaftarHadirBukti(
  rapatId: string,
  input: SaveDaftarHadirBuktiInput,
  actor: { id: string; role: UserRole },
) {
  const meta = await findRapatDaftarHadirMeta(rapatId);
  if (!meta) {
    throw new AppError("NOT_FOUND", "Rapat tidak ditemukan.", 404);
  }

  const canManage =
    isPrivilegedRole(actor.role) || meta.notulisId === actor.id;
  if (!canManage) {
    throw new AppError(
      "FORBIDDEN",
      "Hanya Kaprodi, Admin, Staff, atau Notulis rapat yang dapat mengunggah dan merekap daftar hadir.",
      403,
    );
  }

  const saved = await saveDaftarHadirBuktiRecord(
    rapatId,
    input,
    meta.fileDaftarHadir,
  );

  // Sinkronkan dosen yang baru berstatus Hadir ke Target T-03 secara non-fatal.
  const previouslyPresent = new Set(meta.existingHadirDosenIds);
  const newlyPresentIds = input.pesertaStatuses
    .filter(
      (p) => p.statusKehadiran === "Hadir" && !previouslyPresent.has(p.dosenId),
    )
    .map((p) => p.dosenId);

  for (const dosenId of newlyPresentIds) {
    try {
      await recordMeetingAttendanceForTargetT03(dosenId, meta.judulRapat);
    } catch {
      // Non-fatal cross-module sync error
    }
  }

  return saved;
}
