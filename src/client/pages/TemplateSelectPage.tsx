import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { api, ApiError } from "../api/client";
import type { Template } from "../api/types";
import { useSession } from "../context/SessionContext";
import SourceSelectModal from "../components/SourceSelectModal";
import AmbientShapes from "../components/AmbientShapes";
import styles from "./TemplateSelectPage.module.css";

// URL relatif (satu origin). Di dev, Vite mem-proxy /assets ke server Bun.
const API_BASE = import.meta.env.VITE_API_BASE_URL ?? "";

interface LayoutOption {
  key: string;
  label: string;
}

const LAYOUT_OPTIONS: LayoutOption[] = [
  { key: "1x3", label: "1×3" },
  { key: "1x4", label: "1×4" },
  { key: "2x2", label: "2×2" },
];

export default function TemplateSelectPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  // Default ke '1x3'
  const layoutParam = searchParams.get("layout") || "1x3";

  const { template: selectedTemplate, setTemplate } = useSession();

  const [templates, setTemplates] = useState<Template[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [errorMessage, setErrorMessage] = useState<string>("");
  const [modalOpen, setModalOpen] = useState(false);

  // Fetch semua template saat pertama kali load
  useEffect(() => {
    let cancelled = false;
    async function loadTemplates() {
      setStatus("loading");
      try {
        const data = await api.getTemplates();
        if (cancelled) return;
        setTemplates(data);
        setStatus("ready");
      } catch (err) {
        if (cancelled) return;
        setErrorMessage(err instanceof ApiError ? err.message : "Gagal memuat template.");
        setStatus("error");
      }
    }
    loadTemplates();
    return () => {
      cancelled = true;
    };
  }, []);

  // Filter berdasarkan layout_type (Vertical vs Grid) dan slot_count.
  const filteredTemplates = useMemo(() => {
    switch (layoutParam) {
      case "1x3":
        return templates.filter((t) => t.slot_count === 3);
      case "1x4":
        return templates.filter((t) => t.slot_count === 4 && t.layout_type === "vertical");
      case "2x2":
        return templates.filter((t) => t.slot_count === 4 && t.layout_type === "grid");
      default:
        return templates;
    }
  }, [templates, layoutParam]);

  const selectedId = selectedTemplate?.id ?? null;
  const hasSelectionInList = filteredTemplates.some((t) => t.id === selectedId);

  function handleContinue() {
    if (!hasSelectionInList || !selectedTemplate) return;
    setModalOpen(true);
  }

  return (
    <div className={styles.page}>
      <AmbientShapes variant="a" />
      <header className={styles.header}>
        <span className={styles.eyebrow}>Langkah 1 dari 4</span>
        <h1 className={styles.title}>Pilih layout photostrip-mu</h1>
        <p className={styles.subtitle}>Pilih jumlah foto &amp; susunannya, lalu pilih desain favoritmu.</p>

        {/* --- Tab Pilihan Layout --- */}
        <div className={styles.layoutTabs} role="tablist" aria-label="Pilihan layout">
          {LAYOUT_OPTIONS.map((option) => (
            <button
              key={option.key}
              type="button"
              role="tab"
              aria-selected={layoutParam === option.key}
              className={`${styles.layoutTab} ${layoutParam === option.key ? styles.layoutTabActive : ""}`}
              onClick={() => setSearchParams({ layout: option.key })}
            >
              <LayoutIcon option={option.key} active={layoutParam === option.key} />
              <span>{option.label}</span>
            </button>
          ))}
        </div>
      </header>

      {/* --- Bagian Thumbnail Desain --- */}
      {status === "loading" && (
        <div className={styles.grid} aria-busy="true">
          {[0, 1].map((i) => (
            <div key={i} className={`${styles.card} ${styles.cardSkeleton}`}>
              <div className={styles.skeletonThumb} />
              <div className={styles.skeletonLine} />
              <div className={`${styles.skeletonLine} ${styles.skeletonLineShort}`} />
            </div>
          ))}
        </div>
      )}

      {status === "error" && (
        <div className={styles.stateBox}>
          <span className={styles.stateEmoji} aria-hidden="true">
            📛
          </span>
          <p>{errorMessage}</p>
          <button type="button" className={styles.retryButton} onClick={() => window.location.reload()}>
            Coba lagi
          </button>
        </div>
      )}

      {status === "ready" && (
        <>
          <div className={styles.grid}>
            {filteredTemplates.length === 0 && (
              <p className={styles.emptyText}>Belum ada desain untuk layout ini.</p>
            )}

            {filteredTemplates.map((t) => (
              <button
                key={t.id}
                type="button"
                aria-pressed={t.id === selectedId}
                className={`${styles.card} ${t.id === selectedId ? styles.cardSelected : ""}`}
                onClick={() => setTemplate(t)}
              >
                <div className={styles.thumbnail}>
                  {t.frame_asset_path ? (
                    <img
                      src={`${API_BASE}/${t.frame_asset_path}`}
                      alt={`Desain ${t.name}`}
                      loading="lazy"
                      className={styles.thumbnailImage}
                    />
                  ) : (
                    <FallbackThumb template={t} />
                  )}
                </div>
                <span className={styles.name}>{t.name}</span>
                <span className={styles.slotCount}>{t.slot_count} foto</span>
                {t.id === selectedId && <span className={styles.checkBadge}>✓</span>}
              </button>
            ))}
          </div>

          {!hasSelectionInList && filteredTemplates.length > 0 && (
            <p className={styles.hint}>Pilih salah satu desain di atas untuk lanjut ✨</p>
          )}
        </>
      )}

      {/* --- Tombol Navigasi --- */}
      <div className={styles.ctaBar}>
        <button type="button" className={styles.backButton} onClick={() => navigate("/")}>
          Kembali
        </button>
        <button type="button" className={styles.cta} disabled={!hasSelectionInList} onClick={handleContinue}>
          Lanjut
        </button>
      </div>

      {/* --- Modal Sumber --- */}
      {modalOpen && selectedTemplate && <SourceSelectModal template={selectedTemplate} onClose={() => setModalOpen(false)} />}
    </div>
  );
}

/** Ikon mini bentuk layout di dalam tab (strip vertikal / grid). */
function LayoutIcon({ option, active }: { option: string; active: boolean }) {
  const fill = active ? "var(--color-ink-black)" : "rgba(26, 26, 26, 0.35)";
  const cells =
    option === "2x2"
      ? [
          [2, 5],
          [13, 5],
          [2, 13],
          [13, 13],
        ]
      : option === "1x3"
        ? [
            [7.5, 2],
            [7.5, 9],
            [7.5, 16],
          ]
        : [
            [7.5, 1.5],
            [7.5, 6.75],
            [7.5, 12],
            [7.5, 17.25],
          ];

  return (
    <svg viewBox="0 0 20 22" width="18" height="20" aria-hidden="true" className={styles.layoutIcon}>
      {cells.map(([cx, cy], i) => (
        <rect key={i} x={cx - 2.5} y={cy} width="5" height="4" rx="1.2" fill={fill} />
      ))}
    </svg>
  );
}

/** Placeholder thumbnail kalau template belum punya aset gambar — cukup
 *  gambarkan posisi slot sesuai slot_layout supaya user tetap bisa bandingkan. */
function FallbackThumb({ template }: { template: Template }) {
  return (
    <div className={styles.fallbackThumb} aria-hidden="true">
      {template.slot_layout.map((slot, i) => (
        <span
          key={i}
          className={styles.fallbackSlot}
          style={{
            left: `${(slot.x / template.canvas_width) * 100}%`,
            top: `${(slot.y / template.canvas_height) * 100}%`,
            width: `${(slot.width / template.canvas_width) * 100}%`,
            height: `${(slot.height / template.canvas_height) * 100}%`,
            background: ["var(--color-teal-bright)", "var(--color-sun-yellow)", "var(--color-pink-pop)", "var(--color-bold-purple)"][i % 4],
          }}
        />
      ))}
    </div>
  );
}
