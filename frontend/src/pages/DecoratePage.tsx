// [F9 v2, baru] DecoratePage — halaman opsional "+ Tambah stiker/emoji" yang
// dibuka dari ReviewPage SETELAH foto & composite pertama selesai. Kanvas
// dasarnya HASIL FOTO ASLI (bukan kanvas kosong/border SVG seperti panel
// stiker v1 lama di CustomizePage) — reuse DecorationEditor, cuma prop
// `background`-nya sekarang <img> hasil foto, bukan border kosong.
//
// Klik "Terapkan" -> PATCH /sessions/:id/decorations -> backend re-composite
// dari foto asli (border per-slot yang sama diulang, decorations baru
// ditempel di layer akhir) -> balik ke /review dengan hasil ter-update.
//
// Keputusan eksplisit (dicatat di checkpoint.md): halaman ini SELALU mulai
// dari kanvas kosong ([]) tiap dibuka — TIDAK fetch/reuse decorations yang
// mungkin sudah pernah di-"Terapkan" sebelumnya di sesi yang sama.
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, ApiError } from "../api/client";
import { useSession } from "../context/SessionContext";
import {
  EMOJI_LIST,
  STICKERS,
  getBorderStyleFooterRatio,
  renderDecorationGlyph,
  type DecorationItem,
} from "../decorations/catalog";
import DecorationEditor from "../components/DecorationEditor";
import styles from "./DecoratePage.module.css";

function createId(): string {
  return typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `deco-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export default function DecoratePage() {
  const navigate = useNavigate();
  const { template, sessionId, borderStyleKey } = useSession();

  const [decorations, setDecorations] = useState<DecorationItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [applying, setApplying] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  if (!template || !sessionId) {
    navigate("/review", { replace: true });
    return null;
  }

  const lastSlot = template.slot_layout[template.slot_layout.length - 1];
  const footerRatio = getBorderStyleFooterRatio(borderStyleKey);
  const footerHeightPx = lastSlot ? Math.round(lastSlot.height * footerRatio) : 0;
  const decorateCanvasHeight = template.canvas_height + footerHeightPx;

  function addDecoration(patch: Pick<DecorationItem, "type" | "key" | "char">) {
    const jitterX = ((decorations.length % 3) - 1) * 0.06;
    const jitterY = ((Math.floor(decorations.length / 3) % 3) - 1) * 0.06;
    const newItem: DecorationItem = {
      id: createId(),
      x: 0.5 + jitterX,
      y: 0.5 + jitterY,
      size: 0.15,
      rotation: 0,
      ...patch,
    };
    setDecorations([...decorations, newItem]);
    setSelectedId(newItem.id);
  }

  async function handleApply() {
    if (!sessionId) return;
    setApplying(true);
    setErrorMessage("");
    try {
      await api.updateSessionDecorations(sessionId, decorations);
      // Cache-bust <img src> di ReviewPage lewat state navigasi — URL download
      // tetap sama (/sessions/:id/download) tapi file di disk sudah berubah.
      navigate("/review", { state: { refreshedAt: Date.now() } });
    } catch (err) {
      setErrorMessage(err instanceof ApiError ? err.message : "Gagal menyimpan stiker/emoji.");
      setApplying(false);
    }
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <span className={styles.eyebrow}>Opsional</span>
        <h1 className={styles.title}>Tambah stiker &amp; emoji</h1>
        <p className={styles.subtitle}>Tempel, geser, ubah ukuran, atau putar sesukamu.</p>
      </header>

      <div className={styles.canvasWrap}>
        <DecorationEditor
          canvasWidth={template.canvas_width}
          canvasHeight={decorateCanvasHeight}
          background={
            <img
              src={api.getSessionDownloadUrl(sessionId)}
              alt="Hasil photostrip"
              style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
            />
          }
          decorations={decorations}
          onDecorationsChange={setDecorations}
          selectedId={selectedId}
          onSelectedIdChange={setSelectedId}
        />
      </div>

      <section className={styles.panel}>
        <h2 className={styles.panelTitle}>Stiker</h2>
        <div className={styles.stickerRow}>
          {STICKERS.map((sticker) => (
            <button
              key={sticker.key}
              type="button"
              className={styles.stickerButton}
              onClick={() => addDecoration({ type: "sticker", key: sticker.key })}
              aria-label={`Tambah stiker ${sticker.name}`}
              title={sticker.name}
            >
              <svg
                viewBox="-50 -50 100 100"
                className={styles.stickerIcon}
                dangerouslySetInnerHTML={{ __html: renderDecorationGlyph({ type: "sticker", key: sticker.key }, 100) }}
              />
            </button>
          ))}
        </div>

        <h2 className={styles.panelTitle}>Emoji</h2>
        <div className={styles.emojiGrid}>
          {EMOJI_LIST.map((char) => (
            <button
              key={char}
              type="button"
              className={styles.emojiButton}
              onClick={() => addDecoration({ type: "emoji", char })}
              aria-label={`Tambah emoji ${char}`}
            >
              {char}
            </button>
          ))}
        </div>
      </section>

      {errorMessage && <p className={styles.error}>{errorMessage}</p>}

      <div className={styles.ctaBar}>
        <button type="button" className={styles.secondaryButton} disabled={applying} onClick={() => navigate("/review")}>
          Batal
        </button>
        <button type="button" className={styles.cta} disabled={applying} onClick={handleApply}>
          {applying ? "Menyimpan..." : "Terapkan"}
        </button>
      </div>
    </div>
  );
}
