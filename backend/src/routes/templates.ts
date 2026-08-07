// GET /templates — daftar template photostrip yang tersedia
import { Elysia } from "elysia";
import { db } from "../storage/db";

export const templatesRoutes = new Elysia().get("/templates", () => {
  const templates = db.query("SELECT * FROM templates ORDER BY id").all();
  return templates.map((t: any) => ({
    ...t,
    slot_layout: JSON.parse(t.slot_layout),
  }));
});
