// GET /templates — daftar template photostrip yang tersedia
import { Elysia } from "elysia";
import { db } from "../storage/db";

export const templatesRoutes = new Elysia().get("/templates", () => {
  // [ADMIN] Template nonaktif (soft delete is_active=0) disembunyikan
  // dari layar pemilihan pengguna — tetap terlihat di panel admin.
  const templates = db
    .query("SELECT * FROM templates WHERE is_active = 1 ORDER BY id")
    .all();
  return templates.map((t: any) => ({
    ...t,
    slot_layout: JSON.parse(t.slot_layout),
  }));
});
