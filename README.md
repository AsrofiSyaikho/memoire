# Memoire

Software photobooth lokal (Windows, single-user). Ambil foto → susun jadi photostrip berframe → hias stiker/emoji → kirim ke WhatsApp atau unduh.

## Stack

| Layer | Teknologi |
|---|---|
| Backend | Bun + Elysia + SQLite (`bun:sqlite`) + `sharp` |
| Frontend | React 19 + Vite + CSS Modules |
| Kirim hasil | WhatsApp via Baileys (akun pribadi, linking QR sekali) |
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

## Struktur project

```
memoire/
├─ backend/    # Bun + Elysia — lihat backend/src
├─ frontend/   # React + Vite — lihat frontend/src
└─ docs/       # PRD, arsitektur, flow, desain UI
```

## Status

**Selesai.** Sisa pekerjaan: menambah aset template frame PNG baru + menyelaraskan koordinat slot foto — panduan lengkap di `docs/ARCHITECTURE.md` → "Menambah template".

## Dokumentasi

- `docs/PRD.md` — requirement & fitur produk
- `docs/ARCHITECTURE.md` — arsitektur, endpoint API, database, panduan template
- `docs/FLOW.md` — alur pengguna + edge cases
- `docs/UI_DESIGN_AND_TEMPLATES.md` — tema visual, layar, spesifikasi template
