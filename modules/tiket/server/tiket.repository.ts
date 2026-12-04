import { db } from "@/lib/db";
import { AppError } from "@/lib/http";
import { calculateKPIScore } from "@/lib/utils";
import { isAccumulativeSatuan } from "../satuan";
import type { CreateTiketInput } from "../schemas/tiket.schema";
import type {
  DosenOption,
  RatingEkspektasiType,
  StatusTiketType,
  StatusVerifikasiBuktiType,
  TicketFilterParams,
  TicketItem,
} from "../types";

const TICKET_INCLUDE = {
  master_target: {
    include: {
      format_bukti: true,
    },
  },
  dosen: true,
  isian_bukti: {
    include: {
      format_bukti: true,
    },
    orderBy: {
      urutan_submisi: "asc" as const,
    },
  },
  riwayat_tiket: {
    include: {
      aktor: true,
    },
    orderBy: {
      created_at: "asc" as const,
    },
  },
};

type RawTicketRecord = NonNullable<
  Awaited<ReturnType<typeof findTicketRecordById>>
>;

function mapTicketRecord(record: RawTicketRecord): TicketItem {
  const uniqueSubmissions = new Set(
    record.isian_bukti.map((b) => b.urutan_submisi),
  ).size;

  const isAccumulative = isAccumulativeSatuan(
    record.master_target.satuan,
    record.kuantitas_ditugaskan,
  );

  const progresSubmisiCount =
    record.realisasi_kuantitas !== null && record.realisasi_kuantitas !== undefined
      ? record.realisasi_kuantitas
      : isAccumulative && record.status === "Tercapai"
        ? record.kuantitas_ditugaskan
        : Math.min(
            record.kuantitas_ditugaskan,
            uniqueSubmissions > 0
              ? Math.max(uniqueSubmissions, record.isian_bukti.length > 0 ? 1 : 0)
              : 0,
          );

  const progresPersen =
    isAccumulative &&
    record.realisasi_kuantitas == null &&
    record.status !== "Tercapai"
      ? uniqueSubmissions > 0
        ? 50
        : 0
      : calculateKPIScore(progresSubmisiCount, record.kuantitas_ditugaskan);

  return {
    id: record.id,
    kodeTiket: record.kode_tiket,
    targetId: record.target_id,
    kodeTarget: record.master_target.kode_target,
    kategoriTarget: record.master_target.kategori,
    jenisHasilTarget: record.master_target.jenis_hasil,
    namaTarget: record.master_target.nama_target,
    satuan: record.master_target.satuan,
    tahunTarget: record.master_target.tahun,
    kuantitasTargetTotal: record.master_target.kuantitas_total,
    kuantitasDitugaskan: record.kuantitas_ditugaskan,
    realisasiKuantitas: record.realisasi_kuantitas ?? null,
    ratingEkspektasi: record.rating_ekspektasi ?? null,
    perilakuKerjaRatings: {
      berorientasiPelayanan: record.perilaku_berorientasi_pelayanan ?? null,
      akuntabel: record.perilaku_akuntabel ?? null,
      kompeten: record.perilaku_kompeten ?? null,
      harmonis: record.perilaku_harmonis ?? null,
      loyal: record.perilaku_loyal ?? null,
      adaptif: record.perilaku_adaptif ?? null,
      kolaboratif: record.perilaku_kolaboratif ?? null,
    },
    umpanBalikKaprodi: record.umpan_balik_kaprodi ?? null,
    tanggalEvaluasi: record.tanggal_evaluasi
      ? record.tanggal_evaluasi.toISOString()
      : null,
    progresSubmisiCount,
    progresPersen,
    tenggatWaktu: record.tenggat_waktu.toISOString(),
    prioritas: record.prioritas,
    isReminderActive: record.is_reminder_active,
    status: record.status,
    catatanKaprodi: record.catatan_kaprodi,
    fileSuratTugas: record.file_surat_tugas ?? null,
    tanggalDibuat: record.tanggal_dibuat.toISOString(),
    dosenId: record.dosen_id,
    dosenNama: record.dosen.nama_lengkap,
    dosenNip: record.dosen.nip,
    dosenEmail: record.dosen.email,
    formatBukti: record.master_target.format_bukti.map((fb) => ({
      id: fb.id,
      namaField: fb.nama_field,
      tipeData: fb.tipe_data,
      statusIsian: fb.status_isian,
    })),
    isianBukti: record.isian_bukti.map((ib) => ({
      id: ib.id,
      formatBuktiId: ib.format_bukti_id,
      namaField: ib.format_bukti.nama_field,
      tipeData: ib.format_bukti.tipe_data,
      urutanSubmisi: ib.urutan_submisi,
      nilaiIsian: ib.nilai_isian,
      statusVerifikasi: ib.status_verifikasi,
      catatanVerifikasi: ib.catatan_verifikasi ?? null,
    })),
    riwayatTiket: record.riwayat_tiket.map((rt) => ({
      id: rt.id,
      statusRiwayat: rt.status_riwayat,
      createdAt: rt.created_at.toISOString(),
      aktorId: rt.aktor_id,
      aktorNama: rt.aktor.nama_lengkap,
      aktorRole: rt.aktor.role,
    })),
  };
}

export async function findTicketRecordById(id: string) {
  return db.tiket_penugasan.findUnique({
    where: { id },
    include: TICKET_INCLUDE,
  });
}

export async function findAllTickets(
  filter?: TicketFilterParams,
): Promise<TicketItem[]> {
  const search = filter?.search?.trim();

  const records = await db.tiket_penugasan.findMany({
    where: {
      ...(filter?.status ? { status: filter.status } : {}),
      ...(filter?.dosenId ? { dosen_id: filter.dosenId } : {}),
      ...(search
        ? {
            OR: [
              { kode_tiket: { contains: search } },
              { master_target: { nama_target: { contains: search } } },
              { master_target: { kode_target: { contains: search } } },
              { dosen: { nama_lengkap: { contains: search } } },
            ],
          }
        : {}),
    },
    include: TICKET_INCLUDE,
    orderBy: { tanggal_dibuat: "desc" },
  });

  return records.map(mapTicketRecord);
}

export async function findTicketById(id: string): Promise<TicketItem | null> {
  const record = await findTicketRecordById(id);
  return record ? mapTicketRecord(record) : null;
}

export async function findDosenOptions(): Promise<DosenOption[]> {
  const users = await db.users.findMany({
    where: { role: "Dosen" },
    orderBy: { nama_lengkap: "asc" },
  });

  return users.map((u) => ({
    id: u.id,
    nip: u.nip,
    namaLengkap: u.nama_lengkap,
    email: u.email,
  }));
}

export async function countTotalTickets(): Promise<number> {
  return db.tiket_penugasan.count();
}

export async function generateNextTicketCode(): Promise<string> {
  const latestTicket = await db.tiket_penugasan.findFirst({
    orderBy: { tanggal_dibuat: "desc" },
    select: { kode_tiket: true },
  });
  let maxSeq = 0;
  if (latestTicket?.kode_tiket) {
    const match = latestTicket.kode_tiket.match(/\d+/);
    if (match) {
      maxSeq = parseInt(match[0], 10);
    }
  }
  const total = await db.tiket_penugasan.count();
  let nextSeq = Math.max(maxSeq + 1, total + 1);

  let candidate = `#TGT-${String(nextSeq).padStart(3, "0")}`;
  while (await db.tiket_penugasan.findUnique({ where: { kode_tiket: candidate } })) {
    nextSeq++;
    candidate = `#TGT-${String(nextSeq).padStart(3, "0")}`;
  }
  return candidate;
}

export async function insertTicketRecord(
  input: CreateTiketInput,
  kodeTiket: string,
  aktorId: string,
): Promise<TicketItem> {
  // Verifikasi foreign key sebelum melakukan insert ke database
  const [target, dosen, aktor] = await Promise.all([
    db.master_target.findUnique({
      where: { id: input.targetId },
      select: { id: true },
    }),
    db.users.findUnique({
      where: { id: input.dosenId },
      select: { id: true, role: true },
    }),
    db.users.findUnique({
      where: { id: aktorId },
      select: { id: true },
    }),
  ]);

  if (!target) {
    throw new AppError(
      "NOT_FOUND",
      "Master target yang dipilih tidak ditemukan di database. Silakan muat ulang halaman.",
      404,
      { targetId: "Master target tidak valid atau tidak ditemukan." },
    );
  }

  if (!dosen) {
    throw new AppError(
      "NOT_FOUND",
      "Dosen yang ditugaskan tidak ditemukan di sistem. Silakan muat ulang halaman.",
      404,
      { dosenId: "Dosen tidak valid atau tidak ditemukan." },
    );
  }

  if (!aktor) {
    throw new AppError(
      "UNAUTHORIZED",
      "Sesi login Anda tidak valid atau telah diperbarui di database. Silakan login kembali.",
      401,
    );
  }

  const created = await db.tiket_penugasan.create({
    data: {
      kode_tiket: kodeTiket,
      target_id: input.targetId,
      dosen_id: input.dosenId,
      kuantitas_ditugaskan: input.kuantitasDitugaskan,
      tenggat_waktu: new Date(input.tenggatWaktu),
      prioritas: input.prioritas,
      is_reminder_active: input.isReminderActive,
      status: "Ditugaskan",
      catatan_kaprodi: input.catatanKaprodi || null,
      file_surat_tugas: input.fileSuratTugas || null,
      riwayat_tiket: {
        create: [
          {
            status_riwayat: "Ditugaskan",
            aktor_id: aktorId,
          },
        ],
      },
    },
    include: TICKET_INCLUDE,
  });

  return mapTicketRecord(created);
}

export async function updateTicketStatusWithHistory(
  ticketId: string,
  nextStatus: StatusTiketType,
  aktorId: string,
  catatanKaprodi?: string | null,
  historyEntries?: string[],
): Promise<TicketItem> {
  const statusesToLog = historyEntries ?? [nextStatus.replace(/_/g, " ")];

  const updated = await db.$transaction(async (tx) => {
    for (const statusLabel of statusesToLog) {
      await tx.riwayat_tiket.create({
        data: {
          tiket_id: ticketId,
          status_riwayat: statusLabel,
          aktor_id: aktorId,
        },
      });
    }

    // Sinkronkan status_verifikasi item bukti yang masih Menunggu
    if (nextStatus === "Tercapai") {
      await tx.isian_bukti.updateMany({
        where: { tiket_id: ticketId, status_verifikasi: "Menunggu" },
        data: { status_verifikasi: "Disetujui", catatan_verifikasi: null },
      });
    } else if (nextStatus === "Ditolak") {
      await tx.isian_bukti.updateMany({
        where: { tiket_id: ticketId, status_verifikasi: "Menunggu" },
        data: {
          status_verifikasi: "Ditolak",
          catatan_verifikasi: catatanKaprodi ?? null,
        },
      });
    }

    return tx.tiket_penugasan.update({
      where: { id: ticketId },
      data: {
        status: nextStatus,
        ...(catatanKaprodi !== undefined
          ? { catatan_kaprodi: catatanKaprodi }
          : {}),
      },
      include: TICKET_INCLUDE,
    });
  });

  return mapTicketRecord(updated);
}

export async function saveTicketBuktiAndStatus(
  ticketId: string,
  submissions: Array<{
    formatBuktiId: string;
    urutanSubmisi: number;
    nilaiIsian: string;
  }>,
  nextStatus: StatusTiketType,
  aktorId: string,
  historyEntries: string[],
): Promise<TicketItem> {
  const updated = await db.$transaction(async (tx) => {
    const existingRows = await tx.isian_bukti.findMany({
      where: { tiket_id: ticketId },
      select: {
        format_bukti_id: true,
        urutan_submisi: true,
        nilai_isian: true,
        status_verifikasi: true,
        catatan_verifikasi: true,
      },
    });

    // Kelompokkan baris lama per urutan_submisi agar item yang sudah Disetujui
    // dan tidak diubah tetap mempertahankan status_verifikasi-nya.
    const existingByUrutan = new Map<
      number,
      {
        status: StatusVerifikasiBuktiType;
        catatan: string | null;
        fields: Map<string, string>;
      }
    >();
    for (const row of existingRows) {
      const group = existingByUrutan.get(row.urutan_submisi) ?? {
        status: row.status_verifikasi,
        catatan: row.catatan_verifikasi,
        fields: new Map<string, string>(),
      };
      group.fields.set(row.format_bukti_id, row.nilai_isian);
      existingByUrutan.set(row.urutan_submisi, group);
    }

    const incomingByUrutan = new Map<number, Map<string, string>>();
    for (const s of submissions) {
      const m = incomingByUrutan.get(s.urutanSubmisi) ?? new Map<string, string>();
      m.set(s.formatBuktiId, s.nilaiIsian);
      incomingByUrutan.set(s.urutanSubmisi, m);
    }

    const preservedStatusByUrutan = new Map<
      number,
      { status: StatusVerifikasiBuktiType; catatan: string | null }
    >();
    for (const [urutan, incomingFields] of incomingByUrutan.entries()) {
      const oldGroup = existingByUrutan.get(urutan);
      if (
        oldGroup &&
        (oldGroup.status === "Disetujui" || oldGroup.status === "Ditolak")
      ) {
        let identical = oldGroup.fields.size === incomingFields.size;
        if (identical) {
          for (const [fId, val] of incomingFields.entries()) {
            if (oldGroup.fields.get(fId) !== val) {
              identical = false;
              break;
            }
          }
        }
        if (identical) {
          preservedStatusByUrutan.set(urutan, {
            status: oldGroup.status,
            catatan: oldGroup.catatan,
          });
        }
      }
    }

    const hasRemainingRejected = Array.from(
      preservedStatusByUrutan.values(),
    ).some((p) => p.status === "Ditolak");
    const resolvedNextStatus: StatusTiketType = hasRemainingRejected
      ? "Ditolak"
      : nextStatus;

    await tx.isian_bukti.deleteMany({
      where: { tiket_id: ticketId },
    });

    await tx.isian_bukti.createMany({
      data: submissions.map((s) => {
        const preserved = preservedStatusByUrutan.get(s.urutanSubmisi);
        return {
          tiket_id: ticketId,
          format_bukti_id: s.formatBuktiId,
          urutan_submisi: s.urutanSubmisi,
          nilai_isian: s.nilaiIsian,
          status_verifikasi: preserved ? preserved.status : "Menunggu",
          catatan_verifikasi: preserved ? preserved.catatan : null,
        };
      }),
    });

    for (const statusLabel of historyEntries) {
      await tx.riwayat_tiket.create({
        data: {
          tiket_id: ticketId,
          status_riwayat: statusLabel,
          aktor_id: aktorId,
        },
      });
    }

    return tx.tiket_penugasan.update({
      where: { id: ticketId },
      data: {
        status: resolvedNextStatus,
      },
      include: TICKET_INCLUDE,
    });
  });

  return mapTicketRecord(updated);
}

export async function appendAttendanceBuktiToTargetT03(
  dosenId: string,
  judulRapat: string,
): Promise<TicketItem | null> {
  const record = await db.tiket_penugasan.findFirst({
    where: {
      dosen_id: dosenId,
      master_target: {
        kode_target: "T-03",
      },
    },
    include: TICKET_INCLUDE,
    orderBy: { tanggal_dibuat: "desc" },
  });

  if (!record) return null;

  const formatField = record.master_target.format_bukti[0];
  if (!formatField) return mapTicketRecord(record);

  const alreadyLogged = record.isian_bukti.some(
    (b) => b.nilai_isian.toLowerCase() === judulRapat.toLowerCase(),
  );
  if (alreadyLogged) {
    return mapTicketRecord(record);
  }

  const maxUrutan = record.isian_bukti.reduce(
    (max, item) => Math.max(max, item.urutan_submisi),
    0,
  );
  const nextStatus: StatusTiketType =
    record.status === "Ditugaskan" ? "Dikerjakan" : record.status;

  const updated = await db.$transaction(async (tx) => {
    await tx.isian_bukti.create({
      data: {
        tiket_id: record.id,
        format_bukti_id: formatField.id,
        urutan_submisi: maxUrutan + 1,
        nilai_isian: judulRapat,
      },
    });

    await tx.riwayat_tiket.create({
      data: {
        tiket_id: record.id,
        status_riwayat: `Presensi Rapat: ${judulRapat}`,
        aktor_id: dosenId,
      },
    });

    return tx.tiket_penugasan.update({
      where: { id: record.id },
      data: {
        status: nextStatus,
      },
      include: TICKET_INCLUDE,
    });
  });

  return mapTicketRecord(updated);
}

export async function saveTicketEvaluationRecord(
  ticketId: string,
  params: {
    realisasiKuantitas: number;
    ratingEkspektasi: RatingEkspektasiType;
    perilakuKerjaRatings: {
      berorientasiPelayanan: RatingEkspektasiType | null;
      akuntabel: RatingEkspektasiType | null;
      kompeten: RatingEkspektasiType | null;
      harmonis: RatingEkspektasiType | null;
      loyal: RatingEkspektasiType | null;
      adaptif: RatingEkspektasiType | null;
      kolaboratif: RatingEkspektasiType | null;
    };
    umpanBalikKaprodi: string;
    aktorId: string;
    historyLabel: string;
  },
): Promise<TicketItem> {
  const updated = await db.$transaction(async (tx) => {
    await tx.riwayat_tiket.create({
      data: {
        tiket_id: ticketId,
        status_riwayat: params.historyLabel.slice(0, 100),
        aktor_id: params.aktorId,
      },
    });

    return tx.tiket_penugasan.update({
      where: { id: ticketId },
      data: {
        realisasi_kuantitas: params.realisasiKuantitas,
        rating_ekspektasi: params.ratingEkspektasi,
        perilaku_berorientasi_pelayanan:
          params.perilakuKerjaRatings.berorientasiPelayanan,
        perilaku_akuntabel: params.perilakuKerjaRatings.akuntabel,
        perilaku_kompeten: params.perilakuKerjaRatings.kompeten,
        perilaku_harmonis: params.perilakuKerjaRatings.harmonis,
        perilaku_loyal: params.perilakuKerjaRatings.loyal,
        perilaku_adaptif: params.perilakuKerjaRatings.adaptif,
        perilaku_kolaboratif: params.perilakuKerjaRatings.kolaboratif,
        umpan_balik_kaprodi: params.umpanBalikKaprodi,
        tanggal_evaluasi: new Date(),
      },
      include: TICKET_INCLUDE,
    });
  });

  return mapTicketRecord(updated);
}

export async function updateTicketSuratTugasRecord(
  ticketId: string,
  fileSuratTugas: string | null,
): Promise<TicketItem> {
  const updated = await db.tiket_penugasan.update({
    where: { id: ticketId },
    data: { file_surat_tugas: fileSuratTugas },
    include: TICKET_INCLUDE,
  });

  return mapTicketRecord(updated);
}

export async function verifyTicketBuktiItemRecord(
  ticketId: string,
  params: {
    urutanSubmisi: number;
    statusVerifikasi: StatusVerifikasiBuktiType;
    catatanVerifikasi: string | null;
    aktorId: string;
    historyLabel: string;
    kuantitasDitugaskan: number;
    currentTicketStatus: StatusTiketType;
  },
): Promise<TicketItem> {
  const updated = await db.$transaction(async (tx) => {
    await tx.isian_bukti.updateMany({
      where: {
        tiket_id: ticketId,
        urutan_submisi: params.urutanSubmisi,
      },
      data: {
        status_verifikasi: params.statusVerifikasi,
        catatan_verifikasi: params.catatanVerifikasi,
      },
    });

    const allRows = await tx.isian_bukti.findMany({
      where: { tiket_id: ticketId },
      select: { urutan_submisi: true, status_verifikasi: true },
    });

    const statusByUrutan = new Map<number, StatusVerifikasiBuktiType>();
    for (const row of allRows) {
      const existing = statusByUrutan.get(row.urutan_submisi);
      if (!existing || row.status_verifikasi === "Ditolak") {
        statusByUrutan.set(row.urutan_submisi, row.status_verifikasi);
      }
    }

    let approvedCount = 0;
    let hasRejected = false;
    for (const st of statusByUrutan.values()) {
      if (st === "Disetujui") approvedCount += 1;
      if (st === "Ditolak") hasRejected = true;
    }

    let nextTicketStatus: StatusTiketType = params.currentTicketStatus;
    if (approvedCount >= params.kuantitasDitugaskan && !hasRejected) {
      nextTicketStatus = "Tercapai";
    } else if (hasRejected) {
      nextTicketStatus = "Ditolak";
    } else if (params.currentTicketStatus === "Ditolak") {
      nextTicketStatus = "Menunggu_Verifikasi";
    }

    await tx.riwayat_tiket.create({
      data: {
        tiket_id: ticketId,
        status_riwayat: params.historyLabel.slice(0, 100),
        aktor_id: params.aktorId,
      },
    });

    return tx.tiket_penugasan.update({
      where: { id: ticketId },
      data: {
        status: nextTicketStatus,
        ...(params.statusVerifikasi === "Ditolak" && params.catatanVerifikasi
          ? {
              catatan_kaprodi: `Revisi Bukti #${params.urutanSubmisi}: ${params.catatanVerifikasi}`,
            }
          : {}),
      },
      include: TICKET_INCLUDE,
    });
  });

  return mapTicketRecord(updated);
}
