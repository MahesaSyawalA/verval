"use client";

import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { fetchDosenDashboardApi, fetchKaprodiDashboardApi } from "../api";
import type { DosenDashboardData, KaprodiDashboardData } from "../types";

export const KAPRODI_DASHBOARD_QUERY_KEY = ["dashboard", "kaprodi"] as const;
export const DOSEN_DASHBOARD_QUERY_KEY = ["dashboard", "dosen"] as const;

export function useKaprodiDashboard(
  initialData?: KaprodiDashboardData,
  tahun?: number,
) {
  return useQuery({
    queryKey: [...KAPRODI_DASHBOARD_QUERY_KEY, tahun ?? "all"],
    queryFn: () => fetchKaprodiDashboardApi(tahun),
    initialData: tahun === undefined ? initialData : undefined,
    placeholderData: keepPreviousData,
  });
}

export function useDosenDashboard(
  initialData?: DosenDashboardData,
  tahun?: number,
) {
  return useQuery({
    queryKey: [...DOSEN_DASHBOARD_QUERY_KEY, tahun ?? "all"],
    queryFn: () => fetchDosenDashboardApi(tahun),
    initialData: tahun === undefined ? initialData : undefined,
    placeholderData: keepPreviousData,
  });
}
