import { isPrivilegedRole, type UserRole } from "@/config/roles";
import { AppError } from "@/lib/http";
import type { SaveDokumentasiInput } from "../schemas/dokumentasi.schema";
import type { DokumentasiPhotoItem } from "../types";
import {
  findRapatDokumentasiContext,
  upsertDokumentasiPhotoForUser,
} from "./dokumentasi.repository";

export interface DokumentasiRepositoryDeps {
  findContext: typeof findRapatDokumentasiContext;
  upsertUserPhoto: typeof upsertDokumentasiPhotoForUser;
}

const defaultDeps: DokumentasiRepositoryDeps = {
  findContext: findRapatDokumentasiContext,
  upsertUserPhoto: upsertDokumentasiPhotoForUser,
};

/**
 * Menyimpan 1 foto dokumentasi rapat per pengguna sebagai elemen G (Gambar) dari paket UANG.
 * Jika pengguna sudah pernah mengunggah sebelumnya, foto lama akan diganti (replace).
 * Diizinkan bagi Kaprodi, Admin, Staff Kaprodi, Notulis rapat, atau peserta rapat.
 */
export async function saveDokumentasiRapat(
  rapatId: string,
  input: SaveDokumentasiInput,
  actor: { id: string; role: UserRole },
  deps: DokumentasiRepositoryDeps = defaultDeps,
): Promise<DokumentasiPhotoItem[]> {
  const ctx = await deps.findContext(rapatId);
  if (!ctx) {
    throw new AppError("NOT_FOUND", "Rapat tidak ditemukan.", 404);
  }

  const isPrivileged = isPrivilegedRole(actor.role);
  const isParticipantOrNotulis =
    ctx.notulisId === actor.id || ctx.pesertaIds.includes(actor.id);

  if (!isPrivileged && !isParticipantOrNotulis) {
    throw new AppError(
      "FORBIDDEN",
      "Hanya notulis, peserta rapat, atau Kaprodi/Admin yang dapat mengunggah foto dokumentasi rapat ini.",
      403,
    );
  }

  const singlePhoto = input.photos[0];
  if (!singlePhoto) {
    throw new AppError(
      "BAD_REQUEST",
      "Minimal 1 foto dokumentasi harus dipilih.",
      400,
    );
  }

  return deps.upsertUserPhoto(rapatId, actor.id, singlePhoto);
}
