# Flow — Memoire

## Alur pengguna utama

```
1. Buka aplikasi (localhost, frontend + backend jalan bareng)
2. Landing page → tombol "Ayo mulai!"
3. Pilih template photostrip
3.5. Kustomisasi border (halaman tersendiri, /customize) — CUMA border, bukan stiker/emoji lagi
   ├─ Pilih border style (daftar global, tidak lagi difilter per-frame — lihat catatan di step 3.5)
   └─ Klik "Lanjut →" → lanjut ke step 4
4. Pilih sumber: Kamera atau Galeri (tampil sebagai popup/modal di atas layar kustomisasi, bukan halaman terpisah)
   ├─ Kamera → sesi dibuat (POST /sessions dengan template_id + source + border_style_key) → live preview aktif, video di-mask real-time ke border style
   └─ Galeri → sesi dibuat (POST /sessions, payload sama) → langsung ke file picker (tanpa live preview)
5. Klik "Ambil gambar" (khusus Kamera)
   ├─ Kamera → pilih durasi countdown (3 atau 5 detik) → countdown (video tetap di-mask) → capture
   └─ Galeri → langsung lompat ke step 6 setelah file dipilih
6. Layar review — "foto selesai"
   ├─ Retake → sesi baru dengan template+source+border_style_key yang sama (langsung lanjut, tidak balik ke step 3.5)
   ├─ Preview photostrip final (tiap foto sudah di-mask ke border style per-slot oleh backend) + dua aksi independen (boleh keduanya):
   │      ├─ "Simpan ke Google Drive" → upload, status sukses/gagal ditampilkan
   │      └─ "Download Hasil" → unduh file langsung ke device user lewat browser
   └─ Tombol opsional "+ Tambah stiker/emoji" → step 6.5
6.5. [Opsional] Tambah stiker/emoji (halaman baru, /decorate)
   ├─ Kanvas menampilkan HASIL FOTO ASLI sebagai latar (bukan kanvas kosong)
   ├─ Tempel stiker/emoji, atur posisi/ukuran/rotasi pakai handle di kanvas
   └─ Klik "Terapkan" → backend generate ulang photostrip final (foto+border+stiker/emoji sekaligus) → balik ke step 6 dengan hasil terbaru
7. Layar selesai
   ├─ Tampilkan preview foto hasil akhir
   └─ Tombol "Selesai" → kembali ke step 2 (landing page), atau "Ambil foto lagi" → sesi baru dari step 3
```

## Detail per tahap

### 1. Buka aplikasi
- Frontend (React/Vite) dan backend (Elysia/Bun) berjalan lokal, diakses lewat browser di `localhost`.

### 2. Landing page
- Halaman awal statis dengan branding Memoire (tema Memphis/Retro Pop) dan satu CTA utama: **"Ayo mulai!"**.
- Selalu jadi titik reset setelah sesi selesai (lihat step 7).

### 3. Pilih template photostrip
- User memilih layout strip foto (jumlah slot foto, susunan vertikal/horizontal, gaya bingkai) dari 3 pilihan MVP.
- Dipilih **sebelum** sumber kamera/galeri — urutan ini flip dari versi dokumen sebelumnya. Backend tidak terpengaruh: `POST /sessions` tetap terima `{ source, template_id }` sekaligus, cuma titik pemanggilannya sekarang di step 4 (setelah source juga diketahui), bukan di step ini.
- `template_id` disimpan di state sesi frontend, belum ada request ke backend selain `GET /templates` untuk menampilkan pilihan.
- Klik "Lanjut →" di layar ini **tidak berpindah halaman** — membuka popup/modal step 4 di atas layar yang sama (URL tetap di layar pilih template). Lihat catatan presentasi di step 4.

### 3.5. Kustomisasi border

*(Direvisi — sebelumnya bernama "Kustomisasi border & stiker/emoji" dan termasuk panel stiker/emoji. Stiker/emoji sekarang dipindah ke SETELAH foto selesai, lihat step 6.5. Lihat riwayat keputusan di `PRD.md` & `checkpoint.md` untuk alasan pivot ini.)*

- Halaman tersendiri di route `/customize` (bukan modal — beda dari step 4 yang popup, karena butuh ruang kanvas yang cukup).
- Klik "Lanjut →" di layar pilih template (step 3) sekarang membawa ke halaman ini (bukan langsung membuka popup pilih sumber seperti sebelumnya).
- **Border sekarang berlaku per-foto (per-slot), bukan 1 garis pinggir di keliling seluruh strip.** Satu border style = satu bentuk (shape) yang dipakai untuk (a) memotong/mask foto ke bentuk itu dan (b) menggambar garis bingkai di sepanjang tepi bentuk yang sama — bentuk yang sama diulang di tiap slot template.
- **Kanvas preview**: menampilkan layout template yang dipilih, dengan tiap slot placeholder sudah dipotong ke bentuk border style yang sedang aktif (bukan cuma kotak polos + garis pinggir seperti versi sebelumnya).
- **Panel pilih border style**: karena bentuk shape sekarang diterapkan seragam per-slot (bukan tergantung proporsi keseluruhan canvas), daftar border style **bersifat global** — tidak lagi difilter per kombinasi `layout_type`+`slot_count` seperti versi sebelumnya (itu jadi tidak relevan sejak border pindah dari level-canvas ke level-slot). Satu border otomatis terpilih sebagai default begitu halaman ini dibuka, supaya user bisa langsung klik "Lanjut →" tanpa wajib memilih dulu.
- Area di luar bentuk shape (kalau shape tidak mengisi penuh kotak slot, mis. bentuk organik/blob) untuk sekarang diisi warna solid krem/putih — arah pengembangan lanjutan (pattern/tema per border style) dicatat di `PRD.md`, bukan cakupan MVP saat ini.
- Klik "Lanjut →" membawa ke step 4 (popup pilih sumber), sekarang muncul di atas halaman `/customize` ini.

### 4. Pilih sumber: Kamera atau Galeri
- **Presentasi UI**: step ini tampil sebagai **popup/modal** di atas layar kustomisasi border (step 3.5) — dipindah dari sebelumnya di atas layar pilih template, karena sekarang ada step 3.5 di antaranya. Backdrop di belakang modal diberi efek blur. Modal bisa ditutup lewat tombol close, klik area backdrop, atau tombol Escape — kalau ditutup, user kembali ke layar kustomisasi dengan pilihan template/border tetap tersimpan (bisa buka lagi popup ini kapan saja lewat "Lanjut →"). Refresh browser saat popup terbuka akan menutup popup (kembali ke layar kustomisasi dari awal, state template/border ikut hilang karena disimpan di memory frontend bukan URL).
- **Kamera** — mencakup webcam bawaan/USB, DSLR/mirrorless via HDMI capture card, atau OBS Virtual Camera. Ketiganya sama persis secara teknis: device video apapun yang terdaftar di `getUserMedia`, dipilih user dari daftar device browser. Popup ini **dirancang** untuk menampilkan tips setup relevan sebagai info collapsible (capture card: cek kabel HDMI, mode clean HDMI, dummy battery; OBS: pastikan Virtual Camera sudah di-Start) — bukan pilihan kategori terpisah seperti sebelumnya.
  - **Catatan status implementasi**: di kode yang berjalan saat ini, tips collapsible ini **sengaja dinonaktifkan** (dikomentari) atas keputusan user — kartu Kamera sementara cuma menampilkan deskripsi singkat ("Menggunakan kamera yang kamu inginkan melalui browser kamu.") tanpa tips setup. Desain di atas tetap dipertahankan sebagai rencana/intent kalau mau diaktifkan kembali nanti (komponennya, `CameraSourceCard`, masih generic dan mendukung prop `tips`). Detail keputusan & cara mengaktifkan kembali ada di `checkpoint.md` Modul F3.1.
- **Galeri** — upload gambar dari file lokal, tidak ada live preview.
- Begitu source dipilih, `POST /sessions` dipanggil dengan `template_id` (dari step 3) + `source` (nilai `webcam` untuk jalur Kamera manapun, `upload` untuk Galeri) + `border_style_key` (dari step 3.5) → dapat `session_id`. **Setelah `POST /sessions` berhasil, barulah frontend berpindah halaman** (navigasi ke layar live preview/step 5) — popup ditutup otomatis di titik ini.
- **Live preview** (khusus Kamera): `getUserMedia` di browser dengan device yang dipilih user dari daftar. Indikator kecil menunjukkan template yang dipilih (nama + slot ke berapa yang akan diambil), dari `GET /sessions/:id/progress`. **Video preview di-mask real-time ke bentuk border style yang dipilih di step 3.5** lewat CSS `clip-path` (path SVG yang sama dengan yang dipakai render final di backend) — bukan lagi overlay garis "vibe-check" seperti versi sebelumnya. Kotak preview kamera mengikuti aspect-ratio slot foto asli dari template (bukan kotak generik 4:3), supaya masking-nya proporsional. Masking ini murni efek visual browser; frame mentah yang dikirim ke backend saat capture (lihat step 5) tetap foto utuh tanpa masking.

### 5. Ambil gambar
- Tombol **"Ambil gambar"** memicu:
  - Untuk Kamera: user pilih durasi countdown (**3 detik** atau **5 detik**) sebelum capture.
  - Countdown berjalan → capture diambil sesuai jumlah slot yang dibutuhkan template photostrip (bisa lebih dari satu kali capture berurutan kalau template butuh beberapa foto). Frame diambil dari `<canvas>` browser lalu dikirim ke backend (`POST /capture/webcam`) — **frame utuh tanpa masking**, karena masking video di step 4 itu cuma efek visual `clip-path` di atas elemen `<video>`, bukan bagian dari apa yang digambar ke `<canvas>` capture. Masking sungguhan (permanen) baru terjadi di backend saat proses composite (lihat step 6).
  - Untuk Galeri: begitu file dipilih, langsung lompat ke step 6 tanpa countdown (lewat `POST /capture/upload`).
- Setelah semua slot terisi (`ready_to_composite` dari `GET /sessions/:id/progress`), frontend panggil `POST /sessions/:id/composite` lalu lanjut ke step 6.

### 6. Review — "foto selesai"
- Menampilkan hasil composite: tiap foto sudah di-mask ke bentuk border style (dari step 3.5) dan digambar garis bingkai di tepinya, disusun sesuai layout template (step 3).
- **Retake**: kembali ke live preview/file-picker (step 4) atau langsung ke pengambilan ulang (step 5), tergantung apakah user cuma mau ulang capture atau mau ganti sumber/template juga. Border style yang sudah dipilih di step 3.5 **otomatis terbawa** ke sesi retake — user tidak diarahkan balik ke step 3.5 untuk mengedit ulang.
- **Dua aksi independen** (boleh diklik keduanya, tidak saling meniadakan):
  - **Simpan ke Google Drive** → `POST /sessions/:id/upload-drive`, status ditampilkan lewat badge (pending/sukses/gagal). Kalau akun belum terhubung, arahkan ke `GET /oauth2/authorize` dulu.
  - **Download Hasil** → unduh file photostrip final langsung ke device user (`GET /sessions/:id/download`).
- Photostrip final **selalu** sudah tersimpan otomatis di folder lokal server sejak proses composite (step 5) selesai — kedua aksi di atas cuma soal mengirim salinan ke tempat lain (Drive) atau ke device user (download), bukan prasyarat supaya file lokal tersimpan.
- **Tombol opsional "+ Tambah stiker/emoji"** — membawa ke step 6.5. Sepenuhnya opsional, user boleh langsung ke step 7 tanpa pernah menyentuh ini.

### 6.5. [Opsional] Tambah stiker/emoji

*(Baru — dipindah dari step 3.5 versi sebelumnya. Lihat riwayat keputusan di `PRD.md` & `checkpoint.md` untuk alasan pivot ini: user mau lihat hasil foto dulu sebelum mikirin posisi stiker.)*

- Halaman baru (mis. route `/decorate`), diakses dari tombol opsional di step 6.
- **Kanvas menampilkan hasil foto asli (dari step 6) sebagai latar belakang** — bukan kanvas kosong/placeholder seperti versi awal, karena stiker/emoji ditempel setelah tahu komposisi foto sebenarnya.
- Panel stiker & emoji: set stiker default (ikon bertema Memphis) dan grid emoji kurasi (~20–30 emoji populer, tanpa fetch API) — sama seperti rencana awal, cuma sekarang muncul di sini bukan di step 3.5.
- Tap salah satu untuk menempelkannya ke tengah kanvas. Tap sekali item yang sudah ditempel untuk memilih → muncul bounding box dengan handle rotate (drag muter) dan handle resize (drag di pojok, jarak dari titik tengah jadi faktor skala) + tombol hapus kecil di pojok box — interaksi sama persis seperti rencana awal.
- Klik **"Terapkan"** mengirim daftar stiker/emoji ke backend, yang men-generate ulang photostrip final (foto + border + stiker/emoji sekaligus dalam satu proses composite) — bukan menempel manual di atas gambar jadi, supaya kualitas & konsistensi terjaga (proses ini identik dengan compositing pertama di step 6, cuma dipanggil ulang dengan data decorations terbaru).
- Setelah berhasil, kembali ke step 6 dengan preview yang sudah ter-update.
- Membuka halaman ini lagi (mis. mau edit ulang stiker) **mulai dari kosong**, bukan reload stiker yang sebelumnya pernah ditambah — keputusan sengaja untuk kesederhanaan MVP (dicatat di `checkpoint.md`, bisa diubah nanti kalau dibutuhkan).

### 7. Selesai
- Tampilkan preview foto hasil akhir (photostrip lengkap) sebagai penutup sesi.
- Tombol **"Selesai"** membawa kembali ke landing page (step 2), reset semua state sesi, siap untuk sesi berikutnya.

## Edge cases yang perlu ditangani

| Situasi | Penanganan |
|---|---|
| Device Kamera (webcam/capture card/OBS Virtual Camera) terputus di tengah sesi | Terdeteksi lewat `navigator.mediaDevices.ondevicechange` di browser (device video hilang dari daftar) — tampilkan notifikasi, tawarkan pilih ulang device |
| Capture card / kamera tidak terdeteksi sebagai video device | Tampilkan instruksi singkat: cek kabel HDMI & USB capture card tersambung, kamera dalam mode HDMI output bersih, driver capture card terinstal di Windows |
| OBS Virtual Camera dipilih tapi belum di-Start di OBS | Tampilkan instruksi singkat: buka OBS → Start Virtual Camera, lalu refresh daftar device di browser. **Catatan**: instruksi ini bagian dari tips collapsible yang saat ini dinonaktifkan di implementasi (lihat step 4) — device tetap bisa dipilih dari daftar seperti biasa, cuma tips-nya belum ditampilkan di UI. |
| Upload file bukan gambar / rusak | Validasi tipe & ukuran file, tolak dengan pesan jelas |
| Google Drive gagal upload | File tetap aman di folder lokal server (sudah tersimpan otomatis sejak composite) — tampilkan status gagal, sediakan tombol retry |
| Download Hasil gagal (mis. network error saat fetch file) | Tampilkan pesan error, sediakan tombol coba lagi; tidak memengaruhi status upload Drive (dua aksi independen) |
| Template photostrip butuh banyak slot foto | Countdown otomatis berulang tiap slot, dengan indikator slot ke berapa yang sedang diambil |
| User retake berkali-kali | Tidak perlu limit di MVP, cukup histori retake tidak disimpan permanen |
| User refresh browser saat popup pilih sumber (step 4) terbuka | Popup tertutup, kembali ke layar kustomisasi (step 3.5) dari awal — pilihan template/border sebelumnya ikut hilang karena state ada di memory frontend, bukan URL. Bukan bug, konsekuensi yang diterima dari desain modal ini. |
| User tidak pernah menyentuh panel border di step 3.5 | Border default sudah otomatis terpilih saat halaman dibuka, jadi user tetap bisa langsung klik "Lanjut →" tanpa aksi tambahan — tidak perlu tombol "Lewati" terpisah. |
| User buka halaman "+ Tambah stiker/emoji" (step 6.5) lebih dari sekali (mis. mau edit ulang) | Kanvas mulai dari kosong tiap kali dibuka, TIDAK reload stiker yang sebelumnya sempat ditambah & diterapkan — keputusan sengaja untuk kesederhanaan MVP, dicatat di `checkpoint.md`. Kalau user klik "Terapkan" lagi, backend generate ulang dari foto+border asli + stiker baru (bukan numpuk di atas stiker lama). |
| Server berusaha composite sesi dengan `border_style_key` yang tidak ada di daftar border style yang valid (mis. data korup atau percobaan manipulasi request) | Backend menolak di `POST /sessions` dengan pesan error jelas, tidak menyimpan sesi dengan `border_style_key` yang tidak valid. |

> **Catatan histori**: edge case "digiCamControl belum jalan/tidak terdeteksi" dan pembedaan kategori "DSLR" vs "Webcam" di UI dari versi dokumen sebelumnya sudah tidak relevan — sumber Kamera sekarang satu jalur unified untuk device video apapun. Detail histori keputusan ada di `checkpoint.md` dan `PRD.md`.

> **Catatan histori (UI)**: step 4 di atas awalnya diimplementasikan sebagai halaman/route penuh terpisah (`/source`). Direfactor jadi popup/modal di atas layar pilih template atas permintaan user — tidak ada perubahan pada urutan step atau kontrak API, murni cara presentasinya di frontend. Detail di `checkpoint.md` Modul F3.1.

> **Catatan status implementasi (F4–F5)**: step 4 (`LivePreviewPage`) dan step 5 khusus Kamera (`CountdownPage`) sudah diimplementasikan dan dicoba end-to-end untuk kedua jalur (Kamera & Galeri) sampai ke step 6 (masih stub). Jalur Galeri di step 4 sudah berfungsi tapi flow/UX-nya menurut user **belum rapi** — belum ada detail spesifik apa yang perlu diperbaiki, dicatat sebagai item terbuka di `checkpoint.md`.