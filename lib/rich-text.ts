import { hasSqlInjectionPattern, hasXssPattern } from "./security";

const ALLOWED_TAGS = new Set([
  "p",
  "br",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "ol",
  "ul",
  "li",
]);

/**
 * Membersihkan HTML dari editor Tiptap agar hanya menyisakan tag format teks
 * & daftar yang aman (tanpa atribut, tanpa script, tanpa event handler).
 * Teks polos (data lama sebelum Tiptap) tetap dipertahankan dengan aman.
 */
export function sanitizeRichHtml(raw: string): string {
  if (!raw || typeof raw !== "string") return "";

  let cleaned = raw
    .replace(/\0|\u0000|%00/g, "")
    // Hapus blok tag berbahaya beserta isinya
    .replace(/<\s*(script|style|iframe|object|embed|applet)\b[^>]*>[\s\S]*?<\s*\/\s*\1\s*>/gi, "")
    .replace(/<\s*(script|style|iframe|object|embed|applet|meta|link|base)\b[^>]*\/?>/gi, "");

  // Pertahankan hanya tag yang ada di whitelist, dan buang semua atributnya
  cleaned = cleaned.replace(
    /<\s*(\/?)\s*([a-zA-Z0-9]+)(?:\s+[^>]*)?\s*(\/?)>/g,
    (_match, slash: string, tagName: string, selfClose: string) => {
      const lower = tagName.toLowerCase();
      if (!ALLOWED_TAGS.has(lower)) return "";
      if (lower === "br") return "<br />";
      if (slash) return `</${lower}>`;
      return selfClose ? `<${lower} />` : `<${lower}>`;
    },
  );

  return cleaned.trim();
}

/**
 * Validasi keamanan dasar untuk input rich text (tetap menolak XSS/SQLi).
 */
export function hasDangerousRichText(raw: string): boolean {
  if (!raw || typeof raw !== "string") return false;
  return hasXssPattern(raw) || hasSqlInjectionPattern(raw);
}

/**
 * Mengonversi HTML rich text menjadi teks polos yang rapi untuk preview ringkas
 * (mis. kartu Arsip Rapat atau catatan tindak lanjut tiket).
 */
export function stripRichHtmlToPlainText(html: string): string {
  if (!html || typeof html !== "string") return "";
  return html
    .replace(/<\s*br\s*\/?>/gi, "\n")
    .replace(/<\s*\/\s*(p|li)\s*>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
