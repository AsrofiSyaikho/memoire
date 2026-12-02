import { Elysia, t } from "elysia";
import { existsSync } from "node:fs";
import { db } from "../storage/db";
import { compositePhotostrip } from "../processing/pipeline";
import { uploadToDrive } from "../storage/drive";
import {
  accessExpiryModifier,
  requireSession,
  sessionTokenFrom,
  SESSION_ACCESS_TTL_MINUTES,
} from "../utils/sessionAccess";
import { withSessionLock } from "../utils/sessionLock";
import { ADMIN_COOKIE_NAME, isAdminAuthenticated } from "../service/adminAuth";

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
      // Token publik sesi dibuat di sini (bukan id) supaya id berurutan tidak
      // bisa dipakai menebak sesi orang lain — lihat utils/sessionAccess.ts.
      // Token baru untuk setiap sesi foto dan hanya berlaku selama pengunjung
      // mengambil foto (lihat SESSION_ACCESS_TTL_MINUTES).
      const publicId = crypto.randomUUID();
      const result = db
        .prepare(
          `INSERT INTO sessions (source, template_id, public_id, access_expires_at)
           VALUES ($source, $template_id, $public_id, datetime('now', $access_ttl))`
        )
        .run({
          $source: body.source,
          $template_id: body.template_id,
          $public_id: publicId,
          $access_ttl: accessExpiryModifier(SESSION_ACCESS_TTL_MINUTES),
        });
      return { id: result.lastInsertRowid, token: publicId };
    },
    {
      body: t.Object({
        source: t.Union([t.Literal("dslr"), t.Literal("webcam"), t.Literal("upload")]),
        template_id: t.Number(),
      }),
    }
  )
  // Riwayat seluruh sesi = data semua pengunjung, jadi hanya untuk admin
  // (cookie sesi admin, lihat routes/admin.ts). Panel admin memakai
  // GET /admin/sessions; endpoint ini disisakan untuk pemakaian admin lain.
  .get("/sessions", ({ cookie, set }) => {
    const token = cookie[ADMIN_COOKIE_NAME]?.value as string | undefined;
    if (!isAdminAuthenticated(token)) {
      set.status = 401;
      return { error: "Belum login. Riwayat sesi hanya untuk admin." };
    }
    return db.query("SELECT * FROM sessions ORDER BY id DESC").all();
  })
  .get("/sessions/:id/progress", ({ params, headers, query }) => {
    const session = requireSession(Number(params.id), sessionTokenFrom({ headers, query }));

    const template = db.query("SELECT * FROM templates WHERE id = ?").get(session.template_id) as any;
    if (!template) throw new Error(`Template untuk sesi ${session.id} tidak ditemukan`);

    const { c: filledCount } = db
      .query("SELECT COUNT(*) as c FROM photos WHERE session_id = ?")
      .get(session.id) as { c: number };

    return {
      session_id: session.id,
      status: session.status,
      slot_filled: filledCount,
      slot_total: template.slot_count,
      ready_to_composite: filledCount >= template.slot_count,
    };
  })
  .post("/sessions/:id/composite", async ({ params, headers, query }) => {
    const sessionId = Number(params.id);
    requireSession(sessionId, sessionTokenFrom({ headers, query }));

    // Lock per sesi: request kedua menunggu yang pertama selesai, bukan
    // menjalankan sharp paralel lalu saling menimpa final_local_path.
    return await withSessionLock(sessionId, async () => {
      const session = db.query("SELECT * FROM sessions WHERE id = ?").get(sessionId) as any;
      if (!session) throw new Error(`Sesi ${sessionId} tidak ditemukan`);
      if (session.status === "completed" && session.final_local_path) {
        return { finalPath: session.final_local_path, already_composited: true };
      }
      return await compositePhotostrip(sessionId);
    });
  })
  // [REWRITE] PATCH decorations dipakai untuk update stiker & composite ulang
  .patch(
    "/sessions/:id/decorations",
    async ({ params, body, headers, query }) => {
      const sessionId = Number(params.id);
      requireSession(sessionId, sessionTokenFrom({ headers, query }));

      db.prepare("UPDATE sessions SET decorations = ? WHERE id = ?").run(
        JSON.stringify(body.decorations),
        sessionId
      );

      // Composite ulang juga lewat lock yang sama dengan /composite.
      const result = await withSessionLock(sessionId, () => compositePhotostrip(sessionId));
      return { ...result, decorations: body.decorations };
    },
    {
      body: t.Object({
        decorations: t.Array(decorationItemBody),
      }),
    }
  )
  .get("/sessions/:id/download", ({ params, headers, query, set }) => {
    // Token boleh lewat query (?token=) karena URL ini dipakai sebagai <img src>.
    const session = requireSession(Number(params.id), sessionTokenFrom({ headers, query }));
    if (!session.final_local_path || !existsSync(session.final_local_path)) {
      throw new Error(`File photostrip final tidak ditemukan di disk`);
    }
    set.headers["Content-Disposition"] = "inline";
    return Bun.file(session.final_local_path);
  })
  .post("/sessions/:id/upload-drive", async ({ params, headers, query }) => {
    const session = requireSession(Number(params.id), sessionTokenFrom({ headers, query }));
    if (!session.final_local_path) {
      throw new Error("Session belum punya photostrip final untuk di-upload");
    }
    try {
      const result = await uploadToDrive(session.final_local_path);
      db.prepare("UPDATE sessions SET final_drive_file_id = ?, upload_status = 'success' WHERE id = ?")
        .run(result.driveFileId, session.id);
      return { ...result, upload_status: "success" };
    } catch (err) {
      db.prepare("UPDATE sessions SET upload_status = 'failed' WHERE id = ?").run(session.id);
      throw err;
    }
  });
