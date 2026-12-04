import { describe, expect, it } from "vitest";
import { AppError } from "@/lib/http";
import {
  MASTER_TARGET_CSV_TEMPLATE,
  masterTargetSchema,
  parseMasterTargetCsv,
  type MasterTargetItem,
} from "@/modules/target";
import {
  createMasterTarget,
  deleteMasterTarget,
  importMasterTargetsBulk,
  updateMasterTarget,
  type TargetRepositoryDeps,
} from "@/modules/target/server/target.service";

function createInMemoryDeps(initial: MasterTargetItem[] = []): TargetRepositoryDeps {
  const store = [...initial];

  return {
    findAll: async (filter) =>
      store.filter((t) => {
        if (filter?.tahun && t.tahun !== filter.tahun) return false;
        if (filter?.kategori && t.kategori !== filter.kategori) return false;
        if (filter?.jenisHasil && t.jenisHasil !== filter.jenisHasil)
          return false;
        if (filter?.search) {
          const q = filter.search.toLowerCase();
          return (
            t.kodeTarget.toLowerCase().includes(q) ||
            t.namaTarget.toLowerCase().includes(q)
          );
        }
        return true;
      }),
    findById: async (id) => store.find((t) => t.id === id) ?? null,
    findByKode: async (kode) => {
      const found = store.find((t) => t.kodeTarget === kode.trim());
      if (!found) return null;
      return {
        id: found.id,
        kode_target: found.kodeTarget,
        kategori: found.kategori,
        jenis_hasil: found.jenisHasil,
        nama_target: found.namaTarget,
        deskripsi_indikator: found.deskripsiIndikator,
        target_narasi: found.targetNarasi ?? null,
        kuantitas_total: found.kuantitasTotal,
        satuan: found.satuan,
        tahun: found.tahun,
      };
    },
    insert: async (input) => {
      const created: MasterTargetItem = {
        id: `target-${store.length + 1}`,
        kodeTarget: input.kodeTarget,
        kategori: input.kategori,
        jenisHasil: input.jenisHasil,
        namaTarget: input.namaTarget,
        deskripsiIndikator: input.deskripsiIndikator ?? null,
        kuantitasTotal: input.kuantitasTotal,
        kuantitasDitugaskan: 0,
        satuan: input.satuan,
        tahun: input.tahun,
        formatBukti: input.formatBukti.map((fb, idx) => ({
          id: `fb-${idx + 1}`,
          namaField: fb.namaField,
          tipeData: fb.tipeData,
          statusIsian: fb.statusIsian,
        })),
      };
      store.push(created);
      return created;
    },
    update: async (id, input) => {
      const index = store.findIndex((t) => t.id === id);
      const updated: MasterTargetItem = {
        ...store[index],
        kodeTarget: input.kodeTarget,
        kategori: input.kategori,
        jenisHasil: input.jenisHasil,
        namaTarget: input.namaTarget,
        deskripsiIndikator: input.deskripsiIndikator ?? null,
        kuantitasTotal: input.kuantitasTotal,
        satuan: input.satuan,
        tahun: input.tahun,
        formatBukti: input.formatBukti.map((fb, idx) => ({
          id: fb.id ?? `fb-new-${idx + 1}`,
          namaField: fb.namaField,
          tipeData: fb.tipeData,
          statusIsian: fb.statusIsian,
        })),
      };
      store[index] = updated;
      return updated;
    },
    remove: async (id) => {
      const idx = store.findIndex((t) => t.id === id);
      if (idx >= 0) store.splice(idx, 1);
    },
  };
}

describe("Master Target Module (SKP IKU/IKK/IKF/IKP)", () => {
  describe("masterTargetSchema validation", () => {
    it("validates a complete target with SKP category and dynamic formatBukti", () => {
      const res = masterTargetSchema.safeParse({
        kodeTarget: "IKU-01",
        kategori: "IKU",
        jenisHasil: "Utama",
        namaTarget: "Mahasiswa berprestasi di luar Program Studi",
        deskripsiIndikator: "30% dari total 405 mahasiswa aktif",
        kuantitasTotal: 121,
        satuan: "Mahasiswa",
        tahun: 2026,
        formatBukti: [
          { namaField: "Sertifikat", tipeData: "File", statusIsian: "Wajib" },
          { namaField: "Tautan", tipeData: "Tautan", statusIsian: "Opsional" },
        ],
      });
      expect(res.success).toBe(true);
    });

    it("rejects target without formatBukti or with zero quantity", () => {
      const res = masterTargetSchema.safeParse({
        kodeTarget: "T-06",
        kategori: "IKP",
        jenisHasil: "Tambahan",
        namaTarget: "Publikasi buku ajar",
        kuantitasTotal: 0,
        satuan: "Buku",
        tahun: 2026,
        formatBukti: [],
      });
      expect(res.success).toBe(false);
    });
  });

  describe("target.service business rules", () => {
    it("creates a new target and rejects duplicate kodeTarget (409 CONFLICT)", async () => {
      const deps = createInMemoryDeps();
      const created = await createMasterTarget(
        {
          kodeTarget: "IKK-01",
          kategori: "IKK",
          jenisHasil: "Utama",
          namaTarget: "Donasi alumni & mitra",
          deskripsiIndikator: "Minimal Rp10.000.000 per tahun",
          kuantitasTotal: 10000000,
          satuan: "Rupiah",
          tahun: 2026,
          formatBukti: [
            { namaField: "Berita Acara", tipeData: "File", statusIsian: "Wajib" },
          ],
        },
        deps,
      );

      expect(created.kodeTarget).toBe("IKK-01");
      expect(created.kategori).toBe("IKK");
      expect(created.formatBukti).toHaveLength(1);

      await expect(
        createMasterTarget(
          {
            kodeTarget: "IKK-01",
            kategori: "IKK",
            jenisHasil: "Utama",
            namaTarget: "Target duplikat",
            kuantitasTotal: 1,
            satuan: "Buku",
            tahun: 2026,
            formatBukti: [
              { namaField: "Judul", tipeData: "Teks", statusIsian: "Wajib" },
            ],
          },
          deps,
        ),
      ).rejects.toMatchObject({
        code: "CONFLICT",
        status: 409,
      });
    });

    it("updates an existing target and prevents deleting a target with assigned tickets", async () => {
      const deps = createInMemoryDeps([
        {
          id: "t-assigned",
          kodeTarget: "T-01",
          kategori: "IKU",
          jenisHasil: "Utama",
          namaTarget: "Publikasi artikel",
          deskripsiIndikator: null,
          kuantitasTotal: 5,
          kuantitasDitugaskan: 3,
          satuan: "Artikel",
          tahun: 2026,
          formatBukti: [
            {
              id: "fb-1",
              namaField: "Judul",
              tipeData: "Teks",
              statusIsian: "Wajib",
            },
          ],
        },
      ]);

      const updated = await updateMasterTarget(
        "t-assigned",
        {
          kodeTarget: "T-01",
          kategori: "IKF",
          jenisHasil: "Tambahan",
          namaTarget: "Publikasi artikel jurnal internasional",
          deskripsiIndikator: "Terindeks Scopus",
          kuantitasTotal: 6,
          satuan: "Artikel",
          tahun: 2026,
          formatBukti: [
            {
              id: "fb-1",
              namaField: "Judul Artikel",
              tipeData: "Teks",
              statusIsian: "Wajib",
            },
          ],
        },
        deps,
      );

      expect(updated.kuantitasTotal).toBe(6);
      expect(updated.kategori).toBe("IKF");
      expect(updated.jenisHasil).toBe("Tambahan");

      await expect(
        deleteMasterTarget("t-assigned", deps),
      ).rejects.toBeInstanceOf(AppError);
    });

    it("parses CSV template (IKU/IKK/IKF/IKP) and imports bulk targets while skipping duplicates", async () => {
      const parsed = parseMasterTargetCsv(MASTER_TARGET_CSV_TEMPLATE);
      expect(parsed).toHaveLength(5);
      expect(parsed.every((r) => Boolean(r.input))).toBe(true);

      const inputs = parsed.map((r) => r.input!);
      expect(inputs.map((i) => i.kategori)).toEqual([
        "IKU",
        "IKU",
        "IKK",
        "IKF",
        "IKP",
      ]);

      const deps = createInMemoryDeps();
      const firstRun = await importMasterTargetsBulk(inputs, deps);
      expect(firstRun.createdCount).toBe(5);
      expect(firstRun.skippedCount).toBe(0);

      // Impor kedua dengan data sama harus idempoten (skip semua kode yang sudah terdaftar)
      const secondRun = await importMasterTargetsBulk(inputs, deps);
      expect(secondRun.createdCount).toBe(0);
      expect(secondRun.skippedCount).toBe(5);
    });
  });
});
