import { apiFetch } from "@/lib/http";
import { uploadStoredFile } from "@/lib/upload-client";
import type {
  EvaluasiPerilakuSkpRecord,
  SaveEvaluasiPerilakuSkpInput,
} from "@/modules/target/perilaku-kerja";
import type {
  CreateBatchTiketInput,
  CreateTiketInput,
  EvaluateTiketInput,
  SubmitBuktiInput,
  VerifyBuktiItemInput,
  VerifyTiketInput,
} from "./schemas/tiket.schema";
import type {
  DosenOption,
  TicketFilterParams,
  TicketItem,
} from "./types";

export interface TicketsListResponse {
  data: TicketItem[];
  dosenOptions: DosenOption[];
}

export async function fetchTicketsApi(
  filter?: TicketFilterParams,
): Promise<TicketsListResponse> {
  const qs = new URLSearchParams();
  if (filter?.status) qs.set("status", filter.status);
  if (filter?.dosenId) qs.set("dosenId", filter.dosenId);
  if (filter?.search) qs.set("search", filter.search);
  const query = qs.toString() ? `?${qs.toString()}` : "";

  return apiFetch<TicketsListResponse>(`/api/tiket${query}`);
}

export async function fetchTicketByIdApi(
  id: string,
): Promise<{ data: TicketItem }> {
  return apiFetch<{ data: TicketItem }>(`/api/tiket/${id}`);
}

export async function createTicketApi(
  input: CreateTiketInput,
): Promise<{ data: TicketItem }> {
  return apiFetch<{ data: TicketItem }>("/api/tiket", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function createBatchTicketsApi(
  input: CreateBatchTiketInput,
): Promise<{ data: TicketItem[]; count: number }> {
  return apiFetch<{ data: TicketItem[]; count: number }>("/api/tiket", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function submitTicketBuktiApi(
  id: string,
  input: SubmitBuktiInput,
): Promise<{ data: TicketItem }> {
  return apiFetch<{ data: TicketItem }>(`/api/tiket/${id}/bukti`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function verifyTicketApi(
  id: string,
  input: VerifyTiketInput,
): Promise<{ data: TicketItem }> {
  return apiFetch<{ data: TicketItem }>(`/api/tiket/${id}/verifikasi`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function verifyBuktiItemApi(
  id: string,
  input: VerifyBuktiItemInput,
): Promise<{ data: TicketItem }> {
  return apiFetch<{ data: TicketItem }>(`/api/tiket/${id}/bukti/verifikasi`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function evaluateTicketApi(
  id: string,
  input: EvaluateTiketInput,
): Promise<{ data: TicketItem }> {
  return apiFetch<{ data: TicketItem }>(`/api/tiket/${id}/evaluasi`, {
    method: "PUT",
    body: JSON.stringify(input),
  });
}

export async function uploadBuktiFileApi(
  file: File,
): Promise<{ path: string; fileName: string; size: number }> {
  return uploadStoredFile(file, "bukti", "Gagal mengunggah berkas bukti.");
}

export async function uploadSuratTugasFileApi(
  file: File,
): Promise<{ path: string; fileName: string; size: number }> {
  return uploadStoredFile(
    file,
    "surat-tugas",
    "Gagal mengunggah surat penugasan.",
  );
}

export async function updateTicketSuratTugasApi(
  id: string,
  fileSuratTugas: string | null,
): Promise<{ data: TicketItem }> {
  return apiFetch<{ data: TicketItem }>(`/api/tiket/${id}`, {
    method: "PATCH",
    body: JSON.stringify({ fileSuratTugas }),
  });
}

export interface EvaluasiPerilakuSkpResponse {
  data: EvaluasiPerilakuSkpRecord | null;
  hasEvaluated: boolean;
  tahun: number;
}

export async function fetchEvaluasiPerilakuSkpApi(
  dosenId: string,
  tahun?: number,
): Promise<EvaluasiPerilakuSkpResponse> {
  const qs = new URLSearchParams({ dosenId });
  if (tahun) qs.set("tahun", String(tahun));
  return apiFetch<EvaluasiPerilakuSkpResponse>(
    `/api/skp/perilaku?${qs.toString()}`,
  );
}

export async function saveEvaluasiPerilakuSkpApi(
  input: SaveEvaluasiPerilakuSkpInput,
): Promise<{ data: EvaluasiPerilakuSkpRecord; hasEvaluated: boolean }> {
  return apiFetch<{ data: EvaluasiPerilakuSkpRecord; hasEvaluated: boolean }>(
    "/api/skp/perilaku",
    {
      method: "PUT",
      body: JSON.stringify(input),
    },
  );
}
