// [ADMIN] Helper settings key-value — dipakai panel admin (caption WA, masa
// simpan) dan whatsappService (baca caption saat kirim).
import { db } from "../storage/db";

export const WA_CAPTION_DEFAULT =
  "Hai, ini hasil photonya. Terima kasih sudah mencoba!";
export const SESSION_RETENTION_DEFAULT_DAYS = 14;

export function getSetting(key: string): string | null {
  const row = db.query("SELECT value FROM settings WHERE key = ?").get(key) as
    | { value: string }
    | undefined;
  return row?.value ?? null;
}

export function setSetting(key: string, value: string): void {
  db.prepare(
    "INSERT INTO settings (key, value) VALUES ($key, $value) ON CONFLICT(key) DO UPDATE SET value = $value"
  ).run({ $key: key, $value: value });
}

/** Caption kirim WhatsApp — dibaca tiap kirim, jadi perubahan admin langsung
 *  berlaku tanpa restart backend. */
export function getWaCaption(): string {
  return getSetting("wa_caption") ?? WA_CAPTION_DEFAULT;
}

/** Masa simpan file foto (hari) — dibaca job cron tiap eksekusi. */
export function getSessionRetentionDays(): number {
  const raw = getSetting("session_retention_days");
  const parsed = raw ? Number.parseInt(raw, 10) : Number.NaN;
  if (!Number.isFinite(parsed) || parsed < 1) return SESSION_RETENTION_DEFAULT_DAYS;
  return parsed;
}
