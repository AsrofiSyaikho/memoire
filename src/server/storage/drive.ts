// Google Drive uploader (googleapis, OAuth2 akun pribadi)
// Alur: user authorize sekali lewat GET /oauth2/authorize -> consent screen
// Google -> redirect balik ke GET /oauth2/callback dengan `code` -> ditukar
// jadi refresh_token -> disimpan di tabel `settings`. Upload berikutnya reuse
// refresh_token ini, tidak perlu authorize ulang.

import { google } from "googleapis";
import { createReadStream } from "node:fs";
import { basename } from "node:path";
import { db } from "./db";

const SETTINGS_KEY_REFRESH_TOKEN = "google_refresh_token";

function getEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Env var ${name} belum diset. Cek .env (lihat .env.example).`);
  }
  return value;
}

function getOAuth2Client() {
  return new google.auth.OAuth2(
    getEnv("GOOGLE_CLIENT_ID"),
    getEnv("GOOGLE_CLIENT_SECRET"),
    getEnv("GOOGLE_REDIRECT_URI")
  );
}

// CATATAN: refresh token disimpan plaintext di tabel settings untuk MVP
// (single-user, software lokal, bukan multi-tenant). Belum ada enkripsi —
// ini known limitation, dicatat di checkpoint.md.
function getSetting(key: string): string | null {
  const row = db.query("SELECT value FROM settings WHERE key = ?").get(key) as
    | { value: string }
    | undefined;
  return row?.value ?? null;
}

function setSetting(key: string, value: string) {
  db.prepare(
    "INSERT INTO settings (key, value) VALUES ($key, $value) ON CONFLICT(key) DO UPDATE SET value = $value"
  ).run({ $key: key, $value: value });
}

/** URL consent screen Google — dipakai oleh GET /oauth2/authorize. */
export function getAuthUrl(): string {
  const oauth2Client = getOAuth2Client();
  return oauth2Client.generateAuthUrl({
    access_type: "offline", // wajib supaya dapat refresh_token, bukan cuma access_token sekali pakai
    prompt: "consent", // paksa consent ulang supaya Google selalu kirim refresh_token
    scope: ["https://www.googleapis.com/auth/drive.file"],
  });
}

/** Tukar authorization code (dari redirect callback) jadi token, simpan refresh_token. */
export async function handleOAuthCallback(code: string): Promise<{ authorized: boolean }> {
  const oauth2Client = getOAuth2Client();
  const { tokens } = await oauth2Client.getToken(code);

  if (!tokens.refresh_token) {
    throw new Error(
      "Google tidak mengirim refresh_token. Cabut akses aplikasi di myaccount.google.com/permissions lalu authorize ulang (Google cuma kasih refresh_token di consent pertama)."
    );
  }

  setSetting(SETTINGS_KEY_REFRESH_TOKEN, tokens.refresh_token);
  return { authorized: true };
}

export function isDriveAuthorized(): boolean {
  return getSetting(SETTINGS_KEY_REFRESH_TOKEN) !== null;
}

function getAuthorizedClient() {
  const refreshToken = getSetting(SETTINGS_KEY_REFRESH_TOKEN);
  if (!refreshToken) {
    throw new Error(
      "Google Drive belum terhubung. Buka GET /oauth2/authorize dulu untuk authorize akun."
    );
  }
  const oauth2Client = getOAuth2Client();
  oauth2Client.setCredentials({ refresh_token: refreshToken });
  return oauth2Client;
}

export async function uploadToDrive(
  localFilePath: string
): Promise<{ success: true; driveFileId: string }> {
  const auth = getAuthorizedClient();
  const drive = google.drive({ version: "v3", auth });
  const folderId = process.env.GOOGLE_DRIVE_FOLDER_ID;

  const res = await drive.files.create({
    requestBody: {
      name: basename(localFilePath),
      ...(folderId ? { parents: [folderId] } : {}),
    },
    media: {
      mimeType: "image/jpeg",
      body: createReadStream(localFilePath),
    },
    fields: "id",
  });

  const driveFileId = res.data.id;
  if (!driveFileId) {
    // Ini satu-satunya jalan keluar kalau Google gak balikin id — dengan
    // return type `driveFileId: string` (bukan optional), TypeScript sekarang
    // memaksa caller yakin driveFileId selalu ada di jalur sukses.
    throw new Error("Upload ke Drive gagal: response Google tidak mengandung file id");
  }

  return { success: true, driveFileId };
}