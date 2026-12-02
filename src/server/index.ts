import { Elysia } from "elysia";
import { existsSync, statSync } from "node:fs";
import { join } from "node:path";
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
import { SessionAccessError } from "./utils/sessionAccess";

initSchema();

// [W1] Mulai koneksi WhatsApp (Baileys) sejak boot. Kalau sudah pernah linked
// (kredensial ada di storage/wa-auth), langsung reconnect tanpa scan.
// Kalau belum, QR tersedia di GET /api/whatsapp/qr untuk halaman setup client.
startWhatsAppService();

// [ADMIN] Cron harian hapus file foto kedaluwarsa (lihat cleanupService).
startCleanupService();

// PORT bisa kosong / 0 di lingkungan tertentu — jatuhkan ke 3000 kalau tidak valid.
const portFromEnv = Number(process.env.PORT);
const PORT = Number.isFinite(portFromEnv) && portFromEnv > 0 ? portFromEnv : 3000;
const DIST_DIR = join(process.cwd(), "dist");
const DIST_INDEX = join(DIST_DIR, "index.html");

// Semua endpoint server berada di bawah /api supaya tidak bentrok dengan rute
// halaman React Router (/admin/templates, /whatsapp, /review, ...) yang
// disajikan dari dist/ pada origin yang sama.
const api = new Elysia({ prefix: "/api" })
  // Error otorisasi sesi (utils/sessionAccess.ts) sudah membawa status HTTP:
  // 404 untuk sesi/token yang tidak cocok, 400 untuk id tidak valid.
  .onError(({ error, set }) => {
    if (error instanceof SessionAccessError) {
      set.status = error.status;
      return { error: error.message };
    }
  })
  .use(templatesRoutes)
  .use(sessionsRoutes)
  .use(captureRoutes)
  .use(photosRoutes)
  .use(oauthRoutes)
  .use(framesRoutes)
  .use(whatsappRoutes)
  .use(adminRoutes);

/** Sajikan file build Vite; rute yang tidak dikenal jatuh ke index.html (SPA).
 *  Kalau dist/ belum ada (mode dev), balikin 503 berisi petunjuk. */
function serveSpa(pathname: string): Response {
  const relative = pathname.replace(/^\/+/, "");
  const candidate = join(DIST_DIR, relative);

  if (
    relative &&
    !relative.includes("..") &&
    existsSync(candidate) &&
    statSync(candidate).isFile()
  ) {
    return new Response(Bun.file(candidate));
  }

  if (!existsSync(DIST_INDEX)) {
    return new Response(
      "Build client belum ada. Jalankan `bun run build` lalu `bun run start`, atau `bun run dev` (Vite di port 5173).",
      { status: 503, headers: { "content-type": "text/plain; charset=utf-8" } }
    );
  }

  return new Response(Bun.file(DIST_INDEX), {
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

new Elysia()
  .use(api)
  // Aset statis frame template (PNG). Path di database: "assets/frames/*.png".
  .get("/assets/*", ({ params }) => {
    const filePath = join(process.cwd(), "assets", params["*"]);
    if (!existsSync(filePath)) {
      return new Response("Aset tidak ditemukan", { status: 404 });
    }
    return Bun.file(filePath);
  })
  // Sisanya = SPA React hasil build Vite (dist/). Endpoint /api yang tidak ada
  // tetap dijawab JSON 404, bukan HTML.
  .get("/*", ({ request, set }) => {
    const { pathname } = new URL(request.url);
    if (pathname.startsWith("/api")) {
      set.status = 404;
      return { error: "Endpoint API tidak ditemukan" };
    }
    return serveSpa(pathname);
  })
  .listen(PORT);

const uiStatus = existsSync(DIST_INDEX)
  ? `UI:  http://localhost:${PORT}`
  : `UI:  belum di-build (pakai \`bun run dev\` → Vite di port 5173)`;

console.log(`🦊 Memoire jalan di http://localhost:${PORT}`);
console.log(`   API: http://localhost:${PORT}/api`);
console.log(`   ${uiStatus}`);
