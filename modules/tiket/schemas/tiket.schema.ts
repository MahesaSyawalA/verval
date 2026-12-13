import { z } from "zod";
import {
  PRIORITAS_TIKET_VALUES,
  RATING_EKSPEKTASI_VALUES,
  STATUS_TIKET_VALUES,
} from "../types";

function isValidIsoCalendarDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;
  const dt = new Date(Date.UTC(year, month - 1, day));
  return (
    dt.getUTCFullYear() === year &&
    dt.getUTCMonth() === month - 1 &&
    dt.getUTCDate() === day
  );
}

const tenggatWaktuField = z
  .string()
  .trim()
  .min(1, "Tenggat waktu wajib diisi.")
  .refine(
    isValidIsoCalendarDate,
    "Format tenggat waktu tidak valid (gunakan tanggal kalender YYYY-MM-DD yang sah).",
  )
  .refine(
    (v) => Number(v.slice(0, 4)) >= new Date().getFullYear(),
    "Tenggat waktu tidak boleh berada di tahun yang sudah lewat.",
  );

export const createTiketSchema = z.object({
  targetId: z.string().trim().min(1, "Master target wajib dipilih."),
  dosenId: z.string().trim().min(1, "Dosen wajib dipilih."),
  kuantitasDitugaskan: z.coerce
    .number()
    .int("Kuantitas harus bilangan bulat.")
    .min(1, "Kuantitas dibebankan minimal 1."),
  tenggatWaktu: tenggatWaktuField,
  prioritas: z.enum(PRIORITAS_TIKET_VALUES, {
    message: "Prioritas tidak valid.",
  }),
  isReminderActive: z.boolean().default(true),
  catatanKaprodi: z.string().trim().optional(),
  fileSuratTugas: z.string().trim().max(255).nullable().optional(),
});

export const statusTransitionSchema = z.object({
  nextStatus: z.enum(STATUS_TIKET_VALUES, {
    message: "Status tiket tidak valid.",
  }),
  catatanKaprodi: z.string().trim().optional(),
});

export const isianBuktiSubmissionItemSchema = z.object({
  formatBuktiId: z.string().trim().min(1, "Format bukti wajib diisi."),
  urutanSubmisi: z.coerce.number().int().min(1).default(1),
  nilaiIsian: z.string().trim().min(1, "Nilai isian bukti wajib diisi."),
});

export const submitBuktiSchema = z.object({
  action: z.enum(["draft", "submit"]).default("submit"),
  submissions: z
    .array(isianBuktiSubmissionItemSchema)
    .min(1, "Minimal 1 isian bukti harus dilengkapi."),
});

export const verifyTiketSchema = z
  .object({
    decision: z.enum(["approve", "reject"]),
    catatanKaprodi: z.string().trim().optional(),
  })
  .superRefine((val, ctx) => {
    if (val.decision === "reject" && (!val.catatanKaprodi || val.catatanKaprodi.length < 5)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["catatanKaprodi"],
        message: "Catatan untuk dosen wajib diisi (minimal 5 karakter) saat menolak tiket.",
      });
    }
  });

export const batchAssignmentRowSchema = z.object({
  dosenId: z.string().trim().min(1, "Dosen wajib dipilih."),
  kuantitasDitugaskan: z.coerce
    .number()
    .int("Kuantitas harus bilangan bulat.")
    .min(1, "Kuantitas dibebankan minimal 1."),
});

export const createBatchTiketSchema = z.object({
  targetId: z.string().trim().min(1, "Master target wajib dipilih."),
  assignments: z
    .array(batchAssignmentRowSchema)
    .min(1, "Minimal 1 dosen harus dipilih untuk ditugaskan.")
    .max(50, "Maksimal 50 dosen dalam satu kali pembagian."),
  tenggatWaktu: tenggatWaktuField,
  prioritas: z.enum(PRIORITAS_TIKET_VALUES, {
    message: "Prioritas tidak valid.",
  }),
  isReminderActive: z.boolean().default(true),
  catatanKaprodi: z.string().trim().optional(),
  fileSuratTugas: z.string().trim().max(255).nullable().optional(),
});

export const evaluateTiketSchema = z.object({
  realisasiKuantitas: z.coerce
    .number()
    .int("Realisasi kuantitas harus bilangan bulat.")
    .min(0, "Realisasi kuantitas minimal 0."),
  ratingEkspektasi: z.enum(RATING_EKSPEKTASI_VALUES).optional(),
  perilakuKerjaRatings: z
    .object({
      berorientasiPelayanan: z.enum(RATING_EKSPEKTASI_VALUES).nullable(),
      akuntabel: z.enum(RATING_EKSPEKTASI_VALUES).nullable(),
      kompeten: z.enum(RATING_EKSPEKTASI_VALUES).nullable(),
      harmonis: z.enum(RATING_EKSPEKTASI_VALUES).nullable(),
      loyal: z.enum(RATING_EKSPEKTASI_VALUES).nullable(),
      adaptif: z.enum(RATING_EKSPEKTASI_VALUES).nullable(),
      kolaboratif: z.enum(RATING_EKSPEKTASI_VALUES).nullable(),
    })
    .optional(),
  umpanBalikKaprodi: z
    .string()
    .trim()
    .min(5, "Umpan balik berkelanjutan Kaprodi minimal 5 karakter.")
    .max(2000, "Umpan balik maksimal 2000 karakter."),
});

export const updateSuratTugasSchema = z.object({
  fileSuratTugas: z.string().trim().max(255).nullable(),
});

export const verifyBuktiItemSchema = z
  .object({
    urutanSubmisi: z.coerce
      .number()
      .int("Nomor urutan bukti harus bilangan bulat.")
      .min(1, "Nomor urutan bukti minimal 1."),
    decision: z.enum(["approve", "reject"]),
    catatanVerifikasi: z.string().trim().max(1000).optional(),
  })
  .superRefine((val, ctx) => {
    if (
      val.decision === "reject" &&
      (!val.catatanVerifikasi || val.catatanVerifikasi.length < 5)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["catatanVerifikasi"],
        message:
          "Catatan revisi wajib diisi (minimal 5 karakter) saat menolak item bukti.",
      });
    }
  });

export type CreateTiketInput = z.infer<typeof createTiketSchema>;
export type CreateBatchTiketInput = z.infer<typeof createBatchTiketSchema>;
export type StatusTransitionInput = z.infer<typeof statusTransitionSchema>;
export type SubmitBuktiInput = z.infer<typeof submitBuktiSchema>;
export type VerifyTiketInput = z.infer<typeof verifyTiketSchema>;
export type EvaluateTiketInput = z.infer<typeof evaluateTiketSchema>;
export type UpdateSuratTugasInput = z.infer<typeof updateSuratTugasSchema>;
export type VerifyBuktiItemInput = z.infer<typeof verifyBuktiItemSchema>;
