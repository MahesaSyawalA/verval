"use client";

import {
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  Pencil,
  Plus,
  XCircle,
} from "lucide-react";
import { useMemo, useState } from "react";
import {
  Alert,
  alertToast,
  Button,
  ModalForm,
  StatusChip,
  TextArea,
} from "@/components/ui";
import { AppError } from "@/lib/http";
import { cn } from "@/lib/utils";
import { useVerifyBuktiItem } from "../hooks/use-tickets";
import {
  formatTargetQuantity,
  isAccumulativeSatuan,
  MAX_ACCUMULATIVE_SLOTS,
} from "../satuan";
import type {
  IsianBuktiEntry,
  StatusVerifikasiBuktiType,
  TicketItem,
} from "../types";

export interface BuktiItemListProps {
  ticket: TicketItem;
  mode: "kaprodi" | "dosen";
  onEditItem?: (urutanSubmisi: number) => void;
  onAddNextItem?: (nextUrutan: number) => void;
}

interface GroupedBuktiItem {
  urutanSubmisi: number;
  entries: IsianBuktiEntry[];
  status: StatusVerifikasiBuktiType;
  catatan: string | null;
}

function isStoredFilePath(entry: IsianBuktiEntry): boolean {
  return (
    entry.tipeData === "File" ||
    /^(bukti|surat-tugas|undangan|lampiran|dokumentasi|absensi)\//.test(
      entry.nilaiIsian,
    )
  );
}

function isExternalUrl(entry: IsianBuktiEntry): boolean {
  return (
    entry.tipeData === "Tautan" ||
    /^https?:\/\//i.test(entry.nilaiIsian.trim())
  );
}

function getFileDisplayName(path: string): string {
  const base = path.split("/").pop() ?? path;
  return base.replace(/^\d{10,}-/, "");
}

function getFileExt(path: string): string {
  return (path.split(".").pop() ?? "FILE").toUpperCase();
}

function isPreviewableExt(ext: string): boolean {
  return ["PDF", "PNG", "JPG", "JPEG", "WEBP"].includes(ext);
}

export function BuktiItemList({
  ticket,
  mode,
  onEditItem,
  onAddNextItem,
}: BuktiItemListProps) {
  const verifyItemMutation = useVerifyBuktiItem(ticket.id);

  const [rejectingUrutan, setRejectingUrutan] = useState<number | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectError, setRejectError] = useState<string | null>(null);
  const [previewFile, setPreviewFile] = useState<{
    urutan: number;
    url: string;
    name: string;
    ext: string;
  } | null>(null);

  const groups = useMemo<GroupedBuktiItem[]>(() => {
    const map = new Map<number, IsianBuktiEntry[]>();
    for (const ib of ticket.isianBukti) {
      const list = map.get(ib.urutanSubmisi) ?? [];
      list.push(ib);
      map.set(ib.urutanSubmisi, list);
    }

    return Array.from(map.entries())
      .sort(([a], [b]) => a - b)
      .map(([urutanSubmisi, entries]) => {
        let status: StatusVerifikasiBuktiType = "Menunggu";
        let catatan: string | null = null;
        if (entries.some((e) => e.statusVerifikasi === "Ditolak")) {
          status = "Ditolak";
          catatan =
            entries.find((e) => e.catatanVerifikasi)?.catatanVerifikasi ?? null;
        } else if (
          entries.length > 0 &&
          entries.every((e) => e.statusVerifikasi === "Disetujui")
        ) {
          status = "Disetujui";
        }
        return { urutanSubmisi, entries, status, catatan };
      });
  }, [ticket.isianBukti]);

  const isAccumulative = isAccumulativeSatuan(
    ticket.satuan,
    ticket.kuantitasDitugaskan,
  );
  const approvedCount = groups.filter((g) => g.status === "Disetujui").length;
  const filledUrutans = useMemo(
    () => new Set(groups.map((g) => g.urutanSubmisi)),
    [groups],
  );

  const nextEmptySlot = useMemo(() => {
    const limit = isAccumulative
      ? MAX_ACCUMULATIVE_SLOTS
      : ticket.kuantitasDitugaskan;
    for (let i = 1; i <= limit; i++) {
      if (!filledUrutans.has(i)) return i;
    }
    return null;
  }, [filledUrutans, isAccumulative, ticket.kuantitasDitugaskan]);

  async function handleApproveItem(urutanSubmisi: number) {
    try {
      await verifyItemMutation.mutateAsync({
        urutanSubmisi,
        decision: "approve",
      });
      if (rejectingUrutan === urutanSubmisi) {
        setRejectingUrutan(null);
        setRejectReason("");
      }
      alertToast.success(`Bukti #${urutanSubmisi} berhasil disetujui.`);
    } catch (err) {
      const msg =
        err instanceof AppError
          ? err.message
          : `Gagal menyetujui Bukti #${urutanSubmisi}.`;
      alertToast.error(msg);
    }
  }

  async function handleRejectItem(urutanSubmisi: number) {
    setRejectError(null);
    if (rejectReason.trim().length < 5) {
      setRejectError("Catatan revisi minimal 5 karakter.");
      return;
    }

    try {
      await verifyItemMutation.mutateAsync({
        urutanSubmisi,
        decision: "reject",
        catatanVerifikasi: rejectReason.trim(),
      });
      setRejectingUrutan(null);
      setRejectReason("");
      alertToast.warning(
        `Bukti #${urutanSubmisi} dikembalikan ke dosen untuk revisi.`,
      );
    } catch (err) {
      const msg =
        err instanceof AppError
          ? err.message
          : `Gagal menolak Bukti #${urutanSubmisi}.`;
      setRejectError(msg);
    }
  }

  const filledPct = isAccumulative
    ? ticket.status === "Tercapai"
      ? 100
      : groups.length > 0
        ? Math.max(20, Math.round((approvedCount / groups.length) * 100))
        : 0
    : ticket.kuantitasDitugaskan > 0
      ? Math.min(
          100,
          Math.round((groups.length / ticket.kuantitasDitugaskan) * 100),
        )
      : 0;

  return (
    <div className="space-y-3 pt-1">
      {/* Header & Progress Bar */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-body-sm font-semibold text-ink">
            {isAccumulative
              ? `Bukti Terunggah (${groups.length} berkas · target ${formatTargetQuantity(ticket.kuantitasDitugaskan, ticket.satuan)})`
              : `Rincian Bukti (${groups.length} dari ${ticket.kuantitasDitugaskan} ${ticket.satuan.toLowerCase()} terisi)`}
          </p>
          <span className="text-[12px] font-semibold text-success-ink">
            {isAccumulative
              ? `${approvedCount} / ${groups.length} berkas disetujui`
              : `${approvedCount} / ${ticket.kuantitasDitugaskan} disetujui`}
          </span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-surface">
          <div
            className="h-full rounded-full bg-primary transition-all"
            style={{ width: `${filledPct}%` }}
          />
        </div>
      </div>

      {/* Daftar Kartu Bukti per Item */}
      {groups.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border-soft bg-surface/50 px-4 py-6 text-center text-body-sm text-ink-muted">
          Belum ada rincian bukti yang diunggah
          {mode === "kaprodi" ? " oleh dosen." : "."}
        </div>
      ) : (
        <div className="space-y-3">
          {groups.map((group) => {
            const isApproved = group.status === "Disetujui";
            const isRejected = group.status === "Ditolak";
            const isRejectBoxOpen = rejectingUrutan === group.urutanSubmisi;

            return (
              <div
                key={group.urutanSubmisi}
                className={cn(
                  "rounded-2xl border p-4 space-y-3 transition-colors",
                  isRejected
                    ? "border-danger-ink/30 bg-danger-bg/20"
                    : isApproved
                      ? "border-success-ink/25 bg-success-bg/15"
                      : "border-border-soft bg-card",
                )}
              >
                {/* Header Kartu */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-7 items-center rounded-full bg-primary-50 px-3 text-[12px] font-bold text-brand">
                      Bukti #{group.urutanSubmisi}
                    </span>
                    <StatusChip
                      status={
                        isApproved
                          ? "Disetujui"
                          : isRejected
                            ? "Perlu Revisi"
                            : "Menunggu Verifikasi"
                      }
                      tone={
                        isApproved
                          ? "success"
                          : isRejected
                            ? "danger"
                            : "warning"
                      }
                    />
                  </div>

                  {/* Aksi cepat di header kartu */}
                  {mode === "dosen" && ticket.status !== "Tercapai" && (
                    <div>
                      {isApproved ? (
                        <span className="inline-flex items-center gap-1 text-[12px] font-semibold text-success-ink">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Terkunci (Disetujui)
                        </span>
                      ) : (
                        onEditItem && (
                          <Button
                            type="button"
                            variant={isRejected ? "danger" : "outline"}
                            size="sm"
                            leftIcon={<Pencil className="h-3.5 w-3.5" />}
                            onClick={() => onEditItem(group.urutanSubmisi)}
                          >
                            {isRejected
                              ? `Revisi Bukti #${group.urutanSubmisi}`
                              : "Ubah"}
                          </Button>
                        )
                      )}
                    </div>
                  )}

                  {mode === "kaprodi" && ticket.status !== "Tercapai" && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {!isApproved && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          isLoading={verifyItemMutation.isPending}
                          leftIcon={
                            <CheckCircle2 className="h-3.5 w-3.5 text-success-ink" />
                          }
                          onClick={() =>
                            void handleApproveItem(group.urutanSubmisi)
                          }
                        >
                          Setujui #{group.urutanSubmisi}
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={verifyItemMutation.isPending}
                        leftIcon={
                          <XCircle className="h-3.5 w-3.5 text-danger-ink" />
                        }
                        onClick={() => {
                          setRejectError(null);
                          if (isRejectBoxOpen) {
                            setRejectingUrutan(null);
                          } else {
                            setRejectingUrutan(group.urutanSubmisi);
                            setRejectReason(group.catatan ?? "");
                          }
                        }}
                      >
                        {isApproved ? "Minta Revisi" : `Tolak #${group.urutanSubmisi}`}
                      </Button>
                    </div>
                  )}
                </div>

                {/* Daftar Field Isian Bukti */}
                <dl className="grid grid-cols-1 sm:grid-cols-12 gap-y-2 gap-x-3 text-body-sm">
                  {group.entries.map((entry) => {
                    const isFile = isStoredFilePath(entry);
                    const isUrl = !isFile && isExternalUrl(entry);
                    const fileUrl = isFile
                      ? `/api/storage/${entry.nilaiIsian}`
                      : null;
                    const fileName = isFile
                      ? getFileDisplayName(entry.nilaiIsian)
                      : null;
                    const ext = isFile ? getFileExt(entry.nilaiIsian) : null;

                    return (
                      <div
                        key={entry.id}
                        className="contents"
                      >
                        <dt className="sm:col-span-4 font-medium text-ink-muted">
                          {entry.namaField}
                        </dt>
                        <dd className="sm:col-span-8 text-ink break-words">
                          {isFile && fileUrl && fileName && ext ? (
                            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border-soft bg-surface px-3 py-2">
                              <span className="inline-flex rounded-full bg-danger-bg px-2.5 py-0.5 text-[11px] font-bold text-danger-ink">
                                {ext}
                              </span>
                              <span className="min-w-0 flex-1 truncate text-[13px] font-semibold text-ink">
                                {fileName}
                              </span>
                              {isPreviewableExt(ext) && (
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  leftIcon={<Eye className="h-3.5 w-3.5" />}
                                  onClick={() =>
                                    setPreviewFile({
                                      urutan: group.urutanSubmisi,
                                      url: fileUrl,
                                      name: fileName,
                                      ext,
                                    })
                                  }
                                >
                                  Pratinjau
                                </Button>
                              )}
                              <a
                                href={fileUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                download={fileName}
                                className="inline-flex h-8 items-center gap-1 rounded-xl border border-border-default bg-card px-2.5 text-[12px] font-semibold text-ink hover:bg-primary-50 hover:text-brand transition-colors"
                              >
                                <Download className="h-3.5 w-3.5" />
                                <span>Unduh</span>
                              </a>
                            </div>
                          ) : isUrl ? (
                            <a
                              href={entry.nilaiIsian.trim()}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 font-medium text-brand hover:underline break-all"
                            >
                              <span>{entry.nilaiIsian.trim()}</span>
                              <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                            </a>
                          ) : (
                            <span className="font-medium text-ink">
                              {entry.nilaiIsian}
                            </span>
                          )}
                        </dd>
                      </div>
                    );
                  })}
                </dl>

                {/* Catatan Penolakan Spesifik Item */}
                {isRejected && group.catatan && (
                  <Alert status="error">
                    <span className="font-semibold">
                      Catatan revisi Bukti #{group.urutanSubmisi}:
                    </span>{" "}
                    {group.catatan}
                  </Alert>
                )}

                {/* Form Penolakan Inline untuk Kaprodi */}
                {mode === "kaprodi" && isRejectBoxOpen && (
                  <div className="space-y-2.5 rounded-xl border border-danger-ink/25 bg-card p-3">
                    {rejectError && <Alert status="error">{rejectError}</Alert>}
                    <TextArea
                      id={`reject-reason-${group.urutanSubmisi}`}
                      label={`Alasan penolakan Bukti #${group.urutanSubmisi}`}
                      rows={2}
                      placeholder="Tuliskan kekurangan bukti ini agar dosen tahu bagian mana yang harus diperbaiki..."
                      value={rejectReason}
                      onChange={(e) => setRejectReason(e.target.value)}
                    />
                    <div className="flex justify-end gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setRejectingUrutan(null);
                          setRejectReason("");
                          setRejectError(null);
                        }}
                      >
                        Batal
                      </Button>
                      <Button
                        type="button"
                        variant="danger"
                        size="sm"
                        isLoading={verifyItemMutation.isPending}
                        onClick={() =>
                          void handleRejectItem(group.urutanSubmisi)
                        }
                      >
                        Kirim Penolakan #{group.urutanSubmisi}
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* CTA Langsung ke Slot Bukti Berikutnya (Dosen) */}
      {mode === "dosen" &&
        ticket.status !== "Tercapai" &&
        nextEmptySlot !== null &&
        onAddNextItem && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-primary/40 bg-primary-50/40 px-4 py-3">
            <div>
              <p className="text-body-sm font-semibold text-ink">
                {isAccumulative
                  ? groups.length === 0
                    ? "Belum ada berkas bukti yang diunggah"
                    : "Perlu melampirkan berkas tambahan?"
                  : `Slot bukti tersisa: ${ticket.kuantitasDitugaskan - groups.length} ${ticket.satuan.toLowerCase()}`}
              </p>
              <p className="text-[12px] text-ink-muted">
                {isAccumulative
                  ? `Target satuan ${ticket.satuan} memakai mode rekap/nilai. Unggah 1 berkas utama atau tambah berkas bila bukti terbagi dalam beberapa dokumen.`
                  : `Klik tombol di samping untuk langsung mengisi Bukti #${nextEmptySlot} tanpa perlu klik "+ Tambah" manual di dalam modal.`}
              </p>
            </div>
            <Button
              type="button"
              variant="primary"
              size="sm"
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={() => onAddNextItem(nextEmptySlot)}
            >
              {isAccumulative && groups.length === 0
                ? "Unggah Bukti #1"
                : `Tambah Bukti #${nextEmptySlot}`}
            </Button>
          </div>
        )}

      {/* Modal Pratinjau Berkas Bukti (PDF / Gambar) */}
      {previewFile && (
        <ModalForm
          isOpen={Boolean(previewFile)}
          onClose={() => setPreviewFile(null)}
          title={`Pratinjau Berkas · Bukti #${previewFile.urutan}`}
          subtitle={previewFile.name}
          size="xl"
        >
          <div className="space-y-4">
            {previewFile.ext === "PDF" ? (
              <iframe
                src={previewFile.url}
                title={previewFile.name}
                className="h-[68vh] w-full rounded-2xl border border-border-soft bg-surface"
              />
            ) : (
              <div className="flex max-h-[68vh] items-center justify-center overflow-auto rounded-2xl border border-border-soft bg-surface p-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={previewFile.url}
                  alt={previewFile.name}
                  className="max-h-[62vh] rounded-xl object-contain"
                />
              </div>
            )}

            <div className="flex justify-end">
              <a
                href={previewFile.url}
                target="_blank"
                rel="noopener noreferrer"
                download={previewFile.name}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-body-sm font-semibold text-white hover:opacity-90 transition-opacity"
              >
                <Download className="h-4 w-4" />
                <span>Unduh Berkas</span>
              </a>
            </div>
          </div>
        </ModalForm>
      )}
    </div>
  );
}
