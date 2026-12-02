import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Satu aplikasi, satu origin: server Bun (src/server) menyajikan hasil build
// client dari dist/ beserta API di /api. Di mode dev, Vite jalan di port 5173
// dan mem-proxy /api + /assets ke server Bun, jadi kode client memakai URL
// relatif yang sama persis pada dev maupun produksi.
export default defineConfig({
  plugins: [react()],
  publicDir: 'public',
  build: {
    // Aset build masuk /static/* supaya tidak bentrok dengan /assets/*
    // milik server (PNG frame template, path-nya tersimpan di database).
    assetsDir: 'static',
  },
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:3000',
      '/assets': 'http://localhost:3000',
    },
  },
})
