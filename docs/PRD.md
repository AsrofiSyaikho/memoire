# PRD — Memoire

## Ringkasan

Memoire adalah software photobooth yang dijalankan **lokal di Windows** untuk kebutuhan personal (single-user, bukan kiosk publik). Software menangkap foto dari kamera/webcam, menyusunnya jadi photostrip berframe template, memungkinkan dekorasi stiker/emoji, lalu hasilnya bisa dikirim ke WhatsApp atau diunduh langsung.

## Target pengguna

- Pemilik software sendiri (single-user, laptop/PC Windows pribadi).
- Tidak ada multi-tenant, akun banyak pengguna, atau mode publik.
- **Panel Admin** — satu aktor tambahan: Admin (login username+password) untuk mengelola template, melihat riwayat sesi, dan mengatur caption/masa simpan; plus Scheduler (job harian otomatis) untuk pembersihan file.

## Fitur inti

1. **Pemilihan template photostrip** — tab layout (1×3 / 1×4 / 2×2), tiap layout menampilkan desain frame PNG yang tersedia. Template menentukan jumlah slot foto & susunannya.
2. **Pemilihan sumber** (modal di atas layar template):
   - **Kamera** — webcam/USB, DSLR via HDMI capture card, atau OBS Virtual Camera (semuanya `getUserMedia`, satu jalur kode).
   - **Galeri** — upload file lokal (JPG/PNG/WebP, maks 15MB).
3. **Live preview & capture** — countdown 3/5 detik, capture berulang otomatis sesuai jumlah slot template, indikator progres slot.
4. **Review & retake** — preview photostrip final (frame dibakar oleh backend), ambil ulang = sesi capture baru dengan template sama.
5. **Dekorasi stiker/emoji (opsional)** — tempel stiker SVG tema Memphis atau emoji, atur posisi/ukuran/rotasi via handle, "Terapkan" memicu composite ulang dari foto asli.
6. **Simpan & bagikan**:
   - **Kirim ke WhatsApp** (utama) — isi nomor tujuan di modal → backend mengirim gambar + caption via akun WA pribadi (Baileys). Akun pengirim di-link sekali lewat halaman `/whatsapp` (scan QR di server). Caption kini bisa diubah Admin di panel admin (awal: "Hai, ini hasil photonya. Terima kasih sudah mencoba!").
   - **Download Hasil** — unduh file langsung lewat browser.
   - Hasil juga selalu tersimpan otomatis di folder lokal server (dihapus otomatis oleh cron setelah masa simpan berakhir).
7. **Google Drive (disembunyikan)** — backend OAuth2 + upload tetap utuh, tombol UI dimatikan via flag `SHOW_DRIVE_SECTION = false` di `ReviewPage`. Bisa diaktifkan kembali kapan saja.

## Fitur Panel Admin

1. **Login/Logout Admin** — username + password. Akun admin dibuat langsung lewat database (tabel `admins`), **tidak ada use case pembuatan akun**. Semua endpoint admin memerlukan autentikasi. Auth memakai cookie httpOnly `memoire_admin_session`; token sesi disimpan di memory backend — restart backend mengakhiri semua sesi login. Boot pertama otomatis men-seed akun default `admin`/`admin123` (segera ganti).
2. **Kelola Template** —
   - **Melihat daftar template** — pratinjau frame, nama, layout, jumlah slot, status aktif/nonaktif; filter per layout (1×3/1×4/2×2).
   - **Menambah template** — form editor minimal (bukan visual editor): isi nama, slug, tipe layout, jumlah slot → **unggah frame PNG** (include) → sistem membaca dimensi PNG & mengisi ukuran canvas otomatis → **isi koordinat slot** (x, y, lebar, tinggi per slot, include) → simpan (status aktif).
   - **Mengubah template** — data yang sama, validasi dengan aturan yang sama.
   - **Menonaktifkan/Mengaktifkan template** — soft delete lewat kolom `is_active`; template nonaktif tidak muncul di layar pengguna, sesi lama yang merujuknya tetap aman.
3. **Riwayat Sesi (read-only)** — Admin hanya **melihat** daftar sesi (thumbnail hasil, tanggal, template, sumber, status) dan **mengunduh ulang hasil final**. Admin **tidak** bisa mengirim ulang WhatsApp, tidak menyentuh sesi WhatsApp pengguna, dan tidak ada hapus sesi manual. Baris sesi yang filenya sudah dihapus cron tetap tampil dengan keterangan "Foto sudah dihapus".
4. **Pengaturan** — hanya dua: **Caption WhatsApp** (teks caption kirim WA) dan **Masa Simpan Sesi** (jumlah hari, default **14 hari**).
5. **Cron pembersihan otomatis (Scheduler)** — job harian menghapus **file foto di storage saja** (raw, lokal, final) untuk sesi lebih tua dari masa simpan. **Baris database sesi tetap ada** sebagai riwayat; ditandai kolom `files_deleted_at` supaya cron tidak memproses ulang. Kegagalan hapus satu sesi tidak menghentikan job (dicoba lagi job berikutnya).

## Di luar cakupan

- Mode kiosk publik / multi-device / QR akses publik
- Printer terintegrasi
- Multi-user / auth pengguna (auth hanya untuk Panel Admin)
- Dukungan Linux/macOS
- Kontrol kamera jarak jauh (ISO/aperture/shutter) — pengaturan dilakukan manual di kamera
- Penguncian akun admin setelah N kali gagal login
- Visual editor template (drag-and-drop slot) — editor template berbasis form angka koordinat
- Kelola stiker/emoji dari panel admin (ditunda)
- Putus/hubungkan WhatsApp dari panel admin — tetap manual di alur Pengguna (`/whatsapp`)
- Pengiriman ulang WhatsApp dari panel admin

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

## Keputusan penting (Panel Admin)

- **Diagram admin dipisah dari diagram Pengguna** — spesifikasi lengkap ada di `usecase/MEMOIRE_ADMIN_DIAGRAM_BRIEF.md` (use case, activity, use case description).
- **Cron hanya menghapus file, bukan baris DB** — riwayat sesi tetap tersimpan; penanda `files_deleted_at` mencegah pemrosesan ulang dan memicu tampilan "Foto sudah dihapus".
- **Hapus template = soft delete** — kolom `is_active`, bukan DELETE, agar riwayat sesi yang merujuk template tidak rusak.
- **Caption WA pindah ke pengaturan** — sebelumnya hardcoded di `whatsappService.ts`; kini dibaca dari tabel `settings` (kunci `wa_caption`) dengan nilai awal caption lama.

## Sisa pekerjaan

**Panel Admin: selesai diimplementasi** — tabel `admins`, kolom `templates.is_active` / `sessions.files_deleted_at` / `sessions.wa_sent_at` / `photos.deleted_at`, kunci settings `wa_caption` & `session_retention_days`, endpoint `/admin/*` (auth cookie), cron harian pembersihan file, dan halaman frontend `/admin/*` (login, templates, sessions, settings).

**Menambah template frame baru**: upload PNG frame ke `backend/assets/frames/`, daftarkan baris template di `seedTemplates()` (`backend/src/storage/db.ts`), dan selaraskan koordinat `slot_layout` dengan area transparan foto pada PNG. Panduan lengkap: `docs/ARCHITECTURE.md` → "Menambah template". Setelah panel admin jadi, langkah ini bisa dilakukan lewat UI admin.
