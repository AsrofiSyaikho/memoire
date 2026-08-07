// Katalog border style & stiker/emoji — SVG generatif murni.
//
// PENTING: file ini SENGAJA di-duplikasi manual — isinya harus identik dengan
// frontend/src/decorations/catalog.ts. Backend (Bun) & frontend (Vite/browser)
// adalah 2 runtime terpisah tanpa shared package/workspace saat ini, jadi kalau
// salah satu sisi diubah, salin ulang isinya persis ke sisi lain supaya preview
// (frontend) & hasil render final (backend) tetap identik. File ini sendiri
// murni TypeScript (tidak ada import Node.js atau browser API), makanya bisa
// dipakai apa adanya di kedua runtime. Lihat ARCHITECTURE.md & checkpoint.md
// Modul F9 v2 untuk detail keputusan.
//
// [F9 v2] Border style sekarang PER-SLOT, bukan per-canvas (lihat v1 lama di
// git history). Satu border style = SATU path SVG ternormalisasi, dipakai buat
// 2 hal dari sumber yang sama (supaya mask & stroke PASTI selaras):
//   1. Mask — clip foto ke bentuk path itu (dest-in di backend, clip-path di
//      frontend/video live preview).
//   2. Stroke — gambar ulang path yang sama sebagai outline di tepi shape.
// Karena diterapkan seragam per-slot (bukan tergantung proporsi canvas
// keseluruhan), daftar border style sekarang GLOBAL — tidak difilter per
// layout_type+slot_count template seperti v1.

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

// ---------------------------------------------------------------------------
// Warna — hardcode hex (bukan var(--color-...)), karena rasterizer SVG di
// backend (librsvg lewat sharp) tidak selalu resolve CSS custom properties.
// Nilai ini harus tetap sinkron dengan index.css & theme/tokens.ts frontend.
// ---------------------------------------------------------------------------
const INK = "#1a1a1a";

function n(value: number): string {
  return value.toFixed(1);
}

// Presisi lebih tinggi buat koordinat path border — fungsi path bisa dipanggil
// dengan w=h=1 (path ternormalisasi, dipakai CSS clip-path objectBoundingBox)
// di mana toFixed(1) terlalu kasar (cuma ~10 langkah antara 0..1).
function pf(value: number): string {
  return value.toFixed(4);
}

// ---------------------------------------------------------------------------
// Border styles — tiap fungsi terima ukuran "kotak" (w,h) DALAM SATUAN APA
// PUN (piksel slot asli, atau w=h=1 untuk path ternormalisasi) dan balikin
// SATU string path SVG (`d`) yang proporsional terhadap w,h itu. Path ini
// dipakai backend (mask+stroke, lihat decorations/render.ts) DAN frontend
// (clip-path/preview kanvas) dari sumber yang sama.
// ---------------------------------------------------------------------------

/** Rounded rect — kotak dengan sudut membulat sederhana, opsi paling netral. */
function roundedClassicPath(w: number, h: number): string {
  const minDim = Math.min(w, h);
  const inset = minDim * 0.06;
  const r = minDim * 0.12;
  const x0 = inset;
  const y0 = inset;
  const x1 = w - inset;
  const y1 = h - inset;
  return (
    `M ${pf(x0 + r)} ${pf(y0)} ` +
    `L ${pf(x1 - r)} ${pf(y0)} Q ${pf(x1)} ${pf(y0)} ${pf(x1)} ${pf(y0 + r)} ` +
    `L ${pf(x1)} ${pf(y1 - r)} Q ${pf(x1)} ${pf(y1)} ${pf(x1 - r)} ${pf(y1)} ` +
    `L ${pf(x0 + r)} ${pf(y1)} Q ${pf(x0)} ${pf(y1)} ${pf(x0)} ${pf(y1 - r)} ` +
    `L ${pf(x0)} ${pf(y0 + r)} Q ${pf(x0)} ${pf(y0)} ${pf(x0 + r)} ${pf(y0)} Z`
  );
}

/** Blob organik — bentuk lengkung asimetris (radius per-titik dibuat beda-beda
 *  secara tetap/deterministik, bukan acak), kesan playful & lembut. */
function blobOrganicPath(w: number, h: number): string {
  const cx = w / 2;
  const cy = h / 2;
  const inset = Math.min(w, h) * 0.08;
  const rx = w / 2 - inset;
  const ry = h / 2 - inset;
  // 8 titik keliling elips dengan faktor radius beda-beda (asimetris, tetap).
  const factors = [1.0, 0.82, 1.08, 0.86, 1.04, 0.8, 1.12, 0.9];
  const points = factors.map((f, i) => {
    const angle = (i / factors.length) * Math.PI * 2 - Math.PI / 2;
    return { x: cx + Math.cos(angle) * rx * f, y: cy + Math.sin(angle) * ry * f };
  });
  const mid = (a: { x: number; y: number }, b: { x: number; y: number }) => ({
    x: (a.x + b.x) / 2,
    y: (a.y + b.y) / 2,
  });
  const startMid = mid(points[points.length - 1], points[0]);
  let d = `M ${pf(startMid.x)} ${pf(startMid.y)} `;
  for (let i = 0; i < points.length; i++) {
    const next = points[(i + 1) % points.length];
    const m = mid(points[i], next);
    d += `Q ${pf(points[i].x)} ${pf(points[i].y)} ${pf(m.x)} ${pf(m.y)} `;
  }
  return d + "Z";
}

/** Scalloped arch — bagian bawah rata, bagian atas melengkung/scalloped. */
function scallopedArchPath(w: number, h: number): string {
  const minDim = Math.min(w, h);
  const inset = minDim * 0.06;
  const x0 = inset;
  const x1 = w - inset;
  const yBottom = h - inset;
  const topBase = inset + minDim * 0.05;
  const amplitude = minDim * 0.09;
  const bumpCount = 4;
  const bumpW = (x1 - x0) / bumpCount;

  let d = `M ${pf(x0)} ${pf(yBottom)} L ${pf(x1)} ${pf(yBottom)} L ${pf(x1)} ${pf(topBase)} `;
  for (let i = bumpCount - 1; i >= 0; i--) {
    const xMid = x0 + (i + 0.5) * bumpW;
    const xEnd = x0 + i * bumpW;
    d += `Q ${pf(xMid)} ${pf(topBase - amplitude)} ${pf(xEnd)} ${pf(topBase)} `;
  }
  return d + `L ${pf(x0)} ${pf(yBottom)} Z`;
}

/** Polaroid strip — shape foto per-slot (tanpa gap bawah besar per-slot).
 *  Gap bawah besar dipindah jadi footer terpisah yang digambar SEKALI di
 *  bawah slot terakhir (lihat `footerRatio` + pipeline.ts). */
function polaroidStripPath(w: number, h: number): string {
  const minDim = Math.min(w, h);
  const insetSide = minDim * 0.05;
  const insetTop = insetSide;
  const insetBottom = insetSide;
  const r = minDim * 0; 
  const x0 = insetSide;
  const y0 = insetTop;
  const x1 = w - insetSide;
  const y1 = h - insetBottom;
  return (
    `M ${pf(x0 + r)} ${pf(y0)} ` +
    `L ${pf(x1 - r)} ${pf(y0)} Q ${pf(x1)} ${pf(y0)} ${pf(x1)} ${pf(y0 + r)} ` +
    `L ${pf(x1)} ${pf(y1 - r)} Q ${pf(x1)} ${pf(y1)} ${pf(x1 - r)} ${pf(y1)} ` +
    `L ${pf(x0 + r)} ${pf(y1)} Q ${pf(x0)} ${pf(y1)} ${pf(x0)} ${pf(y1 - r)} ` +
    `L ${pf(x0)} ${pf(y0 + r)} Q ${pf(x0)} ${pf(y0)} ${pf(x0 + r)} ${pf(y0)} Z`
  );
}

export interface BorderStyleDef {
  key: string;
  name: string;
  /** Bangun path SVG (attribute `d`) untuk shape ini dalam ukuran w x h apa
   *  pun. Panggil dengan w=1,h=1 untuk path ternormalisasi (dipakai CSS
   *  clip-path `objectBoundingBox`), atau dengan ukuran slot asli (piksel)
   *  untuk render mask/stroke backend & preview kanvas frontend. */
  path: (w: number, h: number) => string;
  /** Kontrol apakah outline stroke border ditampilkan. */
  strokeVisible?: boolean;
  /** Tinggi footer ekstra (sekali di bawah slot terakhir), relatif terhadap
   *  tinggi slot terakhir. 0/undefined = tidak punya footer ekstra. */
  footerRatio?: number;
}

export const BORDER_STYLES: BorderStyleDef[] = [
  { key: "rounded-classic", name: "Rounded Classic", path: roundedClassicPath },
  { key: "blob-organic", name: "Blob Organik", path: blobOrganicPath },
  { key: "scalloped-arch", name: "Scalloped Arch", path: scallopedArchPath },
  {
    key: "polaroid-strip",
    name: "Polaroid Strip",
    path: polaroidStripPath,
    strokeVisible: false,
    footerRatio: 0.14,
  },
];

export function getDefaultBorderStyleKey(): string {
  return BORDER_STYLES[0].key;
}

export function isValidBorderStyleKey(key: string): boolean {
  return BORDER_STYLES.some((s) => s.key === key);
}

/** Ambil path (`d`) border style tertentu di ukuran w x h. String kosong
 *  kalau key tidak dikenal (caller sebaiknya validasi dulu pakai isValidBorderStyleKey). */
export function getBorderStylePath(key: string, w: number, h: number): string {
  const style = BORDER_STYLES.find((s) => s.key === key);
  return style ? style.path(w, h) : "";
}

/** Ambil footer ratio untuk style tertentu (0 kalau style tidak punya footer). */
export function getBorderStyleFooterRatio(key: string | null | undefined): number {
  if (!key) return 0;
  const style = BORDER_STYLES.find((s) => s.key === key);
  return style?.footerRatio ?? 0;
}

/** Cek apakah stroke border perlu ditampilkan untuk style tertentu. */
export function isBorderStrokeVisible(key: string | null | undefined): boolean {
  if (!key) return false;
  const style = BORDER_STYLES.find((s) => s.key === key);
  return style?.strokeVisible ?? true;
}

// ---------------------------------------------------------------------------
// Stiker default — tiap fungsi terima "size" (perkiraan lebar/tinggi), balikin
// markup terpusat di origin (0,0), kira-kira mengisi kotak [-size/2, size/2].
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
  return `<polygon points="${points}" fill="#ffd23f" stroke="${INK}" stroke-width="${n(
    size * 0.04
  )}" stroke-linejoin="round"/>`;
}

function heartSticker(size: number): string {
  const s = size / 100;
  return `<g transform="scale(${s.toFixed(4)}) translate(-50 -46)"><path d="M50 88 C20 65 2 45 2 26 C2 10 14 0 28 0 C38 0 46 6 50 15 C54 6 62 0 72 0 C86 0 98 10 98 26 C98 45 80 65 50 88 Z" fill="#ff6ec7" stroke="${INK}" stroke-width="4"/></g>`;
}

function sparkleSticker(size: number): string {
  const r = size / 2;
  return `<path d="M0 ${n(-r)} Q ${n(r * 0.15)} ${n(-r * 0.15)} ${n(r)} 0 Q ${n(r * 0.15)} ${n(
    r * 0.15
  )} 0 ${n(r)} Q ${n(-r * 0.15)} ${n(r * 0.15)} ${n(-r)} 0 Q ${n(-r * 0.15)} ${n(
    -r * 0.15
  )} 0 ${n(-r)} Z" fill="#00d2c6" stroke="${INK}" stroke-width="${n(size * 0.04)}" stroke-linejoin="round"/>`;
}

function catSticker(size: number): string {
  const r = size * 0.4;
  return `<g>
    <circle cx="0" cy="0" r="${n(r)}" fill="${INK}"/>
    <polygon points="${n(-r * 0.75)},${n(-r * 0.7)} ${n(-r * 0.15)},${n(-r * 1.1)} ${n(-r * 0.05)},${n(
    -r * 0.35
  )}" fill="${INK}"/>
    <polygon points="${n(r * 0.75)},${n(-r * 0.7)} ${n(r * 0.15)},${n(-r * 1.1)} ${n(r * 0.05)},${n(
    -r * 0.35
  )}" fill="${INK}"/>
    <circle cx="${n(-r * 0.3)}" cy="${n(-r * 0.05)}" r="${n(r * 0.08)}" fill="#ffffff"/>
    <circle cx="${n(r * 0.3)}" cy="${n(-r * 0.05)}" r="${n(r * 0.08)}" fill="#ffffff"/>
  </g>`;
}

function confettiSticker(size: number): string {
  const s = size * 0.18;
  return `<g>
    <rect x="${n(-s * 2.2)}" y="${n(-s * 0.5)}" width="${n(s)}" height="${n(
    s
  )}" fill="#6b4eff" transform="rotate(20)"/>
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

// Grid emoji kurasi (~24, hardcoded) — tanpa fetch API emoji apa pun (keputusan MVP).
export const EMOJI_LIST: string[] = [
  "😀", "😂", "🥰", "😎", "🤩", "😍", "🥳", "😜",
  "🤗", "😇", "👍", "🙌", "👏", "✨", "🔥", "💖",
  "💯", "🌈", "🌸", "🍕", "🎉", "🎈", "⭐", "☀️",
];

function escapeXml(str: string): string {
  return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

/** Render "glyph" satu item (sticker atau emoji) di ukuran tertentu, TANPA
 *  translate/rotate posisi — cuma bentuknya saja, terpusat di origin (0,0).
 *  Diekspor supaya frontend (DecorationEditor) bisa preview 1 item yang lagi
 *  di-drag/resize dengan cara render yang identik dengan hasil final. */
export function renderDecorationGlyph(
  item: Pick<DecorationItem, "type" | "key" | "char">,
  size: number
): string {
  if (item.type === "sticker") {
    const sticker = STICKERS.find((s) => s.key === item.key);
    return sticker ? sticker.render(size) : "";
  }
  if (item.type === "emoji" && item.char) {
    return `<text x="0" y="0" font-size="${n(
      size
    )}" text-anchor="middle" dominant-baseline="central">${escapeXml(item.char)}</text>`;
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
 * Bangun SVG penuh berisi SEMUA item stiker/emoji (TANPA border — border
 * sekarang per-slot, lihat decorations/render.ts fungsi applyBorderToSlot,
 * bukan lagi bagian dari fungsi ini seperti v1) di ukuran kanvas tertentu.
 * Dipakai backend buat rasterize (sharp, lihat decorations/render.ts) DAN
 * frontend buat overlay preview (DecorationLayer/DecorationEditor/DecoratePage)
 * — satu fungsi, satu sumber kebenaran visual, supaya preview & hasil final identik.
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
