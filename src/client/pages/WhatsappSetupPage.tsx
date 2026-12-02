// Modul W1 — WhatsappSetupPage (route /whatsapp)
// Halaman setup WhatsApp PER SESI: tampilkan QR Baileys agar akun pengirim
// tertaut selama sesi berjalan. Tautan diputus saat pengguna menekan
// "Selesai" di /review (POST /whatsapp/logout menghapus kredensial), jadi
// setiap sesi baru wajib scan QR lagi.
//
// [Revisi user] QR TIDAK di-refresh otomatis per interval — generate sekali
// saat halaman dibuka; kalau kedaluwarsa/gagal, ada tombol "Refresh QR"
// manual dengan cooldown 10 detik. Polling yang tersisa HANYA cek status
// koneksi (untuk mendeteksi berhasilnya scan) — tidak menyentuh QR di layar.
//
// [Revisi user] Begitu berhasil connect, otomatis balik ke halaman asal
// (default /review) — bukan berhenti di halaman utama.
import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { api, ApiError } from "../api/client";
import AmbientShapes from "../components/AmbientShapes";
import styles from "./WhatsappSetupPage.module.css";

const REFRESH_COOLDOWN_S = 10;
const REDIRECT_DELAY_MS = 1500;

export default function WhatsappSetupPage() {
  const navigate = useNavigate();
  const location = useLocation();
  // Halaman asal pemanggil (ReviewPage mengirim state.from) — fallback /review.
  const returnTo = (location.state as { from?: string } | null)?.from ?? "/review";

  const [status, setStatus] = useState<"loading" | "waiting" | "connected" | "error">("loading");
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [phone, setPhone] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const cooldownRef = useRef<number | null>(null);

  const applyConnected = useCallback((connectedPhone: string | null) => {
    setPhone(connectedPhone);
    setStatus("connected");
  }, []);

  /** Ambil QR TERBARU dari backend sekali (dipanggil manual / saat mount). */
  const loadQr = useCallback(async () => {
    try {
      const qr = await api.getWhatsappQr();
      setQrDataUrl(qr.qrDataUrl);
      setStatus("waiting");
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        // 409 = backend bilang sudah connected — sinkronkan tampilan.
        try {
          const s = await api.getWhatsappStatus();
          applyConnected(s.phone);
          return;
        } catch {
          /* jatuh ke error di bawah */
        }
      }
      setErrorMessage(err instanceof ApiError ? err.message : "Tidak bisa menghubungi backend.");
      setStatus("error");
    }
  }, [applyConnected]);

  // Saat halaman dibuka: cek status sekali → kalau belum linked, generate QR 1x.
  useEffect(() => {
    void (async () => {
      try {
        const s = await api.getWhatsappStatus();
        if (s.connected) {
          applyConnected(s.phone);
          return;
        }
        await loadQr();
      } catch (err) {
        setErrorMessage(err instanceof ApiError ? err.message : "Tidak bisa menghubungi backend.");
        setStatus("error");
      }
    })();
  }, [applyConnected, loadQr]);

  // Cooldown tombol refresh (tick per detik sampai 0).
  useEffect(() => {
    if (cooldown <= 0) return;
    cooldownRef.current = window.setInterval(() => {
      setCooldown((c) => Math.max(c - 1, 0));
    }, 1000);
    return () => {
      if (cooldownRef.current !== null) window.clearInterval(cooldownRef.current);
    };
  }, [cooldown > 0]); // eslint-disable-line react-hooks/exhaustive-deps

  function handleRefreshQr() {
    if (cooldown > 0) return;
    setCooldown(REFRESH_COOLDOWN_S);
    void loadQr();
  }

  // Deteksi berhasil scan: polling ringan HANYA endpoint status (bukan QR) —
  // tampilan QR di layar tidak tersentuh sama sekali selama menunggu.
  useEffect(() => {
    if (status !== "waiting") return;
    const timer = window.setInterval(async () => {
      try {
        const s = await api.getWhatsappStatus();
        if (s.connected) applyConnected(s.phone);
      } catch {
        // Backend sesaat tidak reachable — biarkan interval berikutnya yang coba.
      }
    }, 3000);
    return () => window.clearInterval(timer);
  }, [status, applyConnected]);

  // Begitu connected: perlihatkan konfirmasi sukses sebentar, lalu otomatis
  // balik ke halaman asal (default /review) — sesuai keputusan user.
  useEffect(() => {
    if (status !== "connected") return;
    const timer = window.setTimeout(() => navigate(returnTo, { replace: true }), REDIRECT_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [status, navigate, returnTo]);

  return (
    <div className={styles.page}>
      <AmbientShapes variant="b" />

      <header className={styles.header}>
        <span className={styles.eyebrow}>Setup WhatsApp · per sesi</span>
        <h1 className={styles.title}>Hubungkan WhatsApp</h1>
        <p className={styles.subtitle}>
          Silahkan scan QR ini agar bisa mengirim ke WhatsApp.
        </p>
      </header>

      <main className={styles.card}>
        {status === "loading" && <p className={styles.stateText}>Menyiapkan QR…</p>}

        {status === "error" && (
          <div className={styles.stateBox}>
            <span className={styles.stateEmoji} aria-hidden="true">
              😥
            </span>
            <p>{errorMessage}</p>
            <button type="button" className={styles.retryButton} onClick={() => void loadQr()}>
              Coba lagi
            </button>
          </div>
        )}

        {status === "waiting" && (
          <div className={styles.qrSection}>
            <div className={styles.qrFrame}>
              {qrDataUrl ? (
                <img src={qrDataUrl} alt="QR Code WhatsApp" className={styles.qrImage} />
              ) : (
                <div className={styles.qrPlaceholder}>
                  <span aria-hidden="true">📷</span>
                  Menyiapkan QR…
                  <br />
                  Kalau lama kosong, klik "Refresh QR" lagi.
                </div>
              )}
            </div>

            <button
              type="button"
              className={styles.refreshButton}
              onClick={handleRefreshQr}
              disabled={cooldown > 0}
            >
              {cooldown > 0 ? `Refresh QR (${cooldown}s)` : "↻ Refresh QR"}
            </button>

            <ol className={styles.steps}>
              <li>Buka WhatsApp di HP kamu</li>
              <li>
                Masuk ke <strong>Setelan → Perangkat Tertaut</strong> (Linked devices)
              </li>
              <li>
                Pilih <strong>Tautkan Perangkat</strong>, lalu arahkan ke QR di atas
              </li>
            </ol>

            <p className={styles.note}>
              Kalau QR kedaluwarsa atau gagal di-scan, klik <strong>Refresh QR</strong> untuk
              generate ulang. Tautan ini hanya berlaku untuk <strong>sesi ini</strong> — begitu
              kamu menekan "Selesai", WhatsApp otomatis terputus dan sesi berikutnya scan lagi.
            </p>
          </div>
        )}

        {status === "connected" && (
          <div className={styles.connectedBox}>
            <span className={styles.connectedEmoji} aria-hidden="true">✅</span>
            <p className={styles.connectedTitle}>WhatsApp terhubung!</p>
            <p className={styles.connectedPhone}>{phone}</p>
            <p className={styles.note}>Mengalihkan balik ke halaman hasil…</p>
          </div>
        )}
      </main>
    </div>
  );
}
