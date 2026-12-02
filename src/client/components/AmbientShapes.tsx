import type { CSSProperties, ReactElement } from "react";
import styles from "./AmbientShapes.module.css";

interface AmbientShapesProps {
  /** Dua varian posisi/warna supaya halaman bersebelahan di alur tidak identik. */
  variant?: "a" | "b";
}

/** Lapisan bentuk-bentuk Memphis ambient di sudut layar.
 *  MURNI animasi CSS (transform/opacity saja) — tanpa listener JS & tanpa
 *  re-render, jadi aman dipasang di halaman apa pun termasuk sekitar alur
 *  capture. Hormati prefers-reduced-motion lewat override global index.css.
 *
 *  Catatan penggunaan: pasang sebagai anak pertama .page; konten utama halaman
 *  harus diberi position relative + z-index 1 supaya selalu di atas lapisan ini. */
export default function AmbientShapes({ variant = "a" }: AmbientShapesProps) {
  const isA = variant === "a";

  const shapes: { className: string; style: CSSProperties; svg: ReactElement }[] = [
    {
      className: `${styles.shape} ${isA ? styles.ringA : styles.ringB} ${styles.bobA}`,
      style: {},
      svg: (
        <svg viewBox="0 0 44 44">
          <circle cx="22" cy="22" r="17" fill="none" stroke={isA ? "var(--color-teal-bright)" : "var(--color-sun-yellow)"} strokeWidth="6" />
        </svg>
      ),
    },
    {
      className: `${styles.shape} ${isA ? styles.plusA : styles.plusB} ${styles.bobB}`,
      style: {},
      svg: (
        <svg viewBox="0 0 44 44">
          <path d="M18 2 h8 v16 h16 v8 h-16 v16 h-8 v-16 h-16 v-8 h16 z" fill={isA ? "var(--color-bold-purple)" : "var(--color-pink-pop)"} />
        </svg>
      ),
    },
    {
      className: `${styles.shape} ${isA ? styles.triangleA : styles.triangleB} ${styles.bobC}`,
      style: {},
      svg: (
        <svg viewBox="0 0 44 40">
          <polygon points="22,3 41,37 3,37" fill={isA ? "var(--color-sun-yellow)" : "var(--color-teal-bright)"} stroke="var(--color-ink-black)" strokeWidth="3" strokeLinejoin="round" />
        </svg>
      ),
    },
    {
      className: `${styles.shape} ${isA ? styles.zigzagA : styles.zigzagB} ${styles.bobB} ${styles.hideSm}`,
      style: {},
      svg: (
        <svg viewBox="0 0 96 24">
          <path d="M3 18 L15 6 L27 18 L39 6 L51 18 L63 6 L75 18 L87 6" fill="none" stroke={isA ? "var(--color-pink-pop)" : "var(--color-bold-purple)"} strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      ),
    },
    {
      className: `${styles.shape} ${isA ? styles.dotA : styles.dotB} ${styles.bobA} ${styles.hideSm}`,
      style: {},
      svg: (
        <svg viewBox="0 0 20 20">
          <circle cx="10" cy="10" r="8" fill={isA ? "var(--color-pink-pop)" : "var(--color-sun-yellow)"} />
        </svg>
      ),
    },
  ];

  return (
    <div className={styles.layer}>
      {shapes.map((shape, i) => (
        <span key={i} className={shape.className} style={shape.style}>
          {shape.svg}
        </span>
      ))}
    </div>
  );
}
