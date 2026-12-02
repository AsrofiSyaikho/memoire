// Helper bersama: klaim slot_index berikutnya untuk sebuah sesi, dipakai oleh
// semua jalur capture (upload, webcam, nanti dslr) supaya logic-nya konsisten.
//
// [CONCURRENCY] Dulu route melakukan `SELECT COUNT(*)` lalu `INSERT` dengan
// beberapa `await` I/O di antaranya. Dua request paralel untuk sesi yang sama
// bisa membaca count yang sama → dua foto menempati slot yang sama dan satu
// slot lain kosong. Sekarang klaim slot dilakukan di dalam satu transaksi
// bun:sqlite yang sinkron: baris photos langsung dibuat (path masih kosong),
// baru setelah file benar-benar tertulis, path-nya di-update. Jadi slot_index
// sudah "dipesan" sebelum ada await apa pun.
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

export interface ClaimedSlot {
  session: SessionRow;
  slotIndex: number;
  photoId: number;
}

const claimTransaction = db.transaction((sessionId: number): ClaimedSlot => {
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

  const nextSlotIndex = filledCount;
  const result = db
    .prepare(
      "INSERT INTO photos (session_id, slot_index, raw_path, local_path) VALUES ($session_id, $slot_index, '', '')"
    )
    .run({ $session_id: sessionId, $slot_index: nextSlotIndex });

  return { session, slotIndex: nextSlotIndex, photoId: Number(result.lastInsertRowid) };
});

/** Pesan slot_index berikutnya (atomik, sinkron). */
export function claimNextSlot(sessionId: number): ClaimedSlot {
  return claimTransaction(sessionId);
}

/** Isi path file setelah file benar-benar tertulis di disk. */
export function setPhotoFiles(photoId: number, rawPath: string): void {
  db.prepare("UPDATE photos SET raw_path = ?, local_path = ? WHERE id = ?").run(
    rawPath,
    rawPath,
    photoId
  );
}

/** Batalkan klaim slot kalau penulisan file gagal, supaya slot tidak "hilang". */
export function discardPhoto(photoId: number): void {
  db.prepare("DELETE FROM photos WHERE id = ?").run(photoId);
}
