import { describe, expect, it } from "vitest";
import { AppError } from "@/lib/http";
import {
  createBatchTiketSchema,
  createTiketSchema,
  type TicketItem,
} from "@/modules/tiket";
import {
  canTransitionTicketStatus,
  computeRatingEkspektasi,
  createBatchTicketAssignments,
  createTicketAssignment,
  evaluateTicketSkp,
  transitionTicketStatus,
  type TiketRepositoryDeps,
} from "@/modules/tiket/server/tiket.service";

function createInMemoryTicketDeps(
  initial: TicketItem[] = [],
): TiketRepositoryDeps {
  const store = [...initial];

  return {
    findAll: async (filter) =>
      store.filter((t) => {
        if (filter?.status && t.status !== filter.status) return false;
        if (filter?.dosenId && t.dosenId !== filter.dosenId) return false;
        return true;
      }),
    findById: async (id) => store.find((t) => t.id === id) ?? null,
    findDosens: async () => [],
    countTickets: async () => store.length,
    insert: async (input, kodeTiket, aktorId) => {
      const created: TicketItem = {
        id: `ticket-${store.length + 1}`,
        kodeTiket,
        targetId: input.targetId,
        kodeTarget: "T-01",
        namaTarget: "Publikasi artikel jurnal",
        satuan: "Artikel",
        tahunTarget: 2026,
        kuantitasTargetTotal: 5,
        kuantitasDitugaskan: input.kuantitasDitugaskan,
        progresSubmisiCount: 0,
        progresPersen: 0,
        tenggatWaktu: input.tenggatWaktu,
        prioritas: input.prioritas,
        isReminderActive: input.isReminderActive,
        status: "Ditugaskan",
        catatanKaprodi: input.catatanKaprodi ?? null,
        tanggalDibuat: new Date().toISOString(),
        dosenId: input.dosenId,
        dosenNama: "Indira Syawanodya",
        dosenNip: "199008212018032001",
        dosenEmail: "indira@upi.edu",
        formatBukti: [],
        isianBukti: [],
        riwayatTiket: [
          {
            id: "rt-1",
            statusRiwayat: "Ditugaskan",
            createdAt: new Date().toISOString(),
            aktorId,
            aktorNama: "Dr. Iqbal Al-Farisi",
            aktorRole: "Kaprodi",
          },
        ],
      };
      store.push(created);
      return created;
    },
    updateStatus: async (ticketId, nextStatus, aktorId, catatanKaprodi) => {
      const idx = store.findIndex((t) => t.id === ticketId);
      const current = store[idx];
      const updated: TicketItem = {
        ...current,
        status: nextStatus,
        catatanKaprodi:
          catatanKaprodi !== undefined
            ? catatanKaprodi
            : current.catatanKaprodi,
        riwayatTiket: [
          ...current.riwayatTiket,
          {
            id: `rt-${current.riwayatTiket.length + 1}`,
            statusRiwayat: nextStatus.replace(/_/g, " "),
            createdAt: new Date().toISOString(),
            aktorId,
            aktorNama: "Aktor",
            aktorRole: "Kaprodi",
          },
        ],
      };
      store[idx] = updated;
      return updated;
    },
    saveBukti: async () => store[0],
    saveEvaluation: async (ticketId, params) => {
      const idx = store.findIndex((t) => t.id === ticketId);
      const current = store[idx];
      const updated: TicketItem = {
        ...current,
        realisasiKuantitas: params.realisasiKuantitas,
        ratingEkspektasi: params.ratingEkspektasi,
        perilakuKerjaRatings: params.perilakuKerjaRatings,
        umpanBalikKaprodi: params.umpanBalikKaprodi,
        tanggalEvaluasi: new Date().toISOString(),
        progresSubmisiCount: params.realisasiKuantitas,
        riwayatTiket: [
          ...current.riwayatTiket,
          {
            id: `rt-${current.riwayatTiket.length + 1}`,
            statusRiwayat: params.historyLabel,
            createdAt: new Date().toISOString(),
            aktorId: params.aktorId,
            aktorNama: "Kaprodi",
            aktorRole: "Kaprodi",
          },
        ],
      };
      store[idx] = updated;
      return updated;
    },
  };
}

describe("Tiket Penugasan & Status State Machine (Phase 04)", () => {
  it("validates allowed transitions strictly (Ditugaskan -> Dikerjakan -> Menunggu_Verifikasi -> Tercapai/Ditolak)", () => {
    expect(canTransitionTicketStatus("Ditugaskan", "Dikerjakan")).toBe(true);
    expect(canTransitionTicketStatus("Ditugaskan", "Tercapai")).toBe(false);
    expect(canTransitionTicketStatus("Dikerjakan", "Menunggu_Verifikasi")).toBe(
      true,
    );
    expect(canTransitionTicketStatus("Menunggu_Verifikasi", "Tercapai")).toBe(
      true,
    );
    expect(canTransitionTicketStatus("Menunggu_Verifikasi", "Ditolak")).toBe(
      true,
    );
    expect(canTransitionTicketStatus("Ditolak", "Menunggu_Verifikasi")).toBe(
      true,
    );
    expect(canTransitionTicketStatus("Tercapai", "Dikerjakan")).toBe(false);
  });

  it("creates ticket with initial status Ditugaskan and writes initial riwayat_tiket", async () => {
    const deps = createInMemoryTicketDeps();
    const parsed = createTiketSchema.parse({
      targetId: "target-1",
      dosenId: "dosen-1",
      kuantitasDitugaskan: 3,
      tenggatWaktu: "2026-11-30",
      prioritas: "Normal",
      isReminderActive: true,
    });

    const ticket = await createTicketAssignment(parsed, "kaprodi-1", deps);
    expect(ticket.status).toBe("Ditugaskan");
    expect(ticket.riwayatTiket).toHaveLength(1);
    expect(ticket.riwayatTiket[0].statusRiwayat).toBe("Ditugaskan");
  });

  it("records riwayat_tiket on valid transitions and rejects invalid transitions with 409 CONFLICT", async () => {
    const deps = createInMemoryTicketDeps();
    const ticket = await createTicketAssignment(
      {
        targetId: "target-1",
        dosenId: "dosen-1",
        kuantitasDitugaskan: 3,
        tenggatWaktu: "2026-11-30",
        prioritas: "Normal",
        isReminderActive: true,
      },
      "kaprodi-1",
      deps,
    );

    const step1 = await transitionTicketStatus(
      ticket.id,
      "Dikerjakan",
      { id: "dosen-1", role: "Dosen" },
      undefined,
      deps,
    );
    expect(step1.status).toBe("Dikerjakan");
    expect(step1.riwayatTiket).toHaveLength(2);

    await expect(
      transitionTicketStatus(
        ticket.id,
        "Tercapai",
        { id: "kaprodi-1", role: "Kaprodi" },
        undefined,
        deps,
      ),
    ).rejects.toMatchObject({
      code: "CONFLICT",
      status: 409,
    });

    const step2 = await transitionTicketStatus(
      ticket.id,
      "Menunggu_Verifikasi",
      { id: "dosen-1", role: "Dosen" },
      undefined,
      deps,
    );
    expect(step2.status).toBe("Menunggu_Verifikasi");

    // Dosen cannot verify their own ticket (403 FORBIDDEN)
    await expect(
      transitionTicketStatus(
        ticket.id,
        "Tercapai",
        { id: "dosen-1", role: "Dosen" },
        undefined,
        deps,
      ),
    ).rejects.toBeInstanceOf(AppError);
  });

  it("creates batch multi-dosen assignments with manual quantities (e.g. 15 & 81) and rejects duplicate dosenId", async () => {
    const deps = createInMemoryTicketDeps();
    const parsed = createBatchTiketSchema.parse({
      targetId: "target-iku-01",
      assignments: [
        { dosenId: "dosen-hendri", kuantitasDitugaskan: 15 },
        { dosenId: "dosen-radit", kuantitasDitugaskan: 81 },
      ],
      tenggatWaktu: "2026-12-31",
      prioritas: "Tinggi",
      isReminderActive: true,
      catatanKaprodi: "Pembagian Matriks Peran Hasil 2026",
    });

    const created = await createBatchTicketAssignments(
      parsed,
      "kaprodi-1",
      deps,
    );
    expect(created).toHaveLength(2);
    expect(created[0].kuantitasDitugaskan).toBe(15);
    expect(created[1].kuantitasDitugaskan).toBe(81);
    expect(created[0].kodeTiket).not.toBe(created[1].kodeTiket);

    await expect(
      createBatchTicketAssignments(
        {
          ...parsed,
          assignments: [
            { dosenId: "dosen-hendri", kuantitasDitugaskan: 10 },
            { dosenId: "dosen-hendri", kuantitasDitugaskan: 5 },
          ],
        },
        "kaprodi-1",
        deps,
      ),
    ).rejects.toMatchObject({
      code: "VALIDATION_ERROR",
      status: 400,
    });
  });

  it("evaluates SKP end-of-year achievement (12/15 -> Di Bawah Ekspektasi, 15/15 -> Sesuai, 18/15 -> Di Atas) and blocks Dosen", async () => {
    expect(computeRatingEkspektasi(12, 15)).toBe("Di_Bawah_Ekspektasi");
    expect(computeRatingEkspektasi(15, 15)).toBe("Sesuai_Ekspektasi");
    expect(computeRatingEkspektasi(18, 15)).toBe("Di_Atas_Ekspektasi");

    const deps = createInMemoryTicketDeps();
    const ticket = await createTicketAssignment(
      {
        targetId: "target-iku-01",
        dosenId: "dosen-hendri",
        kuantitasDitugaskan: 15,
        tenggatWaktu: "2026-12-31",
        prioritas: "Normal",
        isReminderActive: true,
      },
      "kaprodi-1",
      deps,
    );

    await expect(
      evaluateTicketSkp(
        ticket.id,
        {
          realisasiKuantitas: 12,
          umpanBalikKaprodi: "Capaian 12 dari 15 mahasiswa berprestasi.",
          perilakuKerjaRatings: {
            berorientasiPelayanan: "Sesuai_Ekspektasi",
            akuntabel: "Sesuai_Ekspektasi",
            kompeten: "Sesuai_Ekspektasi",
            harmonis: "Sesuai_Ekspektasi",
            loyal: "Sesuai_Ekspektasi",
            adaptif: "Sesuai_Ekspektasi",
            kolaboratif: "Sesuai_Ekspektasi",
          },
        },
        { id: "dosen-hendri", role: "Dosen" },
        deps,
      ),
    ).rejects.toMatchObject({ code: "FORBIDDEN", status: 403 });

    const evaluated = await evaluateTicketSkp(
      ticket.id,
      {
        realisasiKuantitas: 12,
        umpanBalikKaprodi:
          "Kaprodi: capaian 12 dari 15 mahasiswa, perlu peningkatan pendampingan.",
        perilakuKerjaRatings: {
          berorientasiPelayanan: "Di_Atas_Ekspektasi",
          akuntabel: "Sesuai_Ekspektasi",
          kompeten: "Di_Bawah_Ekspektasi",
          harmonis: "Sesuai_Ekspektasi",
          loyal: "Sesuai_Ekspektasi",
          adaptif: "Di_Atas_Ekspektasi",
          kolaboratif: "Sesuai_Ekspektasi",
        },
      },
      { id: "kaprodi-1", role: "Kaprodi" },
      deps,
    );

    expect(evaluated.realisasiKuantitas).toBe(12);
    expect(evaluated.ratingEkspektasi).toBe("Di_Bawah_Ekspektasi");
    expect(evaluated.umpanBalikKaprodi).toContain("12 dari 15");
    expect(evaluated.perilakuKerjaRatings?.berorientasiPelayanan).toBe(
      "Di_Atas_Ekspektasi",
    );
    expect(evaluated.perilakuKerjaRatings?.kompeten).toBe(
      "Di_Bawah_Ekspektasi",
    );
  });
});
