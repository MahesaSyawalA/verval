"use client";

import { Award, FileDown, Layers } from "lucide-react";
import Link from "next/link";
import { Card, Select } from "@/components/ui";
import { cn } from "@/lib/utils";
import {
  KATEGORI_TARGET_META,
  type KategoriTargetType,
} from "@/modules/target";
import type { SkpCategorySummaryItem, SkpEvaluasiSummary } from "../types";

export interface SkpOverviewSectionProps {
  title: string;
  selectedYear: string;
  availableYears: number[];
  onYearChange: (year: string) => void;
  categories: SkpCategorySummaryItem[];
  evaluasi: SkpEvaluasiSummary;
  isFetching?: boolean;
  pdfHref?: string;
  pdfLabel?: string;
}

const KATEGORI_STYLES: Record<
  KategoriTargetType,
  { badge: string; bar: string }
> = {
  IKU: { badge: "bg-primary-50 text-brand", bar: "bg-primary" },
  IKK: { badge: "bg-warning-bg text-warning-ink", bar: "bg-warning" },
  IKF: { badge: "bg-info-bg text-info-ink", bar: "bg-info" },
  IKP: { badge: "bg-success-bg text-success-ink", bar: "bg-success" },
};

export function SkpOverviewSection({
  title,
  selectedYear,
  availableYears,
  onYearChange,
  categories,
  evaluasi,
  isFetching = false,
  pdfHref,
  pdfLabel,
}: SkpOverviewSectionProps) {
  const belumDievaluasi = Math.max(
    0,
    evaluasi.totalCount - evaluasi.evaluatedCount,
  );

  return (
    <Card className="p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-50 text-brand">
            <Layers className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-heading text-h5 font-bold text-ink">{title}</h2>
            <p className="text-[12px] text-ink-muted">
              Ringkasan capaian per kategori SKP (IKU · IKK · IKF · IKP) &amp;
              evaluasi akhir tahun
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isFetching && (
            <span className="text-[11px] font-medium text-ink-muted">
              Memperbarui...
            </span>
          )}
          {pdfHref && pdfLabel && (
            <a
              href={pdfHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-11 items-center gap-1.5 rounded-2xl border border-border-default bg-card px-3.5 text-[12px] font-semibold text-ink hover:bg-primary-50 hover:text-brand transition-colors"
            >
              <FileDown className="h-4 w-4" />
              <span>{pdfLabel}</span>
            </a>
          )}
          <Select
            id="dashboard-filter-tahun-skp"
            label="Periode SKP"
            size="filter"
            value={selectedYear}
            onChange={(e) => onYearChange(e.target.value)}
            className="min-w-[140px]"
            options={[
              { value: "Semua", label: "Semua Tahun" },
              ...availableYears.map((y) => ({
                value: String(y),
                label: `Tahun ${y}`,
              })),
            ]}
          />
        </div>
      </div>

      {/* 4 Kategori SKP Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        {categories.map((cat) => {
          const meta = KATEGORI_TARGET_META[cat.kategori];
          const style = KATEGORI_STYLES[cat.kategori];
          return (
            <div
              key={cat.kategori}
              className="rounded-2xl border border-border-soft bg-surface/60 p-4 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  title={meta.fullName}
                  className={cn(
                    "inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold",
                    style.badge,
                  )}
                >
                  {cat.kategori}
                </span>
                <span className="font-heading text-h6 font-bold text-ink">
                  {cat.capaianPersen}%
                </span>
              </div>

              <div>
                <p className="text-[12px] font-semibold text-ink">
                  {meta.fullName}
                </p>
                <p className="text-[11px] text-ink-muted">{meta.source}</p>
              </div>

              <div className="h-2 w-full rounded-full bg-card overflow-hidden">
                <div
                  className={cn("h-full rounded-full transition-all", style.bar)}
                  style={{ width: `${Math.min(100, cat.capaianPersen)}%` }}
                />
              </div>

              <div className="flex items-center justify-between text-[11px] text-ink-muted">
                <span>{cat.totalTarget} indikator</span>
                <span>
                  {cat.tercapaiCount}/{cat.totalTiket} tiket tercapai
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Ringkasan Evaluasi Akhir Tahun SKP */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-surface px-4 py-3">
        <div className="flex flex-wrap items-center gap-2.5 text-[12px]">
          <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
            <Award className="h-4 w-4 text-brand" />
            Evaluasi Akhir Tahun ({evaluasi.evaluatedCount}/
            {evaluasi.totalCount}):
          </span>
          <span className="rounded-full bg-primary-50 px-2.5 py-0.5 font-bold text-brand">
            Di Atas: {evaluasi.diAtasCount}
          </span>
          <span className="rounded-full bg-success-bg px-2.5 py-0.5 font-bold text-success-ink">
            Sesuai: {evaluasi.sesuaiCount}
          </span>
          <span className="rounded-full bg-danger-bg px-2.5 py-0.5 font-bold text-danger-ink">
            Di Bawah: {evaluasi.diBawahCount}
          </span>
          <span className="rounded-full bg-card px-2.5 py-0.5 font-medium text-ink-muted border border-border-soft">
            Belum dinilai: {belumDievaluasi}
          </span>
        </div>

        <Link
          href="/tiket"
          className="text-[12px] font-bold text-brand hover:underline"
        >
          Kelola Evaluasi &rarr;
        </Link>
      </div>
    </Card>
  );
}
