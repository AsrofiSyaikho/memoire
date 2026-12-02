// [ADMIN] Autentikasi panel admin — sesi token di memory + cookie httpOnly.
//
// Keputusan desain (docs/PRD.md "Fitur Panel Admin"):
// - Akun admin dibuat lewat DB (tabel admins), TIDAK ada use case pembuatan akun.
// - Password di-hash bcrypt (Bun.password). Verifikasi pakai Bun.password.verify.
// - Token acak 32 byte disimpan di memory server (hilang saat restart = semua
//   sesi login hangus, aman) + dikirim sebagai cookie httpOnly SameSite=Lax
//   supaya fetch dari frontend otomatis membawa sesi tanpa simpan token manual.
// - Tanpa penguncian akun setelah N gagal (di luar cakupan — lihat PRD).
import { db } from "../storage/db";

const COOKIE_NAME = "memoire_admin_session";
const SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 jam

interface AdminSession {
  token: string;
  expiresAt: number;
}

/** Token sesi aktif di memory server — hilang saat backend restart. */
const sessions = new Set<AdminSession>();

export const ADMIN_COOKIE_NAME = COOKIE_NAME;

function pruneExpired(): void {
  const now = Date.now();
  for (const session of sessions) {
    if (session.expiresAt <= now) sessions.delete(session);
  }
}

export interface LoginResult {
  ok: boolean;
  token?: string;
  error?: string;
}

export function loginAdmin(
  username: string,
  password: string
): Promise<LoginResult> {
  return (async () => {
    pruneExpired();
    // [SECURITY] TC-N-14: password bawaan lama (admin/admin123) DITOLAK di
    // produksi, walau baris `admins` lama masih memakai hash itu. Akun awal
    // sekarang admin/12345678 (bisa diganti lewat ADMIN_USERNAME/ADMIN_PASSWORD).
    if (
      process.env.NODE_ENV === "production" &&
      username.trim() === "admin" &&
      password === "admin123"
    ) {
      return {
        ok: false,
        error: "Kredensial default tidak diizinkan di produksi. Ganti password admin dulu.",
      };
    }
    const admin = db
      .query("SELECT * FROM admins WHERE username = ?")
      .get(username) as { id: number; password_hash: string } | undefined;
    if (!admin) return { ok: false, error: "Username atau password salah" };

    const valid = await Bun.password.verify(password, admin.password_hash);
    if (!valid) return { ok: false, error: "Username atau password salah" };

    const token = crypto.randomUUID() + crypto.randomUUID();
    sessions.add({ token, expiresAt: Date.now() + SESSION_TTL_MS });
    return { ok: true, token };
  })();
}

export function logoutAdmin(token: string | undefined): void {
  if (!token) return;
  for (const session of sessions) {
    if (session.token === token) sessions.delete(session);
  }
}

/** True kalau token ada & belum kedaluwarsa. */
export function isAdminAuthenticated(token: string | undefined): boolean {
  if (!token) return false;
  pruneExpired();
  for (const session of sessions) {
    if (session.token === token) return true;
  }
  return false;
}

/** Ambil token dari header Cookie request. */
export function tokenFromCookieHeader(cookieHeader: string | undefined): string | undefined {
  if (!cookieHeader) return undefined;
  for (const part of cookieHeader.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === COOKIE_NAME) return decodeURIComponent(rest.join("="));
  }
  return undefined;
}

/** Nilai Set-Cookie untuk mengakhiri sesi. */
export function clearSessionCookie(): string {
  return `${COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`;
}

/** Nilai Set-Cookie untuk memulai sesi. */
export function sessionCookie(token: string): string {
  return `${COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`;
}
