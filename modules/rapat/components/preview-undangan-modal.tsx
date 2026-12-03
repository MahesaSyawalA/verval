"use client";

import { Download } from "lucide-react";
import { Button, ModalForm } from "@/components/ui";
import type { FormatRapatType } from "../types";

export interface PreviewUndanganData {
  rapatId?: string;
  judulRapat: string;
  tanggal: string;
  waktuMulai: string;
  waktuSelesai: string;
  lokasi: string;
  format: FormatRapatType;
  deskripsiAgenda?: string;
  nomorSurat?: string;
}

export interface PreviewUndanganModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirmSave?: () => void;
  isSubmitting?: boolean;
  data: PreviewUndanganData;
}

function formatLongIndonesianDate(dateStr: string): string {
  const date = new Date(dateStr);
  if (Number.isNaN(date.getTime())) return dateStr;
  return date.toLocaleDateString("id-ID", {
    weekday: "long",
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

function formatTodayIndonesianDate(): string {
  return new Date().toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "long",
    year: "numeric",
  });
}

export function PreviewUndanganModal({
  isOpen,
  onClose,
  onConfirmSave,
  isSubmitting = false,
  data,
}: PreviewUndanganModalProps) {
  const year = (() => {
    const d = new Date(data.tanggal);
    return Number.isNaN(d.getTime()) ? new Date().getFullYear() : d.getFullYear();
  })();
  const nomorSurat = data.nomorSurat ?? `360/UN40.C1.4.4/JM.01.03/${year}`;
  const tanggalSurat = formatTodayIndonesianDate();

  return (
    <ModalForm
      isOpen={isOpen}
      onClose={onClose}
      title="Preview Surat Undangan"
      subtitle="Format resmi Program Studi Rekayasa Perangkat Lunak UPI Cibiru"
      size="lg"
      footer={
        <>
          <Button
            variant="outline"
            size="md"
            fullWidth
            onClick={onClose}
            disabled={isSubmitting}
          >
            {onConfirmSave ? "Kembali Edit" : "Tutup"}
          </Button>
          {data.rapatId && !onConfirmSave && (
            <a
              href={`/api/rapat/${data.rapatId}/undangan-pdf`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-2xl bg-primary px-5 text-body-sm font-bold text-white hover:bg-primary-700 transition-colors"
            >
              <Download className="h-4 w-4" />
              <span>Unduh PDF Undangan</span>
            </a>
          )}
          {onConfirmSave && (
            <Button
              variant="primary"
              size="md"
              fullWidth
              isLoading={isSubmitting}
              onClick={onConfirmSave}
            >
              Simpan & Buat Undangan
            </Button>
          )}
        </>
      }
    >
      <div className="space-y-3">
        <div className="rounded-3xl bg-surface p-4 sm:p-5">
          <div className="rounded-2xl border border-border-soft bg-card p-6 sm:p-8 space-y-5 shadow-xs font-serif text-ink">
            {/* Kop Surat Resmi UPI Cibiru */}
            <div className="flex items-center gap-4 border-b-[2.5px] border-ink pb-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/assets/logos/upi-logos.png"
                alt="Logo Universitas Pendidikan Indonesia"
                className="h-16 w-16 shrink-0 object-contain"
              />
              <div className="flex-1 text-center leading-tight">
                <p className="text-[13px] tracking-wide">
                  KEMENTERIAN PENDIDIKAN TINGGI, SAINS,
                </p>
                <p className="text-[13px] tracking-wide">DAN TEKNOLOGI</p>
                <p className="text-[13px] tracking-wide">
                  UNIVERSITAS PENDIDIKAN INDONESIA
                </p>
                <p className="text-[13px] font-bold tracking-wide">
                  REKAYASA PERANGKAT LUNAK
                </p>
                <p className="mt-0.5 text-[10.5px]">
                  Jalan Raya Cibiru Km. 15 Bandung 40393 Telepon: (022) 7801840,
                </p>
                <p className="text-[10.5px]">
                  Laman http://kd-cibiru.upi.edu; surel/<i>e-mail</i>: kampus_cibiru@upi.edu
                </p>
              </div>
            </div>

            {/* Nomor / Lampiran / Perihal + Tanggal kanan */}
            <div className="flex flex-wrap items-start justify-between gap-2 text-[13px]">
              <dl className="grid grid-cols-[72px_1fr] gap-y-0.5">
                <dt>Nomor</dt>
                <dd>: {nomorSurat}</dd>
                <dt>Lampiran</dt>
                <dd>: -</dd>
                <dt>Perihal</dt>
                <dd>: Undangan {data.judulRapat || "Rapat Program Studi"}</dd>
              </dl>
              <span className="text-[13px]">{tanggalSurat}</span>
            </div>

            {/* Tujuan */}
            <div className="text-[13px] leading-snug">
              <p>Yth. Bapak/Ibu Dosen &amp; Staf</p>
              <p>Program Studi Rekayasa Perangkat Lunak</p>
              <p>Kampus UPI di Cibiru</p>
            </div>

            {/* Pembuka */}
            <div className="space-y-2 text-[13px] leading-relaxed text-justify">
              <p>Dengan hormat,</p>
              <p>
                {data.deskripsiAgenda
                  ? `${data.deskripsiAgenda} `
                  : ""}
                Sehubungan dengan hal tersebut, kami mengundang Bapak/Ibu Dosen
                dan Staf Program Studi Rekayasa Perangkat Lunak untuk hadir
                dalam {data.judulRapat || "Rapat Program Studi"} yang akan
                dilaksanakan pada:
              </p>
            </div>

            {/* Detail Jadwal */}
            <dl className="grid grid-cols-[110px_1fr] gap-y-1 pl-6 text-[13px]">
              <dt>Hari/Tanggal</dt>
              <dd>: {formatLongIndonesianDate(data.tanggal)}</dd>
              <dt>Waktu</dt>
              <dd>
                : {data.waktuMulai} – {data.waktuSelesai} WIB
              </dd>
              <dt>Tempat</dt>
              <dd>
                : {data.lokasi || "R. Prodi RPL Gd. B Lt.1"} ({data.format})
              </dd>
            </dl>

            <p className="text-[13px] leading-relaxed text-justify">
              Mengingat pentingnya agenda tersebut, kami mengharapkan kehadiran
              Bapak/Ibu tepat waktu. Demikian undangan ini kami sampaikan. Atas
              perhatian dan kehadiran Bapak/Ibu, kami ucapkan terima kasih.
            </p>

            {/* Tanda Tangan */}
            <div className="flex justify-end pt-3">
              <div className="w-56 text-[13px] leading-snug">
                <p>Ketua Prodi RPL,</p>
                <div className="h-14" />
                <p className="font-bold">M. Iqbal Ardimansyah, S.T., M.Kom.</p>
                <p className="text-[12px]">NIP. 920190219910328101</p>
              </div>
            </div>
          </div>
        </div>

        <p className="text-[12px] text-ink-muted">
          Surat undangan PDF resmi dengan kop surat UPI Cibiru dibuat otomatis
          dari data agenda rapat ini.
        </p>
      </div>
    </ModalForm>
  );
}
