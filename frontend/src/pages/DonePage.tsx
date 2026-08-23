// Modul F7 — DonePage
// Layar penutup sesi (lihat FLOW.md step 7 & UI_DESIGN_AND_TEMPLATES.md layar 8):
// preview photostrip final + ucapan penutup + "Ambil foto lagi" (sesi baru,
// balik ke /template) / "Selesai" (reset SessionContext, balik ke /).
//
// Catatan penting: sessionId & template masih ada di context sesaat halaman ini
// pertama render (ReviewPage belum reset apa-apa saat navigate("/done")) — jadi
// preview <img> di sini masih bisa pakai sessionId yang sama persis seperti di
// ReviewPage. reset() baru dipanggil di dalam handler tombol, BUKAN di useEffect
// mount, supaya gambar sempat kelihatan dulu sebelum context-nya kosong.
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api/client";
import { useSession } from "../context/SessionContext";
import styles from "./DonePage.module.css";

export default function DonePage() {
  const navigate = useNavigate();
  const { template, source, sessionId, reset } = useSession();

  // [BUGFIX] Dulu: klik "Selesai" → reset() mengosongkan context → guard di
  // bawah ikut jalan lagi, lihat context kosong, lalu navigate("/template",
  // { replace: true }) MENIMPA navigasi ke "/" yang baru dipanggil — makanya
  // user selalu mendarat di /template. Sekarang guard ditandai `leavingRef`:
  // begitu salah satu tombol keluar sengaja di-klik (yang memang me-reset
  // context), guard tidak boleh ikut campur navigasinya lagi.
  const leavingRef = useRef(false);

  // Guard ini cuma buat akses langsung/nyasar ke /done tanpa lewat alur
  // (context kosong dari awal) — bukan bagian dari flow selesai normal.
  useEffect(() => {
    if (leavingRef.current) return;
    if (!template || !source || !sessionId) {
      navigate("/template", { replace: true });
    }
  }, [template, source, sessionId, navigate]);

  const [imageFailed, setImageFailed] = useState(false);

  if (!template || !source || !sessionId) {
    return null;
  }

  function handleTakeAnother() {
    // "Ambil foto lagi" — balik ke pemilihan template untuk sesi yang benar-benar
    // baru (bukan cuma retake capture seperti di ReviewPage), jadi reset penuh
    // context dulu baru navigate, konsisten dengan makna tombol ini di FLOW.md step 7.
    leavingRef.current = true;
    reset();
    navigate("/template");
  }

  function handleDone() {
    // "Selesai" — reset semua state sesi lalu kembali ke landing page,
    // titik reset resmi sesuai catatan di HomePage.tsx & SessionContext.tsx.
    leavingRef.current = true;
    reset();
    navigate("/");
  }

  return (
    <div className={styles.page}>
      <div className={styles.blobTeal} aria-hidden="true" />
      <div className={styles.blobPurple} aria-hidden="true" />
      <div className={styles.blobYellow} aria-hidden="true" />

      <FallingConfetti />

      <main className={styles.content}>
        <span className={styles.eyebrow}>sesi selesai</span>
        <h1 className={styles.title}>Makasih udah mampir! 🎉</h1>
        <p className={styles.subtitle}>
          Photostrip {template.name} kamu udah aman tersimpan.
        </p>

        <div className={styles.previewFrame}>
          {imageFailed ? (
            <div className={styles.previewError}>
              <p>Nggak bisa muat preview hasil.</p>
              <button type="button" className={styles.retryButton} onClick={() => setImageFailed(false)}>
                Coba lagi
              </button>
            </div>
          ) : (
            <img
              src={api.getSessionDownloadUrl(sessionId)}
              alt="Hasil photostrip"
              className={styles.previewImage}
              onError={() => setImageFailed(true)}
            />
          )}
        </div>

        <div className={styles.actions}>
          <button type="button" className={styles.secondaryButton} onClick={handleTakeAnother}>
            ↺ Ambil foto lagi
          </button>
          <button type="button" className={styles.cta} onClick={handleDone}>
            Selesai →
          </button>
        </div>
      </main>
    </div>
  );
}

const CONFETTI_COLORS = [
  "var(--color-pink-pop)",
  "var(--color-teal-bright)",
  "var(--color-sun-yellow)",
  "var(--color-bold-purple)",
];

/** Confetti jatuh berulang (CSS murni, hormati prefers-reduced-motion lewat
 *  override global di index.css). Posisi/durasi/warna dibuat bervariasi agar
 *  terasa meriah tapi tetap ringan — hanya transform & opacity yang dianimasikan. */
function FallingConfetti() {
  const pieces = Array.from({ length: 16 }, (_, i) => ({
    left: `${(i * 37) % 100}%`,
    delay: `${-(i * 0.9)}s`,
    duration: `${7 + ((i * 13) % 5)}s`,
    color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
    round: i % 3 === 0,
    size: i % 2 === 0 ? 10 : 8,
  }));

  return (
    <div className={styles.confetti} aria-hidden="true">
      {pieces.map((piece, i) => (
        <span
          key={i}
          className={`${styles.confettiPiece} ${piece.round ? styles.confettiRound : ""}`}
          style={{
            left: piece.left,
            width: piece.size,
            height: piece.round ? piece.size : piece.size * 1.4,
            background: piece.color,
            animationDelay: piece.delay,
            animationDuration: piece.duration,
          }}
        />
      ))}
    </div>
  );
}
