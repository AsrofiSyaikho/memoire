# Arsitektur — Memoire

## Stack

| Layer | Teknologi | Catatan |
|---|---|---|
| Runtime backend | Bun | `bun:sqlite` built-in, native WebSocket |
| Framework | Elysia | Semua API di bawah `/api`; server juga menyajikan build client (`dist/`) di origin & port yang sama — tanpa CORS |
| Database | SQLite (`memoire.sqlite`) | Single-file, zero-config |
| Image processing | sharp | Resize slot (`fit: cover`), composite frame PNG & decorations |
| WhatsApp | `baileys` 7 | Terbukti kompatibel dengan runtime Bun; kredensial persist di `storage/wa-auth/` (ikut `LOCAL_STORAGE_PATH` → `/data/storage/wa-auth` di Docker) |
| Panel Admin | React (halaman `/admin/*`) + auth cookie httpOnly | Login username+password (bcrypt via `Bun.password`); token sesi di memory backend; akun dibuat lewat DB (tabel `admins`) |
| Riwayat sesi admin | `routes/admin.ts` | `GET /admin/sessions?limit=&offset=` (default 25, maks 100) + index `sessions(created_at)` — dijaga di bawah NFR-05 |
| Job harian | `service/cleanupService.ts` | Hapus file foto sesi kedaluwarsa; baris DB tetap ada; cek tiap 1 jam, eksekusi maks 1×/hari kalender |
| Cloud storage | `googleapis` | OAuth2 Drive — backend aktif, UI disembunyikan |
| Frontend | React 19 + Vite | CSS Modules co-located, react-router v7 |
| Font | Baloo 2 + Inter | Self-hosted via `@fontsource-variable/*` (diimpor di `main.tsx`) |

## Diagram

```
Browser (React + Vite)
  ├─ Kamera (webcam / DSLR-via-capture-card / OBS Virtual Cam)
  │    → getUserMedia, live preview & capture sepenuhnya di browser
  ├─ Galeri → upload file
  └─ Kirim hasil ke backend
        │
        ▼
Server Bun (port 3000) — API /api + menyajikan build client (dist/)
  ├─ processing/pipeline.ts → sharp: resize slot + frame PNG + decorations
  ├─ SQLite (memoire.sqlite) → metadata template/sesi/foto
  ├─ service/whatsappService.ts → Baileys: QR linking, kirim gambar
  └─ storage/drive.ts → Google Drive (tidak dipakai UI saat ini)
```

## Target: hosting di server (visi, BELUM diimplementasi)

> Niat pemilik produk: Memoire di-host di server, pelanggan mengakses via browser tanpa akun. Di bawah ini implikasi teknis yang harus dipenuhi agar repo siap di-host — dipisah dari arsitektur yang sudah berjalan di atas.

- **Deployment:** satu proses Bun yang menyajikan build client (`dist/`) + API `/api` di belakang HTTPS + domain (reverse proxy cukup meneruskan ke port 3000). Image produksi sudah disediakan: `Dockerfile` (build multi-stage, `bun install --frozen-lockfile`, port dari env `PORT`) + `.dockerignore`; semua state runtime (`memoire.sqlite`, foto, `storage/wa-auth`) diarahkan ke volume `/data` lewat `DATABASE_PATH` dan `LOCAL_STORAGE_PATH`. Tidak ada CORS karena UI & API satu origin; `VITE_API_BASE_URL` hanya perlu diisi kalau client sengaja dipisah. `bun:sqlite` masih memadai untuk skala mono-instance (WAL mode disarankan).
- **Isolasi sesi pelanggan (perubahan terbesar):** saat ini alur mengandalkan satu sesi aktif per mesin; targetnya API session (POST /sessions, capture, composite, download, send-whatsapp) wajib dipindah ke **sesi per token/tautan** — membuat sesi menghasilkan URL tamu yang di-share ke pelanggan, dan semua endpoint sesi memvalidasi kepemilikan token agar sesi antar pelanggan tidak saling terlihat.
- **Nomor WA tujuan per sesi:** `startWhatsAppService()` tetap satu akun pengirim per instalasi (kredensial `storage/wa-auth/`). Nomor tujuan dikirim pelanggan pada `POST /sessions/:id/send-whatsapp` untuk sesi itu — tidak ada akun WA per tenant dan tidak ada nomor yang disimpan sebagai data tenant.
- **Storage & cron:** foto tetap di disk server dengan masa simpan (default 14 hari) + cron harian pertah hi handbook; pertimbangkan volume/backup terpisah untuk foto pelanggan.
- **Panel Admin** menjadi operasi remote — tidak ada perubahan auth (cookie httpOnly token-sesi di memory backend cukup, sudah per-host).

## Struktur folder (aktual)

```
memoire-photobooth/
├─ src/
│  ├─ server/                     # Bun + Elysia: API /api, WhatsApp, cron, penyaji dist/
│  │  ├─ index.ts                 # entry: wiring routes + start WA/cron + static & SPA
│  │  ├─ camera/webcam.ts         # handleWebcamFrame (base64 dari browser)
│  │  ├─ service/whatsappService.ts  # singleton Baileys: QR, reconnect, sendImage
│  │  ├─ processing/pipeline.ts   # applyFilter + compositePhotostrip
│  │  ├─ decorations/render.ts    # rasterize stiker/emoji (sharp) dari katalog shared
│  │  ├─ routes/                  # templates, sessions, capture, photos, frames, whatsapp, oauth, admin
│  │  ├─ storage/                 # db.ts (schema+seed+migrasi), drive.ts
│  │  └─ utils/sessionSlots.ts    # resolveNextSlot (dipakai jalur upload & webcam)
│  ├─ client/                     # React + Vite
│  │  ├─ api/                     # client.ts (fetch wrapper) + types.ts
│  │  ├─ context/SessionContext.tsx
│  │  ├─ components/              # SourceSelectModal, CameraSourceCard, DecorationEditor,
│  │  │                           # CountdownOverlay, UploadStatusBadge, WhatsappSendModal, AmbientShapes
│  │  ├─ pages/                   # Home, TemplateSelect, LivePreview, Countdown, Review,
│  │  │                           # Decorate, Done, WhatsappSetup, admin/*
│  │  └─ theme/tokens.ts          # palet & tipografi (sinkron dgn index.css)
│  └─ shared/decorations/catalog.ts  # katalog stiker/emoji — dipakai server & client
├─ assets/frames/                 # PNG frame template (full canvas)
├─ public/                        # aset statis client (favicon, icons.svg)
├─ scripts/dev.ts                 # `bun run dev`: server watch + Vite bersamaan
├─ storage/                       # [ignored] foto lokal + wa-auth kredensial
├─ memoire.sqlite                 # [ignored] database runtime
├─ index.html · vite.config.ts · tsconfig*.json · package.json · bun.lock
└─ docs/
```

> **Katalog dekorasi satu sumber**: `src/shared/decorations/catalog.ts` dipakai server (render final via sharp) dan client (preview + editor), jadi hasil akhir dan preview otomatis identik — tidak ada lagi salinan manual.

## Database (SQLite)

- **`admins`** — id, username (unique), password_hash, created_at. Dibuat lewat DB (insert manual / seed), tanpa UI pembuatan akun.
- **`templates`** — id, name, slug (unique), slot_count, layout_type (`vertical`|`grid`), canvas_width, canvas_height, slot_layout (JSON `[{x,y,width,height},…]`), frame_asset_path, `is_active` (soft delete; default 1), is_custom, created_at. Di-seed di `seedTemplates()` (`storage/db.ts`).
- **`sessions`** — id, created_at, source, template_id (FK), status (`in_progress`|`completed`), final_local_path, final_drive_file_id (tidak dipakai UI), upload_status (`pending`/`success`/`failed` — direuse untuk status kirim WA), wa_message_id, decorations (JSON, nullable), **`files_deleted_at`** (penanda cron; NULL = file masih ada), **`access_expires_at`** (batas berlaku token sesi pengunjung).
- **`photos`** — id, session_id (FK), slot_index, raw_path (asli, tak pernah ditimpa), local_path (versi aktif hasil filter), drive_file_id, filter_used, created_at.
- **`settings`** — key-value: refresh token Drive, **`wa_caption`** (caption kirim WA, awal: "Hai, ini hasil photonya. Terima kasih sudah mencoba!"), **`session_retention_days`** (masa simpan file foto, default 14).

Migrasi kolom memakai pola try/catch `ALTER TABLE` di `initSchema()`.

## Endpoint API

> Semua endpoint di bawah ini berawalan `/api` — contoh: `GET /api/templates`, `POST /api/sessions`, dan admin: `/api/admin/*`. Prefix ini memisahkan API dari rute halaman React Router (`/admin/templates`, `/whatsapp`, `/review`, ...) karena UI disajikan dari origin yang sama.

| Method | Path | Fungsi |
|---|---|---|
| GET | `/templates` | Daftar template |
| GET | `/frames` | Daftar frame (query `slot_count` opsional) |
| POST | `/sessions` | Buat sesi (`{ source, template_id }`) |
| GET | `/sessions` | Riwayat sesi |
| GET | `/sessions/:id/progress` | `slot_filled`, `slot_total`, `ready_to_composite` |
| POST | `/capture/upload` | Upload file galeri (validasi tipe & maks 15MB) |
| POST | `/capture/webcam` | Frame base64 dari browser (`{ session_id, image_base64 }`) |
| POST | `/photos/:id/process` | Apply filter (`pop`/`pastel`/`bold`/`klasik`) |
| POST | `/sessions/:id/composite` | Composite photostrip final (idempotent) |
| PATCH | `/sessions/:id/decorations` | Simpan stiker/emoji + composite ulang |
| GET | `/sessions/:id/download` | Serve file final (`Content-Disposition: inline` — dipakai `<img>` & fetch-download) |
| POST | `/sessions/:id/send-whatsapp` | Kirim final ke nomor tujuan (`{ phone }`) via Baileys |
| GET | `/whatsapp/status` | Status koneksi WA (`connected`, `phone`, `qrDataUrl`) |
| GET | `/whatsapp/qr` | QR data-url halaman setup (409 kalau sudah connected) |
| POST | `/whatsapp/logout` | Putuskan sesi + hapus kredensial |
| GET | `/oauth2/authorize·callback·status`, POST `/sessions/:id/upload-drive` | Google Drive — backend aktif, UI disembunyikan |

`slot_index` diklaim atomik oleh backend di dalam satu transaksi (`utils/sessionSlots.ts` → `claimNextSlot`), dijaga `UNIQUE INDEX photos(session_id, slot_index)`; sesi penuh/`completed` menolak capture baru.

**Token sesi.** `POST /sessions` membalas `{ id, token }` (`sessions.public_id`, UUID). Semua endpoint `:id` mewajibkan token itu: header `x-session-token` untuk request fetch biasa, atau query `?token=` untuk `/sessions/:id/download` (URL-nya dipakai sebagai `<img src>`, yang tidak bisa mengirim header). Tanpa token / token salah → 404 — sengaja tidak dibedakan dari "sesi tidak ada" supaya id berurutan tidak bisa dipakai menebak sesi orang lain. Token **tidak berlaku selamanya**: masa berlakunya ada di `sessions.access_expires_at` — 2 jam sejak sesi dibuat (selama pengunjung mengambil foto), lalu diperbarui menjadi 60 menit saat composite menandai sesi `completed` (masa tenggang melihat/mengunduh hasil). Lewat dari itu token mati dan endpoint sesi menjawab 404 "Sesi sudah berakhir". Sesi admin terpisah: cookie `memoire_admin_session` berlaku 24 jam. `GET /sessions` (riwayat seluruh sesi) hanya untuk admin: 401 tanpa cookie `memoire_admin_session`. Composite dan `PATCH decorations` dijalankan lewat lock per sesi (`utils/sessionLock.ts`), jadi dua request untuk sesi yang sama mengantre, tidak menghasilkan dua file final yang saling menimpa.

### Endpoint Admin (`/api/admin/*`, semua butuh autentikasi kecuali login)

| Method | Path | Fungsi |
|---|---|---|
| POST | `/admin/login` | Verifikasi username+password (bcrypt), mulai sesi via cookie httpOnly |
| POST | `/admin/logout` | Akhiri sesi login + hapus cookie |
| GET | `/admin/templates` | Daftar semua template (termasuk nonaktif) |
| POST | `/admin/templates` | Tambah template (nama, slug, layout, slot, PNG, koordinat slot) |
| PUT | `/admin/templates/:id` | Ubah template |
| PATCH | `/admin/templates/:id/status` | Toggle `is_active` (soft delete) |
| GET | `/admin/sessions` | Riwayat sesi (read-only, urut terbaru) |
| GET | `/admin/sessions/:id/download` | Unduh ulang file final sesi |
| GET | `/admin/settings` | Baca caption WA & masa simpan |
| PUT | `/admin/settings` | Simpan caption WA &/atau masa simpan |

Validasi tambah/ubah template: PNG valid & tidak rusak (dicek via `sharp` metadata), slug unik, kombinasi layout+slot didukung (1×3 = 3 slot, 1×4 vertikal = 4 slot, 2×2 grid = 4 slot), jumlah koordinat = jumlah slot, tiap slot di dalam canvas & berukuran > 0. Tambah/ubah template memakai `multipart/form-data` (field PNG `file` + field form); `slot_layout` dikirim sebagai string JSON — Elysia otomatis meng-parse nilai multipart berawalan `[`, jadi backend menerima keduanya. Canvas w×h selalu mengikuti dimensi PNG yang diunggah.

> **Catatan admin routes**: semua route di bawah `/admin/login` dibungkus `.guard()` bawaan Elysia yang memverifikasi cookie `memoire_admin_session` per-request (401 kalau tidak valid). Tabel `admins` di-seed sekali saat boot pertama kalau masih kosong: di dev `admin`/`admin123`, akun awal `admin`/`12345678` di dev maupun produksi (bisa diganti lewat `ADMIN_USERNAME`/`ADMIN_PASSWORD`, min. 8 karakter; `admin/admin123` ditolak login).

### Cron pembersihan file (job harian, `service/cleanupService.ts`)

1. Loop cek tiap 1 jam; eksekusi maks 1× per tanggal kalender (variable `lastRunDate`).
2. Baca `session_retention_days` dari `settings` (default 14).
3. Cari sesi lebih tua dari N hari dengan `files_deleted_at IS NULL`.
4. Per sesi: hapus file foto (raw, lokal, final) → set `files_deleted_at` + kosongkan `final_local_path`; baris `photos` di-update (`raw_path`/`local_path` = NULL, `deleted_at` terisi).
5. Gagal hapus satu sesi → catat error, lanjut ke sesi berikutnya (job tidak berhenti; dicoba lagi eksekusi berikutnya).
6. Baris database **tidak pernah dihapus** — riwayat tetap; UI admin menampilkan "Foto sudah dihapus" untuk `files_deleted_at` terisi.

## Pipeline composite (`compositePhotostrip`)

1. Validasi sesi & jumlah foto sesuai `slot_layout`.
2. Tiap foto di-resize (`fit: cover`) ke rect slot dari `slot_layout`.
3. Semua foto ditempel ke canvas sesuai posisi `x,y`.
4. **Frame PNG full-canvas ditempel DI ATAS foto** (`frame_asset_path`) — area foto pada PNG harus transparan.
5. Layer decorations (stiker/emoji) paling atas.
6. Simpan ke `storage/local/final/`, set `status='completed'`. Endpoint idempotent dan dijalankan lewat lock per sesi; `PATCH decorations` memicu composite ulang dari `photos.local_path` (filter diproses dari `raw_path`, jadi ganti filter tidak degradasi kualitas).

## WhatsApp service (`service/whatsappService.ts`)

- `startWhatsAppService()` dipanggil saat boot; kredensial persist di `storage/wa-auth/` (di Docker: `/data/storage/wa-auth`, ikut volume) → linked sekali, boot berikutnya auto-reconnect.
- Event `connection.update`: QR → PNG data-url (quiet zone 4 modul, background putih); `open` → simpan nomor; `close` → auto-reconnect 4s, kecuali `loggedOut` → hapus kredensial lama → konek ulang (QR baru otomatis terbit).
- `sendImage(phone, filePath)`: normalisasi `08xx/+62xx/8xx → 62xx` → `sendMessage(jid, { image: Buffer, caption })`. Caption dibaca dari `settings.wa_caption` (awal: "Hai, ini hasil photonya. Terima kasih sudah mencoba!" — diubah dari panel admin).
- `logoutWhatsapp()`: logout + hapus folder kredensial, lalu langsung membuat socket baru supaya QR baru terbit untuk scan berikutnya. Dipanggil otomatis saat pengguna menekan **"Selesai"** di `/review` (tautan WA bersifat per sesi) maupun manual dari `POST /whatsapp/logout`.

## Menambah template (sisa pekerjaan)

> Setelah Panel Admin jadi, langkah di bawah ini bisa dilakukan lewat form admin (unggah PNG + isi koordinat slot) tanpa menyentuh kode. Panduan manual tetap dipertahankan.

Template = 1 baris di tabel `templates` + 1 PNG frame. Composite menempel **foto dulu, frame PNG di atasnya** — jadi area foto pada PNG harus **transparan**, dan `slot_layout` harus pas dengan area transparan itu.

1. Siapkan PNG full-canvas (contoh ukuran existing: 591×1772, 600×1760, 1200×1800) dengan lubang foto transparan. Simpan di `assets/frames/`.
2. Tambahkan insert di `seedTemplates()` (`src/server/storage/db.ts`):
   - `canvas_width`/`canvas_height` **harus sama dengan dimensi PNG**.
   - `slot_layout`: JSON array `[{ x, y, width, height }, …]` dalam piksel — koordinat area transparan tiap foto (relatif kiri-atas canvas).
   - `slot_count` = jumlah elemen; `layout_type` = `vertical` (strip) atau `grid`.
   - `frame_asset_path`: path relatif, mis. `assets/frames/nama-template.png`.
   - `slug` unik, `name` bebas (tampil di UI).
3. Hapus `memoire.sqlite` (seed ulang) atau INSERT manual, lalu restart server.
4. Tab di frontend memfilter: **1×3** → `slot_count === 3`; **1×4** → `slot_count === 4 && layout_type === 'vertical'`; **2×2** → `slot_count === 4 && layout_type === 'grid'`. Template baru harus masuk salah satu filter (atau sesuaikan `LAYOUT_OPTIONS`/filter di `TemplateSelectPage.tsx`).
5. Tips penyelarasan: buka PNG di editor (Figma/Photoshop), baca posisi bounding-box tiap lubang transparan, masukkan sebagai `x,y,width,height`. Verifikasi dengan capture 1 sesi lalu cek hasil composite di `/review`.

## Checklist setup

- `bun install` lalu `bun run dev` (server :3000 + Vite :5173), atau `bun run build` + `bun run start` untuk satu port :3000.
- WhatsApp: buka `/whatsapp`, scan QR sekali.
- Admin: buat akun lewat DB (insert ke tabel `admins`), lalu login di `/admin/login`.
- (Opsional, jika Drive diaktifkan lagi) kredensial OAuth2 Google Cloud Console.
