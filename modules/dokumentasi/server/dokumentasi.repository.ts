import prisma from "@/lib/db";
import { deleteStorageFile } from "@/lib/storage";
import type { DokumentasiPhotoEntryInput } from "../schemas/dokumentasi.schema";
import type {
  DokumentasiPhotoItem,
  RapatDokumentasiContext,
} from "../types";

export async function findRapatDokumentasiContext(
  rapatId: string,
): Promise<RapatDokumentasiContext | null> {
  const row = await prisma.rapat.findUnique({
    where: { id: rapatId },
    include: {
      peserta_rapat: {
        select: { dosen_id: true },
      },
    },
  });

  if (!row) return null;

  return {
    rapatId: row.id,
    judulRapat: row.judul_rapat,
    notulisId: row.notulis_id,
    pesertaIds: row.peserta_rapat.map((p) => p.dosen_id),
  };
}

/**
 * Menyimpan 1 foto dokumentasi per peserta/pengunggah pada satu rapat.
 * Jika pengguna sudah pernah mengunggah sebelumnya, foto lama diganti (replace)
 * dan berkas lama dihapus dari storage agar tidak menumpuk.
 */
export async function upsertDokumentasiPhotoForUser(
  rapatId: string,
  userId: string,
  photo: DokumentasiPhotoEntryInput,
): Promise<DokumentasiPhotoItem[]> {
  const existing = await prisma.dokumentasi.findUnique({
    where: {
      rapat_id_uploaded_by: {
        rapat_id: rapatId,
        uploaded_by: userId,
      },
    },
  });

  if (existing) {
    await prisma.dokumentasi.update({
      where: { id: existing.id },
      data: {
        file_gambar: photo.fileGambar,
        caption: photo.caption ?? null,
      },
    });
    if (existing.file_gambar && existing.file_gambar !== photo.fileGambar) {
      await deleteStorageFile(existing.file_gambar);
    }
  } else {
    await prisma.dokumentasi.create({
      data: {
        rapat_id: rapatId,
        file_gambar: photo.fileGambar,
        caption: photo.caption ?? null,
        uploaded_by: userId,
      },
    });
  }

  const rows = await prisma.dokumentasi.findMany({
    where: { rapat_id: rapatId },
    include: {
      uploader: {
        select: { nama_lengkap: true },
      },
    },
    orderBy: { id: "asc" },
  });

  return rows.map((d) => ({
    id: d.id,
    rapatId: d.rapat_id,
    fileGambar: d.file_gambar,
    caption: d.caption,
    uploadedById: d.uploaded_by,
    uploadedByNama: d.uploader?.nama_lengkap ?? null,
  }));
}
