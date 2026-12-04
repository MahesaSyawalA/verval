"use client";

import {
  Download,
  Eye,
  FileText,
  Trash2,
  UploadCloud,
} from "lucide-react";
import { useRef, useState, type ChangeEvent } from "react";
import { alertToast, Button, ModalForm, StatusChip } from "@/components/ui";
import { AppError } from "@/lib/http";
import { uploadSuratTugasFileApi } from "../api";
import { useUpdateSuratTugas } from "../hooks/use-tickets";

export interface SuratTugasCardProps {
  ticketId: string;
  fileSuratTugas?: string | null;
  canManage: boolean;
}

function getFileDisplayName(storagePath: string): string {
  const base = storagePath.split("/").pop() ?? storagePath;
  return base.replace(/^\d{10,}-/, "");
}

function getFileExt(storagePath: string): string {
  return (storagePath.split(".").pop() ?? "FILE").toUpperCase();
}

function isPreviewableExt(ext: string): boolean {
  return ["PDF", "PNG", "JPG", "JPEG", "WEBP"].includes(ext);
}

export function SuratTugasCard({
  ticketId,
  fileSuratTugas,
  canManage,
}: SuratTugasCardProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const updateMutation = useUpdateSuratTugas(ticketId);
  const [isUploading, setIsUploading] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  const storageUrl = fileSuratTugas ? `/api/storage/${fileSuratTugas}` : null;
  const fileName = fileSuratTugas ? getFileDisplayName(fileSuratTugas) : null;
  const ext = fileSuratTugas ? getFileExt(fileSuratTugas) : "PDF";
  const isImage = ["PNG", "JPG", "JPEG", "WEBP"].includes(ext);
  const isPdf = ext === "PDF";
  const isBusy = isUploading || updateMutation.isPending;

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    try {
      const uploaded = await uploadSuratTugasFileApi(file);
      await updateMutation.mutateAsync(uploaded.path);
      alertToast.success(`Surat penugasan "${uploaded.fileName}" berhasil diunggah.`);
    } catch (err) {
      const msg =
        err instanceof AppError
          ? err.message
          : "Gagal mengunggah surat penugasan.";
      alertToast.error(msg);
    } finally {
      setIsUploading(false);
      e.target.value = "";
    }
  }

  async function handleRemove() {
    try {
      await updateMutation.mutateAsync(null);
      alertToast.success("Lampiran surat penugasan berhasil dihapus.");
    } catch (err) {
      const msg =
        err instanceof AppError
          ? err.message
          : "Gagal menghapus lampiran surat penugasan.";
      alertToast.error(msg);
    }
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-body-sm font-semibold text-ink">
          Surat Penugasan
        </p>
        {fileSuratTugas && (
          <StatusChip status="Surat Penugasan" tone="success" />
        )}
      </div>

      {canManage && (
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
          onChange={handleFileChange}
          className="hidden"
        />
      )}

      {fileSuratTugas && storageUrl && fileName ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border-soft bg-surface px-4 py-3">
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <span className="inline-flex shrink-0 items-center rounded-full bg-danger-bg px-3 py-1 text-[12px] font-bold text-danger-ink">
              {ext}
            </span>
            <div className="min-w-0">
              <p className="truncate text-body-sm font-semibold text-ink">
                {fileName}
              </p>
              <p className="text-[12px] text-ink-muted">
                Dilampirkan oleh Kaprodi
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isPreviewableExt(ext) && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                leftIcon={<Eye className="h-3.5 w-3.5" />}
                onClick={() => setPreviewOpen(true)}
              >
                Pratinjau
              </Button>
            )}
            <a
              href={storageUrl}
              target="_blank"
              rel="noopener noreferrer"
              download={fileName}
              className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-border-default bg-card px-3 text-[12px] font-semibold text-ink hover:bg-primary-50 hover:text-brand transition-colors"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Unduh</span>
            </a>
            {canManage && (
              <>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  isLoading={isBusy}
                  leftIcon={<UploadCloud className="h-3.5 w-3.5" />}
                  onClick={() => fileInputRef.current?.click()}
                >
                  Ganti
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={isBusy}
                  aria-label="Hapus surat penugasan"
                  onClick={() => void handleRemove()}
                >
                  <Trash2 className="h-3.5 w-3.5 text-danger-ink" />
                </Button>
              </>
            )}
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-border-soft bg-surface/60 px-4 py-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-card text-ink-muted border border-border-soft">
              <FileText className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="text-body-sm font-medium text-ink">
                Belum ada surat penugasan
              </p>
              <p className="text-[12px] text-ink-muted">
                {canManage
                  ? "Unggah berkas surat tugas (PDF, DOCX, atau gambar maks. 10 MB) agar dapat diunduh dosen."
                  : "Kaprodi belum melampirkan surat penugasan untuk tiket ini."}
              </p>
            </div>
          </div>

          {canManage && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              isLoading={isBusy}
              leftIcon={<UploadCloud className="h-3.5 w-3.5" />}
              onClick={() => fileInputRef.current?.click()}
            >
              Unggah Surat
            </Button>
          )}
        </div>
      )}

      {storageUrl && fileName && (
        <ModalForm
          isOpen={previewOpen}
          onClose={() => setPreviewOpen(false)}
          title="Pratinjau Surat Penugasan"
          subtitle={fileName}
          size="xl"
        >
          <div className="space-y-4">
            {isPdf ? (
              <iframe
                src={storageUrl}
                title={fileName}
                className="h-[68vh] w-full rounded-2xl border border-border-soft bg-surface"
              />
            ) : isImage ? (
              <div className="flex max-h-[68vh] items-center justify-center overflow-auto rounded-2xl border border-border-soft bg-surface p-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={storageUrl}
                  alt={fileName}
                  className="max-h-[62vh] rounded-xl object-contain"
                />
              </div>
            ) : null}

            <div className="flex justify-end gap-2">
              <a
                href={storageUrl}
                target="_blank"
                rel="noopener noreferrer"
                download={fileName}
                className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-body-sm font-semibold text-on-primary hover:opacity-90 transition-opacity"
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
