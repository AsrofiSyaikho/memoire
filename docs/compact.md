# compact.md — konteks project Memoire

Ini ringkasan untuk sesi Claude berikutnya. Baca ini dulu sebelum lanjut kerja di project Memoire.
Untuk detail progres implementasi backend & known issues, baca juga `checkpoint.md`.

## Apa itu Memoire
Software photobooth yang dijalankan **lokal di Windows**, untuk pemakaian **personal** (bukan kiosk publik, bukan komersial saat ini).

## Keputusan stack yang sudah final

**Backend**
- Runtime: Bun
- Framework: Elysia
- Database: SQLite (`bun:sqlite`) — dipilih dibanding MongoDB karena zero-config & cocok single-user lokal
- Sumber DSLR: **HDMI capture card** (bukan digiCamControl — sudah di-pivot, lihat "Keputusan penting" di bawah), dikenali OS sebagai video device, diakses `getUserMedia` sama seperti webcam
- Image processing: `sharp` (frame overlay + filter)
- Storage cloud: Google Drive API (`googleapis`), OAuth2 akun pribadi user, bukan untuk publik/QR sharing
- CORS: `@elysiajs/cors`, origin diizinkan dari env `FRONTEND_ORIGIN` (default `http://localhost:5173`) — wajib supaya Vite dev server bisa fetch ke backend

**Frontend**
- React + Vite
- Routing: `react-router-dom` v7
- Tema UI: **Memphis / Retro Pop** (warna cerah kontras, bentuk geometris playful, vibe 80-90an)

## Konvensi kode
- Nama file TypeScript di backend pakai **camelCase** untuk file util/helper (contoh: `sessionSlots.ts`), konsisten dengan file lain yang sudah ada di `src/`.

## Sumber kamera yang didukung (dengan toggle)
1. DSLR / mirrorless (via **HDMI capture card** — dikenali OS sebagai video device, teknis sama persis dengan webcam)
2. Webcam bawaan/USB (via `getUserMedia`, langsung di browser)
3. Upload gambar dari file lokal

## Keputusan penting: pivot digiCamControl → HDMI capture card
Rencana awal DSLR pakai digiCamControl (software bridge Windows) **dibatalkan**, diganti HDMI capture card, karena software ini tidak butuh kontrol kamera jarak jauh (ISO/aperture/dll). Dampak: DSLR & Webcam sekarang identik secara teknis (`getUserMedia` + endpoint backend sama). Detail lengkap di `PRD.md`, `ARCHITECTURE.md`, dan `checkpoint.md` (bagian "Pivot besar").

## Flow terbaru (lihat FLOW.md untuk detail lengkap)
Landing page ("Ayo mulai!") → **pilih template photostrip** → pilih sumber (Kamera/Galeri, `POST /sessions` dipanggil di sini) → live preview → klik "Ambil gambar" → pilih durasi countdown (**3 atau 5 detik**, khusus Kamera) → capture (sejumlah slot sesuai template) → preview akhir (retake/lanjut) → simpan lokal otomatis + dua aksi independen (Simpan ke Google Drive / Download Hasil) → layar selesai (preview hasil akhir) → kembali ke landing page.

**Catatan UI (baru)**: pemilihan sumber sekarang tampil sebagai **modal/popup** (`SourceSelectModal`) di atas halaman pilih template (`/template`), **bukan** halaman/route terpisah seperti sebelumnya. URL tetap `/template` selama modal terbuka; `POST /sessions` tetap dipanggil di titik yang sama (setelah source dipilih di dalam modal), lalu baru navigate ke `/preview`. Refresh browser saat modal terbuka akan menutup modal (balik ke `/template` kosong) — konsekuensi diterima karena tidak ada state di URL untuk modal ini. Detail implementasi & alasan di `checkpoint.md` (Modul F3.1).

**Sumber Kamera unified**: webcam fisik, DSLR-via-capture-card, dan **OBS Virtual Camera** semuanya digabung jadi satu pilihan "Kamera" di UI (bukan kartu terpisah) — ketiganya sama persis secara teknis (device video di `getUserMedia`), `source` yang dikirim ke backend selalu `webcam`. Tidak ada perubahan backend untuk mendukung OBS Virtual Camera; cukup tips setup collapsible di dalam modal pilih sumber. Detail analisis di `checkpoint.md` bagian "Frontend Plan (F0–F8)".

Catatan: konsep "template photostrip" (layout strip foto, jumlah slot) **sudah** diselaraskan ke `PRD.md`, `ARCHITECTURE.md`, dan `UI_DESIGN_AND_TEMPLATES.md`. Keputusan final:
- 3 template MVP: Vertikal 3 Foto, Vertikal 4 Foto, Grid 2x2
- Template cuma nentuin jumlah slot & susunan layout — **gaya visual border/bingkai TIDAK LAGI melekat tetap per template** (keputusan awal "frame melekat penuh per template" sudah di-supersede oleh fitur border style di Modul F9, lihat section "Kustomisasi border & stiker/emoji" di bawah). `frame_asset_path` di skema `templates` masih ada di DB tapi nggak dipakai lagi.
- Data disimpan di tabel `templates` (SQLite), skema pakai `slot_layout` JSON supaya fleksibel untuk penambahan template ke depan
- Di luar MVP (dicatat untuk konteks masa depan): developer nambah template baru tanpa ubah kode; user custom slot & layout sendiri

## Di luar cakupan MVP
- Mode kiosk publik, multi-user, QR code publik, printer terintegrasi (belum diprioritaskan), dukungan Linux/macOS.

## Dokumen referensi lengkap
- `PRD.md` — requirement & fitur produk
- `ARCHITECTURE.md` — stack teknis, struktur folder, daftar endpoint API
- `FLOW.md` — alur pengguna step-by-step + edge case
- `UI_DESIGN_AND_TEMPLATES.md` — palet warna, tipografi, daftar layar untuk tema Memphis/Retro Pop
- `checkpoint.md` — progres implementasi backend & frontend per modul, known issues, langkah selanjutnya

## Status saat ini

Backend sudah discaffold sesuai `ARCHITECTURE.md` dan dikerjakan modul demi modul (lihat `checkpoint.md` untuk detail):

- ✅ Modul 1 — Image processing pipeline (`applyFilter`, `compositePhotostrip`)
- ✅ Modul 2 — Capture jalur upload (`POST /capture/upload`)
- ✅ Modul 3 — Fix `routes/photos.ts` + guard slot lengkap di `routes/sessions.ts` + endpoint `GET /sessions/:id/progress`
- ✅ Modul 4 — Capture jalur webcam (`camera/webcam.ts`), helper `resolveNextSlot` diekstrak ke `src/utils/sessionSlots.ts`
- ✅ Modul 5 — Google Drive uploader (OAuth2 flow lengkap: `/oauth2/authorize`, `/callback`, `/status` + `uploadToDrive` + persist status ke `sessions`)
- ❌ Modul 6 & 7 — Camera bridge digiCamControl + live view WS: **obsolete**, digantikan HDMI capture card. Kode sudah dihapus.
- ✅ Modul 8 — Cleanup kode Modul 6/7 obsolete (`camera/digicam.ts`, `ws/liveview.ts` dihapus; route `/capture/dslr` & `.use(liveViewWs)` dihapus dari `capture.ts`/`index.ts`). Detail di `checkpoint.md`.

Backend inti (Modul 1–5) selesai, kode obsolete Modul 6/7 sudah dibersihkan (Modul 8). CORS (`@elysiajs/cors`) sudah dipasang di backend supaya bisa diakses dari Vite dev server. TODO minor sisa: hapus `DIGICAM_BASE_URL` dari `.env.example` (dead config), pertimbangkan rename `camera/webcam.ts`.

**Frontend Modul F0–F6 (+F3.1) sudah selesai**:
- **F0** (pondasi) — routing (`react-router-dom`), `SessionContext` (state `template`/`source`/`sessionId`), API client (`src/api/client.ts` + `types.ts`), tema Memphis di-wire ke `index.css` + Google Fonts.
- **F1** (`HomePage`) — landing statis + CTA "Ayo mulai!", elemen signature Memphis (blob animasi, confetti, mini photostrip miring).
- **F2** (`TemplateSelectPage`) — fetch `GET /templates`, grid 3 kartu dengan thumbnail SVG yang digambar dari `slot_layout` asli (bukan gambar statis), CTA "Lanjut →" simpan pilihan ke context lalu buka `SourceSelectModal`.
- **F3** (`SourceSelectModal`) — 2 kartu Kamera/Galeri (`CameraSourceCard` dibuat generic, dipakai 2x), `POST /sessions` dipanggil di sini lalu lanjut ke `/preview`. Tips collapsible OBS Virtual Camera **sengaja dikomentari** di kode final (keputusan user, bukan bug) — deskripsi kartu Kamera disederhanakan.
- **F3.1** (refactor) — `SourceSelectModal` awalnya diimplementasikan sebagai halaman terpisah di route `/source` (`SourceSelectPage`). Atas permintaan user, **direfactor jadi modal/popup** yang muncul di atas `TemplateSelectPage` (`/template`), bukan route terpisah. Route `/source` sudah dihapus dari `App.tsx` — total rute aktif sekarang 6: `/`, `/template`, `/preview`, `/countdown`, `/review`, `/done`.
- **F4** (`LivePreviewPage`) — render beda per source. **Kamera**: live preview `getUserMedia` + device selector + handle device disconnect + pilih durasi countdown, handoff ke `/countdown` lewat context (`cameraDeviceId`, `countdownDuration` — field baru di `SessionContext`). **Galeri**: upload loop penuh (`POST /capture/upload` per slot → composite otomatis begitu semua slot terisi → `navigate("/review")`, skip Countdown sepenuhnya sesuai `FLOW.md`). Catatan terbuka dari user: jalur Galeri sudah *jalan* tapi flow/UX-nya belum rapi — belum dikerjakan, prioritas nanti.
- **F5** (`CountdownPage`) — jalur Kamera saja (Galeri sudah tuntas di F4, nggak pernah mampir ke sini). State machine `counting → capturing → between-slots → composite → /review`, `getUserMedia` pakai `cameraDeviceId` tersimpan dari F4 (nggak minta pilih device lagi), progress fresh dari `GET /sessions/:id/progress` tiap loop mulai (aman di-retry), frame capture di-mirror sebelum dikirim ke `POST /capture/webcam` biar konsisten sama preview. **Dicoba end-to-end user, kedua jalur capture (Kamera & Galeri) jalan tanpa error** — known issue #4 (`bigint`) belum ke-fix secara struktural tapi nggak muncul di kondisi data saat ini (detail di `checkpoint.md`).
- **F6** (`ReviewPage`) — modul terakhir yang nyentuh backend: endpoint baru `GET /sessions/:id/download` (`Content-Disposition: inline`, dipakai dua-duanya buat `<img>` preview *dan* tombol download). Preview hasil, "Simpan ke Google Drive" (cek status koneksi dulu, tombol berubah jadi "Hubungkan" kalau belum, auto-refresh status pas tab balik fokus), "Download Hasil" independen (`fetch → blob → <a download>`), "Ambil ulang" bikin **sesi baru** (bukan lanjutin sesi lama — backend nggak support un-complete sesi). `SaveUploadPage.tsx` (stub lama) dihapus.

Konvensi frontend yang disepakati: komponen React **PascalCase**, util/helper **camelCase**, CSS Module co-located satu folder dengan komponennya. Detail implementasi lengkap tiap modul ada di `checkpoint.md` bagian "Modul F0–F3 — Implementasi frontend", "Modul F3.1", "Modul F4", "Modul F5", dan "Modul F6".

Ringkasan flow F0–F8 (sudah di-approve, lihat tabel modul lengkap di `checkpoint.md`): `HomePage → TemplateSelectPage (klik "Lanjut" buka SourceSelectModal, popup di atas /template, POST /sessions di sini) → LivePreviewPage → CountdownPage (khusus Kamera) → ReviewPage (retake, Simpan ke Drive, Download Hasil) → DonePage`. Seluruh alur inti dari Home sampai Review sekarang jalan end-to-end untuk kedua jalur (Kamera & Galeri) — cuma `DonePage` (F7) yang masih stub.

**Modul F7 (`DonePage`) sudah selesai** — ucapan penutup, preview photostrip final (reuse pola `getSessionDownloadUrl` dari F6), tombol "Ambil foto lagi" (reset context, `navigate("/template")`) dan "Selesai" (reset context, `navigate("/")`). Dengan ini seluruh alur inti F0–F7 (Home sampai Done) sudah lengkap.

**Bug ditemukan & sudah dibenerin**: `checkpoint.md` sempat nyatet `GET /sessions/:id/download` sebagai "✅ Implemented" di Modul F6, tapi ternyata route-nya nggak pernah beneran ditulis di `routes/sessions.ts` — cuma tercatat selesai di dokumentasi, kodenya nggak ada. Ini nyebabin gambar hasil di `ReviewPage`/`DonePage` selalu gagal muat (404). Sudah ditambahkan endpoint yang hilang itu (validasi sesi `completed` + file ada di disk, return `Bun.file()` dengan header `Content-Disposition: inline`). **Pelajaran buat sesi berikutnya**: jangan asumsikan status "✅ Implemented" di dokumen otomatis akurat — kalau ada gejala aneh, cek kodenya langsung.

**Item nyicil dari user yang masih belum dikerjakan**: rapikan flow/UX jalur Galeri di F4 (belum ada detail spesifik, perlu klarifikasi user dulu).

## Fitur: Kustomisasi border & stiker/emoji — Modul F9 (v1 dikerjakan, v2 sudah di-deliver)

### F9 v1 — sudah di-deliver, TERNYATA butuh revisi besar

User minta fitur nambah border/frame bertema + stiker/emoji ke photostrip, terinspirasi produk photobooth sejenis. Rencana v1 didiskusikan, di-approve, **dan sudah dikerjakan sampai selesai** (kode dikirim sebagai `src_backend.zip` + `src_frontend.zip`) dengan desain sebagai berikut:

- Flow: `TemplateSelectPage` → `CustomizePage` (`/customize`, pilih border STYLE + tempel stiker/emoji sekaligus) → `SourceSelectModal` (popup, `POST /sessions` bawa `template_id`+`source`+`border_style_key`+`decorations`) → capture → composite → Review → Done.
- Border: 1 SVG digambar **di keliling seluruh canvas** (bukan per-foto), di-scope per frame lewat `layout_type`+`slot_count`.
- Stiker/emoji: ditempel di tahap `CustomizePage`, SEBELUM foto diambil, pakai handle drag di kanvas.
- Overlay real-time di `LivePreviewPage`/`CountdownPage`: garis border digambar di sekeliling kotak preview video (vibe-check kasar, ukuran kanvas overlay generik 400×300, bukan ukuran asli).

**User review hasilnya (kirim screenshot) dan minta 2 revisi besar** — lihat "F9 v2" di bawah. v1 di atas **sudah supersede**, tapi kodenya nggak dihapus/ditulis ulang dari nol — jadi basis buat revisi v2.

### F9 v2 — revisi sudah di-deliver (backend & frontend)

Dua perubahan utama diminta user (dengan referensi gambar template photostrip dari produk lain yang tiap fotonya punya bingkai/shape sendiri-sendiri):

**1. Border per-foto (per-slot), bukan per-canvas.** Tiap slot foto sekarang punya bentuknya sendiri (blob organik, arch/scalloped, rounded classic, polaroid-strip) — foto di-mask ke bentuk itu, bukan cuma dikasih garis pinggir persegi. Konsekuensi:
   - Katalog border didesain ulang: dari `render(canvasWidth, canvasHeight)` jadi 1 definisi **path SVG ternormalisasi (koordinat 0..1)** yang dipakai buat DUA hal — mask (clip foto ke bentuk itu) dan stroke (garis bingkai di sepanjang tepi bentuk yang sama). Path yang sama dipakai backend (dikali slot_width/slot_height asli) dan frontend (buat CSS `clip-path`).
   - **Border style jadi daftar GLOBAL**, nggak di-filter per `layout_type`+`slot_count` lagi (nggak relevan lagi — bentuk shape diterapkan seragam ke tiap slot, apa pun bentuk keseluruhan template-nya). Ini simplifikasi dari validasi v1.
   - Backend `compositePhotostrip()`: urutan tiap slot berubah dari *resize→tempel* jadi *resize→mask ke shape (sharp blend `dest-in`)→gambar stroke→tempel*.
   - **Live preview kamera beneran di-mask** (keputusan eksplisit user, bukan opsi yang lebih simpel) — video di-`clip-path` pakai SVG `<clipPath clipPathUnits="objectBoundingBox">` di CSS, stroke digambar terpisah sebagai overlay tipis di atasnya. Konsekuensinya: kotak preview kamera (`LivePreviewPage`/`CountdownPage`) sekarang ikut aspect-ratio SLOT ASLI dari `template.slot_layout` (bukan kotak generik 4:3 kayak v1).
   - Background di luar shape (kalau shape nggak ngisi penuh kotak slot, mis. blob) — **solid warna cream/putih dulu** untuk sekarang, didesain supaya gampang di-upgrade ke pattern/tema per border style nanti (bukan hardcode, tapi belum dikerjakan sekarang).

**2. Stiker & emoji pindah ke SETELAH foto selesai**, bukan lagi di `CustomizePage` (yang sekarang isinya border SAJA). Flow baru:
   ```
   Template → Customize (border doang) → Source → Capture → composite (foto+border per-slot) →
   ReviewPage ("foto selesai") → tombol baru "+ Tambah stiker/emoji" (OPSIONAL) →
   [kalau diklik] DecoratePage baru (background = hasil foto asli, reuse DecorationEditor,
   tempel stiker/emoji) → "Terapkan" → backend re-composite → balik ke ReviewPage → Done
   ```
   - Kabar baik: backend **nggak butuh pipeline baru** buat ini — `compositePhotostrip()` yang sama dipanggil ULANG kapan saja decorations di-update (foto mentah tetap disimpan di `raw_path`, jadi regenerate murah & akurat, pola sama kayak filter yang udah ada).
   - `POST /sessions` sekarang **drop field `decorations`** (cuma bawa `border_style_key`). Endpoint baru `PATCH /sessions/:id/decorations` — update kolom + trigger re-composite paksa (perlu longgarin guard idempotent yang lama).
   - `SessionContext`: field `decorations` **dicabut dari context** — sekarang state lokal di `DecoratePage` aja (nggak dibutuhin halaman manapun sebelum foto selesai).
   - Keputusan sepihak (perlu dikonfirmasi user kalau salah): `DecoratePage` selalu mulai kosong tiap dibuka (bukan reload stiker yang mungkin udah pernah ditambah sebelumnya di sesi yang sama).

**File yang disentuh buat revisi v2** (detail lengkap + deviasi dari rencana ada di `checkpoint.md`): `decorations/catalog.ts` (redesain total, path-based, kedua sisi), `decorations/render.ts` (`applyBorderToSlot` baru), `processing/pipeline.ts` (loop per-slot mask+stroke, background canvas final diganti krem), `routes/sessions.ts` (drop `decorations` dari POST, endpoint `PATCH` baru — ternyata TIDAK perlu bypass guard idempotent apa pun, guard-nya cuma ada di endpoint `POST /composite`), `CustomizePage.tsx` (hapus panel stiker/emoji, preview kanvas grid per-slot ter-mask), `LivePreviewPage.tsx`/`CountdownPage.tsx` (video clip-path lewat komponen baru `BorderMask.tsx`), halaman baru `DecoratePage.tsx`, `ReviewPage.tsx` (tombol baru + cache-bust gambar), `SessionContext.tsx` (drop `decorations`). **Deviasi terbesar dari rencana**: `DecorationLayer.tsx` (komponen v1) **dihapus total** — bukan "diganti clip-path" seperti dugaan rencana awal, karena ternyata sudah tidak ada satupun pemanggilnya lagi setelah `BorderMask` & `DecorationEditor` (background generik) menggantikan perannya di semua tempat.

**Status**: kode F9 v2 **selesai ditulis** (backend & frontend) dan **tervalidasi** — ke-4 border shape di-rasterize beneran pakai `sharp` asli (hasilnya sesuai desain), seluruh kode lolos `tsc --strict` tanpa error. **Belum pernah dites jalan beneran end-to-end** (`bun run dev`/`npm run dev`/klik di browser) karena environment kerja sesi ini nggak punya `bun` atau GUI browser — smoke-test manual di environment asli user jadi prioritas berikutnya. Detail lengkap termasuk semua deviasi dari rencana ada di `checkpoint.md` bagian "Frontend Plan (F9 v2)".

## Known issue closed

Kolom `photos.raw_path` sudah ditambahkan (terpisah dari `local_path`) — filter sekarang selalu diproses dari raw asli, jadi ganti-ganti filter (dianggap preview) tidak lagi degradasi kualitas. Migrasi otomatis untuk DB lama sudah termasuk.

**Known issue terbuka**:
- Refresh token Google Drive masih disimpan plaintext di tabel `settings` — risiko rendah untuk MVP single-user lokal, tapi perlu dibereskan sebelum distribusi ke user lain.
- `lastInsertRowid` (bigint) dari `bun:sqlite` berpotensi bikin `JSON.stringify` throw di response `/capture/upload` & `/capture/webcam` — ditemukan saat review kontrak API untuk Modul F0, belum diverifikasi/belum diperbaiki.

Detail kedua isu ini ada di `checkpoint.md`.