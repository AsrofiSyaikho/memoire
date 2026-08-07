// [F9 v2, baru] BorderMask — bungkus children (biasanya <video> atau kotak
// placeholder) dengan MASKING BENERAN ke bentuk border style, pakai CSS
// clip-path lewat <clipPath clipPathUnits="objectBoundingBox">. Path yang
// dipakai adalah path ternormalisasi (0..1) yang SAMA PERSIS dengan yang
// dipakai backend buat mask+stroke hasil final (lihat decorations/catalog.ts
// getBorderStylePath) — objectBoundingBox otomatis scale path 0..1 itu ke
// ukuran box children saat ini, jadi selaras di ukuran layar berapa pun tanpa
// perlu tahu w/h piksel aktual.
//
// Beda dari DecorationLayer v1 lama (dihapus di F9 v2): DecorationLayer dulu
// menggambar border sebagai OVERLAY SVG generik di atas video ("vibe-check",
// TIDAK benar-benar clip video-nya). Sekarang video-nya SENDIRI yang di-clip
// via CSS, jadi preview akurat 1:1 sama bentuk hasil final.
//
// Dipakai di: LivePreviewPage & CountdownPage (bungkus <video>), dan
// CustomizePage (bungkus placeholder warna tiap slot).
import { useId, type ReactNode } from "react";
import { BORDER_STYLES } from "../decorations/catalog";
import styles from "./BorderMask.module.css";

interface BorderMaskProps {
  borderStyleKey: string | null;
  children: ReactNode;
}

export default function BorderMask({ borderStyleKey, children }: BorderMaskProps) {
  const clipId = useId();
  const style = borderStyleKey ? BORDER_STYLES.find((s) => s.key === borderStyleKey) : undefined;
  const d = style ? style.path(1, 1) : null;
  const strokeVisible = style?.strokeVisible ?? true;

  return (
    <div className={styles.wrap}>
      <div className={styles.clipped} style={d ? { clipPath: `url(#${clipId})` } : undefined}>
        {children}
      </div>

      {d && (
        <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
          <defs>
            <clipPath id={clipId} clipPathUnits="objectBoundingBox">
              <path d={d} />
            </clipPath>
          </defs>
        </svg>
      )}

      {/* Stroke bingkai — path yang SAMA, digambar ulang sebagai outline di
          atas hasil clip. viewBox 0 0 1 1 + non-scaling-stroke supaya lebar
          garis tetap konsisten kelihatan di ukuran box berapa pun. */}
      {d && strokeVisible && (
        <svg className={styles.strokeOverlay} viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true">
          <path d={d} fill="none" stroke="#1a1a1a" strokeWidth={0.018} vectorEffect="non-scaling-stroke" />
        </svg>
      )}
    </div>
  );
}
