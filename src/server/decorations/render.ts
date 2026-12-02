// Rasterize stiker/emoji (dari src/shared/decorations/catalog.ts) jadi buffer PNG siap di-composite lewat sharp.
import sharp from "sharp";
import {
  buildDecorationsSvg,
  type DecorationItem,
} from "../../shared/decorations/catalog";

/**
 * Render layer stiker/emoji SAJA jadi satu PNG (dengan alpha) di ukuran kanvas yang diminta.
 * Dipakai oleh pipeline.ts. Jika decorations kosong, balikin buffer PNG transparan.
 */
export async function renderDecorationsLayer(
  canvasWidth: number,
  canvasHeight: number,
  decorations: DecorationItem[]
): Promise<Buffer> {
  const svg = buildDecorationsSvg(canvasWidth, canvasHeight, decorations);
  return sharp(Buffer.from(svg)).png().toBuffer();
}