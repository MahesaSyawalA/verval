import { apiFetch } from "@/lib/http";
import { uploadStoredFile } from "@/lib/upload-client";
import type {
  SaveDaftarHadirBuktiInput,
  SubmitPresensiInput,
} from "./schemas/presensi.schema";
import type { PresensiSubmissionResult } from "./types";

export async function submitPresensiRapatApi(
  rapatId: string,
  input: SubmitPresensiInput,
): Promise<{ data: PresensiSubmissionResult }> {
  return apiFetch<{ data: PresensiSubmissionResult }>(
    `/api/rapat/${rapatId}/presensi`,
    {
      method: "POST",
      body: JSON.stringify(input),
    },
  );
}

export async function saveDaftarHadirBuktiApi(
  rapatId: string,
  input: SaveDaftarHadirBuktiInput,
): Promise<{
  data: { rapatId: string; fileDaftarHadir: string | null; updatedCount: number };
}> {
  return apiFetch(`/api/rapat/${rapatId}/presensi`, {
    method: "PUT",
    body: JSON.stringify(input),
  });
}

export async function uploadDaftarHadirFileApi(
  file: File,
): Promise<{ path: string; fileName: string; size: number }> {
  return uploadStoredFile(
    file,
    "absensi",
    "Gagal mengunggah berkas daftar hadir bertanda tangan.",
  );
}
