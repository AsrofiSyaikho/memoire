import { Elysia, t } from "elysia";
import { existsSync } from "node:fs";
import { db } from "../storage/db";
import { compositePhotostrip } from "../processing/pipeline";
import { uploadToDrive } from "../storage/drive";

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
      const result = db
        .prepare(
          `INSERT INTO sessions (source, template_id) VALUES ($source, $template_id)`
        )
        .run({
          $source: body.source,
          $template_id: body.template_id,
        });
      return { id: result.lastInsertRowid };
    },
    {
      body: t.Object({
        source: t.Union([t.Literal("dslr"), t.Literal("webcam"), t.Literal("upload")]),
        template_id: t.Number(),
      }),
    }
  )
  .get("/sessions", () => {
    return db.query("SELECT * FROM sessions ORDER BY id DESC").all();
  })
  .get("/sessions/:id/progress", ({ params }) => {
    const sessionId = Number(params.id);
    const session = db.query("SELECT * FROM sessions WHERE id = ?").get(sessionId) as any;
    if (!session) throw new Error(`Sesi ${sessionId} tidak ditemukan`);

    const template = db.query("SELECT * FROM templates WHERE id = ?").get(session.template_id) as any;
    if (!template) throw new Error(`Template untuk sesi ${sessionId} tidak ditemukan`);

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
    const session = db.query("SELECT * FROM sessions WHERE id = ?").get(sessionId) as any;
    if (!session) throw new Error(`Sesi ${sessionId} tidak ditemukan`);
    if (session.status === "completed" && session.final_local_path) {
      return { finalPath: session.final_local_path, already_composited: true };
    }
    return await compositePhotostrip(sessionId);
  })
  // [REWRITE] PATCH decorations dipakai untuk update stiker & composite ulang
  .patch(
    "/sessions/:id/decorations",
    async ({ params, body }) => {
      const sessionId = Number(params.id);
      const session = db.query("SELECT * FROM sessions WHERE id = ?").get(sessionId) as any;
      if (!session) throw new Error(`Sesi ${sessionId} tidak ditemukan`);

      db.prepare("UPDATE sessions SET decorations = ? WHERE id = ?").run(
        JSON.stringify(body.decorations),
        sessionId
      );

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
    const session = db.query("SELECT * FROM sessions WHERE id = ?").get(sessionId) as any;
    if (!session) throw new Error(`Sesi ${sessionId} tidak ditemukan`);
    if (!existsSync(session.final_local_path)) {
      throw new Error(`File photostrip final tidak ditemukan di disk`);
    }
    set.headers["Content-Disposition"] = "inline";
    return Bun.file(session.final_local_path);
  })
  .post("/sessions/:id/upload-drive", async ({ params }) => {
    const sessionId = Number(params.id);
    const session = db.query("SELECT * FROM sessions WHERE id = ?").get(sessionId) as any;
    if (!session?.final_local_path) {
      throw new Error("Session belum punya photostrip final untuk di-upload");
    }
    try {
      const result = await uploadToDrive(session.final_local_path);
      db.prepare("UPDATE sessions SET final_drive_file_id = ?, upload_status = 'success' WHERE id = ?")
        .run(result.driveFileId, sessionId);
      return { ...result, upload_status: "success" };
    } catch (err) {
      db.prepare("UPDATE sessions SET upload_status = 'failed' WHERE id = ?").run(sessionId);
      throw err;
    }
  });