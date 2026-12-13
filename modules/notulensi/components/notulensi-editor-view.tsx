"use client";

import { Download, Eye, TicketPlus } from "lucide-react";
import { useState } from "react";
import { Alert, Button, Card, ErrorState, RichTextEditor, Skeleton, StatusChip, TextAreaSkeleton, alertToast } from "@/components/ui";
import { getErrorMessage } from "@/lib/http";
import {
  hasDangerousRichText,
  sanitizeRichHtml,
  stripRichHtmlToPlainText,
} from "@/lib/rich-text";
import { cn, getInitials } from "@/lib/utils";
import { UploadDokumentasiModal } from "@/modules/dokumentasi";
import {
  PreviewNotulensiModal,
  type RapatItem,
  useRapatDetail,
} from "@/modules/rapat";
import { useSaveNotulensi } from "../hooks/use-notulensi";
import { saveNotulensiSchema } from "../schemas/notulensi.schema";
import type { StatusNotulensiType } from "../types";
import { TindakLanjutTiketModal } from "./tindak-lanjut-tiket-modal";

export interface NotulensiEditorViewProps {
  rapatId: string;
  currentUserId: string;
  onOpenUploadDokumentasi?: () => void;
}

function formatLongDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleDateString("id-ID", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

function NotulensiEditorForm({
  rapat,
  currentUserId,
  onOpenUploadDokumentasi,
}: {
  rapat: RapatItem;
  currentUserId: string;
  onOpenUploadDokumentasi?: () => void;
}) {
  const saveMutation = useSaveNotulensi(rapat.id);

  const [agendaPembahasan, setAgendaPembahasan] = useState(
    () => rapat.notulensi?.agendaPembahasan ?? rapat.deskripsiAgenda ?? "",
  );
  const [halDibahas, setHalDibahas] = useState(
    () => rapat.notulensi?.halDibahas ?? "",
  );
  const [keputusan, setKeputusan] = useState(
    () => rapat.notulensi?.keputusan ?? "",
  );
  const [tindakLanjut, setTindakLanjut] = useState(
    () => rapat.notulensi?.tindakLanjut ?? "",
  );
  const [previewOpen, setPreviewOpen] = useState(false);
  const [followUpModalOpen, setFollowUpModalOpen] = useState(false);

  const currentStatus: StatusNotulensiType =
    rapat.notulensi?.statusNotulensi ?? "Draf";
  const isFinal = currentStatus === "Final";
  const isNotulis = rapat.notulisId === currentUserId;
  const canEdit = isNotulis && !isFinal;

  async function handleSave(statusNotulensi: StatusNotulensiType) {

    const richFields = [agendaPembahasan, halDibahas, keputusan, tindakLanjut];
    if (richFields.some((val) => hasDangerousRichText(val))) {
      alertToast.error(
        "Isian notulensi mengandung markup atau skrip yang tidak diperbolehkan.",
      );
      return;
    }

    const cleanOrEmpty = (raw: string) => {
      const cleaned = sanitizeRichHtml(raw);
      return stripRichHtmlToPlainText(cleaned).length > 0 ? cleaned : "";
    };

    const parsed = saveNotulensiSchema.safeParse({
      agendaPembahasan: cleanOrEmpty(agendaPembahasan),
      halDibahas: cleanOrEmpty(halDibahas),
      keputusan: cleanOrEmpty(keputusan),
      tindakLanjut: cleanOrEmpty(tindakLanjut),
      statusNotulensi,
    });

    if (!parsed.success) {
      alertToast.error(
        parsed.error.issues[0]?.message ?? "Isian notulensi belum lengkap.",
      );
      return;
    }

    try {
      await saveMutation.mutateAsync(parsed.data);
      alertToast.success(
        statusNotulensi === "Final"
          ? "Notulensi berhasil difinalisasi dan disimpan ke Arsip Rapat."
          : "Draf notulensi berhasil disimpan.",
      );
    } catch (err) {
      alertToast.error(
        getErrorMessage(err, "Gagal menyimpan notulensi."),
      );
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left Column (8 cols): Editor Notulensi */}
      <div className="lg:col-span-8">
        <Card className="p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="font-heading text-h4 font-bold text-ink">
                Notulensi Rapat
              </h2>
              <p className="mt-1 text-body-sm text-ink-muted">
                {rapat.judulRapat} &middot; {formatLongDate(rapat.tanggal)}{" "}
                &middot; {rapat.waktuMulai}–{rapat.waktuSelesai}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setPreviewOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-full border border-border-default bg-card px-3.5 py-1.5 text-[12px] font-semibold text-ink hover:bg-primary-50 hover:text-brand transition-colors cursor-pointer"
              >
                <Eye className="h-3.5 w-3.5" />
                Preview PDF
              </button>
              <a
                href={`/api/rapat/${rapat.id}/notulensi-pdf?download=1`}
                download
                className="inline-flex items-center gap-1.5 rounded-full bg-primary-50 px-3.5 py-1.5 text-[12px] font-semibold text-brand hover:bg-primary hover:text-white transition-colors"
              >
                <Download className="h-3.5 w-3.5" />
                Unduh PDF
              </a>
              <StatusChip
                status={currentStatus}
                tone={isFinal ? "success" : "warning"}
              />
            </div>
          </div>

          {/* Mode Tabs */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5 rounded-2xl bg-surface p-1.5">
            <button
              type="button"
              className="rounded-xl bg-primary py-2.5 text-body-sm font-semibold text-white shadow-xs"
            >
              Ketik via template
            </button>
            <div className="flex items-center justify-center gap-2 rounded-xl py-2.5 text-body-sm font-medium text-ink-muted">
              <span>Voice-to-text</span>
              <span className="rounded-full bg-accent-100 px-2.5 py-0.5 text-[11px] font-bold text-warning-ink">
                Segera hadir
              </span>
            </div>
            <div className="flex items-center justify-center rounded-xl py-2.5 text-body-sm font-medium text-ink-muted">
              Unggah PPT
            </div>
          </div>

          {/* Template Document Box */}
          <div className="rounded-2xl border border-border-soft bg-card p-6 space-y-5">
            {/* Header Kop UPI */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-primary pb-4">
              <div className="flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/assets/logos/upi-logos.png"
                  alt="Logo UPI"
                  className="h-11 w-11 shrink-0 object-contain"
                />
                <div>
                  <p className="font-heading text-body-sm font-bold text-ink">
                    UNIVERSITAS PENDIDIKAN INDONESIA
                  </p>
                  <p className="text-[12px] text-ink-muted">
                    Kampus UPI di Cibiru &middot; Program Studi Rekayasa Perangkat Lunak
                  </p>
                </div>
              </div>
              <span className="rounded-full bg-primary-50 px-3.5 py-1 text-[11px] font-bold text-brand">
                NOTULENSI RAPAT
              </span>
            </div>

            {/* Meta Jadwal */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-body-sm">
              <div>
                <p className="text-[12px] text-ink-muted">Hari/Tanggal</p>
                <p className="font-semibold text-ink">
                  {formatLongDate(rapat.tanggal)}
                </p>
              </div>
              <div>
                <p className="text-[12px] text-ink-muted">Waktu</p>
                <p className="font-semibold text-ink">
                  {rapat.waktuMulai.replace(":", ".")} –{" "}
                  {rapat.waktuSelesai.replace(":", ".")} WIB
                </p>
              </div>
              <div>
                <p className="text-[12px] text-ink-muted">Tempat</p>
                <p className="font-semibold text-ink">{rapat.lokasi}</p>
              </div>
            </div>

            {/* Ringkasan Hadir */}
            <div className="flex flex-wrap items-center gap-3">
              <StatusChip
                status={`${rapat.hadirCount} hadir dari ${rapat.totalPeserta} diundang`}
                tone="success"
              />
              <span className="text-[12px] text-ink-muted">
                Daftar hadir terisi otomatis dari presensi
              </span>
            </div>

            {/* Rich Text Editors sesuai struktur Notulensi Resmi UPI (A–D) */}
            <div className="space-y-4">
              <RichTextEditor
                id="notulensi-agenda"
                label="A. Pembukaan"
                labelClassName="font-semibold"
                placeholder="Tuliskan pembukaan rapat, sambutan pimpinan rapat, dan pengantar agenda..."
                minHeightClassName="min-h-[100px]"
                disabled={!canEdit || saveMutation.isPending}
                value={agendaPembahasan}
                onChange={setAgendaPembahasan}
              />

              <RichTextEditor
                id="notulensi-hal-dibahas"
                label="B. Pembahasan"
                labelClassName="font-semibold"
                placeholder="Tuliskan poin-poin pembahasan rapat. Gunakan Daftar Bernomor (1, 2, 3) dan tombol Tambah Indentasi untuk sub-poin (a, b, c)..."
                helperText="Gunakan Daftar Bernomor + tombol Tambah Indentasi (→) untuk membuat sub-poin otomatis (1. → a., b., c.) sesuai format PDF resmi."
                minHeightClassName="min-h-[180px]"
                disabled={!canEdit || saveMutation.isPending}
                value={halDibahas}
                onChange={setHalDibahas}
              />

              <RichTextEditor
                id="notulensi-keputusan"
                label="C. Hasil dan Kesimpulan Rapat"
                labelClassName="font-semibold"
                placeholder="Tuliskan keputusan dan kesimpulan utama yang disepakati dalam rapat..."
                minHeightClassName="min-h-[120px]"
                disabled={!canEdit || saveMutation.isPending}
                value={keputusan}
                onChange={setKeputusan}
              />

              <RichTextEditor
                id="notulensi-tindak-lanjut"
                label="D. Tindak Lanjut"
                labelClassName="font-semibold"
                placeholder="Tuliskan rencana tindak lanjut, penanggung jawab, dan tenggat waktu pelaksanaan..."
                minHeightClassName="min-h-[120px]"
                disabled={!canEdit || saveMutation.isPending}
                value={tindakLanjut}
                onChange={setTindakLanjut}
              />
            </div>

            <div className="flex justify-end text-body-sm text-ink-muted">
              <span>
                Notulis:{" "}
                <strong className="font-semibold text-ink">
                  {rapat.notulisNama}
                </strong>
              </span>
            </div>
          </div>

          {!isNotulis && (
            <Alert status="info" role="status">
              Hanya notulis yang ditunjuk ({rapat.notulisNama}) yang dapat
              mengubah isi notulensi ini.
            </Alert>
          )}


          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Button
              variant="outline"
              size="md"
              fullWidth
              disabled={!canEdit}
              isLoading={saveMutation.isPending}
              onClick={() => void handleSave("Draf")}
            >
              Simpan Draf
            </Button>
            <Button
              variant="primary"
              size="md"
              fullWidth
              disabled={!canEdit}
              isLoading={saveMutation.isPending}
              onClick={() => void handleSave("Final")}
            >
              Finalisasi &amp; Simpan ke Arsip
            </Button>
          </div>
        </Card>
      </div>

      {/* Right Column (4 cols): Notulis + Kelengkapan UANG + Foto Dokumentasi */}
      <div className="lg:col-span-4 space-y-6">
        <Card className="p-6 space-y-3">
          <h3 className="font-heading text-h6 font-bold text-ink">Notulis</h3>
          <div className="flex items-center gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent font-heading text-body-md font-bold text-on-accent">
              {getInitials(rapat.notulisNama).slice(0, 1)}
            </span>
            <div>
              <p className="font-heading text-body-md font-bold text-ink">
                {rapat.notulisNama}
              </p>
              <p className="text-[12px] text-ink-muted">
                {isNotulis ? "Anda · ditunjuk Kaprodi" : "Ditunjuk Kaprodi"}
              </p>
            </div>
          </div>
        </Card>

        <Card className="p-6 space-y-4">
          <h3 className="font-heading text-h6 font-bold text-ink">
            Kelengkapan UANG
          </h3>

          <ul className="space-y-3 text-body-sm">
            {[
              {
                code: "U",
                title: "Undangan",
                sub: rapat.uangStatus.U
                  ? `Tersedia (${new Date(rapat.tanggal).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" })})`
                  : "Belum ada undangan",
                ok: rapat.uangStatus.U,
              },
              {
                code: "A",
                title: "Absensi",
                sub: `${rapat.hadirCount} dari ${rapat.totalPeserta} hadir`,
                ok: rapat.uangStatus.A,
              },
              {
                code: "N",
                title: "Notulensi",
                sub: rapat.uangStatus.N
                  ? "Final, tersimpan di arsip"
                  : "Draf, belum final",
                ok: rapat.uangStatus.N,
              },
              {
                code: "G",
                title: "Gambar",
                sub:
                  rapat.dokumentasi.length > 0
                    ? `${rapat.dokumentasi.length} foto terunggah`
                    : "Belum ada foto",
                ok: rapat.uangStatus.G,
              },
            ].map((item) => (
              <li
                key={item.code}
                className="flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-3">
                  <span
                    className={cn(
                      "flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-heading text-body-sm font-bold",
                      item.ok
                        ? "bg-primary text-white"
                        : "bg-surface text-ink-muted",
                    )}
                  >
                    {item.code}
                  </span>
                  <div>
                    <p className="font-semibold text-ink">{item.title}</p>
                    <p className="text-[12px] text-ink-muted">{item.sub}</p>
                  </div>
                </div>
                <StatusChip
                  status={item.ok ? "Lengkap" : "Belum"}
                  tone={item.ok ? "success" : "warning"}
                />
              </li>
            ))}
          </ul>
        </Card>

        <Card className="p-6 space-y-4">
          <h3 className="font-heading text-h6 font-bold text-ink">
            Foto Dokumentasi
          </h3>

          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-primary/30 bg-surface px-4 py-10 text-center space-y-2.5">
            <p className="font-heading text-body-sm font-bold text-ink">
              Tarik foto ke sini
            </p>
            <p className="text-[12px] text-ink-muted">
              JPG atau PNG &middot; maks 10 MB
            </p>
            <Button
              variant="accent"
              size="sm"
              onClick={() => onOpenUploadDokumentasi?.()}
            >
              Unggah Foto
            </Button>
          </div>
        </Card>

        {/* DEF-13: Konversi Tindak Lanjut Notulensi menjadi Tiket Penugasan SKP */}
        <Card className="p-6 space-y-3">
          <h3 className="font-heading text-h6 font-bold text-ink">
            Tindak Lanjut ke Tiket SKP
          </h3>
          <p className="text-body-sm text-ink-muted">
            Konversikan keputusan atau tindak lanjut rapat ini langsung menjadi
            tiket penugasan SKP untuk dosen terkait.
          </p>
          <Button
            variant="primary"
            size="md"
            fullWidth
            leftIcon={<TicketPlus className="h-4 w-4" />}
            onClick={() => setFollowUpModalOpen(true)}
          >
            Konversi ke Tiket SKP
          </Button>
        </Card>
      </div>

      <TindakLanjutTiketModal
        key={followUpModalOpen ? `tl-${rapat.id}` : "tl-closed"}
        isOpen={followUpModalOpen}
        onClose={() => setFollowUpModalOpen(false)}
        rapat={rapat}
      />

      <PreviewNotulensiModal
        key={previewOpen ? "notulensi-preview-open" : "notulensi-preview-closed"}
        isOpen={previewOpen}
        onClose={() => setPreviewOpen(false)}
        rapat={rapat}
        draftOverride={{
          agendaPembahasan,
          halDibahas,
          keputusan,
          tindakLanjut,
        }}
        defaultTab="dokumen"
      />
    </div>
  );
}

function NotulensiEditorSkeleton() {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start" aria-hidden="true">
      <div className="lg:col-span-8">
        <Card className="p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2">
              <Skeleton className="h-7 w-48 rounded-xl" />
              <Skeleton className="h-4 w-72 rounded-lg" />
            </div>
            <Skeleton className="h-7 w-20 rounded-full" />
          </div>

          <Skeleton className="h-12 w-full rounded-2xl" />

          <div className="rounded-2xl border border-border-soft bg-card p-6 space-y-5">
            <div className="flex items-center justify-between border-b-2 border-primary/20 pb-4">
              <div className="flex items-center gap-3">
                <Skeleton className="h-11 w-11 rounded-full" />
                <div className="space-y-1.5">
                  <Skeleton className="h-4 w-44 rounded-md" />
                  <Skeleton className="h-3 w-56 rounded-md" />
                </div>
              </div>
              <Skeleton className="h-6 w-32 rounded-full" />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <TextAreaSkeleton label="Agenda" rows={5} />
              <TextAreaSkeleton label="Hal yang dibahas" rows={5} />
              <TextAreaSkeleton label="Keputusan" rows={5} />
              <TextAreaSkeleton label="Tindak lanjut" rows={5} />
            </div>
          </div>
        </Card>
      </div>

      <div className="lg:col-span-4 space-y-5">
        <Card className="p-6 space-y-4">
          <Skeleton className="h-6 w-36 rounded-lg" />
          <div className="space-y-3">
            <Skeleton className="h-12 w-full rounded-2xl" />
            <Skeleton className="h-12 w-full rounded-2xl" />
            <Skeleton className="h-12 w-full rounded-2xl" />
          </div>
        </Card>
        <Card className="p-6 space-y-4">
          <Skeleton className="h-6 w-40 rounded-lg" />
          <Skeleton className="h-36 w-full rounded-2xl" />
        </Card>
      </div>
    </div>
  );
}

export function NotulensiEditorView({
  rapatId,
  currentUserId,
  onOpenUploadDokumentasi,
}: NotulensiEditorViewProps) {
  const { data: rapat, isLoading, isError, error, refetch } =
    useRapatDetail(rapatId);
  const [uploadPhotoOpen, setUploadPhotoOpen] = useState(false);

  if (isLoading) {
    return <NotulensiEditorSkeleton />;
  }

  if (isError || !rapat) {
    return (
      <ErrorState
        message={
          getErrorMessage(error, "Data notulensi rapat tidak ditemukan.")
        }
        onRetry={() => refetch()}
      />
    );
  }

  return (
    <>
      <NotulensiEditorForm
        key={`${rapat.id}-${rapat.notulensi?.statusNotulensi ?? "new"}`}
        rapat={rapat}
        currentUserId={currentUserId}
        onOpenUploadDokumentasi={() => {
          onOpenUploadDokumentasi?.();
          setUploadPhotoOpen(true);
        }}
      />
      <UploadDokumentasiModal
        key={uploadPhotoOpen ? `doc-${rapat.id}` : "doc-closed"}
        isOpen={uploadPhotoOpen}
        onClose={() => setUploadPhotoOpen(false)}
        rapat={rapat}
      />
    </>
  );
}
