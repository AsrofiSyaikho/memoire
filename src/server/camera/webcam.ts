// Handler untuk frame hasil capture webcam (dikirim dari browser via getUserMedia)
// Webcam capture-nya sendiri terjadi di frontend (canvas.toDataURL / captureStream);
// di sini cuma terima base64 JPEG per slot, simpan sebagai raw file, catat ke DB.
import { mkdir } from "node:fs/promises";
import { join, dirname } from "node:path";
import { claimNextSlot, discardPhoto, setPhotoFiles } from "../utils/sessionSlots";

const LOCAL_STORAGE_PATH = process.env.LOCAL_STORAGE_PATH || "./storage/local";
const MAX_FRAME_BYTES = 15 * 1024 * 1024; // 15MB, samain batas dengan jalur upload

export interface WebcamFramePayload {
  session_id: number;
  /** Data URL (mis. "data:image/jpeg;base64,...") atau raw base64 string. */
  image_base64: string;
}

async function ensureDir(filePath: string) {
  await mkdir(dirname(filePath), { recursive: true });
}

/** Lepas prefix "data:image/xxx;base64," kalau ada, sisain base64 murni. */
function stripDataUrlPrefix(input: string): string {
  const match = input.match(/^data:image\/(jpeg|png|webp);base64,(.+)$/);
  return match ? match[2] : input;
}

export async function handleWebcamFrame(
  data: WebcamFramePayload
): Promise<{ status: string; photo_id: number | bigint; session_id: number; slot_index: number; raw_path: string }> {
  const { session_id, image_base64 } = data;

  if (!image_base64) {
    throw new Error("Frame webcam kosong");
  }

  const base64Payload = stripDataUrlPrefix(image_base64);
  const buffer = Buffer.from(base64Payload, "base64");

  if (buffer.byteLength === 0) {
    throw new Error("Gagal decode frame webcam (base64 tidak valid)");
  }
  if (buffer.byteLength > MAX_FRAME_BYTES) {
    throw new Error(
      `Frame webcam terlalu besar (${(buffer.byteLength / 1024 / 1024).toFixed(1)}MB). Maksimal 15MB.`
    );
  }

  // Slot diklaim secara atomik SEBELUM ada await, jadi dua capture paralel
  // untuk sesi yang sama tidak mungkin mendapat slot_index yang sama.
  const claim = claimNextSlot(session_id);

  const filename = `raw-session-${session_id}-slot-${claim.slotIndex}-${Date.now()}.jpg`;
  const rawPath = join(LOCAL_STORAGE_PATH, "raw", filename);

  try {
    await ensureDir(rawPath);
    await Bun.write(rawPath, buffer);
  } catch (err) {
    // File gagal ditulis: lepas klaim slotnya supaya tidak jadi slot kosong.
    discardPhoto(claim.photoId);
    throw err;
  }
  setPhotoFiles(claim.photoId, rawPath);

  return {
    status: "received",
    photo_id: claim.photoId,
    session_id,
    slot_index: claim.slotIndex,
    raw_path: rawPath,
  };
}