// Tipe request/response — disalin manual dari kontrak backend
// (src/routes/*.ts, src/camera/webcam.ts, src/processing/pipeline.ts di repo backend).
// Backend tidak generate OpenAPI/tipe otomatis saat ini, jadi tipe ini WAJIB
// di-update manual kalau kontrak backend berubah. Lihat ARCHITECTURE.md
// bagian "Endpoint API" untuk daftar lengkap.

export interface SlotLayoutItem {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Template {
  id: number;
  name: string;
  slug: string; 
  slot_count: number;
  layout_type: string;
  canvas_width: number;
  canvas_height: number;
  slot_layout: SlotLayoutItem[];
  frame_asset_path: string | null;
  is_custom: number;
  created_at: string;
}

// Nilai yang benar-benar dikirim frontend selalu "webcam" (jalur Kamera manapun —
// webcam fisik, DSLR-via-capture-card, OBS Virtual Camera) atau "upload" (Galeri).
// "dslr" masih diterima backend tapi tidak dipakai lagi sejak pivot ke capture card
// (lihat ARCHITECTURE.md "Riwayat keputusan"). Tetap diketik di sini biar sesuai
// t.Union backend, tapi jangan dikirim dari frontend.
export type SessionSource = "dslr" | "webcam" | "upload";

export type SessionStatus = "in_progress" | "completed" | string;

// [Modul F9] Re-export dari decorations/catalog.ts — satu sumber tipe, dipakai
// juga oleh SessionContext, CustomizePage, DecorationLayer/Editor, dan payload
// POST /sessions di bawah.
export type { DecorationItem } from "../../shared/decorations/catalog";

export interface SessionRow {
  id: number;
  created_at: string;
  source: SessionSource;
  template_id: number;
  status: SessionStatus;
  final_local_path: string | null;
  final_drive_file_id: string | null;
  upload_status: "success" | "failed" | null;
  wa_message_id?: string | null;
  decorations: string | null;
}

export interface CreateSessionPayload {
  source: SessionSource;
  template_id: number;
  border_style_key?: string;
}

export interface CreateSessionResponse {
  id: number | bigint;
  /** Token publik sesi — wajib ikut di setiap request sesi (lihat sessionAccess.ts). */
  token: string;
}

export interface SessionProgress {
  session_id: number;
  status: SessionStatus;
  slot_filled: number;
  slot_total: number;
  ready_to_composite: boolean;
}

export interface CompositeResponse {
  finalPath: string;
  already_composited?: boolean;
}

// [F9 v2, baru] Response PATCH /sessions/:id/decorations — sama seperti
// CompositeResponse (hasil re-composite) ditambah echo `decorations` yang
// baru saja disimpan.
export interface UpdateDecorationsResponse extends CompositeResponse {
  decorations: import("../../shared/decorations/catalog").DecorationItem[];
}

export interface UploadDriveResponse {
  driveFileId: string;
  upload_status: "success";
}

export interface CaptureResult {
  status: string;
  photo_id: number | bigint;
  session_id: number;
  slot_index: number;
  local_path?: string;
  raw_path?: string;
}

export const FILTER_PRESETS = ["pop", "pastel", "bold", "klasik"] as const;
export type FilterPreset = (typeof FILTER_PRESETS)[number];

export interface ProcessPhotoResponse {
  photo_id: number;
  slot_index: number;
  filter_used: FilterPreset;
  processed_path: string;
  raw_path: string;
}

export interface OAuthStatusResponse {
  authorized: boolean;
}

// [W1] WhatsApp via Baileys
export interface WhatsappStatusResponse {
  connected: boolean;
  phone: string | null;
  qrDataUrl: string | null;
}

export interface WhatsappQrResponse {
  qrDataUrl: string | null;
  error?: string;
}

export interface SendWhatsappResponse {
  waMessageId: string;
  upload_status: "success";
}

export interface Frame {
  id: number;
  name: string;
  slot_count: number;
  image_path: string; // Pastikan sinkron dengan kolom DB image_path
}

// ---------------------------------------------------------------------
// [ADMIN] Panel admin — kontrak endpoint /admin/* (lihat ARCHITECTURE.md)
// ---------------------------------------------------------------------

export interface AdminTemplate extends Omit<Template, "is_custom"> {
  is_active: boolean;
  is_custom: number;
}

export interface AdminSessionRow {
  id: number;
  /** Token publik sesi (sessions.public_id) — dikembalikan ke pengunjung saat sesi dibuat. */
  public_id: string | null;
  created_at: string;
  source: string;
  status: string;
  template_id: number;
  template_name: string | null;
  template_slug: string | null;
  template_slot_count: number | null;
  photo_count: number;
  files_deleted_at: string | null;
  wa_sent_at: string | null;
  wa_message_id: string | null;
  has_final_file: boolean;
}

// [ADMIN] Response GET /admin/sessions — dipaginasi (NFR-05).
export interface AdminSessionsPage {
  total: number;
  limit: number;
  offset: number;
  sessions: AdminSessionRow[];
}

export interface AdminSettings {
  wa_caption: string;
  session_retention_days: number;
}

export interface AdminTemplatePayload {
  name: string;
  slug: string;
  slot_count: number;
  layout_type: string;
  slot_layout: SlotLayoutInput[];
}

export interface SlotLayoutInput {
  x: number;
  y: number;
  width: number;
  height: number;
  /** Rotasi slot dalam derajat (boleh negatif) — dipakai pipeline composite. */
  rotation?: number;
}
