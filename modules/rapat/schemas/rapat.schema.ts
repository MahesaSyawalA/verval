import { z } from "zod";
import { validateMeetingDuration } from "@/lib/utils";
import {
  FORMAT_RAPAT_VALUES,
  METODE_UNDANGAN_VALUES,
  STATUS_RAPAT_VALUES,
  type StatusRapatType,
} from "../types";

export function parseTimeToMinutes(timeStr: string): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(timeStr.trim());
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function isValidIsoCalendarDate(value: string): boolean {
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

/**
 * Menentukan apakah tanggal rapat (YYYY-MM-DD) berada sebelum hari ini (WIB).
 * Digunakan untuk mendukung input arsip rapat retroaktif (validasi mitra Prodi RPL).
 */
export function isPastMeetingDate(
  tanggalIso: string,
  now: Date = new Date(),
): boolean {
  if (!isValidIsoCalendarDate(tanggalIso.slice(0, 10))) return false;
  const todayIso = now.toLocaleDateString("en-CA", {
    timeZone: "Asia/Jakarta",
  });
  return tanggalIso.slice(0, 10) < todayIso;
}

export function resolveInitialRapatStatus(
  tanggalIso: string,
  now: Date = new Date(),
): StatusRapatType {
  return isPastMeetingDate(tanggalIso, now) ? "Selesai" : "Dijadwalkan";
}

export const createAgendaRapatSchema = z
  .object({
    judulRapat: z.string().trim().min(3, "Judul rapat minimal 3 karakter."),
    nomorSurat: z
      .string()
      .trim()
      .max(100, "Nomor surat maksimal 100 karakter.")
      .optional(),
    tanggal: z
      .string()
      .trim()
      .min(1, "Tanggal rapat wajib diisi.")
      .refine(
        isValidIsoCalendarDate,
        "Format tanggal rapat tidak valid (gunakan tanggal kalender YYYY-MM-DD yang sah).",
      )
      .refine(
        (v) => {
          const year = Number(v.slice(0, 4));
          return year >= 2020 && year <= 2100;
        },
        "Tahun tanggal rapat harus berada di antara 2020 hingga 2100.",
      ),
    waktuMulai: z
      .string()
      .trim()
      .regex(/^([01]\d|2[0-3]):([0-5]\d)$/, "Format waktu mulai harus HH:mm."),
    waktuSelesai: z
      .string()
      .trim()
      .regex(
        /^([01]\d|2[0-3]):([0-5]\d)$/,
        "Format waktu selesai harus HH:mm.",
      ),
    format: z.enum(FORMAT_RAPAT_VALUES, {
      message: "Format rapat tidak valid.",
    }),
    lokasi: z.string().trim().min(2, "Lokasi rapat wajib diisi."),
    pesertaIds: z
      .array(z.string().trim().min(1))
      .min(1, "Minimal 1 peserta rapat harus dipilih."),
    notulisId: z.string().trim().min(1, "Notulis rapat wajib dipilih."),
    deskripsiAgenda: z
      .string()
      .trim()
      .min(5, "Agenda / deskripsi rapat minimal 5 karakter."),
    metodeUndangan: z.enum(METODE_UNDANGAN_VALUES, {
      message: "Metode surat undangan tidak valid.",
    }),
    fileUndangan: z.string().trim().optional(),
    isReminderActive: z.boolean().default(true),
  })
  .superRefine((val, ctx) => {
    const startMins = parseTimeToMinutes(val.waktuMulai);
    const endMins = parseTimeToMinutes(val.waktuSelesai);

    if (startMins !== null && endMins !== null) {
      const duration = endMins - startMins;
      const check = validateMeetingDuration(duration);
      if (!check.valid) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["waktuSelesai"],
          message: `${check.message} (15 - 240 menit).`,
        });
      }
    }

    if (
      val.metodeUndangan === "Upload_Manual" &&
      (!val.fileUndangan || val.fileUndangan.trim().length === 0)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["fileUndangan"],
        message: "Berkas surat undangan wajib diunggah untuk metode Upload Manual.",
      });
    }
  });

export const updateStatusRapatSchema = z.object({
  statusRapat: z.enum(STATUS_RAPAT_VALUES, {
    message: "Status rapat tidak valid.",
  }),
});

export type CreateAgendaRapatInput = z.infer<typeof createAgendaRapatSchema>;
export type UpdateStatusRapatInput = z.infer<typeof updateStatusRapatSchema>;
