// @vitest-environment node
import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import {
  hasDangerousRichText,
  sanitizeRichHtml,
  stripRichHtmlToPlainText,
} from "@/lib/rich-text";
import {
  generateDaftarHadirPdf,
  generateNotulensiPdf,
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

  it("generates a multi-page A4 PDF for Notulensi Rapat with nested Tiptap HTML and Lampiran Peserta", async () => {
    const rapatWithNotulensi: RapatItem = {
      ...SAMPLE_RAPAT,
      notulensi: {
        id: "not-1",
        agendaPembahasan:
          "<p>Rapat dibuka pada pukul 09.00 WIB oleh <strong>Ketua Program Studi RPL</strong>.</p>",
        halDibahas:
          "<ol><li><p><strong>Penyusunan Borang ASIIN</strong></p><ol><li><p>Pemetaan CPL dan CPMK setiap mata kuliah.</p></li><li><p>Pengumpulan portofolio asesmen mahasiswa.</p></li></ol></li><li><p><strong>Jadwal Visitasi</strong></p><ul><li><p>Simulasi internal dilaksanakan awal semester depan.</p></li></ul></li></ol>",
        keputusan:
          "<p>Seluruh dosen pengampu wajib mengumpulkan RPS berbasis OBE paling lambat akhir bulan.</p>",
        tindakLanjut:
          "<ol><li><p>Tim Kurikulum menyusun template portofolio.</p></li><li><p>Notulis membagikan hasil rapat ke seluruh dosen.</p></li></ol>",
        fileLampiran: null,
        statusNotulensi: "Final",
        dibuatOlehId: "dosen-indira",
        dibuatOlehNama: "Indira Maharani",
      },
    };

    const bytes = await generateNotulensiPdf(rapatWithNotulensi, KAPRODI);
    expect(bytes.byteLength).toBeGreaterThan(3000);
    expect(Buffer.from(bytes.slice(0, 5)).toString("ascii")).toBe("%PDF-");

    const parsed = await PDFDocument.load(bytes);
    // Minimal 2 halaman: Isi Notulensi (A–E + TTD) + Lampiran Daftar Peserta Rapat
    expect(parsed.getPageCount()).toBeGreaterThanOrEqual(2);
  });
});

describe("Rich HTML Sanitization for Notulensi (Tiptap)", () => {
  it("preserves safe Tiptap formatting tags and strips dangerous scripts/attributes", () => {
    const dirty =
      '<p onclick="alert(1)">Halo <strong>Tim RPL</strong><script>evil()</script></p><ol><li class="x"><p>Poin 1</p></li></ol>';
    expect(hasDangerousRichText(dirty)).toBe(true);

    const clean = sanitizeRichHtml(dirty);
    expect(clean).not.toContain("<script");
    expect(clean).not.toContain("onclick");
    expect(clean).not.toContain("class=");
    expect(clean).toContain("<strong>Tim RPL</strong>");
    expect(clean).toContain("<ol><li><p>Poin 1</p></li></ol>");
  });

  it("converts rich HTML cleanly to plain text for cards and follow-up tickets", () => {
    const html = "<ol><li><p><strong>Poin Satu</strong></p></li><li><p>Poin Dua</p></li></ol>";
    const plain = stripRichHtmlToPlainText(html);
    expect(plain).toContain("Poin Satu");
    expect(plain).toContain("Poin Dua");
    expect(plain).not.toContain("<");
  });
});
