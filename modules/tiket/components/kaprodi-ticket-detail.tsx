"use client";

import Link from "next/link";
import { useState } from "react";
import {
  Alert,
  Button,
  Card,
  ErrorState,
  Skeleton,
  StatusChip,
  TextArea,
} from "@/components/ui";
import { cn, getInitials } from "@/lib/utils";
import { validateAndSanitizeForm } from "@/lib/security-client";
import { useTicketDetail, useVerifyTicket } from "../hooks/use-tickets";
import { formatTargetQuantity, isAccumulativeSatuan } from "../satuan";
import { verifyTiketSchema } from "../schemas/tiket.schema";
import { BuktiItemList } from "./bukti-item-list";
import { EvaluasiSkpCard } from "./evaluasi-skp-card";
import { SuratTugasCard } from "./surat-tugas-card";

export interface KaprodiTicketDetailProps {
  ticketId: string;
  userFullName: string;
}

function formatLongDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

export function KaprodiTicketDetail({
  ticketId,
  userFullName,
}: KaprodiTicketDetailProps) {
  const { data: ticket, isLoading, isError, error, refetch } =
    useTicketDetail(ticketId);
  const verifyMutation = useVerifyTicket(ticketId);

  const [catatanKaprodi, setCatatanKaprodi] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-16 w-full rounded-3xl" />
        <Skeleton className="h-96 w-full rounded-3xl" />
      </div>
    );
  }

  if (isError || !ticket) {
    return (
      <ErrorState
        message={
          error instanceof Error
            ? error.message
            : "Detail tiket penugasan tidak ditemukan."
        }
        onRetry={() => refetch()}
      />
    );
  }

  const canVerify = ticket.status === "Menunggu_Verifikasi";
  const isComplete = ticket.status === "Tercapai";
  const isAccumulative = isAccumulativeSatuan(
    ticket.satuan,
    ticket.kuantitasDitugaskan,
  );
  const uniqueBuktiCount = new Set(
    ticket.isianBukti.map((ib) => ib.urutanSubmisi),
  ).size;
  const hasRejectedItem = ticket.isianBukti.some(
    (ib) => ib.statusVerifikasi === "Ditolak",
  );
  const isQuotaReached = isAccumulative
    ? uniqueBuktiCount > 0 && !hasRejectedItem
    : ticket.progresSubmisiCount >= ticket.kuantitasDitugaskan;

  async function handleVerify(decision: "approve" | "reject") {
    setValidationError(null);
    setFeedbackMessage(null);

    const sanitized = validateAndSanitizeForm({
      decision,
      catatanKaprodi: catatanKaprodi.trim() || undefined,
    });
    if (!sanitized) {
      return;
    }

    const parsed = verifyTiketSchema.safeParse(sanitized);

    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      setValidationError(
        firstIssue?.message ?? "Input verifikasi tidak valid.",
      );
      return;
    }

    try {
      await verifyMutation.mutateAsync(parsed.data);
      setFeedbackMessage(
        decision === "approve"
          ? "Tiket berhasil disetujui dan ditandai Tercapai."
          : "Tiket ditolak dan dikembalikan ke dosen untuk revisi.",
      );
    } catch (err) {
      setValidationError(
        err instanceof Error ? err.message : "Gagal memverifikasi tiket.",
      );
    }
  }

  return (
    <div className="space-y-5">
      {/* Header with Breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-heading text-h4 font-bold text-ink">
            Tiket {ticket.kodeTiket}
          </h2>
          <p className="mt-1 text-body-sm text-ink-muted">
            Penugasan &rsaquo;{" "}
            <Link href="/tiket" className="hover:text-brand hover:underline">
              Daftar Tiket
            </Link>{" "}
            &rsaquo; Detail &middot; Dosen: {ticket.dosenNama}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <span className="rounded-full bg-card px-4 py-1.5 text-body-sm font-semibold text-brand shadow-xs border border-border-soft">
            Tahun {ticket.tahunTarget}
          </span>
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-secondary font-heading text-body-sm font-bold text-on-secondary">
            {getInitials(userFullName)}
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column (7 cols): Informasi Penugasan + Bukti Kegiatan */}
        <div className="lg:col-span-7 space-y-6">
          <Card className="p-6 space-y-4">
            <h3 className="font-heading text-h6 font-bold text-ink">
              Informasi Penugasan
            </h3>

            <dl className="grid grid-cols-1 sm:grid-cols-12 gap-y-2.5 text-body-sm">
              <dt className="sm:col-span-4 text-ink-muted">Target</dt>
              <dd className="sm:col-span-8 font-medium text-ink">
                : {ticket.kodeTarget} {ticket.namaTarget}
              </dd>

              <dt className="sm:col-span-4 text-ink-muted">Dosen</dt>
              <dd className="sm:col-span-8 font-medium text-ink">
                : {ticket.dosenNama} (Dosen)
              </dd>

              <dt className="sm:col-span-4 text-ink-muted">Dibuat oleh</dt>
              <dd className="sm:col-span-8 font-medium text-ink">
                : Mochamad Iqbal Ardimansyah, S.T., M.Kom. (Kaprodi)
              </dd>

              <dt className="sm:col-span-4 text-ink-muted">Tenggat</dt>
              <dd className="sm:col-span-8 font-medium text-ink">
                : {formatLongDate(ticket.tenggatWaktu)}
              </dd>

              <dt className="sm:col-span-4 text-ink-muted">Kuantitas</dt>
              <dd className="sm:col-span-8 font-medium text-ink">
                : Target{" "}
                {formatTargetQuantity(
                  ticket.kuantitasDitugaskan,
                  ticket.satuan,
                )}{" "}
                &middot;{" "}
                {isAccumulative
                  ? `${uniqueBuktiCount} berkas bukti`
                  : `terisi ${ticket.progresSubmisiCount}`}
              </dd>
            </dl>
          </Card>

          <Card className="p-6 space-y-4">
            <h3 className="font-heading text-h6 font-bold text-ink">
              Bukti Kegiatan &amp; Surat Penugasan
            </h3>

            <SuratTugasCard
              ticketId={ticket.id}
              fileSuratTugas={ticket.fileSuratTugas}
              canManage={true}
            />

            <BuktiItemList ticket={ticket} mode="kaprodi" />
          </Card>
        </div>

        {/* Right Column (5 cols): Verifikasi Kaprodi + Riwayat Tiket */}
        <div className="lg:col-span-5 space-y-6">
          <Card className="p-6 space-y-4">
            <h3 className="font-heading text-h6 font-bold text-ink">
              Verifikasi Kaprodi
            </h3>

            <div>
              <StatusChip status={ticket.status} />
            </div>

            {/* Capaian Progress */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-body-sm">
                <span className="text-ink-muted">Capaian</span>
                <span className="font-semibold text-ink">
                  {isAccumulative
                    ? `${uniqueBuktiCount} berkas · ${ticket.progresPersen}%`
                    : `${ticket.progresSubmisiCount}/${ticket.kuantitasDitugaskan} · ${ticket.progresPersen}%`}
                </span>
              </div>
              <div className="h-2.5 w-full rounded-full bg-border-soft overflow-hidden">
                <div
                  className={cn(
                    "h-full rounded-full transition-all",
                    isComplete ? "bg-success" : "bg-primary",
                  )}
                  style={{ width: `${ticket.progresPersen}%` }}
                />
              </div>
            </div>

            {/* Checklist Items */}
            <ul className="space-y-2 text-body-sm text-ink pt-1">
              <li className="flex items-center gap-2.5">
                <span
                  className={cn(
                    "h-3 w-3 rounded-full shrink-0",
                    ticket.fileSuratTugas ? "bg-success" : "bg-border-default",
                  )}
                />
                <span>
                  {ticket.fileSuratTugas
                    ? "Surat penugasan terunggah"
                    : "Surat penugasan belum dilampirkan"}
                </span>
              </li>
              <li className="flex items-center gap-2.5">
                <span
                  className={cn(
                    "h-3 w-3 rounded-full shrink-0",
                    isQuotaReached ? "bg-success" : "bg-accent",
                  )}
                />
                <span>
                  {isAccumulative
                    ? `${uniqueBuktiCount} berkas bukti diunggah (mode rekap/nilai)`
                    : `Rincian bukti baru ${ticket.progresSubmisiCount} dari ${ticket.kuantitasDitugaskan}`}
                </span>
              </li>
              <li className="flex items-center gap-2.5">
                <span className="h-3 w-3 rounded-full bg-success shrink-0" />
                <span>Bukti tiap item terlampir</span>
              </li>
            </ul>

            {/* Catatan Textarea */}
            <div className="space-y-2 pt-1">
              <TextArea
                id="catatan-verifikasi-kaprodi"
                label="Catatan untuk dosen"
                labelClassName="sr-only"
                size="sm"
                rows={3}
                placeholder="Catatan untuk dosen (wajib jika ditolak)..."
                value={catatanKaprodi}
                onChange={(e) => setCatatanKaprodi(e.target.value)}
                disabled={!canVerify || verifyMutation.isPending}
              />
              {validationError && (
                <Alert status="error">{validationError}</Alert>
              )}
              {feedbackMessage && (
                <Alert status="success" role="status">
                  {feedbackMessage}
                </Alert>
              )}
            </div>

            {canVerify && !isQuotaReached && (
              <div className="rounded-2xl border border-warning-ink/25 bg-warning-bg/70 px-3.5 py-2.5 text-[12px] leading-relaxed text-warning-ink">
                {isAccumulative ? (
                  hasRejectedItem ? (
                    <>
                      Masih ada berkas bukti yang berstatus{" "}
                      <strong>Perlu Revisi</strong>. Tunggu revisi dosen sebelum
                      menandai tiket <strong>Tercapai</strong>.
                    </>
                  ) : (
                    <>
                      Belum ada berkas bukti yang diunggah oleh dosen untuk
                      target ini.
                    </>
                  )
                ) : (
                  <>
                    Kuota bukti baru terisi {ticket.progresSubmisiCount} dari{" "}
                    {ticket.kuantitasDitugaskan} {ticket.satuan.toLowerCase()}.
                    Gunakan tombol <strong>Setujui / Tolak</strong> pada
                    masing-masing kartu bukti di sebelah kiri. Tiket otomatis
                    berstatus <strong>Tercapai</strong> setelah seluruh{" "}
                    {ticket.kuantitasDitugaskan} bukti disetujui.
                  </>
                )}
              </div>
            )}

            {/* Action Buttons */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              <Button
                variant="primary"
                size="md"
                fullWidth
                disabled={!canVerify || !isQuotaReached}
                isLoading={verifyMutation.isPending}
                onClick={() => void handleVerify("approve")}
              >
                Setujui &middot; Tandai Tercapai
              </Button>
              <Button
                variant="danger"
                size="md"
                fullWidth
                disabled={!canVerify}
                isLoading={verifyMutation.isPending}
                onClick={() => void handleVerify("reject")}
              >
                Tolak &middot; Minta Revisi
              </Button>
            </div>
          </Card>

          <EvaluasiSkpCard
            key={`${ticket.id}-${ticket.tanggalEvaluasi ?? "new"}`}
            ticket={ticket}
            canEdit
          />

          <Card className="p-6 space-y-4">
            <h3 className="font-heading text-h6 font-bold text-ink">
              Riwayat Tiket
            </h3>

            <ol className="space-y-3">
              {ticket.riwayatTiket.map((rt, idx) => {
                const isLast = idx === ticket.riwayatTiket.length - 1;
                const isRejectHistory = rt.statusRiwayat
                  .toLowerCase()
                  .includes("ditolak");
                return (
                  <li key={rt.id} className="flex items-start gap-3">
                    <span
                      className={cn(
                        "mt-1.5 h-2.5 w-2.5 rounded-full shrink-0",
                        isRejectHistory
                          ? "bg-danger"
                          : isLast && rt.statusRiwayat.includes("Menunggu")
                            ? "bg-accent"
                            : "bg-primary",
                      )}
                    />
                    <div>
                      <p className="text-body-sm font-semibold text-ink">
                        {rt.statusRiwayat}
                      </p>
                      <p className="text-[12px] text-ink-muted">
                        {rt.aktorNama} &middot; {formatLongDate(rt.createdAt)}
                      </p>
                    </div>
                  </li>
                );
              })}
            </ol>
          </Card>
        </div>
      </div>
    </div>
  );
}
