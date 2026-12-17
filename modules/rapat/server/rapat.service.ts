import { randomInt } from "node:crypto";
import { isPrivilegedRole, type UserRole } from "@/config/roles";
import { AppError } from "@/lib/http";
import {
  isPastMeetingDate,
  type CreateAgendaRapatInput,
} from "../schemas/rapat.schema";
import type {
  RapatFilterParams,
  RapatItem,
  RapatUserOption,
  StatusRapatType,
} from "../types";
import {
  findAllRapat,
  findKaprodiUserId,
  findRapatById,
  findRapatUserOptions,
  insertRapatRecord,
  updateRapatRecord,
  updateRapatStatusRecord,
} from "./rapat.repository";

/**
 * Menghasilkan 6 karakter kode presensi sesuai aturan bisnis 4 (Spec Bagian 8).
 */
export function generateKodePresensi(seedNumber?: number): string {
  if (typeof seedNumber === "number" && Number.isFinite(seedNumber)) {
    return String((Math.abs(Math.trunc(seedNumber)) % 900000) + 100000);
  }
  return String(randomInt(100000, 1000000));
}

/**
 * Kode presensi hanya boleh dilihat Kaprodi, Admin, dan notulis rapat itu
 * (yang menampilkannya di ruang rapat). Peserta lain harus memperolehnya di ruang rapat.
 */
export function redactKodePresensi(
  rapat: RapatItem,
  actor: { id: string; role: UserRole },
): RapatItem {
  const canSeeCode =
    isPrivilegedRole(actor.role) ||
    rapat.notulisId === actor.id;
  return canSeeCode ? rapat : { ...rapat, kodePresensi: "" };
}

/**
 * Mencegah IDOR pada data rapat & PDF-nya:
 * Kaprodi/Admin/Staff dapat mengakses semua rapat; Dosen hanya rapat yang ia ikuti
 * sebagai peserta atau notulis (konsisten dengan lib/storage-access.ts).
 */
export function canAccessRapat(
  rapat: RapatItem,
  actor: { id: string; role: UserRole },
): boolean {
  if (isPrivilegedRole(actor.role)) return true;
  if (rapat.notulisId === actor.id) return true;
  return (rapat.peserta ?? []).some((p) => p.dosenId === actor.id);
}

export interface RapatRepositoryDeps {
  findAll: typeof findAllRapat;
  findById: typeof findRapatById;
  findUserOptions: typeof findRapatUserOptions;
  findKaprodiId?: typeof findKaprodiUserId;
  insert: typeof insertRapatRecord;
  updateStatus: typeof updateRapatStatusRecord;
  updateRecord?: typeof updateRapatRecord;
}

const defaultDeps: RapatRepositoryDeps = {
  findAll: findAllRapat,
  findById: findRapatById,
  findUserOptions: findRapatUserOptions,
  findKaprodiId: findKaprodiUserId,
  insert: insertRapatRecord,
  updateStatus: updateRapatStatusRecord,
  updateRecord: updateRapatRecord,
};

/**
 * Memastikan Kaprodi (sebagai pimpinan/pembuat rapat) selalu termasuk dalam daftar peserta
 * agar kehadirannya ikut tercatat di halaman Daftar Hadir & Rekap Kehadiran.
 */
async function withKaprodiAsParticipant(
  input: CreateAgendaRapatInput,
  actor: { id: string; role: UserRole },
  deps: RapatRepositoryDeps,
): Promise<CreateAgendaRapatInput> {
  const kaprodiId =
    actor.role === "Kaprodi"
      ? actor.id
      : deps.findKaprodiId
        ? await deps.findKaprodiId()
        : null;

  if (!kaprodiId || input.pesertaIds.includes(kaprodiId)) {
    return input;
  }

  return {
    ...input,
    pesertaIds: [kaprodiId, ...input.pesertaIds],
  };
}

export async function listRapatForUser(
  actor: { id: string; role: UserRole },
  filter?: RapatFilterParams,
  deps: RapatRepositoryDeps = defaultDeps,
): Promise<RapatItem[]> {
  const items = await deps.findAll(filter);
  return items
    .filter((item) => canAccessRapat(item, actor))
    .map((item) => redactKodePresensi(item, actor));
}

export async function listRapatUserOptions(
  deps: RapatRepositoryDeps = defaultDeps,
): Promise<RapatUserOption[]> {
  return deps.findUserOptions();
}

export async function getRapatDetail(
  rapatId: string,
  deps: RapatRepositoryDeps = defaultDeps,
): Promise<RapatItem> {
  const rapat = await deps.findById(rapatId);
  if (!rapat) {
    throw new AppError("NOT_FOUND", "Agenda rapat tidak ditemukan.", 404);
  }
  return rapat;
}

export async function getRapatDetailForUser(
  rapatId: string,
  actor: { id: string; role: UserRole },
  deps: RapatRepositoryDeps = defaultDeps,
): Promise<RapatItem> {
  const rapat = await getRapatDetail(rapatId, deps);
  if (!canAccessRapat(rapat, actor)) {
    throw new AppError(
      "FORBIDDEN",
      "Anda tidak memiliki hak untuk mengakses detail rapat ini.",
      403,
    );
  }
  return redactKodePresensi(rapat, actor);
}

export async function createAgendaRapat(
  input: CreateAgendaRapatInput,
  actor: { id: string; role: UserRole },
  deps: RapatRepositoryDeps = defaultDeps,
): Promise<RapatItem> {
  if (!isPrivilegedRole(actor.role)) {
    throw new AppError(
      "FORBIDDEN",
      "Hanya Kaprodi atau Admin yang dapat membuat agenda rapat.",
      403,
    );
  }

  const kodePresensi = generateKodePresensi();
  const slug = input.judulRapat
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  const generatedFileUndangan =
    input.metodeUndangan === "Generate_Otomatis"
      ? `undangan/undangan-${slug || "rapat"}.pdf`
      : (input.fileUndangan ?? null);

  const enrichedInput = await withKaprodiAsParticipant(input, actor, deps);
  const normalizedInput: CreateAgendaRapatInput = isPastMeetingDate(
    enrichedInput.tanggal,
  )
    ? { ...enrichedInput, isReminderActive: false }
    : enrichedInput;
  return deps.insert(normalizedInput, kodePresensi, generatedFileUndangan);
}

export async function changeRapatStatus(
  rapatId: string,
  statusRapat: StatusRapatType,
  actor: { id: string; role: UserRole },
  deps: RapatRepositoryDeps = defaultDeps,
): Promise<RapatItem> {
  if (!isPrivilegedRole(actor.role)) {
    throw new AppError(
      "FORBIDDEN",
      "Hanya Kaprodi atau Admin yang dapat mengubah status rapat.",
      403,
    );
  }

  await getRapatDetail(rapatId, deps);
  return deps.updateStatus(rapatId, statusRapat);
}

export async function updateAgendaRapat(
  rapatId: string,
  input: CreateAgendaRapatInput,
  actor: { id: string; role: UserRole },
  deps: RapatRepositoryDeps = defaultDeps,
): Promise<RapatItem> {
  if (!isPrivilegedRole(actor.role)) {
    throw new AppError(
      "FORBIDDEN",
      "Hanya Kaprodi atau Admin yang dapat mengubah agenda dan undangan rapat.",
      403,
    );
  }

  await getRapatDetail(rapatId, deps);

  const slug = input.judulRapat
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  const generatedFileUndangan =
    input.metodeUndangan === "Generate_Otomatis"
      ? `undangan/undangan-${slug || "rapat"}.pdf`
      : (input.fileUndangan ?? null);

  const enrichedInput = await withKaprodiAsParticipant(input, actor, deps);
  const updateFn = deps.updateRecord ?? updateRapatRecord;
  return updateFn(rapatId, enrichedInput, generatedFileUndangan);
}
