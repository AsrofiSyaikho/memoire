// POST /sessions — buat sesi baru (pilih source + template_id + border_style_key,
//   Modul F9 v2 — decorations TIDAK lagi dikirim di sini, lihat PATCH di bawah)
// GET /sessions — riwayat sesi/foto
// GET /sessions/:id/progress — status slot terisi vs dibutuhkan template
// POST /sessions/:id/composite — composite semua foto slot jadi photostrip final
// PATCH /sessions/:id/decorations — [Modul F9 v2, baru] update stiker/emoji sesi
//   yang SUDAH selesai (foto sudah di-composite), lalu re-composite dari foto
//   asli (border per-slot yang sama diulang, decorations BARU ditempel di atasnya)
// GET /sessions/:id/download — unduh photostrip final
// POST /sessions/:id/upload-drive — upload manual/retry ke Google Drive
import { Elysia, t } from "elysia";
import { existsSync } from "node:fs";
import { db } from "../storage/db";
import { compositePhotostrip } from "../processing/pipeline";
import { uploadToDrive } from "../storage/drive";
import { isValidBorderStyleKey } from "../decorations/catalog";

interface SessionRow {
  id: number;
  template_id: number;
  status: string;
  final_local_path: string | null;
}

interface TemplateRow {
  id: number;
  slot_count: number;
  layout_type: string;
}

// Body validator buat 1 item DecorationItem — dipakai di 2 endpoint
// (dulu POST /sessions, sekarang cuma PATCH /sessions/:id/decorations).
const decorationItemBody = t.Object({
  id: t.String(),
  type: t.Union([t.Literal("sticker"), t.Literal("emoji")]),
  key: t.Optional(t.String()),
  char: t.Optional(t.String()),
  x: t.Number(),
  y: t.Number(),
  size: t.Number(),
  rotation: t.Number(),
});

export const sessionsRoutes = new Elysia()
  .post(
    "/sessions",
    ({ body }) => {
      // [F9 v2] border_style_key sekarang GLOBAL (tidak lagi di-scope per
      // layout_type+slot_count template seperti v1) — karena shape border
      // diterapkan seragam per-slot, bukan tergantung proporsi canvas
      // keseluruhan. Validasi cukup "key ada di daftar" (lihat checkpoint.md
      // Modul F9 v2). `decorations` TIDAK lagi diterima di sini — ditempel
      // belakangan lewat PATCH /sessions/:id/decorations setelah foto jadi.
      if (body.border_style_key && !isValidBorderStyleKey(body.border_style_key)) {
        throw new Error(`border_style_key "${body.border_style_key}" tidak dikenal`);
      }

      const result = db
        .prepare(
          `INSERT INTO sessions (source, template_id, border_style_key)
           VALUES ($source, $template_id, $border_style_key)`
        )
        .run({
          $source: body.source,
          $template_id: body.template_id,
          $border_style_key: body.border_style_key ?? null,
        });
      return { id: result.lastInsertRowid };
    },
    {
      body: t.Object({
        source: t.Union([t.Literal("dslr"), t.Literal("webcam"), t.Literal("upload")]),
        template_id: t.Number(),
        border_style_key: t.Optional(t.String()),
      }),
    }
  )
  .get("/sessions", () => {
    return db.query("SELECT * FROM sessions ORDER BY id DESC").all();
  })
  .get("/sessions/:id/progress", ({ params }) => {
    const sessionId = Number(params.id);

    const session = db.query("SELECT * FROM sessions WHERE id = ?").get(sessionId) as
      | SessionRow
      | undefined;
    if (!session) {
      throw new Error(`Sesi ${sessionId} tidak ditemukan`);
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

    return {
      session_id: sessionId,
      status: session.status,
      slot_filled: filledCount,
      slot_total: template.slot_count,
      ready_to_composite: filledCount >= template.slot_count,
    };
  })
  .post("/sessions/:id/composite", async ({ params }) => {
    const sessionId = Number(params.id);

    const session = db.query("SELECT * FROM sessions WHERE id = ?").get(sessionId) as
      | SessionRow
      | undefined;
    if (!session) {
      throw new Error(`Sesi ${sessionId} tidak ditemukan`);
    }
    if (session.status === "completed" && session.final_local_path) {
      return { finalPath: session.final_local_path, already_composited: true };
    }

    return await compositePhotostrip(sessionId);
  })
  .patch(
    "/sessions/:id/decorations",
    async ({ params, body }) => {
      const sessionId = Number(params.id);

      const session = db.query("SELECT * FROM sessions WHERE id = ?").get(sessionId) as
        | SessionRow
        | undefined;
      if (!session) {
        throw new Error(`Sesi ${sessionId} tidak ditemukan`);
      }
      // Decorations cuma masuk akal ditempel di atas foto yang SUDAH jadi
      // (lihat DecoratePage — kanvasnya pakai hasil foto sebagai background,
      // bukan kanvas kosong), jadi wajib sudah completed.
      if (session.status !== "completed" || !session.final_local_path) {
        throw new Error(
          `Sesi ${sessionId} belum punya photostrip final — decorations cuma bisa ditempel setelah foto selesai di-composite`
        );
      }

      db.prepare("UPDATE sessions SET decorations = ? WHERE id = ?").run(
        JSON.stringify(body.decorations),
        sessionId
      );

      // Re-composite dari foto ASLI (bukan tempel manual di atas gambar jadi):
      // resize+border per-slot diulang persis sama, decorations BARU ikut
      // ditempel di layer akhir. compositePhotostrip() sendiri tidak punya
      // guard idempotent (guard "already_composited" cuma ada di endpoint
      // POST /composite di atas), jadi aman dipanggil langsung tanpa bypass apa pun.
      const result = await compositePhotostrip(sessionId);
      return { ...result, decorations: body.decorations };
    },
    {
      body: t.Object({
        decorations: t.Array(decorationItemBody),
      }),
    }
  )
  .get("/sessions/:id/download", ({ params, set }) => {
    const sessionId = Number(params.id);

    const session = db.query("SELECT * FROM sessions WHERE id = ?").get(sessionId) as
      | SessionRow
      | undefined;
    if (!session) {
      throw new Error(`Sesi ${sessionId} tidak ditemukan`);
    }
    if (session.status !== "completed" || !session.final_local_path) {
      throw new Error(`Sesi ${sessionId} belum selesai — belum ada photostrip final untuk diunduh`);
    }
    if (!existsSync(session.final_local_path)) {
      throw new Error(`File photostrip final untuk sesi ${sessionId} tidak ditemukan di disk`);
    }

    // inline (bukan attachment) supaya endpoint yang sama bisa dipakai sebagai
    // <img src> di ReviewPage/DonePage MAUPUN sebagai target fetch()->blob untuk
    // tombol "Download Hasil" (frontend yang trigger save dialog-nya sendiri).
    set.headers["Content-Disposition"] = "inline";
    return Bun.file(session.final_local_path);
  })
  .post("/sessions/:id/upload-drive", async ({ params }) => {
    const sessionId = Number(params.id);

    const session = db.query("SELECT * FROM sessions WHERE id = ?").get(sessionId) as
      | SessionRow
      | undefined;
    if (!session?.final_local_path) {
      throw new Error("Session belum punya photostrip final untuk di-upload");
    }

    try {
      const result = await uploadToDrive(session.final_local_path);
      db.prepare(
        "UPDATE sessions SET final_drive_file_id = ?, upload_status = 'success' WHERE id = ?"
      ).run(result.driveFileId, sessionId); 
      return { ...result, upload_status: "success" };
    } catch (err) {
      db.prepare("UPDATE sessions SET upload_status = 'failed' WHERE id = ?").run(sessionId);
      throw err;
    }
  });