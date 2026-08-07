// Setup SQLite (bun:sqlite) + skema tabel
// Lihat docs/ARCHITECTURE.md untuk penjelasan tiap tabel & keputusan desain.
import { Database } from "bun:sqlite";

export const db = new Database("memoire.sqlite", { create: true });

export function initSchema() {
  db.run(`
    CREATE TABLE IF NOT EXISTS templates (
      id                INTEGER PRIMARY KEY AUTOINCREMENT,
      name              TEXT NOT NULL,
      slot_count        INTEGER NOT NULL,
      layout_type       TEXT NOT NULL, -- 'vertical' | 'grid'
      canvas_width      INTEGER NOT NULL,
      canvas_height     INTEGER NOT NULL,
      slot_layout       TEXT NOT NULL, -- JSON: [{x,y,width,height}, ...]
      frame_asset_path  TEXT,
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
      upload_status       TEXT DEFAULT 'pending', -- 'pending' | 'success' | 'failed'
      border_style_key    TEXT,               -- key ke gaya border (lihat decorations/definitions.ts), nullable
      decorations         TEXT                -- JSON array stiker/emoji yang ditempel, nullable
    );
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS photos (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id    INTEGER NOT NULL REFERENCES sessions(id),
      slot_index    INTEGER NOT NULL,
      raw_path      TEXT,               -- file asli hasil capture, tidak pernah ditimpa
      local_path    TEXT,               -- versi aktif ditampilkan: raw saat baru capture, hasil filter setelah diproses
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

  migrateAddRawPathColumn();
  migrateAddDecorationColumns();
  seedTemplates();
}

// Migrasi untuk DB yang sudah dibuat sebelum kolom raw_path ada (known issue
// dari checkpoint.md). Kalau kolom belum ada, tambahkan lewat ALTER TABLE,
// lalu backfill raw_path = local_path lama sebagai best-effort — asumsi
// baris lama belum pernah difilter jadi local_path masih raw asli.
function migrateAddRawPathColumn() {
  const columns = db.query("PRAGMA table_info(photos)").all() as { name: string }[];
  const hasRawPath = columns.some((c) => c.name === "raw_path");
  if (!hasRawPath) {
    db.run("ALTER TABLE photos ADD COLUMN raw_path TEXT");
    db.run("UPDATE photos SET raw_path = local_path WHERE raw_path IS NULL");
    console.log("[migration] kolom photos.raw_path ditambahkan & di-backfill dari local_path");
  }
}

// Migrasi untuk DB yang sudah dibuat sebelum kolom border_style_key/decorations
// ada (Modul F9 — kustomisasi border & stiker). CREATE TABLE di atas sudah
// mendefinisikan kolom ini untuk database BARU, tapi database yang sudah ada
// sebelum perubahan ini butuh ALTER TABLE manual. Kedua kolom default NULL —
// sesi lama tetap valid, compositePhotostrip() cukup skip border/decoration
// kalau kosong (lihat processing/pipeline.ts).
//
// [F9 v2] Kolom ini TIDAK berubah dari v1 — cuma KAPAN diisi yang berubah:
// border_style_key tetap diisi saat POST /sessions (awal sesi), tapi
// decorations sekarang diisi belakangan lewat PATCH /sessions/:id/decorations
// (setelah foto jadi), bukan lagi bareng POST /sessions di awal. Tidak perlu
// migrasi skema baru untuk revisi ini.
function migrateAddDecorationColumns() {
  const columns = db.query("PRAGMA table_info(sessions)").all() as { name: string }[];
  const names = new Set(columns.map((c) => c.name));

  if (!names.has("border_style_key")) {
    db.run("ALTER TABLE sessions ADD COLUMN border_style_key TEXT");
    console.log("[migration] kolom sessions.border_style_key ditambahkan");
  }
  if (!names.has("decorations")) {
    db.run("ALTER TABLE sessions ADD COLUMN decorations TEXT");
    console.log("[migration] kolom sessions.decorations ditambahkan");
  }
}

// Seed 3 template MVP kalau tabel masih kosong.
// slot_layout & canvas size di bawah ini nilai placeholder — sesuaikan lagi
// saat aset frame final sudah tersedia (lihat docs/UI_DESIGN_AND_TEMPLATES.md).
function seedTemplates() {
  const count = db.query("SELECT COUNT(*) as c FROM templates").get() as { c: number };
  if (count.c > 0) return;

  const insert = db.prepare(`
    INSERT INTO templates (name, slot_count, layout_type, canvas_width, canvas_height, slot_layout, frame_asset_path)
    VALUES ($name, $slot_count, $layout_type, $canvas_width, $canvas_height, $slot_layout, $frame_asset_path)
  `);

  insert.run({
    $name: "Vertikal 3 Foto",
    $slot_count: 3,
    $layout_type: "vertical",
    $canvas_width: 600,
    $canvas_height: 1760,
    $slot_layout: JSON.stringify([
      { x: 0, y: 0, width: 600, height: 580 },
      { x: 0, y: 590, width: 600, height: 580 },
      { x: 0, y: 1180, width: 600, height: 580 },
    ]),
    $frame_asset_path: "assets/frames/vertical-3.png",
  });

  insert.run({
    $name: "Vertikal 4 Foto",
    $slot_count: 4,
    $layout_type: "vertical",
    $canvas_width: 600,
    $canvas_height: 2320,
    $slot_layout: JSON.stringify([
      { x: 0, y: 0, width: 600, height: 570 },
      { x: 0, y: 580, width: 600, height: 570 },
      { x: 0, y: 1160, width: 600, height: 570 },
      { x: 0, y: 1740, width: 600, height: 570 },
    ]),
    $frame_asset_path: "assets/frames/vertical-4.png",
  });

  insert.run({
    $name: "Grid 2x2",
    $slot_count: 4,
    $layout_type: "grid",
    $canvas_width: 1200,
    $canvas_height: 1180,
    $slot_layout: JSON.stringify([
      { x: 0, y: 0, width: 580, height: 580 },
      { x: 620, y: 0, width: 580, height: 580 },
      { x: 0, y: 600, width: 580, height: 580 },
      { x: 620, y: 600, width: 580, height: 580 },
    ]),
    $frame_asset_path: "assets/frames/grid-2x2.png",
  });
}