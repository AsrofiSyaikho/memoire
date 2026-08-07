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
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api/client";
import { useSession } from "../context/SessionContext";
import styles from "./DonePage.module.css";

export default function DonePage() {
  const navigate = useNavigate();
  const { template, source, sessionId, reset } = useSession();

  // Guard sama seperti halaman lain di alur ini — tapi TIDAK memanggil reset()
  // di sini, karena redirect ini cuma buat akses langsung/nyasar ke /done tanpa
  // lewat alur (context kosong dari awal), bukan bagian dari flow selesai normal.
  useEffect(() => {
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
    reset();
    navigate("/template");
  }

  function handleDone() {
    // "Selesai" — reset semua state sesi lalu kembali ke landing page,
    // titik reset resmi sesuai catatan di HomePage.tsx & SessionContext.tsx.
    reset();
    navigate("/");
  }

  return (
    <div className={styles.page}>
      <div className={styles.blobTeal} aria-hidden="true" />
      <div className={styles.blobPurple} aria-hidden="true" />
      <div className={styles.blobYellow} aria-hidden="true" />

      <ConfettiShapes />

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
              <button
                type="button"
                className={styles.retryButton}
                onClick={() => setImageFailed(false)}
              >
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
            Selesai
          </button>
        </div>
      </main>
    </div>
  );
}

function ConfettiShapes() {
  return (
    <svg className={styles.confetti} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
      <circle cx="8" cy="18" r="2.4" fill="var(--color-pink-pop)" />
      <circle cx="92" cy="70" r="2" fill="var(--color-teal-bright)" />
      <circle cx="14" cy="82" r="1.6" fill="var(--color-sun-yellow)" />
      <rect x="88" y="10" width="4" height="4" fill="var(--color-bold-purple)" transform="rotate(20 90 12)" />
      <polygon points="6,50 10,58 2,58" fill="var(--color-sun-yellow)" />
      <polygon points="94,38 98,46 90,46" fill="var(--color-pink-pop)" />
    </svg>
  );
}