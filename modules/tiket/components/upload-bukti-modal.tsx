"use client";

import { CheckCircle2, Lock, Plus, UploadCloud, XCircle } from "lucide-react";
import { useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import {
  Alert,
  alertToast,
  Button,
  DatePicker,
  DatePickerSkeleton,
  Input,
  InputSkeleton,
  ModalForm,
  StatusChip,
} from "@/components/ui";
import { AppError } from "@/lib/http";
import { validateAndSanitizeForm } from "@/lib/security-client";
import { cn } from "@/lib/utils";
import { uploadBuktiFileApi } from "../api";
import { useSubmitBukti } from "../hooks/use-tickets";
import {
  formatTargetQuantity,
  isAccumulativeSatuan,
  MAX_ACCUMULATIVE_SLOTS,
} from "../satuan";
import type { StatusVerifikasiBuktiType, TicketItem } from "../types";

export interface UploadBuktiModalProps {
  isOpen: boolean;
  onClose: () => void;
  ticket: TicketItem;
  initialUrutan?: number;
}

function getFileDisplayName(path: string): string {
  const base = path.split("/").pop() ?? path;
  return base.replace(/^\d{10,}-/, "");
}

function resolveDefaultUrutan(
  ticket: TicketItem,
  maxSlots: number,
  isAccumulative: boolean,
  requested?: number,
): number {
  if (requested && requested >= 1 && requested <= maxSlots) {
    return requested;
  }

  // 1. Prioritaskan item yang berstatus Ditolak agar langsung siap direvisi
  const rejected = ticket.isianBukti.find(
    (b) => b.statusVerifikasi === "Ditolak",
  );
  if (rejected) return rejected.urutanSubmisi;

  // 2. Untuk mode akumulatif/rekap, buka slot #1 jika belum ada bukti, atau slot terakhir yang ada
  if (isAccumulative) {
    const maxExisting = ticket.isianBukti.reduce(
      (max, b) => Math.max(max, b.urutanSubmisi),
      0,
    );
    return maxExisting > 0 ? maxExisting : 1;
  }

  // 3. Untuk mode per-item, langsung arahkan ke slot kosong berikutnya
  const filled = new Set(ticket.isianBukti.map((b) => b.urutanSubmisi));
  for (let i = 1; i <= maxSlots; i++) {
    if (!filled.has(i)) return i;
  }

  return 1;
}

export function UploadBuktiModal({
  isOpen,
  onClose,
  ticket,
  initialUrutan,
}: UploadBuktiModalProps) {
  const submitMutation = useSubmitBukti(ticket.id);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isAccumulative = isAccumulativeSatuan(
    ticket.satuan,
    ticket.kuantitasDitugaskan,
  );
  const maxSlots = isAccumulative
    ? MAX_ACCUMULATIVE_SLOTS
    : Math.max(1, ticket.kuantitasDitugaskan);

  const defaultUrutan = resolveDefaultUrutan(
    ticket,
    maxSlots,
    isAccumulative,
    initialUrutan,
  );

  const [activeUrutan, setActiveUrutan] = useState<number>(defaultUrutan);
  const [totalItems, setTotalItems] = useState<number>(() => {
    const maxExisting = ticket.isianBukti.reduce(
      (max, b) => Math.max(max, b.urutanSubmisi),
      1,
    );
    return Math.min(maxSlots, Math.max(1, maxExisting, defaultUrutan));
  });

  // Keyed by `${urutanSubmisi}:${formatBuktiId}`
  const [valuesMap, setValuesMap] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const ib of ticket.isianBukti) {
      initial[`${ib.urutanSubmisi}:${ib.formatBuktiId}`] = ib.nilaiIsian;
    }
    return initial;
  });

  const [uploadedFilesMap, setUploadedFilesMap] = useState<
    Record<number, string>
  >(() => {
    const initial: Record<number, string> = {};
    for (const ib of ticket.isianBukti) {
      if (ib.tipeData === "File" || ib.nilaiIsian.startsWith("bukti/")) {
        initial[ib.urutanSubmisi] = getFileDisplayName(ib.nilaiIsian);
      }
    }
    return initial;
  });
  const [isUploadingFile, setIsUploadingFile] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const itemStatusMap = useMemo(() => {
    const map = new Map<
      number,
      { status: StatusVerifikasiBuktiType; catatan: string | null }
    >();
    for (const ib of ticket.isianBukti) {
      const prev = map.get(ib.urutanSubmisi);
      const st = ib.statusVerifikasi ?? "Menunggu";
      if (!prev || st === "Ditolak") {
        map.set(ib.urutanSubmisi, {
          status: st,
          catatan: ib.catatanVerifikasi ?? prev?.catatan ?? null,
        });
      }
    }
    return map;
  }, [ticket.isianBukti]);

  const activeItemMeta = itemStatusMap.get(activeUrutan);
  const isActiveApproved = activeItemMeta?.status === "Disetujui";
  const isActiveRejected = activeItemMeta?.status === "Ditolak";
  const activeUploadedFileName = uploadedFilesMap[activeUrutan] ?? "";

  function getValue(urutan: number, formatBuktiId: string): string {
    return valuesMap[`${urutan}:${formatBuktiId}`] ?? "";
  }

  function setValue(urutan: number, formatBuktiId: string, val: string) {
    setValuesMap((prev) => ({
      ...prev,
      [`${urutan}:${formatBuktiId}`]: val,
    }));
  }

  async function handleFileSelect(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingFile(true);
    setFormError(null);
    try {
      const uploaded = await uploadBuktiFileApi(file);
      const sizeKb = Math.max(1, Math.round(uploaded.size / 1024));
      setUploadedFilesMap((prev) => ({
        ...prev,
        [activeUrutan]: `${uploaded.fileName} · ${sizeKb} KB`,
      }));

      // Populate File-type formatBukti on the active urutan
      const fileFormat = ticket.formatBukti.find((f) => f.tipeData === "File");
      if (fileFormat) {
        setValue(activeUrutan, fileFormat.id, uploaded.path);
      }
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Gagal mengunggah berkas bukti.",
      );
    } finally {
      setIsUploadingFile(false);
      e.target.value = "";
    }
  }

  async function handleAction(action: "draft" | "submit") {
    setFormError(null);

    const submissions: Array<{
      formatBuktiId: string;
      urutanSubmisi: number;
      nilaiIsian: string;
    }> = [];

    for (let u = 1; u <= totalItems; u++) {
      for (const fb of ticket.formatBukti) {
        const raw = getValue(u, fb.id).trim();
        if (raw) {
          submissions.push({
            formatBuktiId: fb.id,
            urutanSubmisi: u,
            nilaiIsian: raw,
          });
        } else if (
          action === "submit" &&
          u === activeUrutan &&
          !isActiveApproved &&
          fb.statusIsian === "Wajib"
        ) {
          setFormError(
            `Isian wajib "${fb.namaField}" pada Bukti #${u} belum diisi.`,
          );
          return;
        }
      }
    }

    if (submissions.length === 0) {
      setFormError(
        "Minimal 1 isian bukti kegiatan harus dilengkapi sebelum disimpan.",
      );
      return;
    }

    const safeSubmissions = validateAndSanitizeForm(submissions);
    if (!safeSubmissions) {
      return;
    }

    try {
      await submitMutation.mutateAsync({
        action,
        submissions: safeSubmissions,
      });
      alertToast.success(
        action === "submit"
          ? "Bukti kegiatan berhasil dikirim untuk verifikasi Kaprodi."
          : "Draf bukti kegiatan berhasil disimpan.",
      );
      onClose();
    } catch (err) {
      if (err instanceof AppError) {
        setFormError(err.message);
      } else {
        setFormError("Gagal menyimpan bukti kegiatan.");
      }
    }
  }

  function handleFormSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    void handleAction("submit");
  }

  return (
    <ModalForm
      isOpen={isOpen}
      onClose={onClose}
      title={`Unggah Bukti · ${ticket.kodeTiket}`}
      subtitle={`Target ${ticket.kodeTarget} ${ticket.namaTarget} · target ${formatTargetQuantity(ticket.kuantitasDitugaskan, ticket.satuan)}`}
      size="lg"
    >
      <form onSubmit={handleFormSubmit} className="space-y-4" noValidate>
        {formError && <Alert status="error">{formError}</Alert>}

        {/* Selector Slot Bukti di Bagian Atas */}
        <div className="space-y-2 rounded-2xl border border-border-soft bg-surface/60 p-3">
          <div className="flex flex-wrap items-center justify-between gap-1 text-[12px]">
            <span className="font-semibold text-ink">
              {isAccumulative
                ? `Lampiran Bukti (sedang mengisi Bukti #${activeUrutan})`
                : `Pilih Slot Bukti (sedang mengisi Bukti #${activeUrutan})`}
            </span>
            <span className="text-ink-muted">
              {isAccumulative
                ? `${totalItems} berkas (mode rekap / nilai)`
                : `${totalItems} / ${ticket.kuantitasDitugaskan} slot dibuka`}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {Array.from({ length: totalItems }, (_, i) => i + 1).map((u) => {
              const meta = itemStatusMap.get(u);
              const isApproved = meta?.status === "Disetujui";
              const isRejected = meta?.status === "Ditolak";
              const isActive = activeUrutan === u;

              return (
                <button
                  key={u}
                  type="button"
                  onClick={() => {
                    setActiveUrutan(u);
                    setFormError(null);
                  }}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-body-sm font-semibold transition-colors cursor-pointer",
                    isActive
                      ? "bg-primary text-white"
                      : isApproved
                        ? "bg-success-bg text-success-ink hover:opacity-85"
                        : isRejected
                          ? "bg-danger-bg text-danger-ink hover:opacity-85"
                          : "bg-card text-ink border border-border-soft hover:bg-primary-50",
                  )}
                >
                  {isApproved && <CheckCircle2 className="h-3.5 w-3.5" />}
                  {isRejected && <XCircle className="h-3.5 w-3.5" />}
                  <span>Bukti #{u}</span>
                </button>
              );
            })}

            {totalItems < maxSlots && (
              <button
                type="button"
                onClick={() => {
                  const next = totalItems + 1;
                  setTotalItems(next);
                  setActiveUrutan(next);
                  setFormError(null);
                }}
                className="inline-flex items-center gap-1 rounded-full bg-warning-bg px-3.5 py-1.5 text-body-sm font-semibold text-ink hover:bg-accent-200 transition-colors cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                Bukti #{totalItems + 1}
              </button>
            )}
          </div>
        </div>

        {/* Status Info untuk Slot Aktif */}
        {isActiveApproved && (
          <Alert status="success">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <Lock className="h-3.5 w-3.5" />
              Bukti #{activeUrutan} sudah disetujui Kaprodi dan terkunci.
            </span>{" "}
            Pilih slot lain atau tambah slot baru untuk mengunggah bukti
            berikutnya.
          </Alert>
        )}

        {isActiveRejected && activeItemMeta?.catatan && (
          <Alert status="error">
            <span className="font-semibold">
              Catatan revisi Bukti #{activeUrutan}:
            </span>{" "}
            {activeItemMeta.catatan}
          </Alert>
        )}

        {/* Unggah Berkas Bukti Pendukung untuk Slot Aktif */}
        <div className="space-y-2.5">
          <span className="block text-body-sm font-semibold text-ink">
            Berkas Bukti Pendukung #{activeUrutan} (Opsional)
          </span>

          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"
            onChange={handleFileSelect}
            disabled={isActiveApproved}
            className="hidden"
          />

          <button
            type="button"
            disabled={isActiveApproved || isUploadingFile}
            onClick={() => fileInputRef.current?.click()}
            className={cn(
              "w-full rounded-2xl border-2 border-dashed border-primary/50 bg-surface/40 px-6 py-5 text-center transition-colors",
              isActiveApproved
                ? "opacity-60 cursor-not-allowed"
                : "hover:bg-primary-50/50 cursor-pointer",
            )}
          >
            <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-primary-50 text-brand">
              <UploadCloud className="h-5 w-5" />
            </div>
            <p className="font-heading text-body-md font-semibold text-brand">
              {isUploadingFile
                ? "Mengunggah berkas..."
                : "Tarik file ke sini atau klik untuk memilih"}
            </p>
            <p className="mt-0.5 text-body-sm text-ink-muted">
              PDF, gambar, atau DOCX maksimal 10 MB
            </p>
          </button>

          {activeUploadedFileName ? (
            <div className="flex items-center justify-between rounded-2xl bg-surface px-4 py-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="inline-flex shrink-0 items-center rounded-full bg-danger-bg px-3 py-1 text-body-sm font-bold text-danger-ink">
                  FILE
                </span>
                <span className="truncate text-body-sm font-semibold text-ink">
                  {activeUploadedFileName}
                </span>
              </div>
              <StatusChip status="Terunggah" tone="success" />
            </div>
          ) : null}
        </div>

        {/* Dynamic Fields from format_bukti */}
        <div className="space-y-3 pt-1">
          {ticket.formatBukti.length === 0 ? (
            <>
              <InputSkeleton label="Judul kegiatan / bukti" />
              <DatePickerSkeleton label="Tanggal pelaksanaan / terbit" />
              <InputSkeleton label="Tautan / nomor dokumen" />
            </>
          ) : (
            ticket.formatBukti.map((fb) => {
              const labelText = `${fb.namaField}${fb.statusIsian === "Wajib" ? " *" : ""}`;
              if (fb.tipeData === "Tanggal") {
                return (
                  <DatePicker
                    key={`${activeUrutan}-${fb.id}`}
                    name={`bukti-${fb.id}`}
                    label={labelText}
                    disabled={isActiveApproved}
                    value={getValue(activeUrutan, fb.id)}
                    onChange={(e) =>
                      setValue(activeUrutan, fb.id, e.target.value)
                    }
                  />
                );
              }
              return (
                <Input
                  key={`${activeUrutan}-${fb.id}`}
                  name={`bukti-${fb.id}`}
                  type={fb.tipeData === "Angka" ? "number" : "text"}
                  label={labelText}
                  disabled={isActiveApproved}
                  placeholder={
                    fb.tipeData === "Tautan"
                      ? "https://doi.org/..."
                      : fb.tipeData === "File"
                        ? "Akan terisi otomatis setelah mengunggah berkas di atas..."
                        : `Tuliskan ${fb.namaField.toLowerCase()}...`
                  }
                  value={getValue(activeUrutan, fb.id)}
                  onChange={(e) => setValue(activeUrutan, fb.id, e.target.value)}
                />
              );
            })
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-4">
          <Button
            type="button"
            variant="outline"
            size="lg"
            fullWidth
            isLoading={submitMutation.isPending}
            onClick={() => void handleAction("draft")}
          >
            Simpan Draf
          </Button>
          <Button
            type="submit"
            variant="primary"
            size="lg"
            fullWidth
            isLoading={submitMutation.isPending}
          >
            Kirim untuk Verifikasi
          </Button>
        </div>
      </form>
    </ModalForm>
  );
}
