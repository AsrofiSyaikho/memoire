// Modul F3 — CameraSourceCard
// Disederhanakan dari versi lama (3 kartu DSLR/Webcam/Upload) jadi komponen generic
// yang dipakai 2x di SourceSelectPage: kartu "Kamera" (webcam/capture card/OBS Virtual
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
  onSelect,
  loading = false,
  disabled = false,
  tips,
}: CameraSourceCardProps) {
  return (
    <div className={styles.card}>
      <button type="button" className={styles.mainButton} onClick={onSelect} disabled={disabled || loading}>
        <span className={styles.icon} aria-hidden="true">
          {icon}
        </span>
        <span className={styles.title}>{title}</span>
        <span className={styles.description}>{description}</span>
        {loading && <span className={styles.loadingText}>Menyiapkan sesi...</span>}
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