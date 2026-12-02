// Setup SQLite (bun:sqlite) + skema tabel
import { Database } from "bun:sqlite";

// Path bisa di-override lewat env supaya container (Docker/Railway) menaruh
// database di volume persisten, bukan di filesystem container yang hilang.
export const db = new Database(process.env.DATABASE_PATH?.trim() || "memoire.sqlite", {
  create: true,
});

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
      -- Token publik sesi: id saja tidak cukup untuk mengakses sesi
      -- (lihat utils/sessionAccess.ts).
      public_id           TEXT UNIQUE,
      -- Batas waktu token di atas (UTC). Lihat utils/sessionAccess.ts.
      access_expires_at   TEXT,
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

  // [ADMIN] Akun admin dibuat lewat DB (tanpa UI pendaftaran) — lihat
  // docs/PRD.md "Fitur Panel Admin". Seed admin default hanya kalau tabel kosong.
  db.run(`
    CREATE TABLE IF NOT EXISTS admins (
      id            INTEGER PRIMARY KEY AUTOINCREMENT,
      username      TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at    TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  // [REWRITE] Hapus tabel FRAMES
  db.run(`DROP TABLE IF EXISTS frames;`);

  // Migrasi kolom lama (jika user punya DB lawas)
  migrateRemoveBorderColumn();
  migrateAddWaMessageIdColumn();
  migrateAddTemplateIsActiveColumn();
  migrateAddSessionFilesDeletedAtColumn();
  migrateAddSessionWaSentAtColumn();
  migrateAddPhotoDeletedAtColumn();
  migrateAddSessionPublicIdColumn();
  migrateAddSessionAccessExpiresAtColumn();
  migratePhotosSlotUnique();
  ensurePerfIndexes();
  seedAdmin();
  seedSettings();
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

// [ADMIN] Kolom is_active — soft delete template (hapus = sembunyikan dari
// layar pengguna; riwayat sesi yang merujuk template tetap aman).
function migrateAddTemplateIsActiveColumn() {
  try {
    db.run(`ALTER TABLE templates ADD COLUMN is_active INTEGER NOT NULL DEFAULT 1;`);
    console.log("[migration] kolom templates.is_active ditambahkan");
  } catch {
    // Kolom sudah ada (DB yang lebih baru). Abaikan error.
  }
}

// [ADMIN] Penanda file foto sesi sudah dihapus cron harian. NULL = file masih
// ada. Baris sesi TIDAK pernah dihapus — riwayat tetap tampil di panel admin
// dengan keterangan "Foto sudah dihapus".
function migrateAddSessionFilesDeletedAtColumn() {
  try {
    db.run(`ALTER TABLE sessions ADD COLUMN files_deleted_at TEXT;`);
    console.log("[migration] kolom sessions.files_deleted_at ditambahkan");
  } catch {
    // Kolom sudah ada. Abaikan error.
  }
}

// [ADMIN] Waktu terakhir sesi terkirim ke WhatsApp (untuk riwayat admin).
function migrateAddSessionWaSentAtColumn() {
  try {
    db.run(`ALTER TABLE sessions ADD COLUMN wa_sent_at TEXT;`);
    console.log("[migration] kolom sessions.wa_sent_at ditambahkan");
  } catch {
    // Kolom sudah ada. Abaikan error.
  }
}

// [ADMIN] Penanda file foto individual sudah dihapus cron (tabel photos).
function migrateAddPhotoDeletedAtColumn() {
  try {
    db.run(`ALTER TABLE photos ADD COLUMN deleted_at TEXT;`);
    console.log("[migration] kolom photos.deleted_at ditambahkan");
  } catch {
    // Kolom sudah ada. Abaikan error.
  }
}

// [SECURITY] Kolom sessions.public_id — token per sesi pengunjung. Sesi lama
// (dibuat sebelum kolom ini ada) langsung diberi token baru di sini.
function migrateAddSessionPublicIdColumn() {
  try {
    db.run(`ALTER TABLE sessions ADD COLUMN public_id TEXT;`);
    console.log("[migration] kolom sessions.public_id ditambahkan");
  } catch {
    // Kolom sudah ada (DB baru). Abaikan error.
  }

  const rows = db
    .query("SELECT id FROM sessions WHERE public_id IS NULL OR public_id = ''")
    .all() as { id: number }[];
  if (rows.length > 0) {
    const update = db.prepare("UPDATE sessions SET public_id = ? WHERE id = ?");
    for (const row of rows) update.run(crypto.randomUUID(), row.id);
    console.log(`[migration] public_id dibuat untuk ${rows.length} sesi lama`);
  }

  db.run(`CREATE UNIQUE INDEX IF NOT EXISTS ux_sessions_public_id ON sessions(public_id)`);
}

// [SECURITY] Masa berlaku token sesi pengunjung. Sesi lama (sebelum kolom ini
// ada) diberi masa berlaku baru supaya token yang sudah beredar tetap jalan
// sementara, lalu mati sendiri.
function migrateAddSessionAccessExpiresAtColumn() {
  try {
    db.run(`ALTER TABLE sessions ADD COLUMN access_expires_at TEXT;`);
    console.log("[migration] kolom sessions.access_expires_at ditambahkan");
  } catch {
    // Kolom sudah ada (DB baru). Abaikan error.
  }

  db.run(
    `UPDATE sessions SET access_expires_at = datetime('now', '+120 minutes')
      WHERE access_expires_at IS NULL`
  );
}

// [CONCURRENCY] Satu sesi tidak boleh punya dua foto di slot_index yang sama.
// Index unik ini jaring pengaman terakhir kalau penentuan slot (claimNextSlot)
// entah bagaimana lolos dua kali. Duplikat lama dirapikan dulu: foto dengan id
// terbesar dipindah ke slot kosong berikutnya — tidak ada data yang dibuang.
function migratePhotosSlotUnique() {
  const duplicates = db
    .query(
      `SELECT session_id, slot_index, COUNT(*) AS c
         FROM photos GROUP BY session_id, slot_index HAVING c > 1`
    )
    .all() as { session_id: number; slot_index: number; c: number }[];

  if (duplicates.length > 0) {
    const maxSlot = db.prepare(
      "SELECT COALESCE(MAX(slot_index), -1) AS m FROM photos WHERE session_id = ?"
    );
    const listIds = db.prepare(
      "SELECT id FROM photos WHERE session_id = ? AND slot_index = ? ORDER BY id ASC"
    );
    const move = db.prepare("UPDATE photos SET slot_index = ? WHERE id = ?");

    for (const dup of duplicates) {
      let next = (maxSlot.get(dup.session_id) as { m: number }).m + 1;
      const ids = listIds.all(dup.session_id, dup.slot_index) as { id: number }[];
      for (const row of ids.slice(1)) {
        move.run(next, row.id);
        next += 1;
      }
    }
    console.log(`[migration] slot ganda dirapikan di ${duplicates.length} sesi`);
  }

  try {
    db.run(`CREATE UNIQUE INDEX IF NOT EXISTS ux_photos_slot ON photos(session_id, slot_index)`);
  } catch (err) {
    console.warn("[migration] gagal membuat index unik slot foto:", err);
  }
}

// [PERF] Index untuk query panel admin: riwayat sesi diurutkan `created_at
// DESC` dan lookup foto per sesi. Tanpa ini, tabel 50.000 baris membuat tiap
// halaman riwayat melanggar NFR-05 (waktu respons).
function ensurePerfIndexes() {
  db.run(`CREATE INDEX IF NOT EXISTS ix_sessions_created_at ON sessions(created_at DESC)`);
  db.run(`CREATE INDEX IF NOT EXISTS ix_photos_session ON photos(session_id)`);
}

// [ADMIN] Akun admin default hanya dibuat kalau tabel `admins` kosong.
// Di produksi TIDAK PERNAH memakai password bawaan: ADMIN_PASSWORD wajib
// di-set (min. 12 karakter, bukan "admin123"). Di dev tetap admin/admin123
// supaya cepat dicoba. Hash bcrypt+salt via Bun.password.
function seedAdmin() {
  const count = db.query("SELECT COUNT(*) as c FROM admins").get() as { c: number };
  if (count.c > 0) return;

  const isProduction = process.env.NODE_ENV === "production";
  const envPassword = process.env.ADMIN_PASSWORD?.trim();
  const username = process.env.ADMIN_USERNAME?.trim() || "admin";

  if (isProduction && (!envPassword || envPassword.length < 12 || envPassword === "admin123")) {
    console.error(
      "[admin] akun default DIBATALKAN: set ADMIN_PASSWORD (min. 12 karakter, bukan 'admin123') lalu jalankan ulang server."
    );
    return;
  }

  const password = envPassword || "admin123";
  const passwordHash = Bun.password.hashSync(password);
  db.prepare("INSERT INTO admins (username, password_hash) VALUES ($username, $password_hash)").run({
    $username: username,
    $password_hash: passwordHash,
  });
  console.log(
    isProduction
      ? `[admin] akun admin "${username}" dibuat dari ADMIN_PASSWORD`
      : `[admin] akun default dibuat: ${username} / admin123 (segera ganti password)`
  );
}

// [ADMIN] Nilai awal pengaturan: caption WA & masa simpan file foto (hari).
function seedSettings() {
  const defaults: Array<[string, string]> = [
    ["wa_caption", "Hai, ini hasil photonya. Terima kasih sudah mencoba!"],
    ["session_retention_days", "14"],
  ];
  const insert = db.prepare(
    "INSERT OR IGNORE INTO settings (key, value) VALUES ($key, $value)"
  );
  for (const [key, value] of defaults) {
    insert.run({ $key: key, $value: value });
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

  // Template 3: 2x2 (Perunggu)
  insert.run({
    $name: "Perunggu (2x2)",
    $slug: "perunggu-2x2",
    $slot_count: 4,
    $layout_type: "grid",
    $canvas_width: 1200,
    $canvas_height: 1800,
    $slot_layout: JSON.stringify([
      { x: 0, y: 165, width: 570, height: 570 },
      { x: 605, y: 165, width: 570, height: 570 },
      { x: 0, y: 790, width: 570, height: 570 },
      { x: 605, y: 790, width: 570, height: 570 },
    ]),
    $frame_asset_path: "assets/frames/perunggu-2x2.png",
  });

  // --- TEMPLATE 4 (BARU): so-7 (Aesthetic Music 3 Slot) - PNG 1200 x 1800 ---
  insert.run({
    $name: "Aesthetic Music (3 Slot)",
    $slug: "so-7",
    $slot_count: 3,
    $layout_type: "mixed",
    $canvas_width: 1200,
    $canvas_height: 1800,
    $slot_layout: JSON.stringify([
      // Slot 1: Kotak besar di tengah atas (Tegak lurus / 0 derajat)
      // PERKECIL width menjadi 600, dan TURUNKAN y menjadi 1000
      { x: 150, y: 670, width: 870, height: 600, rotation: 0 },
      
      // Slot 2: Polaroid kiri bawah (Miring 15 derajat searah jarum jam)
      { x: -50, y: 1100, width: 380, height: 460, rotation: 24 },
      
      // Slot 3: Polaroid kanan bawah (Miring -15 derajat berlawanan arah jarum jam)
      { x: 735, y: 1000, width: 420, height: 480, rotation: -33 },
    ]),
    $frame_asset_path: "assets/frames/so7-1x3.png",
  });

  // capturing-moment-1x4 (Tegak lurus, margin 100px)
  insert.run({
    $name: "Capturing Moment (1x4)",
    $slug: "capturing-moment-1x4",
    $slot_count: 4,
    $layout_type: "vertical",
    $canvas_width: 1200,
    $canvas_height: 1800,
    $slot_layout: JSON.stringify([
      { x: 200, y: 170, width: 500, height: 365, rotation: 0 },
      { x: 200, y: 540, width: 500, height: 365, rotation: 0 },
      { x: 200, y: 910, width: 500, height: 365, rotation: 0 },
      { x: 200, y: 1290, width: 500, height: 365, rotation: 0 },
    ]),
    $frame_asset_path: "assets/frames/capturing-moment-1x4.png",
  });

  // family-strip-1x4 (Tegak lurus, margin 220px kiri/kanan)
  insert.run({
    $name: "Family Strip (1x4)",
    $slug: "family-strip-1x4",
    $slot_count: 4,
    $layout_type: "vertical",
    $canvas_width: 1200,
    $canvas_height: 1800,
    $slot_layout: JSON.stringify([
      { x: 350, y: 75, width: 500, height: 375, rotation: 0 },
      { x: 350, y: 470, width: 500, height: 375, rotation: 0 },
      { x: 350, y: 860, width: 500, height: 375, rotation: 0 },
      { x: 350, y: 1250, width: 500, height: 375, rotation: 0 },
    ]),
    $frame_asset_path: "assets/frames/family-strip-1x4.png",
  });

  // classic-strip-1x3 (Satu slot atas, dua slot bawah, banyak margin atas)
  insert.run({
    $name: "Classic Strip (1x3)",
    $slug: "classic-strip-1x3",
    $slot_count: 3,
    $layout_type: "mixed",
    $canvas_width: 1200,
    $canvas_height: 1800,
    $slot_layout: JSON.stringify([
      { x: 450, y: 160, width: 750, height: 620, rotation: 0 },
      { x: -125, y: 570, width: 690, height: 620, rotation: -22 },
      { x: 400, y: 1157, width: 750, height: 610, rotation: 0 },
    ]),
    $frame_asset_path: "assets/frames/classic-strip-1x3.png",
  });

  // first-moment-1x3 (Scalloped edges, posisi center)
  insert.run({
    $name: "First Moment (1x3)",
    $slug: "first-moment-1x3",
    $slot_count: 3,
    $layout_type: "vertical",
    $canvas_width: 1200,
    $canvas_height: 1800,
    $slot_layout: JSON.stringify([
      { x: 315, y: 280, width: 550, height: 450, rotation: 0 },
      { x: 315, y: 740, width: 550, height: 450, rotation: 0 },
      { x: 315, y: 1190, width: 550, height: 450, rotation: 0 },
    ]),
    $frame_asset_path: "assets/frames/first-moment-1x3.png",
  });

  // moment-together-2x3 (2 kolom x 3 baris)
  insert.run({
    $name: "Moment Together (2x3)",
    $slug: "moment-together-2x3",
    $slot_count: 6,
    $layout_type: "grid",
    $canvas_width: 1200,
    $canvas_height: 1800,
    $slot_layout: JSON.stringify([
      { x: 70, y: 250, width: 500, height: 350, rotation: 0 },
      { x: 630, y: 250, width: 500, height: 350, rotation: 0 },
      { x: 70, y: 620, width: 500, height: 350, rotation: 0 },
      { x: 630, y: 620, width: 500, height: 350, rotation: 0 },
      { x: 70, y: 990, width: 500, height: 350, rotation: 0 },
      { x: 630, y: 990, width: 500, height: 350, rotation: 0 },
    ]),
    $frame_asset_path: "assets/frames/moment-together-2x3.png",
  });

  // about-you-2x2 (2x2, dengan teks atas)
  insert.run({
    $name: "About You (2x2)",
    $slug: "about-you-2x2",
    $slot_count: 4,
    $layout_type: "grid",
    $canvas_width: 1200,
    $canvas_height: 1800,
    $slot_layout: JSON.stringify([
      { x: 70, y: 500, width: 480, height: 450, rotation: 0 },
      { x: 650, y: 500, width: 480, height: 450, rotation: 0 },
      { x: 70, y: 1060, width: 480, height: 450, rotation: 0 },
      { x: 650, y: 1060, width: 480, height: 450, rotation: 0 },
    ]),
    $frame_asset_path: "assets/frames/about-you-2x2.png",
  });

  // own-muse-2x3 (2 kolom x 3 baris, rotasi -10 di kanan)
  insert.run({
    $name: "Own Muse (2x3)",
    $slug: "own-muse-2x3",
    $slot_count: 6,
    $layout_type: "grid",
    $canvas_width: 1200,
    $canvas_height: 1800,
    $slot_layout: JSON.stringify([
      { x: 70, y: 250, width: 480, height: 350, rotation: 0 },
      { x: 620, y: 250, width: 480, height: 350, rotation: -5 },
      { x: 70, y: 620, width: 480, height: 350, rotation: 0 },
      { x: 620, y: 620, width: 480, height: 350, rotation: -5 },
      { x: 70, y: 990, width: 480, height: 350, rotation: 0 },
      { x: 620, y: 990, width: 480, height: 350, rotation: -5 },
    ]),
    $frame_asset_path: "assets/frames/own-muse-2x3.png",
  });

  // reality-club-2x3 (2 kolom x 3 baris, garis tengah)
  insert.run({
    $name: "Reality Club (2x3)",
    $slug: "reality-club-2x3",
    $slot_count: 6,
    $layout_type: "grid",
    $canvas_width: 1200,
    $canvas_height: 1800,
    $slot_layout: JSON.stringify([
      { x: 70, y: 250, width: 480, height: 350, rotation: 0 },
      { x: 650, y: 250, width: 480, height: 350, rotation: 0 },
      { x: 70, y: 620, width: 480, height: 350, rotation: 0 },
      { x: 650, y: 620, width: 480, height: 350, rotation: 0 },
      { x: 70, y: 990, width: 480, height: 350, rotation: 0 },
      { x: 650, y: 990, width: 480, height: 350, rotation: 0 },
    ]),
    $frame_asset_path: "assets/frames/reality-club-2x3.png",
  });

  // special-memoire-1x3 (Lurus, margin 180px)
  insert.run({
    $name: "Special Memoire (1x3)",
    $slug: "special-memoire-1x3",
    $slot_count: 3,
    $layout_type: "vertical",
    $canvas_width: 1200,
    $canvas_height: 1800,
    $slot_layout: JSON.stringify([
      { x: 315, y: 120, width: 550, height: 490, rotation: 0 },
      { x: 315, y: 620, width: 550, height: 490, rotation: 0 },
      { x: 315, y: 1115, width: 550, height: 490, rotation: 0 },
    ]),
    $frame_asset_path: "assets/frames/special-memoire-1x3.png",
  });

  // swag-2x3 (2 kolom x 3 baris)
  insert.run({
    $name: "Swag (2x3)",
    $slug: "swag-2x3",
    $slot_count: 6,
    $layout_type: "grid",
    $canvas_width: 1200,
    $canvas_height: 1800,
    $slot_layout: JSON.stringify([
      { x: 70, y: 250, width: 480, height: 350, rotation: 0 },
      { x: 650, y: 250, width: 480, height: 350, rotation: 0 },
      { x: 70, y: 620, width: 480, height: 350, rotation: 0 },
      { x: 650, y: 620, width: 480, height: 350, rotation: 0 },
      { x: 70, y: 990, width: 480, height: 350, rotation: 0 },
      { x: 650, y: 990, width: 480, height: 350, rotation: 0 },
    ]),
    $frame_asset_path: "assets/frames/swag-2x3.png",
  });
}