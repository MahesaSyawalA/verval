"use client";

import { Lock, UploadCloud } from "lucide-react";
import { useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { Alert, alertToast, Button, DatePicker, DatePickerSkeleton, Input, InputSkeleton, ModalForm, StatusChip } from "@/components/ui";
import { getErrorMessage } from "@/lib/http";
import { validateAndSanitizeForm } from "@/lib/security-client";
import { cn } from "@/lib/utils";
import { uploadBuktiFileApi } from "../api";
import { useSubmitBukti } from "../hooks/use-tickets";
import {
  formatTargetQuantity,
  isAccumulativeSatuan,
  MAX_ACCUMULATIVE_SLOTS,
} from "../satuan";
import type { TicketItem } from "../types";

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

function resolveTargetUrutan(
  ticket: TicketItem,
  maxSlots: number,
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

  // 2. Langsung arahkan ke slot kosong berikutnya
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

  const targetUrutan = resolveTargetUrutan(ticket, maxSlots, initialUrutan);

  const existingEntriesForSlot = useMemo(
    () => ticket.isianBukti.filter((ib) => ib.urutanSubmisi === targetUrutan),
    [ticket.isianBukti, targetUrutan],
  );
  const hasExistingForSlot = existingEntriesForSlot.length > 0;
  const isApproved =
    hasExistingForSlot &&
    existingEntriesForSlot.every((ib) => ib.statusVerifikasi === "Disetujui");
  const isRejected = existingEntriesForSlot.some(
    (ib) => ib.statusVerifikasi === "Ditolak",
  );
  const rejectionNote =
    existingEntriesForSlot.find((ib) => ib.catatanVerifikasi)
      ?.catatanVerifikasi ?? null;

  // Nilai field khusus untuk slot `targetUrutan` yang sedang dibuka
  const [slotValues, setSlotValues] = useState<Record<string, string>>(() => {
    const initial: Record<string, string> = {};
    for (const ib of existingEntriesForSlot) {
      initial[ib.formatBuktiId] = ib.nilaiIsian;
    }
    return initial;
  });

  const [uploadedFileName, setUploadedFileName] = useState<string>(() => {
    const existingFile = existingEntriesForSlot.find(
      (ib) => ib.tipeData === "File" || ib.nilaiIsian.startsWith("bukti/"),
    );
    return existingFile ? getFileDisplayName(existingFile.nilaiIsian) : "";
  });

  const [isUploadingFile, setIsUploadingFile] = useState(false);

  function getValue(formatBuktiId: string): string {
    return slotValues[formatBuktiId] ?? "";
  }

  function setValue(formatBuktiId: string, val: string) {
    setSlotValues((prev) => ({
      ...prev,
      [formatBuktiId]: val,
    }));
  }

  async function handleFileSelect(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingFile(true);
    try {
      const uploaded = await uploadBuktiFileApi(file);
      alertToast.success(`Berkas "${uploaded.fileName}" berhasil diunggah.`);
      const sizeKb = Math.max(1, Math.round(uploaded.size / 1024));
      setUploadedFileName(`${uploaded.fileName} · ${sizeKb} KB`);

      const fileFormat = ticket.formatBukti.find((f) => f.tipeData === "File");
      if (fileFormat) {
        setValue(fileFormat.id, uploaded.path);
      }
    } catch (err) {
      alertToast.error(
        getErrorMessage(err, "Gagal mengunggah berkas bukti."),
      );
    } finally {
      setIsUploadingFile(false);
      e.target.value = "";
    }
  }

  async function handleAction(action: "draft" | "submit") {

    if (isApproved) {
      onClose();
      return;
    }

    // Pertahankan seluruh bukti di slot lain apa adanya
    const otherSubmissions = ticket.isianBukti
      .filter((ib) => ib.urutanSubmisi !== targetUrutan)
      .map((ib) => ({
        formatBuktiId: ib.formatBuktiId,
        urutanSubmisi: ib.urutanSubmisi,
        nilaiIsian: ib.nilaiIsian,
      }));

    // Kumpulkan isian untuk slot aktif (`targetUrutan`)
    const currentSlotSubmissions: Array<{
      formatBuktiId: string;
      urutanSubmisi: number;
      nilaiIsian: string;
    }> = [];

    for (const fb of ticket.formatBukti) {
      const raw = getValue(fb.id).trim();
      if (raw) {
        currentSlotSubmissions.push({
          formatBuktiId: fb.id,
          urutanSubmisi: targetUrutan,
          nilaiIsian: raw,
        });
      } else if (action === "submit" && fb.statusIsian === "Wajib") {
        alertToast.error(
          `Isian wajib "${fb.namaField}" pada Bukti #${targetUrutan} belum diisi.`,
        );
        return;
      }
    }

    if (currentSlotSubmissions.length === 0) {
      alertToast.error(
        `Minimal 1 isian pada Bukti #${targetUrutan} harus dilengkapi sebelum disimpan.`,
      );
      return;
    }

    const combined = [...otherSubmissions, ...currentSlotSubmissions];
    const safeSubmissions = validateAndSanitizeForm(combined);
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
          ? `Bukti #${targetUrutan} berhasil dikirim untuk verifikasi Kaprodi.`
          : `Draf Bukti #${targetUrutan} berhasil disimpan.`,
      );
      onClose();
    } catch (err) {
      alertToast.error(getErrorMessage(err, "Gagal menyimpan bukti kegiatan."));
    }
  }

  function handleFormSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    void handleAction("submit");
  }

  const modalTitle = isRejected
    ? `Revisi Bukti #${targetUrutan} · ${ticket.kodeTiket}`
    : hasExistingForSlot
      ? `Ubah Bukti #${targetUrutan} · ${ticket.kodeTiket}`
      : `Unggah Bukti #${targetUrutan} · ${ticket.kodeTiket}`;

  return (
    <ModalForm
      isOpen={isOpen}
      onClose={onClose}
      title={modalTitle}
      subtitle={`Target ${ticket.kodeTarget} ${ticket.namaTarget} · target ${formatTargetQuantity(ticket.kuantitasDitugaskan, ticket.satuan)}`}
      size="lg"
      footer={
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <Button
            type="button"
            variant="outline"
            size="lg"
            fullWidth
            disabled={isApproved || isUploadingFile}
            isLoading={submitMutation.isPending}
            onClick={() => void handleAction("draft")}
          >
            Simpan Draf
          </Button>
          <Button
            type="submit"
            form="upload-bukti-form"
            variant="primary"
            size="lg"
            fullWidth
            disabled={isApproved || isUploadingFile}
            isLoading={submitMutation.isPending}
          >
            Kirim untuk Verifikasi
          </Button>
        </div>
      }
    >
      <form id="upload-bukti-form" onSubmit={handleFormSubmit} className="space-y-4" noValidate>

        {isApproved && (
          <Alert status="success">
            <span className="inline-flex items-center gap-1.5 font-semibold">
              <Lock className="h-3.5 w-3.5" />
              Bukti #{targetUrutan} sudah disetujui Kaprodi dan terkunci.
            </span>
          </Alert>
        )}

        {isRejected && rejectionNote && (
          <Alert status="error">
            <span className="font-semibold">
              Catatan revisi Bukti #{targetUrutan}:
            </span>{" "}
            {rejectionNote}
          </Alert>
        )}

        {/* DEF-15: Tampilkan unggah berkas hanya jika Master Target memiliki field bertipe File */}
        {ticket.formatBukti.some((f) => f.tipeData === "File") && (
        <div className="space-y-2.5">
          <span className="block text-body-sm font-semibold text-ink">
            Berkas Bukti #{targetUrutan} (Opsional)
          </span>

          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.png,.jpg,.jpeg,.doc,.docx"
            onChange={handleFileSelect}
            disabled={isApproved}
            className="hidden"
          />

          <button
            type="button"
            disabled={isApproved || isUploadingFile}
            onClick={() => fileInputRef.current?.click()}
            className={cn(
              "w-full rounded-2xl border-2 border-dashed border-primary/50 bg-surface/40 px-6 py-5 text-center transition-colors",
              isApproved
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

          {uploadedFileName ? (
            <div className="flex items-center justify-between rounded-2xl bg-surface px-4 py-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="inline-flex shrink-0 items-center rounded-full bg-danger-bg px-3 py-1 text-body-sm font-bold text-danger-ink">
                  FILE
                </span>
                <span className="truncate text-body-sm font-semibold text-ink">
                  {uploadedFileName}
                </span>
              </div>
              <StatusChip status="Terunggah" tone="success" />
            </div>
          ) : null}
        </div>
        )}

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
              const isWajib = fb.statusIsian === "Wajib";
              if (fb.tipeData === "Tanggal") {
                return (
                  <DatePicker
                    key={`${targetUrutan}-${fb.id}`}
                    name={`bukti-${fb.id}`}
                    label={fb.namaField}
                    required={isWajib}
                    disabled={isApproved}
                    value={getValue(fb.id)}
                    onChange={(e) => setValue(fb.id, e.target.value)}
                  />
                );
              }
              return (
                <Input
                  key={`${targetUrutan}-${fb.id}`}
                  name={`bukti-${fb.id}`}
                  type={fb.tipeData === "Angka" ? "number" : "text"}
                  label={fb.namaField}
                  required={isWajib}
                  disabled={isApproved}
                  placeholder={
                    fb.tipeData === "Tautan"
                      ? "https://doi.org/..."
                      : fb.tipeData === "File"
                        ? "Akan terisi otomatis setelah mengunggah berkas di atas..."
                        : `Tuliskan ${fb.namaField.toLowerCase()}...`
                  }
                  value={getValue(fb.id)}
                  onChange={(e) => setValue(fb.id, e.target.value)}
                />
              );
            })
          )}
        </div>
      </form>
    </ModalForm>
  );
}
