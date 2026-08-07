// Pipeline image processing pakai `sharp`
// Lihat docs/ARCHITECTURE.md bagian "Image processing" untuk urutan langkah lengkap:
// 1. Terima raw image per slot
// 2. Apply filter (preset warna/brightness/contrast)
// 3. Simpan foto per slot + catat slot_index
// 4. Setelah semua slot terisi, composite ke satu photostrip final sesuai
//    template.slot_layout — [F9 v2] border style sekarang diterapkan PER-SLOT
//    (mask ke shape + stroke bingkai, lewat decorations/render.ts
//    applyBorderToSlot) SEBELUM tiap foto ditempel ke posisinya, bukan 1x
//    overlay besar di akhir seperti v1. Stiker/emoji (decorations) tetap
//    di-overlay 1x di akhir seperti v1 (posisinya relatif ke seluruh canvas).
//    frame_asset_path template LAMA tidak lagi dipakai di jalur ini (lihat
//    ARCHITECTURE.md).

import sharp from "sharp";
import { mkdir } from "node:fs/promises";
import { join, dirname } from "node:path";
import { existsSync } from "node:fs";
import { db } from "../storage/db";
import {
  renderDecorationsLayer,
  applyBorderToSlot,
  renderBorderFooterLayer,
} from "../decorations/render";
import { getBorderStyleFooterRatio } from "../decorations/catalog";
import type { DecorationItem } from "../decorations/catalog";

// Krem lembut (#FAF7F0, "background utama" — lihat UI_DESIGN_AND_TEMPLATES.md)
// jadi warna dasar canvas final. Ini juga yang tampak di area luar shape kalau
// border tidak mengisi penuh kotak slot (mis. blob-organic/scalloped-arch).
const CANVAS_BACKGROUND = { r: 250, g: 247, b: 240, alpha: 1 };

export type FilterPreset = "pop" | "pastel" | "bold" | "klasik";

const LOCAL_STORAGE_PATH = process.env.LOCAL_STORAGE_PATH || "./storage/local";

/** Pastikan folder tujuan ada sebelum nulis file. */
async function ensureDir(filePath: string) {
  await mkdir(dirname(filePath), { recursive: true });
}

interface SlotLayoutItem {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface TemplateRow {
  id: number;
  name: string;
  slot_count: number;
  layout_type: string;
  canvas_width: number;
  canvas_height: number;
  slot_layout: string; // JSON
  frame_asset_path: string | null;
}

interface SessionRow {
  id: number;
  template_id: number;
  status: string;
  final_local_path: string | null;
  border_style_key: string | null;
  decorations: string | null; // JSON array DecorationItem[]
}

interface PhotoRow {
  id: number;
  session_id: number;
  slot_index: number;
  local_path: string;
  filter_used: string | null;
}

/**
 * Terapkan preset filter warna/brightness/contrast ke satu foto.
 * Preset di-tune manual pakai sharp `.modulate()` + `.linear()` (contrast) + `.tint()`.
 * - pop:    saturasi & brightness naik, kesan cerah/ceria
 * - pastel: saturasi turun, brightness naik dikit, tint lembut
 * - bold:   kontras & saturasi naik signifikan
 * - klasik: hitam-putih halus (grayscale + kontras dijaga)
 */
export async function applyFilter(
  rawImagePath: string,
  filter: FilterPreset
): Promise<{ processedPath: string }> {
  if (!existsSync(rawImagePath)) {
    throw new Error(`applyFilter: file sumber tidak ditemukan: ${rawImagePath}`);
  }

  let pipeline = sharp(rawImagePath).rotate(); // auto-orient berdasarkan EXIF

  switch (filter) {
    case "pop":
      pipeline = pipeline
        .modulate({ brightness: 1.08, saturation: 1.35 })
        .linear(1.05, -8); // sedikit tambah kontras
      break;
    case "pastel":
      pipeline = pipeline
        .modulate({ brightness: 1.1, saturation: 0.65 })
        .tint({ r: 255, g: 250, b: 245 });
      break;
    case "bold":
      pipeline = pipeline
        .modulate({ brightness: 1.0, saturation: 1.5 })
        .linear(1.18, -20);
      break;
    case "klasik":
      pipeline = pipeline.grayscale().linear(1.1, -10);
      break;
    default:
      throw new Error(`applyFilter: preset tidak dikenal: ${filter}`);
  }

  const filename = `filtered-${Date.now()}-${filter}.jpg`;
  const processedPath = join(LOCAL_STORAGE_PATH, "processed", filename);
  await ensureDir(processedPath);

  await pipeline.jpeg({ quality: 90 }).toFile(processedPath);

  return { processedPath };
}

/**
 * Composite semua foto slot (sesuai template.slot_layout) jadi satu
 * photostrip final, lalu overlay frame_asset_path di atasnya.
 * Update sessions.final_local_path setelah selesai.
 */
export async function compositePhotostrip(sessionId: number): Promise<{ finalPath: string }> {
  const session = db.query("SELECT * FROM sessions WHERE id = ?").get(sessionId) as
    | SessionRow
    | undefined;
  if (!session) {
    throw new Error(`compositePhotostrip: session ${sessionId} tidak ditemukan`);
  }

  const template = db
    .query("SELECT * FROM templates WHERE id = ?")
    .get(session.template_id) as TemplateRow | undefined;
  if (!template) {
    throw new Error(`compositePhotostrip: template ${session.template_id} tidak ditemukan`);
  }

  const slotLayout: SlotLayoutItem[] = JSON.parse(template.slot_layout);

  const photos = db
    .query("SELECT * FROM photos WHERE session_id = ? ORDER BY slot_index ASC")
    .all(sessionId) as PhotoRow[];

  if (photos.length !== template.slot_count) {
    throw new Error(
      `compositePhotostrip: slot belum lengkap (${photos.length}/${template.slot_count} terisi)`
    );
  }

  // Pastikan tiap slot_index (0..slot_count-1) ada persis satu foto.
  const bySlot = new Map<number, PhotoRow>();
  for (const p of photos) {
    if (bySlot.has(p.slot_index)) {
      throw new Error(`compositePhotostrip: slot_index ${p.slot_index} duplikat`);
    }
    bySlot.set(p.slot_index, p);
  }
  for (let i = 0; i < template.slot_count; i++) {
    if (!bySlot.has(i)) {
      throw new Error(`compositePhotostrip: slot_index ${i} belum ada foto`);
    }
  }

  const lastSlot = slotLayout[slotLayout.length - 1];
  const footerRatio = getBorderStyleFooterRatio(session.border_style_key);
  const footerHeight = lastSlot ? Math.round(lastSlot.height * footerRatio) : 0;
  const finalCanvasHeight = template.canvas_height + footerHeight;

  // Canvas dasar sesuai ukuran template + footer ekstra (kalau style butuh).
  const canvas = sharp({
    create: {
      width: template.canvas_width,
      height: finalCanvasHeight,
      channels: 4,
      background: CANVAS_BACKGROUND,
    },
  });

  // [F9 v2] Siapkan tiap foto: resize (cover) ke ukuran slot, MASK ke bentuk
  // border style + gambar stroke bingkai di tepinya (applyBorderToSlot — no-op
  // kalau border_style_key null), baru posisikan sesuai x/y. Beda dari v1:
  // border diterapkan per-slot DI SINI, bukan 1x overlay besar di akhir.
  const slotComposites = await Promise.all(
    slotLayout.map(async (slot, index) => {
      const photo = bySlot.get(index)!;
      const resizedBuffer = await sharp(photo.local_path)
        .rotate()
        .resize(slot.width, slot.height, { fit: "cover", position: "centre" })
        .toBuffer();
      const borderedBuffer = await applyBorderToSlot(
        resizedBuffer,
        session.border_style_key,
        slot.width,
        slot.height
      );
      return { input: borderedBuffer, left: slot.x, top: slot.y };
    })
  );

  let compositeLayers = [...slotComposites];

  if (lastSlot && footerHeight > 0) {
    const footerLayer = await renderBorderFooterLayer(
      session.border_style_key,
      lastSlot.width,
      lastSlot.height,
      footerHeight
    );
    if (footerLayer) {
      compositeLayers = [
        ...compositeLayers,
        { input: footerLayer, left: lastSlot.x, top: lastSlot.y + lastSlot.height },
      ];
    }
  }

  // [F9 v2] Overlay stiker/emoji SAJA (border sudah ditempel per-slot di atas,
  // TIDAK lagi bagian dari layer ini seperti v1 — lihat catalog.ts
  // buildDecorationsSvg). Selalu jalan (bukan opsional) karena ini generated
  // di kode, bukan bergantung ke aset file eksternal.
  const decorations: DecorationItem[] = session.decorations ? JSON.parse(session.decorations) : [];
  const decorationsLayer = await renderDecorationsLayer(
    template.canvas_width,
    finalCanvasHeight,
    decorations
  );
  compositeLayers = [...compositeLayers, { input: decorationsLayer, left: 0, top: 0 }];

  const filename = `photostrip-session-${sessionId}-${Date.now()}.jpg`;
  const finalPath = join(LOCAL_STORAGE_PATH, "final", filename);
  await ensureDir(finalPath);

  await canvas.composite(compositeLayers).jpeg({ quality: 92 }).toFile(finalPath);

  db.prepare("UPDATE sessions SET final_local_path = ?, status = 'completed' WHERE id = ?").run(
    finalPath,
    sessionId
  );

  return { finalPath };
}