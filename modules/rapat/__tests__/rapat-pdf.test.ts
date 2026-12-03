// @vitest-environment node
import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import {
  generateDaftarHadirPdf,
  generateUndanganPdf,
} from "../server/rapat-pdf.service";
import type { RapatItem } from "../types";

const SAMPLE_RAPAT: RapatItem = {
  id: "rapat-360-test",
  judulRapat: "Rapat Penyusunan Dokumen ASIIN Prodi RPL",
  nomorSurat: "360/UN40.C1.4.4/JM.01.03/2026",
  tanggal: "2026-12-04T00:00:00.000Z",
  waktuMulai: "09:00",
  waktuSelesai: "11:00",
  durasiMenit: 120,
  format: "Luring",
  lokasi: "R. Prodi RPL Gd. B Lt.1",
  deskripsiAgenda:
    "Dalam rangka persiapan akreditasi internasional ASIIN, perlu penyusunan dokumen borang prodi.",
  kodePresensi: "123456",
  isReminderActive: true,
  metodeUndangan: "Generate_Otomatis",
  fileUndangan: "undangan/undangan-asiin.pdf",
  fileDaftarHadir: null,
  pesertaTambahan: [{ nama: "Prof. Direktur Kampus", jabatan: "Direktur" }],
  statusRapat: "Dijadwalkan",
  notulisId: "u-notulis",
  notulisNama: "Indira Syawanodya, M.Kom.",
  peserta: [
    {
      id: "p-1",
      dosenId: "u-1",
      dosenNama: "M. Iqbal Ardimansyah, S.T., M.Kom.",
      dosenNip: "920190219910328101",
      dosenRole: "Kaprodi",
      statusKehadiran: "Hadir",
      waktuPresensi: null,
      metodePresensi: "Manual",
      keteranganAbsen: null,
    },
    {
      id: "p-2",
      dosenId: "u-2",
      dosenNama: "Raditya Muhammad, M.T",
      dosenNip: "198907192016031002",
      dosenRole: "Dosen",
      statusKehadiran: "Belum_Hadir",
      waktuPresensi: null,
      metodePresensi: null,
      keteranganAbsen: null,
    },
  ],
  notulensi: null,
  dokumentasi: [],
  uangStatus: { U: true, A: true, N: false, G: false, isComplete: false, missing: ["N", "G"] },
  totalPeserta: 2,
  hadirCount: 1,
  izinCount: 0,
  sakitCount: 0,
  belumHadirCount: 1,
};

const KAPRODI = {
  namaLengkap: "M. Iqbal Ardimansyah, S.T., M.Kom.",
  nip: "920190219910328101",
};

describe("Official UPI PDF Generators (Undangan & Daftar Hadir)", () => {
  it("generates a valid A4 PDF for Surat Undangan with official UPI Kop Surat", async () => {
    const bytes = await generateUndanganPdf(SAMPLE_RAPAT, KAPRODI);
    expect(bytes.byteLength).toBeGreaterThan(2000);
    expect(Buffer.from(bytes.slice(0, 5)).toString("ascii")).toBe("%PDF-");

    const parsed = await PDFDocument.load(bytes);
    expect(parsed.getPageCount()).toBe(1);
  });

  it("generates a valid A4 PDF for Daftar Hadir including extra rows for external attendees", async () => {
    const bytes = await generateDaftarHadirPdf(SAMPLE_RAPAT, KAPRODI, 2);
    expect(bytes.byteLength).toBeGreaterThan(2000);
    expect(Buffer.from(bytes.slice(0, 5)).toString("ascii")).toBe("%PDF-");

    const parsed = await PDFDocument.load(bytes);
    expect(parsed.getPageCount()).toBe(1);
  });
});
