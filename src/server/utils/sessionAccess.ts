// Otorisasi per sesi pengunjung.
//
// Id sesi bersifat berurutan (AUTOINCREMENT), jadi id saja TIDAK cukup untuk
// mengakses sebuah sesi: siapa pun bisa menebak 1..N dan mengunduh/mengubah
// photostrip orang lain. Karena itu setiap sesi punya `public_id` (UUID) yang
// dikembalikan ke client saat sesi dibuat, dan semua endpoint sesi mewajibkan
// token tersebut.
//
// Token dibaca dari:
// - header `x-session-token` untuk request biasa (fetch),
// - query `?token=` untuk GET /sessions/:id/download, karena URL itu dipakai
//   langsung sebagai <img src> dan <img> tidak bisa mengirim header.
import { db } from "../storage/db";

export interface SessionRow {
  id: number;
  public_id: string | null;
  created_at: string;
  source: string;
  template_id: number;
  status: string;
  final_local_path: string | null;
  final_drive_file_id: string | null;
  upload_status: string | null;
  wa_message_id: string | null;
  wa_sent_at: string | null;
  files_deleted_at: string | null;
  decorations: string | null;
}

/** Error yang membawa status HTTP — dipetakan ke response oleh onError di index.ts. */
export class SessionAccessError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "SessionAccessError";
    this.status = status;
  }
}

interface TokenContext {
  headers: Record<string, string | undefined>;
  query: Record<string, unknown>;
}

export function sessionTokenFrom(ctx: TokenContext): string | undefined {
  const header = ctx.headers["x-session-token"];
  const fromHeader = typeof header === "string" ? header.trim() : "";
  if (fromHeader) return fromHeader;

  const fromQuery = ctx.query?.token;
  if (typeof fromQuery === "string" && fromQuery.trim()) return fromQuery.trim();

  return undefined;
}

/**
 * Ambil sesi sekaligus pastikan token cocok. Token salah dan sesi tidak ada
 * sama-sama dijawab 404 supaya respons tidak bisa dipakai menebak id mana yang
 * benar-benar ada.
 */
export function requireSession(sessionId: number, token: string | undefined): SessionRow {
  if (!Number.isInteger(sessionId) || sessionId <= 0) {
    throw new SessionAccessError(400, "Id sesi tidak valid");
  }

  const session = db.query("SELECT * FROM sessions WHERE id = ?").get(sessionId) as
    | SessionRow
    | undefined;
  if (!session) {
    throw new SessionAccessError(404, `Sesi ${sessionId} tidak ditemukan`);
  }
  if (!token || session.public_id !== token) {
    throw new SessionAccessError(404, `Sesi ${sessionId} tidak ditemukan`);
  }

  return session;
}
