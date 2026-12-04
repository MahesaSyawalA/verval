"use client";

import { FileDown, Pencil, Plus } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/layout";
import {
  BareInput,
  Button,
  Card,
  ErrorState,
  Select,
  Skeleton,
  TablePagination,
  usePagination,
} from "@/components/ui";
import { useDebounce } from "@/lib/use-debounce";
import { cn, getInitials } from "@/lib/utils";
import { useTargets } from "@/modules/target";
import { useEvaluasiPerilakuSkp, useTickets } from "../hooks/use-tickets";
import { formatTargetQuantity, isAccumulativeSatuan } from "../satuan";
import {
  RATING_EKSPEKTASI_META,
  STATUS_TIKET_VALUES,
  type StatusTiketType,
} from "../types";
import { CreateTicketModal } from "./create-ticket-modal";
import { PerilakuSkpModal } from "./perilaku-skp-modal";
import { TicketStatusWithSteps } from "./ticket-status-steps";

export interface KaprodiTicketListProps {
  userFullName: string;
}

const STATUS_TABS: Array<{ key: "ALL" | StatusTiketType; label: string }> = [
  { key: "ALL", label: "Semua" },
  { key: "Ditugaskan", label: "Ditugaskan" },
  { key: "Dikerjakan", label: "Dikerjakan" },
  { key: "Menunggu_Verifikasi", label: "Menunggu Verifikasi" },
  { key: "Tercapai", label: "Tercapai" },
  { key: "Ditolak", label: "Ditolak" },
];

function formatShortDate(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  return date.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
  });
}

export function KaprodiTicketList({ userFullName }: KaprodiTicketListProps) {
  const [activeTab, setActiveTab] = useState<"ALL" | StatusTiketType>("ALL");
  const [dosenFilter, setDosenFilter] = useState<string>("ALL");
  const [search, setSearch] = useState<string>("");
  const debouncedSearch = useDebounce(search, 250);
  const [createOpen, setCreateOpen] = useState(false);
  const [perilakuModalMode, setPerilakuModalMode] = useState<
    null | "openPdfAfterSave" | "editOnly"
  >(null);

  const { data, isLoading, isError, error, refetch } = useTickets();
  const { data: targets = [], isLoading: isLoadingTargets } = useTargets();

  const allTickets = useMemo(() => data?.data ?? [], [data?.data]);
  const dosenOptions = useMemo(
    () => data?.dosenOptions ?? [],
    [data?.dosenOptions],
  );

  const selectedDosen = useMemo(
    () => dosenOptions.find((d) => d.id === dosenFilter) ?? null,
    [dosenOptions, dosenFilter],
  );
  const selectedDosenYear = useMemo(() => {
    if (dosenFilter === "ALL") return new Date().getFullYear();
    return (
      allTickets.find((t) => t.dosenId === dosenFilter)?.tahunTarget ??
      new Date().getFullYear()
    );
  }, [allTickets, dosenFilter]);

  const { data: perilakuStatus, isFetching: isCheckingPerilaku } =
    useEvaluasiPerilakuSkp(
      dosenFilter !== "ALL" ? dosenFilter : null,
      selectedDosenYear,
    );

  function openEvaluasiPdf(dosenId: string, tahun: number) {
    const url = `/api/skp/evaluasi-pdf?dosenId=${encodeURIComponent(dosenId)}&tahun=${tahun}`;
    window.open(url, "_blank", "noopener,noreferrer");
  }

  function handleEvaluasiPdfClick() {
    if (dosenFilter === "ALL") return;
    if (perilakuStatus?.hasEvaluated) {
      openEvaluasiPdf(dosenFilter, selectedDosenYear);
    } else {
      setPerilakuModalMode("openPdfAfterSave");
    }
  }

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = { ALL: allTickets.length };
    for (const st of STATUS_TIKET_VALUES) {
      counts[st] = allTickets.filter((t) => t.status === st).length;
    }
    return counts;
  }, [allTickets]);

  const filteredTickets = useMemo(() => {
    return allTickets.filter((t) => {
      if (activeTab !== "ALL" && t.status !== activeTab) return false;
      if (dosenFilter !== "ALL" && t.dosenId !== dosenFilter) return false;
      if (debouncedSearch.trim()) {
        const q = debouncedSearch.trim().toLowerCase();
        const matches =
          t.kodeTiket.toLowerCase().includes(q) ||
          t.namaTarget.toLowerCase().includes(q) ||
          t.kodeTarget.toLowerCase().includes(q) ||
          t.dosenNama.toLowerCase().includes(q);
        if (!matches) return false;
      }
      return true;
    });
  }, [allTickets, activeTab, dosenFilter, debouncedSearch]);

  const pagination = usePagination(filteredTickets);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Daftar Tiket Penugasan"
        description="Setiap target yang ditugaskan ke dosen menjadi satu tiket"
        actions={
          <div className="flex items-center gap-2.5">
            <span className="rounded-full bg-card px-4 py-1.5 text-body-sm font-semibold text-brand shadow-xs border border-border-soft">
              Tahun 2026
            </span>
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-secondary font-heading text-body-sm font-bold text-on-secondary">
              {getInitials(userFullName)}
            </span>
          </div>
        }
      />

      <Card className="p-6 space-y-5">
        {/* Status Filter Pills */}
        <div className="flex flex-wrap items-center gap-2.5">
          {STATUS_TABS.map((tab) => {
            const isActive = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setActiveTab(tab.key)}
                className={cn(
                  "inline-flex items-center gap-2 rounded-full px-4 py-2 text-body-sm font-semibold transition-colors cursor-pointer",
                  isActive
                    ? "bg-primary text-white shadow-xs"
                    : "bg-surface text-ink hover:bg-primary-50",
                )}
              >
                <span>{tab.label}</span>
                <span
                  className={cn(
                    "inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] font-bold",
                    isActive
                      ? "bg-card text-brand"
                      : "bg-primary-50 text-brand",
                  )}
                >
                  {statusCounts[tab.key] ?? 0}
                </span>
              </button>
            );
          })}
        </div>

        {/* Filters + Create Button */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 flex-1">
            <Select
              id="kaprodi-status-select"
              label="Status"
              size="filter"
              value={activeTab}
              onChange={(e) =>
                setActiveTab(e.target.value as "ALL" | StatusTiketType)
              }
              className="min-w-[160px]"
              options={STATUS_TABS.map((tab) => ({
                value: tab.key,
                label: tab.label,
              }))}
            />

            <Select
              id="kaprodi-dosen-select"
              label="Dosen"
              size="filter"
              isLoading={isLoading}
              value={dosenFilter}
              onChange={(e) => setDosenFilter(e.target.value)}
              className="min-w-[190px]"
              options={[
                { value: "ALL", label: "Semua dosen" },
                ...dosenOptions.map((d) => ({
                  value: d.id,
                  label: d.namaLengkap,
                })),
              ]}
            />

            <div className="flex flex-col rounded-2xl border border-border-soft bg-card px-4 py-1.5 min-w-[240px] flex-1 max-w-sm transition-all duration-200 focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15">
              <label
                htmlFor="kaprodi-search-input"
                className="text-[11px] text-ink-muted"
              >
                Pencarian
              </label>
              <BareInput
                id="kaprodi-search-input"
                type="search"
                placeholder="Kode tiket, target, dosen..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="bg-transparent text-body-sm text-ink placeholder:text-ink-subtle focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {dosenFilter !== "ALL" && (
              <a
                href={`/api/skp/rencana-pdf?dosenId=${encodeURIComponent(dosenFilter)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-11 items-center gap-2 rounded-2xl border border-border-default bg-card px-4 text-body-sm font-semibold text-ink hover:bg-primary-50 hover:text-brand transition-colors"
              >
                <FileDown className="h-4 w-4" />
                <span>Rencana SKP (PDF)</span>
              </a>
            )}
            {dosenFilter !== "ALL" ? (
              <>
                <button
                  type="button"
                  disabled={isCheckingPerilaku}
                  onClick={handleEvaluasiPdfClick}
                  className="inline-flex h-11 items-center gap-2 rounded-2xl border border-border-default bg-card px-4 text-body-sm font-semibold text-ink hover:bg-primary-50 hover:text-brand transition-colors cursor-pointer disabled:opacity-60"
                >
                  <FileDown className="h-4 w-4" />
                  <span>Evaluasi SKP (PDF)</span>
                </button>
                {perilakuStatus?.hasEvaluated && (
                  <button
                    type="button"
                    onClick={() => setPerilakuModalMode("editOnly")}
                    className="inline-flex h-11 items-center gap-2 rounded-2xl border border-border-default bg-card px-3.5 text-body-sm font-semibold text-ink-muted hover:bg-primary-50 hover:text-brand transition-colors cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span>Ubah Perilaku Kerja</span>
                  </button>
                )}
              </>
            ) : (
              <a
                href="/api/skp/matriks-pdf"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-11 items-center gap-2 rounded-2xl border border-border-default bg-card px-4 text-body-sm font-semibold text-ink hover:bg-primary-50 hover:text-brand transition-colors"
              >
                <FileDown className="h-4 w-4" />
                <span>Matriks Peran Hasil (PDF)</span>
              </a>
            )}
            <Button
              variant="primary"
              size="md"
              leftIcon={<Plus className="h-4 w-4" />}
              onClick={() => setCreateOpen(true)}
            >
              Buat Penugasan
            </Button>
          </div>
        </div>

        {/* Table */}
        {isLoading ? (
          <div className="space-y-3 py-4">
            <Skeleton className="h-14 w-full rounded-2xl" />
            <Skeleton className="h-18 w-full rounded-2xl" />
            <Skeleton className="h-18 w-full rounded-2xl" />
          </div>
        ) : isError ? (
          <ErrorState
            message={
              error instanceof Error
                ? error.message
                : "Gagal memuat daftar tiket penugasan."
            }
            onRetry={() => refetch()}
          />
        ) : (
          <div className="w-full overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-border-soft text-body-sm font-semibold uppercase tracking-wider text-ink-muted">
                  <th className="px-4 py-3">TIKET</th>
                  <th className="px-4 py-3">DOSEN</th>
                  <th className="px-4 py-3">PROGRES BUKTI</th>
                  <th className="px-4 py-3">STATUS</th>
                  <th className="px-4 py-3">TENGGAT</th>
                  <th className="px-4 py-3 text-right">AKSI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-soft/80">
                {pagination.pageItems.map((t) => {
                  const isWaitingVerify = t.status === "Menunggu_Verifikasi";
                  const isComplete = t.status === "Tercapai";

                  return (
                    <tr
                      key={t.id}
                      className={cn(
                        "transition-colors",
                        isWaitingVerify
                          ? "bg-accent-50/70 hover:bg-accent-50"
                          : "hover:bg-surface/50",
                      )}
                    >
                      <td className="px-4 py-4">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="font-heading text-body-sm font-bold text-brand">
                            {t.kodeTiket}
                          </p>
                          {t.kategoriTarget && (
                            <span className="rounded-full bg-primary-50 px-2 py-0.5 text-[10px] font-bold text-brand">
                              {t.kategoriTarget}
                            </span>
                          )}
                        </div>
                        <p className="font-heading text-body-md font-semibold text-ink">
                          {t.namaTarget}
                        </p>
                        <p className="text-body-sm text-ink-muted">
                          {t.kodeTarget} · {t.satuan}
                        </p>
                      </td>

                      <td className="px-4 py-4">
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-secondary font-heading text-body-sm font-bold text-on-secondary">
                            {getInitials(t.dosenNama)}
                          </span>
                          <span className="text-body-sm font-medium text-ink">
                            {t.dosenNama}
                          </span>
                        </div>
                      </td>

                      <td className="px-4 py-4 min-w-[160px]">
                        <p className="text-body-sm font-medium text-ink mb-1.5">
                          {isAccumulativeSatuan(
                            t.satuan,
                            t.kuantitasDitugaskan,
                          ) ? (
                            <>
                              {new Set(t.isianBukti.map((b) => b.urutanSubmisi)).size}{" "}
                              berkas &middot;{" "}
                              {formatTargetQuantity(
                                t.kuantitasDitugaskan,
                                t.satuan,
                              )}{" "}
                              &middot; {t.progresPersen}%
                            </>
                          ) : (
                            <>
                              {t.progresSubmisiCount.toLocaleString("id-ID")}/
                              {t.kuantitasDitugaskan.toLocaleString("id-ID")} ·{" "}
                              {t.progresPersen}%
                            </>
                          )}
                        </p>
                        <div className="h-2 w-32 rounded-full bg-border-soft overflow-hidden">
                          <div
                            className={cn(
                              "h-full rounded-full transition-all",
                              isComplete ? "bg-success" : "bg-primary",
                            )}
                            style={{ width: `${t.progresPersen}%` }}
                          />
                        </div>
                      </td>

                      <td className="px-4 py-4">
                        <div className="space-y-1.5">
                          <TicketStatusWithSteps status={t.status} />
                          {t.ratingEkspektasi && (
                            <span
                              className={cn(
                                "inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold",
                                t.ratingEkspektasi === "Di_Bawah_Ekspektasi"
                                  ? "bg-danger-bg text-danger-ink"
                                  : t.ratingEkspektasi === "Di_Atas_Ekspektasi"
                                    ? "bg-primary-50 text-brand"
                                    : "bg-success-bg text-success-ink",
                              )}
                            >
                              SKP: {RATING_EKSPEKTASI_META[t.ratingEkspektasi].label}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-4 py-4 text-body-sm font-medium text-ink">
                        {formatShortDate(t.tenggatWaktu)}
                      </td>

                      <td className="px-4 py-4 text-right">
                        <Link
                          href={`/tiket/${t.id}`}
                          className={cn(
                            "inline-flex h-9 items-center justify-center rounded-full px-4 text-body-sm font-semibold transition-colors",
                            isWaitingVerify
                              ? "bg-accent text-on-accent hover:bg-accent-500"
                              : "border border-primary/30 bg-card text-brand hover:bg-primary-50",
                          )}
                        >
                          {isWaitingVerify
                            ? "Verifikasi"
                            : t.status === "Ditolak"
                              ? "Revisi"
                              : "Lihat"}
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {!isLoading && !isError && (
          <TablePagination
            page={pagination.page}
            pageSize={pagination.pageSize}
            totalItems={pagination.totalItems}
            onPageChange={pagination.setPage}
            onPageSizeChange={pagination.setPageSize}
          />
        )}
      </Card>

      <CreateTicketModal
        key={createOpen ? `open-${allTickets.length}` : "create-ticket-closed"}
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        targets={targets}
        dosenOptions={dosenOptions}
        nextTicketNumber={allTickets.length + 22}
        isLoadingTargets={isLoadingTargets}
        isLoadingDosen={isLoading}
      />

      {selectedDosen && (
        <PerilakuSkpModal
          key={
            perilakuModalMode
              ? `perilaku-${selectedDosen.id}-${selectedDosenYear}-${perilakuStatus?.data?.updatedAt ?? "new"}-${perilakuModalMode}`
              : "perilaku-closed"
          }
          isOpen={perilakuModalMode !== null}
          onClose={() => setPerilakuModalMode(null)}
          dosenId={selectedDosen.id}
          dosenNama={selectedDosen.namaLengkap}
          tahun={selectedDosenYear}
          initialRecord={perilakuStatus?.data ?? null}
          submitLabel={
            perilakuModalMode === "openPdfAfterSave"
              ? "Simpan & Buka PDF"
              : "Simpan Perubahan"
          }
          onSaved={() => {
            if (perilakuModalMode === "openPdfAfterSave") {
              openEvaluasiPdf(selectedDosen.id, selectedDosenYear);
            }
          }}
        />
      )}
    </div>
  );
}
