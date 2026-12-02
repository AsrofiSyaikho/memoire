# Memoire — image produksi.
#
# Mengikuti deployment diagram dokumen: satu proses aplikasi (Bun + Elysia)
# yang menyajikan build client (dist/) dan API (/api) di port yang sama, berada
# di belakang HTTPS/domain yang disediakan platform (Railway dkk. atau reverse
# proxy seperti Caddy/Nginx). Tidak ada service database terpisah: SQLite,
# file foto, dan kredensial WhatsApp disimpan di volume /data supaya bertahan
# saat container di-redeploy.
#
#   docker build -t memoire .
#   docker run -p 3000:3000 -v memoire-data:/data \
#     -e ADMIN_USERNAME=admin -e ADMIN_PASSWORD=12345678 memoire
#
# Tanpa env admin, akun awal tetap admin / 12345678 — ganti untuk pemakaian publik.
#
# Catatan Railway: instruksi Dockerfile `VOLUME` tidak didukung di sana.
# Mount volume lewat Railway (Volume → Mount path `/data`), bukan dari image.

# ---------- Stage 1: build client (Vite + tsc) ----------
FROM oven/bun:1 AS build
WORKDIR /app

COPY package.json bun.lock ./
RUN bun install --frozen-lockfile

COPY index.html vite.config.ts tsconfig.json tsconfig.app.json tsconfig.node.json tsconfig.server.json ./
COPY src ./src
COPY scripts ./scripts
COPY assets ./assets
COPY public ./public

RUN bun run build

# ---------- Stage 2: runtime ----------
FROM oven/bun:1-slim AS runtime
WORKDIR /app

ENV NODE_ENV=production

# Hanya dependensi runtime (sharp, elysia, baileys, ...). Vite/tsc/oxlint
# tidak ikut masuk image. Cache instalasi langsung dibuang supaya layer kecil.
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --production \
 && rm -rf /root/.bun/install/cache

# Hanya yang dipakai saat server jalan: build client (dist/), PNG frame
# (assets/), dan kode server + shared. Kode client (src/client) tidak ikut.
COPY --from=build /app/dist ./dist
COPY --from=build /app/assets ./assets
COPY --from=build /app/src/server ./src/server
COPY --from=build /app/src/shared ./src/shared

# Semua state runtime ada di volume ini: database SQLite, foto (raw/processed/
# final), dan kredensial sesi WhatsApp. Railway: mount volume ke `/data`.
ENV DATABASE_PATH=/data/memoire.sqlite \
    LOCAL_STORAGE_PATH=/data/storage \
    PORT=3000
RUN mkdir -p /data/storage

EXPOSE 3000

# PORT dari platform (Railway) otomatis dipakai server — lihat src/server/index.ts.
CMD ["bun", "run", "src/server/index.ts"]
