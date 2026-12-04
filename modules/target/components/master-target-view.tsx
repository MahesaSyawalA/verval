"use client";

import { FileDown, Plus, Upload } from "lucide-react";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/layout";
import {
  BareInput,
  Button,
  Card,
  DataTable,
  ErrorState,
  Select,
  type DataTableColumn,
} from "@/components/ui";
import { useDebounce } from "@/lib/use-debounce";
import { cn, getInitials } from "@/lib/utils";
import { formatTargetQuantity, isRupiahSatuan } from "@/modules/tiket/satuan";
import { useTargets } from "../hooks/use-targets";
import {
  KATEGORI_TARGET_META,
  KATEGORI_TARGET_VALUES,
  type KategoriTargetType,
  type MasterTargetItem,
} from "../types";
import { ImportTargetCsvModal } from "./import-target-csv-modal";
import { TargetFormModal } from "./target-form-modal";

export interface MasterTargetViewProps {
  userFullName: string;
}

const KATEGORI_BADGE_STYLES: Record<KategoriTargetType, string> = {
  IKU: "bg-primary-50 text-brand",
  IKK: "bg-warning-bg text-warning-ink",
  IKF: "bg-info-bg text-info-ink",
  IKP: "bg-success-bg text-success-ink",
};

export function MasterTargetView({ userFullName }: MasterTargetViewProps) {
  const [tahunFilter, setTahunFilter] = useState<string>("2026");
  const [kategoriFilter, setKategoriFilter] = useState<string>("Semua");
  const [search, setSearch] = useState<string>("");
  const debouncedSearch = useDebounce(search, 350);
  const [modalOpen, setModalOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [editingTarget, setEditingTarget] = useState<MasterTargetItem | null>(
    null,
  );

  const {
    data: allTargets = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useTargets({
    tahun: tahunFilter === "Semua" ? undefined : Number(tahunFilter),
    search: debouncedSearch.trim() || undefined,
  });

  const kategoriCounts = useMemo(() => {
    const counts: Record<KategoriTargetType, number> = {
      IKU: 0,
      IKK: 0,
      IKF: 0,
      IKP: 0,
    };
    for (const item of allTargets) {
      counts[item.kategori] = (counts[item.kategori] ?? 0) + 1;
    }
    return counts;
  }, [allTargets]);

  const targets = useMemo(() => {
    if (kategoriFilter === "Semua") return allTargets;
    return allTargets.filter((item) => item.kategori === kategoriFilter);
  }, [allTargets, kategoriFilter]);

  const nextSuggestedCode = useMemo(() => {
    const prefix = kategoriFilter === "Semua" ? "IKU" : kategoriFilter;
    const nextNumber = allTargets.length + 1;
    return `${prefix}-${String(nextNumber).padStart(2, "0")}`;
  }, [allTargets.length, kategoriFilter]);

  const columns: DataTableColumn<MasterTargetItem>[] = [
    {
      key: "no",
      header: "NO",
      className: "w-12 font-semibold text-ink",
      render: (_, index) => index + 1,
    },
    {
      key: "kode",
      header: "KODE",
      className: "w-24 font-medium text-ink",
      render: (row) => row.kodeTarget,
    },
    {
      key: "kategori",
      header: "KATEGORI",
      className: "w-28",
      render: (row) => (
        <div className="flex flex-col items-start gap-1">
          <span
            title={`${KATEGORI_TARGET_META[row.kategori].fullName} (${KATEGORI_TARGET_META[row.kategori].source})`}
            className={cn(
              "inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold",
              KATEGORI_BADGE_STYLES[row.kategori],
            )}
          >
            {row.kategori}
          </span>
          {row.jenisHasil === "Tambahan" && (
            <span className="text-[10px] font-medium text-ink-muted">
              Tambahan
            </span>
          )}
        </div>
      ),
    },
    {
      key: "nama",
      header: "INDIKATOR / TARGET",
      className: "font-medium text-ink min-w-[240px]",
      render: (row) => (
        <div className="space-y-0.5">
          <p className="font-semibold text-ink">{row.namaTarget}</p>
          {row.deskripsiIndikator && (
            <p className="text-[12px] text-ink-muted line-clamp-2">
              {row.deskripsiIndikator}
            </p>
          )}
        </div>
      ),
    },
    {
      key: "kuantitas",
      header: "TARGET PRODI",
      className: "w-36 text-ink",
      render: (row) =>
        isRupiahSatuan(row.satuan) ? (
          <span className="font-semibold">
            {formatTargetQuantity(row.kuantitasTotal, row.satuan)}
          </span>
        ) : (
          <span className="font-semibold">
            {row.kuantitasTotal.toLocaleString("id-ID")}{" "}
            <span className="font-normal text-ink-muted">{row.satuan}</span>
          </span>
        ),
    },
    {
      key: "formatBukti",
      header: "ISIAN BUKTI",
      className: "min-w-[200px]",
      render: (row) => (
        <div className="flex flex-wrap items-center gap-1.5">
          {row.formatBukti.map((fb) => (
            <span
              key={fb.id}
              title={`${fb.namaField} (${fb.tipeData} · ${fb.statusIsian})`}
              className="inline-flex items-center rounded-full bg-surface px-2.5 py-0.5 text-[12px] font-medium text-ink"
            >
              {fb.namaField}
            </span>
          ))}
        </div>
      ),
    },
    {
      key: "ditugaskan",
      header: "ALOKASI DOSEN",
      className: "w-40 text-ink",
      render: (row) => {
        const pct =
          row.kuantitasTotal > 0
            ? Math.min(
                100,
                Math.round(
                  (row.kuantitasDitugaskan / row.kuantitasTotal) * 100,
                ),
              )
            : 0;
        const sisa = Math.max(0, row.kuantitasTotal - row.kuantitasDitugaskan);
        return (
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[12px]">
              <span className="font-semibold text-ink">
                {row.kuantitasDitugaskan.toLocaleString("id-ID")} /{" "}
                {row.kuantitasTotal.toLocaleString("id-ID")}
              </span>
              <span className="text-ink-muted">{pct}%</span>
            </div>
            <div className="h-1.5 w-full rounded-full bg-surface overflow-hidden">
              <div
                className={cn(
                  "h-full rounded-full transition-all",
                  pct >= 100 ? "bg-success" : "bg-primary",
                )}
                style={{ width: `${pct}%` }}
              />
            </div>
            <p className="text-[11px] text-ink-muted">
              {sisa === 0
                ? "Terbagi penuh"
                : `Sisa ${isRupiahSatuan(row.satuan) ? formatTargetQuantity(sisa, row.satuan) : sisa.toLocaleString("id-ID")}`}
            </p>
          </div>
        );
      },
    },
    {
      key: "aksi",
      header: "AKSI",
      className: "w-24 text-right",
      render: (row) => (
        <Button
          variant="outline"
          size="sm"
          onClick={() => {
            setEditingTarget(row);
            setModalOpen(true);
          }}
        >
          Ubah
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        title={`Master Target SKP ${tahunFilter === "Semua" ? "Prodi" : tahunFilter}`}
        description={`Perjanjian kinerja Prodi RPL (IKU, IKK, IKF, IKP) yang diturunkan ke dosen · ${allTargets.length} indikator`}
        actions={
          <div className="flex items-center gap-2.5">
            <span className="rounded-full bg-card px-4 py-1.5 text-body-sm font-semibold text-brand shadow-xs border border-border-soft">
              Tahun {tahunFilter === "Semua" ? "Semua" : tahunFilter}
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-secondary font-heading text-body-sm font-bold text-on-secondary">
              {getInitials(userFullName)}
            </span>
          </div>
        }
      />

      {/* Ringkasan & Filter Cepat per Kategori SKP */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {KATEGORI_TARGET_VALUES.map((k) => {
          const active = kategoriFilter === k;
          const meta = KATEGORI_TARGET_META[k];
          return (
            <button
              key={k}
              type="button"
              onClick={() => setKategoriFilter(active ? "Semua" : k)}
              className={cn(
                "flex items-center justify-between rounded-2xl border p-4 text-left transition-all cursor-pointer",
                active
                  ? "border-primary bg-primary-50/70 ring-2 ring-primary/15"
                  : "border-border-soft bg-card hover:border-primary/40",
              )}
            >
              <div className="min-w-0">
                <span
                  className={cn(
                    "inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-bold",
                    KATEGORI_BADGE_STYLES[k],
                  )}
                >
                  {k}
                </span>
                <p className="mt-1.5 truncate text-[12px] font-medium text-ink-muted">
                  {meta.source}
                </p>
              </div>
              <span className="font-heading text-h5 font-bold text-ink">
                {kategoriCounts[k]}
              </span>
            </button>
          );
        })}
      </div>

      <Card className="p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 flex-1">
            <Select
              id="filter-tahun"
              label="Tahun"
              size="filter"
              value={tahunFilter}
              onChange={(e) => setTahunFilter(e.target.value)}
              className="min-w-[120px]"
              options={[
                { value: "2026", label: "2026" },
                { value: "2025", label: "2025" },
                { value: "2027", label: "2027" },
                { value: "2023", label: "2023" },
                { value: "Semua", label: "Semua" },
              ]}
            />

            <Select
              id="filter-kategori"
              label="Kategori"
              size="filter"
              value={kategoriFilter}
              onChange={(e) => setKategoriFilter(e.target.value)}
              className="min-w-[140px]"
              options={[
                { value: "Semua", label: "Semua Kategori" },
                ...KATEGORI_TARGET_VALUES.map((k) => ({
                  value: k,
                  label: `${k} · ${KATEGORI_TARGET_META[k].source}`,
                })),
              ]}
            />

            <div className="flex flex-col rounded-2xl border border-border-soft bg-card px-4 py-1.5 min-w-[220px] flex-1 max-w-sm transition-all duration-200 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15">
              <label
                htmlFor="filter-search-target"
                className="text-[11px] text-ink-muted"
              >
                Pencarian
              </label>
              <BareInput
                id="filter-search-target"
                type="search"
                placeholder="Nama, kode, atau indikator..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="bg-transparent text-body-sm text-ink placeholder:text-ink-subtle focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <a
              href={`/api/skp/matriks-pdf${tahunFilter !== "Semua" ? `?tahun=${tahunFilter}` : ""}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-11 items-center gap-2 rounded-2xl border border-border-default bg-card px-4 text-body-sm font-semibold text-ink hover:bg-primary-50 hover:text-brand transition-colors"
            >
              <FileDown className="h-4 w-4" />
              <span>Matriks Peran Hasil (PDF)</span>
            </a>
            <Button
              variant="outline"
              size="md"
              leftIcon={<Upload className="h-4 w-4" />}
              onClick={() => setImportOpen(true)}
            >
              Impor CSV
            </Button>
            <Button
              variant="primary"
              size="md"
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={() => {
                setEditingTarget(null);
                setModalOpen(true);
              }}
            >
              Tambah Target
            </Button>
          </div>
        </div>

        {isError ? (
          <ErrorState
            message={
              error instanceof Error
                ? error.message
                : "Gagal memuat daftar master target."
            }
            onRetry={() => refetch()}
          />
        ) : (
          <DataTable
            columns={columns}
            data={targets}
            rowKey={(row) => row.id}
            isLoading={isLoading}
            emptyTitle="Belum ada master target"
            emptyDescription="Tambahkan master target tahunan secara manual atau impor massal dari berkas CSV Perjanjian Kinerja."
          />
        )}

        <div className="pt-2 text-body-sm text-ink-muted">
          Menampilkan {targets.length} indikator target SKP · Format isian bukti
          dapat disesuaikan setiap tahun anggaran
        </div>
      </Card>

      <TargetFormModal
        key={
          editingTarget?.id ?? (modalOpen ? nextSuggestedCode : "target-closed")
        }
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        editingTarget={editingTarget}
        suggestedCode={nextSuggestedCode}
        isLoading={isLoading}
      />

      <ImportTargetCsvModal
        key={importOpen ? "import-csv-open" : "import-csv-closed"}
        isOpen={importOpen}
        onClose={() => setImportOpen(false)}
      />
    </div>
  );
}
