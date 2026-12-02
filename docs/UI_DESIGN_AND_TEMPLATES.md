# UI Design & Templates — Memoire

## Tema: Memphis / Retro Pop

Vibe akhir 80an–90an: bentuk geometris playful, warna cerah kontras, aksen squiggle/confetti. Satu elemen "signature" playful per layar, sisanya rapi. Kontras teks dijaga. Semua animasi hormati `prefers-reduced-motion`.

## Palet warna

| Nama | Hex | Peran |
|---|---|---|
| Pink pop | `#FF6EC7` | Aksen utama / CTA |
| Teal cerah | `#00D2C6` | Aksen sekunder |
| Kuning matahari | `#FFD23F` | Highlight / badge |
| Ungu berani | `#6B4EFF` | Aksen tersier |
| Krem lembut | `#FAF7F0` | Background utama |
| Hitam tinta | `#1A1A1A` | Teks / border / shadow |

Token lengkap (termasuk `--wash-a/b`, `--dots-image`, `--shadow-*`, `--radius-*`) ada di `src/client/index.css`; sinkron dengan `src/client/theme/tokens.ts`.

## Tipografi

- **Display**: Baloo 2 (judul layar, tombol besar) — self-hosted `@fontsource-variable/baloo-2`.
- **Body**: Inter (instruksi, label) — self-hosted `@fontsource-variable/inter`.
- Diimpor di `main.tsx`, bukan CDN — konsisten walau offline.

## Latar & motion bersama

- **Background 3 lapis** semua `.page`: krem → color wash (`--wash-a` teal/pink/ungu atau `--wash-b` kuning/ungu/pink, bergantian antar langkah) → titik Memphis halus. `background-attachment: fixed`.
- **`AmbientShapes`** — bentuk Memphis (ring/plus/segitiga/zigzag/dot) bob lambat di sudut; murni CSS, varian a/b. Konten halaman wajib `position: relative; z-index: 1`.
- **Motion rules**: entrance one-shot boleh semua layar; loop kontinu hanya layar non-capture (marquee & parallax di Home, confetti jatuh di Done, twinkle). Halaman `/preview` & `/countdown` sengaja capture-light — tanpa loop animasi & tanpa listener JS tambahan.
- Elemen signature: confetti burst saat capture sukses (Countdown), marquee + parallax (Home).
- Nomor langkah konsisten "Langkah X dari 4": 1 template, 2 sumber, 3 ambil foto, 4 hasil.

## Daftar layar admin (rute: `/admin/login`, `/admin/templates`, `/admin/sessions`, `/admin/settings`) — SUDAH DIIMPLEMENTASI

Satu keluarga layout terpisah dari alur pengguna (`AdminLayout` = sidebar kiri + konten, tanpa AmbientShapes — panel terasa "alat kerja"), tetap tema Memphis/Retro Pop lewat token CSS (`--wash-b` + dots + krem). Nomor langkah "Langkah X dari 4" **tidak dipakai** di admin. Semua halaman admin nested route di bawah `/admin` (`App.tsx`); tanpa sesi → redirect ke `/admin/login`.

1. **Login Admin** (`/admin/login`) — form username + password, pesan error inline "Username atau password salah". Tanpa link lupa password/pembuatan akun (akun dibuat lewat DB).
2. **Kelola Template** (`/admin/templates`) — daftar semua template: thumbnail frame, nama, slug, layout, jumlah slot, badge status Aktif/Nonaktif; filter per layout (1×3/1×4/2×2). Aksi: Tambah, Ubah, Nonaktifkan/Aktifkan (dengan modal konfirmasi).
3. **Form Template** (modal/halaman dari menu Template) — field angka: nama, slug, tipe layout, jumlah slot; unggah PNG frame (canvas terisi otomatis dari dimensi PNG); tabel input koordinat per slot (x, y, lebar, tinggi); error validasi per field. Editor minimal berbasis form — bukan visual editor.
4. **Riwayat Sesi** (`/admin/sessions`) — tabel read-only urut terbaru: id, tanggal, template, sumber, jumlah foto, status, badge "Terkirim" WA, tombol "Unduh" (diganti keterangan "Foto sudah dihapus" kalau file sudah dibersihkan cron). Tombol "↻ Muat ulang".
5. **Pengaturan** (`/admin/settings`) — dua form: Caption WhatsApp (textarea maks 500 karakter, awal: "Hai, ini hasil photonya. Terima kasih sudah mencoba!") dan Masa Simpan Sesi (angka hari 1–3650, default 14). Notifikasi berhasil setelah simpan.

## Daftar layar (rute aktif: `/`, `/template`, `/preview`, `/countdown`, `/review`, `/decorate`, `/done`, `/whatsapp`)

1. **Home** — marquee berjalan di atas, photostrip miring bergoyang + parallax kursor, judul per-huruf interaktif, CTA "Ayo mulai!", chip fitur.
2. **Template** (`/template`) — "Langkah 1 dari 4". Tab layout berikon (1×3/1×4/2×2) + grid kartu desain (thumbnail PNG frame, ring pink saat dipilih). Skeleton loading, state error/kosong.
3. **Sumber** (modal di atas `/template`) — "Langkah 2 dari 4". Kartu Kamera (ikon lingkaran pink) & Galeri (teal); submit → spinner.
4. **Live preview** (`/preview`) — "Langkah 3 dari 4". Frame kamera sesuai aspect-ratio slot, kartu kontrol (device + durasi), chip progres slot. Jalur Galeri: dropzone dashed + grid preview (✓/angka slot kosong).
5. **Countdown** (`/countdown`) — angka besar stroke ink, flash putih + confetti burst saat capture, chip progres slot, error box kartu.
6. **Review** (`/review`) — "Langkah 4 dari 4". Preview polaroid miring, grup aksi: Ambil ulang + Tambah stiker/emoji → kartu "Simpan & bagikan" (Kirim ke WhatsApp + Download Hasil) → Selesai (memutus tautan WhatsApp, tombol menampilkan "Memutus WhatsApp..."). Modal nomor WA terpisah (`WhatsappSendModal`).
6.5. **Decorate** (`/decorate`) — kanvas hasil foto + panel stiker (5 SVG Memphis) & emoji (24 kurasi); handle drag/rotate/resize/hapus.
7. **Done** (`/done`) — confetti jatuh, preview strip bounce-in, "Ambil foto lagi" + "Selesai".
8. **Hubungkan WhatsApp** (`/whatsapp`) — setup per sesi (tautan diputus saat "Selesai"): QR di frame putih (quiet zone 4 modul), tombol "Refresh QR" cooldown 10 detik, instruksi 3 langkah, konfirmasi sukses → auto-balik ke `/review`.

## Template photostrip

Template menentukan jumlah slot & layout; desain visual melekat pada PNG frame per template (`frame_asset_path`). 3 template aktif:

| Template | Layout | Slot | Canvas |
|---|---|---|---|
| Pixel Cinema (1×4) | vertical | 4 | 591×1772 |
| Polaroid (1×3) | vertical | 3 | 600×1760 |
| Perunggu (2×2) | grid | 4 | 1200×1800 |

Spesifikasi teknis pembuatan template baru (PNG + `slot_layout`) → `docs/ARCHITECTURE.md` → "Menambah template". Setelah Panel Admin jadi, pembuatan template bisa dilakukan lewat form admin (`/admin/templates`) tanpa menyentuh kode.

## Stiker & emoji (`/decorate`)

- **Stiker**: 5 SVG original tema Memphis (bintang, hati, kilau, kucing, confetti) — katalog `decorations/catalog.ts` (backend & frontend identik).
- **Emoji**: 24 emoji kurasi hardcoded, tanpa API eksternal.
- Posisi/ukuran/rotasi disimpan relatif 0–1 terhadap canvas; dirender ulang oleh backend saat "Terapkan" (bukan ditempel di gambar jadi).
