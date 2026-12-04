"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { TARGETS_QUERY_KEY } from "@/modules/target";
import type { SaveEvaluasiPerilakuSkpInput } from "@/modules/target/perilaku-kerja";
import {
  createBatchTicketsApi,
  createTicketApi,
  evaluateTicketApi,
  fetchEvaluasiPerilakuSkpApi,
  fetchTicketByIdApi,
  fetchTicketsApi,
  saveEvaluasiPerilakuSkpApi,
  submitTicketBuktiApi,
  updateTicketSuratTugasApi,
  verifyBuktiItemApi,
  verifyTicketApi,
} from "../api";
import type {
  CreateBatchTiketInput,
  CreateTiketInput,
  EvaluateTiketInput,
  SubmitBuktiInput,
  VerifyBuktiItemInput,
  VerifyTiketInput,
} from "../schemas/tiket.schema";
import type { TicketFilterParams } from "../types";

export const TICKETS_QUERY_KEY = ["tiket-penugasan"] as const;

export function useTickets(filter?: TicketFilterParams) {
  return useQuery({
    queryKey: [...TICKETS_QUERY_KEY, filter ?? {}],
    queryFn: () => fetchTicketsApi(filter),
  });
}

export function useTicketDetail(id: string) {
  return useQuery({
    queryKey: [...TICKETS_QUERY_KEY, "detail", id],
    queryFn: async () => {
      const res = await fetchTicketByIdApi(id);
      return res.data;
    },
    enabled: Boolean(id),
  });
}

export function useCreateTicket() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateTiketInput) => createTicketApi(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: TICKETS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: TARGETS_QUERY_KEY });
    },
  });
}

export function useCreateBatchTickets() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateBatchTiketInput) => createBatchTicketsApi(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: TICKETS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: TARGETS_QUERY_KEY });
    },
  });
}

export function useSubmitBukti(ticketId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: SubmitBuktiInput) =>
      submitTicketBuktiApi(ticketId, input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: TICKETS_QUERY_KEY });
    },
  });
}

export function useVerifyTicket(ticketId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: VerifyTiketInput) => verifyTicketApi(ticketId, input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: TICKETS_QUERY_KEY });
    },
  });
}

export function useVerifyBuktiItem(ticketId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: VerifyBuktiItemInput) =>
      verifyBuktiItemApi(ticketId, input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: TICKETS_QUERY_KEY });
    },
  });
}

export function useEvaluateTicket(ticketId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: EvaluateTiketInput) =>
      evaluateTicketApi(ticketId, input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: TICKETS_QUERY_KEY });
    },
  });
}

export function useUpdateSuratTugas(ticketId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (fileSuratTugas: string | null) =>
      updateTicketSuratTugasApi(ticketId, fileSuratTugas),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: TICKETS_QUERY_KEY });
    },
  });
}

export const PERILAKU_SKP_QUERY_KEY = ["skp-perilaku"] as const;

export function useEvaluasiPerilakuSkp(dosenId: string | null, tahun?: number) {
  return useQuery({
    queryKey: [...PERILAKU_SKP_QUERY_KEY, dosenId ?? "", tahun ?? ""],
    queryFn: () => fetchEvaluasiPerilakuSkpApi(dosenId!, tahun),
    enabled: Boolean(dosenId && dosenId !== "ALL"),
  });
}

export function useSaveEvaluasiPerilakuSkp() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: SaveEvaluasiPerilakuSkpInput) =>
      saveEvaluasiPerilakuSkpApi(input),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: [
          ...PERILAKU_SKP_QUERY_KEY,
          variables.dosenId,
          variables.tahun,
        ],
      });
    },
  });
}
