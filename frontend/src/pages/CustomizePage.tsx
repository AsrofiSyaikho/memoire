// [F9 v2] CustomizePage — SEKARANG CUMA BORDER (panel stiker/emoji dicabut,
// pindah ke DecoratePage baru yang muncul SETELAH foto jadi — lihat
// checkpoint.md "Frontend Plan (F9 v2)"). Halaman di antara TemplateSelectPage
// dan SourceSelectModal (lihat FLOW.md step 3.5). Klik "Lanjut →" membuka
// SourceSelectModal di atas halaman ini (sama seperti pola lama).
//
// Beda dari v1: preview kanvas dulu 1 kotak utuh dengan border digambar di
// keliling strip. Sekarang border per-slot — kanvas preview menampilkan grid
// slot sesuai template.slot_layout, tiap slot placeholder di-mask ke border
// style aktif (lewat BorderMask, clip-path CSS) supaya identik dengan hasil
// render final backend. Daftar border style juga sudah GLOBAL (tidak lagi
// difilter per layout_type+slot_count template).
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useSession } from "../context/SessionContext";
import {
  BORDER_STYLES,
  getDefaultBorderStyleKey,
  getBorderStyleFooterRatio,
  isValidBorderStyleKey,
} from "../decorations/catalog";
import BorderMask from "../components/BorderMask";
import SourceSelectModal from "../components/SourceSelectModal";
import styles from "./CustomizePage.module.css";

export default function CustomizePage() {
  const navigate = useNavigate();
  const { template, borderStyleKey, setBorderStyleKey } = useSession();

  useEffect(() => {
    if (!template) {
      navigate("/template", { replace: true });
    }
  }, [template, navigate]);

  const [modalOpen, setModalOpen] = useState(false);

  // Default border otomatis terpilih begitu halaman dibuka (atau kalau
  // borderStyleKey yang ada di context ternyata sudah tidak dikenal — mis.
  // key lama dari sesi sebelumnya). Tidak ada tombol "Lewati" terpisah,
  // karena user selalu punya border aktif dari awal.
  useEffect(() => {
    if (!template) return;
    if (!borderStyleKey || !isValidBorderStyleKey(borderStyleKey)) {
      setBorderStyleKey(getDefaultBorderStyleKey());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [template?.id]);

  if (!template) {
    return null;
  }

  const lastSlot = template.slot_layout[template.slot_layout.length - 1];
  const footerRatio = getBorderStyleFooterRatio(borderStyleKey);
  const footerHeightPx = lastSlot ? Math.round(lastSlot.height * footerRatio) : 0;
  const previewCanvasHeight = template.canvas_height + footerHeightPx;
  const selectedStyle = borderStyleKey
    ? BORDER_STYLES.find((s) => s.key === borderStyleKey)
    : undefined;
  const footerStrokeVisible = selectedStyle?.strokeVisible ?? true;

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <span className={styles.eyebrow}>Langkah 2 dari 4</span>
        <h1 className={styles.title}>Pilih border photostrip-mu</h1>
        <p className={styles.subtitle}>
          Tiap foto bakal dipotong ke bentuk ini. Stiker &amp; emoji bisa ditambah nanti setelah foto jadi.
        </p>
      </header>

      <div
        className={styles.canvasWrap}
        style={{ aspectRatio: `${template.canvas_width} / ${previewCanvasHeight}` }}
      >
        {template.slot_layout.map((slot, index) => (
          <div
            key={index}
            className={styles.slotPlaceholder}
            style={{
              left: `${(slot.x / template.canvas_width) * 100}%`,
              top: `${(slot.y / previewCanvasHeight) * 100}%`,
              width: `${(slot.width / template.canvas_width) * 100}%`,
              height: `${(slot.height / previewCanvasHeight) * 100}%`,
            }}
          >
            <BorderMask borderStyleKey={borderStyleKey}>
              <div className={styles.slotFill}>
                <span className={styles.slotIcon}>📷</span>
              </div>
            </BorderMask>
          </div>
        ))}

        {lastSlot && footerHeightPx > 0 && (
          <div
            className={`${styles.singleFooter} ${!footerStrokeVisible ? styles.singleFooterNoStroke : ""}`}
            style={{
              left: `${(lastSlot.x / template.canvas_width) * 100}%`,
              top: `${((lastSlot.y + lastSlot.height) / previewCanvasHeight) * 100}%`,
              width: `${(lastSlot.width / template.canvas_width) * 100}%`,
              height: `${(footerHeightPx / previewCanvasHeight) * 100}%`,
            }}
          />
        )}
      </div>

      <section className={styles.panel}>
        <h2 className={styles.panelTitle}>Border style</h2>
        <div className={styles.borderRow}>
          {BORDER_STYLES.map((style) => (
            <button
              key={style.key}
              type="button"
              className={`${styles.borderCard} ${borderStyleKey === style.key ? styles.borderCardSelected : ""}`}
              onClick={() => setBorderStyleKey(style.key)}
              aria-pressed={borderStyleKey === style.key}
            >
              <span className={styles.borderThumb}>
                <BorderMask borderStyleKey={style.key}>
                  <div className={styles.borderThumbFill} />
                </BorderMask>
              </span>
              <span className={styles.borderName}>{style.name}</span>
            </button>
          ))}
        </div>
      </section>

          <div className={styles.ctaBar}>
      <button type="button" className={styles.backButton} onClick={() => navigate("/template")}>
        Kembali
      </button>
      <button type="button" className={styles.cta} onClick={() => setModalOpen(true)}>
        Lanjut
      </button>
    </div>

      {modalOpen && <SourceSelectModal template={template} onClose={() => setModalOpen(false)} />}
    </div>
  );
}
