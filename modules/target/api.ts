import { apiFetch } from "@/lib/http";
import type { MasterTargetInput } from "./schemas/target.schema";
import type {
  ImportTargetsResult,
  MasterTargetItem,
  TargetFilterParams,
} from "./types";

export async function fetchTargetsApi(
  params?: TargetFilterParams,
): Promise<{ data: MasterTargetItem[] }> {
  const qs = new URLSearchParams();
  if (params?.tahun) qs.set("tahun", String(params.tahun));
  if (params?.kategori) qs.set("kategori", params.kategori);
  if (params?.jenisHasil) qs.set("jenisHasil", params.jenisHasil);
  if (params?.search) qs.set("search", params.search);
  const query = qs.toString() ? `?${qs.toString()}` : "";

  return apiFetch<{ data: MasterTargetItem[] }>(`/api/target${query}`);
}

export async function createTargetApi(
  input: MasterTargetInput,
): Promise<{ data: MasterTargetItem }> {
  return apiFetch<{ data: MasterTargetItem }>("/api/target", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function updateTargetApi(
  id: string,
  input: MasterTargetInput,
): Promise<{ data: MasterTargetItem }> {
  return apiFetch<{ data: MasterTargetItem }>(`/api/target/${id}`, {
    method: "PUT",
    body: JSON.stringify(input),
  });
}

export async function deleteTargetApi(
  id: string,
): Promise<{ success: boolean }> {
  return apiFetch<{ success: boolean }>(`/api/target/${id}`, {
    method: "DELETE",
  });
}

export async function importTargetsApi(
  items: MasterTargetInput[],
): Promise<{ data: ImportTargetsResult }> {
  return apiFetch<{ data: ImportTargetsResult }>("/api/target/import", {
    method: "POST",
    body: JSON.stringify({ items }),
  });
}
