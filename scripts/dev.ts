// `bun run dev` — satu perintah untuk dua proses saat development:
//   1. server Bun (src/server, watch, port 3000) — API /api + aset /assets
//   2. Vite dev (port 5173) — HMR client, mem-proxy /api & /assets ke server
// Mode produksi tidak memakai file ini: `bun run build` lalu `bun run start`
// (server menyajikan dist/ + API di satu port). Ctrl+C mematikan keduanya.
export {};
const children = [
  Bun.spawn(["bun", "--watch", "src/server/index.ts"], {
    stdout: "inherit",
    stderr: "inherit",
  }),
  Bun.spawn(["bun", "vite"], { stdout: "inherit", stderr: "inherit" }),
];

let stopping = false;

function stopAll(code: number): void {
  if (stopping) return;
  stopping = true;
  for (const child of children) child.kill();
  process.exit(code);
}

process.on("SIGINT", () => stopAll(0));
process.on("SIGTERM", () => stopAll(0));

// Kalau salah satu proses mati (port dipakai, error, dsb), matikan yang lain
// supaya tidak ada proses menggantung.
await Promise.race(children.map((child) => child.exited));
stopAll(1);
