import { Elysia } from "elysia";
import { cors } from "@elysiajs/cors";
import { initSchema } from "./storage/db";
import { templatesRoutes } from "./routes/templates";
import { sessionsRoutes } from "./routes/sessions";
import { captureRoutes } from "./routes/capture";
import { photosRoutes } from "./routes/photos";
import { oauthRoutes } from "./routes/oauth";

initSchema();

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
  .listen(3000);

console.log(`🦊 Memoire backend jalan di http://${app.server?.hostname}:${app.server?.port}`);
console.log(`   CORS diizinkan untuk origin: ${FRONTEND_ORIGIN}`);