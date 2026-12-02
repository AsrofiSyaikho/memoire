// POST /photos/:id/process — apply filter ke foto tertentu (per slot)
import { Elysia, t } from "elysia";
import { applyFilter } from "../processing/pipeline";
import { db } from "../storage/db";
import { requireSession, sessionTokenFrom } from "../utils/sessionAccess";

interface PhotoRow {
  id: number;
  session_id: number;
  slot_index: number;
  raw_path: string | null;
  local_path: string;
  filter_used: string | null;
}

const FILTER_PRESETS = ["pop", "pastel", "bold", "klasik"] as const;

export const photosRoutes = new Elysia().post(
  "/photos/:id/process",
  async ({ params, body, headers, query }) => {
    const photoId = Number(params.id);
    const { filter } = body;

    const photo = db.query("SELECT * FROM photos WHERE id = ?").get(photoId) as
      | PhotoRow
      | undefined;
    if (!photo) {
      throw new Error(`Foto ${photoId} tidak ditemukan`);
    }
    // Foto milik sesi tertentu — wajib bawa token sesi tersebut.
    requireSession(photo.session_id, sessionTokenFrom({ headers, query }));
    if (!photo.raw_path) {
      throw new Error(
        `Foto ${photoId} tidak punya raw_path — kemungkinan data lama sebelum migrasi kolom ini`
      );
    }

    const { processedPath } = await applyFilter(photo.raw_path, filter);

    db.prepare("UPDATE photos SET local_path = ?, filter_used = ? WHERE id = ?").run(
      processedPath,
      filter,
      photoId
    );

    return {
      photo_id: photoId,
      slot_index: photo.slot_index,
      filter_used: filter,
      processed_path: processedPath,
      raw_path: photo.raw_path,
    };
  },
  {
    body: t.Object({
      filter: t.Union(FILTER_PRESETS.map((f) => t.Literal(f))),
    }),
  }
);