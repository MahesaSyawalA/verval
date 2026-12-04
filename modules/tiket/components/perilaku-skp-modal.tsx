"use client";

import { useState, type FormEvent } from "react";
import {
  Alert,
  alertToast,
  Button,
  ModalForm,
  Select,
  TextArea,
} from "@/components/ui";
import { AppError } from "@/lib/http";
import { validateAndSanitizeForm } from "@/lib/security-client";
import {
  BERAKHLAK_PERILAKU_ITEMS,
  saveEvaluasiPerilakuSkpSchema,
  type EvaluasiPerilakuSkpRecord,
  type PerilakuKerjaEvaluationMap,
} from "@/modules/target/perilaku-kerja";
import { useSaveEvaluasiPerilakuSkp } from "../hooks/use-tickets";
import {
  RATING_EKSPEKTASI_META,
  RATING_EKSPEKTASI_VALUES,
  type PerilakuKerjaAspectKey,
  type RatingEkspektasiType,
} from "../types";

export interface PerilakuSkpModalProps {
  isOpen: boolean;
  onClose: () => void;
  dosenId: string;
  dosenNama: string;
  tahun: number;
  initialRecord: EvaluasiPerilakuSkpRecord | null;
  submitLabel?: string;
  onSaved?: () => void;
}

function createInitialItems(
  record: EvaluasiPerilakuSkpRecord | null,
): PerilakuKerjaEvaluationMap {
  if (record) {
    return {
      berorientasiPelayanan: { ...record.items.berorientasiPelayanan },
      akuntabel: { ...record.items.akuntabel },
      kompeten: { ...record.items.kompeten },
      harmonis: { ...record.items.harmonis },
      loyal: { ...record.items.loyal },
      adaptif: { ...record.items.adaptif },
      kolaboratif: { ...record.items.kolaboratif },
    };
  }

  return {
    berorientasiPelayanan: { rating: "Sesuai_Ekspektasi", umpanBalik: "" },
    akuntabel: { rating: "Sesuai_Ekspektasi", umpanBalik: "" },
    kompeten: { rating: "Sesuai_Ekspektasi", umpanBalik: "" },
    harmonis: { rating: "Sesuai_Ekspektasi", umpanBalik: "" },
    loyal: { rating: "Sesuai_Ekspektasi", umpanBalik: "" },
    adaptif: { rating: "Sesuai_Ekspektasi", umpanBalik: "" },
    kolaboratif: { rating: "Sesuai_Ekspektasi", umpanBalik: "" },
  };
}

export function PerilakuSkpModal({
  isOpen,
  onClose,
  dosenId,
  dosenNama,
  tahun,
  initialRecord,
  submitLabel,
  onSaved,
}: PerilakuSkpModalProps) {
  const saveMutation = useSaveEvaluasiPerilakuSkp();
  const [items, setItems] = useState<PerilakuKerjaEvaluationMap>(() =>
    createInitialItems(initialRecord),
  );
  const [itemErrors, setItemErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  function updateItem(
    key: PerilakuKerjaAspectKey,
    patch: Partial<{ rating: RatingEkspektasiType; umpanBalik: string }>,
  ) {
    setItems((prev) => ({
      ...prev,
      [key]: { ...prev[key], ...patch },
    }));
    setItemErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setItemErrors({});
    setFormError(null);

    const sanitized = validateAndSanitizeForm({
      dosenId,
      tahun,
      items,
    });
    if (!sanitized) return;

    const parsed = saveEvaluasiPerilakuSkpSchema.safeParse(sanitized);
    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        if (issue.path[0] === "items" && typeof issue.path[1] === "string") {
          if (!nextErrors[issue.path[1]]) {
            nextErrors[issue.path[1]] = issue.message;
          }
        }
      }
      setItemErrors(nextErrors);
      setFormError(
        "Lengkapi 7 poin umpan balik berkelanjutan dan penilaian perilaku kerja (minimal 5 karakter per poin).",
      );
      return;
    }

    try {
      await saveMutation.mutateAsync(parsed.data);
      alertToast.success(
        "Penilaian & umpan balik 7 poin perilaku kerja berhasil disimpan.",
      );
      onClose();
      onSaved?.();
    } catch (err) {
      setFormError(
        err instanceof AppError
          ? err.message
          : "Gagal menyimpan penilaian perilaku kerja SKP.",
      );
    }
  }

  return (
    <ModalForm
      isOpen={isOpen}
      onClose={onClose}
      title="Penilaian Perilaku Kerja (7 Poin BerAKHLAK)"
      subtitle={`Dosen: ${dosenNama} · Tahun ${tahun}`}
      size="lg"
      footer={
        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 sm:gap-3">
          <Button
            type="button"
            variant="outline"
            size="md"
            className="w-full sm:w-auto sm:min-w-[120px] px-6 whitespace-nowrap"
            onClick={onClose}
            disabled={saveMutation.isPending}
          >
            Batal
          </Button>
          <Button
            type="submit"
            form="perilaku-skp-form"
            variant="primary"
            size="md"
            className="w-full sm:w-auto sm:min-w-[180px] px-6 whitespace-nowrap"
            isLoading={saveMutation.isPending}
          >
            {submitLabel ??
              (initialRecord ? "Simpan Perubahan" : "Simpan & Buka PDF")}
          </Button>
        </div>
      }
    >
      <form
        id="perilaku-skp-form"
        onSubmit={handleSubmit}
        className="space-y-4"
        noValidate
      >
        <p className="rounded-2xl bg-surface px-4 py-3 text-body-sm text-ink-muted">
          Isi umpan balik berkelanjutan dan penilaian untuk seluruh 7 aspek
          perilaku kerja sebelum membuka dokumen Evaluasi SKP (PDF). Data ini
          tersimpan per dosen per tahun dan dapat diubah kembali kapan saja.
        </p>

        {formError && <Alert status="error">{formError}</Alert>}

        <div className="space-y-4">
          {BERAKHLAK_PERILAKU_ITEMS.map((aspect, idx) => {
            const current = items[aspect.key];
            const err = itemErrors[aspect.key];
            return (
              <div
                key={aspect.key}
                className="space-y-3 rounded-2xl border border-border-soft bg-card p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1 flex-1 min-w-[220px]">
                    <p className="font-heading text-body-md font-bold text-ink">
                      {idx + 1}. {aspect.aspek}
                    </p>
                    <ul className="space-y-0.5 text-[12px] text-ink-muted">
                      {aspect.butir.map((b) => (
                        <li key={b}>{b}</li>
                      ))}
                    </ul>
                    <p className="pt-1 text-[12px] text-ink">
                      <span className="font-semibold">
                        Ekspektasi Khusus Pimpinan:
                      </span>{" "}
                      {aspect.ekspektasi}
                    </p>
                  </div>

                  <div className="w-full sm:w-56 shrink-0">
                    <Select
                      id={`perilaku-rating-${aspect.key}`}
                      label="Penilaian (1-3)"
                      value={current.rating}
                      onChange={(e) =>
                        updateItem(aspect.key, {
                          rating: e.target.value as RatingEkspektasiType,
                        })
                      }
                      options={RATING_EKSPEKTASI_VALUES.map((r) => ({
                        value: r,
                        label: `${RATING_EKSPEKTASI_META[r].score} · ${RATING_EKSPEKTASI_META[r].label}`,
                      }))}
                    />
                  </div>
                </div>

                <TextArea
                  id={`perilaku-umpan-balik-${aspect.key}`}
                  label="Umpan Balik Berkelanjutan Berdasarkan"
                  size="sm"
                  rows={2}
                  placeholder={`Contoh: ybs sudah menunjukkan perilaku ${aspect.aspek.toLowerCase()} sesuai ekspektasi.`}
                  value={current.umpanBalik}
                  onChange={(e) =>
                    updateItem(aspect.key, { umpanBalik: e.target.value })
                  }
                  error={err}
                />
              </div>
            );
          })}
        </div>
      </form>
    </ModalForm>
  );
}
