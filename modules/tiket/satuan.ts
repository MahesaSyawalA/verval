const ACCUMULATIVE_UNITS = new Set(["rupiah", "rp", "persen", "%"]);
const MASS_POPULATION_UNITS = new Set(["mahasiswa", "alumni", "responden"]);

export const MASS_UNIT_THRESHOLD = 20;
export const MAX_ACCUMULATIVE_SLOTS = 20;

/**
 * Menentukan apakah sebuah target memakai Mode Akumulatif / Rekap:
 * - Satuan nilai/uang/rasio (Rupiah, Persen, %)
 * - Satuan populasi massal (Mahasiswa, Alumni, Responden) dengan kuota > 20
 *
 * Pada mode ini 1 berkas bukti dapat mewakili keseluruhan nilai/rekap,
 * sehingga tidak membuat slot input sebanyak nilai kuantitas (mis. 33.333.333 slot).
 */
export function isAccumulativeSatuan(
  satuan: string,
  kuantitas: number,
): boolean {
  const normalized = satuan.trim().toLowerCase();
  if (ACCUMULATIVE_UNITS.has(normalized)) return true;
  if (
    MASS_POPULATION_UNITS.has(normalized) &&
    kuantitas > MASS_UNIT_THRESHOLD
  ) {
    return true;
  }
  return false;
}

/**
 * Format tampilan kuantitas + satuan secara rapi (mis. "Rp 33.333.333", "80%", "5 Artikel").
 */
export function formatTargetQuantity(
  kuantitas: number,
  satuan: string,
): string {
  const normalized = satuan.trim().toLowerCase();
  const formatted = kuantitas.toLocaleString("id-ID");
  if (normalized === "rupiah" || normalized === "rp") {
    return `Rp ${formatted}`;
  }
  if (normalized === "%" || normalized === "persen") {
    return `${formatted}%`;
  }
  return `${formatted} ${satuan}`;
}
