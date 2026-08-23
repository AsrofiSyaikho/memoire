# Flow — Memoire

## Alur pengguna utama

```
1. Home → tombol "Ayo mulai!"
2. /template — pilih layout (tab 1×3 / 1×4 / 2×2) → pilih desain frame → "Lanjut"
3. Modal pilih sumber (di atas /template):
   ├─ Kamera → POST /sessions → /preview
   └─ Galeri → POST /sessions → /preview (jalur upload)
4. /preview
   ├─ Kamera: pilih device + durasi countdown (3s/5s) → "Ambil gambar" → /countdown
   └─ Galeri: dropzone upload per slot → semua terisi → composite → /review
5. /countdown — loop per slot: countdown → capture (flash + confetti) → composite → /review
6. /review — "Photostrip-nya jadi!"
   ├─ "↺ Ambil ulang" → sesi capture baru, template sama (kembali ke /preview)
   ├─ "✨ Tambah stiker/emoji" → /decorate (opsional)
   ├─ "Kirim ke WhatsApp" → modal isi nomor → backend kirim gambar+caption → badge status
   │    └─ Belum terhubung? → tombol "Hubungkan WhatsApp" → /whatsapp (scan QR) → balik ke /review
   ├─ "Download Hasil" → unduh file lewat browser
   └─ "Selesai" → /done
6.5. /decorate — kanvas hasil foto + panel stiker/emoji → "Terapkan" (composite ulang) → balik ke /review
7. /done — preview final + confetti
   ├─ "↺ Ambil foto lagi" → reset context → /template
   └─ "Selesai" → reset context → / (home)
```

Halaman setup: **/whatsapp** — scan QR sekali di server untuk link akun WhatsApp pengirim. QR di-generate sekali saat halaman dibuka; tombol "Refresh QR" (cooldown 10 detik) untuk generate ulang. Setelah connect, otomatis balik ke halaman asal (/review).

## Detail per tahap

### 2. Pilih template (`/template`)
- Tab layout berikon mini; desain ditampilkan sebagai thumbnail PNG `frame_asset_path` (fallback render slot kalau aset kosong).
- Wajib pilih desain dulu — tombol "Lanjut" terkunci sampai pilihan ada di daftar tab aktif.
- "Lanjut" membuka modal sumber (bukan pindah halaman). Refresh browser saat modal terbuka = kembali ke layar template dari awal (state di memory, bukan URL).

### 4–5. Kamera (`/preview` → `/countdown`)
- Preview di-mirror; frame mentah dikirim utuh ke backend — pemotongan/penempatan ke slot terjadi di composite backend.
- Capture diambil dari `<canvas>` (mirror, JPEG base64) → `POST /capture/webcam`; antar slot ada jeda motivasi singkat; slot progres tampil sebagai chip bernomor.
- Semua slot terisi → `POST /sessions/:id/composite` → `/review`.
- Halaman pengambilan gambar sengaja minim animasi (capture-light): tanpa loop kontinu & tanpa listener tambahan.

### 4. Galeri (`/preview` jalur upload)
- Dropzone besar + grid preview (✓ untuk terisi, angka untuk slot kosong). Tiap file → `POST /capture/upload`; slot terakhir terisi → otomatis composite → `/review`.

### 6. Review (`/review`)
- Preview `<img>` dari `GET /sessions/:id/download` (cache-bust `?v=` setelah decorate).
- Kirim WhatsApp: modal nomor tujuan → `POST /sessions/:id/send-whatsapp` → badge `Mengirim…/Terkirim ke WhatsApp/Gagal`. Nomor dinormalkan backend (`08xx`/`+62xx`/`8xx` → `62xx`).
- Download: fetch → blob → `<a download>`.
- Retake: `POST /sessions` baru (template & source sama) → `/preview`.

### 6.5. Decorate (`/decorate`)
- Kanvas = hasil foto asli; stiker SVG Memphis + grid emoji kurasi (hardcoded). Drag pindah, handle putar/ubah ukuran, tombol hapus.
- "Terapkan" → `PATCH /sessions/:id/decorations` → backend composite ulang dari foto+frame asli (selalu mulai dari kanvas kosong tiap dibuka — keputusan MVP).

### 7. Done (`/done`)
- "Ambil foto lagi" → reset penuh context → `/template`; "Selesai" → reset → `/`.

## Edge cases

| Situasi | Penanganan |
|---|---|
| Device kamera terputus | `devicechange` → notifikasi + pilih ulang device |
| Kamera/OBS tidak terdeteksi | Pesan error + tombol coba lagi di preview |
| Upload file bukan gambar/rusak | Backend tolak (validasi tipe & 15MB), pesan jelas |
| WhatsApp belum terhubung | Tombol berubah "Hubungkan WhatsApp" → `/whatsapp` |
| Kirim WA gagal (nomor salah/putus koneksi) | Badge gagal + error di modal, bisa langsung kirim ulang; file tetap aman di server |
| Nomor format aneh | Backend normalisasi `62xx`; tolak kalau tidak valid |
| QR setup kedaluwarsa | Klik "Refresh QR" (cooldown 10s); backend juga otomatis menerbitkan QR baru saat sesi invalid |
| Sesi WA di-logout dari HP | Backend hapus kredensial lama + konek ulang otomatis (QR baru) |
| Download gagal | Pesan error + coba lagi; tidak memengaruhi kirim WA |
| Akses halaman alur tanpa context | Redirect ke `/template` (guard per halaman) |
