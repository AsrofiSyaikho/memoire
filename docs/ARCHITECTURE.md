# Architecture — Memoire

## Ringkasan stack

| Layer | Pilihan | Alasan |
|---|---|---|
| Runtime | Bun | Cepat, native WebSocket, `bun:sqlite` built-in |
| Backend framework | Elysia | Native untuk Bun, type-safe, dukungan WebSocket bawaan |
| Database | SQLite (`bun:sqlite`) | Single-file, zero-config, cocok untuk software single-user lokal |
| Sumber DSLR | **HDMI capture card (UVC)** | Kamera → HDMI → capture card USB → dikenali OS sebagai video device biasa, diakses `getUserMedia` di browser. Tidak butuh software bridge tambahan (lihat "Riwayat keputusan" di bawah). |
| Image processing | sharp | Compositing frame/overlay, filter |
| Cloud storage | Google Drive API (`googleapis`) | Upload personal via OAuth2 akun pribadi |
| Frontend | React + Vite | Cukup untuk kebutuhan single-user, ekosistem luas |
| Routing (frontend) | `react-router-dom` v7 | Routing multi-halaman sesuai urutan layar di `FLOW.md` |
| CORS (backend) | `@elysiajs/cors` | Vite dev server jalan di origin beda dari backend Elysia (default `5173` vs `3000`) — tanpa ini browser block semua request frontend |
| UI theme | Memphis / Retro Pop | Lihat `UI_DESIGN_AND_TEMPLATES.md` |

## Riwayat keputusan: digiCamControl → HDMI capture card

Rencana awal (Modul 6 & 7 versi lama) memakai **digiCamControl** — aplikasi Windows terpisah dengan webserver lokal — untuk kontrol DSLR (trigger capture + live view lewat polling/WebSocket). Kode untuk pendekatan ini (`camera/digicam.ts`, `ws/liveview.ts`) sempat ditulis tapi **digantikan sepenuhnya** oleh pendekatan HDMI capture card, karena:

- Software ini tidak butuh kontrol kamera jarak jauh (ISO/aperture/shutter) — cuma butuh gambar.
- Capture card jauh lebih sederhana: tidak ada software tambahan yang harus jalan, tidak ada port/webserver yang perlu dikonfigurasi, tidak terbatas ke daftar kamera yang didukung digiCamControl.
- Dengan capture card, kamera DSLR **secara teknis identik dengan webcam** dari sudut pandang kode — sama-sama video input device yang diakses `getUserMedia` di browser.

**Dampak ke kode**: `camera/digicam.ts` dan `ws/liveview.ts` sudah dihapus dari codebase. Endpoint `POST /capture/dslr` dan `WS /ws/liveview` juga sudah dikonsolidasi/dihapus — DSLR sekarang sepenuhnya lewat `POST /capture/webcam` yang sama dengan webcam bawaan (lihat tabel endpoint di bawah). Detail histori & status per modul ada di `checkpoint.md`.

## Diagram tingkat tinggi

```
Browser (React + Vite)
  ├─ Kamera (webcam bawaan ATAU DSLR via HDMI capture card)
  │    → getUserMedia, device dipilih user dari daftar video input browser
  │    → live preview & capture sepenuhnya di browser, tidak lewat backend
  └─ Upload file      → HTTP POST ke Elysia backend
        │
        ▼
Elysia backend (Bun)
  ├─ Image processing  → sharp (frame, filter, compositing)
  ├─ SQLite            → metadata sesi, riwayat foto
  └─ Google Drive uploader → googleapis (OAuth2, refresh token tersimpan lokal)
```

> **CORS**: backend memasang `@elysiajs/cors` di `index.ts`, origin diizinkan diambil dari env `FRONTEND_ORIGIN` (default `http://localhost:5173`, sesuaikan kalau port Vite lokal beda).

## Komponen backend

### 1. Kamera (webcam & DSLR-via-capture-card) & upload
- Live preview & capture untuk **kedua sumber kamera** (DSLR maupun webcam) ditangani sepenuhnya di frontend (`getUserMedia`), tidak lewat backend kecuali saat submit hasil capture untuk diproses.
- Beda antara "DSLR" dan "Webcam" di UI murni soal UX: kartu "DSLR" menampilkan instruksi setup (pastikan capture card & kabel HDMI tersambung, kamera dalam mode clean HDMI output, dummy battery terpasang untuk sesi panjang) sebelum user memilih device video yang sesuai dari daftar kamera yang terdeteksi browser. Kartu "Webcam" langsung ke device default/pilihan device bawaan.
- Frame hasil capture (dari kedua sumber ini) dikirim ke backend sebagai JSON `{ session_id, image_base64 }` lewat `POST /capture/webcam` — endpoint yang sama dipakai untuk DSLR maupun webcam, karena datanya identik (base64 JPEG dari canvas browser). Field `source` (`'dslr'` atau `'webcam'`) dicatat di tabel `sessions` untuk keperluan riwayat/metadata saja, bukan untuk menentukan jalur kode backend.
- Upload file dikirim langsung via HTTP POST multipart (`session_id` + `file`) ke backend lewat `POST /capture/upload`.
- Ketiga jalur capture (`upload`, `webcam` — dipakai untuk DSLR maupun webcam bawaan) berbagi logic penentuan slot lewat `src/utils/sessionSlots.ts`, supaya perilaku "slot penuh" / "sesi sudah selesai" konsisten.
- `slot_index` ditentukan otomatis oleh backend (`COUNT(*) FROM photos WHERE session_id = ?`), client tidak perlu mengirim slot_index manual.

### 2. Image processing
- Semua hasil capture (dari sumber manapun) melewati satu pipeline yang sama di backend (`src/processing/pipeline.ts`):
  1. Terima raw image (dari DSLR-via-capture-card/webcam/upload) untuk satu slot sesuai `template_id` sesi aktif
  2. Apply filter (preset warna/brightness/contrast: `pop`, `pastel`, `bold`, `klasik`) ke foto per slot lewat `sharp` (`.modulate()`, `.linear()`, `.tint()`, `.grayscale()`)
  3. Simpan foto per slot ke folder lokal (`storage/local/raw/` untuk raw, `storage/local/processed/` untuk hasil filter) + catat metadata (`slot_index`) di SQLite
  4. **[Pivot]** Setelah semua slot terisi sesuai `slot_count` template, composite TIAP SLOT SATU PER SATU (bukan tempel rectangular polos + 1 overlay besar di akhir seperti versi F9 v1):
     - Resize foto (`fit: cover`) ke ukuran slot dari `slot_layout` template
     - Rasterize bentuk (shape) dari `border_style_key` di ukuran slot itu jadi mask alpha, composite ke foto hasil resize pakai blend mode `dest-in` — foto ke-clip ke bentuk shape
     - Rasterize stroke/garis bingkai dari shape yang sama, composite di atas hasil masking
     - Tempel hasil akhir slot itu ke posisi `x`,`y` di canvas sesuai `slot_layout`
     - **[Implementasi]** Warna dasar canvas final diganti dari putih polos (v1) jadi krem lembut `#FAF7F0` (sesuai `UI_DESIGN_AND_TEMPLATES.md`) — konsekuensi logis dari border per-slot: area di luar shape (mis. `blob-organic`/`scalloped-arch` yang tidak mengisi penuh kotak slot) sekarang benar-benar kelihatan warnanya lewat transparansi hasil `dest-in`, jadi disesuaikan ke krem bukan putih.
  5. Kalau `sessions.decorations` terisi (JSON array stiker/emoji, lihat "Tambah stiker/emoji" di bawah), tiap item di-render jadi SVG (stiker: shape SVG langsung; emoji: `<text>` SVG berisi karakter emoji) di ukuran/posisi/rotasi sesuai data tersimpan (posisi/ukuran relatif 0–1 dikonversi ke pixel pakai `canvas_width`/`canvas_height`), di-composite di atas hasil langkah 4.
  6. Simpan photostrip final ke `storage/local/final/`, update `sessions.final_local_path` dan `sessions.status = 'completed'`
  7. `POST /sessions/:id/composite` (dipanggil sekali, tepat setelah capture selesai) bersifat idempotent — kalau sesi sudah `completed`, endpoint mengembalikan `final_local_path` yang sudah ada tanpa generate ulang. `PATCH /sessions/:id/decorations` (lihat "Tambah stiker/emoji" di bawah) selalu memicu ulang langkah 4–6 di atas — foto tidak diambil ulang, cuma composite-nya diulang dengan `decorations` terbaru. **Catatan implementasi**: guard idempotent di atas ternyata cuma hidup di endpoint `POST /composite`, BUKAN di dalam fungsi `compositePhotostrip()` itu sendiri (fungsi itu selalu re-generate tanpa syarat setiap dipanggil) — jadi `PATCH /sessions/:id/decorations` tidak perlu parameter/flag bypass apa pun, cukup panggil `compositePhotostrip(sessionId)` langsung.

**Kustomisasi border** *(pivot — border sekarang per-slot/per-foto, bukan per-canvas seperti rencana F9 v1; lihat riwayat keputusan di `PRD.md`)*:
- Satu border style = SATU BENTUK (SVG path ternormalisasi 0–1, bukan pixel absolut) yang dipakai untuk (a) mask foto ke bentuk itu via `dest-in` blend, dan (b) menggambar stroke/garis bingkai di tepi bentuk yang sama — diterapkan berulang ke tiap slot (lihat langkah 4 di atas), bukan 1x ke seluruh canvas.
- Karena bentuk shape sekarang seragam per-slot (tidak tergantung proporsi keseluruhan canvas), **daftar border style bersifat global** — validasi di `POST /sessions` disederhanakan jadi "key ada di daftar" saja, TIDAK LAGI "key cocok sama `layout_type`+`slot_count` template tertentu" seperti rencana F9 v1.
- Path shape (fungsi generator yang sama) dipakai di 3 tempat: render final backend (di sini), preview kanvas `CustomizePage`, DAN `clip-path` CSS live video di `LivePreviewPage`/`CountdownPage` (lihat "Live preview & masking video" di bawah) — jadi ketiganya dijamin identik bentuknya.
- Digenerate di kode lewat modul `backend/src/decorations/catalog.ts` (border shape + stiker + emoji jadi satu katalog) dan `backend/src/decorations/render.ts` (rasterisasi buat compositing) — lihat catatan duplikasi di bawah.

**Live preview & masking video** *(baru — pivot dari overlay "vibe-check" versi F9 v1)*:
- `LivePreviewPage` & `CountdownPage` sekarang me-mask elemen `<video>` sungguhan ke bentuk border style yang dipilih, pakai CSS `clip-path: url(#shape-id)` dengan `<clipPath clipPathUnits="objectBoundingBox">` — path yang sama (ternormalisasi 0–1) dengan yang dipakai render final backend, jadi bentuknya identik.
- Kotak preview kamera mengikuti aspect-ratio slot foto ASLI dari `template.slot_layout` (bukan kotak generik 4:3 seperti versi F9 v1), supaya masking-nya proporsional dan tidak distorsi.
- Frame mentah yang dikirim ke `POST /capture/webcam` **tetap foto utuh tanpa masking** — masking di preview murni efek CSS di browser, tidak memengaruhi data yang dikirim ke backend.

**Tambah stiker/emoji** *(pivot — dipindah dari sebelum capture ke SETELAH composite pertama selesai)*:
- `POST /sessions` sekarang HANYA menerima `border_style_key` (opsional) — field `decorations` DICABUT dari payload ini (beda dari rencana F9 v1 yang mengirim keduanya sekaligus di sini).
- Endpoint baru `PATCH /sessions/:id/decorations` — terima `decorations[]`, update kolom `sessions.decorations`, lalu trigger ulang composite (langkah 4–6 di pipeline atas) dengan foto yang SAMA (dari `photos.local_path`, tidak capture ulang) + border yang SAMA + decorations BARU. Dipanggil dari halaman baru `/decorate`, diakses opsional lewat tombol "+ Tambah stiker/emoji" di `ReviewPage`.
- Membuka `/decorate` berkali-kali (mis. mau edit ulang) selalu mulai dari kanvas kosong di frontend — state `decorations` sengaja TIDAK di-fetch balik dari sesi (keputusan kesederhanaan MVP, lihat `checkpoint.md`). Klik "Terapkan" lagi berarti backend composite ulang dari foto+border ASLI (bukan numpuk di atas hasil composite sebelumnya), jadi hasilnya selalu bersih meski di-generate berkali-kali.

**Duplikasi logic yang disengaja**: karena backend (Bun) dan frontend (Vite/browser) adalah dua runtime terpisah tanpa shared package/workspace saat ini, generator SVG shape border & stiker **diduplikasi manual** di kedua sisi (bukan 1 sumber kebenaran) — `backend/src/decorations/catalog.ts` dan `frontend/src/decorations/catalog.ts` harus tetap identik isinya kalau salah satunya diubah. Trade-off yang diterima untuk MVP. Kalau ke depan builder-nya semakin banyak, pertimbangkan migrasi ke npm/pnpm workspace dengan package `shared/`.

**Raw vs preview terpisah**: tabel `photos` punya dua kolom path — `raw_path` (hasil capture asli, diisi sekali, tidak pernah ditimpa) dan `local_path` (versi aktif: sama dengan raw saat baru capture, jadi path hasil filter setelah `POST /photos/:id/process` dipanggil). `applyFilter` selalu diproses dari `raw_path`, sedangkan `compositePhotostrip` selalu memakai `local_path`. Ini memastikan ganti-ganti filter (dianggap murni preview sebelum disimpan) tidak pernah menyebabkan degradasi kualitas dari filter menumpuk.

### 3. Database (SQLite)
Tabel awal yang disarankan:
- `templates` — id, name, slot_count, layout_type, canvas_width, canvas_height, slot_layout (JSON), frame_asset_path, is_custom, created_at
  - `slot_layout` berisi array JSON posisi tiap slot foto (`[{x, y, width, height}, ...]`), bukan kolom fix per posisi, supaya nambah template baru (atau nanti custom layout dari user) tidak perlu migrasi schema.
  - `frame_asset_path` menyimpan path PNG overlay/frame yang melekat penuh ke template tersebut (satu frame per template, tidak mix-and-match). **[Update]** Sejak fitur kustomisasi border & stiker ditambahkan, kolom ini **tidak lagi dipakai** oleh `compositePhotostrip()` — digantikan `sessions.border_style_key` (SVG generatif, di-pilih user per sesi, bukan melekat tetap ke template). Kolom dibiarkan ada di skema untuk kompatibilitas, tidak dihapus.
  - `is_custom` (0/1) menandai template bawaan sistem vs template buatan dev/user — disiapkan untuk fitur lanjutan (di luar MVP), tidak dipakai aktif dulu di MVP.
  - MVP diisi 3 baris awal (seed): Vertikal 3 Foto, Vertikal 4 Foto, Grid 2x2. Sudah diimplementasikan di `initSchema()` / `seedTemplates()`.
- `sessions` — id, created_at, source (dslr/webcam/upload — untuk DSLR & webcam nilainya cuma metadata, jalur kode backend sama), **template_id (FK ke `templates`)**, status, **final_local_path, final_drive_file_id, upload_status**, **border_style_key (TEXT, nullable), decorations (TEXT, nullable — JSON array)**
  - Catatan frontend: sejak UI "Kamera" digabung jadi satu pilihan (lihat `PRD.md`/`FLOW.md`), frontend selalu mengirim `source: "webcam"` untuk **jalur Kamera manapun** — webcam fisik, DSLR-via-capture-card, maupun OBS Virtual Camera. Ketiganya sama-sama muncul sebagai video input device biasa di `getUserMedia`, jadi backend tidak butuh nilai `source` terpisah untuk membedakannya (murni metadata riwayat). Tidak ada perubahan skema atau validasi backend untuk mendukung OBS Virtual Camera.
  - **`border_style_key`**: key string ke salah satu gaya border (shape per-slot) yang di-hardcode di kode (bukan FK ke tabel, tidak ada tabel `border_styles`), diisi saat `POST /sessions`. **[Pivot]** Divalidasi backend cukup "key ada di daftar border style" — TIDAK LAGI perlu cocok dengan `layout_type`+`slot_count` template tertentu (itu berlaku waktu border masih per-canvas di rencana F9 v1; sekarang border per-slot jadi berlaku seragam untuk template apa pun, lihat "Kustomisasi border" di atas).
  - **`decorations`**: JSON array berisi daftar stiker/emoji, tiap item `{ type: "sticker" | "emoji", key atau char, x, y, size, rotation }` dengan `x`/`y`/`size` relatif (0–1) terhadap `canvas_width`/`canvas_height` template. **[Pivot]** TIDAK LAGI diisi saat `POST /sessions` (field itu dicabut dari payload awal) — kolom ini sekarang diisi/di-update belakangan lewat `PATCH /sessions/:id/decorations`, dipanggil SETELAH foto & composite pertama selesai (lihat "Tambah stiker/emoji" di atas). Nilainya `NULL` sampai user benar-benar buka `/decorate` dan klik "Terapkan" minimal sekali.
  - Migrasi otomatis (`migrateAddDecorationColumns()` di `storage/db.ts`, pola sama seperti `migrateAddRawPathColumn()`) menambahkan kedua kolom ini untuk database yang sudah dibuat sebelum kolom ini ada (default `NULL` — sesi lama tetap valid, composite-nya cuma skip langkah border/decoration kalau kolomnya kosong).
- `photos` — id, session_id, **slot_index** (urutan slot ke berapa dalam template, misal 0/1/2), **raw_path** (hasil capture asli, tidak pernah ditimpa), local_path (versi aktif ditampilkan/dipakai composite), drive_file_id, filter_used, created_at
  - Migrasi otomatis (`migrateAddRawPathColumn()` di `storage/db.ts`) menambahkan kolom ini + backfill dari `local_path` untuk database yang sudah dibuat sebelum kolom ini ada.
- `settings` — key-value untuk konfigurasi (refresh token Drive, dsb). Dipakai aktif sejak Modul 5 untuk menyimpan `google_refresh_token` (saat ini plaintext — lihat known issue di `checkpoint.md`).

### 4. Google Drive uploader
- OAuth2 sekali di awal (authorize akun pribadi) lewat `GET /oauth2/authorize` → consent screen Google → `GET /oauth2/callback` menyimpan `refresh_token` ke tabel `settings`. `GET /oauth2/status` untuk cek status koneksi.
- Scope dibatasi ke `drive.file` — aplikasi cuma bisa akses file yang dibuat sendiri, bukan seluruh Drive user.
- Setelah photostrip final selesai di-composite, `POST /sessions/:id/upload-drive` upload file lewat `googleapis`, simpan `driveFileId` ke `sessions.final_drive_file_id` dan `sessions.upload_status` (`success`/`failed`).
- **Status implementasi**: ✅ selesai. Known limitation: refresh token disimpan plaintext di `settings`.

### 5. Download hasil
- `GET /sessions/:id/download` — endpoint untuk men-serve file photostrip final (`sessions.final_local_path`) ke browser, dipicu dari tombol "Download Hasil" di `ReviewPage` (independen dari upload Drive).
- Implementasi: serve file lewat `Bun.file()` di Elysia. Validasi sesi harus `status === 'completed'` dan file-nya beneran ada di disk sebelum di-serve — kalau tidak, `throw new Error(...)`.
- Header `Content-Disposition: inline` (bukan `attachment`) sengaja dipilih — satu endpoint ini dipakai dua-duanya: langsung sebagai `<img src>` buat preview di `ReviewPage`, **dan** sebagai target `fetch()` buat tombol "Download Hasil" (frontend yang trigger save dialog sendiri lewat `fetch → blob → <a download>`, bukan mengandalkan header dari server).
- **Status implementasi**: ✅ selesai (Modul F6, lihat `checkpoint.md`).

## Struktur folder yang disarankan

```
memoire/
├─ backend/
│  ├─ src/
│  │  ├─ index.ts          # entry point Elysia (+ CORS via @elysiajs/cors)
│  │  ├─ camera/
│  │  │  └─ webcam.ts      # handleWebcamFrame() — dipakai DSLR-via-capture-card & webcam (implemented)
│  │  ├─ processing/
│  │  │  └─ pipeline.ts    # sharp: applyFilter (implemented) + compositePhotostrip (✅ F9 v2 delivered: loop per-slot mask+stroke via applyBorderToSlot(), decorations tetap overlay di akhir, background canvas final krem #FAF7F0)
│  │  ├─ decorations/
│  │  │  ├─ catalog.ts     # ✅ F9 v2 delivered — BORDER_STYLES didesain ulang total jadi path-based per-slot + global (4 shape: rounded-classic/blob-organic/scalloped-arch/polaroid-strip), duplikat identik ke frontend/src/decorations/catalog.ts (dicek `diff`). STICKERS/EMOJI_LIST/renderDecorationGlyph tetap dipakai apa adanya dari v1
│  │  │  └─ render.ts      # ✅ F9 v2 delivered — applyBorderToSlot() baru (mask dest-in + stroke per-slot, tervalidasi render pakai sharp asli), renderDecorationsLayer() disederhanakan (drop param border, sekarang cuma stiker/emoji)
│  │  ├─ routes/
│  │  │  ├─ templates.ts   # GET /templates (implemented)
│  │  │  ├─ sessions.ts    # POST/GET /sessions, progress, composite, upload-drive, download (implemented; ✅ F9 v2 delivered: POST /sessions drop field decorations + validasi border disederhanakan jadi global, handler baru PATCH /sessions/:id/decorations — TIDAK butuh bypass guard idempotent, lihat "Kustomisasi border" di atas)
│  │  │  ├─ capture.ts     # /capture/upload, /capture/webcam (dipakai DSLR & webcam) (implemented)
│  │  │  ├─ photos.ts      # POST /photos/:id/process (implemented, proses dari raw_path)
│  │  │  └─ oauth.ts       # GET /oauth2/authorize, /callback, /status (implemented)
│  │  ├─ storage/
│  │  │  ├─ db.ts          # bun:sqlite setup + schema + seed template + migrasi raw_path + migrateAddDecorationColumns() (implemented — kolom border_style_key/decorations sudah ada dari v1, F9 v2 tidak butuh migrasi baru, cuma update komentar migrasi soal kapan `decorations` diisi)
│  │  │  └─ drive.ts       # googleapis uploader + OAuth2 helper (implemented)
│  │  └─ utils/
│  │     └─ sessionSlots.ts # resolveNextSlot() — logic slot bersama dipakai capture.ts
│  └─ package.json
├─ frontend/
│  ├─ src/
│  │  ├─ api/
│  │  │  ├─ client.ts       # fetch wrapper ke semua endpoint backend (implemented; ✅ F9 v2 delivered: tambah updateSessionDecorations() buat PATCH baru)
│  │  │  └─ types.ts        # tipe request/response (implemented; ✅ F9 v2 delivered: CreateSessionPayload drop field decorations, tambah tipe UpdateDecorationsResponse)
│  │  ├─ context/
│  │  │  └─ SessionContext.tsx  # state template/source/sessionId + cameraDeviceId/countdownDuration (F4) lintas halaman (implemented; ✅ F9 v2 delivered: field decorations DICABUT dari context, jadi state lokal DecoratePage)
│  │  ├─ decorations/
│  │  │  └─ catalog.ts     # ✅ F9 v2 delivered — identik byte-per-byte dengan backend/src/decorations/catalog.ts (dicek `diff`), BORDER_STYLES path-based+global. STICKERS/EMOJI_LIST/renderDecorationGlyph tetap dipakai apa adanya di DecoratePage baru
│  │  ├─ components/
│  │  │  ├─ TemplateCard.tsx        # kartu template + thumbnail SVG dari slot_layout (implemented, F2)
│  │  │  ├─ TemplateCard.module.css
│  │  │  ├─ CameraSourceCard.tsx    # kartu generic Kamera/Galeri + tips collapsible (implemented, F3; tips di-comment sengaja, lihat checkpoint.md F3.1)
│  │  │  ├─ CameraSourceCard.module.css
│  │  │  ├─ SourceSelectModal.tsx   # popup pilih sumber, muncul di atas CustomizePage (implemented, F3.1; ✅ F9 v2 delivered: payload drop decorations, cuma kirim border_style_key)
│  │  │  ├─ SourceSelectModal.module.css
│  │  │  ├─ CountdownOverlay.tsx    # angka countdown/status animasi bounce, generic (implemented, F5)
│  │  │  ├─ CountdownOverlay.module.css
│  │  │  ├─ UploadStatusBadge.tsx   # badge pending/success/failed, presentational (implemented, F6)
│  │  │  ├─ UploadStatusBadge.module.css
│  │  │  ├─ BorderMask.tsx         # ✅ F9 v2 delivered, BARU — bungkus children (video/placeholder) dengan clip-path CSS beneran (`<clipPath clipPathUnits="objectBoundingBox">`) + stroke overlay, pakai path ternormalisasi dari decorations/catalog.ts. Dipakai LivePreviewPage, CountdownPage, DAN CustomizePage (bukan cuma live preview seperti dugaan rencana awal)
│  │  │  ├─ BorderMask.module.css
│  │  │  ├─ DecorationEditor.tsx    # ✅ F9 v2 delivered — bungkus drag resize/rotate + tap-to-select, prop `borderStyleKey` diganti `background: ReactNode` generik (dulu render border SVG lewat DecorationLayer, sekarang terima elemen apa pun — dipakai DecoratePage dengan `<img>` hasil foto)
│  │  │  └─ DecorationEditor.module.css
│  │  ├─ pages/
│  │  │  ├─ HomePage.tsx + HomePage.module.css                   # implemented, F1
│  │  │  ├─ TemplateSelectPage.tsx + TemplateSelectPage.module.css  # implemented, F2 (✅ v1: tombol Lanjut navigate ke /customize)
│  │  │  ├─ CustomizePage.tsx + CustomizePage.module.css         # ✅ F9 v2 delivered — REDESAIN TOTAL dari v1: panel stiker/emoji DICABUT, preview kanvas jadi grid per-slot ter-mask (pakai BorderMask), daftar border style global
│  │  │  ├─ LivePreviewPage.tsx + LivePreviewPage.module.css     # implemented, F4 (✅ F9 v2 delivered: video di-mask beneran via BorderMask, aspect-ratio ikut slot asli template — ganti overlay 400×300 generik v1)
│  │  │  ├─ CountdownPage.tsx + CountdownPage.module.css         # implemented, F5 (✅ F9 v2 delivered: sama seperti LivePreviewPage — BorderMask + aspect-ratio slot asli)
│  │  │  ├─ ReviewPage.tsx + ReviewPage.module.css               # implemented, F6 (✅ F9 v2 delivered: handleRetake cuma bawa border_style_key (decorations TIDAK ikut retake); tombol baru "+ Tambah stiker/emoji" → /decorate; <img> pakai cache-bust query param dari location.state.refreshedAt)
│  │  │  ├─ DonePage.tsx + DonePage.module.css                   # implemented, F7
│  │  │  └─ DecoratePage.tsx + DecoratePage.module.css           # ✅ F9 v2 delivered, BARU — background hasil foto asli (<img>), reuse DecorationEditor, submit via PATCH /sessions/:id/decorations, selalu mulai dari kanvas kosong tiap dibuka
│  │  └─ theme/            # token warna & tipografi Memphis/retro pop, sudah di-wire ke index.css
│  └─ package.json
└─ docs/
   ├─ PRD.md
   ├─ ARCHITECTURE.md
   ├─ FLOW.md
   ├─ UI_DESIGN_AND_TEMPLATES.md
   └─ checkpoint.md
```

> **Cleanup selesai**: `src/camera/digicam.ts` dan `src/ws/liveview.ts` (implementasi digiCamControl Modul 6 & 7) sudah dihapus dari codebase, beserta route `POST /capture/dslr` di `capture.ts` dan `.use(liveViewWs)` di `index.ts`. Riwayat lengkap perubahan ada di `checkpoint.md`. `src/camera/webcam.ts` sengaja dipertahankan namanya (belum di-rename ke nama yang lebih generik) — lihat `checkpoint.md` untuk pertimbangannya.

> **Cleanup F9 v2**: `frontend/src/components/DecorationLayer.tsx` + `DecorationLayer.module.css` (komponen v1, render border+stiker read-only lewat `buildDecorationsSvg()`) **sudah dihapus sepenuhnya** dari codebase — bukan "diganti clip-path" seperti dugaan rencana awal. Setelah `BorderMask.tsx` menggantikan perannya di live preview & `CustomizePage`, dan `DecorationEditor.tsx` digeneralisasi menerima `background: ReactNode` apa pun (bukan lagi render dari `DecorationLayer`), tidak ada satupun pemanggil `DecorationLayer` yang tersisa. Detail di `checkpoint.md` bagian "Frontend Plan (F9 v2)" → "Deviasi dari rencana awal".

> **Perubahan routing (F3.1)**: route `/source` sudah dihapus dari `App.tsx`. Pemilihan sumber (Kamera/Galeri) sekarang jadi modal (`SourceSelectModal`), bukan halaman terpisah. Total rute aktif: `/`, `/template`, `/preview`, `/countdown`, `/review`, `/done`. Detail keputusan di `checkpoint.md` Modul F3.1.

> **✅ Perubahan routing (F9 v1, delivered)**: tambah route baru `/customize` di antara `/template` dan popup `SourceSelectModal` — modal-nya muncul di atas `/customize`, bukan `/template` lagi. Total rute aktif jadi 7: `/`, `/template`, `/customize`, `/preview`, `/countdown`, `/review`, `/done`.

> **✅ Perubahan routing (F9 v2, delivered)**: tambah 1 route baru lagi, `/decorate` (halaman `DecoratePage`, diakses opsional lewat tombol di `ReviewPage`) — total rute aktif jadi 8: `/`, `/template`, `/customize`, `/preview`, `/countdown`, `/review`, `/decorate`, `/done`. Rute lain tidak berubah dari v1.

Konvensi penamaan: file util/helper backend pakai **camelCase** (`sessionSlots.ts`), konsisten dengan file-file lain di `src/`.

Konvensi penamaan frontend (disepakati saat F1): komponen/halaman React pakai **PascalCase** (`HomePage.tsx`), file util/helper non-komponen pakai **camelCase** (`api/client.ts`). CSS Module **co-located** satu folder dengan komponennya (bukan folder `styles/` terpisah) — cocok untuk skala project ini (single-user MVP, CSS 1:1 dengan komponennya).

## Endpoint API

| Method | Path | Fungsi | Status |
|---|---|---|---|
| GET | `/templates` | Daftar template photostrip yang tersedia | ✅ Implemented |
| POST | `/sessions` | Buat sesi baru (pilih source + `template_id` + `border_style_key` opsional) | ✅ Implemented — v2: field `decorations` DICABUT dari payload ini (dulu ada di v1); validasi border disederhanakan jadi "key ada di daftar global" |
| PATCH | `/sessions/:id/decorations` | Update `decorations` sesi yang sudah `completed`, trigger ulang composite (foto+border+decorations) | ✅ Implemented — **tidak perlu bypass guard idempotent apa pun** (guard "skip kalau completed" cuma ada di `POST /composite`, bukan di dalam `compositePhotostrip()` itu sendiri) |
| GET | `/sessions` | Riwayat sesi/foto | ✅ Implemented |
| GET | `/sessions/:id/progress` | Status slot terisi vs dibutuhkan template (`slot_filled`, `slot_total`, `ready_to_composite`) | ✅ Implemented |
| POST | `/capture/upload` | Terima file upload dari user (untuk slot aktif), validasi tipe (jpeg/png/webp) & ukuran (maks 15MB), simpan raw + insert `photos` | ✅ Implemented |
| POST | `/capture/webcam` | Terima frame base64 hasil capture dari browser (dipakai **DSLR-via-capture-card maupun webcam bawaan** — sama-sama `getUserMedia`), simpan raw + insert `photos` | ✅ Implemented |
| POST | `/photos/:id/process` | Apply filter (`pop`/`pastel`/`bold`/`klasik`) ke foto tertentu (per slot), update `local_path` & `filter_used` | ✅ Implemented |
| POST | `/sessions/:id/composite` | Composite semua foto slot menjadi photostrip final sesuai template; idempotent kalau sudah `completed` | ✅ Implemented |
| POST | `/sessions/:id/upload-drive` | Upload manual/retry photostrip final ke Google Drive | ✅ Implemented |
| GET | `/sessions/:id/download` | Serve file photostrip final ke browser (preview `<img>` di `ReviewPage` maupun target tombol "Download Hasil") — `Content-Disposition: inline` | ✅ Implemented |
| GET | `/oauth2/authorize` | Redirect ke consent screen Google | ✅ Implemented |
| GET | `/oauth2/callback` | Terima authorization code, tukar jadi refresh_token, simpan ke `settings` | ✅ Implemented |
| GET | `/oauth2/status` | Cek apakah akun Google Drive sudah terhubung | ✅ Implemented |

> Endpoint `POST /capture/dslr` (trigger capture via digiCamControl) dan `WS /ws/liveview` (stream live view via digiCamControl) sempat ada di rencana awal tapi sudah dihapus sepenuhnya dari kode — DSLR sekarang memakai `POST /capture/webcam` yang sama dengan webcam, dan live preview DSLR memakai `getUserMedia` langsung di browser tanpa backend. Riwayat keputusan ada di `checkpoint.md`.

## Hal yang perlu dicek saat setup

- Capture card USB terpasang & terdeteksi OS sebagai video input device (Device Manager di Windows).
- Kamera dalam mode HDMI output bersih (clean HDMI, tanpa overlay info/menu) — cara mengaktifkan tergantung merk/model kamera.
- Dummy battery terpasang untuk sesi capture yang panjang.
- Kredensial OAuth2 Google Cloud Console (buat project, aktifkan Drive API, buat client ID).
- Backend & frontend jalan bareng secara lokal: backend `bun run dev` (port 3000), frontend `npm run dev` (port 5173 default Vite) — pastikan `FRONTEND_ORIGIN` (backend `.env`) dan `VITE_API_BASE_URL` (frontend `.env`) saling sesuai kalau port lokal kamu beda dari default.