import { AppError } from "@/lib/http";
import type { MasterTargetInput } from "../schemas/target.schema";
import type {
  ImportTargetsResult,
  MasterTargetItem,
  TargetFilterParams,
} from "../types";
import {
  findAllTargets,
  findTargetById,
  findTargetByKode,
  insertTarget,
  removeTargetRecord,
  updateTargetRecord,
} from "./target.repository";

export interface TargetRepositoryDeps {
  findAll: typeof findAllTargets;
  findById: typeof findTargetById;
  findByKode: typeof findTargetByKode;
  insert: typeof insertTarget;
  update: typeof updateTargetRecord;
  remove: typeof removeTargetRecord;
}

const defaultDeps: TargetRepositoryDeps = {
  findAll: findAllTargets,
  findById: findTargetById,
  findByKode: findTargetByKode,
  insert: insertTarget,
  update: updateTargetRecord,
  remove: removeTargetRecord,
};

export async function listMasterTargets(
  filter?: TargetFilterParams,
  deps: TargetRepositoryDeps = defaultDeps,
): Promise<MasterTargetItem[]> {
  return deps.findAll(filter);
}

export async function getMasterTargetById(
  id: string,
  deps: TargetRepositoryDeps = defaultDeps,
): Promise<MasterTargetItem> {
  const item = await deps.findById(id);
  if (!item) {
    throw new AppError("NOT_FOUND", "Master target tidak ditemukan.", 404);
  }
  return item;
}

export async function createMasterTarget(
  input: MasterTargetInput,
  deps: TargetRepositoryDeps = defaultDeps,
): Promise<MasterTargetItem> {
  const existing = await deps.findByKode(input.kodeTarget);
  if (existing) {
    throw new AppError(
      "CONFLICT",
      `Kode target "${input.kodeTarget}" sudah digunakan.`,
      409,
      { kodeTarget: "Kode target sudah terdaftar." },
    );
  }

  return deps.insert(input);
}

export async function updateMasterTarget(
  id: string,
  input: MasterTargetInput,
  deps: TargetRepositoryDeps = defaultDeps,
): Promise<MasterTargetItem> {
  const current = await deps.findById(id);
  if (!current) {
    throw new AppError("NOT_FOUND", "Master target tidak ditemukan.", 404);
  }

  const byKode = await deps.findByKode(input.kodeTarget);
  if (byKode && byKode.id !== id) {
    throw new AppError(
      "CONFLICT",
      `Kode target "${input.kodeTarget}" sudah digunakan oleh target lain.`,
      409,
      { kodeTarget: "Kode target sudah digunakan." },
    );
  }

  return deps.update(id, input);
}

export async function deleteMasterTarget(
  id: string,
  deps: TargetRepositoryDeps = defaultDeps,
): Promise<void> {
  const current = await deps.findById(id);
  if (!current) {
    throw new AppError("NOT_FOUND", "Master target tidak ditemukan.", 404);
  }

  if (current.kuantitasDitugaskan > 0) {
    throw new AppError(
      "CONFLICT",
      "Target yang sudah memiliki tiket penugasan tidak dapat dihapus.",
      409,
    );
  }

  await deps.remove(id);
}

/**
 * Mengimpor banyak master target sekaligus (dari file CSV/Excel Perjanjian Kinerja).
 * Kode target yang sudah terdaftar akan dilewati agar impor bersifat idempoten & aman.
 */
export async function importMasterTargetsBulk(
  items: MasterTargetInput[],
  deps: TargetRepositoryDeps = defaultDeps,
): Promise<ImportTargetsResult> {
  let createdCount = 0;
  let skippedCount = 0;
  const errors: ImportTargetsResult["errors"] = [];
  const seenKodes = new Set<string>();

  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    const normalizedKode = item.kodeTarget.trim();
    const rowNumber = i + 2; // baris 1 = header CSV

    if (seenKodes.has(normalizedKode.toUpperCase())) {
      skippedCount += 1;
      errors.push({
        row: rowNumber,
        kodeTarget: normalizedKode,
        reason: "Kode target duplikat di dalam file impor.",
      });
      continue;
    }
    seenKodes.add(normalizedKode.toUpperCase());

    const existing = await deps.findByKode(normalizedKode);
    if (existing) {
      skippedCount += 1;
      errors.push({
        row: rowNumber,
        kodeTarget: normalizedKode,
        reason: "Kode target sudah terdaftar di database.",
      });
      continue;
    }

    await deps.insert(item);
    createdCount += 1;
  }

  return {
    createdCount,
    skippedCount,
    errors,
  };
}
