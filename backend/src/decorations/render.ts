// Rasterize border style (per-slot, F9 v2) & stiker/emoji (dari
// decorations/catalog.ts) jadi buffer PNG siap di-composite lewat sharp.
// Dipakai oleh processing/pipeline.ts.
import sharp from "sharp";
import { buildDecorationsSvg, getBorderStylePath, type DecorationItem } from "./catalog";

const INK = "#1a1a1a";

/**
 * Render layer stiker/emoji SAJA (border TIDAK lagi bagian dari fungsi ini —
 * lihat applyBorderToSlot di bawah, border sekarang per-slot bukan overlay
 * 1x di akhir seperti v1) jadi satu PNG (dengan alpha) di ukuran kanvas yang
 * diminta — siap dipakai sebagai input `sharp().composite([{ input, left: 0, top: 0 }])`.
 *
 * Kalau decorations kosong, tetap balikin buffer PNG transparan (bukan skip)
 * — supaya caller tidak perlu percabangan khusus.
 */
export async function renderDecorationsLayer(
  canvasWidth: number,
  canvasHeight: number,
  decorations: DecorationItem[]
): Promise<Buffer> {
  const svg = buildDecorationsSvg(canvasWidth, canvasHeight, decorations);
  return sharp(Buffer.from(svg)).png().toBuffer();
}

/**
 * [F9 v2] Terapkan border style ke SATU foto slot yang sudah di-resize: mask
 * foto ke bentuk shape (blend `dest-in`), lalu gambar stroke bingkai di tepi
 * shape YANG SAMA di atas hasil masking — mask & stroke dijamin selaras
 * karena berasal dari 1 path (`getBorderStylePath`, lihat catalog.ts).
 *
 * `photoBuffer` HARUS sudah berukuran persis slotWidth x slotHeight (hasil
 * resize `fit: cover` di pipeline.ts) sebelum dipanggil.
 *
 * Kalau borderStyleKey null/tidak dikenal, balikin photoBuffer apa adanya
 * (tanpa mask/stroke) — sesi lama tanpa border tetap valid.
 */
export async function applyBorderToSlot(
  photoBuffer: Buffer,
  borderStyleKey: string | null,
  slotWidth: number,
  slotHeight: number
): Promise<Buffer> {
  if (!borderStyleKey) return photoBuffer;

  const path = getBorderStylePath(borderStyleKey, slotWidth, slotHeight);
  if (!path) return photoBuffer;

  const strokeWidth = Math.max(4, Math.min(slotWidth, slotHeight) * 0.025);

  const maskSvg = `<svg width="${slotWidth}" height="${slotHeight}" viewBox="0 0 ${slotWidth} ${slotHeight}" xmlns="http://www.w3.org/2000/svg"><path d="${path}" fill="#ffffff"/></svg>`;
  const strokeSvg = `<svg width="${slotWidth}" height="${slotHeight}" viewBox="0 0 ${slotWidth} ${slotHeight}" xmlns="http://www.w3.org/2000/svg"><path d="${path}" fill="none" stroke="${INK}" stroke-width="${strokeWidth}"/></svg>`;

  const [maskBuffer, strokeBuffer] = await Promise.all([
    sharp(Buffer.from(maskSvg)).png().toBuffer(),
    sharp(Buffer.from(strokeSvg)).png().toBuffer(),
  ]);

  // 1) Mask: dest-in blend supaya foto ke-clip persis ke shape (area di luar
  //    shape jadi transparan, akan menampakkan warna dasar canvas krem/putih
  //    di pipeline.ts).
  const masked = await sharp(photoBuffer)
    .ensureAlpha()
    .composite([{ input: maskBuffer, blend: "dest-in" }])
    .png()
    .toBuffer();

  // 2) Stroke: gambar garis bingkai di tepi shape yang sama, di atas hasil masking.
  return sharp(masked)
    .composite([{ input: strokeBuffer, blend: "over" }])
    .png()
    .toBuffer();
}
