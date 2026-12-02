// [F9 v2] DecorationEditor — kanvas interaktif buat DecoratePage.
// Tiap item decorations digambar sebagai elemen HTML absolut terpisah (bukan
// di-inject lewat 1 blok SVG), supaya tiap item bisa punya pointer handler
// sendiri — tap buat pilih, drag body buat pindah posisi, drag handle
// rotate/resize buat ubah orientasi & ukuran.
//
// Beda dari v1: dulu komponen ini dipakai CustomizePage dengan lapisan paling
// bawah = border SVG kosong (lewat DecorationLayer). Border sekarang per-slot
// & sudah dibakar permanen ke hasil foto sebelum DecoratePage dibuka, jadi
// komponen ini digeneralisasi — `background` sekarang prop bebas (biasanya
// `<img>` hasil foto dari ReviewPage), bukan lagi border SVG. DecorationLayer
// v1 (border-only renderer) sudah dihapus karena tidak ada lagi konsumennya.
import { useCallback, useRef, type MouseEvent as ReactMouseEvent, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { renderDecorationGlyph, type DecorationItem } from "../../shared/decorations/catalog";
import styles from "./DecorationEditor.module.css";

const MIN_SIZE = 0.04;
const MAX_SIZE = 0.6;

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

interface DecorationEditorProps {
  canvasWidth: number;
  canvasHeight: number;
  background: ReactNode;
  decorations: DecorationItem[];
  onDecorationsChange: (decorations: DecorationItem[]) => void;
  selectedId: string | null;
  onSelectedIdChange: (id: string | null) => void;
}

export default function DecorationEditor({
  canvasWidth,
  canvasHeight,
  background,
  decorations,
  onDecorationsChange,
  selectedId,
  onSelectedIdChange,
}: DecorationEditorProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  const updateItem = useCallback(
    (id: string, patch: Partial<DecorationItem>) => {
      onDecorationsChange(decorations.map((d) => (d.id === id ? { ...d, ...patch } : d)));
    },
    [decorations, onDecorationsChange]
  );

  function handleDelete(id: string) {
    onDecorationsChange(decorations.filter((d) => d.id !== id));
    if (selectedId === id) onSelectedIdChange(null);
  }

  // ---- Drag (pindah posisi) ----
  function handleBodyPointerDown(e: ReactPointerEvent<HTMLDivElement>, item: DecorationItem) {
    e.stopPropagation();
    onSelectedIdChange(item.id);
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const startX = e.clientX;
    const startY = e.clientY;
    const startItemX = item.x;
    const startItemY = item.y;

    function onMove(ev: PointerEvent) {
      const dx = (ev.clientX - startX) / rect.width;
      const dy = (ev.clientY - startY) / rect.height;
      updateItem(item.id, { x: clamp(startItemX + dx, 0, 1), y: clamp(startItemY + dy, 0, 1) });
    }
    function onUp() {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    }
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  }

  // ---- Resize (drag handle pojok — jarak dari titik tengah jadi faktor skala) ----
  function handleResizePointerDown(e: ReactPointerEvent<HTMLDivElement>, item: DecorationItem) {
    e.stopPropagation();
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const centerPxX = item.x * rect.width + rect.left;
    const centerPxY = item.y * rect.height + rect.top;

    function onMove(ev: PointerEvent) {
      const dx = ev.clientX - centerPxX;
      const dy = ev.clientY - centerPxY;
      const distPx = Math.sqrt(dx * dx + dy * dy);
      const newSize = clamp((distPx * 2) / rect.width, MIN_SIZE, MAX_SIZE);
      updateItem(item.id, { size: newSize });
    }
    function onUp() {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    }
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  }

  // ---- Rotate (drag handle atas — sudut dihitung dari posisi pointer relatif ke titik tengah) ----
  function handleRotatePointerDown(e: ReactPointerEvent<HTMLDivElement>, item: DecorationItem) {
    e.stopPropagation();
    const container = containerRef.current;
    if (!container) return;
    const rect = container.getBoundingClientRect();
    const centerPxX = item.x * rect.width + rect.left;
    const centerPxY = item.y * rect.height + rect.top;

    function onMove(ev: PointerEvent) {
      const angleRad = Math.atan2(ev.clientY - centerPxY, ev.clientX - centerPxX);
      const angleDeg = (angleRad * 180) / Math.PI;
      // Handle beristirahat di atas titik tengah (arah -90°) saat rotation=0,
      // jadi geser +90° supaya rotation=0 pas pointer persis di atas.
      updateItem(item.id, { rotation: angleDeg + 90 });
    }
    function onUp() {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    }
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  }

  return (
    <div
      ref={containerRef}
      className={styles.canvas}
      style={{ aspectRatio: `${canvasWidth} / ${canvasHeight}` }}
      onPointerDown={() => onSelectedIdChange(null)}
    >
      <div className={styles.background}>{background}</div>

      {decorations.map((item) => {
        const isSelected = item.id === selectedId;
        const glyph = renderDecorationGlyph(item, 100);
        return (
          <div
            key={item.id}
            className={`${styles.item} ${isSelected ? styles.itemSelected : ""}`}
            style={{
              left: `${item.x * 100}%`,
              top: `${item.y * 100}%`,
              width: `${item.size * 100}%`,
              transform: `translate(-50%, -50%) rotate(${item.rotation}deg)`,
            }}
            onPointerDown={(e: ReactPointerEvent<HTMLDivElement>) => handleBodyPointerDown(e, item)}
          >
            <svg
              viewBox="-50 -50 100 100"
              className={styles.itemGlyph}
              dangerouslySetInnerHTML={{ __html: glyph }}
            />

            {isSelected && (
              <>
                <button
                  type="button"
                  className={styles.deleteHandle}
                  onPointerDown={(e: ReactPointerEvent<HTMLButtonElement>) => e.stopPropagation()}
                  onClick={(e: ReactMouseEvent<HTMLButtonElement>) => {
                    e.stopPropagation();
                    handleDelete(item.id);
                  }}
                  aria-label="Hapus"
                >
                  ✕
                </button>
                <div
                  className={styles.rotateHandle}
                  onPointerDown={(e: ReactPointerEvent<HTMLDivElement>) => handleRotatePointerDown(e, item)}
                  aria-label="Putar"
                  role="button"
                />
                <div
                  className={styles.resizeHandle}
                  onPointerDown={(e: ReactPointerEvent<HTMLDivElement>) => handleResizePointerDown(e, item)}
                  aria-label="Ubah ukuran"
                  role="button"
                />
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}