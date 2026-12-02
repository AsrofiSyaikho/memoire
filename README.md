# Memoire

Software photobooth lokal (Windows, single-user). Ambil foto → susun jadi photostrip berframe → hias stiker/emoji → kirim ke WhatsApp atau unduh.

## Stack

| Layer | Teknologi |
|---|---|
| Server | Bun + Elysia + SQLite (`bun:sqlite`) + `sharp` — sekaligus menyajikan build client |
| Client | React 19 + Vite + CSS Modules (di-build ke `dist/`, disajikan server yang sama → satu origin, tanpa CORS) |
| Kirim hasil | WhatsApp via Baileys (akun pribadi, linking QR sekali) |
| Panel Admin | Login admin (`/admin`) — kelola template, riwayat sesi (read-only), caption WA & masa simpan; cron harian hapus file foto kedaluwarsa |
| Simpan lain | Google Drive (server utuh, tombol UI disembunyikan — flag `SHOW_DRIVE_SECTION` di `ReviewPage`) |

## Menjalankan

Butuh [Bun](https://bun.sh) — satu runtime untuk server **dan** client (tidak perlu Node/npm).

```bash
bun install
bun run dev        # server http://localhost:3000 (API /api) + Vite http://localhost:5173 (HMR)
```

Mode satu port (UI + API dari server yang sama):

```bash
bun run build      # tsc -b && vite build → dist/
bun run start      # http://localhost:3000
```

Script lain: `bun run typecheck`, `bun run lint`, `bun run dev:server`, `bun run dev:client`.

### Docker (produksi)

`Dockerfile` membangun client lalu menjalankan server Bun yang sama; SQLite, foto, dan kredensial WhatsApp disimpan di volume `/data` supaya tidak hilang saat redeploy.

```bash
docker build -t memoire .
docker run -p 3000:3000 -v memoire-data:/data \
  -e ADMIN_USERNAME=admin -e ADMIN_PASSWORD=12345678 \
  -e GOOGLE_CLIENT_ID=... -e GOOGLE_CLIENT_SECRET=... -e GOOGLE_DRIVE_FOLDER_ID=... \
  memoire
```

Platform yang menyediakan domain + TLS (Railway dkk.) cukup memakai image ini apa adanya: server membaca `PORT` dari env, dan seluruh state ada di volume `/data` (`DATABASE_PATH=/data/memoire.sqlite`, `LOCAL_STORAGE_PATH=/data/storage`).

Di Railway, tambahkan **Volume** dengan mount path `/data` (bukan lewat instruksi `VOLUME` di Dockerfile — Railway menolaknya). Isi volume (`memoire.sqlite`, `storage/`) tetap ada saat redeploy. Kredensial WhatsApp ikut `LOCAL_STORAGE_PATH`, jadi tersimpan di `/data/storage/wa-auth` dan tidak perlu scan QR ulang setiap redeploy.

## Setup WhatsApp (sekali saja)

1. Buka `http://localhost:3000/whatsapp` (saat `bun run dev`: `http://localhost:5173/whatsapp`)
2. Scan QR dengan HP yang jadi akun pengirim (WhatsApp → Setelan → Perangkat Tertaut)
3. Sesi tersimpan di `storage/wa-auth/` (di Docker/Railway: `/data/storage/wa-auth`, ikut volume) dan auto-reconnect selama sesi berjalan
4. Tautan diputus otomatis saat pengguna menekan **Selesai** di layar Review — kredensial dihapus, jadi sesi berikutnya scan QR lagi

> Baileys adalah API tidak resmi — gunakan nomor pribadi dengan risiko pembatasan akun disadari.

## Panel Admin

1. Buka `http://localhost:3000/admin/login` (saat `bun run dev`: port 5173)
2. Login admin: **admin / 12345678** (akun awal, dev maupun produksi). Bisa diganti sebelum boot pertama lewat `ADMIN_USERNAME` + `ADMIN_PASSWORD` (min. 8 karakter); password lama `admin123` ditolak login di produksi
3. Fitur: kelola template (tambah/ubah/nonaktifkan via form PNG + koordinat slot), riwayat sesi (read-only + unduh ulang), pengaturan caption WA & masa simpan
4. Cron harian otomatis menghapus file foto sesi yang lebih tua dari masa simpan (default 14 hari); data sesi tetap tersimpan sebagai riwayat

## Struktur project

```
memoire-photobooth/
├─ src/
│  ├─ server/       # Bun + Elysia — API /api, WhatsApp, cron, penyaji dist/
│  ├─ client/       # React + Vite — halaman, komponen, api client
│  └─ shared/       # kode dipakai dua sisi (katalog stiker/emoji)
├─ assets/frames/   # PNG frame template (full canvas)
├─ public/          # aset statis client (favicon, icons.svg)
├─ scripts/dev.ts   # `bun run dev`: server watch + Vite bersamaan
├─ storage/         # [ignored] foto lokal + kredensial wa-auth
├─ memoire.sqlite   # [ignored] database runtime
├─ docs/            # PRD, arsitektur, flow, desain UI
└─ usecase/         # diagram UML (pengguna + brief diagram admin)
```

Satu `package.json` dan satu `bun.lock` di root: server dan client berbagi dependensi, tipe, dan riwayat versi.

## Status

**Selesai** — alur pengguna & Panel Admin keduanya terimplementasi. Sisa pekerjaan saat ini: menambah aset template frame PNG baru + menyelaraskan koordinat slot foto (sekarang bisa lewat `/admin/templates` tanpa sentuh kode, atau manual — panduan di `docs/ARCHITECTURE.md` → "Menambah template").

**Arah pengembangan berikutnya (target, belum dimulai):** Memoire di-host di server — pelanggan mengakses via **web publik tanpa akun** (sesi per tautan/token), tetap dengan **satu akun WhatsApp pengirim per instalasi** dan **nomor tujuan yang diisi pelanggan per sesi**. Rincian niat & implikasinya: `docs/PRD.md` → "Arah pengembangan: di-host di server" dan `docs/ARCHITECTURE.md` → "Target: hosting di server".

## Dokumentasi

- `docs/PRD.md` — requirement & fitur produk
- `docs/ARCHITECTURE.md` — arsitektur, endpoint API, database, panduan template
- `docs/FLOW.md` — alur pengguna + edge cases
- `docs/UI_DESIGN_AND_TEMPLATES.md` — tema visual, layar, spesifikasi template
