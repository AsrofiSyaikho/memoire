# PRD — Memoire

## Ringkasan

Memoire adalah software photobooth yang dijalankan **lokal di Windows** untuk kebutuhan personal (single-user, bukan kiosk publik). Software menangkap foto dari kamera/webcam, menyusunnya jadi photostrip berframe template, memungkinkan dekorasi stiker/emoji, lalu hasilnya bisa dikirim ke WhatsApp atau diunduh langsung.

## Target pengguna

- Pemilik software sendiri (single-user, laptop/PC Windows pribadi).
- Tidak ada multi-tenant, akun banyak pengguna, atau mode publik.

## Fitur inti

1. **Pemilihan template photostrip** — tab layout (1×3 / 1×4 / 2×2), tiap layout menampilkan desain frame PNG yang tersedia. Template menentukan jumlah slot foto & susunannya.
2. **Pemilihan sumber** (modal di atas layar template):
   - **Kamera** — webcam/USB, DSLR via HDMI capture card, atau OBS Virtual Camera (semuanya `getUserMedia`, satu jalur kode).
   - **Galeri** — upload file lokal (JPG/PNG/WebP, maks 15MB).
3. **Live preview & capture** — countdown 3/5 detik, capture berulang otomatis sesuai jumlah slot template, indikator progres slot.
4. **Review & retake** — preview photostrip final (frame dibakar oleh backend), ambil ulang = sesi capture baru dengan template sama.
5. **Dekorasi stiker/emoji (opsional)** — tempel stiker SVG tema Memphis atau emoji, atur posisi/ukuran/rotasi via handle, "Terapkan" memicu composite ulang dari foto asli.
6. **Simpan & bagikan**:
   - **Kirim ke WhatsApp** (utama) — isi nomor tujuan di modal → backend mengirim gambar + caption via akun WA pribadi (Baileys). Akun pengirim di-link sekali lewat halaman `/whatsapp` (scan QR di server).
   - **Download Hasil** — unduh file langsung lewat browser.
   - Hasil juga selalu tersimpan otomatis di folder lokal server.
7. **Google Drive (disembunyikan)** — backend OAuth2 + upload tetap utuh, tombol UI dimatikan via flag `SHOW_DRIVE_SECTION = false` di `ReviewPage`. Bisa diaktifkan kembali kapan saja.

## Di luar cakupan

- Mode kiosk publik / multi-device / QR akses publik
- Printer terintegrasi
- Multi-user / auth
- Dukungan Linux/macOS
- Kontrol kamera jarak jauh (ISO/aperture/shutter) — pengaturan dilakukan manual di kamera

## Kriteria sukses

- Capture dari kedua sumber (Kamera & Galeri) tanpa crash
- Composite photostrip sesuai layout & jumlah slot template
- Kirim ke WhatsApp end-to-end + download lokal berfungsi
- UI konsisten tema Memphis/Retro Pop

## Keputusan penting (hasil akhir)

- **DSLR = webcam** — pivot dari digiCamControl ke HDMI capture card; semua sumber video lewat `getUserMedia` + endpoint `POST /capture/webcam` yang sama.
- **Frame PNG per template** — desain visual melekat pada template (`frame_asset_path`), bukan dipilih terpisah. (Sistem border style SVG per-slot sempat dibangun, lalu diganti pendekatan frame PNG — kode border sudah dihapus.)
- **Stiker/emoji setelah foto jadi** — dipindah dari sebelum capture ke layar `/decorate` setelah composite, dengan hasil foto sebagai latar kanvas.
- **WhatsApp menggantikan Drive sebagai aksi utama** — Baileys (tidak resmi, risiko pembatasan akun disadari), QR linking sekali di server; Drive dipertahankan di backend & disembunyikan di UI.
- **Font self-hosted** — Baloo 2 (display) + Inter (body) via `@fontsource`, bukan CDN, supaya konsisten offline.

## Sisa pekerjaan

**Menambah template frame baru**: upload PNG frame ke `backend/assets/frames/`, daftarkan baris template di `seedTemplates()` (`backend/src/storage/db.ts`), dan selaraskan koordinat `slot_layout` dengan area transparan foto pada PNG. Panduan lengkap: `docs/ARCHITECTURE.md` → "Menambah template".
