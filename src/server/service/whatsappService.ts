// whatsappService — singleton koneksi WhatsApp via Baileys (Modul W1).
//
// Alur linking (dilakukan SEKALI di server, lewat halaman /whatsapp di frontend):
//   startWhatsAppService() dipanggil saat backend boot -> socket konek ->
//   kalau belum pernah linked, event `qr` berisi string QR -> diubah jadi
//   PNG data-url -> ditampilkan di halaman setup -> user scan ->
//   event `connection.open` -> kredensial tersimpan di storage/wa-auth/ ->
//   boot berikutnya auto-reconnect tanpa scan ulang.
//
// Pengiriman: sendImage(phone, filePath) kirim hasil photostrip final
// (attach gambar + caption fixed, keputusan user).
//
// CATATAN RISIKO (disetujui user): Baileys adalah API tidak resmi WhatsApp —
// secara teori akun pengirim bisa dibatasi Meta. Pakai nomor pribadi dengan
// pemahaman itu, volume kirim rendah (personal use).
import makeWASocket, {
  useMultiFileAuthState,
  fetchLatestBaileysVersion,
  DisconnectReason,
  type WASocket,
} from "baileys";
import QRCode from "qrcode";
import { rmSync } from "node:fs";
import { join } from "node:path";
import { getWaCaption } from "../utils/settings";

// Ikut LOCAL_STORAGE_PATH supaya di Docker/Railway kredensial WA berada di
// volume /data (default lokal tetap storage/wa-auth).
const AUTH_DIR = join(process.env.LOCAL_STORAGE_PATH || "./storage", "wa-auth");
const RECONNECT_DELAY_MS = 4000;

/** Caption kirim WA kini bisa diubah Admin dari panel admin
 *  (settings.wa_caption, nilai awal seedSettings di storage/db.ts). */
interface WhatsappState {
  connected: boolean;
  phone: string | null;
  qrDataUrl: string | null;
}

let sock: WASocket | null = null;
let qrDataUrl: string | null = null;
let connectedPhone: string | null = null;
let started = false;
let restarting = false;

/** Normalisasi nomor Indonesia ke format jid WA: 08xx / +62xx / 62xx / 8xx -> 62xx.
 *  Melempar Error kalau hasilnya tidak masuk akal (terlalu pendek/panjang). */
export function normalizeWaNumber(raw: string): string {
  let digits = raw.replace(/\D/g, "");
  if (digits.startsWith("0")) {
    digits = "62" + digits.slice(1);
  } else if (digits.startsWith("8")) {
    digits = "62" + digits;
  }
  if (digits.length < 9 || digits.length > 15) {
    throw new Error("Nomor WhatsApp tidak valid. Contoh format: 081234567890");
  }
  return digits;
}

function jidFor(digits: string): string {
  return `${digits}@s.whatsapp.net`;
}

/** Ambil nomor dari jid user (contoh "6281234567890:12@s.whatsapp.net"). */
function phoneFromJid(jid: string | undefined): string | null {
  if (!jid) return null;
  const match = jid.match(/^(\d+)/);
  return match ? match[1] : null;
}

export function startWhatsAppService(): void {
  if (started) return;
  started = true;
  void connect();
}

async function connect(): Promise<void> {
  restarting = false;
  // QR lama tidak valid lagi begitu socket baru dibuat — kosongkan dulu supaya
  // frontend tidak menampilkan QR kedaluwarsa.
  qrDataUrl = null;
  try {
    const { state, saveCreds } = await useMultiFileAuthState(AUTH_DIR);
    const { version } = await fetchLatestBaileysVersion();
    console.log(`[whatsapp] konek... (WA Web v${version.join(".")})`);

    sock = makeWASocket({
      version,
      auth: state,
      printQRInTerminal: false,
    });

    sock.ev.on("creds.update", saveCreds);

    sock.ev.on("connection.update", async (update) => {
      if (update.qr) {
        // QR baru terbit (regenerate tiap ~60 detik sampai discan).
        try {
          qrDataUrl = await QRCode.toDataURL(update.qr, {
            width: 512,
            // Quiet zone 4 modul di sekeliling QR — standar spec QR. Dulu 1 dan
            // QR susah/kegagalan scan; 4 + background putih = paling andal.
            margin: 4,
            color: { dark: "#1a1a1a", light: "#ffffff" },
          });
          console.log("[whatsapp] QR baru tersedia (menunggu scan di halaman /whatsapp)");
        } catch (err) {
          console.error("[whatsapp] gagal render QR:", err);
        }
      }

      if (update.connection === "open") {
        connectedPhone = phoneFromJid(sock?.user?.id);
        qrDataUrl = null;
        console.log(`[whatsapp] ✅ terhubung sebagai ${connectedPhone}`);
      }

      if (update.connection === "close") {
        const statusCode = (update.lastDisconnect?.error as { output?: { statusCode?: number } })?.output
          ?.statusCode;
        const loggedOut = statusCode === DisconnectReason.loggedOut;

        if (loggedOut) {
          // Sesi invalid (dilogout dari HP / kredensial kedaluwarsa). Dulu service
          // berhenti total di sini — akibatnya QR tidak pernah terbit lagi dan
          // tombol Refresh QR selalu null (bug). Sekarang: hapus kredensial lama
          // lalu langsung konek ulang supaya QR BARU otomatis terbit.
          console.log("[whatsapp] sesi loggedOut — hapus kredensial lama & konek ulang untuk QR baru");
          connectedPhone = null;
          qrDataUrl = null;
          sock = null;
          started = false;
          try {
            rmSync(AUTH_DIR, { recursive: true, force: true });
          } catch {
            // Folder mungkin sudah tidak ada — aman diabaikan.
          }
          startWhatsAppService();
          return;
        }

        // Selain logout eksplisit (mis. restartRequired, timout, koneksi putus)
        // -> auto-reconnect. Guard `restarting` mencegah double-restart karena
        // event close bisa terpancar lebih dari sekali.
        if (!restarting) {
          restarting = true;
          console.log(`[whatsapp] koneksi putus (code ${statusCode}), reconnect ${RECONNECT_DELAY_MS}ms...`);
          setTimeout(() => {
            started = false;
            startWhatsAppService();
          }, RECONNECT_DELAY_MS);
        }
      }
    });
  } catch (err) {
    console.error("[whatsapp] gagal inisialisasi Baileys:", err);
    started = false;
    throw err;
  }
}

export function getWhatsappState(): WhatsappState {
  return {
    connected: connectedPhone !== null,
    phone: connectedPhone,
    qrDataUrl,
  };
}

/** Logout + hapus kredensial tersimpan — user harus scan ulang setelah ini. */
export async function logoutWhatsapp(): Promise<void> {
  try {
    await sock?.logout();
  } catch {
    // Sesi mungkin sudah mati — lanjut bersihkan state lokal saja.
  }
  sock?.end(undefined);
  sock = null;
  connectedPhone = null;
  qrDataUrl = null;
  started = false;
  // Hapus folder kredensial supaya konek berikutnya dijamin minta QR baru,
  // bukan mencoba sesi lama yang sudah di-unlink di server WA.
  try {
    rmSync(AUTH_DIR, { recursive: true, force: true });
  } catch {
    // Folder mungkin sudah tidak ada — aman diabaikan.
  }
  console.log(`[whatsapp] logout — kredensial ${AUTH_DIR} dihapus`);
  // Sesi berikutnya wajib scan ulang: socket baru langsung dibuat supaya QR
  // baru benar-benar terbit (tanpa ini qrDataUrl tetap null sampai restart).
  startWhatsAppService();
}

/** Kirim gambar (photostrip final) ke nomor tujuan + caption fixed.
 *  Melempar Error dengan pesan ramah-user kalau belum terhubung / nomor salah. */
export async function sendImage(
  phone: string,
  filePath: string,
  sessionId?: number
): Promise<string> {
  if (!sock || !connectedPhone) {
    throw new Error("WhatsApp belum terhubung. Scan QR dulu di halaman Hubungkan WhatsApp.");
  }
  const digits = normalizeWaNumber(phone);
  const buffer = Buffer.from(await Bun.file(filePath).arrayBuffer());
  const result = await sock.sendMessage(jidFor(digits), {
    image: buffer,
    caption: getWaCaption(),
  });
  const waMessageId = result?.key?.id ?? "";

  // [ADMIN] Catat waktu kirim terakhir untuk riwayat sesi di panel admin.
  if (sessionId != null) {
    try {
      const { db } = await import("../storage/db");
      db.prepare("UPDATE sessions SET wa_sent_at = datetime('now') WHERE id = ?").run(sessionId);
    } catch {
      // Riwayat admin tidak boleh menggagalkan pengiriman.
    }
  }

  return waMessageId;
}
