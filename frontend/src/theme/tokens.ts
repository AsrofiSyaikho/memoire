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
  // Kandidat font display: Baloo 2, Fredoka, Poppins ExtraBold — dipakai terbatas
  // untuk judul layar & tombol besar. Jangan dipakai untuk teks panjang.
  display: "'Fredoka', sans-serif",
  // Kandidat font body: Inter, Work Sans — dipakai untuk instruksi, label, teks kecil.
  body: "'Inter', sans-serif",
} as const;

export type ColorToken = keyof typeof colors;
