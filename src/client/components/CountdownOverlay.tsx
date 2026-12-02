// Modul F5 — CountdownOverlay
// Komponen presentational murni: nampilin angka countdown / status singkat di
// tengah preview, dengan animasi bounce/scale tiap kali "display" berubah.
// Dipakai CountdownPage buat 3 fase: hitungan mundur (angka), lagi capture
// (ikon kamera), dan jeda antar-slot (pesan singkat).
import styles from "./CountdownOverlay.module.css";

interface CountdownOverlayProps {
  display: string | number;
  variant?: "number" | "flash" | "message";
}

export default function CountdownOverlay({ display, variant = "number" }: CountdownOverlayProps) {
  return (
    <div className={styles.overlay} aria-live="polite">
      {/* key={display} sengaja dipakai supaya React remount elemen ini tiap
          angka/pesan berubah — itu yang men-trigger ulang animasi CSS. */}
      <span key={display} className={`${styles.content} ${styles[variant]}`}>
        {display}
      </span>
    </div>
  );
}