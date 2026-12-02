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
#     -e ADMIN_USERNAME=admin -e ADMIN_PASSWORD='password-kuat-12+' memoire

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
# tidak ikut masuk image.
COPY package.json bun.lock ./
RUN bun install --frozen-lockfile --production

COPY --from=build /app/dist ./dist
COPY --from=build /app/assets ./assets
COPY --from=build /app/public ./public
COPY --from=build /app/src ./src

# Semua state runtime ada di volume ini: database SQLite, foto (raw/processed/
# final), dan kredensial sesi WhatsApp.
ENV DATABASE_PATH=/data/memoire.sqlite \
    LOCAL_STORAGE_PATH=/data/storage \
    PORT=3000
RUN mkdir -p /data/storage
VOLUME ["/data"]

EXPOSE 3000

# PORT dari platform (Railway) otomatis dipakai server — lihat src/server/index.ts.
CMD ["bun", "run", "src/server/index.ts"]
