// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import {
  canAccessRapat,
  generateKodePresensi,
  getRapatDetailForUser,
  listRapatForUser,
  redactKodePresensi,
  type RapatRepositoryDeps,
} from "../server/rapat.service";
import type { PesertaRapatItem, RapatItem } from "../types";

const RAPAT = {
  id: "r-1",
  notulisId: "notulis-1",
  kodePresensi: "482719",
  peserta: [{ dosenId: "dosen-x" } as PesertaRapatItem],
} as RapatItem;

const deps = {
  findAll: vi.fn().mockResolvedValue([RAPAT]),
  findById: vi.fn().mockResolvedValue(RAPAT),
} as unknown as RapatRepositoryDeps;

describe("redactKodePresensi", () => {
  it("menyembunyikan kode dari dosen biasa", () => {
    const res = redactKodePresensi(RAPAT, { id: "dosen-x", role: "Dosen" });
    expect(res.kodePresensi).toBe("");
  });

  it.each([
    ["Kaprodi", "kaprodi-1"],
    ["Admin", "admin-1"],
    ["Dosen", "notulis-1"],
  ] as const)("menampilkan kode untuk %s (%s)", (role, id) => {
    expect(redactKodePresensi(RAPAT, { id, role }).kodePresensi).toBe("482719");
  });

  it("tidak memutasi objek asal", () => {
    redactKodePresensi(RAPAT, { id: "dosen-x", role: "Dosen" });
    expect(RAPAT.kodePresensi).toBe("482719");
  });
});

describe("kode presensi pada respons rapat", () => {
  it("daftar rapat tidak membocorkan kode ke dosen non-notulis", async () => {
    const res = await listRapatForUser({ id: "dosen-x", role: "Dosen" }, undefined, deps);
    expect(res.every((r) => r.kodePresensi === "")).toBe(true);
  });

  it("detail rapat tidak membocorkan kode ke dosen non-notulis", async () => {
    const res = await getRapatDetailForUser("r-1", { id: "dosen-x", role: "Dosen" }, deps);
    expect(res.kodePresensi).toBe("");
  });

  it("detail rapat memberi kode ke Kaprodi", async () => {
    const res = await getRapatDetailForUser("r-1", { id: "k", role: "Kaprodi" }, deps);
    expect(res.kodePresensi).toBe("482719");
  });
});

describe("perlindungan IDOR pada akses rapat", () => {
  it("canAccessRapat menolak dosen yang bukan peserta maupun notulis", () => {
    expect(canAccessRapat(RAPAT, { id: "dosen-asing", role: "Dosen" })).toBe(false);
    expect(canAccessRapat(RAPAT, { id: "dosen-x", role: "Dosen" })).toBe(true);
    expect(canAccessRapat(RAPAT, { id: "notulis-1", role: "Dosen" })).toBe(true);
    expect(canAccessRapat(RAPAT, { id: "kaprodi-1", role: "Kaprodi" })).toBe(true);
  });

  it("listRapatForUser menyembunyikan rapat dari dosen yang bukan peserta/notulis", async () => {
    const res = await listRapatForUser({ id: "dosen-asing", role: "Dosen" }, undefined, deps);
    expect(res).toHaveLength(0);
  });

  it("getRapatDetailForUser menolak akses dosen non-peserta dengan 403 FORBIDDEN", async () => {
    await expect(
      getRapatDetailForUser("r-1", { id: "dosen-asing", role: "Dosen" }, deps),
    ).rejects.toMatchObject({
      code: "FORBIDDEN",
      status: 403,
    });
  });

  it("getRapatDetailForUser mengizinkan notulis dan menampilkan kode presensi", async () => {
    const res = await getRapatDetailForUser("r-1", { id: "notulis-1", role: "Dosen" }, deps);
    expect(res.kodePresensi).toBe("482719");
  });
});

describe("generateKodePresensi", () => {
  it("selalu menghasilkan 6 digit", () => {
    for (let i = 0; i < 200; i++) {
      expect(generateKodePresensi()).toMatch(/^\d{6}$/);
    }
  });
});
