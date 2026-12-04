// @vitest-environment node
import { PDFDocument } from "pdf-lib";
import { describe, expect, it } from "vitest";
import {
  generateEvaluasiSkpPdf,
  generateMatriksPeranHasilPdf,
  generateRencanaSkpPdf,
} from "../server/skp-pdf.service";

describe("SKP PDF Generators (Matriks Peran Hasil & Evaluasi Kinerja SKP)", () => {
  it("generates a valid A4 Landscape PDF for Matriks Peran Hasil", async () => {
    const bytes = await generateMatriksPeranHasilPdf(
      [
        {
          kodeTarget: "IKU-01",
          kategori: "IKU",
          jenisHasil: "Utama",
          namaTarget:
            "Persentase mahasiswa Diploma dan Sarjana berprestasi di luar Program Studi",
          deskripsiIndikator:
            "30% dari total 405 mahasiswa aktif meraih prestasi tingkat regional, nasional, atau internasional.",
          targetNarasi: "30% dari total mahasiswa aktif.",
          kuantitasTotal: 121,
          satuan: "Mahasiswa",
          tahun: 2026,
          penanggungJawab: [
            { dosenNama: "Hendriyana, S.T., M.Kom.", kuantitasDitugaskan: 15 },
            { dosenNama: "Raditya Muhammad, M.T.", kuantitasDitugaskan: 20 },
          ],
        },
        {
          kodeTarget: "IKK-01",
          kategori: "IKK",
          jenisHasil: "Utama",
          namaTarget: "Jumlah donasi alumni & mitra",
          deskripsiIndikator: "Minimal Rp10.000.000 in cash / in kind.",
          kuantitasTotal: 10000000,
          satuan: "Rupiah",
          tahun: 2026,
          penanggungJawab: [
            {
              dosenNama: "Indira Syawanodya, M.Kom.",
              kuantitasDitugaskan: 10000000,
            },
          ],
        },
      ],
      2026,
    );

    expect(bytes.byteLength).toBeGreaterThan(2000);
    expect(Buffer.from(bytes.slice(0, 5)).toString("ascii")).toBe("%PDF-");

    const parsed = await PDFDocument.load(bytes);
    expect(parsed.getPageCount()).toBeGreaterThanOrEqual(1);
    const { width, height } = parsed.getPage(0).getSize();
    expect(width).toBeGreaterThan(height); // A4 Landscape
  });

  it("generates a valid A4 Landscape PDF for Evaluasi Kinerja SKP (Utama & Tambahan)", async () => {
    const bytes = await generateEvaluasiSkpPdf({
      tahun: 2026,
      dosen: {
        id: "dosen-hendri",
        namaLengkap: "Hendriyana, S.T., M.Kom.",
        nip: "920190219870504101",
        role: "Dosen",
      },
      perilakuKerja: {
        berorientasiPelayanan: {
          rating: "Sesuai_Ekspektasi",
          umpanBalik:
            "ybs sudah melakukan orientasi pelayanan sesuai dengan ekspektasi.",
        },
        akuntabel: {
          rating: "Sesuai_Ekspektasi",
          umpanBalik:
            "ybs bertanggung jawab dalam mengemban tugas pengembangan prodi RPL.",
        },
        kompeten: {
          rating: "Di_Atas_Ekspektasi",
          umpanBalik:
            "ybs aktif dalam kegiatan yang mendorong pengembangan pribadi.",
        },
        harmonis: {
          rating: "Sesuai_Ekspektasi",
          umpanBalik: "ybs menjaga suasana kerja yang harmonis dan kondusif.",
        },
        loyal: {
          rating: "Sesuai_Ekspektasi",
          umpanBalik: "ybs loyal dan memegang teguh gotong royong.",
        },
        adaptif: {
          rating: "Sesuai_Ekspektasi",
          umpanBalik: "ybs selalu memiliki inovasi dan bertindak proaktif.",
        },
        kolaboratif: {
          rating: "Sesuai_Ekspektasi",
          umpanBalik: "ybs selalu berkolaborasi dalam menyelesaikan tugas.",
        },
      },
      tickets: [
        {
          kodeTiket: "#TGT-001",
          kodeTarget: "IKU-01",
          kategori: "IKU",
          jenisHasil: "Utama",
          namaTarget: "Mahasiswa berprestasi di luar Program Studi",
          deskripsiIndikator: "Setiap dosen PA membimbing 15 mahasiswa.",
          kuantitasDitugaskan: 15,
          realisasiKuantitas: 12,
          satuan: "Mahasiswa",
          status: "Dikerjakan",
          ratingEkspektasi: "Di_Bawah_Ekspektasi",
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
          catatanKaprodi: "CATATAN PENUGASAN TIDAK BOLEH MUNCUL SEBAGAI UMPAN BALIK",
          buktiRingkasan: ["Sertifikat: https://spot.upi.edu/bukti"],
        },
        {
          kodeTiket: "#TGT-002",
          kodeTarget: "IKP-01",
          kategori: "IKP",
          jenisHasil: "Tambahan",
          namaTarget: "Pengelola jurnal ilmiah SEICT & TEKMULOGI",
          deskripsiIndikator: "Terbit tepat waktu 2 issue dalam 1 tahun.",
          kuantitasDitugaskan: 2,
          realisasiKuantitas: 2,
          satuan: "Issue",
          status: "Tercapai",
          ratingEkspektasi: "Sesuai_Ekspektasi",
          umpanBalikKaprodi:
            "Kaprodi: jurnal SEICT & TEKMULOGI terbit tepat waktu.",
          perilakuKerjaRatings: {
            berorientasiPelayanan: "Sesuai_Ekspektasi",
            akuntabel: "Sesuai_Ekspektasi",
            kompeten: "Sesuai_Ekspektasi",
            harmonis: "Sesuai_Ekspektasi",
            loyal: "Sesuai_Ekspektasi",
            adaptif: "Sesuai_Ekspektasi",
            kolaboratif: "Sesuai_Ekspektasi",
          },
          catatanKaprodi: null,
          buktiRingkasan: ["Tautan: https://ejournal.upi.edu/index.php/SEICT"],
        },
      ],
    });

    expect(bytes.byteLength).toBeGreaterThan(2000);
    expect(Buffer.from(bytes.slice(0, 5)).toString("ascii")).toBe("%PDF-");

    const parsed = await PDFDocument.load(bytes);
    expect(parsed.getPageCount()).toBeGreaterThanOrEqual(1);
    const { width, height } = parsed.getPage(0).getSize();
    expect(width).toBeGreaterThan(height); // A4 Landscape
    expect(parsed.getPageCount()).toBeGreaterThanOrEqual(2);
  });

  it("generates a multi-page A4 Landscape PDF for Rencana SKP Dosen (Utama, Tambahan, BerAKHLAK, Lampiran)", async () => {
    const bytes = await generateRencanaSkpPdf({
      tahun: 2026,
      dosen: {
        id: "dosen-hendri",
        namaLengkap: "Hendriyana, S.T., M.Kom.",
        nip: "920190219870504101",
        role: "Dosen",
      },
      perilakuKerja: {
        berorientasiPelayanan: {
          rating: "Sesuai_Ekspektasi",
          umpanBalik:
            "ybs sudah melakukan orientasi pelayanan sesuai dengan ekspektasi.",
        },
        akuntabel: {
          rating: "Sesuai_Ekspektasi",
          umpanBalik:
            "ybs bertanggung jawab dalam mengemban tugas pengembangan prodi RPL.",
        },
        kompeten: {
          rating: "Di_Atas_Ekspektasi",
          umpanBalik:
            "ybs aktif dalam kegiatan yang mendorong pengembangan pribadi.",
        },
        harmonis: {
          rating: "Sesuai_Ekspektasi",
          umpanBalik: "ybs menjaga suasana kerja yang harmonis dan kondusif.",
        },
        loyal: {
          rating: "Sesuai_Ekspektasi",
          umpanBalik: "ybs loyal dan memegang teguh gotong royong.",
        },
        adaptif: {
          rating: "Sesuai_Ekspektasi",
          umpanBalik: "ybs selalu memiliki inovasi dan bertindak proaktif.",
        },
        kolaboratif: {
          rating: "Sesuai_Ekspektasi",
          umpanBalik: "ybs selalu berkolaborasi dalam menyelesaikan tugas.",
        },
      },
      tickets: [
        {
          kodeTiket: "#TGT-001",
          kodeTarget: "IKU-01",
          kategori: "IKU",
          jenisHasil: "Utama",
          namaTarget: "Mahasiswa berprestasi di luar Program Studi",
          deskripsiIndikator:
            "Persentase mahasiswa aktif yang meraih prestasi regional/nasional/internasional.",
          targetNarasi: "30% dari total mahasiswa aktif.",
          kuantitasTargetTotal: 121,
          kuantitasDitugaskan: 15,
          realisasiKuantitas: null,
          satuan: "Mahasiswa",
          status: "Ditugaskan",
          ratingEkspektasi: null,
          umpanBalikKaprodi: null,
          perilakuKerjaRatings: {
            berorientasiPelayanan: null,
            akuntabel: null,
            kompeten: null,
            harmonis: null,
            loyal: null,
            adaptif: null,
            kolaboratif: null,
          },
          catatanKaprodi: "Setiap Dosen PA membimbing 15 mahasiswa berprestasi.",
          buktiRingkasan: [],
        },
        {
          kodeTiket: "#TGT-002",
          kodeTarget: "IKP-01",
          kategori: "IKP",
          jenisHasil: "Tambahan",
          namaTarget: "Menjadi pengurus / editorial board jurnal SEICT",
          deskripsiIndikator: "Jurnal terbit tepat waktu 2 issue dalam 1 tahun.",
          targetNarasi: "Terbit 2 issue (Juni & Desember 2026).",
          kuantitasTargetTotal: 2,
          kuantitasDitugaskan: 2,
          realisasiKuantitas: null,
          satuan: "Issue",
          status: "Ditugaskan",
          ratingEkspektasi: null,
          umpanBalikKaprodi: null,
          perilakuKerjaRatings: {
            berorientasiPelayanan: null,
            akuntabel: null,
            kompeten: null,
            harmonis: null,
            loyal: null,
            adaptif: null,
            kolaboratif: null,
          },
          catatanKaprodi: null,
          buktiRingkasan: [],
        },
      ],
    });

    expect(bytes.byteLength).toBeGreaterThan(3000);
    expect(Buffer.from(bytes.slice(0, 5)).toString("ascii")).toBe("%PDF-");

    const parsed = await PDFDocument.load(bytes);
    // Minimal 2 halaman: Rencana SKP + BerAKHLAK + Lampiran SKP di halaman baru
    expect(parsed.getPageCount()).toBeGreaterThanOrEqual(2);
    const { width, height } = parsed.getPage(0).getSize();
    expect(width).toBeGreaterThan(height);
  });
});
