// Client HTTP tipis ke backend Elysia. Satu tempat untuk base URL, error handling,
// dan bentuk request/response — supaya pages/components tidak fetch() manual sendiri-sendiri.
import type {
  AdminSettings,
  AdminSessionsPage,
  AdminTemplate,
  SlotLayoutInput,
  CaptureResult,
  CompositeResponse,
  CreateSessionPayload,
  CreateSessionResponse,
  FilterPreset,
  OAuthStatusResponse,
  ProcessPhotoResponse,
  SendWhatsappResponse,
  SessionProgress,
  SessionRow,
  Template,
  UpdateDecorationsResponse,
  UploadDriveResponse,
  WhatsappQrResponse,
  WhatsappStatusResponse,
  Frame,
} from "./types";
import type { DecorationItem } from "../../shared/decorations/catalog";

// Satu origin: server Bun menyajikan UI (dist/) sekaligus API di /api. Di mode
// dev, Vite (5173) mem-proxy /api ke server, jadi URL relatif ini tetap valid
// tanpa konfigurasi tambahan. VITE_API_BASE_URL hanya perlu diisi kalau client
// sengaja dipisah ke origin lain.
const API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? "";
const API = `${API_BASE}/api`;

// Token publik sesi aktif (lihat src/server/utils/sessionAccess.ts). Disimpan
// di level modul supaya setiap request sesi otomatis membawa header
// `x-session-token` tanpa mengubah signature tiap method.
let sessionToken: string | null = null;

export function setSessionToken(token: string | null): void {
  sessionToken = token;
}

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const isFormData = init?.body instanceof FormData;
  const headers = new Headers(init?.headers);
  if (!isFormData && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (sessionToken) headers.set("x-session-token", sessionToken);

  let response: Response;
  try {
    response = await fetch(`${API}${path}`, { ...init, headers });
  } catch {
    // fetch() sendiri gagal (network error / backend belum jalan / CORS ditolak browser)
    throw new ApiError(
      0,
      "Tidak bisa menghubungi server" + (API_BASE ? ` di ${API_BASE}` : " (jalankan `bun run dev`)")
    );
  }

  if (!response.ok) {
    const message = await response
      .json()
      .then((body: { message?: string }) => body?.message)
      .catch(() => undefined);
    throw new ApiError(response.status, message ?? `Request gagal (${response.status} ${response.statusText})`);
  }

  // Beberapa endpoint (mis. oauth callback) bisa saja tidak balikin body JSON,
  // tapi semua endpoint yang dipakai client ini balikin JSON — aman di-assume.
  return response.json() as Promise<T>;
}

export const api = {
  getTemplates(): Promise<Template[]> {
    return request<Template[]>("/templates");
  },

  createSession(payload: CreateSessionPayload): Promise<CreateSessionResponse> {
    return request<CreateSessionResponse>("/sessions", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  /** Riwayat SEMUA sesi — hanya bisa dipakai admin (endpoint membalas 401
   *  kalau cookie sesi admin tidak ada). */
  getSessions(): Promise<SessionRow[]> {
    return request<SessionRow[]>("/sessions", { credentials: "include" });
  },

  getSessionProgress(sessionId: number): Promise<SessionProgress> {
    return request<SessionProgress>(`/sessions/${sessionId}/progress`);
  },

  compositeSession(sessionId: number): Promise<CompositeResponse> {
    return request<CompositeResponse>(`/sessions/${sessionId}/composite`, { method: "POST" });
  },

  /** [F9 v2, baru] Tempel/update stiker & emoji SETELAH foto jadi (dipakai
   *  DecoratePage) — backend re-compose dari foto asli, border per-slot yang
   *  sama diulang, decorations baru ditempel di layer akhir. */
  updateSessionDecorations(
    sessionId: number,
    decorations: DecorationItem[]
  ): Promise<UpdateDecorationsResponse> {
    return request<UpdateDecorationsResponse>(`/sessions/${sessionId}/decorations`, {
      method: "PATCH",
      body: JSON.stringify({ decorations }),
    });
  },

  uploadSessionToDrive(sessionId: number): Promise<UploadDriveResponse> {
    return request<UploadDriveResponse>(`/sessions/${sessionId}/upload-drive`, { method: "POST" });
  },

  /**
   * Bukan fetch — URL mentah ke file photostrip final. Dipakai langsung sebagai
   * <img src> (preview) MAUPUN sebagai target fetch()->blob untuk tombol
   * "Download Hasil" (lihat ReviewPage). Endpoint balikin file, bukan JSON.
   */
  getSessionDownloadUrl(sessionId: number, version?: number): string {
    const params = new URLSearchParams();
    // <img src> tidak bisa mengirim header, jadi token lewat query di sini.
    if (sessionToken) params.set("token", sessionToken);
    if (version) params.set("v", String(version));
    const query = params.toString();
    return `${API}/sessions/${sessionId}/download${query ? `?${query}` : ""}`;
  },

  /** [ADMIN] URL aset statis backend (mis. frame PNG template). */
  getAssetUrl(assetPath: string): string {
    return `${API_BASE}/${assetPath}`;
  },

  /** Jalur Galeri (upload file lokal). */
  captureUpload(sessionId: number, file: File): Promise<CaptureResult> {
    const formData = new FormData();
    formData.append("session_id", String(sessionId));
    formData.append("file", file);
    return request<CaptureResult>("/capture/upload", { method: "POST", body: formData });
  },

  /** Jalur Kamera (webcam fisik / DSLR-via-capture-card / OBS Virtual Camera — semua sama). */
  captureWebcamFrame(sessionId: number, imageBase64: string): Promise<CaptureResult> {
    return request<CaptureResult>("/capture/webcam", {
      method: "POST",
      body: JSON.stringify({ session_id: sessionId, image_base64: imageBase64 }),
    });
  },

  processPhoto(photoId: number, filter: FilterPreset): Promise<ProcessPhotoResponse> {
    return request<ProcessPhotoResponse>(`/photos/${photoId}/process`, {
      method: "POST",
      body: JSON.stringify({ filter }),
    });
  },

  getFrames(slotCount?: number): Promise<Frame[]> {
    const param = slotCount ? `?slot_count=${slotCount}` : "";
    return request<Frame[]>(`/frames${param}`);
  },

  getOAuthStatus(): Promise<OAuthStatusResponse> {
    return request<OAuthStatusResponse>("/oauth2/status");
  },

  /** Bukan fetch — ini navigasi penuh ke consent screen Google, dipakai sebagai href. */
  getOAuthAuthorizeUrl(): string {
    return `${API}/oauth2/authorize`;
  },

  // ---------------------------------------------------------------------
  // [W1] WhatsApp via Baileys — kirim photostrip + setup QR sekali di server.
  // ---------------------------------------------------------------------

  getWhatsappStatus(): Promise<WhatsappStatusResponse> {
    return request<WhatsappStatusResponse>("/whatsapp/status");
  },

  /** QR data-url untuk halaman setup. 409 kalau sudah terhubung. */
  getWhatsappQr(): Promise<WhatsappQrResponse> {
    return request<WhatsappQrResponse>("/whatsapp/qr");
  },

  logoutWhatsapp(): Promise<{ connected: boolean }> {
    return request<{ connected: boolean }>("/whatsapp/logout", { method: "POST" });
  },

  sendSessionToWhatsapp(sessionId: number, phone: string): Promise<SendWhatsappResponse> {
    return request<SendWhatsappResponse>(`/sessions/${sessionId}/send-whatsapp`, {
      method: "POST",
      body: JSON.stringify({ phone }),
    });
  },

  // ---------------------------------------------------------------------
  // [ADMIN] Panel admin — semua endpoint /admin/* memakai cookie sesi
  // (credentials: "include" supaya browser mengirim cookie httpOnly).
  // ---------------------------------------------------------------------

  loginAdmin(username: string, password: string): Promise<{ ok: boolean }> {
    return request<{ ok: boolean }>("/admin/login", {
      method: "POST",
      credentials: "include",
      body: JSON.stringify({ username, password }),
    });
  },

  logoutAdmin(): Promise<{ ok: boolean }> {
    return request<{ ok: boolean }>("/admin/logout", {
      method: "POST",
      credentials: "include",
    });
  },

  getAdminTemplates(): Promise<AdminTemplate[]> {
    return request<AdminTemplate[]>("/admin/templates", { credentials: "include" });
  },

  createAdminTemplate(payload: {
    name: string;
    slug: string;
    slot_count: number;
    layout_type: string;
    slot_layout: SlotLayoutInput[];
    file: File;
  }): Promise<{ ok: boolean; id?: number }> {
    const formData = new FormData();
    formData.append("name", payload.name);
    formData.append("slug", payload.slug);
    formData.append("slot_count", String(payload.slot_count));
    formData.append("layout_type", payload.layout_type);
    formData.append("slot_layout", JSON.stringify(payload.slot_layout));
    formData.append("file", payload.file);
    return request("/admin/templates", { method: "POST", credentials: "include", body: formData });
  },

  updateAdminTemplate(
    id: number,
    payload: {
      name: string;
      slug: string;
      slot_count: number;
      layout_type: string;
      slot_layout: SlotLayoutInput[];
      file?: File;
    }
  ): Promise<{ ok: boolean }> {
    const formData = new FormData();
    formData.append("name", payload.name);
    formData.append("slug", payload.slug);
    formData.append("slot_count", String(payload.slot_count));
    formData.append("layout_type", payload.layout_type);
    formData.append("slot_layout", JSON.stringify(payload.slot_layout));
    if (payload.file) formData.append("file", payload.file);
    return request(`/admin/templates/${id}`, {
      method: "PUT",
      credentials: "include",
      body: formData,
    });
  },

  setAdminTemplateStatus(id: number, isActive: boolean): Promise<{ ok: boolean }> {
    return request(`/admin/templates/${id}/status`, {
      method: "PATCH",
      credentials: "include",
      body: JSON.stringify({ is_active: isActive }),
    });
  },

  /** Riwayat sesi admin — selalu dipaginasi (default 25/halaman, lihat
   *  routes/admin.ts). `offset` = jumlah baris yang sudah dimuat. */
  getAdminSessions(params?: { limit?: number; offset?: number }): Promise<AdminSessionsPage> {
    const search = new URLSearchParams();
    if (params?.limit) search.set("limit", String(params.limit));
    if (params?.offset) search.set("offset", String(params.offset));
    const query = search.toString();
    return request<AdminSessionsPage>(`/admin/sessions${query ? `?${query}` : ""}`, {
      credentials: "include",
    });
  },

  /** URL unduh file final sesi (Content-Disposition: attachment). */
  getAdminSessionDownloadUrl(sessionId: number): string {
    return `${API}/admin/sessions/${sessionId}/download`;
  },

  getAdminSettings(): Promise<AdminSettings> {
    return request<AdminSettings>("/admin/settings", { credentials: "include" });
  },

  updateAdminSettings(payload: Partial<AdminSettings>): Promise<{ ok: boolean }> {
    return request("/admin/settings", {
      method: "PUT",
      credentials: "include",
      body: JSON.stringify(payload),
    });
  },
};