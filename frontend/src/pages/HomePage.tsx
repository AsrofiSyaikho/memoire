// Modul F1 — HomePage
// Landing page statis: branding Memoire + satu CTA besar "Ayo mulai!".
// Tidak lagi berisi pilihan sumber kamera (lihat UI_DESIGN_AND_TEMPLATES.md layar 1 & 3).
//
// Catatan: HomePage TIDAK memanggil SessionContext.reset() di sini. Reset state sesi
// (template/source/sessionId) jadi tanggung jawab DonePage (Modul F7) sebelum navigate
// balik ke "/" — lihat FLOW.md step 7. HomePage cuma titik masuk statis.
import { useNavigate } from "react-router-dom";
import styles from "./HomePage.module.css";

export default function HomePage() {
  const navigate = useNavigate();

  return (
    <div className={styles.page}>
      <div className={styles.blobTeal} aria-hidden="true" />
      <div className={styles.blobPurple} aria-hidden="true" />
      <div className={styles.blobYellow} aria-hidden="true" />

      <ConfettiShapes />

      <main className={styles.hero}>
        <div className={styles.photostrip} aria-hidden="true">
          <div className={styles.photostripFrame} style={{ background: "var(--color-teal-bright)" }} />
          <div className={styles.photostripFrame} style={{ background: "var(--color-sun-yellow)" }} />
          <div className={styles.photostripFrame} style={{ background: "var(--color-bold-purple)" }} />
          <span className={styles.photostripLabel}>memoire</span>
        </div>

        <div className={styles.copy}>
          <span className={styles.eyebrow}>photobooth pribadimu</span>

          <h1 className={styles.title}>
            Memoire
            <svg
              className={styles.underline}
              viewBox="0 0 220 20"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <path
                d="M2 14C40 4 80 4 110 12C140 20 180 4 218 10"
                fill="none"
                stroke="var(--color-pink-pop)"
                strokeWidth="6"
                strokeLinecap="round"
              />
            </svg>
          </h1>

          <p className={styles.tagline}>
            Pilih template, Nyalain kamera, senyum tiga detik — hasilnya langsung
            jadi photostrip yang siap disimpan &amp; dibagikan.
          </p>

          <button type="button" className={styles.cta} onClick={() => navigate("/template")}>
            Ayo mulai!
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
