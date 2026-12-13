"use client";

import { Sparkles, UploadCloud, X } from "lucide-react";
import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { alertToast, BareInput, Button, DatePicker, ModalForm, Select, TextArea } from "@/components/ui";
import { AppError, formatZodError, getErrorMessage } from "@/lib/http";
import { validateAndSanitizeForm } from "@/lib/security-client";
import { cn, getInitials } from "@/lib/utils";
import {
  KATEGORI_TARGET_META,
  type MasterTargetItem,
} from "@/modules/target";
import { uploadSuratTugasFileApi } from "../api";
import { useCreateBatchTickets, useCreateTicket } from "../hooks/use-tickets";
import {
  formatTargetQuantity,
  formatThousandsId,
  isRupiahSatuan,
  sanitizePositiveIntInput,
} from "../satuan";
import {
  createBatchTiketSchema,
  createTiketSchema,
} from "../schemas/tiket.schema";
import {
  PRIORITAS_TIKET_VALUES,
  type DosenOption,
  type PrioritasTiketType,
} from "../types";

export interface CreateTicketModalProps {
  isOpen: boolean;
  onClose: () => void;
  targets: MasterTargetItem[];
  dosenOptions: DosenOption[];
  nextTicketNumber: number;
  isLoadingTargets?: boolean;
  isLoadingDosen?: boolean;
}

interface AssignmentDraftRow {
  dosenId: string;
  kuantitas: string;
}

export function CreateTicketModal({
  isOpen,
  onClose,
  targets,
  dosenOptions,
  nextTicketNumber,
  isLoadingTargets = false,
  isLoadingDosen = false,
}: CreateTicketModalProps) {
  const createSingleMutation = useCreateTicket();
  const createBatchMutation = useCreateBatchTickets();

  const [targetId, setTargetId] = useState("");
  const [dosenSelectValue, setDosenSelectValue] = useState("");
  const [rows, setRows] = useState<AssignmentDraftRow[]>([]);
  const [tenggatWaktu, setTenggatWaktu] = useState("");
  const [prioritas, setPrioritas] = useState<PrioritasTiketType>("Normal");
  const [catatanKaprodi, setCatatanKaprodi] = useState("");
  const [isReminderActive, setIsReminderActive] = useState(true);
  const [fileSuratTugas, setFileSuratTugas] = useState<string | null>(null);
  const [suratTugasFileName, setSuratTugasFileName] = useState<string | null>(
    null,
  );
  const [isUploadingSurat, setIsUploadingSurat] = useState(false);
  const suratInputRef = useRef<HTMLInputElement | null>(null);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const selectedTarget = targets.find((t) => t.id === targetId);
  const satuanLabel = selectedTarget?.satuan ?? "item";
  const isRupiah = isRupiahSatuan(satuanLabel);
  const isSubmitting =
    createSingleMutation.isPending || createBatchMutation.isPending;

  const alreadyAssigned = selectedTarget?.kuantitasDitugaskan ?? 0;
  const totalProdi = selectedTarget?.kuantitasTotal ?? 0;
  const sisaSebelum = Math.max(0, totalProdi - alreadyAssigned);
  const totalAkanDitugaskan = rows.reduce((sum, r) => {
    const n = Number(r.kuantitas);
    return sum + (Number.isFinite(n) && n > 0 ? Math.trunc(n) : 0);
  }, 0);
  const sisaSetelah = totalProdi - (alreadyAssigned + totalAkanDitugaskan);
  const pctSetelah =
    totalProdi > 0
      ? Math.min(
          100,
          Math.round(
            ((alreadyAssigned + totalAkanDitugaskan) / totalProdi) * 100,
          ),
        )
      : 0;

  const previewCode = `#TGT-2026-${String(nextTicketNumber).padStart(3, "0")}`;

  function handleAddDosen(id: string) {
    if (!id) return;
    if (id === "ALL") {
      setRows((prev) => {
        const existing = new Set(prev.map((r) => r.dosenId));
        const toAppend = dosenOptions
          .filter((d) => !existing.has(d.id))
          .map((d) => ({ dosenId: d.id, kuantitas: "" }));
        return [...prev, ...toAppend];
      });
    } else {
      setRows((prev) =>
        prev.some((r) => r.dosenId === id)
          ? prev
          : [...prev, { dosenId: id, kuantitas: "" }],
      );
    }
    setDosenSelectValue("");
  }

  function handleRemoveDosen(dosenId: string) {
    setRows((prev) => prev.filter((r) => r.dosenId !== dosenId));
  }

  function handleUpdateKuantitas(dosenId: string, val: string) {
    setRows((prev) =>
      prev.map((r) => (r.dosenId === dosenId ? { ...r, kuantitas: val } : r)),
    );
  }

  function handleDistributeEvenly() {
    if (rows.length === 0) return;
    const pool = sisaSebelum > 0 ? sisaSebelum : totalProdi;
    if (pool <= 0) return;

    const base = Math.floor(pool / rows.length);
    const remainder = pool % rows.length;
    setRows((prev) =>
      prev.map((r, idx) => ({
        ...r,
        kuantitas: String(Math.max(1, base + (idx < remainder ? 1 : 0))),
      })),
    );
  }

  async function handleSuratFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingSurat(true);
    try {
      const uploaded = await uploadSuratTugasFileApi(file);
      alertToast.success(`Surat penugasan "${uploaded.fileName}" berhasil diunggah.`);
      setFileSuratTugas(uploaded.path);
      setSuratTugasFileName(uploaded.fileName);
    } catch (err) {
      alertToast.error(
        getErrorMessage(err, "Gagal mengunggah berkas surat penugasan."),
      );
    } finally {
      setIsUploadingSurat(false);
      e.target.value = "";
    }
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFieldErrors({});

    if (rows.length === 0) {
      setFieldErrors({
        assignments: "Pilih minimal 1 dosen untuk diberi penugasan.",
      });
      alertToast.error("Pilih minimal 1 dosen untuk diberi penugasan.");
      return;
    }

    // DEF-23: Cegah penugasan melebihi sisa kuota Master Target Prodi
    if (selectedTarget && sisaSetelah < 0) {
      const msg = `Total kuantitas penugasan melebihi target Prodi (+${formatTargetQuantity(Math.abs(sisaSetelah), satuanLabel)}). Kurangi kuantitas terlebih dahulu.`;
      setFieldErrors({ assignments: msg });
      alertToast.error(msg);
      return;
    }

    // DEF-24: Cegah tenggat waktu di masa lalu (< hari ini)
    const todayIso = new Date().toLocaleDateString("en-CA");
    if (tenggatWaktu && tenggatWaktu < todayIso) {
      const msg = "Tenggat waktu tidak boleh lebih awal dari hari ini.";
      setFieldErrors({ tenggatWaktu: msg });
      alertToast.error(msg);
      return;
    }

    const sanitizedMeta = validateAndSanitizeForm({
      targetId,
      tenggatWaktu,
      prioritas,
      isReminderActive,
      catatanKaprodi: catatanKaprodi.trim() || undefined,
      fileSuratTugas: fileSuratTugas || undefined,
    });

    if (!sanitizedMeta) {
      return;
    }

    try {
      if (rows.length === 1) {
        const single = rows[0];
        const parsed = createTiketSchema.safeParse({
          ...sanitizedMeta,
          dosenId: single.dosenId,
          kuantitasDitugaskan: Number(single.kuantitas),
        });
        if (!parsed.success) {
          setFieldErrors(formatZodError(parsed.error));
          alertToast.error("Periksa kembali isian yang ditandai.");
          return;
        }
        await createSingleMutation.mutateAsync(parsed.data);
        alertToast.success(
          "Tiket penugasan berhasil dibuat dan dikirim ke dosen.",
        );
      } else {
        const parsed = createBatchTiketSchema.safeParse({
          ...sanitizedMeta,
          assignments: rows.map((r) => ({
            dosenId: r.dosenId,
            kuantitasDitugaskan: Number(r.kuantitas),
          })),
        });
        if (!parsed.success) {
          const errs = formatZodError(parsed.error);
          setFieldErrors(errs);
          alertToast.error(
            parsed.error.issues[0]?.message ??
              "Pastikan kuantitas setiap dosen minimal 1.",
          );
          return;
        }
        const res = await createBatchMutation.mutateAsync(parsed.data);
        alertToast.success(
          `${res.count} tiket penugasan berhasil dibuat dan dikirim ke masing-masing dosen.`,
        );
      }
      onClose();
    } catch (err) {
      if (err instanceof AppError && err.fields) setFieldErrors(err.fields);
      alertToast.error(getErrorMessage(err, "Gagal membuat tiket penugasan."));
    }
  }

  return (
    <ModalForm
      isOpen={isOpen}
      onClose={onClose}
      title="Buat Penugasan SKP"
      subtitle="Bagikan target Prodi ke satu atau beberapa dosen sekaligus dengan kuantitas masing-masing"
      size="lg"
      footer={
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <Button
            type="button"
            variant="outline"
            size="lg"
            fullWidth
            onClick={onClose}
            disabled={isSubmitting}
          >
            Batal
          </Button>
          <Button
            type="submit"
            form="create-ticket-form"
            variant="primary"
            size="lg"
            fullWidth
            isLoading={isSubmitting}
            disabled={isUploadingSurat || (Boolean(selectedTarget) && sisaSetelah < 0)}
          >
            {rows.length > 1
              ? `Buat ${rows.length} Tiket & Kirim`
              : "Buat Tiket & Kirim"}
          </Button>
        </div>
      }
    >
      <form id="create-ticket-form" onSubmit={handleSubmit} className="space-y-4" noValidate>

        <Select
          id="penugasan-target"
          label="Master Target SKP"
          required
          isLoading={isLoadingTargets || targets.length === 0}
          value={targetId}
          onChange={(e) => setTargetId(e.target.value)}
          error={fieldErrors.targetId}
          options={[
            { value: "", label: "-- Pilih Master Target --" },
            ...targets.map((t) => {
              const sisa = Math.max(0, t.kuantitasTotal - t.kuantitasDitugaskan);
              return {
                value: t.id,
                label: isRupiahSatuan(t.satuan)
                  ? `[${t.kategori}] ${t.namaTarget} (Sisa ${formatTargetQuantity(sisa, t.satuan)} / ${formatTargetQuantity(t.kuantitasTotal, t.satuan)})`
                  : `[${t.kategori}] ${t.namaTarget} (Sisa ${sisa.toLocaleString("id-ID")}/${t.kuantitasTotal.toLocaleString("id-ID")} ${t.satuan})`,
              };
            }),
          ]}
        />

        {/* Kartu Kuota & Sisa Target Prodi */}
        {selectedTarget && (
          <div className="rounded-2xl border border-border-soft bg-surface p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-primary-50 px-2.5 py-0.5 text-[11px] font-bold text-brand">
                  {selectedTarget.kategori} ·{" "}
                  {KATEGORI_TARGET_META[selectedTarget.kategori].source}
                </span>
                <span className="text-[12px] font-semibold text-ink">
                  Target Prodi: {formatTargetQuantity(totalProdi, satuanLabel)}
                </span>
              </div>
              <span
                className={cn(
                  "text-[12px] font-bold",
                  sisaSetelah < 0
                    ? "text-warning-ink"
                    : sisaSetelah === 0
                      ? "text-success-ink"
                      : "text-brand",
                )}
              >
                {sisaSetelah < 0
                  ? `Melebihi target Prodi (+${formatTargetQuantity(Math.abs(sisaSetelah), satuanLabel)})`
                  : sisaSetelah === 0
                    ? "Target Prodi terbagi penuh"
                    : `Sisa setelah penugasan: ${formatTargetQuantity(sisaSetelah, satuanLabel)}`}
              </span>
            </div>

            {selectedTarget.deskripsiIndikator && (
              <p className="text-[12px] text-ink-muted">
                {selectedTarget.deskripsiIndikator}
              </p>
            )}

            <div className="h-2 w-full rounded-full bg-card overflow-hidden">
              <div
                className={cn(
                  "h-full rounded-full transition-all",
                  sisaSetelah < 0
                    ? "bg-warning"
                    : pctSetelah >= 100
                      ? "bg-success"
                      : "bg-primary",
                )}
                style={{ width: `${pctSetelah}%` }}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-muted">
              <span>
                Sudah terbagi sebelumnya:{" "}
                <strong className="text-ink">
                  {alreadyAssigned.toLocaleString("id-ID")}
                </strong>
              </span>
              <span>
                Penugasan ini:{" "}
                <strong className="text-ink">
                  +{totalAkanDitugaskan.toLocaleString("id-ID")} {satuanLabel}
                </strong>
              </span>
            </div>
          </div>
        )}

        {/* Pembagian Multi-Dosen & Input Kuantitas Manual */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="penugasan-tambah-dosen"
              className="text-body-sm font-semibold text-ink"
            >
              Pembagian Dosen &amp; Kuantitas ({rows.length} dosen dipilih)
              <span aria-hidden="true" className="ml-0.5 text-danger-ink">
                *
              </span>
            </label>
            <div className="flex items-center gap-3">
              {rows.length > 0 && selectedTarget && (
                <button
                  type="button"
                  onClick={handleDistributeEvenly}
                  className="inline-flex items-center gap-1 text-[12px] font-semibold text-brand hover:underline cursor-pointer"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Bagi Rata Sisa
                </button>
              )}
              {rows.length < dosenOptions.length && (
                <button
                  type="button"
                  onClick={() => handleAddDosen("ALL")}
                  className="text-[12px] font-semibold text-brand hover:underline cursor-pointer"
                >
                  Pilih Semua ({dosenOptions.length})
                </button>
              )}
            </div>
          </div>

          <Select
            id="penugasan-tambah-dosen"
            placeholder="Pilih dosen untuk ditambahkan ke daftar penugasan..."
            isLoading={isLoadingDosen || dosenOptions.length === 0}
            value={dosenSelectValue}
            onChange={(e) => handleAddDosen(e.target.value)}
            error={fieldErrors.assignments || fieldErrors.dosenId}
            options={[
              {
                value: "ALL",
                label: `👥 Tambahkan Semua Dosen (${dosenOptions.length} orang)`,
                disabled: rows.length === dosenOptions.length,
              },
              ...dosenOptions.map((d) => ({
                value: d.id,
                label: rows.some((r) => r.dosenId === d.id)
                  ? `✓ ${d.namaLengkap} (Sudah dipilih)`
                  : d.namaLengkap,
              })),
            ]}
            aria-label="Tambah dosen penugasan"
          />

          {rows.length > 0 ? (
            <div className="max-h-56 space-y-2 overflow-y-auto no-scrollbar rounded-2xl border border-border-soft bg-surface/60 p-3">
              {rows.map((row, idx) => {
                const dosen = dosenOptions.find((d) => d.id === row.dosenId);
                return (
                  <div
                    key={row.dosenId}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border-soft bg-card px-3 py-2"
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <span
                        className={cn(
                          "flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-ink",
                          idx % 2 === 0 ? "bg-secondary" : "bg-accent",
                        )}
                      >
                        {getInitials(dosen?.namaLengkap ?? "D").slice(0, 1)}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate text-body-sm font-semibold text-ink">
                          {dosen?.namaLengkap ?? "Dosen"}
                        </p>
                        <p className="text-[11px] text-ink-muted">
                          NIP {dosen?.nip ?? "—"}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="flex items-center rounded-xl border border-border-soft bg-surface px-2.5 py-1 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15">
                        {isRupiah && (
                          <span className="mr-1 text-[12px] font-semibold text-ink-muted">
                            Rp
                          </span>
                        )}
                        <BareInput
                          type="text"
                          inputMode="numeric"
                          aria-label={`Kuantitas untuk ${dosen?.namaLengkap ?? "dosen"}`}
                          placeholder={isRupiah ? "10.000.000" : "Min. 1"}
                          value={
                            isRupiah
                              ? formatThousandsId(row.kuantitas)
                              : row.kuantitas
                          }
                          onChange={(e) =>
                            handleUpdateKuantitas(
                              row.dosenId,
                              sanitizePositiveIntInput(e.target.value),
                            )
                          }
                          className={cn(
                            "bg-transparent text-right text-body-sm font-semibold text-ink focus:outline-none",
                            isRupiah ? "w-32" : "w-24",
                          )}
                        />
                        {!isRupiah && (
                          <span className="ml-1.5 text-[11px] font-medium text-ink-muted">
                            {satuanLabel}
                          </span>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleRemoveDosen(row.dosenId)}
                        aria-label={`Hapus ${dosen?.namaLengkap ?? "dosen"}`}
                        className="flex h-8 w-8 items-center justify-center rounded-full bg-danger-bg text-danger-ink hover:opacity-80 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="rounded-2xl border border-dashed border-border-soft bg-surface/50 px-4 py-3 text-[12px] text-ink-muted">
              Belum ada dosen dipilih. Pilih 1 atau beberapa dosen di atas, lalu
              input kuantitas target masing-masing secara manual (mis. 15{" "}
              {satuanLabel.toLowerCase()}).
            </p>
          )}
          {fieldErrors.kuantitasDitugaskan && (
            <p role="alert" className="text-body-sm font-medium text-danger-ink">
              {fieldErrors.kuantitasDitugaskan}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <DatePicker
            name="tenggatWaktu"
            label="Tenggat"
            required
            value={tenggatWaktu}
            onChange={(e) => setTenggatWaktu(e.target.value)}
            error={fieldErrors.tenggatWaktu}
          />

          <Select
            id="penugasan-prioritas"
            label="Prioritas"
            required
            value={prioritas}
            onChange={(e) =>
              setPrioritas(e.target.value as PrioritasTiketType)
            }
            options={PRIORITAS_TIKET_VALUES.map((p) => ({
              value: p,
              label: p,
            }))}
          />
        </div>

        <TextArea
          id="penugasan-catatan"
          label="Catatan / instruksi untuk dosen"
          rows={2}
          placeholder="Contoh: Bimbing mahasiswa bimbingan akademik untuk mengikuti lomba nasional/internasional..."
          value={catatanKaprodi}
          onChange={(e) => setCatatanKaprodi(e.target.value)}
        />

        {/* Opsional: Unggah Surat Penugasan */}
        <div className="space-y-2">
          <span className="block text-body-sm font-semibold text-ink">
            Surat Penugasan (Opsional)
          </span>
          <input
            ref={suratInputRef}
            type="file"
            accept=".pdf,.doc,.docx,.png,.jpg,.jpeg"
            onChange={handleSuratFileChange}
            className="hidden"
          />
          {fileSuratTugas && suratTugasFileName ? (
            <div className="flex items-center justify-between gap-3 rounded-2xl border border-border-soft bg-surface px-4 py-2.5">
              <p className="truncate text-body-sm font-medium text-ink">
                {suratTugasFileName}
              </p>
              <button
                type="button"
                onClick={() => {
                  setFileSuratTugas(null);
                  setSuratTugasFileName(null);
                }}
                aria-label="Hapus lampiran surat penugasan"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-danger-bg text-danger-ink hover:opacity-80 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              disabled={isUploadingSurat}
              onClick={() => suratInputRef.current?.click()}
              className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-border-default bg-surface/60 px-4 py-3 text-body-sm font-semibold text-brand hover:bg-primary-50/60 transition-colors cursor-pointer"
            >
              <UploadCloud className="h-4 w-4" />
              <span>
                {isUploadingSurat
                  ? "Mengunggah surat penugasan..."
                  : "Unggah berkas Surat Penugasan (PDF / DOCX / Gambar)"}
              </span>
            </button>
          )}
        </div>

        <div className="flex items-center justify-between rounded-2xl bg-surface px-4 py-3">
          <div>
            <p className="text-body-md font-semibold text-ink">
              Kirim pengingat otomatis
            </p>
            <p className="text-body-sm text-ink-muted">
              7 hari dan 1 hari sebelum tenggat
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={isReminderActive}
            onClick={() => setIsReminderActive((prev) => !prev)}
            className={`relative inline-flex h-7 w-13 items-center rounded-full transition-colors cursor-pointer ${
              isReminderActive ? "bg-primary" : "bg-border-soft"
            }`}
          >
            <span
              className={`inline-block h-5 w-5 transform rounded-full bg-card transition-transform ${
                isReminderActive ? "translate-x-7" : "translate-x-1"
              }`}
            />
          </button>
        </div>

        <div className="rounded-2xl bg-warning-bg px-4 py-3 text-body-sm font-medium text-ink">
          {rows.length > 1
            ? `Akan dibuat ${rows.length} tiket otomatis mulai ${previewCode} · Status awal: Ditugaskan`
            : `Tiket otomatis: ${previewCode} · Status awal: Ditugaskan`}
        </div>
      </form>
    </ModalForm>
  );
}
