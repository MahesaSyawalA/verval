"use client";

import { Upload, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { alertToast, Button, DatePicker, Input, ModalForm, Select, TextArea } from "@/components/ui";
import { getErrorMessage } from "@/lib/http";
import { cn, getInitials } from "@/lib/utils";
import { validateAndSanitizeForm } from "@/lib/security-client";
import { uploadUndanganFileApi } from "../api";
import { useCreateAgendaRapat, useUpdateAgendaRapat } from "../hooks/use-rapat";
import {
  createAgendaRapatSchema,
  isPastMeetingDate,
} from "../schemas/rapat.schema";
import {
  FORMAT_RAPAT_VALUES,
  type FormatRapatType,
  type MetodeUndanganType,
  type RapatItem,
  type RapatUserOption,
} from "../types";
import { PreviewUndanganModal } from "./preview-undangan-modal";

export interface CreateAgendaModalProps {
  isOpen: boolean;
  onClose: () => void;
  userOptions: RapatUserOption[];
  isLoadingUsers?: boolean;
  editingRapat?: RapatItem | null;
}

export function CreateAgendaModal({
  isOpen,
  onClose,
  userOptions,
  isLoadingUsers = false,
  editingRapat = null,
}: CreateAgendaModalProps) {
  const createMutation = useCreateAgendaRapat();
  const updateMutation = useUpdateAgendaRapat(editingRapat?.id ?? "");
  const isEditing = Boolean(editingRapat);
  const isSubmitting = createMutation.isPending || updateMutation.isPending;
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [judulRapat, setJudulRapat] = useState(
    () => editingRapat?.judulRapat ?? "",
  );
  const [nomorSurat, setNomorSurat] = useState(
    () => editingRapat?.nomorSurat ?? "",
  );
  const [tanggal, setTanggal] = useState(() =>
    editingRapat?.tanggal ? editingRapat.tanggal.slice(0, 10) : "",
  );
  const [waktuMulai, setWaktuMulai] = useState(
    () => editingRapat?.waktuMulai ?? "",
  );
  const [waktuSelesai, setWaktuSelesai] = useState(
    () => editingRapat?.waktuSelesai ?? "",
  );
  const [format, setFormat] = useState<FormatRapatType>(
    () => editingRapat?.format ?? "Luring",
  );
  const [lokasi, setLokasi] = useState(() => editingRapat?.lokasi ?? "");
  const OFFICIAL_KAPRODI_RPL_NIP = "920190219910328101";
  const kaprodiOption =
    userOptions.find((u) => u.nip === OFFICIAL_KAPRODI_RPL_NIP) ??
    userOptions.find((u) => u.role === "Kaprodi");
  const kaprodiId = kaprodiOption?.id ?? null;

  const withDefaultKaprodi = (ids: string[]) =>
    kaprodiId && !ids.includes(kaprodiId) ? [kaprodiId, ...ids] : ids;

  const [pesertaIds, setPesertaIds] = useState<string[]>(() =>
    withDefaultKaprodi(editingRapat?.peserta.map((p) => p.dosenId) ?? []),
  );
  const [pesertaSelectValue, setPesertaSelectValue] = useState<string>("");
  const [notulisId, setNotulisId] = useState(
    () => editingRapat?.notulisId ?? "",
  );
  const [deskripsiAgenda, setDeskripsiAgenda] = useState(
    () => editingRapat?.deskripsiAgenda ?? "",
  );
  const [metodeUndangan, setMetodeUndangan] = useState<MetodeUndanganType>(
    () => editingRapat?.metodeUndangan ?? "Generate_Otomatis",
  );
  const [fileUndangan, setFileUndangan] = useState<string>(
    () => editingRapat?.fileUndangan ?? "",
  );
  const [uploadedFileName, setUploadedFileName] = useState<string>(
    () => editingRapat?.fileUndangan?.split("/").pop() ?? "",
  );
  const [isUploading, setIsUploading] = useState(false);
  const [isReminderActive, setIsReminderActive] = useState(
    () => editingRapat?.isReminderActive ?? true,
  );
  const [previewOpen, setPreviewOpen] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setJudulRapat(editingRapat?.judulRapat ?? "");
      setNomorSurat(editingRapat?.nomorSurat ?? "");
      setTanggal(
        editingRapat?.tanggal ? editingRapat.tanggal.slice(0, 10) : "",
      );
      setWaktuMulai(editingRapat?.waktuMulai ?? "");
      setWaktuSelesai(editingRapat?.waktuSelesai ?? "");
      setFormat(editingRapat?.format ?? "Luring");
      setLokasi(editingRapat?.lokasi ?? "");
      setPesertaIds(
        withDefaultKaprodi(editingRapat?.peserta.map((p) => p.dosenId) ?? []),
      );
      setPesertaSelectValue("");
      setNotulisId(editingRapat?.notulisId ?? "");
      setDeskripsiAgenda(editingRapat?.deskripsiAgenda ?? "");
      setMetodeUndangan(editingRapat?.metodeUndangan ?? "Generate_Otomatis");
      setFileUndangan(editingRapat?.fileUndangan ?? "");
      setUploadedFileName(editingRapat?.fileUndangan?.split("/").pop() ?? "");
      setIsReminderActive(editingRapat?.isReminderActive ?? true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, editingRapat, kaprodiId]);

  const selectedPeserta = userOptions
    .filter((u) => pesertaIds.includes(u.id))
    .sort((a, b) => {
      if (a.id === kaprodiId && b.id !== kaprodiId) return -1;
      if (b.id === kaprodiId && a.id !== kaprodiId) return 1;
      if (a.role === "Kaprodi" && b.role !== "Kaprodi") return -1;
      if (b.role === "Kaprodi" && a.role !== "Kaprodi") return 1;
      return a.namaLengkap.localeCompare(b.namaLengkap, "id-ID");
    });

  function handleAddPeserta(id: string) {
    if (!id) return;
    if (id === "ALL") {
      setPesertaIds(userOptions.map((u) => u.id));
    } else {
      setPesertaIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
    }
    setPesertaSelectValue("");
  }

  function handleRemovePeserta(id: string) {
    if (kaprodiId && id === kaprodiId) return;
    setPesertaIds((prev) => prev.filter((item) => item !== id));
    setNotulisId((prev) => (prev === id ? "" : prev));
  }

  async function handleFileSelect(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploading(true);
    try {
      const uploaded = await uploadUndanganFileApi(file);
      alertToast.success(`Surat undangan "${uploaded.fileName}" berhasil diunggah.`);
      setFileUndangan(uploaded.path);
      setUploadedFileName(uploaded.fileName);
    } catch (err) {
      alertToast.error(
        getErrorMessage(err, "Gagal mengunggah berkas surat undangan."),
      );
    } finally {
      setIsUploading(false);
      e.target.value = "";
    }
  }

  async function handleSubmit() {

    const sanitized = validateAndSanitizeForm({
      judulRapat,
      nomorSurat: nomorSurat.trim() || undefined,
      tanggal,
      waktuMulai,
      waktuSelesai,
      format,
      lokasi,
      pesertaIds,
      notulisId,
      deskripsiAgenda,
      metodeUndangan,
      fileUndangan: fileUndangan || undefined,
      isReminderActive,
    });

    if (!sanitized) {
      return;
    }

    const parsed = createAgendaRapatSchema.safeParse(sanitized);

    if (!parsed.success) {
      alertToast.error(
        parsed.error.issues[0]?.message ?? "Data agenda rapat belum lengkap.",
      );
      return;
    }

    const isRetroactive = !editingRapat && isPastMeetingDate(parsed.data.tanggal);

    try {
      if (isEditing) {
        await updateMutation.mutateAsync(parsed.data);
        alertToast.success(
          "Agenda rapat & daftar peserta berhasil diperbarui.",
        );
      } else {
        await createMutation.mutateAsync({
          ...parsed.data,
          isReminderActive: isRetroactive
            ? false
            : parsed.data.isReminderActive,
        });
        alertToast.success(
          isRetroactive
            ? "Arsip rapat retroaktif berhasil disimpan dengan status Selesai."
            : "Agenda rapat berhasil dijadwalkan dan undangan dikirim.",
        );
      }
      setPreviewOpen(false);
      onClose();
    } catch (err) {
      alertToast.error(
        getErrorMessage(err, "Gagal menyimpan agenda rapat."),
      );
    }
  }

  return (
    <>
      <ModalForm
        isOpen={isOpen && !previewOpen}
        onClose={onClose}
        title={isEditing ? "Edit Agenda & Undangan Rapat" : "Buat Agenda Rapat"}
        subtitle={
          isEditing
            ? "Perbarui jadwal, undangan, atau daftar peserta (otomatis sinkron dengan daftar hadir)"
            : "Jadwalkan rapat dan undang peserta"
        }
        size="lg"
        footer={
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
            <Button
              variant="outline"
              size="md"
              fullWidth
              onClick={onClose}
              disabled={isSubmitting}
            >
              Batal
            </Button>
            <Button
              variant="primary"
              size="md"
              fullWidth
              isLoading={isSubmitting}
              disabled={isUploading}
              onClick={() => void handleSubmit()}
            >
              {isEditing ? "Simpan Perubahan" : "Simpan & Kirim Undangan"}
            </Button>
          </div>
        }
      >
        <div className="space-y-4">
          <Input
            label="Judul Rapat"
            required
            value={judulRapat}
            onChange={(e) => setJudulRapat(e.target.value)}
            placeholder="Evaluasi Kinerja Dosen Semester Ganjil"
          />

          <Input
            label="Nomor Surat (opsional)"
            value={nomorSurat}
            onChange={(e) => setNomorSurat(e.target.value)}
            placeholder="360/UN40.C1.4.4/JM.01.03/2026"
            helperText="Masukkan nomor surat resmi untuk ditampilkan pada surat undangan."
          />

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <DatePicker
              label="Tanggal"
              required
              value={tanggal}
              onChange={(e) => setTanggal(e.target.value)}
            />
            <Input
              label="Mulai"
              type="time"
              required
              value={waktuMulai}
              onChange={(e) => setWaktuMulai(e.target.value)}
            />
            <Input
              label="Selesai"
              type="time"
              required
              value={waktuSelesai}
              onChange={(e) => setWaktuSelesai(e.target.value)}
            />
          </div>

          {!isEditing && tanggal && isPastMeetingDate(tanggal) && (
            <p className="rounded-xl border border-info-ink/20 bg-info-bg px-3.5 py-2.5 text-xs leading-relaxed text-info-ink">
              Tanggal rapat sudah terlewat — agenda akan disimpan otomatis
              dengan status <span className="font-semibold">Selesai</span>{" "}
              (arsip retroaktif) agar Anda dapat langsung melengkapi Daftar
              Hadir, Notulensi, dan Foto Dokumentasi.
            </p>
          )}

          {/* Format Rapat Segmented */}
          <div className="space-y-1.5">
            <span className="block text-body-sm font-semibold text-ink">
              Format Rapat
            </span>
            <div className="grid grid-cols-3 rounded-2xl bg-surface p-1">
              {FORMAT_RAPAT_VALUES.map((item) => {
                const active = format === item;
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setFormat(item)}
                    className={cn(
                      "rounded-xl py-2.5 text-body-sm font-semibold transition-colors cursor-pointer",
                      active
                        ? "bg-primary text-white shadow-xs"
                        : "text-ink-muted hover:text-ink",
                    )}
                  >
                    {item}
                  </button>
                );
              })}
            </div>
          </div>

          <Input
            label="Lokasi"
            required
            value={lokasi}
            onChange={(e) => setLokasi(e.target.value)}
            placeholder="Ruang Sidang B"
          />

          {/* Peserta */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor="select-target-peserta"
                className="text-body-sm font-semibold text-ink"
              >
                Peserta Rapat ({selectedPeserta.length} dipilih)
                <span aria-hidden="true" className="ml-0.5 text-danger-ink">
                  *
                </span>
              </label>
              <div className="flex items-center gap-2">
                {selectedPeserta.length < userOptions.length && (
                  <button
                    type="button"
                    onClick={() => setPesertaIds(userOptions.map((u) => u.id))}
                    className="text-body-sm font-medium text-brand hover:underline cursor-pointer"
                  >
                    Pilih Semua ({userOptions.length})
                  </button>
                )}
                {selectedPeserta.length > (kaprodiId ? 1 : 0) && (
                  <button
                    type="button"
                    onClick={() => {
                      setPesertaIds(kaprodiId ? [kaprodiId] : []);
                      setNotulisId((prev) => (prev === kaprodiId ? prev : ""));
                    }}
                    className="text-body-sm font-medium text-danger-ink hover:underline cursor-pointer"
                  >
                    Kosongkan
                  </button>
                )}
              </div>
            </div>

            <Select
              id="select-target-peserta"
              placeholder="Pilih dosen / target peserta untuk ditambahkan..."
              isLoading={isLoadingUsers || userOptions.length === 0}
              value={pesertaSelectValue}
              onChange={(e) => handleAddPeserta(e.target.value)}
              options={[
                {
                  value: "ALL",
                  label: `👥 Semua Dosen (${userOptions.length} orang)`,
                  disabled: selectedPeserta.length === userOptions.length,
                },
                ...userOptions.map((u) => ({
                  value: u.id,
                  label: pesertaIds.includes(u.id)
                    ? `✓ ${u.namaLengkap} (Sudah dipilih)`
                    : u.namaLengkap,
                })),
              ]}
              aria-label="Pilih peserta rapat"
            />

            {/* Chips Peserta */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {selectedPeserta.map((p, idx) => (
                <span
                  key={p.id}
                  className="inline-flex items-center gap-2 rounded-full border border-border-soft bg-surface px-3 py-1.5 text-body-sm font-medium text-ink shadow-xs"
                >
                  <span
                    className={cn(
                      "flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold text-ink",
                      idx % 2 === 0 ? "bg-secondary" : "bg-accent",
                    )}
                  >
                    {getInitials(p.namaLengkap).slice(0, 1)}
                  </span>
                  <span>{p.namaLengkap.split(",")[0]}</span>
                  {p.role === "Kaprodi" ? (
                    <span className="rounded-full bg-primary-50 px-2 py-0.5 text-[10px] font-bold text-brand">
                      Kaprodi
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleRemovePeserta(p.id)}
                      className="text-ink-muted hover:text-danger-ink cursor-pointer transition-colors"
                      aria-label={`Hapus ${p.namaLengkap}`}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </span>
              ))}

              {selectedPeserta.length === 0 && (
                <p className="text-body-sm text-ink-muted italic py-1">
                  Belum ada peserta yang dipilih. Silakan pilih peserta melalui pilihan di atas.
                </p>
              )}
            </div>
          </div>

          {/* Notulis (Hanya dari peserta yang diundang/dipilih) */}
          <div className="space-y-1.5">
            <Select
              id="select-notulis-rapat"
              label="Notulis"
              required
              labelClassName="font-semibold"
              isLoading={isLoadingUsers || userOptions.length === 0}
              disabled={selectedPeserta.length === 0}
              value={notulisId}
              onChange={(e) => setNotulisId(e.target.value)}
              helperText={
                selectedPeserta.length === 0
                  ? "Pilih minimal 1 peserta rapat di atas agar dapat menunjuk notulis."
                  : `Menampilkan ${selectedPeserta.length} peserta yang diundang untuk dipilih sebagai notulis.`
              }
              options={[
                {
                  value: "",
                  label:
                    selectedPeserta.length === 0
                      ? "-- Pilih peserta rapat terlebih dahulu --"
                      : "-- Pilih Notulis Rapat --",
                },
                ...selectedPeserta.map((u) => ({
                  value: u.id,
                  label: u.namaLengkap,
                })),
              ]}
            />
          </div>

          {/* Agenda / Deskripsi */}
          <div className="space-y-1.5">
            <TextArea
              id="textarea-agenda-deskripsi"
              label="Agenda / Deskripsi"
              labelClassName="font-semibold"
              size="sm"
              rows={3}
              value={deskripsiAgenda}
              onChange={(e) => setDeskripsiAgenda(e.target.value)}
              placeholder="Tuliskan pokok bahasan rapat..."
            />
          </div>

          {/* Surat Undangan Segmented */}
          <div className="space-y-2.5">
            <span className="block text-body-sm font-semibold text-ink">
              Surat Undangan
            </span>
            <div className="grid grid-cols-2 rounded-2xl bg-surface p-1">
              <button
                type="button"
                onClick={() => setMetodeUndangan("Generate_Otomatis")}
                className={cn(
                  "rounded-xl py-2.5 text-body-sm font-semibold transition-colors cursor-pointer",
                  metodeUndangan === "Generate_Otomatis"
                    ? "bg-primary text-white shadow-xs"
                    : "text-ink-muted hover:text-ink",
                )}
              >
                Generate otomatis
              </button>
              <button
                type="button"
                onClick={() => setMetodeUndangan("Upload_Manual")}
                className={cn(
                  "rounded-xl py-2.5 text-body-sm font-semibold transition-colors cursor-pointer",
                  metodeUndangan === "Upload_Manual"
                    ? "bg-primary text-white shadow-xs"
                    : "text-ink-muted hover:text-ink",
                )}
              >
                Upload manual
              </button>
            </div>

            {metodeUndangan === "Generate_Otomatis" ? (
              <div className="flex items-center justify-between gap-3 rounded-2xl bg-primary-50 px-4 py-3.5">
                <div className="flex items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary font-heading text-body-sm font-bold text-white">
                    U
                  </span>
                  <div>
                    <p className="text-body-sm font-bold text-ink">
                      Undangan dibuat otomatis
                    </p>
                    <p className="text-[12px] text-ink-muted">
                      Memakai kop surat prodi, judul, jadwal, dan lokasi di atas
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewOpen(true)}
                  className="text-body-sm font-bold text-brand hover:underline shrink-0 cursor-pointer"
                >
                  Lihat preview
                </button>
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-primary/30 bg-surface px-4 py-6 text-center space-y-2">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary-50 text-brand">
                  <Upload className="h-5 w-5" />
                </div>
                <p className="text-body-sm font-bold text-ink">
                  {uploadedFileName || "Tarik surat undangan ke sini"}
                </p>
                <p className="text-[12px] text-ink-muted">
                  PDF &middot; maks 5 MB &middot; tersimpan sebagai bagian U di
                  arsip rapat
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.doc,.docx"
                  onChange={(e) => void handleFileSelect(e)}
                  className="hidden"
                />
                <Button
                  variant="accent"
                  size="sm"
                  isLoading={isUploading}
                  onClick={() => fileInputRef.current?.click()}
                >
                  Pilih File
                </Button>
              </div>
            )}
          </div>

          {/* Pengingat Otomatis */}
          <div className="flex items-center justify-between rounded-2xl bg-surface px-4 py-3">
            <div>
              <p className="text-body-sm font-semibold text-ink">
                Kirim pengingat otomatis
              </p>
              <p className="text-[12px] text-ink-muted">
                H-1 dan 1 jam sebelum rapat dimulai
              </p>
            </div>
            <input
              type="checkbox"
              aria-label="Kirim pengingat otomatis"
              checked={isReminderActive}
              onChange={(e) => setIsReminderActive(e.target.checked)}
              className="h-5 w-5 accent-primary cursor-pointer"
            />
          </div>

        </div>
      </ModalForm>

      <PreviewUndanganModal
        isOpen={previewOpen}
        onClose={() => setPreviewOpen(false)}
        onConfirmSave={() => void handleSubmit()}
        isSubmitting={isSubmitting}
        data={{
          rapatId: editingRapat?.id,
          judulRapat,
          nomorSurat: nomorSurat.trim() || undefined,
          tanggal,
          waktuMulai,
          waktuSelesai,
          lokasi,
          format,
          deskripsiAgenda,
        }}
      />
    </>
  );
}
