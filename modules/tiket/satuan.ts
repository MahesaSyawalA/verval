const ACCUMULATIVE_UNITS = new Set(["rupiah", "rp", "persen", "%"]);
const MASS_POPULATION_UNITS = new Set(["mahasiswa", "alumni", "responden"]);

export const MASS_UNIT_THRESHOLD = 20;
export const MAX_ACCUMULATIVE_SLOTS = 20;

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

export function isRupiahSatuan(satuan: string): boolean {
  const normalized = satuan.trim().toLowerCase();
  return normalized === "rupiah" || normalized === "rp";
}

export function stripNonDigits(raw: string): string {
  return raw.replace(/\D/g, "");
}

/**
 * Membersihkan input bilangan bulat positif (>= 1): membuang karakter non-digit
 * (termasuk "-", "+", ".", "e") serta nol di awal sehingga tidak bisa input 0 atau negatif.
 */
export function sanitizePositiveIntInput(raw: string): string {
  return raw.replace(/\D/g, "").replace(/^0+/, "");
}

export function formatThousandsId(rawDigits: string): string {
  const digits = stripNonDigits(rawDigits);
  if (!digits) return "";
  return Number(digits).toLocaleString("id-ID");
}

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
