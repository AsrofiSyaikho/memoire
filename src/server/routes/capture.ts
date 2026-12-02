// POST /capture/upload  — terima file upload dari user (untuk slot aktif)
// POST /capture/webcam  — terima frame hasil capture webcam dari browser (untuk slot aktif)
import { Elysia, t } from "elysia";
import { mkdir } from "node:fs/promises";
import { join, dirname, extname } from "node:path";
import { handleWebcamFrame } from "../camera/webcam";
import { db } from "../storage/db";
import { resolveNextSlot } from "../utils/sessionSlots";

const LOCAL_STORAGE_PATH = process.env.LOCAL_STORAGE_PATH || "./storage/local";
const MAX_UPLOAD_BYTES = 15 * 1024 * 1024; // 15MB
const ALLOWED_MIME: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};

async function ensureDir(filePath: string) {
  await mkdir(dirname(filePath), { recursive: true });
}

export const captureRoutes = new Elysia()
  .post(
    "/capture/upload",
    async ({ body }) => {
      const { session_id, file } = body;

      if (!ALLOWED_MIME[file.type]) {
        throw new Error(
          `Tipe file tidak didukung: ${file.type}. Gunakan JPEG, PNG, atau WebP.`
        );
      }
      if (file.size > MAX_UPLOAD_BYTES) {
        throw new Error(
          `Ukuran file terlalu besar (${(file.size / 1024 / 1024).toFixed(1)}MB). Maksimal 15MB.`
        );
      }

      const { nextSlotIndex } = resolveNextSlot(session_id);

      const ext = ALLOWED_MIME[file.type] || extname(file.name) || ".jpg";
      const filename = `raw-session-${session_id}-slot-${nextSlotIndex}-${Date.now()}${ext}`;
      const rawPath = join(LOCAL_STORAGE_PATH, "raw", filename);
      await ensureDir(rawPath);

      const arrayBuffer = await file.arrayBuffer();
      await Bun.write(rawPath, arrayBuffer);

      const result = db
        .prepare(
          "INSERT INTO photos (session_id, slot_index, raw_path, local_path) VALUES ($session_id, $slot_index, $raw_path, $local_path)"
        )
        .run({
          $session_id: session_id,
          $slot_index: nextSlotIndex,
          $raw_path: rawPath,
          $local_path: rawPath, 
        });

      return {
        status: "received",
        photo_id: result.lastInsertRowid,
        session_id,
        slot_index: nextSlotIndex,
        local_path: rawPath,
      };
    },
    {
      body: t.Object({
        session_id: t.Numeric(),
        file: t.File(),
      }),
    }
  )
  .post(
    "/capture/webcam",
    async ({ body }) => {
      return await handleWebcamFrame(body);
    },
    {
      body: t.Object({
        session_id: t.Numeric(),
        image_base64: t.String(),
      }),
    }
  );