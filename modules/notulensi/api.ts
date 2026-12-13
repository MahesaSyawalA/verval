import { apiFetch } from "@/lib/http";
import type {
  CreateTindakLanjutTiketInput,
  SaveNotulensiInput,
} from "./schemas/notulensi.schema";
import type { NotulensiItem } from "./types";

export async function saveNotulensiRapatApi(
  rapatId: string,
  input: SaveNotulensiInput,
): Promise<{ data: NotulensiItem }> {
  return apiFetch<{ data: NotulensiItem }>(`/api/rapat/${rapatId}/notulensi`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function createTindakLanjutTiketApi(
  rapatId: string,
  input: CreateTindakLanjutTiketInput,
): Promise<{ data: { id: string; kodeTiket: string } }> {
  return apiFetch<{ data: { id: string; kodeTiket: string } }>(
    `/api/rapat/${rapatId}/notulensi/tindak-lanjut`,
    {
      method: "POST",
      body: JSON.stringify(input),
    },
  );
}
