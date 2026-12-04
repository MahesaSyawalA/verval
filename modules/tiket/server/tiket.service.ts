import { isPrivilegedRole, type UserRole } from "@/config/roles";
import { AppError } from "@/lib/http";
import { createEventNotifikasi } from "@/modules/notifikasi/server/notifikasi.service";
import type {
  CreateBatchTiketInput,
  CreateTiketInput,
  EvaluateTiketInput,
  SubmitBuktiInput,
  VerifyBuktiItemInput,
  VerifyTiketInput,
} from "../schemas/tiket.schema";
import {
  RATING_EKSPEKTASI_META,
  type DosenOption,
  type RatingEkspektasiType,
  type StatusTiketType,
  type TicketFilterParams,
  type TicketItem,
} from "../types";
import {
  appendAttendanceBuktiToTargetT03,
  countTotalTickets,
  findAllTickets,
  findDosenOptions,
  findTicketById,
  generateNextTicketCode,
  insertTicketRecord,
  saveTicketBuktiAndStatus,
  saveTicketEvaluationRecord,
  updateTicketStatusWithHistory,
  updateTicketSuratTugasRecord,
  verifyTicketBuktiItemRecord,
} from "./tiket.repository";

/**
 * Aturan bisnis 1 (Spec Bagian 8):
 * Ditugaskan -> Dikerjakan -> Menunggu_Verifikasi -> Tercapai | Ditolak
 * Ditolak -> Menunggu_Verifikasi (revisi bukti)
 */
export const VALID_TICKET_TRANSITIONS: Record<
  StatusTiketType,
  readonly StatusTiketType[]
> = {
  Ditugaskan: ["Dikerjakan"],
  Dikerjakan: ["Menunggu_Verifikasi"],
  Menunggu_Verifikasi: ["Tercapai", "Ditolak"],
  Ditolak: ["Menunggu_Verifikasi", "Dikerjakan"],
  Tercapai: [],
};

export function canTransitionTicketStatus(
  from: StatusTiketType,
  to: StatusTiketType,
): boolean {
  return VALID_TICKET_TRANSITIONS[from]?.includes(to) ?? false;
}

export function generateTicketCode(sequenceNumber: number): string {
  return `#TGT-${String(sequenceNumber).padStart(3, "0")}`;
}

export interface TiketRepositoryDeps {
  findAll: typeof findAllTickets;
  findById: typeof findTicketById;
  findDosens: typeof findDosenOptions;
  countTickets: typeof countTotalTickets;
  insert: typeof insertTicketRecord;
  updateStatus: typeof updateTicketStatusWithHistory;
  saveBukti: typeof saveTicketBuktiAndStatus;
  saveEvaluation?: typeof saveTicketEvaluationRecord;
  appendAttendanceT03?: typeof appendAttendanceBuktiToTargetT03;
  notifyEvent?: typeof createEventNotifikasi;
  generateCode?: typeof generateNextTicketCode;
}

const defaultDeps: TiketRepositoryDeps = {
  findAll: findAllTickets,
  findById: findTicketById,
  findDosens: findDosenOptions,
  countTickets: countTotalTickets,
  insert: insertTicketRecord,
  updateStatus: updateTicketStatusWithHistory,
  saveBukti: saveTicketBuktiAndStatus,
  saveEvaluation: saveTicketEvaluationRecord,
  appendAttendanceT03: appendAttendanceBuktiToTargetT03,
  notifyEvent: createEventNotifikasi,
  generateCode: generateNextTicketCode,
};

/**
 * Menghitung rekomendasi Rating Hasil Kerja SKP berdasarkan perbandingan Realisasi vs Target:
 * - Realisasi < Target -> Di Bawah Ekspektasi (1)
 * - Realisasi === Target -> Sesuai Ekspektasi (2)
 * - Realisasi > Target -> Di Atas Ekspektasi (3)
 */
export function computeRatingEkspektasi(
  realisasi: number,
  target: number,
): RatingEkspektasiType {
  if (realisasi < target) return "Di_Bawah_Ekspektasi";
  if (realisasi > target) return "Di_Atas_Ekspektasi";
  return "Sesuai_Ekspektasi";
}

export async function listTicketsForUser(
  actor: { id: string; role: UserRole },
  filter?: TicketFilterParams,
  deps: TiketRepositoryDeps = defaultDeps,
): Promise<TicketItem[]> {
  const effectiveFilter: TicketFilterParams = {
    ...filter,
    ...(actor.role === "Dosen" ? { dosenId: actor.id } : {}),
  };

  return deps.findAll(effectiveFilter);
}

export async function listDosenOptions(
  deps: TiketRepositoryDeps = defaultDeps,
): Promise<DosenOption[]> {
  return deps.findDosens();
}

export async function getTicketDetailForUser(
  ticketId: string,
  actor: { id: string; role: UserRole },
  deps: TiketRepositoryDeps = defaultDeps,
): Promise<TicketItem> {
  const ticket = await deps.findById(ticketId);
  if (!ticket) {
    throw new AppError("NOT_FOUND", "Tiket penugasan tidak ditemukan.", 404);
  }

  if (actor.role === "Dosen" && ticket.dosenId !== actor.id) {
    throw new AppError(
      "FORBIDDEN",
      "Anda hanya dapat mengakses tiket penugasan milik Anda sendiri.",
      403,
    );
  }

  return ticket;
}

export async function createTicketAssignment(
  input: CreateTiketInput,
  aktorId: string,
  deps: TiketRepositoryDeps = defaultDeps,
): Promise<TicketItem> {
  const kodeTiket = deps.generateCode
    ? await deps.generateCode()
    : generateTicketCode((await deps.countTickets()) + 22);
  const created = await deps.insert(input, kodeTiket, aktorId);

  if (deps.notifyEvent) {
    try {
      await deps.notifyEvent({
        userId: created.dosenId,
        tipeNotifikasi: "TIKET_BARU",
        judulNotifikasi: "Penugasan target baru",
        pesan: `Tiket ${created.kodeTiket} ${created.namaTarget} telah ditugaskan kepada Anda.`,
      });
    } catch {
      // Non-fatal notification failure
    }
  }

  return created;
}

/**
 * Membagi satu Master Target ke beberapa dosen sekaligus dengan kuantitas masing-masing
 * (sesuai pola Matriks Peran Hasil SKP Prodi RPL).
 */
export async function createBatchTicketAssignments(
  input: CreateBatchTiketInput,
  aktorId: string,
  deps: TiketRepositoryDeps = defaultDeps,
): Promise<TicketItem[]> {
  const seenDosen = new Set<string>();
  for (const row of input.assignments) {
    if (seenDosen.has(row.dosenId)) {
      throw new AppError(
        "VALIDATION_ERROR",
        "Setiap dosen hanya boleh dipilih satu kali dalam satu pembagian target.",
        400,
      );
    }
    seenDosen.add(row.dosenId);
  }

  const createdList: TicketItem[] = [];
  for (const row of input.assignments) {
    const created = await createTicketAssignment(
      {
        targetId: input.targetId,
        dosenId: row.dosenId,
        kuantitasDitugaskan: row.kuantitasDitugaskan,
        tenggatWaktu: input.tenggatWaktu,
        prioritas: input.prioritas,
        isReminderActive: input.isReminderActive,
        catatanKaprodi: input.catatanKaprodi,
        fileSuratTugas: input.fileSuratTugas,
      },
      aktorId,
      deps,
    );
    createdList.push(created);
  }

  return createdList;
}

export async function transitionTicketStatus(
  ticketId: string,
  nextStatus: StatusTiketType,
  actor: { id: string; role: UserRole },
  catatanKaprodi?: string,
  deps: TiketRepositoryDeps = defaultDeps,
): Promise<TicketItem> {
  const ticket = await getTicketDetailForUser(ticketId, actor, deps);

  if (!canTransitionTicketStatus(ticket.status, nextStatus)) {
    throw new AppError(
      "CONFLICT",
      `Transisi status tiket dari "${ticket.status.replace(/_/g, " ")}" ke "${nextStatus.replace(/_/g, " ")}" tidak diizinkan.`,
      409,
    );
  }

  if (
    (nextStatus === "Tercapai" || nextStatus === "Ditolak") &&
    !isPrivilegedRole(actor.role)
  ) {
    throw new AppError(
      "FORBIDDEN",
      "Hanya Kaprodi yang dapat memverifikasi tiket penugasan.",
      403,
    );
  }

  return deps.updateStatus(ticketId, nextStatus, actor.id, catatanKaprodi);
}

export async function submitTicketBukti(
  ticketId: string,
  input: SubmitBuktiInput,
  actor: { id: string; role: UserRole },
  deps: TiketRepositoryDeps = defaultDeps,
): Promise<TicketItem> {
  const ticket = await getTicketDetailForUser(ticketId, actor, deps);

  if (actor.role === "Dosen" && ticket.dosenId !== actor.id) {
    throw new AppError(
      "FORBIDDEN",
      "Anda hanya dapat mengunggah bukti untuk tiket milik Anda sendiri.",
      403,
    );
  }

  if (ticket.status === "Tercapai") {
    throw new AppError(
      "CONFLICT",
      "Tiket yang sudah berstatus Tercapai tidak dapat diubah lagi.",
      409,
    );
  }

  let nextStatus: StatusTiketType;
  const historyToRecord: string[] = [];

  if (input.action === "draft") {
    if (ticket.status === "Ditugaskan") {
      nextStatus = "Dikerjakan";
      historyToRecord.push("Dikerjakan");
    } else if (
      ticket.status === "Dikerjakan" ||
      ticket.status === "Ditolak" ||
      ticket.status === "Menunggu_Verifikasi"
    ) {
      nextStatus = ticket.status;
    } else {
      throw new AppError(
        "CONFLICT",
        `Tidak dapat menyimpan draf saat tiket berstatus "${ticket.status.replace(/_/g, " ")}".`,
        409,
      );
    }
  } else {
    // action === "submit" -> Menunggu_Verifikasi (izinkan penambahan bukti bertahap saat masih Menunggu_Verifikasi)
    if (ticket.status === "Ditugaskan") {
      nextStatus = "Menunggu_Verifikasi";
      historyToRecord.push("Dikerjakan", "Menunggu Verifikasi");
    } else if (ticket.status === "Dikerjakan" || ticket.status === "Ditolak") {
      nextStatus = "Menunggu_Verifikasi";
      historyToRecord.push("Menunggu Verifikasi");
    } else if (ticket.status === "Menunggu_Verifikasi") {
      nextStatus = "Menunggu_Verifikasi";
      historyToRecord.push("Pembaruan Bukti");
    } else {
      throw new AppError(
        "CONFLICT",
        `Tiket berstatus "${ticket.status.replace(/_/g, " ")}" tidak dapat dikirim untuk verifikasi.`,
        409,
      );
    }
  }

  return deps.saveBukti(
    ticketId,
    input.submissions,
    nextStatus,
    actor.id,
    historyToRecord,
  );
}

export async function verifyTicketByKaprodi(
  ticketId: string,
  input: VerifyTiketInput,
  actor: { id: string; role: UserRole },
  deps: TiketRepositoryDeps = defaultDeps,
): Promise<TicketItem> {
  if (!isPrivilegedRole(actor.role)) {
    throw new AppError(
      "FORBIDDEN",
      "Hanya Kaprodi yang berhak memverifikasi tiket penugasan.",
      403,
    );
  }

  const nextStatus: StatusTiketType =
    input.decision === "approve" ? "Tercapai" : "Ditolak";

  const updated = await transitionTicketStatus(
    ticketId,
    nextStatus,
    actor,
    input.catatanKaprodi,
    deps,
  );

  if (deps.notifyEvent) {
    try {
      await deps.notifyEvent({
        userId: updated.dosenId,
        tipeNotifikasi:
          nextStatus === "Tercapai" ? "TIKET_DISETUJUI" : "TIKET_DITOLAK",
        judulNotifikasi:
          nextStatus === "Tercapai"
            ? "Bukti kinerja disetujui"
            : "Revisi bukti diperlukan",
        pesan:
          nextStatus === "Tercapai"
            ? `Tiket ${updated.kodeTiket} ${updated.namaTarget} telah disetujui Kaprodi.`
            : `Tiket ${updated.kodeTiket} ${updated.namaTarget} ditolak Kaprodi.`,
      });
    } catch {
      // Non-fatal notification failure
    }
  }

  return updated;
}

export async function recordMeetingAttendanceForTargetT03(
  dosenId: string,
  judulRapat: string,
  deps: TiketRepositoryDeps = defaultDeps,
): Promise<TicketItem | null> {
  if (!deps.appendAttendanceT03) return null;
  return deps.appendAttendanceT03(dosenId, judulRapat);
}

/**
 * Evaluasi Akhir Tahun SKP (Realisasi Kuantitas vs Target, Rating Ekspektasi, & Umpan Balik Kaprodi).
 * Hanya Kaprodi/Admin yang dapat menyimpan evaluasi akhir tahun.
 */
export async function evaluateTicketSkp(
  ticketId: string,
  input: EvaluateTiketInput,
  actor: { id: string; role: UserRole },
  deps: TiketRepositoryDeps = defaultDeps,
): Promise<TicketItem> {
  if (!isPrivilegedRole(actor.role)) {
    throw new AppError(
      "FORBIDDEN",
      "Hanya Kaprodi atau Admin yang dapat melakukan evaluasi akhir tahun SKP.",
      403,
    );
  }

  const ticket = await getTicketDetailForUser(ticketId, actor, deps);
  const ratingEkspektasi =
    input.ratingEkspektasi ??
    computeRatingEkspektasi(
      input.realisasiKuantitas,
      ticket.kuantitasDitugaskan,
    );
  const ratingMeta = RATING_EKSPEKTASI_META[ratingEkspektasi];
  const historyLabel = `Evaluasi SKP: ${input.realisasiKuantitas}/${ticket.kuantitasDitugaskan} (${ratingMeta.label})`;

  const saveFn = deps.saveEvaluation ?? saveTicketEvaluationRecord;
  const updated = await saveFn(ticketId, {
    realisasiKuantitas: input.realisasiKuantitas,
    ratingEkspektasi,
    umpanBalikKaprodi: input.umpanBalikKaprodi,
    aktorId: actor.id,
    historyLabel,
  });

  if (deps.notifyEvent) {
    try {
      await deps.notifyEvent({
        userId: updated.dosenId,
        tipeNotifikasi: "TIKET_DISETUJUI",
        judulNotifikasi: "Evaluasi SKP tersedia",
        pesan: `Evaluasi ${updated.kodeTiket} (${updated.namaTarget}): Realisasi ${input.realisasiKuantitas}/${updated.kuantitasDitugaskan} — ${ratingMeta.label}.`,
      });
    } catch {
      // Non-fatal notification failure
    }
  }

  return updated;
}

export async function updateTicketSuratTugas(
  ticketId: string,
  fileSuratTugas: string | null,
  actor: { id: string; role: UserRole },
  deps: TiketRepositoryDeps = defaultDeps,
): Promise<TicketItem> {
  if (!isPrivilegedRole(actor.role)) {
    throw new AppError(
      "FORBIDDEN",
      "Hanya Kaprodi atau Admin yang dapat mengunggah atau mengubah Surat Penugasan.",
      403,
    );
  }

  await getTicketDetailForUser(ticketId, actor, deps);
  return updateTicketSuratTugasRecord(ticketId, fileSuratTugas);
}

export async function verifyTicketBuktiItem(
  ticketId: string,
  input: VerifyBuktiItemInput,
  actor: { id: string; role: UserRole },
  deps: TiketRepositoryDeps = defaultDeps,
): Promise<TicketItem> {
  if (!isPrivilegedRole(actor.role)) {
    throw new AppError(
      "FORBIDDEN",
      "Hanya Kaprodi atau Admin yang dapat memverifikasi item bukti.",
      403,
    );
  }

  const ticket = await getTicketDetailForUser(ticketId, actor, deps);
  const hasItem = ticket.isianBukti.some(
    (b) => b.urutanSubmisi === input.urutanSubmisi,
  );
  if (!hasItem) {
    throw new AppError(
      "NOT_FOUND",
      `Bukti #${input.urutanSubmisi} tidak ditemukan pada tiket ini.`,
      404,
    );
  }

  const statusVerifikasi =
    input.decision === "approve" ? "Disetujui" : "Ditolak";
  const catatanVerifikasi =
    input.decision === "reject" ? input.catatanVerifikasi ?? null : null;
  const historyLabel =
    input.decision === "approve"
      ? `Bukti #${input.urutanSubmisi} Disetujui`
      : `Bukti #${input.urutanSubmisi} Ditolak`;

  const updated = await verifyTicketBuktiItemRecord(ticketId, {
    urutanSubmisi: input.urutanSubmisi,
    statusVerifikasi,
    catatanVerifikasi,
    aktorId: actor.id,
    historyLabel,
    kuantitasDitugaskan: ticket.kuantitasDitugaskan,
    currentTicketStatus: ticket.status,
  });

  if (deps.notifyEvent) {
    try {
      await deps.notifyEvent({
        userId: updated.dosenId,
        tipeNotifikasi:
          input.decision === "approve" ? "TIKET_DISETUJUI" : "TIKET_DITOLAK",
        judulNotifikasi:
          input.decision === "approve"
            ? `Bukti #${input.urutanSubmisi} disetujui`
            : `Revisi Bukti #${input.urutanSubmisi} diperlukan`,
        pesan:
          input.decision === "approve"
            ? `Bukti #${input.urutanSubmisi} pada tiket ${updated.kodeTiket} telah disetujui Kaprodi.`
            : `Bukti #${input.urutanSubmisi} pada tiket ${updated.kodeTiket} perlu direvisi: ${catatanVerifikasi ?? ""}`,
      });
    } catch {
      // Non-fatal notification failure
    }
  }

  return updated;
}
