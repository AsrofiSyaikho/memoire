// Modul W1 — routes WhatsApp (Baileys).
// GET  /whatsapp/status            -> status koneksi (untuk polling frontend)
// GET  /whatsapp/qr                -> QR data-url untuk halaman setup /whatsapp
// POST /whatsapp/logout            -> putuskan sesi + hapus kredensial
// POST /sessions/:id/send-whatsapp -> kirim photostrip final ke nomor tujuan
//
// Endpoint GDrive yang lama (oauth.ts, upload-drive) SEMUA DIPERTAHANKAN —
// cuma tombolnya yang disembunyikan di frontend (keputusan user Modul W1).
import { Elysia, t } from "elysia";
import { existsSync } from "node:fs";
import { db } from "../storage/db";
import {
  getWhatsappState,
  logoutWhatsapp,
  sendImage,
} from "../service/whatsappService";
import { requireSession, sessionTokenFrom } from "../utils/sessionAccess";

export const whatsappRoutes = new Elysia()
  .get("/whatsapp/status", () => {
    return getWhatsappState();
  })
  .get("/whatsapp/qr", ({ set }) => {
    const state = getWhatsappState();
    if (state.connected) {
      set.status = 409;
      return {
        error: "WhatsApp sudah terhubung. Logout dulu kalau mau scan ulang.",
      };
    }
    return { qrDataUrl: state.qrDataUrl };
  })
  .post("/whatsapp/logout", async () => {
    await logoutWhatsapp();
    return { connected: false };
  })
  .post(
    "/sessions/:id/send-whatsapp",
    async ({ params, body, headers, query }) => {
      const sessionId = Number(params.id);
      // Wajib bawa token sesi — lihat utils/sessionAccess.ts.
      const session = requireSession(sessionId, sessionTokenFrom({ headers, query }));
      if (!session?.final_local_path) {
        throw new Error("Sesi belum punya photostrip final untuk dikirim");
      }
      if (!existsSync(session.final_local_path)) {
        throw new Error("File photostrip final tidak ditemukan di disk");
      }

      try {
        const waMessageId = await sendImage(body.phone, session.final_local_path, sessionId);
        db.prepare(
          "UPDATE sessions SET wa_message_id = ?, upload_status = 'success' WHERE id = ?"
        ).run(waMessageId, sessionId);
        return { waMessageId, upload_status: "success" };
      } catch (err) {
        db.prepare("UPDATE sessions SET upload_status = 'failed' WHERE id = ?").run(sessionId);
        throw err;
      }
    },
    {
      body: t.Object({
        phone: t.String(),
      }),
    }
  );
