import { z } from "zod";
import {
  RATING_EKSPEKTASI_VALUES,
  type PerilakuKerjaAspectKey,
  type RatingEkspektasiType,
} from "@/modules/tiket/types";

export interface BerakhlakPerilakuItem {
  key: PerilakuKerjaAspectKey;
  aspek: string;
  butir: readonly string[];
  ekspektasi: string;
}

export const BERAKHLAK_PERILAKU_ITEMS: readonly BerakhlakPerilakuItem[] = [
  {
    key: "berorientasiPelayanan",
    aspek: "Berorientasi pelayanan",
    butir: [
      "- Memahami dan memenuhi kebutuhan masyarakat",
      "- Ramah, cekatan, solutif, dan dapat diandalkan",
      "- Melakukan perbaikan tiada henti",
    ],
    ekspektasi:
      "Dosen dapat berorientasi pelayanan dengan bersikap ramah, cekatan, solutif, dan dapat diandalkan.",
  },
  {
    key: "akuntabel",
    aspek: "Akuntabel",
    butir: [
      "- Melaksanakan tugas dengan jujur, bertanggung jawab, cermat, disiplin, dan berintegritas tinggi",
      "- Menggunakan kekayaan dan barang milik negara secara bertanggung jawab, efektif, dan efisien",
      "- Tidak menyalahgunakan kewenangan jabatan",
    ],
    ekspektasi:
      "Dosen dapat berperilaku Akuntabel dengan melaksanakan tugas penuh tanggung jawab, jujur, dan cermat.",
  },
  {
    key: "kompeten",
    aspek: "Kompeten",
    butir: [
      "- Meningkatkan kompetensi diri untuk menjawab tantangan yang selalu berubah",
      "- Membantu orang lain belajar",
      "- Melaksanakan tugas dengan kualitas terbaik",
    ],
    ekspektasi:
      "Dosen dapat berperilaku kompeten dengan mampu meningkatkan kompetensi diri untuk menjawab tantangan yang selalu berubah.",
  },
  {
    key: "harmonis",
    aspek: "Harmonis",
    butir: [
      "- Menghargai setiap orang apapun latar belakangnya",
      "- Suka menolong orang lain",
      "- Membangun lingkungan kerja yang kondusif",
    ],
    ekspektasi:
      "Dosen berperilaku Harmonis dengan menghargai setiap orang apapun latar belakangnya.",
  },
  {
    key: "loyal",
    aspek: "Loyal",
    butir: [
      "- Memegang teguh ideologi Pancasila, UUD 1945, setia pada NKRI serta pemerintahan yang sah",
      "- Menjaga nama baik sesama ASN, Pimpinan, Instansi, dan Negara",
      "- Menjaga rahasia jabatan dan negara",
    ],
    ekspektasi:
      "Dosen berperilaku Loyal dengan menjaga nama baik sesama ASN, Pimpinan, Instansi, dan Negara.",
  },
  {
    key: "adaptif",
    aspek: "Adaptif",
    butir: [
      "- Cepat menyesuaikan diri menghadapi perubahan",
      "- Terus berinovasi dan mengembangkan kreativitas",
      "- Bertindak proaktif",
    ],
    ekspektasi: "Dosen berperilaku Adaptif selalu bertindak proaktif.",
  },
  {
    key: "kolaboratif",
    aspek: "Kolaboratif",
    butir: [
      "- Memberi kesempatan kepada berbagai pihak untuk berkontribusi",
      "- Terbuka dalam bekerja sama untuk menghasilkan nilai tambah",
      "- Menggerakkan pemanfaatan berbagai sumberdaya untuk tujuan bersama",
    ],
    ekspektasi:
      "Dosen berperilaku Kolaboratif dengan memberi kesempatan kepada berbagai pihak untuk berkontribusi positif.",
  },
] as const;

export interface PerilakuKerjaItemEntry {
  rating: RatingEkspektasiType;
  umpanBalik: string;
}

export type PerilakuKerjaEvaluationMap = Record<
  PerilakuKerjaAspectKey,
  PerilakuKerjaItemEntry
>;

export interface EvaluasiPerilakuSkpRecord {
  id: string;
  dosenId: string;
  tahun: number;
  evaluatorId: string;
  items: PerilakuKerjaEvaluationMap;
  updatedAt: string;
}

const perilakuItemSchema = z.object({
  rating: z.enum(RATING_EKSPEKTASI_VALUES, {
    message: "Pilihan penilaian perilaku kerja tidak valid.",
  }),
  umpanBalik: z
    .string()
    .trim()
    .min(5, "Umpan balik berkelanjutan minimal 5 karakter.")
    .max(1000, "Umpan balik berkelanjutan maksimal 1000 karakter."),
});

export const saveEvaluasiPerilakuSkpSchema = z.object({
  dosenId: z.string().trim().min(1, "Dosen wajib dipilih."),
  tahun: z.coerce
    .number()
    .int("Tahun harus bilangan bulat.")
    .min(2020, "Tahun tidak valid.")
    .max(2100, "Tahun tidak valid."),
  items: z.object({
    berorientasiPelayanan: perilakuItemSchema,
    akuntabel: perilakuItemSchema,
    kompeten: perilakuItemSchema,
    harmonis: perilakuItemSchema,
    loyal: perilakuItemSchema,
    adaptif: perilakuItemSchema,
    kolaboratif: perilakuItemSchema,
  }),
});

export type SaveEvaluasiPerilakuSkpInput = z.infer<
  typeof saveEvaluasiPerilakuSkpSchema
>;
