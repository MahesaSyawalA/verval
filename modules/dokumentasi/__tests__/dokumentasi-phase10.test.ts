import { describe, expect, it, vi } from "vitest";
import { AppError } from "@/lib/http";
import {
  type DokumentasiPhotoEntryInput,
  saveDokumentasiSchema,
} from "../schemas/dokumentasi.schema";
import {
  type DokumentasiRepositoryDeps,
  saveDokumentasiRapat,
} from "../server/dokumentasi.service";
import type { RapatDokumentasiContext } from "../types";

const BASE_CONTEXT: RapatDokumentasiContext = {
  rapatId: "rapat-eval",
  judulRapat: "Evaluasi Kinerja Dosen Semester Ganjil",
  notulisId: "dosen-indira",
  pesertaIds: ["dosen-indira", "dosen-budi"],
};

function createMockDeps(
  overrides?: Partial<DokumentasiRepositoryDeps>,
): DokumentasiRepositoryDeps {
  const byUser = new Map<string, { fileGambar: string; caption: string | null }>();
  return {
    findContext: vi.fn().mockResolvedValue(BASE_CONTEXT),
    upsertUserPhoto: vi
      .fn()
      .mockImplementation(
        async (
          rapatId: string,
          userId: string,
          photo: DokumentasiPhotoEntryInput,
        ) => {
          byUser.set(userId, {
            fileGambar: photo.fileGambar,
            caption: photo.caption ?? null,
          });
          return Array.from(byUser.entries()).map(([uid, val], idx) => ({
            id: `doc-${idx + 1}`,
            rapatId,
            fileGambar: val.fileGambar,
            caption: val.caption,
            uploadedById: uid,
          }));
        },
      ),
    ...overrides,
  };
}

describe("Phase 10 — Dokumentasi Foto Rapat (1 Foto per Peserta + Replace)", () => {
  describe("saveDokumentasiSchema", () => {
    it("menerima 1 foto dokumentasi beserta caption", () => {
      const parsed = saveDokumentasiSchema.safeParse({
        photos: [
          {
            fileGambar: "dokumentasi/IMG_2041.jpg",
            caption: "Suasana rapat di Ruang Sidang B",
          },
        ],
      });
      expect(parsed.success).toBe(true);
    });

    it("menolak apabila array photos kosong atau lebih dari 1 foto", () => {
      expect(saveDokumentasiSchema.safeParse({ photos: [] }).success).toBe(false);
      expect(
        saveDokumentasiSchema.safeParse({
          photos: [
            { fileGambar: "dokumentasi/a.jpg" },
            { fileGambar: "dokumentasi/b.jpg" },
          ],
        }).success,
      ).toBe(false);
    });
  });

  describe("saveDokumentasiRapat service", () => {
    it("menyimpan 1 foto dan mengganti foto sebelumnya jika peserta yang sama mengunggah ulang", async () => {
      const deps = createMockDeps();
      const first = await saveDokumentasiRapat(
        "rapat-eval",
        {
          photos: [
            {
              fileGambar: "dokumentasi/IMG_2041.jpg",
              caption: "Foto awal",
            },
          ],
        },
        { id: "dosen-indira", role: "Dosen" },
        deps,
      );

      expect(first).toHaveLength(1);
      expect(first[0].fileGambar).toBe("dokumentasi/IMG_2041.jpg");

      const replaced = await saveDokumentasiRapat(
        "rapat-eval",
        {
          photos: [
            {
              fileGambar: "dokumentasi/IMG_2099.jpg",
              caption: "Foto pengganti",
            },
          ],
        },
        { id: "dosen-indira", role: "Dosen" },
        deps,
      );

      expect(replaced).toHaveLength(1);
      expect(replaced[0].fileGambar).toBe("dokumentasi/IMG_2099.jpg");
      expect(replaced[0].caption).toBe("Foto pengganti");
    });

    it("menolak dosen yang tidak diundang ke rapat tersebut", async () => {
      const deps = createMockDeps();
      await expect(
        saveDokumentasiRapat(
          "rapat-eval",
          {
            photos: [{ fileGambar: "dokumentasi/IMG_2041.jpg" }],
          },
          { id: "dosen-luar", role: "Dosen" },
          deps,
        ),
      ).rejects.toThrow(AppError);
    });
  });
});
