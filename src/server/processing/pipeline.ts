import sharp from "sharp";
import { mkdir } from "node:fs/promises";
import { join, dirname } from "node:path";
import { existsSync } from "node:fs";
import { db } from "../storage/db";
import { renderDecorationsLayer } from "../decorations/render";
import type { DecorationItem } from "../../shared/decorations/catalog";
import {
  accessExpiryModifier,
  SESSION_ACCESS_GRACE_MINUTES,
} from "../utils/sessionAccess";

const LOCAL_STORAGE_PATH = process.env.LOCAL_STORAGE_PATH || "./storage/local";

interface SlotLayoutItem {
  x: number;
  y: number;
  width: number;
  height: number;
  rotation?: number;
}

interface TemplateRow {
  id: number;
  slot_count: number;
  canvas_width: number;
  canvas_height: number;
  slot_layout: string;
  frame_asset_path: string;
}

interface SessionRow {
  id: number;
  template_id: number;
  decorations: string | null;
  status: string;
  final_local_path: string | null;
}

interface PhotoRow {
  id: number;
  session_id: number;
  slot_index: number;
  local_path: string;
}

export type FilterPreset = "pop" | "pastel" | "bold" | "klasik";

async function ensureDir(filePath: string) {
  await mkdir(dirname(filePath), { recursive: true });
}

export async function applyFilter(rawImagePath: string, filter: FilterPreset): Promise<{ processedPath: string }> {
  if (!existsSync(rawImagePath)) throw new Error(`File tidak ditemukan: ${rawImagePath}`);
  let pipeline = sharp(rawImagePath).rotate();
  switch (filter) {
    case "pop": pipeline = pipeline.modulate({ brightness: 1.08, saturation: 1.35 }).linear(1.05, -8); break;
    case "pastel": pipeline = pipeline.modulate({ brightness: 1.1, saturation: 0.65 }).tint({ r: 255, g: 250, b: 245 }); break;
    case "bold": pipeline = pipeline.modulate({ brightness: 1.0, saturation: 1.5 }).linear(1.18, -20); break;
    case "klasik": pipeline = pipeline.grayscale().linear(1.1, -10); break;
    default: throw new Error(`Filter tidak dikenal: ${filter}`);
  }
  const filename = `filtered-${Date.now()}-${filter}.jpg`;
  const processedPath = join(LOCAL_STORAGE_PATH, "processed", filename);
  await ensureDir(processedPath);
  await pipeline.jpeg({ quality: 90 }).toFile(processedPath);
  return { processedPath };
}

export async function compositePhotostrip(sessionId: number): Promise<{ finalPath: string }> {
  const session = db.query("SELECT * FROM sessions WHERE id = ?").get(sessionId) as SessionRow | undefined;
  if (!session) throw new Error(`Session ${sessionId} tidak ditemukan`);

  const template = db.query("SELECT * FROM templates WHERE id = ?").get(session.template_id) as TemplateRow | undefined;
  if (!template) throw new Error(`Template ${session.template_id} tidak ditemukan`);

  const slotLayout: SlotLayoutItem[] = JSON.parse(template.slot_layout);
  const photos = db.query("SELECT * FROM photos WHERE session_id = ? ORDER BY slot_index ASC").all(sessionId) as PhotoRow[];
  if (photos.length !== template.slot_count) throw new Error(`Slot belum lengkap`);

  // --- PROSES SLOT (ROTASI SETELAH CROP - PASTI BENAR) ---
  const slotComposites = await Promise.all(
    slotLayout.map(async (slot, index) => {
      const photo = photos[index];
      if (!photo || !photo.local_path || !existsSync(photo.local_path)) {
        throw new Error(`File foto slot ${index + 1} hilang`);
      }

      // Fix Korupsi
      const safeBuffer = await sharp(photo.local_path).rotate().withMetadata().png().toBuffer();

      const rotation = slot.rotation ?? 0;

      if (rotation !== 0) {
        // --- LOGIKA ROTASI (Crop Dulu, Baru Rotate) ---
        
        // 1. Resize ke ukuran slot (fit cover) dan LANGSUNG CROP di tengah
        const croppedBuffer = await sharp(safeBuffer)
          .resize(slot.width, slot.height, { fit: "cover", position: "centre" })
          .toBuffer();

        // 2. Rotate hasil crop sesuai derajat
        const rotatedBuffer = await sharp(croppedBuffer)
          .rotate(rotation, { background: { r: 0, g: 0, b: 0, alpha: 0 } }) // Transparan di sudut
          .png()
          .toBuffer();

        return { input: rotatedBuffer, left: slot.x, top: slot.y };
      } else {
        // --- LOGIKA TANPA ROTASI (Standar) ---
        const resizedBuffer = await sharp(safeBuffer)
          .resize(slot.width, slot.height, { fit: "cover", position: "centre" })
          .toBuffer();

        return { input: resizedBuffer, left: slot.x, top: slot.y };
      }
    })
  );

  // Base Frame
  if (!existsSync(template.frame_asset_path)) throw new Error(`Frame asset tidak ditemukan`);
  const frameMetadata = await sharp(template.frame_asset_path).metadata();
  const frameWidth = frameMetadata.width || template.canvas_width;
  const frameHeight = frameMetadata.height || template.canvas_height;
  const frameBuffer = await sharp(template.frame_asset_path).png().toBuffer();

  // Stiker/Emoji
  const decorations: DecorationItem[] = session.decorations ? JSON.parse(session.decorations) : [];
  const decorationsLayer = await renderDecorationsLayer(frameWidth, frameHeight, decorations);

  // Composite Final
  const finalBuffer = await sharp({
    create: { width: frameWidth, height: frameHeight, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } }
  })
  .composite([ ...slotComposites, { input: frameBuffer, left: 0, top: 0 }, { input: decorationsLayer, left: 0, top: 0 } ])
  .jpeg({ quality: 92 })
  .toBuffer();

  const filename = `photostrip-session-${sessionId}-${Date.now()}.jpg`;
  const finalPath = join(LOCAL_STORAGE_PATH, "final", filename);
  await ensureDir(finalPath);
  await Bun.write(finalPath, finalBuffer);

  // Sesi selesai: token pengunjung tidak lagi hidup tanpa batas — tinggal masa
  // tenggang singkat untuk melihat/mengunduh photostrip final.
  db.prepare(
    "UPDATE sessions SET final_local_path = ?, status = 'completed', access_expires_at = datetime('now', ?) WHERE id = ?"
  ).run(finalPath, accessExpiryModifier(SESSION_ACCESS_GRACE_MINUTES), sessionId);
  return { finalPath };
}