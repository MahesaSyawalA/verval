"use client";

import { Check, FileCheck2, Plus, Trash2, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { Alert, alertToast, BareInput, Button, ModalForm, Select } from "@/components/ui";
import type { PesertaTambahanItem, RapatItem, StatusKehadiranType } from "@/modules/rapat";
import { uploadDaftarHadirFileApi } from "../api";
import { useSaveDaftarHadirBukti } from "../hooks/use-presensi";

export interface UploadDaftarHadirModalProps {
  isOpen: boolean;
  onClose: () => void;
  rapat: RapatItem | null;
}

const STATUS_OPTIONS: Array<{ value: StatusKehadiranType; label: string }> = [
  { value: "Hadir", label: "Hadir" },
  { value: "Izin", label: "Izin" },
  { value: "Sakit", label: "Sakit" },
  { value: "Belum_Hadir", label: "Belum Hadir" },
];

export function UploadDaftarHadirModal({
  isOpen,
  onClose,
  rapat,
}: UploadDaftarHadirModalProps) {
  const saveMutation = useSaveDaftarHadirBukti(rapat?.id ?? "");
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [fileDaftarHadir, setFileDaftarHadir] = useState<string>(
    () => rapat?.fileDaftarHadir ?? "",
  );
  const [uploadedFileName, setUploadedFileName] = useState<string>(
    () => rapat?.fileDaftarHadir?.split("/").pop() ?? "",
  );
  const [isUploading, setIsUploading] = useState(false);

  const [statusMap, setStatusMap] = useState<
    Record<string, { status: StatusKehadiranType; keterangan: string }>
  >(() => {
    const initial: Record<
      string,
      { status: StatusKehadiranType; keterangan: string }
    > = {};
    for (const p of rapat?.peserta ?? []) {
      initial[p.dosenId] = {
        status: p.statusKehadiran,
        keterangan: p.keteranganAbsen ?? "",
      };
    }
    return initial;
  });

  const [pesertaTambahan, setPesertaTambahan] = useState<PesertaTambahanItem[]>(
    () => rapat?.pesertaTambahan ?? [],
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!isOpen || !rapat) return null;

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setErrorMessage(null);
    setIsUploading(true);
    try {
      const uploaded = await uploadDaftarHadirFileApi(file);
      setFileDaftarHadir(uploaded.path);
      setUploadedFileName(uploaded.fileName);
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Gagal mengunggah berkas daftar hadir bertanda tangan.",
      );
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  }

  function handleMarkAllPresent() {
    setStatusMap((prev) => {
      const next = { ...prev };
      for (const p of rapat?.peserta ?? []) {
        next[p.dosenId] = {
          status: "Hadir",
          keterangan: prev[p.dosenId]?.keterangan ?? "",
        };
      }
      return next;
    });
  }

  function handleAddTambahan() {
    setPesertaTambahan((prev) => [...prev, { nama: "", jabatan: "" }]);
  }

  function handleUpdateTambahan(
    index: number,
    patch: Partial<PesertaTambahanItem>,
  ) {
    setPesertaTambahan((prev) =>
      prev.map((item, i) => (i === index ? { ...item, ...patch } : item)),
    );
  }

  function handleRemoveTambahan(index: number) {
    setPesertaTambahan((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleSave() {
    setErrorMessage(null);

    const cleanedTambahan = pesertaTambahan
      .map((item) => ({
        nama: item.nama.trim(),
        jabatan: item.jabatan?.trim() || undefined,
      }))
      .filter((item) => item.nama.length > 0);

    try {
      await saveMutation.mutateAsync({
        fileDaftarHadir: fileDaftarHadir || null,
        pesertaStatuses: rapat!.peserta.map((p) => ({
          dosenId: p.dosenId,
          statusKehadiran: statusMap[p.dosenId]?.status ?? p.statusKehadiran,
          keteranganAbsen:
            statusMap[p.dosenId]?.keterangan?.trim() || undefined,
        })),
        pesertaTambahan: cleanedTambahan,
      });
      alertToast.success(
        "Bukti daftar hadir & rekap kehadiran berhasil disimpan.",
      );
      onClose();
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Gagal menyimpan bukti daftar hadir.",
      );
    }
  }

  return (
    <ModalForm
      isOpen={isOpen}
      onClose={onClose}
      title="Unggah & Rekap Daftar Hadir"
      subtitle="Unggah scan lembar daftar hadir bertanda tangan dan sesuaikan status kehadiran peserta"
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
            disabled={isUploading}
            onClick={() => void handleSave()}
          >
            Simpan Daftar Hadir
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        {/* Upload Bukti Scan Daftar Hadir */}
        <div className="space-y-2">
          <p className="text-body-sm font-semibold text-ink">
            1. Berkas Daftar Hadir Bertanda Tangan (PDF / Foto)
          </p>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed border-primary/35 bg-surface px-4 py-3.5">
            <div className="flex items-center gap-3 min-w-0">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-50 text-brand">
                {fileDaftarHadir ? (
                  <FileCheck2 className="h-5 w-5" />
                ) : (
                  <Upload className="h-5 w-5" />
                )}
              </span>
              <div className="min-w-0">
                <p className="truncate text-body-sm font-semibold text-ink">
                  {uploadedFileName || "Belum ada berkas bukti diunggah"}
                </p>
                <p className="text-[12px] text-ink-muted">
                  PDF, JPG, PNG, atau WEBP &middot; maks 10 MB
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {fileDaftarHadir && (
                <a
                  href={`/api/storage/${fileDaftarHadir}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-xl bg-primary-50 px-3 py-1.5 text-[12px] font-bold text-brand hover:bg-primary-100"
                >
                  Lihat Berkas
                </a>
              )}
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,image/jpeg,image/png,image/webp"
                onChange={(e) => void handleFileSelect(e)}
                className="hidden"
              />
              <Button
                variant="accent"
                size="sm"
                isLoading={isUploading}
                onClick={() => fileInputRef.current?.click()}
              >
                {fileDaftarHadir ? "Ganti Berkas" : "Pilih Berkas"}
              </Button>
            </div>
          </div>
        </div>

        {/* Rekap Status Kehadiran Peserta Undangan */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-body-sm font-semibold text-ink">
              2. Rekap Kehadiran Peserta Undangan ({rapat.peserta.length} orang)
            </p>
            <button
              type="button"
              onClick={handleMarkAllPresent}
              className="inline-flex items-center gap-1 rounded-full bg-success-bg px-3 py-1 text-[12px] font-bold text-success-ink hover:opacity-90 cursor-pointer"
            >
              <Check className="h-3.5 w-3.5" />
              <span>Tandai Semua Hadir</span>
            </button>
          </div>

          <div className="max-h-60 space-y-2 overflow-y-auto pr-1">
            {rapat.peserta.map((p, idx) => {
              const entry = statusMap[p.dosenId] ?? {
                status: p.statusKehadiran,
                keterangan: p.keteranganAbsen ?? "",
              };
              return (
                <div
                  key={p.dosenId}
                  className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2 rounded-2xl bg-surface px-3.5 py-2.5"
                >
                  <div className="sm:col-span-5 min-w-0">
                    <p className="truncate text-body-sm font-semibold text-ink">
                      {idx + 1}. {p.dosenNama}
                    </p>
                    <p className="text-[11px] text-ink-muted">{p.dosenNip}</p>
                  </div>
                  <div className="sm:col-span-3">
                    <Select
                      aria-label={`Status kehadiran ${p.dosenNama}`}
                      size="sm"
                      value={entry.status}
                      onValueChange={(val) =>
                        setStatusMap((prev) => ({
                          ...prev,
                          [p.dosenId]: {
                            ...entry,
                            status: val as StatusKehadiranType,
                          },
                        }))
                      }
                      options={STATUS_OPTIONS}
                    />
                  </div>
                  <div className="sm:col-span-4">
                    <BareInput
                      type="text"
                      aria-label={`Keterangan kehadiran ${p.dosenNama}`}
                      value={entry.keterangan}
                      onChange={(e) =>
                        setStatusMap((prev) => ({
                          ...prev,
                          [p.dosenId]: { ...entry, keterangan: e.target.value },
                        }))
                      }
                      placeholder="Keterangan (opsional)"
                      className="h-10 w-full rounded-xl border border-border-soft bg-card px-3 text-body-sm text-ink placeholder:text-ink-subtle transition-all duration-200 focus:border-primary focus:ring-2 focus:ring-primary/15 focus:outline-none"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Peserta Tambahan di Luar Undangan (mis. Direktur) */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-body-sm font-semibold text-ink">
                3. Peserta Tambahan di Luar Undangan (Opsional)
              </p>
              <p className="text-[12px] text-ink-muted">
                Catat peserta yang hadir di baris kosong lembar daftar hadir (mis. Direktur)
              </p>
            </div>
            <Button
              variant="outline"
              size="sm"
              leftIcon={<Plus className="h-3.5 w-3.5" />}
              onClick={handleAddTambahan}
            >
              Tambah
            </Button>
          </div>

          {pesertaTambahan.length > 0 && (
            <div className="space-y-2">
              {pesertaTambahan.map((extra, idx) => (
                <div
                  key={`extra-${idx}`}
                  className="grid grid-cols-1 sm:grid-cols-12 items-center gap-2 rounded-2xl bg-surface p-2.5"
                >
                  <div className="sm:col-span-6">
                    <BareInput
                      type="text"
                      aria-label={`Nama peserta tambahan ${idx + 1}`}
                      value={extra.nama}
                      onChange={(e) =>
                        handleUpdateTambahan(idx, { nama: e.target.value })
                      }
                      placeholder="Nama lengkap (contoh: Prof. Dr. ...)"
                      className="h-10 w-full rounded-xl border border-border-soft bg-card px-3 text-body-sm text-ink placeholder:text-ink-subtle transition-all duration-200 focus:border-primary focus:ring-2 focus:ring-primary/15 focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-5">
                    <BareInput
                      type="text"
                      aria-label={`Jabatan peserta tambahan ${idx + 1}`}
                      value={extra.jabatan ?? ""}
                      onChange={(e) =>
                        handleUpdateTambahan(idx, { jabatan: e.target.value })
                      }
                      placeholder="Jabatan / Instansi (contoh: Direktur)"
                      className="h-10 w-full rounded-xl border border-border-soft bg-card px-3 text-body-sm text-ink placeholder:text-ink-subtle transition-all duration-200 focus:border-primary focus:ring-2 focus:ring-primary/15 focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() => handleRemoveTambahan(idx)}
                      aria-label={`Hapus peserta tambahan ${idx + 1}`}
                      className="flex h-9 w-9 items-center justify-center rounded-xl text-ink-muted hover:bg-danger-bg hover:text-danger-ink cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {errorMessage && <Alert status="error">{errorMessage}</Alert>}
      </div>
    </ModalForm>
  );
}
