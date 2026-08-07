# checkpoint.md — progres implementasi backend Memoire

Dokumen ini melacak progres implementasi kode backend per modul, keputusan desain yang diambil selama coding, dan known issues yang sengaja ditunda. Baca ini di awal sesi kerja berikutnya bareng `compact.md`.

## Ringkasan status

| Modul | Deskripsi | Status |
|---|---|---|
| 1 | Image processing pipeline (`applyFilter`, `compositePhotostrip`) | ✅ Selesai |
| 2 | Capture jalur upload (`POST /capture/upload`) | ✅ Selesai |
| 3 | Fix `routes/photos.ts` + guard slot lengkap di `routes/sessions.ts` | ✅ Selesai |
| 4 | Capture jalur webcam (`camera/webcam.ts`) | ✅ Selesai |
| 5 | Google Drive uploader (OAuth2 + upload + persist status) | ✅ Selesai |
| 6 | ~~Camera bridge digiCamControl~~ | ❌ Obsolete — pivot ke HDMI capture card, kode sudah dihapus (lihat "Pivot besar" & "Modul 8" di bawah) |
| 7 | ~~Live view WebSocket~~ | ❌ Obsolete — pivot ke HDMI capture card, kode sudah dihapus (lihat "Pivot besar" & "Modul 8" di bawah) |
| 8 | Cleanup kode Modul 6 & 7 obsolete | ✅ Selesai |
| F0 | Pondasi frontend (routing, context, API client, tema, CORS backend) | ✅ Selesai |
| F1 | `HomePage` (landing + CTA) | ✅ Selesai |
| F2 | `TemplateSelectPage` (fetch & pilih template) | ✅ Selesai |
| F3 | `SourceSelectModal` (pilih Kamera/Galeri + `POST /sessions`) — awalnya page di route `/source`, direfactor jadi modal (lihat F3.1) | ✅ Selesai |
| F3.1 | Refactor `SourceSelectPage` (route) → `SourceSelectModal` (popup di atas `/template`) | ✅ Selesai |
| F4 | `LivePreviewPage` (live camera Kamera / upload loop Galeri) | ✅ Selesai |
| F5 | `CountdownPage` (countdown per slot, capture frame, composite) | ✅ Selesai |
| F6 | `ReviewPage` (preview, retake, Simpan ke Drive, Download Hasil) + endpoint baru `GET /sessions/:id/download` | ✅ Selesai (dokumentasi sempat nyatet endpoint ini "implemented" tapi kodenya beneran hilang — ✅ sudah dibenerin, lihat "Known issues — resolved" #5) |
| F7 | `DonePage` (ucapan penutup, preview final, "Ambil foto lagi"/"Selesai") | ✅ Selesai |
| F9 | Kustomisasi border style & stiker/emoji — **v1**: `CustomizePage` (border+stiker bareng, border per-canvas, overlay real-time) | ✅ v1 selesai di-deliver — **tapi sudah di-supersede oleh revisi v2** setelah user review hasilnya (lihat "Frontend Plan (F9 v2)" di bawah) |
| F9 v2 | Revisi F9: border per-slot (mask+stroke per foto), border style jadi global (nggak di-scope per-frame lagi), stiker/emoji dipindah ke SETELAH capture (`DecoratePage` baru), live preview kamera di-mask beneran (`clip-path`) | ✅ Kode selesai ditulis (backend & frontend) & tervalidasi (`tsc --strict` + rasterize `sharp` asli) — **belum pernah dites jalan beneran** (nggak ada `bun`/browser di environment kerja), lihat "Frontend Plan (F9 v2)" |

Backend inti (Modul 1–5) selesai. Sumber DSLR sekarang pakai HDMI capture card (getUserMedia di browser, tanpa backend khusus). Kode obsolete Modul 6 & 7 sudah dibersihkan (Modul 8) — lihat bagian "Pivot besar" & "Modul 8 — Cleanup" di bawah untuk detail. Rencana frontend (Modul F0–F8) sudah didiskusikan dan **di-approve user** — lihat bagian "Frontend Plan (F0–F8)" di bawah. Modul F0–F7 sudah diimplementasikan — lihat bagian "Modul F0–F3 — Implementasi frontend", "Modul F3.1", "Modul F4", "Modul F5", "Modul F6", dan "Modul F7" di bawah. F8 (polish umum) belum dimulai. **Modul F9 (border+stiker) sudah di-deliver versi pertamanya (v1)**, tapi setelah user lihat hasilnya, diminta revisi cukup besar (border per-slot bukan per-canvas, stiker/emoji pindah ke setelah capture) — **revisi (F9 v2) sudah selesai dikerjakan** (backend & frontend), detail lengkap di bagian "Frontend Plan (F9 v2)". Kode sudah tervalidasi lewat type-check (`tsc --strict`) + rasterize `sharp` asli terhadap ke-4 border shape, tapi **belum pernah dijalankan end-to-end** (`bun run dev` + browser beneran) karena environment kerja sesi ini tidak punya `bun`/GUI browser — jadi masih perlu smoke-test manual sebelum dianggap benar-benar tuntas.

**Konvensi penamaan file frontend** (disepakati saat F1): komponen/halaman React (`.tsx` yang di-export sebagai komponen) pakai **PascalCase** (`HomePage.tsx`, `TemplateSelectPage.tsx`) sesuai konvensi standar React; file util/helper/config non-komponen (`.ts` biasa) pakai **camelCase** (`sessionSlots.ts`, `api/client.ts`). CSS Module co-located satu folder dengan komponennya (`TemplateSelectPage.tsx` + `TemplateSelectPage.module.css` di folder yang sama) — bukan folder `styles/` terpisah, karena project ini skalanya kecil (single-user MVP) dan CSS-nya 1:1 dengan komponennya.

---

## Modul 1 — Image processing pipeline

**File**: `src/processing/pipeline.ts`

- `applyFilter(rawImagePath, filter)` — 4 preset (`pop`, `pastel`, `bold`, `klasik`) diimplementasikan pakai kombinasi `sharp .modulate()`, `.linear()` (kontras), `.tint()`, `.grayscale()`. Auto-orient via `.rotate()` (baca EXIF). Output disimpan ke `storage/local/processed/`.
- `compositePhotostrip(sessionId)` — ambil session → template → semua `photos` sesuai `slot_index`, validasi jumlah & duplikat slot, resize tiap foto (`fit: cover`) ke posisi `slot_layout`, overlay `frame_asset_path` (opsional, skip kalau file belum ada — supaya testing tetap jalan tanpa aset PNG final), simpan ke `storage/local/final/`, update `sessions.final_local_path` + `status = 'completed'`.

**Keputusan desain**: overlay frame dibuat opsional (`existsSync` check) karena aset PNG frame di `assets/frames/` masih kosong (`.gitkeep` saja) — supaya pipeline bisa langsung ditest end-to-end tanpa nunggu aset desain final.

---

## Modul 2 — Capture jalur upload

**File**: `src/routes/capture.ts` (endpoint `POST /capture/upload`)

- Validasi MIME (jpeg/png/webp) & ukuran maks 15MB.
- `slot_index` dihitung otomatis dari `COUNT(*) FROM photos WHERE session_id = ?` — client tidak kirim slot manual.
- Sesi yang sudah penuh atau `status = 'completed'` menolak capture baru dengan pesan jelas.
- Filter **tidak** otomatis diterapkan saat upload — sesuai `UI_DESIGN_AND_TEMPLATES.md` screen 6, pemilihan filter adalah step terpisah lewat `POST /photos/:id/process`.

---

## Modul 3 — Fix photos.ts & guard sessions.ts

**File**: `src/routes/photos.ts`, `src/routes/sessions.ts`

- **Bug fix**: `routes/photos.ts` awalnya manggil `applyFilter(params.id, filter)` — salah, karena `applyFilter` butuh `rawImagePath` bukan photo id. Sekarang lookup `photo.local_path` dari DB dulu via `id`, baru panggil `applyFilter(photo.local_path, filter)`, lalu update `photos.local_path` & `photos.filter_used`.
- **Endpoint baru**: `GET /sessions/:id/progress` — return `slot_filled`, `slot_total`, `ready_to_composite`. Ditambahkan di luar daftar endpoint draft awal karena `FLOW.md` & `UI_DESIGN_AND_TEMPLATES.md` butuh indikator "slot X dari Y" di layar countdown/live preview.
- **Guard composite**: `POST /sessions/:id/composite` sekarang idempotent — kalau sesi sudah `completed` dan punya `final_local_path`, langsung return hasil lama tanpa generate ulang (hindari file duplikat).

---

## Modul 4 — Capture jalur webcam

**File**: `src/camera/webcam.ts`, `src/utils/sessionSlots.ts` (baru), `src/routes/capture.ts` (update)

- **Refactor**: logic `resolveNextSlot()` yang awalnya private di `capture.ts` (Modul 2) diekstrak ke `src/utils/sessionSlots.ts` supaya dipakai bareng oleh jalur upload & webcam tanpa duplikasi. Konvensi nama file util: **camelCase**.
- `handleWebcamFrame({ session_id, image_base64 })` — terima JSON, bukan multipart. Alasan: sumber alami frame webcam dari browser adalah `<canvas>.toDataURL()`, hasilnya string base64/data-URL, bukan `File`/`Blob`. Kalau nanti frontend ternyata kirim via `FormData`/`Blob`, kontrak ini perlu direvisi.
- Terima baik format `data:image/jpeg;base64,...` maupun base64 murni (`stripDataUrlPrefix`).
- Validasi ukuran maks 15MB, konsisten dengan jalur upload.

---

## Pivot besar — digiCamControl dibuang, ganti HDMI capture card

**Keputusan**: setelah Modul 6 & 7 (bridge digiCamControl + live view WS) selesai ditulis, muncul info bahwa pendekatan yang lebih umum dipakai (dan yang dipilih tim lain yang sudah pernah bikin software sejenis) adalah **HDMI capture card**: kamera → HDMI → capture card USB → dikenali OS sebagai video capture device (UVC) biasa → diakses `getUserMedia` di browser, persis seperti webcam. User memutuskan switch ke pendekatan ini karena software ini **tidak butuh kontrol kamera jarak jauh** (ISO/aperture/shutter via software) — cuma butuh gambar, jadi kompleksitas digiCamControl (aplikasi terpisah, webserver, port config, daftar kamera terbatas) tidak sepadan.

**Dampak arsitektur**: DSLR dan Webcam sekarang **identik secara teknis** — sama-sama `getUserMedia` + endpoint backend yang sama (`POST /capture/webcam`). Live preview DSLR tidak lagi lewat WebSocket backend, langsung di browser. Detail lengkap ada di `ARCHITECTURE.md` (bagian "Riwayat keputusan: digiCamControl → HDMI capture card") dan `PRD.md` (bagian "Riwayat keputusan penting").

**Status kode Modul 6 & 7**: sudah dibersihkan sepenuhnya — lihat "Modul 8 — Cleanup" di bawah untuk rincian perubahan per file.

---

## Modul 8 — Cleanup kode obsolete (Modul 6 & 7)

**File diubah/dihapus**: `src/routes/capture.ts`, `src/index.ts`, `src/camera/digicam.ts` (dihapus), `src/ws/liveview.ts` (dihapus)

- `src/routes/capture.ts` — route `POST /capture/dslr` dan import `triggerCapture` dari `../camera/digicam` dihapus. Jalur capture DSLR sekarang konsisten 100% lewat `POST /capture/webcam` (sama seperti webcam bawaan), tidak ada lagi endpoint khusus DSLR.
- `src/index.ts` — `.use(liveViewWs)` dan import `liveViewWs` dari `./ws/liveview` dihapus dari chain Elysia.
- `src/camera/digicam.ts` — dihapus (implementasi `triggerCapture`, `getLiveViewFrame`, `isDigiCamControlRunning`, dll untuk bridge digiCamControl).
- `src/ws/liveview.ts` — dihapus (WS `/ws/liveview` untuk stream live view digiCamControl).

**Urutan eksekusi** (penting untuk menghindari broken import): route/import yang mereferensikan `digicam.ts`/`liveview.ts` dibersihkan dulu di `capture.ts` & `index.ts`, baru kedua file tersebut dihapus.

**Keputusan yang ditunda (belum dieksekusi, dicatat supaya tidak lupa)**:
- `src/camera/webcam.ts` **belum** di-rename ke nama lebih generik (mis. `browserCapture.ts`) meski sekarang menangani DSLR-via-capture-card juga, bukan cuma webcam murni. Tidak wajib, bisa didiskusikan lagi nanti.
- `.env.example` masih punya baris `DIGICAM_BASE_URL=http://localhost:5513` yang sekarang jadi dead config (tidak dibaca kode manapun lagi). Belum dihapus — TODO kecil untuk sesi berikutnya.

**Status**: closed untuk bagian penghapusan kode inti. Dua item di atas masih open sebagai TODO minor.

---

## Known issues — resolved

### 1. Filter chaining menimpa raw path — ✅ Diperbaiki (Opsi A)

**Fix**: kolom `photos.raw_path` ditambahkan (terpisah dari `local_path`). `raw_path` diisi sekali saat capture (upload/webcam) dan **tidak pernah ditimpa**. `local_path` tetap berfungsi sebagai "versi aktif yang ditampilkan" — raw saat baru capture, hasil filter setelah `POST /photos/:id/process` dipanggil.

**Perubahan file**:
- `src/storage/db.ts` — kolom `raw_path` ditambah ke schema `CREATE TABLE photos`, plus `migrateAddRawPathColumn()` yang jalan otomatis di `initSchema()` untuk DB lama (nambah kolom via `ALTER TABLE` + backfill `raw_path = local_path` sebagai best-effort).
- `src/routes/capture.ts`, `src/camera/webcam.ts` — insert `photos` sekarang isi `raw_path` dan `local_path` dengan nilai sama (raw path) saat capture pertama kali.
- `src/routes/photos.ts` — `applyFilter` sekarang selalu dipanggil dengan `photo.raw_path`, bukan `photo.local_path`. Guard tambahan: kalau `raw_path` kosong (data lama sebelum migrasi yang gagal backfill), request ditolak dengan pesan jelas.
- `src/processing/pipeline.ts` (`compositePhotostrip`) — **tidak berubah**, tetap pakai `local_path` karena itu memang versi yang seharusnya masuk photostrip final (raw kalau belum difilter, hasil filter kalau sudah).

**Alasan dipilih Opsi A** (sesuai keputusan user): filter sebelum disimpan/composite dianggap murni preview, jadi raw asli harus selalu bisa direproduksi tanpa degradasi kualitas meski user gonta-ganti filter berkali-kali.

**Status**: closed. Migrasi otomatis untuk DB lama sudah termasuk — gak perlu drop database manual.

---

## Modul 5 — Google Drive uploader

**File**: `src/storage/drive.ts`, `src/routes/oauth.ts` (baru), `src/routes/sessions.ts` (update), `src/index.ts` (update)

- **OAuth2 flow lengkap**, bukan cuma stub upload:
  - `GET /oauth2/authorize` — redirect ke consent screen Google (`access_type: offline`, `prompt: consent` supaya selalu dapat `refresh_token`, scope `drive.file` — cuma akses file yang dibuat aplikasi ini, bukan seluruh Drive user).
  - `GET /oauth2/callback` — tukar `code` jadi token, simpan `refresh_token` ke tabel `settings` (key `google_refresh_token`). Path-nya disamakan persis dengan `GOOGLE_REDIRECT_URI` di `.env.example`.
  - `GET /oauth2/status` — cek apakah Drive sudah terhubung (`isDriveAuthorized()`), berguna untuk UI onboarding.
- `uploadToDrive(localFilePath)` — pakai `googleapis`, upload via `drive.files.create()` ke `GOOGLE_DRIVE_FOLDER_ID` (opsional, root Drive kalau kosong).
- `POST /sessions/:id/upload-drive` sekarang **persist hasil ke DB** (sebelumnya cuma call-and-forget, padahal kolom `final_drive_file_id`/`upload_status` sudah ada di schema tapi gak pernah diisi): sukses → `upload_status = 'success'` + simpan `final_drive_file_id`; gagal → `upload_status = 'failed'`, error tetap dilempar ke response.

**Keputusan desain**: scope Drive dipilih `drive.file` (bukan `drive` penuh) untuk keamanan — aplikasi cuma bisa akses file yang dia buat sendiri.

---

## Modul 7 — Live view WebSocket

**File**: `src/ws/liveview.ts`

- `WS /ws/liveview` — polling `getLiveViewFrame()` (Modul 6) tiap 200ms (~5fps), kirim frame sebagai `{ type: "frame", image_base64 }` ke client.
- Error (mis. digiCamControl belum jalan) diteruskan ke client sebagai `{ type: "error", message }`, bukan nutup koneksi WS — supaya frontend bisa tampilkan instruksi tanpa perlu reconnect manual (sesuai edge case di `FLOW.md`).
- `activeClients` counter — `stopLiveView()` cuma dipanggil kalau semua koneksi WS sudah tertutup.

**Keputusan desain**: pakai polling `/liveview.jpg`, bukan endpoint MJPEG stream (`:5514/live`) yang ada di digiCamControl versi baru — biar konsisten & gak nambah dependency port lain yang belum tentu didukung semua versi.

**Status**: kode selesai, belum tertest. **❌ Obsolete** — digantikan pendekatan HDMI capture card (lihat bagian "Pivot besar"), `getLiveViewFrame()` dari Modul 6 & endpoint ini tidak lagi dipakai. Kode belum dihapus, jadi TODO cleanup.

---

### 2. Refresh token Google Drive disimpan plaintext

**Masalah**: `refresh_token` hasil OAuth2 disimpan apa adanya (plaintext) di tabel `settings`, tanpa enkripsi.

**Dampak**: kalau file `memoire.sqlite` bocor/dicopy orang lain, token itu bisa dipakai untuk akses folder Drive yang di-scope aplikasi ini (`drive.file` — dampaknya terbatas ke file yang dibuat aplikasi, bukan seluruh Drive, tapi tetap bukan praktik ideal).

**Opsi perbaikan** (belum dieksekusi):
- Enkripsi `value` sebelum disimpan ke `settings` pakai key yang di-generate lokal (mis. tersimpan di file terpisah di luar repo/`.gitignore`, atau OS keychain kalau mau lebih advanced).
- Untuk MVP single-user lokal, risiko ini relatif rendah (bukan software kiosk publik/multi-tenant) — bisa diterima sebagai trade-off sementara.

**Status**: dicatat, belum diprioritaskan. Diputuskan nanti — kemungkinan sebelum rilis publik atau kalau software mulai didistribusikan ke user lain (bukan cuma dev sendiri).

### 3. TypeScript error TS2345 di `sessions.ts` — ✅ Diperbaiki

**Masalah**: `uploadToDrive()` awalnya punya return type `{ success: boolean; driveFileId?: string }` (opsional). `bun:sqlite`'s `.run()` menolak `undefined` sebagai binding (cuma `null` yang valid), jadi `db.prepare(...).run(result.driveFileId, sessionId)` gagal type-check.

**Fix**: return type `uploadToDrive` diperketat jadi `{ success: true; driveFileId: string }` (non-optional) — fungsi ini memang selalu throw kalau Google gak balikin file id, jadi tipe ini akurat secara runtime. Perbaikan di sumber (bukan cuma `?? null` di titik pemakaian) supaya TypeScript otomatis menjaga semua caller di masa depan, bukan cuma yang ada sekarang.

**File berubah**: `src/storage/drive.ts` (`uploadToDrive` return type).

**Status**: closed.

### 4. `lastInsertRowid` (bigint) berpotensi bikin `JSON.stringify` throw — belum diverifikasi

**Ditemukan saat**: review kontrak API untuk bikin `src/api/client.ts` (Modul F0 frontend).

**Masalah**: `POST /capture/upload` dan `POST /capture/webcam` mengembalikan `photo_id: result.lastInsertRowid` dari `bun:sqlite`, yang tipenya bisa `number | bigint`. `JSON.stringify` bawaan JS **throw `TypeError`** kalau ketemu `bigint` tanpa custom serializer. Belum diverifikasi apakah Elysia punya serializer sendiri yang handle ini — perlu dites langsung di jalur capture sungguhan.

**Dampak**: berpotensi bikin response terakhir `/capture/upload`/`/capture/webcam` gagal 500 meski insert ke DB & file-nya sudah sukses tersimpan.

**Update dari Modul F5**: kedua jalur (`/capture/upload` di F4, `/capture/webcam` di F5) sudah dicoba end-to-end oleh user dan **tidak muncul error**. Ini **belum membuktikan bug-nya nggak ada** — `bun:sqlite` cuma mengembalikan `bigint` untuk `lastInsertRowid` kalau nilainya melebihi `Number.MAX_SAFE_INTEGER`, yang nggak bakal kejadian di database dev dengan jumlah baris kecil (situasi saat ini). Risikonya baru relevan kalau database sudah punya sangat banyak baris.

**Rencana**: defensive fix (`Number(result.lastInsertRowid)` di `capture.ts` & `camera/webcam.ts` sebelum di-return) masih belum diterapkan. Karena risikonya rendah untuk MVP single-user lokal (jumlah baris kecil), belum diprioritaskan — tapi tetap dicatat sebagai known issue terbuka, bukan di-close, karena secara struktural bug-nya masih ada.

**Status**: dicatat, belum diverifikasi/belum diperbaiki secara struktural (lihat "Update dari Modul F5" di atas).

### 5. `GET /sessions/:id/download` tercatat "✅ Implemented" di dokumen tapi kodenya beneran nggak ada — ✅ Diperbaiki

**Ditemukan saat**: user coba `ReviewPage`/`DonePage` sungguhan (setelah `DonePage` diimplementasikan di Modul F7), gambar hasil selalu gagal muat ("Nggak bisa muat hasil photostrip.").

**Masalah**: Modul F6 di checkpoint ini (dan tabel endpoint di `ARCHITECTURE.md`) sudah nyatet `GET /sessions/:id/download` sebagai "✅ Implemented" lengkap dengan detail keputusan desainnya (`Content-Disposition: inline`, dsb) — tapi route-nya **nggak pernah beneran ditulis** di `src/routes/sessions.ts`. Frontend (`api/client.ts`, `ReviewPage`, `DonePage`) semuanya sudah manggil endpoint ini dengan benar sesuai kontrak yang didokumentasikan, jadi selalu dapat 404 dari backend.

**Fix**: endpoint ditambahkan ke `src/routes/sessions.ts`, isinya sesuai persis spesifikasi yang sudah didokumentasikan di Modul F6 (validasi sesi `completed` + file ada di disk, `throw new Error(...)` kalau tidak, return `Bun.file(session.final_local_path)` dengan header `Content-Disposition: inline`).

**Pelajaran buat sesi berikutnya**: status "✅ Implemented" di `checkpoint.md`/`ARCHITECTURE.md` itu catatan progres, bukan jaminan otomatis kode-nya beneran ada dan benar — kalau ada gejala aneh (404, behavior nggak sesuai dokumen), cek kode aslinya langsung, jangan cuma percaya status di dokumen.

**File berubah**: `src/routes/sessions.ts`.

**Status**: closed.

---

## Frontend Plan (F0–F8) — approved

Hasil diskusi sesi sebelumnya. Rencana ini **sudah di-approve user**, titik mulai teknis adalah Modul F0. Dicatat di sini supaya sesi berikutnya bisa langsung lanjut coding tanpa re-diskusi.

### Flow final frontend

```
HomePage ("Ayo mulai!")
  → TemplateSelectPage (fetch GET /templates, pilih 1, simpan template_id, klik "Lanjut" buka SourceSelectModal — popup di atas /template, bukan route terpisah, lihat Modul F3.1)
      ├─ Kamera → POST /sessions {source, template_id} → LivePreviewPage → CountdownPage → composite → ReviewPage
      └─ Galeri → POST /sessions {source, template_id} → LivePreviewPage (mode file-picker, tanpa live video) → composite → ReviewPage (skip Countdown)
  → ReviewPage (preview final + retake + "Simpan ke Drive" + "Download Hasil", independen, + UploadStatusBadge)
  → DonePage ("Selesai" → reset context → Home)
```

Perubahan urutan dari rencana paling awal: `POST /sessions` dipindah dari `TemplateSelectPage` ke `SourceSelectModal` (baru dipanggil setelah `template_id` **dan** `source` sama-sama diketahui). Tidak ada perubahan kontrak API — cuma titik pemanggilannya.

### Tabel modul

| Modul | Halaman | Perubahan dari rencana awal |
|---|---|---|
| F0 | Pondasi (routing, context, API client, tema) | Tidak berubah — titik mulai teknis. **✅ Sudah diimplementasikan** |
| F1 | `HomePage` | Sekarang murni landing + CTA, tidak lagi berisi `CameraSourceCard`. **✅ Sudah diimplementasikan** |
| F2 | `TemplateSelectPage` | Sama, tapi **tidak lagi** trigger `POST /sessions` di sini — tombol "Lanjut" sekarang membuka `SourceSelectModal`. **✅ Sudah diimplementasikan** |
| F3 | `SourceSelectModal` **(komponen popup, awalnya direncanakan/diimplementasikan sebagai file page baru di route `/source`)** | `CameraSourceCard` disederhanakan jadi 2 kartu (Kamera/Galeri). `POST /sessions` dipanggil di sini. Kartu Kamera berisi info collapsible untuk tips setup (capture card: kabel HDMI, mode clean HDMI, dummy battery; **OBS Virtual Camera**: pastikan sudah "Start Virtual Camera" di OBS). **Direfactor pasca-implementasi awal dari route `/source` jadi modal di atas `/template` — lihat Modul F3.1.** **✅ Sudah diimplementasikan** |
| F4 | `LivePreviewPage` | Sama seperti rencana awal — render beda per source (live video utk Kamera, file-picker utk Galeri). OBS Virtual Camera otomatis ke-cover karena cuma device tambahan di `getUserMedia`, tidak butuh handling khusus. **✅ Sudah diimplementasikan** |
| F5 | `CountdownPage` | Sama, hanya jalur Kamera. **✅ Sudah diimplementasikan** |
| F6 | `ReviewPage` | **Diperluas**: retake + "Simpan ke Google Drive" (`POST /sessions/:id/upload-drive`) + "Download Hasil" (**butuh endpoint baru** `GET /sessions/:id/download` — lihat `ARCHITECTURE.md` bagian "Download hasil") + `UploadStatusBadge` inline. `SaveUploadPage.tsx` (stub lama) dihapus. **✅ Sudah diimplementasikan** |
| F7 | `DonePage` | Sama seperti rencana awal |
| F8 | Polish & edge cases | Sama seperti rencana awal |

**Catatan**: F6 satu-satunya modul yang menyentuh backend (nambah 1 endpoint `GET /sessions/:id/download`) — sisanya murni frontend.

### Keputusan: OBS Virtual Camera didukung, tanpa perubahan backend

User berencana pakai kamera fisik → HDMI/USB ke OBS → OBS "Start Virtual Camera" → browser akses OBS Virtual Camera sebagai device kamera. Analisis:

- **Aman, backend tidak perlu diubah sama sekali.** Dari sudut pandang `getUserMedia`, OBS Virtual Camera cuma device video tambahan yang terdaftar di `navigator.mediaDevices.enumerateDevices()` — persis seperti webcam fisik atau capture card langsung. Backend cuma terima base64 JPEG lewat `POST /capture/webcam`, tidak peduli asal frame.
- Jadi OBS Virtual Camera otomatis ke-cover oleh unified camera flow yang sudah ada di F3/F4, tidak butuh modul atau endpoint terpisah.
- Trade-off praktis (bukan soal keamanan): OBS harus dijalankan manual di background sebelum sesi ("buka OBS → Start Virtual Camera" tiap kali) — reintroduce dependency software tambahan yang sebelumnya coba dihindari waktu pivot dari digiCamControl. Bedanya: OBS jauh lebih mainstream/stabil dan integrasinya lewat device driver standar (DirectShow di Windows), bukan webserver custom yang di-maintain sendiri seperti digiCamControl — risikonya jauh lebih rendah.
- Resolusi OBS Virtual Camera ikut setting canvas OBS (default kadang 1280×720) — kalau butuh hasil lebih tajam, perlu di-set manual di OBS (Settings → Video → Base/Output Resolution).
- Tips setup OBS ini masuk sebagai info collapsible di dalam `SourceSelectModal` (F3) / `LivePreviewPage` (F4), sejajar dengan tips capture card langsung.

**Status**: F0–F8 approved. F0–F6 (+F3.1) sudah diimplementasikan (lihat bagian "Modul F0–F3 — Implementasi frontend", "Modul F3.1", "Modul F4", "Modul F5", dan "Modul F6" di bawah). F7–F8 belum dimulai.

---

## Modul F0–F3 — Implementasi frontend

### Modul F0 — Pondasi frontend

**File**: `frontend/src/api/types.ts`, `frontend/src/api/client.ts`, `frontend/src/context/SessionContext.tsx`, `frontend/src/pages/SourceSelectPage.tsx` (baru saat itu — lihat catatan F3.1, file ini sudah dihapus), `frontend/src/App.tsx`, `frontend/src/main.tsx`, `frontend/src/index.css`, `frontend/index.html`, `frontend/package.json`, `frontend/.env.example`, `backend/src/index.ts`, `backend/package.json`, `backend/.env.example`

- **Temuan sebelum coding**: hasil scan folder asli (`backend.zip`/`frontend.zip`) ternyata beda dari yang tercatat sebelumnya di dokumen ini — frontend **sudah ada scaffold Vite+React** (bukan folder kosong), tapi semua page/component masih stub kosong, belum ada router/context/API client, dan tema Memphis belum di-wire ke CSS. Backend sudah sesuai dokumen, kecuali satu hal yang belum tercatat: **belum ada CORS middleware** — bakal blocking begitu frontend mulai fetch ke backend.
- **API client** (`src/api/client.ts` + `src/api/types.ts`) — wrapper fetch tipis ke semua endpoint backend yang sudah ada (`/templates`, `/sessions`, `/sessions/:id/progress`, `/sessions/:id/composite`, `/sessions/:id/upload-drive`, `/capture/upload`, `/capture/webcam`, `/photos/:id/process`, `/oauth2/status`, `/oauth2/authorize`). Tipe request/response disalin manual dari kode backend asli (bukan dari dokumen), base URL dari `VITE_API_BASE_URL` (default `http://localhost:3000`).
- **SessionContext** (`src/context/SessionContext.tsx`) — state `template`, `source`, `sessionId` dibagi lintas halaman + `reset()` dipanggil `DonePage` sebelum balik ke `HomePage`.
- **Routing** (`src/App.tsx`, `src/main.tsx`) — `react-router-dom` dipasang. Saat F0 awalnya 7 rute sesuai `FLOW.md` (termasuk `/source`); sejak Modul F3.1, rute `/source` dihapus — lihat catatan di Modul F3.1 untuk daftar rute final. Dibungkus `<BrowserRouter>` + `<SessionProvider>` di `main.tsx`.
- **`SourceSelectPage.tsx`** (baru saat F0, sesuai rencana awal Modul F3) — stub di titik ini, diimplementasikan penuh di F3 sebagai halaman/route, lalu **direfactor jadi modal (`SourceSelectModal`) di Modul F3.1** — file page-nya sudah dihapus.
- **`SaveUploadPage.tsx`** (stub lama) sengaja **tidak** di-routing — fungsinya digabung ke `ReviewPage` di F6 nanti, filenya dihapus saat itu juga (belum dihapus sekarang, di luar scope F0).
- **Tema** — palet Memphis dari `theme/tokens.ts` di-wire jadi CSS custom properties di `index.css` (menggantikan tema default Vite ungu), font Fredoka (display) & Inter (body) dimuat lewat Google Fonts link di `index.html`. Dark-mode override lama dihapus (di luar cakupan desain Memphis/Retro Pop yang selalu cerah).
- **CORS (fix backend)** — pasang `@elysiajs/cors` di `backend/src/index.ts`, origin diambil dari env `FRONTEND_ORIGIN` (default `http://localhost:5173`). Tanpa ini, browser bakal block semua request dari Vite dev server ke backend (beda origin).
- **Dependency baru** (butuh install lokal): `react-router-dom` (frontend), `@elysiajs/cors` (backend). Sudah dicek lewat `tsc --noEmit`.

**Status**: closed.

### Modul F1 — HomePage

**File**: `frontend/src/pages/HomePage.tsx`, `frontend/src/pages/HomePage.module.css` (baru)

- Landing statis: branding "Memoire" + CTA besar "Ayo mulai!" → `navigate("/template")`. **Tidak** ada picker sumber kamera (dipindah ke F3).
- Sengaja **tidak** memanggil `SessionContext.reset()` — itu tanggung jawab `DonePage` (F7) sebelum navigate balik ke `/`, bukan tanggung jawab titik masuk statis ini.
- Elemen signature Memphis: 3 blob warna (teal/purple/yellow) blur + animasi float pelan (dimatikan kalau `prefers-reduced-motion`), confetti SVG kecil, mini "photostrip" 3 frame diputar miring sebagai dekorasi, CTA dengan hard-shadow border tebal (hover/active/focus state).

**Status**: closed.

### Modul F2 — TemplateSelectPage

**File**: `frontend/src/pages/TemplateSelectPage.tsx`, `frontend/src/pages/TemplateSelectPage.module.css` (baru), `frontend/src/components/TemplateCard.tsx`, `frontend/src/components/TemplateCard.module.css` (baru)

- Fetch `GET /templates` on mount, render grid 3 kartu (`TemplateCard`). **Tidak** memanggil `POST /sessions` di sini (dipindah ke F3, dipanggil setelah `template_id` + `source` sama-sama diketahui — lihat "Frontend Plan (F0–F8)").
- `TemplateCard` menggambar thumbnail **SVG langsung dari `slot_layout` template** (bukan gambar statis) — jadi preview beneran merepresentasikan bentuk layout asli (strip vertikal vs grid 2x2), pakai `viewBox` dari `canvas_width`/`canvas_height`.
- Preserve pilihan lama dari `SessionContext.template` kalau user balik ke halaman ini.
- CTA "Lanjut →" di bar bawah, disabled sampai ada kartu terpilih. **Sejak Modul F3.1**: klik → `setTemplate()` ke context, lalu buka `SourceSelectModal` (state lokal `modalTemplate`) — bukan lagi `navigate("/source")`.
- Loading state ("Memuat template...") dan error state (pesan dari `ApiError` + tombol "Coba lagi") saat fetch gagal.

**Status**: closed (update perilaku CTA "Lanjut →" tercatat di Modul F3.1).

### Modul F3 — SourceSelectModal (awalnya SourceSelectPage)

**File saat implementasi awal (F3)**: `frontend/src/pages/SourceSelectPage.tsx`, `frontend/src/pages/SourceSelectPage.module.css`, `frontend/src/components/CameraSourceCard.tsx`, `frontend/src/components/CameraSourceCard.module.css`

> File `SourceSelectPage.tsx`/`.module.css` di atas **sudah dihapus** sejak Modul F3.1 (lihat di bawah). Isi bagian ini dipertahankan sebagai riwayat implementasi awal.

- `CameraSourceCard` dibuat **generic** (props `icon`, `title`, `description`, `onSelect`, `tips?`) — 1 komponen dipakai 2x untuk kartu Kamera & Galeri (bukan komponen terpisah per kartu), sesuai rencana "disederhanakan jadi 2 kartu" di "Frontend Plan (F0–F8)". Komponen ini **tidak berubah** saat refactor F3.1 — tetap dipakai apa adanya di dalam modal.
- Kartu **Kamera**: `tips` berisi 1 section collapsible (`<details>`) berisi tips OBS Virtual Camera ("Start Virtual Camera" di OBS) — sesuai FLOW.md step 4.
- Kartu **Galeri**: tanpa `tips`.
- Guard lama: kalau `SessionContext.template` kosong (mis. user landing langsung di `/source` lewat refresh browser tanpa lewat `/template` dulu), redirect balik ke `/template`. **Guard ini dihapus di F3.1** — tidak relevan lagi karena modal cuma bisa terbuka dari `/template`.
- Klik kartu manapun → `POST /sessions` dengan `{ template_id, source }` (`source` selalu `"webcam"` untuk Kamera, `"upload"` untuk Galeri — sesuai keputusan unified camera flow). Hasil `id` dibungkus `Number(...)` sebelum disimpan ke `sessionId` context (defensif terhadap known issue #4 — `bigint` dari `bun:sqlite`), lalu `navigate("/preview")`.
- Loading state per-kartu (kartu lain di-disable selama submit) dan error state kalau `POST /sessions` gagal.

**Status**: closed (lihat Modul F3.1 untuk perubahan struktural pasca-implementasi).

### Modul F3.1 — Refactor: SourceSelectPage (route) → SourceSelectModal (popup)

**File diubah/dihapus/baru**: `frontend/src/App.tsx` (edit), `frontend/src/pages/TemplateSelectPage.tsx` (edit), `frontend/src/components/SourceSelectModal.tsx` (baru), `frontend/src/components/SourceSelectModal.module.css` (baru), `frontend/src/pages/SourceSelectPage.tsx` (dihapus), `frontend/src/pages/SourceSelectPage.module.css` (dihapus)

**Alasan**: permintaan user — pemilihan sumber (Kamera/Galeri) dianggap lebih baik sebagai popup di atas halaman pilih template, bukan halaman/route terpisah, supaya alur berasa lebih ringkas (tidak perlu pindah halaman penuh cuma untuk 1 keputusan singkat).

**Keputusan UX yang diambil** (hasil klarifikasi ke user sebelum coding):
- URL **tetap** `/template` selama modal terbuka (bukan berubah ke `/source`) — modal murni overlay, tidak ada state di URL.
- Refresh browser saat modal terbuka → modal tertutup, balik ke `/template` dari awal (tidak ada usaha preserve state modal via URL/localStorage).
- Gaya visual: modal di tengah layar, backdrop **blur** (`backdrop-filter: blur(6px)`), bukan dim solid biasa.

**Perubahan teknis**:
- `App.tsx` — route `/source` & import `SourceSelectPage` dihapus. Total rute sekarang 6 (bukan 7): `/`, `/template`, `/preview`, `/countdown`, `/review`, `/done`.
- `TemplateSelectPage.tsx` — tombol "Lanjut" tidak lagi `navigate("/source")`. Sekarang `handleContinue()` memanggil `setTemplate(chosen)` lalu `setModalTemplate(chosen)` (state lokal baru), yang merender `<SourceSelectModal template={modalTemplate} onClose={...} />` secara kondisional. Template dilempar sebagai **prop langsung** ke modal (bukan dibaca dari context) supaya tidak bergantung timing async update `SessionContext`.
- `SourceSelectModal.tsx` — isi logic (pilih Kamera/Galeri, `POST /sessions`, error state, loading per-kartu) **identik** dengan `SourceSelectPage` lama. Perbedaan: dibungkus wrapper backdrop+modal, ada tombol close (✕) dan handler klik-backdrop-untuk-nutup, plus listener `Escape` key (semua dinonaktifkan selama `submitting` supaya user tidak menutup modal di tengah request `POST /sessions`). Guard "redirect ke `/template` kalau `template` kosong" yang dulu ada di `SourceSelectPage` **dihapus** — tidak relevan lagi karena modal cuma bisa terbuka dari `/template` setelah template dipilih.
- Navigasi sukses (`POST /sessions` berhasil) tetap sama: `setSource`, `setSessionId`, lalu `navigate("/preview")` — baru di titik ini URL berubah.
- Tidak ada perubahan kontrak API sama sekali — `POST /sessions` tetap dipanggil dengan payload & timing yang sama, cuma cara presentasinya di frontend yang berubah.

**Catatan tambahan (pasca-F3.1, sebelum F4)**: di kode final yang dipakai, `tips` (info collapsible OBS Virtual Camera yang disebut di Modul F3 di atas) **sengaja dikomentari** (`// const CAMERA_TIPS = [...]`, tidak di-pass ke `CameraSourceCard`) dan deskripsi kartu Kamera disederhanakan jadi "Menggunakan kamera yang kamu inginkan melalui browser kamu." — ini **keputusan sengaja dari user**, bukan bug atau kelupaan. `CameraSourceCard` tetap generic & mendukung prop `tips` kalau nanti mau diaktifkan lagi (tinggal uncomment + pass prop-nya).

**Status**: closed.

### Modul F4 — LivePreviewPage

**File**: `frontend/src/context/SessionContext.tsx` (edit), `frontend/src/pages/LivePreviewPage.tsx` (edit — isi stub), `frontend/src/pages/LivePreviewPage.module.css` (baru)

**Pembagian tanggung jawab dengan CountdownPage (F5, belum dikerjakan)** — dicatat di kode sebagai komentar juga:
- **Kamera**: halaman ini cuma urus live preview + pilih device + pilih durasi countdown, lalu handoff ke `/countdown` (device & durasi disimpan di context). Capture frame sungguhan (`POST /capture/webcam`, loop per slot) adalah tanggung jawab `CountdownPage`.
- **Galeri**: FLOW.md step 5 bilang jalur Galeri **tidak** lewat halaman Countdown sama sekali — jadi upload loop penuh (`POST /capture/upload` per slot → composite → `navigate("/review")`) diimplementasikan **lengkap** di modul ini, bukan ditunda ke F5.

**`SessionContext.tsx`** — nambah 2 field baru supaya F5 (`CountdownPage`) bisa langsung lanjut tanpa minta ulang device/durasi ke user:
- `cameraDeviceId: string | null` + `setCameraDeviceId` — diisi `LivePreviewPage` begitu user klik "Ambil gambar".
- `countdownDuration: 3 | 5 | null` + `setCountdownDuration` — idem.
- Keduanya ikut di-clear di `reset()` (dipanggil `DonePage`).

**`LivePreviewPage.tsx`** — guard sama seperti `SourceSelectModal` dulu: kalau `template`/`source`/`sessionId` kosong (refresh browser langsung di `/preview`), redirect ke `/template`. Fetch `GET /sessions/:id/progress` on mount untuk indikator "X/Y foto terisi" di header.

Branch `source === "webcam"` (komponen internal `CameraCapture`):
- `getUserMedia` (pilih device default dulu / `cameraDeviceId` tersimpan dari context kalau ada), attach ke `<video>` (di-mirror `scaleX(-1)` biar terasa natural).
- Device selector (`<select>`) — daftar device baru bisa dapat `label` setelah izin kamera diberikan (`enumerateDevices` dipanggil ulang setelah `getUserMedia` sukses), sesuai keterbatasan browser API.
- Listener `navigator.mediaDevices.devicechange` — kalau device yang lagi dipakai hilang dari daftar (tercabut), tampilkan pesan error & minta pilih device lain. Sesuai edge case "Device Kamera terputus di tengah sesi" di `FLOW.md`.
- Pilih durasi countdown (toggle 3/5 detik, default 3).
- Tombol "Ambil gambar" — disabled sampai stream siap & device kepilih. Klik → simpan `deviceId` + `duration` ke context, `navigate("/countdown")`.
- Error state kalau `getUserMedia` ditolak/gagal (izin browser, device nggak ada) — pesan jelas + tombol "Coba lagi".

Branch `source === "upload"` (komponen internal `GalleryUpload`):
- Input file tersembunyi, dipicu tombol "Pilih foto (N lagi)". Tiap file dipilih → langsung `api.captureUpload(sessionId, file)`, lalu re-fetch progress dari `GET /sessions/:id/progress` (bukan diasumsikan dari response upload, karena `CaptureResult` nggak punya `slot_total`).
- Preview thumbnail lokal pakai `URL.createObjectURL(file)` — feedback visual instan sebelum nunggu response backend kelar (sebenarnya dipasang setelah upload sukses, bukan optimistic, supaya nggak nampilin foto yang gagal ke-upload).
- Begitu `ready_to_composite` dari response progress jadi `true`, otomatis panggil `api.compositeSession(sessionId)` lalu `navigate("/review")` — **tanpa** lewat `/countdown`.
- Error state per-upload (mis. tipe file salah / lebih dari 15MB — divalidasi backend) ditampilkan, tidak menghentikan slot yang sudah kepilih sebelumnya.

**Status**: closed. Capture frame Kamera sungguhan (canvas → base64 → `POST /capture/webcam`) belum diimplementasikan — itu scope Modul F5.

**Catatan terbuka dari user** (belum masuk known issue formal, dicatat supaya nggak lupa): jalur Galeri di F4 sudah *jalan* (bisa pilih & upload foto sampai selesai), tapi flow/UX-nya **belum rapi** — user eksplisit bilang "bisa tapi belum rapih flownya, kita fix nanti". Belum ada detail spesifik apa yang dianggap kurang rapi (perlu ditanyakan/diklarifikasi user di sesi mendatang sebelum dikerjakan). Prioritas: setelah F6/F7 kelar atau kalau user eksplisit minta balik ke ini duluan.

---

### Modul F5 — CountdownPage

**File**: `frontend/src/components/CountdownOverlay.tsx` (edit — isi stub), `frontend/src/components/CountdownOverlay.module.css` (baru), `frontend/src/pages/CountdownPage.tsx` (edit — isi stub), `frontend/src/pages/CountdownPage.module.css` (baru)

Halaman ini **cuma untuk jalur Kamera** — Galeri sudah tuntas duluan di F4 dan langsung ke `/review`, nggak pernah mampir ke sini (lihat catatan pembagian tanggung jawab di Modul F4).

- **Guard**: kalau `template`/`source`/`sessionId` kosong → redirect `/template`. Kalau `source !== "webcam"`, atau `cameraDeviceId`/`countdownDuration` context kosong (belum lewat `LivePreviewPage`) → redirect `/preview`.
- **`CountdownOverlay`** — komponen presentational generic (props `display`, `variant: "number" | "flash" | "message"`), dipakai buat 3 momen berbeda: angka hitung mundur, ikon 📸 pas capture, pesan singkat antar-slot. Animasi bounce/scale di-retrigger tiap value berubah pakai trik `key={display}` (React remount elemen, CSS animation jalan ulang).
- **State machine** (`phase`): `connecting → counting → capturing → between-slots → (ulang per slot) → compositing → navigate("/review")`.
- **`getUserMedia`** pakai `cameraDeviceId` yang tersimpan di context dari `LivePreviewPage` (F4) — user nggak perlu pilih device lagi di sini.
- **Sumber kebenaran progress**: tiap capture loop mulai, ambil `GET /sessions/:id/progress` fresh dari backend (bukan diasumsikan mulai dari 0) — jadi kalau halaman ini di-retry setelah error di tengah jalan, loop lanjut dari slot yang belum terisi, nggak dobel-upload slot yang sudah sukses.
- **Capture frame** — `<video>` digambar ke `<canvas>` sementara, di-**mirror** (`ctx.translate` + `ctx.scale(-1,1)`) sebelum di-`toDataURL("image/jpeg", 0.92)` dan dikirim ke `POST /capture/webcam`. Keputusan mirror: biar hasil fotonya konsisten sama apa yang user lihat di preview (yang juga di-mirror CSS di `LivePreviewPage`/`CountdownPage`), bukan orientasi asli sensor kamera.
- **Guard anti-double-run**: `cancelledRef` (di-set `true` di cleanup effect, dicek di tiap langkah async loop) + `startedRef` (cegah loop keinisiasi dua kali) — antisipasi React `StrictMode` yang di dev mode suka double-invoke effect, yang kalau nggak dijaga bisa bikin 1 slot ke-capture 2x.
- Setelah semua slot terisi: `POST /sessions/:id/composite`, lalu `navigate("/review")`.
- Error state (capture/composite gagal): tombol "Coba lagi" (resume dari progress asli lewat `GET /sessions/:id/progress`, bukan mulai dari nol) atau "Kembali ke preview" (balik ke `/preview` buat ganti device kalau perlu).

**Verifikasi known issue #4** (`lastInsertRowid` bigint): dicoba end-to-end oleh user, jalur Kamera (`POST /capture/webcam`) jalan tanpa error. **Catatan penting**: ini belum berarti issue-nya "fixed" secara struktural — `bun:sqlite` cuma mengembalikan tipe `bigint` kalau row id-nya melebihi `Number.MAX_SAFE_INTEGER`, yang nggak bakal kejadian di database dev dengan jumlah baris kecil. Jadi hasil test ini nggak membuktikan bug-nya nggak ada, cuma membuktikan nggak muncul di kondisi data saat ini. Defensive fix (`Number(result.lastInsertRowid)`) masih belum diterapkan di backend — dipertahankan sebagai known issue terbuka, bukan di-close.

**Status**: closed.

---

### Modul F6 — ReviewPage

**File**: `backend/src/routes/sessions.ts` (edit — endpoint baru), `frontend/src/api/client.ts` (edit), `frontend/src/components/UploadStatusBadge.tsx` (edit — isi stub), `frontend/src/components/UploadStatusBadge.module.css` (baru), `frontend/src/pages/ReviewPage.tsx` (edit — isi stub), `frontend/src/pages/ReviewPage.module.css` (baru), `frontend/src/pages/SaveUploadPage.tsx` (**dihapus**)

Modul ini satu-satunya di F0–F8 yang nyentuh backend selain F0 (CORS) — sesuai yang udah direncanain dari awal di "Frontend Plan (F0–F8)".

**Backend — `GET /sessions/:id/download`** (endpoint baru):
- Validasi: sesi harus ada, `status === "completed"`, dan `final_local_path` harus terisi & filenya beneran ada di disk — kalau salah satu nggak kepenuhi, `throw new Error(...)` (ikut pola error handling yang udah ada di route lain di file ini, bukan bikin pola baru).
- Return `Bun.file(session.final_local_path)` langsung — Elysia otomatis stream file & infer `Content-Type`.
- **Keputusan desain**: header `Content-Disposition` di-set `inline` (bukan `attachment`). Alasannya: `inline` bikin endpoint yang sama bisa dipakai dua-duanya — langsung sebagai `<img src>` di `ReviewPage` (kalau `attachment`, sebagian browser malah nampilin dialog save waktu dipasang di `<img>`, bukan nge-render gambarnya) **dan** sebagai target `fetch()` buat tombol "Download Hasil" (frontend yang trigger save dialog sendiri lewat `fetch → blob → <a download>`, jadi nggak butuh header khusus dari server buat itu). 1 endpoint, 2 kebutuhan, sesuai rencana awal yang cuma minta "1 endpoint baru".

**Frontend — `api/client.ts`**: nambah `getSessionDownloadUrl(sessionId)` — bukan `fetch()` kayak method lain, ini murni **URL builder** (dipakai langsung sebagai `src` attribute atau argumen `fetch()` di kode pemanggilnya).

**Frontend — `UploadStatusBadge.tsx`**: presentational murni, 3 varian (`pending`/`success`/`failed`), nggak nyimpen/manggil logic upload apapun — semua state dikelola `ReviewPage`.

**Frontend — `ReviewPage.tsx`** (bagian paling besar):
- **Guard**: kalau `template`/`source`/`sessionId` kosong → redirect `/template`.
- **Preview**: `<img src={api.getSessionDownloadUrl(sessionId)}>` langsung — nggak ada state loading terpisah, browser yang urus. Ada `onError` fallback kalau gambar gagal dimuat (tombol "Coba lagi" yang cuma reset flag error, browser re-attempt fetch img).
- **Google Drive** (`handleUploadDrive`): cek status koneksi (`GET /oauth2/status`) di mount. Kalau belum konek, tombol berubah jadi "Hubungkan Google Drive" yang buka `/oauth2/authorize` **di tab baru** (`window.open(..., "_blank")`) — sesuai desain backend `oauth.ts` yang emang nutup flow-nya dengan pesan "tab ini boleh ditutup", bukan redirect balik ke frontend. Status di-refresh otomatis pas tab `ReviewPage` ini balik fokus (`window.addEventListener("focus", refreshDriveStatus)`) — jadi begitu user connect Drive di tab sebelah terus balik, tombolnya udah berubah jadi "Simpan ke Google Drive" tanpa perlu refresh manual. Status upload (`UploadStatusBadge`) di-track independen dari status download.
- **Download** (`handleDownload`): independen dari Drive — `fetch` endpoint download → `blob()` → bikin `<a download>` sementara → `.click()` → cleanup (`revokeObjectURL`). State loading/error sendiri, nggak saling ganggu sama upload Drive.
- **Retake** (`handleRetake`) — **simplifikasi yang disengaja**: backend nolak capture baru begitu `sessions.status === 'completed'` (lihat Modul 2 di atas), dan nggak ada endpoint buat "buka kunci"/reset sesi yang udah selesai. Jadi "Ambil ulang" di MVP ini bikin **sesi baru** lewat `POST /sessions` (pakai `template`+`source` yang sama dari context, nggak perlu user pilih ulang), update `sessionId` di context, `navigate("/preview")`. **Bukan** melanjutkan sesi lama. Trade-off: histori Drive/upload sesi lama tetap ke-simpan di DB (nggak ke-overwrite), cuma nggak keliatan lagi di UI karena `sessionId` context udah ganti — dianggap acceptable buat MVP single-user (histori tetap bisa diliat manual lewat `GET /sessions` kalau perlu).
- Tombol "Selesai →" → `navigate("/done")` (F7, masih stub).

**Status**: closed.

---

### Modul F7 — DonePage

**File**: `frontend/src/pages/DonePage.tsx` (edit — isi stub), `frontend/src/pages/DonePage.module.css` (baru)

- **Guard**: kalau `template`/`source`/`sessionId` kosong → redirect `/template`, **tanpa** memanggil `reset()` (redirect ini buat akses langsung/nyasar ke `/done` dengan context kosong dari awal, bukan bagian dari alur selesai normal — jadi tidak boleh ikut mereset apa pun).
- **Preview**: `<img src={api.getSessionDownloadUrl(sessionId)}>`, pola sama persis seperti `ReviewPage` (F6) — sengaja belum manggil `reset()` di `useEffect` mount, supaya gambar sempat kebaca dulu sebelum context-nya dikosongkan. `reset()` baru dipanggil di dalam handler tombol.
- **Tombol "Ambil foto lagi"**: `reset()` lalu `navigate("/template")` — beda dari "Ambil ulang" di `ReviewPage` (yang bikin sesi baru dengan `template`+`source` sama tanpa reset penuh), tombol ini di `DonePage` memang dimaksudkan sebagai sesi yang benar-benar baru dari awal, sesuai `FLOW.md` step 7.
- **Tombol "Selesai"**: `reset()` lalu `navigate("/")` — titik reset resmi ke landing page.
- Styling reuse blob+confetti signature dari `HomePage` (biar landing & closing terasa satu keluarga visual), preview frame miring dengan shadow pink pop mengikuti pola `ReviewPage`.

**Status**: closed.

---

**Ringkasan status implementasi F0–F7 (+F3.1)**: routing, context, API client, tema, CORS backend, dan **seluruh alur inti dari Home sampai Done** sudah jalan end-to-end untuk kedua jalur (Kamera & Galeri) — termasuk preview hasil, simpan ke Google Drive, download langsung, dan layar penutup. Backend punya 1 endpoint tambahan dari rencana awal (`GET /sessions/:id/download`, sempat ada gap dokumentasi-vs-kode — lihat "Known issues — resolved" #5), total endpoint aktif ada di tabel "Endpoint API" di `ARCHITECTURE.md`. F8 (polish & edge cases umum) belum dikerjakan. Modul F9 (border+stiker) sudah di-deliver versi pertamanya — lihat section di bawah — tapi sudah di-supersede oleh revisi v2 setelah user review hasilnya.

---

## Frontend Plan (F9 v1) — Kustomisasi Border & Stiker/Emoji — delivered, lalu di-supersede

> **⚠️ Section ini historis.** Rencana di bawah **sudah di-deliver kodenya secara penuh** (lihat daftar file di akhir section), tapi setelah user lihat hasilnya (kirim screenshot hasil composite + referensi produk sejenis), user minta **2 revisi besar** yang mengubah arsitektur intinya. Rencana revisi ada di section **"Frontend Plan (F9 v2)"** tepat di bawah section ini — v2 itu yang jadi acuan buat coding selanjutnya, BUKAN section ini. Section v1 ini dibiarkan utuh (bukan dihapus/ditulis ulang) sebagai jejak keputusan & basis paham "kenapa v2 berubah dari apa".

Fitur baru di luar rencana F0–F8 awal, diminta user setelah alur inti (Home–Done) selesai, terinspirasi produk photobooth sejenis yang punya border tema + stiker tempel. Rencana sudah didiskusikan lewat beberapa putaran klarifikasi & **di-approve user**, dicatat di sini supaya sesi coding berikutnya bisa langsung eksekusi tanpa re-diskusi. Ringkasan lengkap keputusan produk ada juga di `PRD.md` (bagian fitur 2.1 & riwayat keputusan), detail UI di `UI_DESIGN_AND_TEMPLATES.md` (layar 2.5), detail flow di `FLOW.md` (step 3.5), detail teknis skema/pipeline di `ARCHITECTURE.md`.

### Keputusan yang diambil (hasil tanya-jawab dengan user)

| Poin | Keputusan |
|---|---|
| Frame lama per-template (`frame_asset_path`) | **Diganti total** oleh border style baru — bukan opsi tambahan "tanpa border", semua sesi otomatis punya border (ada default terpilih) |
| Sumber desain border | **SVG generatif di kode** (bukan aset PNG) — `assets/frames/` masih kosong, dan supaya preview di layar edit identik dengan hasil final |
| Scope border | **Per frame** — di-grup pakai `layout_type`+`slot_count` template, bukan global lintas-template maupun per-`template_id` mentah |
| Posisi panel stiker/emoji | Kotak/panel terpisah **di bawah area preview foto** di `CustomizePage`, bukan modal/overlay ngambang |
| Emoji picker | Grid kurasi **~20–30 emoji hardcoded**, **tanpa fetch API** emoji apa pun |
| Resize/rotate stiker | **Handle drag di kanvas** (rotate handle di atas box, resize handle di pojok) — bukan slider angka |
| Overlay saat live preview/countdown | **Ya, real-time** — border+stiker tampil sebagai overlay visual di `LivePreviewPage` & `CountdownPage`, bukan cuma di hasil final. Overlay murni layer frontend; frame capture yang dikirim ke backend tetap bersih tanpa border/stiker |
| Retake bawa border+stiker | **Otomatis kepake lagi** di sesi baru — user tidak diarahkan balik ke `CustomizePage` untuk edit ulang |
| Tombol "Lewati" di `CustomizePage` | **Tidak perlu** — border default otomatis terpilih saat halaman dibuka, tombol "Lanjut →" selalu aktif dari awal |

### Flow baru

```
TemplateSelectPage (klik "Lanjut" → navigate, BUKAN buka modal lagi)
  → CustomizePage (/customize)
      - pilih border style (list difilter sesuai layout_type+slot_count template)
      - tempel stiker/emoji dari panel di bawah preview, edit posisi/ukuran/rotasi via handle
      - klik "Lanjut →" → buka SourceSelectModal (popup, sekarang di atas /customize)
  → SourceSelectModal
      - POST /sessions { template_id, source, border_style_key, decorations }
  → LivePreviewPage (overlay border+stiker real-time)
  → CountdownPage (khusus Kamera, overlay tetap tampil)
  → composite (border+stiker "dibakar" permanen ke gambar oleh backend)
  → ReviewPage (retake bawa border_style_key+decorations yang sama)
  → DonePage
```

### Perubahan skema DB (belum dijalankan)

Tambah 2 kolom ke tabel `sessions`:
- `border_style_key` TEXT, nullable — key ke salah satu gaya border yang di-hardcode di kode (bukan tabel baru, bukan FK — pola sama seperti preset filter `pop`/`pastel`/`bold`/`klasik`).
- `decorations` TEXT, nullable — JSON array `{ type: "sticker" | "emoji", key/char, x, y, size, rotation }[]`, koordinat relatif (0–1) terhadap `canvas_width`/`canvas_height` template.

Migrasi otomatis `migrateAddDecorationColumns()` di `storage/db.ts`, pola sama seperti `migrateAddRawPathColumn()` — kolom default `NULL`, sesi lama tetap valid (composite-nya cuma skip langkah border/decoration kalau kosong).

### Perubahan endpoint

`POST /sessions` — body validator extend, terima `border_style_key` & `decorations` opsional. **Validasi baru**: `border_style_key` yang dikirim harus cocok dengan kombinasi `layout_type`+`slot_count` milik `template_id` yang sama di request — kalau tidak cocok, tolak dengan error jelas (jaga integritas data, antisipasi percobaan manipulasi request langsung ke API).

### Perubahan pipeline compositing

Di `compositePhotostrip()` (`processing/pipeline.ts`), setelah foto disusun ke posisi slot (langkah lama, tidak berubah):
1. Kalau `border_style_key` ada → render border itu jadi SVG di ukuran kanvas sesi ini (`decorations/render.ts`, backend), rasterize via `sharp(Buffer.from(svg))`, composite di atas. `frame_asset_path` template **tidak dipakai lagi** di jalur ini (dibiarkan ada di skema, tidak dihapus).
2. Kalau `decorations` ada isinya → tiap item di-render jadi SVG (stiker: shape langsung; emoji: `<text>` SVG) di posisi/ukuran/rotasi sesuai data (dikonversi dari relatif ke pixel pakai `canvas_width`/`canvas_height`), semua layer + border digabung dalam **satu** pemanggilan `sharp().composite([...])` untuk efisiensi.

### Duplikasi logic SVG frontend ↔ backend (trade-off yang disadari)

Generator SVG border style & stiker/emoji **diduplikasi manual** di dua tempat — `frontend/src/decorations/{borderStyles,stickers}.ts` (dipakai `CustomizePage` buat editor + `DecorationLayer` buat overlay real-time) dan `backend/src/decorations/render.ts` (dipakai `compositePhotostrip` buat hasil final). Ini karena backend (Bun) dan frontend (Vite/browser) dua runtime terpisah tanpa shared package/workspace saat ini. Diterima sebagai trade-off MVP — risikonya kalau logic salah satu sisi diubah, sisi lain harus di-update manual biar preview & hasil final tetap identik. Kalau nanti kebutuhan sinkronisasi makin sering jadi masalah, pertimbangkan migrasi ke npm/pnpm workspace dengan package `shared/`.

### File yang dibuat/diedit (v1 — sudah delivered)

**Baru**: `frontend/src/pages/CustomizePage.tsx`+`.module.css`, `frontend/src/components/DecorationLayer.tsx`+`.module.css` (read-only, dipakai `LivePreviewPage`/`CountdownPage`/basis `CustomizePage`), `frontend/src/components/DecorationEditor.tsx`+`.module.css` (bungkus `DecorationLayer` + handle interaktif, khusus `CustomizePage`), `frontend/src/decorations/catalog.ts` (border+stiker+emoji, duplikat identik di backend & frontend), `backend/src/decorations/render.ts`.

**Diedit**: `frontend/src/App.tsx` (route `/customize`), `frontend/src/pages/TemplateSelectPage.tsx` (tombol Lanjut → navigate, bukan buka modal), `frontend/src/context/SessionContext.tsx` (state `borderStyleKey`+`decorations` + masuk `reset()`), `frontend/src/components/SourceSelectModal.tsx` (kirim payload baru), `frontend/src/pages/LivePreviewPage.tsx` & `CountdownPage.tsx` (pasang `DecorationLayer`), `frontend/src/pages/ReviewPage.tsx` (`handleRetake` bawa border+decorations), `backend/src/storage/db.ts` (migrasi kolom), `backend/src/routes/sessions.ts` (extend body + validasi per `layout_type`+`slot_count`), `backend/src/processing/pipeline.ts` (compositing border+decorations sebagai 1 overlay besar di akhir).

**Status**: ✅ **delivered** — kode ditulis lengkap, disertai validasi logic (catalog.ts di-rasterize pakai `sharp` asli buat mastiin SVG-nya beneran render, bukan cuma lolos syntax check) dan `tsc` strict-mode check (nol error baru dari kode yang ditulis). **Belum pernah dites jalan beneran di browser/`bun run dev`** (nggak ada `bun`/`node_modules` di environment kerja) — user yang nanti coba end-to-end.

**Kenapa di-supersede**: setelah user coba lihat hasilnya (kirim screenshot `memoire-session-*.jpg`) dan bandingin sama referensi produk sejenis (screenshot template border per-foto), user minta:
1. Border seharusnya diterapkan **per-foto (per-slot)**, bukan 1 garis pinggir di keliling seluruh strip — tiap foto punya bentuk/mask sendiri.
2. Flow-nya diubah: stiker/emoji dipindah ke **setelah** foto selesai di-capture, bukan sebelum (di `CustomizePage` lama, stiker/emoji dipilih bareng border SEBELUM capture — sekarang dipisah).

Detail lengkap rencana revisinya ada di section berikut.

---

## Frontend Plan (F9 v2) — Revisi: Border Per-Slot & Stiker/Emoji Pasca-Capture — ✅ delivered

Revisi dari F9 v1 di atas, hasil diskusi ulang dengan user (termasuk 2 putaran klarifikasi lewat `ask_user_input_v0` buat 6 keputusan turunan). **Section inilah yang jadi acuan coding**, bukan F9 v1 di atas. Ringkasan lengkap keputusan produk ada di `PRD.md` (fitur 2.1 & 2.2 + "Riwayat keputusan penting", 3 entri `[Pivot]` terbaru), detail UI di `UI_DESIGN_AND_TEMPLATES.md` (layar 2.5 & 4–6 yang diupdate), detail flow di `FLOW.md` (step 3.5–6 yang diupdate), detail teknis skema/pipeline di `ARCHITECTURE.md` (bagian "Kustomisasi border" & "Live preview & masking video").

### Apa yang berubah dari v1

| Aspek | v1 (delivered, sekarang usang) | v2 (delivered) |
|---|---|---|
| Level penerapan border | 1x ke seluruh canvas (garis pinggir strip) | Per-slot — tiap foto individual di-mask ke bentuk + digambar stroke di tepinya, diulang tiap slot |
| Bentuk border | SVG "dekorasi" digambar di atas canvas jadi | 1 **path SVG ternormalisasi (0–1)** dipakai buat DUA hal: mask (clip foto) + stroke (garis bingkai) |
| Scope daftar border | Difilter per `layout_type`+`slot_count` template | **Global** — berlaku sama ke template apa pun (karena diterapkan seragam per-slot, bukan tergantung proporsi canvas keseluruhan) |
| Kapan stiker/emoji dipilih | Bareng border, SEBELUM capture, di `CustomizePage` | SETELAH foto & composite pertama selesai, opsional, halaman baru `DecoratePage` |
| Stiker custom (bintang/hati/dst) | Bareng border di awal | **Ikut pindah** bareng emoji ke `DecoratePage` (keputusan eksplisit user via `ask_user_input_v0`) |
| Overlay live preview kamera | Garis border di sekeliling kotak video (vibe-check, ukuran generik 400×300, TIDAK akurat proporsinya) | **Video di-mask beneran** pakai CSS `clip-path`, path yang sama dengan render final — kotak preview ikut aspect-ratio slot ASLI dari template |
| `POST /sessions` payload | `template_id`+`source`+`border_style_key`+`decorations` | `decorations` **dicabut** — cuma `template_id`+`source`+`border_style_key` |
| Update decorations | Tidak ada endpoint terpisah (fixed di awal) | Endpoint baru `PATCH /sessions/:id/decorations`, trigger re-composite dari foto asli (bukan tempel manual di atas gambar jadi) |
| `SessionContext.decorations` | State global di context | **Dicabut dari context** — jadi state lokal di `DecoratePage` saja |
| Background di luar shape (kalau shape tidak mengisi penuh kotak slot) | N/A (border v1 nggak masking, jadi nggak ada "area luar shape") | Solid krem/putih dulu (MVP), didesain gampang di-upgrade ke pattern/tema nanti (di luar cakupan MVP saat ini) |

### Keputusan turunan hasil klarifikasi (`ask_user_input_v0`, 2 putaran)

**Putaran 1** (3 pertanyaan, dampak besar):
- Stiker custom (bintang/hati/kucing/dst) → **pindah bareng emoji** ke tahap setelah foto (bukan tetap di awal, bukan juga dihapus).
- Live preview kamera → **video di-mask beneran** (bukan disederhanain jadi badge, bukan juga dihapus overlay-nya sepenuhnya) — pilihan yang secara implementasi paling kompleks dari 3 opsi yang ditawarkan.
- Background di luar shape → **solid dulu**, pattern/tema jadi arah pengembangan lanjutan (bukan cakupan sekarang).

**Keputusan sepihak Claude** (perlu dikonfirmasi user kalau salah, dicatat eksplisit biar nggak kelewat): `DecoratePage` **selalu mulai dari kanvas kosong** tiap dibuka — TIDAK reload/reuse stiker yang mungkin udah pernah ditambah & di-"Terapkan" sebelumnya di sesi yang sama. Kalau user mau bisa "buka lagi & edit stiker yang udah ada" (bukan mulai dari nol tiap kali), perlu ganti jadi: `DecoratePage` fetch `sessions.decorations` yang tersimpan dari API pas mount, alih-alih selalu mulai `[]`.

### Pendekatan teknis border per-slot (mask + stroke dari 1 path)

Satu border style = **satu definisi path SVG**, dalam koordinat ternormalisasi (0–1, bukan pixel absolut kayak v1) — dipakai buat 2 hal dari sumber yang sama (supaya mask & stroke-nya PASTI selaras, nggak mungkin geser):
1. **Mask**: path itu di-rasterize jadi shape putih solid di atas latar transparan → di-composite ke foto yang sudah di-resize pakai blend mode `dest-in` (sharp) → foto ke-clip ke bentuk itu.
2. **Stroke**: path yang SAMA digambar ulang sebagai outline (`fill="none" stroke="..."`) → di-composite di atas hasil masking.

Path ternormalisasi ini dipakai di **3 tempat** dengan sumber logic yang sama:
- Render final backend (`processing/pipeline.ts`, dikalikan `slot_width`/`slot_height` foto asli).
- Preview kanvas `CustomizePage` (tiap slot placeholder di-mask pakai path yang sama).
- CSS `clip-path` di elemen `<video>` `LivePreviewPage`/`CountdownPage` (`<clipPath clipPathUnits="objectBoundingBox">`, path ternormalisasi pas banget cocok sama sistem koordinat `objectBoundingBox` yang juga 0–1).

Karena bentuk shape sekarang seragam per-slot (nggak tergantung proporsi keseluruhan canvas), validasi `border_style_key` di `POST /sessions` disederhanakan jadi **"key ada di daftar"** saja — nggak perlu lagi cek cocok `layout_type`+`slot_count` kayak v1.

### Flow baru (v2)

```
TemplateSelectPage → CustomizePage (/customize, SEKARANG CUMA BORDER — panel stiker/emoji dicabut)
  → SourceSelectModal (popup, POST /sessions { template_id, source, border_style_key } — TANPA decorations)
  → LivePreviewPage / CountdownPage (video di-mask real-time ke shape border via clip-path,
     kotak preview ikut aspect-ratio slot asli template)
  → capture selesai → compositePhotostrip() — tiap slot: resize → mask ke shape → stroke bingkai → tempel
     (decorations masih NULL di titik ini)
  → ReviewPage ("foto selesai") — tombol baru opsional "+ Tambah stiker/emoji"
  → [kalau diklik] DecoratePage baru (/decorate) — background = hasil foto asli (bukan kanvas kosong),
     reuse DecorationEditor (background-nya diganti jadi <img> hasil, bukan SVG border kosong),
     tempel stiker/emoji, klik "Terapkan" → PATCH /sessions/:id/decorations → backend re-run
     compositePhotostrip() (foto SAMA dari raw_path, border SAMA, decorations BARU) → balik ke ReviewPage
     dengan hasil ter-update
  → DonePage
```

### Perubahan skema DB

Kolom `sessions.border_style_key` & `sessions.decorations` **sudah ada** dari v1 (`migrateAddDecorationColumns()` sudah jalan) — TIDAK perlu migrasi baru buat v2. Bedanya cuma KAPAN `decorations` diisi (sekarang belakangan lewat `PATCH`, bukan pas `POST /sessions`).

### Perubahan endpoint

- `POST /sessions` — body validator: **cabut field `decorations`**. Validasi `border_style_key` disederhanakan jadi "ada di daftar global" (drop pengecekan `layout_type`+`slot_count`).
- **Endpoint baru** `PATCH /sessions/:id/decorations` — body `{ decorations: DecorationItem[] }`, update kolom `sessions.decorations`, lalu **paksa re-run** `compositePhotostrip()` (perlu ubah guard idempotent yang sekarang nge-skip kalau `status === 'completed'` — endpoint ini butuh bypass guard itu, khusus dipanggil dari sini).

### Perubahan pipeline compositing

`compositePhotostrip()` di `processing/pipeline.ts` — bagian yang berubah paling besar dari v1:
- **Lama (v1)**: loop semua slot dulu (resize+tempel polos), BARU di akhir 1x overlay besar (border+decorations) di atas hasil gabungan.
- **Baru (v2)**: loop tiap slot SATU PER SATU — resize foto → mask ke shape border (`dest-in`) → stroke bingkai di shape yang sama → baru tempel ke posisi slot. Decorations (stiker/emoji) TETAP di-overlay 1x di akhir seperti v1 (posisinya relatif ke seluruh canvas, jadi tetap masuk akal ditaruh di atas apa pun hasil foto+bordernya).

### Perubahan katalog border (`decorations/catalog.ts`)

Redesain total bagian `BORDER_STYLES` — dari `render(canvasWidth, canvasHeight) => svg markup` (v1) jadi 1 definisi **path SVG ternormalisasi** yang dipakai generate mask & stroke sekaligus (lihat "Pendekatan teknis" di atas). Bagian `STICKERS`/`EMOJI_LIST`/`renderDecorationGlyph` dari v1 **tetap dipakai apa adanya** di `DecoratePage` baru — nggak ada perubahan di situ, cuma pindah tempat pemakaiannya.

### File yang disentuh (v2) — hasil akhir implementasi

**Baru**: `backend/src/decorations/render.ts` fungsi `applyBorderToSlot()` (mask+stroke per-slot, menggantikan bagian border dari `renderDecorationsLayer()` v1); `routes/sessions.ts` handler `PATCH /sessions/:id/decorations`; `frontend/src/components/BorderMask.tsx`+`.module.css` (komponen clip-path — dipakai `LivePreviewPage`, `CountdownPage`, DAN `CustomizePage`, bukan cuma live preview seperti dugaan rencana awal); `frontend/src/pages/DecoratePage.tsx`+`.module.css` (reuse `DecorationEditor`, background gambar hasil bukan SVG kosong); `api/client.ts` method `updateSessionDecorations()`; `api/types.ts` tipe `UpdateDecorationsResponse`.

**Redesain total**: `decorations/catalog.ts` (kedua sisi — border jadi path-based & global, sinkron identik lewat `diff`), `processing/pipeline.ts` (loop per-slot mask+stroke + background canvas final diganti krem `#FAF7F0` sesuai palet, bukan putih polos seperti v1), `CustomizePage.tsx` (hapus panel stiker/emoji, preview kanvas grid per-slot ter-mask pakai `BorderMask`).

**Diedit**: `decorations/render.ts` (`renderDecorationsLayer` disederhanakan — drop param border), `routes/sessions.ts` (drop `decorations` dari `POST`, tambah `PATCH`), `storage/db.ts` (cuma update komentar migrasi, kolom tidak berubah), `LivePreviewPage.tsx`/`CountdownPage.tsx` (video `clip-path` lewat `BorderMask` + aspect-ratio ikut slot asli), `ReviewPage.tsx` (tombol baru "+ Tambah stiker/emoji" + cache-bust `<img>` via `location.state.refreshedAt`), `SessionContext.tsx` (`decorations` dicabut dari context), `SourceSelectModal.tsx` (payload drop `decorations`), `App.tsx` (route `/decorate` baru), `DecorationEditor.tsx` (prop `borderStyleKey` diganti `background: ReactNode` generik).

**Nggak berubah**: skema DB (kolom udah ada dari v1), `STICKERS`/`EMOJI_LIST`/`renderDecorationGlyph` di `catalog.ts`.

### Deviasi dari rencana awal (ditemukan/diputuskan pas coding)

- **`DecorationLayer.tsx` DIHAPUS, bukan "diganti clip-path" seperti dugaan rencana.** Rencana awal nebak komponen ini "masih relevan sebagai basis `DecoratePage` (background gambar, bukan SVG kosong)" — ternyata SETELAH border pindah ke `BorderMask` (live preview) dan `DecorationEditor` digeneralisasi buat terima `background: ReactNode` apa pun (bukan cuma render-nya `DecorationLayer`), `DecorationLayer` kehilangan SEMUA pemanggilnya sekaligus: `LivePreviewPage`/`CountdownPage` sekarang pakai `BorderMask`, `CustomizePage` sekarang pakai `BorderMask` juga (bukan `DecorationLayer` versi `hideDecorations`), dan `DecorationEditor` menggambar tiap item stiker/emoji sendiri (nggak pernah lewat `DecorationLayer` sejak v1). Jadi file + CSS module-nya dihapus daripada dibiarkan jadi dead code. **File `DecorationLayer.module.css` juga ikut dihapus.**
- **`PATCH /sessions/:id/decorations` TIDAK perlu bypass guard idempotent apa pun** — dugaan rencana keliru. Guard "skip kalau `status === 'completed'`" ternyata cuma ada di endpoint `POST /sessions/:id/composite`, BUKAN di dalam fungsi `compositePhotostrip()` itu sendiri (fungsi itu selalu re-generate tanpa syarat). Jadi handler `PATCH` baru cukup panggil `compositePhotostrip(sessionId)` langsung, tanpa parameter/flag `force` apa pun.
- **Background canvas final diganti krem (`#FAF7F0`)** dari putih polos di v1 — konsekuensi logis border per-slot: area di luar shape (mis. `blob-organic`/`scalloped-arch` yang nggak ngisi penuh kotak slot) sekarang benar-benar kelihatan warnanya, jadi disesuaikan ke krem sesuai `UI_DESIGN_AND_TEMPLATES.md` (bukan diputuskan terpisah, cuma belum eksplisit disebut di rencana v2 sebelumnya).
- **`BorderMask` dipakai 3 tempat, bukan cuma live preview** — rencana awal cuma nyebut dipakai `LivePreviewPage`/`CountdownPage`; pas coding, `CustomizePage` juga butuh masking beneran buat preview kanvas per-slotnya (sebelumnya dugaan rencana nyebut "preview kanvas `CustomizePage`" bakal pakai path yang sama tapi belum tentu lewat komponen React yang sama) — ternyata `BorderMask` generik banget (cuma butuh `borderStyleKey` + `children`), jadi dipakai ulang apa adanya di `CustomizePage` juga, bukan reimplementasi terpisah.
- Live preview (`LivePreviewPage`/`CountdownPage`) tetap punya `background: var(--color-ink-black)` di `.previewFrame` (belum diubah) — jadi area di luar shape mask pas live preview (sebelum capture) tetap keliatan HITAM, bukan krem seperti hasil final. Ini belum diputuskan eksplisit — kalau mau konsisten sama hasil final, CSS-nya perlu diupdate ke krem juga, dicatat sebagai item terbuka di "Langkah selanjutnya".

### Validasi yang sudah dijalankan (belum termasuk uji end-to-end nyata)

- Ke-4 border shape (`rounded-classic`, `blob-organic`, `scalloped-arch`, `polaroid-strip`) di-rasterize BENERAN pakai `sharp` asli (bukan cuma type-check) — mask `dest-in` + stroke di foto sample 580×780 non-persegi, hasilnya diperiksa visual & sesuai desain.
- Seluruh `backend/src/**/*.ts` lolos `tsc --strict` (dependency yang belum ke-install di sandbox seperti `bun:sqlite`/`sharp`/`@elysiajs/cors` di-exclude dari hasil, itu bukan indikasi bug).
- Seluruh `frontend/src/**/*.{ts,tsx}` lolos `tsc --strict` + `noUnusedLocals`/`noUnusedParameters` TANPA error sama sekali (pakai `vite-env.d.ts` buatan sendiri buat resolve tipe CSS-module & `import.meta.env`, lalu dibuang lagi setelah validasi — bukan bagian dari deliverable).
- **BELUM dites**: `bun run dev` beneran (backend) + `npm run dev` beneran (frontend) + klik-klik manual di browser. Environment kerja sesi ini nggak punya `bun` maupun GUI browser, cuma Node.js + `sharp`/`typescript` lewat `npm`. Ini prioritas utama sebelum F9 v2 dianggap benar-benar tuntas — lihat "Langkah selanjutnya".

**Status**: ✅ kode selesai ditulis & tervalidasi (lihat di atas), **belum pernah dites jalan beneran end-to-end**. Menunggu smoke-test manual di environment asli user.

---

## Langkah selanjutnya

1. ~~Cleanup kode Modul 6 & 7 obsolete~~ — ✅ selesai (Modul 8).
2. TODO minor sisa dari Modul 8: hapus `DIGICAM_BASE_URL` dari `.env.example`; pertimbangkan rename `src/camera/webcam.ts` ke nama lebih generik.
3. Putuskan kapan membereskan known issue #2 (refresh token plaintext).
4. ~~Mulai coding frontend dari Modul F0~~ — ✅ selesai.
5. ~~Modul F1 (`HomePage`)~~ — ✅ selesai.
6. ~~Modul F2 (`TemplateSelectPage`)~~ — ✅ selesai.
7. ~~Modul F3 (`SourceSelectModal`, awalnya `SourceSelectPage`)~~ — ✅ selesai.
8. ~~Modul F3.1 (refactor `SourceSelectPage` → `SourceSelectModal`)~~ — ✅ selesai.
9. ~~Modul F4 (`LivePreviewPage`)~~ — ✅ selesai. Jalur Galeri sudah tuntas end-to-end sampai `/review`; jalur Kamera baru sampai handoff ke `/countdown`.
10. ~~Verifikasi known issue #4 (`lastInsertRowid` bigint)~~ — ✅ dicoba end-to-end di F5 (kedua jalur capture), tidak ada error muncul. Tetap dicatat sebagai known issue terbuka (bukan di-close) karena risikonya cuma nggak muncul di kondisi data kecil saat ini, bukan berarti bug-nya hilang — lihat detail di known issue #4.
11. ~~Modul F5 (`CountdownPage`)~~ — ✅ selesai. Seluruh alur inti (Kamera & Galeri) sekarang jalan end-to-end sampai `/review` (masih stub).
12. ~~Lanjut Modul F6 (`ReviewPage`)~~ — ✅ selesai. Termasuk endpoint backend baru `GET /sessions/:id/download`.
13. ~~Tambahkan endpoint backend `GET /sessions/:id/download`~~ — ✅ selesai, dikerjakan bareng Modul F6 (bukan terpisah sebelum F6 seperti rencana awal).
14. **Item nyicil dari user (belum ada detail)**: jalur Galeri di `LivePreviewPage` (F4) katanya "jalan tapi belum rapi flownya" — belum ada spesifikasi konkret apa yang mau dirapikan, perlu diklarifikasi dulu ke user sebelum dikerjakan. Dicatat juga di `compact.md`.
15. ~~Lanjut Modul F7 (`DonePage`)~~ — ✅ selesai.
16. ~~Perbaiki known issue #5 (`GET /sessions/:id/download` tercatat implemented tapi kodenya hilang)~~ — ✅ selesai.
17. ~~Lanjut Modul F9 v1~~ — ✅ kode selesai ditulis & disertai validasi (rasterize `sharp` + `tsc` check), tapi **belum pernah dites jalan beneran** (nggak ada `bun`/`node_modules` di environment kerja). **Di-supersede oleh revisi v2** setelah user review hasilnya — lihat langkah 19.
18. Modul F8 (polish & edge cases umum) masih belum dikerjakan — belum ada detail spesifik, prioritas di bawah F9 v2 kecuali user bilang lain.
19. ~~Coding revisi Modul F9 v2 (backend dulu, lalu frontend, sesuai permintaan user)~~ — ✅ selesai. Backend: `decorations/catalog.ts` (border path-based+global), `decorations/render.ts` (`applyBorderToSlot`), `processing/pipeline.ts` (loop per-slot), `routes/sessions.ts` (drop `decorations` dari POST + `PATCH` baru), `storage/db.ts` (komentar). Frontend: `decorations/catalog.ts` (sinkron), `BorderMask.tsx` (baru), `DecorationEditor.tsx` (background generik), `DecorationLayer.tsx` (**dihapus**, lihat "Deviasi dari rencana awal"), `CustomizePage.tsx` (redesain), `DecoratePage.tsx` (baru), `LivePreviewPage.tsx`/`CountdownPage.tsx` (clip-path), `ReviewPage.tsx` (tombol baru), `SessionContext.tsx`/`SourceSelectModal.tsx`/`api/*`/`App.tsx` (penyesuaian payload & routing). Detail lengkap termasuk deviasi dari rencana ada di "Frontend Plan (F9 v2)" di atas.
20. **Prioritas berikutnya**: smoke-test manual F9 v2 end-to-end di environment asli user (`bun run dev` + `npm run dev` + klik-klik di browser beneran) — kode cuma tervalidasi lewat `tsc`+rasterize `sharp` di sandbox, belum pernah benar-benar dijalankan. Poin yang perlu dicek khusus: (a) preview kanvas `CustomizePage` proporsional & tidak distorsi di semua 3 template, (b) video live preview beneran ke-mask rapi di berbagai ukuran layar/aspect-ratio slot, (c) `DecoratePage` → "Terapkan" → gambar di `ReviewPage` beneran ke-refresh (cache-bust jalan), (d) retake bawa `border_style_key` yang benar.
21. **Item terbuka (belum diputuskan)**: warna background `.previewFrame` di `LivePreviewPage`/`CountdownPage` masih hitam (`var(--color-ink-black)`) di area luar shape mask, sedangkan hasil final backend krem (`#FAF7F0`) — belum diputuskan apakah live preview perlu disamakan. Lihat "Deviasi dari rencana awal" di atas.
22. Update `UI_DESIGN_AND_TEMPLATES.md`/`FLOW.md`/`PRD.md`? — **Tidak perlu**, sudah ditulis dari awal sebagai deskripsi rencana final v2 (bukan status implementasi), jadi sudah akurat tanpa perlu diedit lagi saat kode selesai. Cuma `checkpoint.md`/`compact.md`/`ARCHITECTURE.md` yang perlu status "✅"-nya diupdate (sudah, sesi ini).