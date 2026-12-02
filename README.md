# Memoire

Software photobooth lokal (Windows, single-user). Ambil foto → susun jadi photostrip berframe → hias stiker/emoji → kirim ke WhatsApp atau unduh.

## Stack

| Layer | Teknologi |
|---|---|
| Backend | Bun + Elysia + SQLite (`bun:sqlite`) + `sharp` |
| Frontend | React 19 + Vite + CSS Modules |
| Kirim hasil | WhatsApp via Baileys (akun pribadi, linking QR sekali) |
| Panel Admin | Login admin (`/admin`) — kelola template, riwayat sesi (read-only), caption WA & masa simpan; cron harian hapus file foto kedaluwarsa |
| Simpan lain | Google Drive (backend utuh, tombol UI disembunyikan — flag `SHOW_DRIVE_SECTION` di `ReviewPage`) |

## Menjalankan

Backend (butuh [Bun](https://bun.sh)):

```bash
cd backend
bun install
bun run dev        # port 3000
```

Frontend:

```bash
cd frontend
npm install
npm run dev        # port 5173
```

## Setup WhatsApp (sekali saja)

1. Buka `http://localhost:5173/whatsapp`
2. Scan QR dengan HP yang jadi akun pengirim (WhatsApp → Setelan → Perangkat Tertaut)
3. Sesi tersimpan di `backend/storage/wa-auth/` dan auto-reconnect saat backend jalan lagi

> Baileys adalah API tidak resmi — gunakan nomor pribadi dengan risiko pembatasan akun disadari.

## Panel Admin

1. Buka `http://localhost:5173/admin/login`
2. Login dengan akun default **admin / admin123** (di-seed otomatis saat boot pertama; ganti lewat DB)
3. Fitur: kelola template (tambah/ubah/nonaktifkan via form PNG + koordinat slot), riwayat sesi (read-only + unduh ulang), pengaturan caption WA & masa simpan
4. Cron harian otomatis menghapus file foto sesi yang lebih tua dari masa simpan (default 14 hari); data sesi tetap tersimpan sebagai riwayat

## Struktur project

```
memoire/
├─ backend/    # Bun + Elysia — lihat backend/src
├─ frontend/   # React + Vite — lihat frontend/src
├─ docs/       # PRD, arsitektur, flow, desain UI
└─ usecase/    # diagram UML (pengguna + brief diagram admin)
```

## Status

**Selesai** — alur pengguna & Panel Admin keduanya terimplementasi. Sisa pekerjaan saat ini: menambah aset template frame PNG baru + menyelaraskan koordinat slot foto (sekarang bisa lewat `/admin/templates` tanpa sentuh kode, atau manual — panduan di `docs/ARCHITECTURE.md` → "Menambah template").

**Arah pengembangan berikutnya (target, belum dimulai):** Memoire di-host di server — pelanggan mengakses via **web publik tanpa akun** (sesi per tautan/token) dan **akun WhatsApp pengirim per tenant/event**. Rincian niat & implikasinya: `docs/PRD.md` → "Arah pengembangan: di-host di server" dan `docs/ARCHITECTURE.md` → "Target: hosting di server".

## Dokumentasi

- `docs/PRD.md` — requirement & fitur produk
- `docs/ARCHITECTURE.md` — arsitektur, endpoint API, database, panduan template
- `docs/FLOW.md` — alur pengguna + edge cases
- `docs/UI_DESIGN_AND_TEMPLATES.md` — tema visual, layar, spesifikasi template
