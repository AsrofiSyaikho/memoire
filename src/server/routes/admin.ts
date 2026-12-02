// [ADMIN] Routes panel admin — lihat docs/ARCHITECTURE.md "Endpoint Admin".
//
// POST /admin/login                -> verifikasi kredensial, mulai sesi (cookie)
// POST /admin/logout               -> akhiri sesi
// GET  /admin/templates            -> daftar SEMUA template (termasuk nonaktif)
// POST /admin/templates            -> tambah template (FormData: PNG + field form)
// PUT  /admin/templates/:id        -> ubah template (PNG opsional)
// PATCH /admin/templates/:id/status-> toggle is_active (soft delete)
// GET  /admin/sessions             -> riwayat sesi (read-only, urut terbaru)
// GET  /admin/sessions/:id/download-> unduh ulang file final sesi
// GET  /admin/settings             -> baca caption WA & masa simpan
// PUT  /admin/settings             -> simpan caption WA &/atau masa simpan
//
// Admin TIDAK bisa mengirim ulang WhatsApp, mengubah, atau menghapus sesi
// (read-only) — keputusan final di usecase/MEMOIRE_ADMIN_DIAGRAM_BRIEF.md.
import { Elysia, t } from "elysia";
import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { db } from "../storage/db";
import {
  clearSessionCookie,
  isAdminAuthenticated,
  loginAdmin,
  logoutAdmin,
  sessionCookie,
  ADMIN_COOKIE_NAME,
} from "../service/adminAuth";
import {
  getSessionRetentionDays,
  getSetting,
  setSetting,
  WA_CAPTION_DEFAULT,
} from "../utils/settings";

const FRAMES_DIR = join(process.cwd(), "assets", "frames");
const MAX_FRAME_BYTES = 15 * 1024 * 1024; // 15MB
const LAYOUT_TYPES = ["vertical", "grid", "mixed"] as const;

interface SlotLayoutInput {
  x: number;
  y: number;
  width: number;
  height: number;
  /** Rotasi slot dalam derajat (boleh negatif) — opsional, default 0. */
  rotation?: number;
}

interface TemplateRow {
  id: number;
  name: string;
  slug: string;
  slot_count: number;
  layout_type: string;
  canvas_width: number;
  canvas_height: number;
  slot_layout: string;
  frame_asset_path: string;
  is_active: number;
  is_custom: number;
  created_at: string;
}

/** Elysia otomatis JSON-parse nilai multipart yang diawali '['/'{' — jadi
 *  slot_layout bisa datang sebagai string JSON ATAU array yang sudah parse. */
function parseSlotLayout(raw: unknown): SlotLayoutInput[] {
  const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
  if (!Array.isArray(parsed)) throw new Error("slot_layout harus berupa array koordinat");
  return parsed as SlotLayoutInput[];
}

function slugify(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** Validasi template form (aturan sama untuk tambah & ubah). Melempar Error
 *  dengan pesan ramah-admin; return koordinat slot yang sudah diparse. */
function validateTemplateInput(opts: {
  name: string;
  slug: string;
  layoutType: string;
  slotCount: number;
  canvasWidth: number;
  canvasHeight: number;
  slotLayout: SlotLayoutInput[];
  /** Saat edit: kecualikan template ini dari cek keunikan slug. */
  excludeId?: number;
}): SlotLayoutInput[] {
  const { name, slug, layoutType, slotCount, canvasWidth, canvasHeight, slotLayout, excludeId } = opts;

  if (!name.trim()) throw new Error("Nama template wajib diisi");
  if (!slug.trim()) throw new Error("Slug wajib diisi");

  const taken = (
    excludeId != null
      ? db.query("SELECT id FROM templates WHERE slug = ? AND id != ?").get(slug.trim(), excludeId)
      : db.query("SELECT id FROM templates WHERE slug = ?").get(slug.trim())
  ) as { id: number } | undefined;
  if (taken) throw new Error(`Slug "${slug.trim()}" sudah dipakai template lain`);

  if (!LAYOUT_TYPES.includes(layoutType as (typeof LAYOUT_TYPES)[number])) {
    throw new Error(`Tipe layout harus salah satu dari: ${LAYOUT_TYPES.join(", ")}`);
  }
  if (!Number.isInteger(slotCount) || slotCount < 1 || slotCount > 12) {
    throw new Error("Jumlah slot harus bilangan bulat 1–12");
  }
  if (!Number.isInteger(canvasWidth) || canvasWidth < 1 || !Number.isInteger(canvasHeight) || canvasHeight < 1) {
    throw new Error("Ukuran canvas tidak valid");
  }
  if (!Array.isArray(slotLayout) || slotLayout.length !== slotCount) {
    throw new Error(`Jumlah koordinat slot (${slotLayout?.length ?? 0}) harus sama dengan jumlah slot (${slotCount})`);
  }
  for (let i = 0; i < slotLayout.length; i++) {
    const s = slotLayout[i];
    const fields = [s.x, s.y, s.width, s.height];
    if (fields.some((v) => !Number.isFinite(v) || v < 0)) {
      throw new Error(`Slot ${i + 1}: nilai koordinat tidak boleh negatif/bukan angka`);
    }
    if (s.width <= 0 || s.height <= 0) {
      throw new Error(`Slot ${i + 1}: lebar & tinggi harus lebih dari 0`);
    }
    if (s.x + s.width > canvasWidth || s.y + s.height > canvasHeight) {
      throw new Error(`Slot ${i + 1}: berada di luar batas canvas`);
    }
    if (s.rotation !== undefined && !Number.isFinite(s.rotation)) {
      throw new Error(`Slot ${i + 1}: rotasi harus berupa angka derajat`);
    }
  }
  return slotLayout;
}

async function saveFramePng(file: File): Promise<{ path: string; width: number; height: number }> {
  if (file.size > MAX_FRAME_BYTES) {
    throw new Error(`Ukuran file terlalu besar (${(file.size / 1024 / 1024).toFixed(1)}MB). Maksimal 15MB.`);
  }
  const buffer = Buffer.from(await file.arrayBuffer());
  try {
    var metadata = await sharp(buffer).metadata();
  } catch {
    throw new Error("File bukan PNG yang valid atau rusak");
  }
  if (!metadata.width || !metadata.height) {
    throw new Error("Dimensi PNG tidak terbaca — file kemungkinan rusak");
  }
  await mkdir(FRAMES_DIR, { recursive: true });
  const filename = `admin-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.png`;
  const path = join(FRAMES_DIR, filename);
  await Bun.write(path, buffer);
  // Path disimpan relatif (dilayani GET /assets/*) — konsisten seedTemplates.
  return { path: `assets/frames/${filename}`, width: metadata.width, height: metadata.height };
}

function templatePayload(row: TemplateRow) {
  return {
    ...row,
    is_active: Boolean(row.is_active),
    slot_layout: JSON.parse(row.slot_layout),
  };
}

// Bungkus route TERPROTEKSI dalam .guard() bawaan Elysia — cookie diverifikasi
// per-request oleh onBeforeHandle, 401 kalau tidak valid.
export const adminRoutes = new Elysia({ prefix: "/admin" })
  // --- Login (TIDAK di-guard) -------------------------------------------
  .post(
    "/login",
    async ({ body, set }) => {
      const result = await loginAdmin(body.username, body.password);
      if (!result.ok || !result.token) {
        set.status = 401;
        return { error: result.error ?? "Username atau password salah" };
      }
      set.headers["Set-Cookie"] = sessionCookie(result.token);
      return { ok: true };
    },
    {
      body: t.Object({ username: t.String(), password: t.String() }),
    }
  )
  // --- Semua route di bawah TERPROTEKSI (kecuali /admin/login) -----------
  .guard({
    beforeHandle({ cookie, set }) {
      const token = cookie[ADMIN_COOKIE_NAME]?.value as string | undefined;
      if (!isAdminAuthenticated(token)) {
        set.status = 401;
        return { error: "Belum login. Silakan login admin dulu." };
      }
    },
  })
  .post("/logout", ({ cookie, set }) => {
    logoutAdmin(cookie[ADMIN_COOKIE_NAME]?.value as string | undefined);
    set.headers["Set-Cookie"] = clearSessionCookie();
    return { ok: true };
  })
  // --- Templates ---------------------------------------------------------
  .get("/templates", () => {
    const rows = db
      .query("SELECT * FROM templates ORDER BY id ASC")
      .all() as unknown as TemplateRow[];
    return rows.map(templatePayload);
  })
  .post(
    "/templates",
    async ({ body, set }) => {
      try {
        const frame = await saveFramePng(body.file);
        const slotLayout = parseSlotLayout(body.slot_layout);
        const parsed = validateTemplateInput({
          name: body.name,
          slug: slugify(body.slug),
          layoutType: body.layout_type,
          slotCount: body.slot_count,
          canvasWidth: frame.width,
          canvasHeight: frame.height,
          slotLayout,
        });
        const result = db
          .prepare(
            `INSERT INTO templates
               (name, slug, slot_count, layout_type, canvas_width, canvas_height,
                slot_layout, frame_asset_path, is_custom)
             VALUES
               ($name, $slug, $slot_count, $layout_type, $canvas_width, $canvas_height,
                $slot_layout, $frame_asset_path, 1)`
          )
          .run({
            $name: body.name.trim(),
            $slug: slugify(body.slug),
            $slot_count: body.slot_count,
            $layout_type: body.layout_type,
            $canvas_width: frame.width,
            $canvas_height: frame.height,
            $slot_layout: JSON.stringify(parsed),
            $frame_asset_path: frame.path,
          });
        return { id: result.lastInsertRowid, ok: true };
      } catch (err) {
        set.status = 400;
        return { error: err instanceof Error ? err.message : "Data template tidak valid" };
      }
    },
    {
      body: t.Object({
        name: t.String(),
        slug: t.String(),
        slot_count: t.Numeric(),
        layout_type: t.String(),
        slot_layout: t.Any(), // string JSON atau array (Elysia auto-parse multipart)
        file: t.File(),
      }),
    }
  )
  .put(
    "/templates/:id",
    async ({ params, body, set }) => {
      const id = Number(params.id);
      const existing = db.query("SELECT * FROM templates WHERE id = ?").get(id) as
        | TemplateRow
        | undefined;
      if (!existing) {
        set.status = 404;
        return { error: "Template tidak ditemukan" };
      }
      try {
        let frame = {
          path: existing.frame_asset_path,
          width: existing.canvas_width,
          height: existing.canvas_height,
        };
        if (body.file) {
          frame = await saveFramePng(body.file);
        }
        const slotLayout = parseSlotLayout(body.slot_layout);
        const slug = slugify(body.slug);

        const parsed = validateTemplateInput({
          name: body.name,
          slug,
          layoutType: body.layout_type,
          slotCount: body.slot_count,
          canvasWidth: frame.width,
          canvasHeight: frame.height,
          slotLayout,
          excludeId: id,
        });
        db.prepare(
          `UPDATE templates SET
             name = $name, slug = $slug, slot_count = $slot_count,
             layout_type = $layout_type, canvas_width = $canvas_width,
             canvas_height = $canvas_height, slot_layout = $slot_layout,
             frame_asset_path = $frame_asset_path
           WHERE id = $id`
        ).run({
          $name: body.name.trim(),
          $slug: slug,
          $slot_count: body.slot_count,
          $layout_type: body.layout_type,
          $canvas_width: frame.width,
          $canvas_height: frame.height,
          $slot_layout: JSON.stringify(parsed),
          $frame_asset_path: frame.path,
          $id: id,
        });
        return { ok: true };
      } catch (err) {
        set.status = 400;
        return { error: err instanceof Error ? err.message : "Data template tidak valid" };
      }
    },
    {
      body: t.Object({
        name: t.String(),
        slug: t.String(),
        slot_count: t.Numeric(),
        layout_type: t.String(),
        slot_layout: t.Any(), // string JSON atau array (Elysia auto-parse multipart)
        file: t.Optional(t.File()),
      }),
    }
  )
  .patch(
    "/templates/:id/status",
    ({ params, body, set }) => {
      const id = Number(params.id);
      const existing = db.query("SELECT id FROM templates WHERE id = ?").get(id) as
        | { id: number }
        | undefined;
      if (!existing) {
        set.status = 404;
        return { error: "Template tidak ditemukan" };
      }
      db.prepare("UPDATE templates SET is_active = ? WHERE id = ?").run(
        body.is_active ? 1 : 0,
        id
      );
      return { ok: true, is_active: Boolean(body.is_active) };
    },
    {
      body: t.Object({ is_active: t.Boolean() }),
    }
  )
  // --- Sessions (read-only) ----------------------------------------------
  .get(
    "/sessions",
    ({ query }) => {
    // Paginasi wajib (NFR-05): tanpa LIMIT, tabel sesi yang terus tumbuh
    // mengirim seluruh riwayat dalam satu response. Default 25/halaman.
    const rawLimit = Number(query.limit);
    const rawOffset = Number(query.offset);
    const limit = Number.isInteger(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 100) : 25;
    const offset = Number.isInteger(rawOffset) && rawOffset > 0 ? rawOffset : 0;

    const { total } = db.query("SELECT COUNT(*) AS total FROM sessions").get() as {
      total: number;
    };

    const rows = db
      .query(
        `SELECT s.id, s.public_id, s.created_at, s.source, s.status, s.template_id,
                s.final_local_path, s.files_deleted_at, s.wa_sent_at, s.wa_message_id,
                t.name AS template_name, t.slug AS template_slug, t.slot_count AS template_slot_count,
                (SELECT COUNT(*) FROM photos p WHERE p.session_id = s.id) AS photo_count
         FROM sessions s
         LEFT JOIN templates t ON t.id = s.template_id
         ORDER BY s.created_at DESC, s.id DESC
         LIMIT $limit OFFSET $offset`
      )
      .all({ $limit: limit, $offset: offset }) as Array<{
      id: number;
      public_id: string | null;
      created_at: string;
      source: string;
      status: string;
      template_id: number;
      final_local_path: string | null;
      files_deleted_at: string | null;
      wa_sent_at: string | null;
      wa_message_id: string | null;
      template_name: string | null;
      template_slug: string | null;
      template_slot_count: number | null;
      photo_count: number;
    }>;
    return {
      total,
      limit,
      offset,
      sessions: rows.map((r) => ({
        ...r,
        has_final_file: Boolean(r.final_local_path && existsSync(r.final_local_path)),
      })),
    };
    },
    {
      query: t.Object({
        limit: t.Optional(t.Numeric()),
        offset: t.Optional(t.Numeric()),
      }),
    }
  )
  .get("/sessions/:id/download", ({ params, set }) => {
    const sessionId = Number(params.id);
    const session = db
      .query("SELECT * FROM sessions WHERE id = ?")
      .get(sessionId) as { final_local_path: string | null } | undefined;
    if (!session?.final_local_path) {
      set.status = 404;
      return { error: "Sesi tidak punya file final" };
    }
    if (!existsSync(session.final_local_path)) {
      set.status = 410;
      return { error: "File sudah dihapus oleh Scheduler (masa simpan berakhir)" };
    }
    set.headers["Content-Disposition"] = `attachment; filename="photostrip-session-${sessionId}.jpg"`;
    return Bun.file(session.final_local_path);
  })
  // --- Settings ------------------------------------------------------------
  .get("/settings", () => {
    return {
      wa_caption: getSetting("wa_caption") ?? WA_CAPTION_DEFAULT,
      session_retention_days: getSessionRetentionDays(),
    };
  })
  .put(
    "/settings",
    ({ body, set }) => {
      const updates: Array<[string, string]> = [];
      if (body.wa_caption !== undefined) {
        const caption = body.wa_caption.trim();
        if (!caption) {
          set.status = 400;
          return { error: "Caption tidak boleh kosong" };
        }
        if (caption.length > 500) {
          set.status = 400;
          return { error: "Caption melebihi 500 karakter" };
        }
        updates.push(["wa_caption", caption]);
      }
      if (body.session_retention_days !== undefined) {
        const days = body.session_retention_days;
        if (!Number.isInteger(days) || days < 1 || days > 3650) {
          set.status = 400;
          return { error: "Masa simpan harus bilangan bulat 1–3650 hari" };
        }
        updates.push(["session_retention_days", String(days)]);
      }
      if (updates.length === 0) {
        set.status = 400;
        return { error: "Tidak ada nilai yang dikirim" };
      }
      for (const [key, value] of updates) setSetting(key, value);
      return { ok: true };
    },
    {
      body: t.Object({
        wa_caption: t.Optional(t.String()),
        session_retention_days: t.Optional(t.Numeric()),
      }),
    }
  );
