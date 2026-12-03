"use client";

import { Check, Image as ImageIcon, RefreshCw, Upload, X } from "lucide-react";
import { useRef, useState } from "react";
import { Alert, alertToast, BareInput, Button, ModalForm } from "@/components/ui";
import { validateAndSanitizeForm } from "@/lib/security-client";
import type { RapatItem } from "@/modules/rapat";
import { uploadDokumentasiPhotoFileApi } from "../api";
import { useSaveDokumentasi } from "../hooks/use-dokumentasi";
import { saveDokumentasiSchema } from "../schemas/dokumentasi.schema";

export interface UploadDokumentasiModalProps {
  isOpen: boolean;
  onClose: () => void;
  rapat: RapatItem | null;
  currentUserId?: string;
}

interface StagedPhotoItem {
  fileName: string;
  fileGambar: string;
  previewUrl: string;
  sizeLabel?: string;
  caption: string;
  isExisting?: boolean;
}

function formatShortDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleDateString("id-ID", {
    weekday: "short",
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function UploadDokumentasiModal({
  isOpen,
  onClose,
  rapat,
  currentUserId,
}: UploadDokumentasiModalProps) {
  const saveMutation = useSaveDokumentasi(rapat?.id ?? "");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const existingUserPhoto =
    rapat && currentUserId
      ? rapat.dokumentasi.find((d) => d.uploadedById === currentUserId)
      : undefined;

  const [photo, setPhoto] = useState<StagedPhotoItem | null>(() =>
    existingUserPhoto
      ? {
          fileName:
            existingUserPhoto.fileGambar.split("/").pop() ?? "foto-rapat.jpg",
          fileGambar: existingUserPhoto.fileGambar,
          previewUrl: `/api/storage/${existingUserPhoto.fileGambar}`,
          caption: existingUserPhoto.caption ?? "",
          isExisting: true,
        }
      : null,
  );
  const [imgBroken, setImgBroken] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!isOpen || !rapat) return null;

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setErrorMessage(null);
    setImgBroken(false);
    setIsUploading(true);
    try {
      const uploaded = await uploadDokumentasiPhotoFileApi(file);
      const sizeMb = (uploaded.size / (1024 * 1024))
        .toFixed(1)
        .replace(".", ",");
      const localPreviewUrl = URL.createObjectURL(file);
      setPhoto((prev) => ({
        fileName: uploaded.fileName,
        fileGambar: uploaded.path,
        previewUrl: localPreviewUrl,
        sizeLabel: `${sizeMb} MB`,
        caption: prev?.caption ?? "",
        isExisting: false,
      }));
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Gagal mengunggah foto dokumentasi.",
      );
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  async function handleSave() {
    setErrorMessage(null);

    if (!photo) {
      setErrorMessage("Minimal 1 foto dokumentasi harus dipilih.");
      return;
    }

    const safePayload = validateAndSanitizeForm({
      photos: [
        {
          fileGambar: photo.fileGambar,
          caption: photo.caption.trim() || undefined,
        },
      ],
    });

    if (!safePayload) {
      return;
    }

    const parsed = saveDokumentasiSchema.safeParse(safePayload);

    if (!parsed.success) {
      setErrorMessage(
        parsed.error.issues[0]?.message ??
          "Minimal 1 foto dokumentasi harus dipilih.",
      );
      return;
    }

    try {
      await saveMutation.mutateAsync(parsed.data);
      alertToast.success(
        existingUserPhoto
          ? "Foto dokumentasi Anda berhasil diperbarui."
          : "Foto dokumentasi berhasil disimpan ke arsip rapat.",
      );
      onClose();
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Gagal menyimpan foto dokumentasi ke arsip.",
      );
    }
  }

  return (
    <ModalForm
      isOpen={isOpen}
      onClose={onClose}
      title={
        existingUserPhoto
          ? "Ganti Foto Dokumentasi Anda"
          : "Unggah Foto Dokumentasi"
      }
      subtitle="1 foto per peserta · mengunggah ulang akan mengganti foto sebelumnya"
      size="lg"
      footer={
        <>
          <Button
            variant="outline"
            size="md"
            fullWidth
            onClick={onClose}
            disabled={saveMutation.isPending}
          >
            Batal
          </Button>
          <Button
            variant="primary"
            size="md"
            fullWidth
            isLoading={saveMutation.isPending}
            disabled={!photo || isUploading}
            onClick={() => void handleSave()}
          >
            {existingUserPhoto
              ? "Simpan Perubahan Foto"
              : "Simpan Foto ke Arsip"}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {/* Rapat Banner */}
        <div className="flex items-center gap-3.5 rounded-2xl bg-primary-50 p-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary font-heading text-body-md font-bold text-white">
            G
          </span>
          <div>
            <p className="font-heading text-body-md font-bold text-ink">
              {rapat.judulRapat}
            </p>
            <p className="text-body-sm text-ink-muted">
              {formatShortDate(rapat.tanggal)} &middot; {rapat.waktuMulai}{" "}
              &middot; {rapat.lokasi}
            </p>
          </div>
        </div>

        {/* Dropzone (Single File) */}
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-primary/30 bg-surface px-4 py-6 text-center space-y-2.5">
          <div className="flex h-11 w-11 items-center justify-center rounded-full bg-primary-50 text-brand">
            {photo ? (
              <RefreshCw className="h-5 w-5" />
            ) : (
              <Upload className="h-5 w-5" />
            )}
          </div>
          <p className="font-heading text-body-sm font-bold text-ink">
            {photo
              ? "Pilih foto baru untuk mengganti foto saat ini"
              : "Pilih 1 foto dokumentasi dari perangkat"}
          </p>
          <p className="text-[12px] text-ink-muted">
            JPG, PNG, atau WEBP &middot; maks 10 MB &middot; 1 foto per peserta
          </p>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={(e) => void handleFileSelect(e)}
            className="hidden"
          />
          <Button
            variant="accent"
            size="sm"
            isLoading={isUploading}
            onClick={() => fileInputRef.current?.click()}
          >
            {photo ? "Ganti Foto" : "Pilih Foto"}
          </Button>
        </div>

        {/* Selected / Current Photo Preview */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-body-sm">
            <span className="font-semibold text-ink">Preview Foto Anda</span>
            {photo && (
              <span className="text-[12px] text-ink-muted">
                {photo.isExisting ? "Foto tersimpan saat ini" : "Siap disimpan"}
              </span>
            )}
          </div>

          {!photo ? (
            <p className="rounded-2xl border border-dashed border-border-soft p-4 text-center text-body-sm text-ink-muted">
              Belum ada foto yang dipilih. Silakan klik &quot;Pilih Foto&quot; di
              atas.
            </p>
          ) : (
            <div className="flex items-start gap-3.5 rounded-2xl bg-surface p-3.5">
              <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl border border-border-soft bg-card flex items-center justify-center text-ink-muted">
                {!imgBroken ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={photo.previewUrl}
                    alt={photo.caption || photo.fileName}
                    onError={() => setImgBroken(true)}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <ImageIcon className="h-6 w-6" />
                )}
              </div>

              <div className="flex-1 min-w-0 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-heading text-body-sm font-bold text-ink">
                      {photo.fileName}
                    </p>
                    <p className="inline-flex items-center gap-1 text-[12px] font-medium text-success">
                      <Check className="h-3.5 w-3.5" />
                      <span>
                        {photo.isExisting
                          ? "Tersimpan di arsip"
                          : `Siap disimpan${photo.sizeLabel ? ` · ${photo.sizeLabel}` : ""}`}
                      </span>
                    </p>
                  </div>
                  {!photo.isExisting && (
                    <button
                      type="button"
                      onClick={() => setPhoto(null)}
                      aria-label={`Hapus ${photo.fileName}`}
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-card text-ink-muted hover:text-danger-ink cursor-pointer"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  )}
                </div>

                <BareInput
                  type="text"
                  aria-label="Keterangan foto"
                  value={photo.caption}
                  onChange={(e) =>
                    setPhoto((prev) =>
                      prev ? { ...prev, caption: e.target.value } : null,
                    )
                  }
                  placeholder="Tambah keterangan (opsional)..."
                  className="w-full rounded-xl border border-border-default bg-card px-3.5 py-2 text-body-sm text-ink placeholder:text-ink-subtle transition-all duration-200 focus:border-primary focus:ring-2 focus:ring-primary/15 focus:outline-none"
                />
              </div>
            </div>
          )}
        </div>

        {errorMessage && <Alert status="error">{errorMessage}</Alert>}
      </div>
    </ModalForm>
  );
}
