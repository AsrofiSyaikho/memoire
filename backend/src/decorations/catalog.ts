// Katalog stiker/emoji — SVG generatif murni. Border style dihapus total di Rewrite.
// PENTING: file ini SENGAJA di-duplikasi manual — isinya harus identik dengan frontend.

export interface DecorationItem {
  id: string;
  type: "sticker" | "emoji";
  key?: string; // wajib diisi kalau type === "sticker" (lihat STICKERS)
  char?: string; // wajib diisi kalau type === "emoji"
  x: number; // pusat item, relatif 0..1 terhadap lebar kanvas
  y: number; // pusat item, relatif 0..1 terhadap tinggi kanvas
  size: number; // "diameter" kira-kira, relatif 0..1 terhadap LEBAR kanvas
  rotation: number; // derajat
}

const INK = "#1a1a1a";

function n(value: number): string {
  return value.toFixed(1);
}

// ---------------------------------------------------------------------------
// Stiker default
// ---------------------------------------------------------------------------

function starPoints(outerR: number, innerR: number, spikes: number): { x: number; y: number }[] {
  const pts: { x: number; y: number }[] = [];
  const step = Math.PI / spikes;
  let rot = -Math.PI / 2;
  for (let i = 0; i < spikes; i++) {
    pts.push({ x: Math.cos(rot) * outerR, y: Math.sin(rot) * outerR });
    rot += step;
    pts.push({ x: Math.cos(rot) * innerR, y: Math.sin(rot) * innerR });
    rot += step;
  }
  return pts;
}

function starSticker(size: number): string {
  const r = size / 2;
  const points = starPoints(r, r * 0.45, 5)
    .map((p) => `${n(p.x)},${n(p.y)}`)
    .join(" ");
  return `<polygon points="${points}" fill="#ffd23f" stroke="${INK}" stroke-width="${n(size * 0.04)}" stroke-linejoin="round"/>`;
}

function heartSticker(size: number): string {
  const s = size / 100;
  return `<g transform="scale(${s.toFixed(4)}) translate(-50 -46)"><path d="M50 88 C20 65 2 45 2 26 C2 10 14 0 28 0 C38 0 46 6 50 15 C54 6 62 0 72 0 C86 0 98 10 98 26 C98 45 80 65 50 88 Z" fill="#ff6ec7" stroke="${INK}" stroke-width="4"/></g>`;
}

function sparkleSticker(size: number): string {
  const r = size / 2;
  return `<path d="M0 ${n(-r)} Q ${n(r * 0.15)} ${n(-r * 0.15)} ${n(r)} 0 Q ${n(r * 0.15)} ${n(r * 0.15)} 0 ${n(r)} Q ${n(-r * 0.15)} ${n(r * 0.15)} ${n(-r)} 0 Q ${n(-r * 0.15)} ${n(-r * 0.15)} 0 ${n(-r)} Z" fill="#00d2c6" stroke="${INK}" stroke-width="${n(size * 0.04)}" stroke-linejoin="round"/>`;
}

function catSticker(size: number): string {
  const r = size * 0.4;
  return `<g>
    <circle cx="0" cy="0" r="${n(r)}" fill="${INK}"/>
    <polygon points="${n(-r * 0.75)},${n(-r * 0.7)} ${n(-r * 0.15)},${n(-r * 1.1)} ${n(-r * 0.05)},${n(-r * 0.35)}" fill="${INK}"/>
    <polygon points="${n(r * 0.75)},${n(-r * 0.7)} ${n(r * 0.15)},${n(-r * 1.1)} ${n(r * 0.05)},${n(-r * 0.35)}" fill="${INK}"/>
    <circle cx="${n(-r * 0.3)}" cy="${n(-r * 0.05)}" r="${n(r * 0.08)}" fill="#ffffff"/>
    <circle cx="${n(r * 0.3)}" cy="${n(-r * 0.05)}" r="${n(r * 0.08)}" fill="#ffffff"/>
  </g>`;
}

function confettiSticker(size: number): string {
  const s = size * 0.18;
  return `<g>
    <rect x="${n(-s * 2.2)}" y="${n(-s * 0.5)}" width="${n(s)}" height="${n(s)}" fill="#6b4eff" transform="rotate(20)"/>
    <circle cx="${n(s * 1.6)}" cy="${n(-s * 1.2)}" r="${n(s * 0.5)}" fill="#00d2c6"/>
    <polygon points="0,${n(-s * 1.4)} ${n(s * 0.6)},${n(s * 0.3)} ${n(-s * 0.6)},${n(s * 0.3)}" fill="#ff6ec7"/>
    <circle cx="${n(-s * 1.4)}" cy="${n(s * 1.2)}" r="${n(s * 0.45)}" fill="#ffd23f"/>
  </g>`;
}

interface StickerDef {
  key: string;
  name: string;
  render: (size: number) => string;
}

export const STICKERS: StickerDef[] = [
  { key: "star", name: "Bintang", render: starSticker },
  { key: "heart", name: "Hati", render: heartSticker },
  { key: "sparkle", name: "Kilau", render: sparkleSticker },
  { key: "cat", name: "Kucing", render: catSticker },
  { key: "confetti", name: "Confetti", render: confettiSticker },
];

// Grid emoji kurasi
export const EMOJI_LIST: string[] = [
  "😀", "😂", "🥰", "😎", "🤩", "😍", "🥳", "😜",
  "🤗", "😇", "👍", "🙌", "👏", "✨", "🔥", "💖",
  "💯", "🌈", "🌸", "🍕", "🎉", "🎈", "⭐", "☀️",
];

function escapeXml(str: string): string {
  return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function renderDecorationGlyph(
  item: Pick<DecorationItem, "type" | "key" | "char">,
  size: number
): string {
  if (item.type === "sticker") {
    const sticker = STICKERS.find((s) => s.key === item.key);
    return sticker ? sticker.render(size) : "";
  }
  if (item.type === "emoji" && item.char) {
    return `<text x="0" y="0" font-size="${n(size)}" text-anchor="middle" dominant-baseline="central">${escapeXml(item.char)}</text>`;
  }
  return "";
}

function renderDecorationItem(item: DecorationItem, canvasWidth: number, canvasHeight: number): string {
  const cx = item.x * canvasWidth;
  const cy = item.y * canvasHeight;
  const size = item.size * canvasWidth;
  const inner = renderDecorationGlyph(item, size);
  return `<g transform="translate(${n(cx)} ${n(cy)}) rotate(${n(item.rotation)})">${inner}</g>`;
}

/**
 * Bangun SVG penuh berisi SEMUA item stiker/emoji.
 */
export function buildDecorationsSvg(
  canvasWidth: number,
  canvasHeight: number,
  decorations: DecorationItem[]
): string {
  const decorationsMarkup = decorations
    .map((d) => renderDecorationItem(d, canvasWidth, canvasHeight))
    .join("");
  return `<svg viewBox="0 0 ${canvasWidth} ${canvasHeight}" width="100%" height="100%" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">${decorationsMarkup}</svg>`;
}