# Memoire

Software photobooth lokal (Windows, single-user). Lihat `docs/` untuk detail lengkap:

- `docs/PRD.md` — requirement & fitur produk
- `docs/ARCHITECTURE.md` — stack teknis, struktur folder, daftar endpoint API
- `docs/FLOW.md` — alur pengguna step-by-step + edge case
- `docs/UI_DESIGN_AND_TEMPLATES.md` — palet warna, tipografi, daftar layar, template photostrip

## Struktur project

```
memoire/
├─ backend/    # Bun + Elysia — lihat backend/src
├─ frontend/   # React + Vite — lihat frontend/src
└─ docs/       # dokumen referensi
```

## Menjalankan (setelah dependency terinstal)

Backend butuh **Bun** (belum diverifikasi jalan di lingkungan ini — instal dari https://bun.sh):

```bash
cd backend
bun install
bun run dev
```

Frontend:

```bash
cd frontend
npm install
npm run dev
```

## Status

Baru tahap scaffolding struktur folder & stub file sesuai `docs/ARCHITECTURE.md`.
Belum ada logika bisnis yang diimplementasikan — semua fungsi di backend (`camera/`,
`processing/`, `storage/drive.ts`) masih placeholder (`throw new Error("Not implemented")`).
