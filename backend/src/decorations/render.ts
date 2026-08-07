// Rasterize border style (per-slot, F9 v2) & stiker/emoji (dari
// decorations/catalog.ts) jadi buffer PNG siap di-composite lewat sharp.
// Dipakai oleh processing/pipeline.ts.
import sharp from "sharp";
import {
  buildDecorationsSvg,
  getBorderStylePath,
  isBorderStrokeVisible,
  type DecorationItem,
} from "./catalog";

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

  const strokeVisible = isBorderStrokeVisible(borderStyleKey);
  const strokeWidth = Math.max(4, Math.min(slotWidth, slotHeight) * 0.025);

  const maskSvg = `<svg width="${slotWidth}" height="${slotHeight}" viewBox="0 0 ${slotWidth} ${slotHeight}" xmlns="http://www.w3.org/2000/svg"><path d="${path}" fill="#ffffff"/></svg>`;
  const strokeSvg = `<svg width="${slotWidth}" height="${slotHeight}" viewBox="0 0 ${slotWidth} ${slotHeight}" xmlns="http://www.w3.org/2000/svg"><path d="${path}" fill="none" stroke="${INK}" stroke-width="${strokeWidth}"/></svg>`;

  const maskBuffer = await sharp(Buffer.from(maskSvg)).png().toBuffer();
  const strokeBuffer = strokeVisible ? await sharp(Buffer.from(strokeSvg)).png().toBuffer() : null;

  // 1) Mask: dest-in blend supaya foto ke-clip persis ke shape (area di luar
  //    shape jadi transparan, akan menampakkan warna dasar canvas krem/putih
  //    di pipeline.ts).
  const masked = await sharp(photoBuffer)
    .ensureAlpha()
    .composite([{ input: maskBuffer, blend: "dest-in" }])
    .png()
    .toBuffer();

  // 2) Stroke: gambar garis bingkai di tepi shape yang sama, di atas hasil masking.
  if (!strokeBuffer) return masked;

  return sharp(masked).composite([{ input: strokeBuffer, blend: "over" }]).png().toBuffer();
}

/**
 * Render footer border tambahan yang digambar SEKALI di bawah slot terakhir.
 * Saat ini dipakai oleh style `polaroid-strip` saja.
 */
export async function renderBorderFooterLayer(
  borderStyleKey: string | null,
  slotWidth: number,
  slotHeight: number,
  footerHeight: number
): Promise<Buffer | null> {
  if (!borderStyleKey || footerHeight <= 0) return null;
  if (borderStyleKey !== "polaroid-strip") return null;
  const strokeVisible = isBorderStrokeVisible(borderStyleKey);

  const insetSide = Math.min(slotWidth, slotHeight) * 0.05;
  const strokeWidth = Math.max(4, Math.min(slotWidth, slotHeight) * 0.025);
  const radius = Math.max(8, Math.min(slotWidth, footerHeight) * 0.2);

  const x0 = insetSide;
  const x1 = slotWidth - insetSide;
  const y0 = 0;
  const y1 = footerHeight;

  const fillPath =
    `M ${x0} ${y0} ` +
    `L ${x1} ${y0} ` +
    `L ${x1} ${y1 - radius} Q ${x1} ${y1} ${x1 - radius} ${y1} ` +
    `L ${x0 + radius} ${y1} Q ${x0} ${y1} ${x0} ${y1 - radius} Z`;

  // Stroke tanpa garis atas supaya menyatu dengan slot terakhir (tidak double line).
  const strokePath =
    `M ${x0} ${y0} ` +
    `L ${x0} ${y1 - radius} Q ${x0} ${y1} ${x0 + radius} ${y1} ` +
    `L ${x1 - radius} ${y1} Q ${x1} ${y1} ${x1} ${y1 - radius} ` +
    `L ${x1} ${y0}`;

  const svg =
    `<svg width="${slotWidth}" height="${footerHeight}" viewBox="0 0 ${slotWidth} ${footerHeight}" xmlns="http://www.w3.org/2000/svg">` +
    `<path d="${fillPath}" fill="#FAF7F0"/>` +
    `${
      strokeVisible
        ? `<path d="${strokePath}" fill="none" stroke="${INK}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round"/>`
        : ""
    }` +
    `</svg>`;

  return sharp(Buffer.from(svg)).png().toBuffer();
}
