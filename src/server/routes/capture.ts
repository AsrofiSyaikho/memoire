// POST /capture/upload  — terima file upload dari user (untuk slot aktif)
// POST /capture/webcam  — terima frame hasil capture webcam dari browser (untuk slot aktif)
//
// Kedua route wajib membawa token sesi (header x-session-token) dan memakai
// claimNextSlot() supaya penentuan slot tidak bisa balapan (lihat
// utils/sessionSlots.ts).
import { Elysia, t } from "elysia";
import { mkdir } from "node:fs/promises";
import { join, dirname, extname } from "node:path";
import { handleWebcamFrame } from "../camera/webcam";
import { claimNextSlot, discardPhoto, setPhotoFiles } from "../utils/sessionSlots";
import { requireSession, sessionTokenFrom } from "../utils/sessionAccess";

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
    async ({ body, headers, query }) => {
      const { session_id, file } = body;

      requireSession(session_id, sessionTokenFrom({ headers, query }));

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

      // Slot diklaim atomik sebelum menulis file (tidak ada await di antaranya).
      const claim = claimNextSlot(session_id);

      const ext = ALLOWED_MIME[file.type] || extname(file.name) || ".jpg";
      const filename = `raw-session-${session_id}-slot-${claim.slotIndex}-${Date.now()}${ext}`;
      const rawPath = join(LOCAL_STORAGE_PATH, "raw", filename);

      try {
        await ensureDir(rawPath);
        const arrayBuffer = await file.arrayBuffer();
        await Bun.write(rawPath, arrayBuffer);
      } catch (err) {
        // Gagal menulis file: lepas klaim slotnya supaya tidak jadi slot kosong.
        discardPhoto(claim.photoId);
        throw err;
      }
      setPhotoFiles(claim.photoId, rawPath);

      return {
        status: "received",
        photo_id: claim.photoId,
        session_id,
        slot_index: claim.slotIndex,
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
    async ({ body, headers, query }) => {
      requireSession(body.session_id, sessionTokenFrom({ headers, query }));
      return await handleWebcamFrame(body);
    },
    {
      body: t.Object({
        session_id: t.Numeric(),
        image_base64: t.String(),
      }),
    }
  );
