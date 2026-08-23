// Setup SQLite (bun:sqlite) + skema tabel
import { Database } from "bun:sqlite";

export const db = new Database("memoire.sqlite", { create: true });

export function initSchema() {
  // [REWRITE] Hapus tabel frames, dan ubah templates untuk menyimpan PNG Full Frame
  db.run(`
    CREATE TABLE IF NOT EXISTS templates (
      id                INTEGER PRIMARY KEY AUTOINCREMENT,
      name              TEXT NOT NULL,
      slug              TEXT NOT NULL UNIQUE,
      slot_count        INTEGER NOT NULL,
      layout_type       TEXT NOT NULL, -- 'vertical' | 'grid'
      canvas_width      INTEGER NOT NULL,
      canvas_height     INTEGER NOT NULL,
      slot_layout       TEXT NOT NULL, -- JSON: [{x,y,width,height}, ...]
      frame_asset_path  TEXT NOT NULL, -- Path ke PNG FULL 600x2400
      is_custom         INTEGER NOT NULL DEFAULT 0,
      created_at        TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS sessions (
      id                  INTEGER PRIMARY KEY AUTOINCREMENT,
      created_at          TEXT NOT NULL DEFAULT (datetime('now')),
      source              TEXT NOT NULL, -- 'dslr' | 'webcam' | 'upload'
      template_id         INTEGER NOT NULL REFERENCES templates(id),
      status              TEXT NOT NULL DEFAULT 'in_progress',
      final_local_path    TEXT,
      final_drive_file_id TEXT,
      upload_status       TEXT DEFAULT 'pending',
      decorations         TEXT -- JSON array stiker/emoji, nullable (border dihapus)
    );
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS photos (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id    INTEGER NOT NULL REFERENCES sessions(id),
      slot_index    INTEGER NOT NULL,
      raw_path      TEXT,
      local_path    TEXT,
      drive_file_id TEXT,
      filter_used   TEXT,
      created_at    TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS settings (
      key   TEXT PRIMARY KEY,
      value TEXT
    );
  `);

  // [REWRITE] Hapus tabel FRAMES
  db.run(`DROP TABLE IF EXISTS frames;`);

  // Migrasi kolom lama (jika user punya DB lawas)
  migrateRemoveBorderColumn();
  migrateAddWaMessageIdColumn();
  seedTemplates();
}

// [REWRITE] Backfill/Abai kolom border_style_key yang lama
function migrateRemoveBorderColumn() {
  // SQLite tidak mendukung DROP COLUMN dengan mudah, jadi kita cukup abaikan di query sessions.
  // Kita drop saja kolom jika itu memungkinkan di versi SQLite Anda.
  try {
    db.run(`ALTER TABLE sessions DROP COLUMN border_style_key;`);
    console.log("[migration] kolom sessions.border_style_key dihapus");
  } catch {
    // Kolom mungkin sudah tidak ada. Abaikan error.
  }
}

// [W1] Kolom wa_message_id — id pesan WhatsApp terakhir yang terkirim untuk
// sesi ini (hasil Baileys sendMessage). Status kirimnya sendiri direuse ke
// kolom upload_status yang sudah ada (success/failed), tidak perlu kolom baru.
function migrateAddWaMessageIdColumn() {
  try {
    db.run(`ALTER TABLE sessions ADD COLUMN wa_message_id TEXT;`);
    console.log("[migration] kolom sessions.wa_message_id ditambahkan");
  } catch {
    // Kolom sudah ada (DB yang lebih baru). Abaikan error.
  }
}

// [REWRITE] Seed data baru
function seedTemplates() {
  const count = db.query("SELECT COUNT(*) as c FROM templates").get() as { c: number };
  if (count.c > 0) return;

  const insert = db.prepare(`
    INSERT INTO templates (name, slug, slot_count, layout_type, canvas_width, canvas_height, slot_layout, frame_asset_path)
    VALUES ($name, $slug, $slot_count, $layout_type, $canvas_width, $canvas_height, $slot_layout, $frame_asset_path)
  `);

     // Template 1: 1x4 (Pixel Cinema) - Versi "Perlebar & Turunkan"
  insert.run({
    $name: "Pixel Cinema (1x4)",
    $slug: "pixel-cinema-1x4",
    $slot_count: 4,
    $layout_type: "vertical",
    $canvas_width: 591, 
    $canvas_height: 1772,
    $slot_layout: JSON.stringify([
      // UBAH 'width' dan 'height' sedikit lebih besar, 
      // agar foto tidak mepet ke batas garis PNG.
      { x: 45, y: 230, width: 500, height: 330 }, 
      { x: 45, y: 570, width: 500, height: 330 }, 
      { x: 45, y: 910, width: 500, height: 330 }, 
      { x: 45, y: 1260, width: 500, height: 330 },
    ]),
    $frame_asset_path: "assets/frames/pixel-cinema-1x4.png",
  });

  // Template 2: 1x3 (Polaroid)
  insert.run({
    $name: "Polaroid (1x3)",
    $slug: "polaroid-1x3",
    $slot_count: 3,
    $layout_type: "vertical",
    $canvas_width: 600,
    $canvas_height: 1760,
    $slot_layout: JSON.stringify([
      { x: 0, y: 0, width: 600, height: 580 },
      { x: 0, y: 585, width: 600, height: 580 },
      { x: 0, y: 1170, width: 600, height: 580 },
    ]),
    $frame_asset_path: "assets/frames/polaroid-1x3.png",
  });

  // Template 3: 2x2 (Perunggu)
  insert.run({
    $name: "Perunggu (2x2)",
    $slug: "perunggu-2x2",
    $slot_count: 4,
    $layout_type: "grid",
    $canvas_width: 1200,
    $canvas_height: 1800,
    $slot_layout: JSON.stringify([
      { x: 0, y: 180, width: 570, height: 570 },
      { x: 585, y: 180, width: 570, height: 570 },
      { x: 0, y: 780, width: 570, height: 570 },
      { x: 585, y: 780, width: 570, height: 570 },
    ]),
    $frame_asset_path: "assets/frames/perunggu-2x2.png",
  });
}