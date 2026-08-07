// Helper bersama: tentukan slot_index berikutnya untuk sebuah sesi, dipakai
// oleh semua jalur capture (upload, webcam, nanti dslr) supaya logic-nya
// konsisten dan gak duplikat di tiap route/handler.
import { db } from "../storage/db";

export interface SessionRow {
  id: number;
  template_id: number;
  status: string;
}

interface TemplateRow {
  id: number;
  slot_count: number;
}

export function resolveNextSlot(sessionId: number): {
  session: SessionRow;
  nextSlotIndex: number;
} {
  const session = db.query("SELECT * FROM sessions WHERE id = ?").get(sessionId) as
    | SessionRow
    | undefined;
  if (!session) {
    throw new Error(`Sesi ${sessionId} tidak ditemukan`);
  }
  if (session.status === "completed") {
    throw new Error(`Sesi ${sessionId} sudah selesai, tidak bisa menerima capture baru`);
  }

  const template = db.query("SELECT * FROM templates WHERE id = ?").get(session.template_id) as
    | TemplateRow
    | undefined;
  if (!template) {
    throw new Error(`Template untuk sesi ${sessionId} tidak ditemukan`);
  }

  const { c: filledCount } = db
    .query("SELECT COUNT(*) as c FROM photos WHERE session_id = ?")
    .get(sessionId) as { c: number };

  if (filledCount >= template.slot_count) {
    throw new Error(
      `Semua slot sesi ${sessionId} sudah terisi (${filledCount}/${template.slot_count})`
    );
  }

  return { session, nextSlotIndex: filledCount };
}