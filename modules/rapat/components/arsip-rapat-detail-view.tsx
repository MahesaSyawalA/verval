"use client";

import { ChevronLeft, Download, Image as ImageIcon, Pencil, ZoomIn } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { isPrivilegedRole, type UserRole } from "@/config/roles";
import {
  Button,
  Card,
  ErrorState,
  ModalForm,
  Skeleton,
  StatusChip,
  UangBadge,
} from "@/components/ui";
import { stripRichHtmlToPlainText } from "@/lib/rich-text";
import { cn } from "@/lib/utils";
import { UploadDokumentasiModal } from "@/modules/dokumentasi";
import { useRapatDetail, useRapatList } from "../hooks/use-rapat";
import type { DokumentasiSnapshot } from "../types";
import { CreateAgendaModal } from "./create-agenda-modal";
import { PreviewNotulensiModal } from "./preview-notulensi-modal";
import { PreviewUndanganModal } from "./preview-undangan-modal";

export interface ArsipRapatDetailViewProps {
  rapatId: string;
  currentUserId?: string;
  currentUserRole?: UserRole;
}

function formatLongDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleDateString("id-ID", {
    weekday: "long",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatDokumentasiSubtitle(dokumentasi: DokumentasiSnapshot[]): string {
  if (dokumentasi.length === 0) {
    return "Belum ada foto dokumentasi";
  }

  const uniqueUploaders = Array.from(
    new Set(
      dokumentasi
        .map((d) => d.uploadedByNama?.split(",")[0]?.trim())
        .filter((name): name is string => Boolean(name)),
    ),
  );

  if (uniqueUploaders.length === 1) {
    return `${dokumentasi.length} foto · diunggah oleh ${uniqueUploaders[0]}`;
  }
  if (uniqueUploaders.length > 1) {
    return `${dokumentasi.length} foto · diunggah oleh ${uniqueUploaders.length} peserta`;
  }
  return `${dokumentasi.length} foto dokumentasi terunggah`;
}

export function ArsipRapatDetailView({
  rapatId,
  currentUserId,
  currentUserRole,
}: ArsipRapatDetailViewProps) {
  const { data: rapat, isLoading, isError, error, refetch } =
    useRapatDetail(rapatId);
  const { data: rapatListData } = useRapatList();
  const [previewUndanganOpen, setPreviewUndanganOpen] = useState(false);
  const [previewNotulensiOpen, setPreviewNotulensiOpen] = useState(false);
  const [editAgendaOpen, setEditAgendaOpen] = useState(false);
  const [uploadPhotoOpen, setUploadPhotoOpen] = useState(false);
  const canEditAgenda = Boolean(
    currentUserRole && isPrivilegedRole(currentUserRole),
  );
  const [lightboxPhoto, setLightboxPhoto] =
    useState<DokumentasiSnapshot | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-28 w-full rounded-3xl" />
        <Skeleton className="h-96 w-full rounded-3xl" />
      </div>
    );
  }

  if (isError || !rapat) {
    return (
      <ErrorState
        message={
          error instanceof Error
            ? error.message
            : "Detail arsip rapat tidak ditemukan."
        }
        onRetry={() => refetch()}
      />
    );
  }

  const isComplete = rapat.uangStatus.isComplete;
  const completedPartsCount = 4 - rapat.uangStatus.missing.length;
  const attendancePercent =
    rapat.totalPeserta > 0
      ? Math.round((rapat.hadirCount / rapat.totalPeserta) * 100)
      : 0;

  return (
    <div className="space-y-6">
      {/* Top Banner Card */}
      <Card className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <Link
              href="/arsip"
              className="inline-flex items-center gap-1 text-body-sm font-semibold text-brand hover:underline"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Arsip Rapat</span>
            </Link>
            <h2 className="font-heading text-h4 font-bold text-ink">
              {rapat.judulRapat}
            </h2>
            <p className="text-body-sm text-ink-muted">
              {formatLongDate(rapat.tanggal)} &middot; {rapat.waktuMulai}–
              {rapat.waktuSelesai} &middot; {rapat.lokasi} &middot;{" "}
              {rapat.hadirCount} dari {rapat.totalPeserta} dosen hadir &middot;
              Notulis: {rapat.notulisNama.split(",")[0]}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <div className="flex flex-col items-end gap-1.5">
              <UangBadge status={rapat.uangStatus} />
              <div className="flex items-center gap-2">
                <StatusChip
                  status={isComplete ? "Lengkap" : "Belum lengkap"}
                  tone={isComplete ? "success" : "warning"}
                />
                <span className="text-[12px] text-ink-muted">
                  {completedPartsCount} dari 4 bagian
                  {!isComplete
                    ? ` · kurang ${rapat.uangStatus.missing.join(", ")}`
                    : ""}
                </span>
              </div>
            </div>

            <Button
              variant="primary"
              size="md"
              leftIcon={<Download className="h-4 w-4" />}
              onClick={() => window.print()}
            >
              Unduh Paket Arsip
            </Button>
          </div>
        </div>
      </Card>

      {/* 2x2 Grid of U-A-N-G Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Card U: Undangan */}
        <Card className="p-6 flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary font-heading text-body-md font-bold text-white">
                  U
                </span>
                <div>
                  <h3 className="font-heading text-h6 font-bold text-ink">
                    Undangan
                  </h3>
                  <p className="text-[12px] text-ink-muted">
                    Dikirim otomatis dari agenda rapat
                  </p>
                </div>
              </div>
              <StatusChip
                status={rapat.uangStatus.U ? "Lengkap" : "Belum"}
                tone={rapat.uangStatus.U ? "success" : "warning"}
              />
            </div>

            <div className="rounded-2xl bg-surface p-4 space-y-2.5">
              <div className="flex items-center gap-2.5 border-b border-primary pb-2.5">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/assets/logos/upi-logos.png"
                  alt="Logo UPI"
                  className="h-9 w-9 shrink-0 object-contain"
                />
                <div>
                  <p className="font-heading text-[12px] font-bold text-ink">
                    UNIVERSITAS PENDIDIKAN INDONESIA
                  </p>
                  <p className="text-[11px] text-ink-muted">
                    Kampus UPI di Cibiru &middot; Rekayasa Perangkat Lunak
                  </p>
                </div>
              </div>
              <p className="text-[12px] text-ink">
                Nomor &nbsp;: {rapat.nomorSurat || "—"}
                <br />
                Perihal : Undangan {rapat.judulRapat}
                <br />
                Peserta : {rapat.totalPeserta} dosen &amp; staf diundang
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setPreviewUndanganOpen(true)}
              className="flex-1 rounded-2xl bg-primary-50 py-2.5 text-body-sm font-bold text-brand hover:bg-primary-100 transition-colors cursor-pointer"
            >
              Lihat Undangan
            </button>
            {canEditAgenda && (
              <button
                type="button"
                onClick={() => setEditAgendaOpen(true)}
                title="Edit agenda & peserta undangan"
                aria-label="Edit agenda dan peserta undangan"
                className="inline-flex h-10 items-center gap-1.5 rounded-2xl bg-surface px-3.5 text-body-sm font-bold text-ink hover:bg-primary-50 hover:text-brand transition-colors cursor-pointer"
              >
                <Pencil className="h-4 w-4" />
                <span>Edit</span>
              </button>
            )}
            <a
              href={`/api/rapat/${rapat.id}/undangan-pdf`}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Unduh PDF surat undangan"
              title="Unduh PDF surat undangan"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-50 text-brand hover:bg-primary hover:text-white transition-colors"
            >
              <Download className="h-4 w-4" />
            </a>
          </div>
        </Card>

        {/* Card A: Absensi */}
        <Card className="p-6 flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary font-heading text-body-md font-bold text-white">
                  A
                </span>
                <div>
                  <h3 className="font-heading text-h6 font-bold text-ink">
                    Absensi
                  </h3>
                  <p className="text-[12px] text-ink-muted">
                    {rapat.fileDaftarHadir
                      ? "Bukti daftar hadir bertanda tangan terunggah"
                      : "Daftar hadir cetak (+ 2 baris kosong) & rekap kehadiran"}
                  </p>
                </div>
              </div>
              <StatusChip
                status={rapat.uangStatus.A ? "Lengkap" : "Belum"}
                tone={rapat.uangStatus.A ? "success" : "warning"}
              />
            </div>

            <div className="rounded-2xl bg-surface p-4 space-y-3">
              <div className="grid grid-cols-4 gap-2.5">
                {[
                  {
                    label: "Hadir",
                    count: rapat.hadirCount,
                    tone: "success" as const,
                  },
                  {
                    label: "Izin",
                    count: rapat.izinCount,
                    tone: "primary" as const,
                  },
                  {
                    label: "Sakit",
                    count: rapat.sakitCount,
                    tone: "warning" as const,
                  },
                  {
                    label: "Belum",
                    count: rapat.belumHadirCount,
                    tone: "neutral" as const,
                  },
                ].map((box) => (
                  <div
                    key={box.label}
                    className="rounded-xl bg-card p-2.5 space-y-1 shadow-2xs"
                  >
                    <p className="font-heading text-h6 font-bold text-ink">
                      {box.count}
                    </p>
                    <StatusChip status={box.label} tone={box.tone} />
                  </div>
                ))}
              </div>

              <div className="h-2 w-full rounded-full bg-border-soft overflow-hidden">
                <div
                  className="h-full rounded-full bg-primary"
                  style={{ width: `${attendancePercent}%` }}
                />
              </div>

              <p className="text-[12px] text-ink-muted">
                {rapat.hadirCount} dari {rapat.totalPeserta} dosen hadir (
                {attendancePercent}%)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href={`/rapat/${rapat.id}`}
              className="flex-1 rounded-2xl bg-primary-50 py-2.5 text-center text-body-sm font-bold text-brand hover:bg-primary-100 transition-colors"
            >
              {rapat.fileDaftarHadir
                ? "Lihat Daftar Hadir & Bukti"
                : "Kelola Daftar Hadir"}
            </Link>
            <a
              href={`/api/rapat/${rapat.id}/daftar-hadir-pdf`}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Unduh PDF daftar hadir"
              title="Unduh PDF daftar hadir"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-50 text-brand hover:bg-primary hover:text-white transition-colors"
            >
              <Download className="h-4 w-4" />
            </a>
          </div>
        </Card>

        {/* Card N: Notulensi */}
        <Card className="p-6 flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary font-heading text-body-md font-bold text-white">
                  N
                </span>
                <div>
                  <h3 className="font-heading text-h6 font-bold text-ink">
                    Notulensi
                  </h3>
                  <p className="text-[12px] text-ink-muted">
                    {rapat.notulensi?.statusNotulensi ?? "Draf"} &middot;{" "}
                    {rapat.notulisNama.split(",")[0]}
                  </p>
                </div>
              </div>
              <StatusChip
                status={rapat.uangStatus.N ? "Lengkap" : "Belum"}
                tone={rapat.uangStatus.N ? "success" : "warning"}
              />
            </div>

            <div className="rounded-2xl bg-surface p-4 space-y-2.5 text-body-sm">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                  KEPUTUSAN
                </p>
                <p className="font-semibold text-ink line-clamp-3 whitespace-pre-line">
                  {rapat.notulensi?.keputusan
                    ? stripRichHtmlToPlainText(rapat.notulensi.keputusan)
                    : "Notulensi rapat belum difinalisasi oleh notulis."}
                </p>
              </div>
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-ink-muted">
                  TINDAK LANJUT
                </p>
                <p className="text-ink line-clamp-3 whitespace-pre-line">
                  {rapat.notulensi?.tindakLanjut
                    ? stripRichHtmlToPlainText(rapat.notulensi.tindakLanjut)
                    : "Silakan buka editor notulensi untuk melengkapi tindak lanjut."}
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setPreviewNotulensiOpen(true)}
              className="flex-1 rounded-2xl bg-primary-50 py-2.5 text-center text-body-sm font-bold text-brand hover:bg-primary-100 transition-colors cursor-pointer"
            >
              Preview Notulensi
            </button>
            <Link
              href={`/rapat/${rapat.id}/notulensi`}
              className="inline-flex h-10 items-center rounded-2xl bg-surface px-3.5 text-body-sm font-bold text-ink hover:bg-primary-50 hover:text-brand transition-colors"
            >
              Editor
            </Link>
            <a
              href={`/api/rapat/${rapat.id}/notulensi-pdf?download=1`}
              download
              aria-label="Unduh PDF notulensi"
              title="Unduh PDF Notulensi Rapat"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-50 text-brand hover:bg-primary hover:text-white transition-colors"
            >
              <Download className="h-4 w-4" />
            </a>
          </div>
        </Card>

        {/* Card G: Gambar */}
        <Card className="p-6 flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary font-heading text-body-md font-bold text-white">
                  G
                </span>
                <div>
                  <h3 className="font-heading text-h6 font-bold text-ink">
                    Gambar
                  </h3>
                  <p className="text-[12px] text-ink-muted">
                    {formatDokumentasiSubtitle(rapat.dokumentasi)}
                  </p>
                </div>
              </div>
              <StatusChip
                status={rapat.uangStatus.G ? "Lengkap" : "Belum ada"}
                tone={rapat.uangStatus.G ? "success" : "warning"}
              />
            </div>

            {rapat.dokumentasi.length > 0 ? (
              <div className="rounded-2xl bg-surface p-3.5 space-y-2">
                <div
                  className={cn(
                    "grid grid-cols-2 sm:grid-cols-4 gap-2.5",
                    rapat.dokumentasi.length > 4 &&
                      "max-h-[15.5rem] overflow-y-auto pr-1",
                  )}
                >
                  {rapat.dokumentasi.map((doc) => {
                    const isBroken = brokenImages[doc.id];
                    return (
                      <button
                        key={doc.id}
                        type="button"
                        onClick={() => setLightboxPhoto(doc)}
                        title={
                          doc.caption ||
                          (doc.uploadedByNama
                            ? `Diunggah oleh ${doc.uploadedByNama}`
                            : "Foto dokumentasi rapat")
                        }
                        className="group relative flex h-28 w-full items-center justify-center overflow-hidden rounded-2xl border border-border-soft bg-card text-ink-muted transition-all hover:border-primary hover:ring-2 hover:ring-primary/15 cursor-pointer"
                      >
                        {!isBroken ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={`/api/storage/${doc.fileGambar}`}
                            alt={doc.caption ?? "Foto dokumentasi rapat"}
                            onError={() =>
                              setBrokenImages((prev) => ({
                                ...prev,
                                [doc.id]: true,
                              }))
                            }
                            className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                          />
                        ) : (
                          <ImageIcon className="h-6 w-6" />
                        )}
                        <span className="pointer-events-none absolute inset-0 flex items-center justify-center bg-ink/0 opacity-0 transition-all group-hover:bg-ink/35 group-hover:opacity-100">
                          <ZoomIn className="h-5 w-5 text-white" />
                        </span>
                      </button>
                    );
                  })}
                </div>
                {rapat.dokumentasi.length > 4 && (
                  <p className="text-center text-[11px] text-ink-muted">
                    Menampilkan {rapat.dokumentasi.length} foto · gulir untuk melihat semua
                  </p>
                )}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center rounded-2xl bg-surface px-4 py-8 text-center space-y-1.5">
                <ImageIcon className="h-7 w-7 text-ink-muted" />
                <p className="font-heading text-body-sm font-bold text-ink">
                  Belum ada foto
                </p>
                <p className="text-[12px] text-ink-muted">
                  Notulis atau peserta rapat bisa mengunggah foto
                </p>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            {rapat.dokumentasi.some(
              (d) => currentUserId && d.uploadedById === currentUserId,
            ) ? (
              <button
                type="button"
                onClick={() => setUploadPhotoOpen(true)}
                className="flex-1 rounded-2xl bg-primary-50 py-2.5 text-body-sm font-bold text-brand hover:bg-primary-100 transition-colors cursor-pointer"
              >
                Ganti Foto Saya
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setUploadPhotoOpen(true)}
                className="flex-1 rounded-2xl bg-accent py-2.5 text-body-sm font-bold text-on-accent hover:bg-accent-500 transition-colors cursor-pointer"
              >
                Unggah Foto
              </button>
            )}
            {rapat.dokumentasi.length > 0 && (
              <button
                type="button"
                onClick={() => setLightboxPhoto(rapat.dokumentasi[0] ?? null)}
                aria-label="Lihat foto dokumentasi"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-50 text-brand hover:bg-primary hover:text-white transition-colors cursor-pointer"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
            )}
          </div>
        </Card>
      </div>

      <PreviewUndanganModal
        isOpen={previewUndanganOpen}
        onClose={() => setPreviewUndanganOpen(false)}
        data={{
          rapatId: rapat.id,
          judulRapat: rapat.judulRapat,
          nomorSurat: rapat.nomorSurat ?? undefined,
          tanggal: rapat.tanggal,
          waktuMulai: rapat.waktuMulai,
          waktuSelesai: rapat.waktuSelesai,
          lokasi: rapat.lokasi,
          format: rapat.format,
          deskripsiAgenda: rapat.deskripsiAgenda,
        }}
      />

      <PreviewNotulensiModal
        key={
          previewNotulensiOpen
            ? "arsip-notulensi-preview-open"
            : "arsip-notulensi-preview-closed"
        }
        isOpen={previewNotulensiOpen}
        onClose={() => setPreviewNotulensiOpen(false)}
        rapat={rapat}
        defaultTab="pdf"
      />

      <UploadDokumentasiModal
        key={uploadPhotoOpen ? `arsip-doc-${rapat.id}` : "arsip-doc-closed"}
        isOpen={uploadPhotoOpen}
        onClose={() => setUploadPhotoOpen(false)}
        rapat={rapat}
        currentUserId={currentUserId}
      />

      {canEditAgenda && (
        <CreateAgendaModal
          key={editAgendaOpen ? `edit-agenda-${rapat.id}` : "edit-agenda-closed"}
          isOpen={editAgendaOpen}
          onClose={() => setEditAgendaOpen(false)}
          userOptions={rapatListData?.userOptions ?? []}
          editingRapat={rapat}
        />
      )}

      <ModalForm
        isOpen={Boolean(lightboxPhoto)}
        onClose={() => setLightboxPhoto(null)}
        title="Preview Foto Dokumentasi"
        subtitle={
          lightboxPhoto?.uploadedByNama
            ? `Diunggah oleh ${lightboxPhoto.uploadedByNama}`
            : rapat.judulRapat
        }
        size="lg"
        footer={
          lightboxPhoto ? (
            <>
              <Button
                variant="outline"
                size="md"
                onClick={() => setLightboxPhoto(null)}
              >
                Tutup
              </Button>
              <a
                href={`/api/storage/${lightboxPhoto.fileGambar}`}
                download
                className="inline-flex h-11 items-center justify-center gap-2 rounded-2xl bg-primary px-5 text-body-sm font-bold text-white hover:bg-primary-700 transition-colors"
              >
                <Download className="h-4 w-4" />
                <span>Unduh Foto</span>
              </a>
            </>
          ) : undefined
        }
      >
        {lightboxPhoto && (
          <div className="space-y-3">
            <div className="overflow-hidden rounded-2xl border border-border-soft bg-surface flex items-center justify-center max-h-[60vh]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/api/storage/${lightboxPhoto.fileGambar}`}
                alt={lightboxPhoto.caption ?? "Foto dokumentasi rapat"}
                className="max-h-[60vh] w-auto object-contain"
              />
            </div>
            {lightboxPhoto.caption && (
              <p className="rounded-xl bg-surface px-4 py-2.5 text-body-sm text-ink">
                {lightboxPhoto.caption}
              </p>
            )}
          </div>
        )}
      </ModalForm>
    </div>
  );
}
