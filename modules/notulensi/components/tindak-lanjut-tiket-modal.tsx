"use client";

import { useState, type FormEvent } from "react";
import {
  Button,
  DatePicker,
  Input,
  ModalForm,
  Select,
  alertToast,
} from "@/components/ui";
import { formatZodError, getErrorMessage } from "@/lib/http";
import type { RapatItem } from "@/modules/rapat";
import { useTargets } from "@/modules/target/hooks/use-targets";
import { useCreateTindakLanjutTiket } from "../hooks/use-notulensi";
import { createTindakLanjutTiketSchema } from "../schemas/notulensi.schema";

export interface TindakLanjutTiketModalProps {
  isOpen: boolean;
  onClose: () => void;
  rapat: RapatItem;
}

export function TindakLanjutTiketModal({
  isOpen,
  onClose,
  rapat,
}: TindakLanjutTiketModalProps) {
  const { data: targetRes, isLoading: isLoadingTargets } = useTargets();
  const targets = targetRes?.data ?? [];
  const createMutation = useCreateTindakLanjutTiket(rapat.id);

  const [targetId, setTargetId] = useState("");
  const [dosenId, setDosenId] = useState("");
  const [kuantitas, setKuantitas] = useState("1");
  const [tenggatWaktu, setTenggatWaktu] = useState("");
  const [prioritas, setPrioritas] = useState<"Normal" | "Tinggi">("Normal");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFieldErrors({});

    const parsed = createTindakLanjutTiketSchema.safeParse({
      targetId,
      dosenId,
      kuantitasDitugaskan: Number(kuantitas),
      tenggatWaktu,
      prioritas,
    });

    if (!parsed.success) {
      setFieldErrors(formatZodError(parsed.error));
      alertToast.error("Periksa kembali isian konversi tindak lanjut.");
      return;
    }

    const todayIso = new Date().toLocaleDateString("en-CA");
    if (parsed.data.tenggatWaktu < todayIso) {
      setFieldErrors({
        tenggatWaktu: "Tenggat waktu tidak boleh lebih awal dari hari ini.",
      });
      alertToast.error("Tenggat waktu tidak boleh lebih awal dari hari ini.");
      return;
    }

    try {
      const res = await createMutation.mutateAsync(parsed.data);
      alertToast.success(
        `Tiket tindak lanjut ${res.data.kodeTiket} berhasil dibuat dan dikirim ke dosen.`,
      );
      onClose();
    } catch (err) {
      alertToast.error(
        getErrorMessage(err, "Gagal mengonversi tindak lanjut menjadi tiket."),
      );
    }
  }

  return (
    <ModalForm
      isOpen={isOpen}
      onClose={onClose}
      title="Konversi Tindak Lanjut ke Tiket SKP"
      subtitle={`Buat tiket penugasan dari tindak lanjut rapat "${rapat.judulRapat}"`}
      size="md"
      footer={
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <Button
            type="button"
            variant="outline"
            size="md"
            fullWidth
            onClick={onClose}
            disabled={createMutation.isPending}
          >
            Batal
          </Button>
          <Button
            type="submit"
            form="tindak-lanjut-tiket-form"
            variant="primary"
            size="md"
            fullWidth
            isLoading={createMutation.isPending}
          >
            Buat Tiket Tindak Lanjut
          </Button>
        </div>
      }
    >
      <form
        id="tindak-lanjut-tiket-form"
        onSubmit={handleSubmit}
        className="space-y-4"
        noValidate
      >
        <Select
          id="tl-target"
          label="Master Target SKP"
          required
          isLoading={isLoadingTargets}
          value={targetId}
          onChange={(e) => setTargetId(e.target.value)}
          error={fieldErrors.targetId}
          options={[
            { value: "", label: "Pilih Master Target SKP..." },
            ...targets.map((t) => ({
              value: t.id,
              label: `[${t.kategori}] ${t.namaTarget} (${t.kuantitasTotal} ${t.satuan})`,
            })),
          ]}
        />

        <Select
          id="tl-dosen"
          label="Dosen Penanggung Jawab"
          required
          value={dosenId}
          onChange={(e) => setDosenId(e.target.value)}
          error={fieldErrors.dosenId}
          options={[
            { value: "", label: "Pilih Dosen Peserta Rapat..." },
            ...rapat.peserta.map((p) => ({
              value: p.dosenId,
              label: p.dosenNama,
            })),
          ]}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <Input
            id="tl-kuantitas"
            name="kuantitas"
            type="number"
            min={1}
            label="Kuantitas Penugasan"
            required
            value={kuantitas}
            onChange={(e) => setKuantitas(e.target.value)}
            error={fieldErrors.kuantitasDitugaskan}
          />
          <Select
            id="tl-prioritas"
            label="Prioritas"
            value={prioritas}
            onChange={(e) =>
              setPrioritas(e.target.value as "Normal" | "Tinggi")
            }
            options={[
              { value: "Normal", label: "Normal" },
              { value: "Tinggi", label: "Tinggi" },
            ]}
          />
        </div>

        <DatePicker
          name="tenggatWaktu"
          label="Tenggat Waktu"
          required
          value={tenggatWaktu}
          onChange={(e) => setTenggatWaktu(e.target.value)}
          error={fieldErrors.tenggatWaktu}
        />
      </form>
    </ModalForm>
  );
}
