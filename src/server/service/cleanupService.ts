// [ADMIN] Cron harian — hapus FILE FOTO sesi kedaluwarsa dari storage
// (raw, processed, final). Baris database TIDAK PERNAH dihapus: sesi tetap
// tampil di riwayat admin dengan keterangan "Foto sudah dihapus" lewat kolom
// `files_deleted_at`. Kegagalan hapus satu sesi tidak menghentikan job —
// sesi yang gagal akan dicoba lagi pada eksekusi berikutnya.
// Lihat docs/ARCHITECTURE.md "Cron pembersihan file (job harian)".
import { existsSync, rmSync } from "node:fs";
import { dirname } from "node:path";
import { db } from "../storage/db";
import { getSessionRetentionDays } from "../utils/settings";

const CHECK_INTERVAL_MS = 60 * 60 * 1000; // cek setiap 1 jam, eksekusi paling 1x/hari

interface ExpiredSession {
  id: number;
}

interface PhotoPathRow {
  id: number;
  raw_path: string | null;
  local_path: string | null;
}

function deleteFileIfExists(path: string | null): boolean {
  if (!path) return true; // tidak ada file = sudah bersih
  if (!existsSync(path)) return true; // file sudah hilang = anggap sukses
  try {
    rmSync(path, { force: true });
    // Bersihkan folder kosong (raw/processed/final) biar storage rapi.
    const dir = dirname(path);
    try {
      rmSync(dir, { recursive: false }); // gagal diam-diam kalau masih ada isi
    } catch {
      // Folder masih berisi file lain — biarkan.
    }
    return true;
  } catch (err) {
    console.error(`[cleanup] gagal hapus file ${path}:`, err);
    return false;
  }
}

function cleanupOnce(): void {
  const retentionDays = getSessionRetentionDays();
  const expired = db
    .query(
      `SELECT id FROM sessions
       WHERE files_deleted_at IS NULL
         AND created_at <= datetime('now', '-' || $days || ' days')`
    )
    .all({ $days: retentionDays }) as unknown as ExpiredSession[];

  if (expired.length === 0) return;
  console.log(
    `[cleanup] masa simpan ${retentionDays} hari — ${expired.length} sesi kedaluwarsa diproses`
  );

  let success = 0;
  let failed = 0;

  for (const session of expired) {
    try {
      const photos = db
        .query("SELECT id, raw_path, local_path FROM photos WHERE session_id = ?")
        .all(session.id) as unknown as PhotoPathRow[];

      let allDeleted = true;
      for (const photo of photos) {
        const rawOk = deleteFileIfExists(photo.raw_path);
        const localOk = deleteFileIfExists(photo.local_path);
        if (rawOk && localOk) {
          db.prepare(
            "UPDATE photos SET raw_path = NULL, local_path = NULL, deleted_at = datetime('now') WHERE id = ?"
          ).run(photo.id);
        } else {
          allDeleted = false;
        }
      }

      const sessionRow = db
        .query("SELECT final_local_path FROM sessions WHERE id = ?")
        .get(session.id) as { final_local_path: string | null } | undefined;
      const finalOk = deleteFileIfExists(sessionRow?.final_local_path ?? null);
      if (!finalOk) allDeleted = false;

      if (allDeleted) {
        // Baris sesi TETAP ADA — hanya penanda file yang di-set.
        db.prepare(
          "UPDATE sessions SET files_deleted_at = datetime('now'), final_local_path = NULL WHERE id = ?"
        ).run(session.id);
        success++;
      } else {
        failed++;
      }
    } catch (err) {
      // Satu sesi gagal tidak boleh menghentikan job (brief admin §7).
      console.error(`[cleanup] gagal proses sesi ${session.id}:`, err);
      failed++;
    }
  }

  console.log(
    `[cleanup] selesai — ${success} sesi berhasih dibersihkan, ${failed} gagal (dicoba ulang eksekusi berikutnya)`
  );
}

let lastRunDate = "";
let timer: ReturnType<typeof setInterval> | null = null;

/** Dipanggil sekali saat backend boot (lihat index.ts). */
export function startCleanupService(): void {
  if (timer) return;
  timer = setInterval(() => {
    const today = new Date().toISOString().slice(0, 10);
    if (today === lastRunDate) return; // paling 1x per hari kalender
    lastRunDate = today;
    try {
      cleanupOnce();
    } catch (err) {
      console.error("[cleanup] eksekusi gagal:", err);
    }
  }, CHECK_INTERVAL_MS);
  // Jangan blokir boot — jalankan sedikit setelah server siap.
  setTimeout(() => {
    lastRunDate = new Date().toISOString().slice(0, 10);
    try {
      cleanupOnce();
    } catch (err) {
      console.error("[cleanup] eksekusi awal gagal:", err);
    }
  }, 5000);
  console.log("[cleanup] cron pembersihan file aktif (cek tiap 1 jam, 1x eksekusi per hari)");
}
