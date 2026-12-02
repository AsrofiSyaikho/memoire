// [F9 v2] DecoratePage — halaman editor akhir untuk stiker & emoji saja.
// Frame PNG sudah terbakar di backend. Tidak ada lagi overlay manual di frontend.
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, ApiError } from "../api/client";
import { useSession } from "../context/SessionContext";
import {
  EMOJI_LIST,
  STICKERS,
  renderDecorationGlyph,
  type DecorationItem,
} from "../../shared/decorations/catalog";
import DecorationEditor from "../components/DecorationEditor";
import AmbientShapes from "../components/AmbientShapes";
import styles from "./DecoratePage.module.css";

function createId(): string {
  return typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `deco-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export default function DecoratePage() {
  const navigate = useNavigate();
  // HAPUS: borderStyleKey, setSelectedFrame, selectedFrame
  const { template, sessionId } = useSession();

  const [decorations, setDecorations] = useState<DecorationItem[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [applying, setApplying] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  // Guard: Pastikan sesi valid
  useEffect(() => {
    if (!template || !sessionId) {
      navigate("/review", { replace: true });
    }
  }, [template, sessionId, navigate]);

  if (!template || !sessionId) {
    return null;
  }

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
      // HAPUS: Simpan Frame ke Context (tidak ada lagi)
      await api.updateSessionDecorations(sessionId, decorations);
      navigate("/review", { state: { refreshedAt: Date.now() } });
    } catch (err) {
      setErrorMessage(err instanceof ApiError ? err.message : "Gagal menyimpan kustomisasi.");
      setApplying(false);
    }
  }

  return (
    <div className={styles.page}>
      <AmbientShapes variant="a" />
      <header className={styles.header}>
        <span className={styles.eyebrow}>Kustomisasi Akhir</span>
        <h1 className={styles.title}>Tambah Stiker &amp; Emoji</h1>
        <p className={styles.subtitle}>Hias photostrip kamu dengan stiker dan emoji favorit!</p>
        <p className={styles.hint}>
          Tap item di bawah untuk menempel · drag untuk pindah · handle untuk putar &amp; ukur
        </p>
      </header>

      <div className={styles.canvasWrap}>
        <DecorationEditor
          canvasWidth={template.canvas_width}
          canvasHeight={template.canvas_height}
          background={
            <div
              style={{
                width: "100%",
                height: "100%",
                overflow: "hidden",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              {/* Hanya tampilkan hasil composite dari backend */}
              <img
                src={api.getSessionDownloadUrl(sessionId)}
                alt="Hasil photostrip"
                style={{
                  width: "100%",
                  height: "100%",
                  objectFit: "cover",
                  display: "block",
                }}
              />
            </div>
          }
          decorations={decorations}
          onDecorationsChange={setDecorations}
          selectedId={selectedId}
          onSelectedIdChange={setSelectedId}
        />
      </div>

      <section className={styles.panel}>
        {/* HAPUS: Bagian Desain Frame (tidak lagi dipilih di frontend) */}

        <h2 className={styles.panelTitle}>
          <span aria-hidden="true">✨</span> Stiker
        </h2>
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

        <h2 className={styles.panelTitle}>
          <span aria-hidden="true">😀</span> Emoji
        </h2>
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