// Modul F2 — TemplateCard
// Satu kartu template di grid TemplateSelectPage: thumbnail layout (SVG, digambar
// dari slot_layout template), nama, jumlah slot, dan highlight kalau terpilih.
// Lihat UI_DESIGN_AND_TEMPLATES.md layar 2.
import type { Template } from "../api/types";
import styles from "./TemplateCard.module.css";

// Warna slot thumbnail di-cycle, sengaja skip pink karena pink dipakai buat
// border highlight "terpilih" — biar nggak ambigu.
const SLOT_COLORS = ["var(--color-teal-bright)", "var(--color-sun-yellow)", "var(--color-bold-purple)"];

interface TemplateCardProps {
  template: Template;
  selected: boolean;
  onSelect: (template: Template) => void;
}

export default function TemplateCard({ template, selected, onSelect }: TemplateCardProps) {
  return (
    <button
      type="button"
      className={`${styles.card} ${selected ? styles.cardSelected : ""}`}
      onClick={() => onSelect(template)}
      aria-pressed={selected}
    >
      <span className={styles.thumbnail}>
        <svg
          viewBox={`0 0 ${template.canvas_width} ${template.canvas_height}`}
          xmlns="http://www.w3.org/2000/svg"
          role="img"
          aria-label={`Preview layout ${template.name}`}
        >
          <rect
            x="0"
            y="0"
            width={template.canvas_width}
            height={template.canvas_height}
            rx="12"
            fill="#fff"
            stroke="var(--color-ink-black)"
            strokeWidth="6"
          />
          {template.slot_layout.map((slot, i) => (
            <rect
              key={i}
              x={slot.x}
              y={slot.y}
              width={slot.width}
              height={slot.height}
              rx="6"
              fill={SLOT_COLORS[i % SLOT_COLORS.length]}
              stroke="var(--color-ink-black)"
              strokeWidth="4"
            />
          ))}
        </svg>
      </span>

      <span className={styles.name}>{template.name}</span>
      <span className={styles.slotCount}>{template.slot_count} foto</span>

      {selected && (
        <span className={styles.checkBadge} aria-hidden="true">
          ✓
        </span>
      )}
    </button>
  );
}