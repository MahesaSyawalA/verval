"use client";

import { Download, ExternalLink, Eye, FileText } from "lucide-react";
import { useState } from "react";
import { Button, ModalForm } from "@/components/ui";
import { sanitizeRichHtml } from "@/lib/rich-text";
import { cn } from "@/lib/utils";
import type { RapatItem } from "../types";

export interface PreviewNotulensiDraftOverride {
  agendaPembahasan: string;
  halDibahas: string;
  keputusan: string;
  tindakLanjut: string;
}

export interface PreviewNotulensiModalProps {
  isOpen: boolean;
  onClose: () => void;
  rapat: RapatItem;
  draftOverride?: PreviewNotulensiDraftOverride;
  defaultTab?: "dokumen" | "pdf";
}

function formatLongIndonesianDate(dateStr: string): string {
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return dateStr;
  return date.toLocaleDateString("id-ID", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

function formatShortIndonesianDate(dateStr: string): string {
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return dateStr;
  return date.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

function formatRichHtmlForPreview(raw: string, fallback: string): string {
  const cleaned = sanitizeRichHtml(raw);
  if (!cleaned || !cleaned.replace(/<[^>]*>/g, "").trim()) {
    return `<p>${fallback}</p>`;
  }
  if (!/<(p|ol|ul|li|strong|em|br)\b/i.test(cleaned)) {
    return cleaned
      .split(/\r?\n/)
      .filter((line) => line.trim().length > 0)
      .map((line) => `<p>${line}</p>`)
      .join("");
  }
  return cleaned;
}

export function PreviewNotulensiModal({
  isOpen,
  onClose,
  rapat,
  draftOverride,
  defaultTab = "dokumen",
}: PreviewNotulensiModalProps) {
  const [activeTab, setActiveTab] = useState<"dokumen" | "pdf">(defaultTab);

  const agendaPembahasan =
    draftOverride?.agendaPembahasan ??
    rapat.notulensi?.agendaPembahasan ??
    rapat.deskripsiAgenda ??
    "";
  const halDibahas =
    draftOverride?.halDibahas ?? rapat.notulensi?.halDibahas ?? "";
  const keputusan =
    draftOverride?.keputusan ?? rapat.notulensi?.keputusan ?? "";
  const tindakLanjut =
    draftOverride?.tindakLanjut ?? rapat.notulensi?.tindakLanjut ?? "";

  const pesertaHadir = rapat.peserta.filter(
    (p) => p.statusKehadiran === "Hadir",
  );
  const daftarPesertaLampiran =
    pesertaHadir.length > 0 ? pesertaHadir : rapat.peserta;

  const pdfInlineUrl = `/api/rapat/${rapat.id}/notulensi-pdf`;
  const pdfDownloadUrl = `/api/rapat/${rapat.id}/notulensi-pdf?download=1`;

  return (
    <ModalForm
      isOpen={isOpen}
      onClose={onClose}
      title="Preview Notulensi Rapat"
      subtitle="Format resmi Program Studi Rekayasa Perangkat Lunak UPI Cibiru"
      size="lg"
      footer={
        <>
          <Button variant="outline" size="md" onClick={onClose}>
            Tutup
          </Button>
          <a
            href={pdfInlineUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl border border-border-default bg-card px-4 text-body-sm font-bold text-ink hover:bg-primary-50 hover:text-brand transition-colors"
          >
            <ExternalLink className="h-4 w-4" />
            <span>Buka di Tab Baru</span>
          </a>
          <a
            href={pdfDownloadUrl}
            download
            className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-2xl bg-primary px-5 text-body-sm font-bold text-white hover:bg-primary-700 transition-colors"
          >
            <Download className="h-4 w-4" />
            <span>Unduh PDF Notulensi</span>
          </a>
        </>
      }
    >
      <div className="space-y-4">
        {/* Tab Switcher: Preview Dokumen vs Preview PDF Asli */}
        <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-surface p-1.5">
          <button
            type="button"
            onClick={() => setActiveTab("dokumen")}
            className={cn(
              "inline-flex items-center justify-center gap-2 rounded-xl py-2 text-body-sm font-semibold transition-colors cursor-pointer",
              activeTab === "dokumen"
                ? "bg-primary text-white shadow-xs"
                : "text-ink-muted hover:text-ink",
            )}
          >
            <FileText className="h-4 w-4" />
            <span>Preview Dokumen</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("pdf")}
            className={cn(
              "inline-flex items-center justify-center gap-2 rounded-xl py-2 text-body-sm font-semibold transition-colors cursor-pointer",
              activeTab === "pdf"
                ? "bg-primary text-white shadow-xs"
                : "text-ink-muted hover:text-ink",
            )}
          >
            <Eye className="h-4 w-4" />
            <span>Preview PDF Asli</span>
          </button>
        </div>

        {activeTab === "pdf" ? (
          <div className="space-y-2.5">
            {draftOverride && (
              <p className="rounded-xl bg-accent-100/70 px-3.5 py-2 text-[12px] text-warning-ink">
                PDF Asli menampilkan versi notulensi terakhir yang telah disimpan ke
                server. Klik <strong>Simpan Draf</strong> terlebih dahulu jika Anda
                baru saja mengubah isi notulensi.
              </p>
            )}
            <div className="overflow-hidden rounded-2xl border border-border-soft bg-surface">
              <iframe
                src={pdfInlineUrl}
                title={`Preview PDF Notulensi ${rapat.judulRapat}`}
                className="h-[62vh] w-full"
              />
            </div>
          </div>
        ) : (
          <div className="rounded-3xl bg-surface p-4 sm:p-5">
            <div className="rounded-2xl border border-border-soft bg-card p-6 sm:p-8 space-y-5 shadow-xs font-serif text-ink">
              {/* Kop Surat Resmi UPI Cibiru */}
              <div className="flex items-center gap-4 border-b-[2.5px] border-ink pb-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/assets/logos/upi-logos.png"
                  alt="Logo Universitas Pendidikan Indonesia"
                  className="h-16 w-16 shrink-0 object-contain"
                />
                <div className="flex-1 text-center leading-tight">
                  <p className="text-[13px] tracking-wide">
                    KEMENTERIAN PENDIDIKAN TINGGI, SAINS,
                  </p>
                  <p className="text-[13px] tracking-wide">DAN TEKNOLOGI</p>
                  <p className="text-[13px] tracking-wide">
                    UNIVERSITAS PENDIDIKAN INDONESIA
                  </p>
                  <p className="text-[13px] font-bold tracking-wide">
                    REKAYASA PERANGKAT LUNAK
                  </p>
                  <p className="mt-0.5 text-[10.5px]">
                    Jalan Raya Cibiru Km. 15 Bandung 40393 Telepon: (022) 7801840,
                  </p>
                  <p className="text-[10.5px]">
                    Laman http://kd-cibiru.upi.edu; surel/<i>e-mail</i>:
                    kampus_cibiru@upi.edu
                  </p>
                </div>
              </div>

              {/* Judul Dokumen */}
              <div className="text-center space-y-0.5">
                <p className="text-[15px] font-bold tracking-wide underline">
                  NOTULENSI RAPAT
                </p>
                <p className="text-[13px] font-semibold">{rapat.judulRapat}</p>
              </div>

              {/* Meta Rapat */}
              <dl className="grid grid-cols-[110px_1fr] gap-y-1 text-[13px]">
                <dt>Hari / Tanggal</dt>
                <dd>: {formatLongIndonesianDate(rapat.tanggal)}</dd>
                <dt>Waktu</dt>
                <dd>
                  : {rapat.waktuMulai} – {rapat.waktuSelesai} WIB
                </dd>
                <dt>Tempat</dt>
                <dd>
                  : {rapat.lokasi} ({rapat.format})
                </dd>
                <dt>Pimpinan Rapat</dt>
                <dd>: M. Iqbal Ardimansyah, S.T., M.Kom.</dd>
                <dt>Notulis</dt>
                <dd>: {rapat.notulisNama}</dd>
              </dl>

              {/* Bagian A–E */}
              <div className="space-y-4 text-[13px] leading-relaxed">
                <section className="space-y-1">
                  <h4 className="font-bold">A. Pembukaan</h4>
                  <div
                    className="notulensi-prose pl-4"
                    dangerouslySetInnerHTML={{
                      __html: formatRichHtmlForPreview(
                        agendaPembahasan,
                        "Belum ada catatan pembukaan rapat.",
                      ),
                    }}
                  />
                </section>

                <section className="space-y-1">
                  <h4 className="font-bold">B. Pembahasan</h4>
                  <div
                    className="notulensi-prose pl-4"
                    dangerouslySetInnerHTML={{
                      __html: formatRichHtmlForPreview(
                        halDibahas,
                        "Belum ada catatan pembahasan rapat.",
                      ),
                    }}
                  />
                </section>

                <section className="space-y-1">
                  <h4 className="font-bold">C. Hasil dan Kesimpulan Rapat</h4>
                  <div
                    className="notulensi-prose pl-4"
                    dangerouslySetInnerHTML={{
                      __html: formatRichHtmlForPreview(
                        keputusan,
                        "Belum ada hasil dan kesimpulan rapat.",
                      ),
                    }}
                  />
                </section>

                <section className="space-y-1">
                  <h4 className="font-bold">D. Tindak Lanjut</h4>
                  <div
                    className="notulensi-prose pl-4"
                    dangerouslySetInnerHTML={{
                      __html: formatRichHtmlForPreview(
                        tindakLanjut,
                        "Belum ada rencana tindak lanjut.",
                      ),
                    }}
                  />
                </section>

                <section className="space-y-1">
                  <h4 className="font-bold">E. Penutup</h4>
                  <p className="pl-4 text-justify">
                    Rapat ditutup pada pukul {rapat.waktuSelesai} WIB dengan ucapan
                    terima kasih atas partisipasi seluruh peserta rapat.
                  </p>
                </section>
              </div>

              {/* Blok Tanda Tangan */}
              <div className="flex justify-end pt-3">
                <div className="w-60 text-[13px] leading-snug">
                  <p>Bandung, {formatShortIndonesianDate(rapat.tanggal)}</p>
                  <p>Ketua Program Studi RPL,</p>
                  <div className="h-14" />
                  <p className="font-bold">M. Iqbal Ardimansyah, S.T., M.Kom.</p>
                  <p className="text-[12px]">NIP. 920190219910328101</p>
                </div>
              </div>

              {/* Lampiran: Daftar Peserta Rapat */}
              <div className="border-t border-dashed border-border-default pt-4 space-y-2.5">
                <p className="text-[13px] font-bold">
                  Lampiran: Daftar Peserta Rapat ({daftarPesertaLampiran.length +
                    rapat.pesertaTambahan.length}{" "}
                  peserta)
                </p>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-[12px]">
                    <thead>
                      <tr className="bg-surface text-left">
                        <th className="border border-border-default px-2.5 py-1.5 w-10">
                          No
                        </th>
                        <th className="border border-border-default px-2.5 py-1.5">
                          Nama Peserta
                        </th>
                        <th className="border border-border-default px-2.5 py-1.5">
                          NIP / Jabatan
                        </th>
                        <th className="border border-border-default px-2.5 py-1.5 w-24">
                          Status
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {daftarPesertaLampiran.map((p, idx) => (
                        <tr key={p.id}>
                          <td className="border border-border-default px-2.5 py-1.5 text-center">
                            {idx + 1}
                          </td>
                          <td className="border border-border-default px-2.5 py-1.5">
                            {p.dosenNama}
                          </td>
                          <td className="border border-border-default px-2.5 py-1.5">
                            {p.dosenNip || p.dosenRole}
                          </td>
                          <td className="border border-border-default px-2.5 py-1.5">
                            {p.statusKehadiran === "Belum_Hadir"
                              ? "Terundang"
                              : p.statusKehadiran}
                          </td>
                        </tr>
                      ))}
                      {rapat.pesertaTambahan.map((extra, idx) => (
                        <tr key={`extra-${idx}`}>
                          <td className="border border-border-default px-2.5 py-1.5 text-center">
                            {daftarPesertaLampiran.length + idx + 1}
                          </td>
                          <td className="border border-border-default px-2.5 py-1.5">
                            {extra.nama}
                          </td>
                          <td className="border border-border-default px-2.5 py-1.5">
                            {extra.jabatan ?? "Peserta Tambahan"}
                          </td>
                          <td className="border border-border-default px-2.5 py-1.5">
                            Hadir
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}

        <p className="text-[12px] text-ink-muted">
          PDF Notulensi Rapat resmi dengan kop surat UPI Cibiru, format bagian A–E,
          dan lampiran daftar peserta dibuat otomatis dari data rapat ini.
        </p>
      </div>
    </ModalForm>
  );
}
