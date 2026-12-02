// Modul F3 — CameraSourceCard
// Disederhanakan dari versi lama (3 kartu DSLR/Webcam/Upload) jadi komponen generic
// yang dipakai 2x di SourceSelectModal: kartu "Kamera" (webcam/capture card/OBS Virtual
// Camera — semuanya getUserMedia, jadi 1 pilihan) dan kartu "Galeri" (upload file).
// Lihat FLOW.md step 4 & UI_DESIGN_AND_TEMPLATES.md layar 3.
import type { ReactNode } from "react";
import styles from "./CameraSourceCard.module.css";

interface TipSection {
  summary: string;
  items: string[];
}

interface CameraSourceCardProps {
  icon: ReactNode;
  title: string;
  description: string;
  /** Warna aksen lingkaran ikon (token CSS var, mis. "var(--color-pink-pop)"). */
  accent?: string;
  onSelect: () => void;
  loading?: boolean;
  disabled?: boolean;
  /** Info collapsible (dipakai kartu Kamera untuk tips capture card / OBS Virtual Camera). */
  tips?: TipSection[];
}

export default function CameraSourceCard({
  icon,
  title,
  description,
  accent = "var(--color-sun-yellow)",
  onSelect,
  loading = false,
  disabled = false,
  tips,
}: CameraSourceCardProps) {
  return (
    <div className={`${styles.card} ${loading ? styles.cardLoading : ""}`}>
      <button type="button" className={styles.mainButton} onClick={onSelect} disabled={disabled || loading}>
        <span
          className={styles.iconCircle}
          style={{ background: accent }}
          aria-hidden="true"
        >
          {icon}
        </span>
        <span className={styles.title}>{title}</span>
        <span className={styles.description}>{description}</span>
        {loading && (
          <span className={styles.loadingRow}>
            <span className={styles.spinner} aria-hidden="true" />
            Menyiapkan sesi...
          </span>
        )}
        {!loading && !disabled && <span className={styles.pickHint}>Klik untuk pilih</span>}
      </button>

      {tips && tips.length > 0 && (
        <div className={styles.tips}>
          {tips.map((tip) => (
            <details key={tip.summary} className={styles.tipDetails}>
              <summary className={styles.tipSummary}>{tip.summary}</summary>
              <ul className={styles.tipList}>
                {tip.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </details>
          ))}
        </div>
      )}
    </div>
  );
}
