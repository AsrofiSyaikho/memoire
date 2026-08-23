import { Elysia } from "elysia";
import { db } from "../storage/db";

export const framesRoutes = new Elysia().get("/frames", ({ query }) => {
  const slotCount = query.slot_count;
  if (slotCount) {
    return db.query("SELECT * FROM frames WHERE slot_count = ?").all(slotCount);
  }
  return db.query("SELECT * FROM frames").all();
});