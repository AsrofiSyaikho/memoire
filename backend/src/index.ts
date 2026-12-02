import { Elysia } from "elysia";
import { cors } from "@elysiajs/cors";
import { initSchema } from "./storage/db";
import { templatesRoutes } from "./routes/templates";
import { sessionsRoutes } from "./routes/sessions";
import { captureRoutes } from "./routes/capture";
import { photosRoutes } from "./routes/photos";
import { oauthRoutes } from "./routes/oauth";
import { framesRoutes } from "./routes/frames";
import { whatsappRoutes } from "./routes/whatsapp";
import { startWhatsAppService } from "./service/whatsappService";
import { startCleanupService } from "./service/cleanupService";
import { adminRoutes } from "./routes/admin";

initSchema();

// [W1] Mulai koneksi WhatsApp (Baileys) sejak boot. Kalau sudah pernah linked
// (kredensial ada di storage/wa-auth), langsung reconnect tanpa scan.
// Kalau belum, QR tersedia di GET /whatsapp/qr untuk halaman setup frontend.
startWhatsAppService();

// [ADMIN] Cron harian hapus file foto kedaluwarsa (lihat cleanupService).
startCleanupService();

// Frontend (Vite dev server) jalan di origin berbeda (default localhost:5173)
// dari backend ini (localhost:3000) — tanpa CORS, browser akan block semua
// fetch() dari frontend. Origin bisa di-override lewat .env kalau port Vite beda.
const FRONTEND_ORIGIN = process.env.FRONTEND_ORIGIN || "http://localhost:5173";

const app = new Elysia()
  .use(cors({ origin: FRONTEND_ORIGIN }))
  .use(templatesRoutes)
  .use(sessionsRoutes)
  .use(captureRoutes)
  .use(photosRoutes)
  .use(oauthRoutes)
  .use(framesRoutes)
  .use(whatsappRoutes)
  .use(adminRoutes)
  .get("/assets/*", ({ params }) => {
  const filePath = `assets/${params["*"]}`;
  return Bun.file(filePath);
  })
  .listen(3000);

console.log(`🦊 Memoire backend jalan di http://${app.server?.hostname}:${app.server?.port}`);
console.log(`   CORS diizinkan untuk origin: ${FRONTEND_ORIGIN}`);