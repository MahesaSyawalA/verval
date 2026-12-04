"use client";

import { Download, FileSpreadsheet, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { Alert, alertToast, Button, ModalForm } from "@/components/ui";
import { AppError } from "@/lib/http";
import {
  MASTER_TARGET_CSV_TEMPLATE,
  parseMasterTargetCsv,
  type ParsedCsvRow,
} from "../csv-import";
import { useImportTargets } from "../hooks/use-targets";
import type { ImportTargetsResult } from "../types";

export interface ImportTargetCsvModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ImportTargetCsvModal({
  isOpen,
  onClose,
}: ImportTargetCsvModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const importMutation = useImportTargets();

  const [fileName, setFileName] = useState<string>("");
  const [rows, setRows] = useState<ParsedCsvRow[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [resultSummary, setResultSummary] =
    useState<ImportTargetsResult | null>(null);

  const validInputs = rows
    .map((r) => r.input)
    .filter((item): item is NonNullable<ParsedCsvRow["input"]> =>
      Boolean(item),
    );
  const invalidRows = rows.filter((r) => Boolean(r.error));

  function handleDownloadTemplate() {
    const blob = new Blob(["\uFEFF" + MASTER_TARGET_CSV_TEMPLATE], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "template-master-target-skp-2026.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMessage(null);
    setResultSummary(null);

    if (!file.name.toLowerCase().endsWith(".csv")) {
      setErrorMessage(
        "Silakan pilih berkas CSV (.csv). Di Excel, pilih Save As → CSV (Comma delimited).",
      );
      return;
    }

    try {
      const text = await file.text();
      const parsed = parseMasterTargetCsv(text);
      if (parsed.length === 0) {
        setErrorMessage(
          "Berkas CSV kosong atau tidak memiliki baris data di bawah header.",
        );
        setRows([]);
        return;
      }
      setFileName(file.name);
      setRows(parsed);
    } catch {
      setErrorMessage("Gagal membaca berkas CSV.");
    } finally {
      e.target.value = "";
    }
  }

  async function handleImport() {
    if (validInputs.length === 0) {
      setErrorMessage("Tidak ada baris valid yang dapat diimpor.");
      return;
    }

    setErrorMessage(null);
    try {
      const res = await importMutation.mutateAsync(validInputs);
      setResultSummary(res.data);
      if (res.data.createdCount > 0) {
        alertToast.success(
          `${res.data.createdCount} master target berhasil diimpor.`,
        );
      } else {
        alertToast.info(
          "Tidak ada target baru ditambahkan (seluruh kode sudah terdaftar).",
        );
      }
    } catch (err) {
      setErrorMessage(
        err instanceof AppError
          ? err.message
          : "Gagal mengimpor master target.",
      );
    }
  }

  return (
    <ModalForm
      isOpen={isOpen}
      onClose={onClose}
      title="Impor Master Target (CSV / Excel)"
      subtitle="Unggah tabel Perjanjian Kinerja (IKU, IKK, IKF, IKP) secara massal"
      size="lg"
      footer={
        <div className="flex flex-wrap items-center justify-end gap-3">
          <Button
            variant="outline"
            size="md"
            onClick={onClose}
            disabled={importMutation.isPending}
          >
            Tutup
          </Button>
          <Button
            variant="primary"
            size="md"
            disabled={validInputs.length === 0 || Boolean(resultSummary)}
            isLoading={importMutation.isPending}
            onClick={() => void handleImport()}
          >
            Impor {validInputs.length > 0 ? `${validInputs.length} Target` : "Target"}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-surface p-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-brand">
              <FileSpreadsheet className="h-5 w-5" />
            </span>
            <div>
              <p className="text-body-sm font-bold text-ink">
                Template Perjanjian Kinerja SKP
              </p>
              <p className="text-[12px] text-ink-muted">
                Format CSV (kompatibel Excel) berisi contoh IKU, IKK, IKF, dan IKP
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            leftIcon={<Download className="h-4 w-4" />}
            onClick={handleDownloadTemplate}
          >
            Unduh Template CSV
          </Button>
        </div>

        <div className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-primary/35 bg-card px-4 py-6 text-center">
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(e) => void handleFileChange(e)}
          />
          <Upload className="h-6 w-6 text-brand" />
          <p className="text-body-sm font-semibold text-ink">
            {fileName ? `Berkas dipilih: ${fileName}` : "Pilih berkas CSV hasil ekspor Excel"}
          </p>
          <p className="text-[12px] text-ink-muted">
            Mendukung pemisah koma (,) maupun titik koma (;)
          </p>
          <Button
            type="button"
            variant="accent"
            size="sm"
            onClick={() => fileInputRef.current?.click()}
          >
            {fileName ? "Ganti Berkas CSV" : "Pilih Berkas CSV"}
          </Button>
        </div>

        {errorMessage && <Alert status="error">{errorMessage}</Alert>}

        {resultSummary && (
          <Alert status="success">
            Impor selesai: <strong>{resultSummary.createdCount}</strong> target
            berhasil ditambahkan
            {resultSummary.skippedCount > 0
              ? `, ${resultSummary.skippedCount} baris dilewati (kode duplikat/sudah ada).`
              : "."}
          </Alert>
        )}

        {rows.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[12px] text-ink-muted">
              <span>
                Pratinjau: <strong className="text-ink">{validInputs.length} valid</strong>
                {invalidRows.length > 0
                  ? ` · ${invalidRows.length} perlu diperbaiki`
                  : ""}
              </span>
              <span>Total {rows.length} baris</span>
            </div>

            <div className="max-h-60 overflow-auto no-scrollbar rounded-2xl border border-border-soft">
              <table className="w-full border-collapse text-left text-[12px]">
                <thead className="sticky top-0 bg-surface text-ink-muted">
                  <tr>
                    <th className="px-3 py-2">Baris</th>
                    <th className="px-3 py-2">Kode</th>
                    <th className="px-3 py-2">Kategori</th>
                    <th className="px-3 py-2">Nama Target</th>
                    <th className="px-3 py-2">Target</th>
                    <th className="px-3 py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-soft">
                  {rows.map((r) => (
                    <tr key={r.rowNumber} className="bg-card">
                      <td className="px-3 py-2 text-ink-muted">{r.rowNumber}</td>
                      <td className="px-3 py-2 font-semibold text-ink">
                        {r.rawKode}
                      </td>
                      <td className="px-3 py-2">
                        {r.input ? (
                          <span className="rounded-full bg-primary-50 px-2 py-0.5 text-[11px] font-bold text-brand">
                            {r.input.kategori}
                          </span>
                        ) : (
                          "—"
                        )}
                      </td>
                      <td className="px-3 py-2 text-ink">
                        {r.input?.namaTarget ?? "—"}
                      </td>
                      <td className="px-3 py-2 text-ink">
                        {r.input
                          ? `${r.input.kuantitasTotal.toLocaleString("id-ID")} ${r.input.satuan}`
                          : "—"}
                      </td>
                      <td className="px-3 py-2">
                        {r.error ? (
                          <span className="font-medium text-danger-ink">
                            {r.error}
                          </span>
                        ) : (
                          <span className="font-medium text-success-ink">
                            Siap impor
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    </ModalForm>
  );
}
