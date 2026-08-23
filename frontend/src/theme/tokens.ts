// Design tokens — tema Memphis / Retro Pop
// Sumber: docs/UI_DESIGN_AND_TEMPLATES.md
// Palet warna masih draft, sesuaikan lagi saat masuk tahap mockup high-fidelity.

export const colors = {
  pinkPop: "#FF6EC7", // Aksen utama / CTA
  tealBright: "#00D2C6", // Aksen sekunder
  sunYellow: "#FFD23F", // Highlight / badge
  boldPurple: "#6B4EFF", // Aksen tersier / elemen dekoratif
  softCream: "#FAF7F0", // Background utama
  inkBlack: "#1A1A1A", // Teks utama
} as const;

export const typography = {
  // Display: Baloo 2 — kandidat dari UI_DESIGN_AND_TEMPLATES.md, paling chunky &
  // playful buat judul layar & tombol besar. Jangan dipakai untuk teks panjang.
  // Di-bundle lokal via @fontsource-variable/baloo-2 (diimpor di main.tsx).
  display: "'Baloo 2 Variable', 'Baloo 2', sans-serif",
  // Body: Inter — netral & mudah dibaca untuk instruksi/label/teks kecil.
  // Di-bundle lokal via @fontsource-variable/inter (diimpor di main.tsx).
  body: "'Inter Variable', 'Inter', sans-serif",
} as const;

export type ColorToken = keyof typeof colors;
