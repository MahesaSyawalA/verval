"use client";

import { useMutation, useQueryClient } from "@tanstack/react-query";
import { RAPAT_QUERY_KEY } from "@/modules/rapat";
import { TICKETS_QUERY_KEY } from "@/modules/tiket/hooks/use-tickets";
import {
  createTindakLanjutTiketApi,
  saveNotulensiRapatApi,
} from "../api";
import type {
  CreateTindakLanjutTiketInput,
  SaveNotulensiInput,
} from "../schemas/notulensi.schema";

export function useSaveNotulensi(rapatId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: SaveNotulensiInput) =>
      saveNotulensiRapatApi(rapatId, input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: RAPAT_QUERY_KEY });
    },
  });
}

export function useCreateTindakLanjutTiket(rapatId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreateTindakLanjutTiketInput) =>
      createTindakLanjutTiketApi(rapatId, input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: TICKETS_QUERY_KEY });
      queryClient.invalidateQueries({ queryKey: RAPAT_QUERY_KEY });
    },
  });
}
