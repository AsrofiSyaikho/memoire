// QrisPaymentModal — MOCKUP pembayaran QRIS.
//
// TIDAK ada pembayaran nyata / integrasi payment gateway di sini: kode QR
// digambar deterministik di client dan tombol "Saya sudah bayar" cuma memberi
// jeda singkat lalu melanjutkan alur. Dipakai SourceSelectModal SETELAH
// pengunjung memilih sumber foto:
//   Mulai → Pilih template → (Kamera|Galeri) → Popup QRIS → lanjut normal
import { useEffect, useMemo, useState } from "react";
import styles from "./QrisPaymentModal.module.css";

const MODULES = 29; // jumlah modul QR di mockup ini (bukan QRIS asli)
const FINDERS: Array<[number, number]> = [
  [0, 0],
  [MODULES - 7, 0],
  [0, MODULES - 7],
];

/** Hash sel data — deterministik, supaya pola QR tidak berubah tiap render. */
function cellHash(x: number, y: number): number {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = (h ^ (h >> 13)) * 1274126177;
  return ((h ^ (h >> 16)) >>> 0) % 100;
}

/** Cincin finder 7×7 (kotak luar + kotak dalam 3×3); null = di luar finder. */
function finderCell(x: number, y: number, ox: number, oy: number): boolean | null {
  const dx = x - ox;
  const dy = y - oy;
  if (dx < 0 || dx > 6 || dy < 0 || dy > 6) return null;
  const outer = dx === 0 || dx === 6 || dy === 0 || dy === 6;
  const inner = dx >= 2 && dx <= 4 && dy >= 2 && dy <= 4;
  return outer || inner;
}

function buildCells(): boolean[] {
  const cells: boolean[] = [];
  for (let y = 0; y < MODULES; y++) {
    for (let x = 0; x < MODULES; x++) {
      let value: boolean | null = null;
      for (const [ox, oy] of FINDERS) {
        const hit = finderCell(x, y, ox, oy);
        if (hit !== null) {
          value = hit;
          break;
        }
      }
      // Timing pattern horizontal/vertikal khas QR.
      if (value === null && (x === 6 || y === 6)) value = (x + y) % 2 === 0;
      cells.push(value ?? cellHash(x, y) < 45);
    }
  }
  return cells;
}

function rupiah(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}

interface QrisPaymentModalProps {
  templateName: string;
  sourceLabel: string;
  amount: number;
  /** Dipanggil setelah "pembayaran" mockup selesai — lanjut buat sesi. */
  onPaid: () => void;
  onCancel: () => void;
}

export default function QrisPaymentModal({
  templateName,
  sourceLabel,
  amount,
  onPaid,
  onCancel,
}: QrisPaymentModalProps) {
  const cells = useMemo(() => buildCells(), []);
  const [checking, setChecking] = useState(false);

  // Escape membatalkan popup ini (bukan menutup modal sumber di bawahnya).
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !checking) {
        e.stopPropagation();
        onCancel();
      }
    }
    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [checking, onCancel]);

  function handlePaid() {
    if (checking) return;
    setChecking(true);
    // Mockup: anggap pembayaran terverifikasi setelah jeda singkat.
    window.setTimeout(onPaid, 900);
  }

  return (
    <div className={styles.backdrop} role="presentation">
      <div
        className={styles.modal}
        role="dialog"
        aria-modal="true"
        aria-labelledby="qris-modal-title"
      >
        <header className={styles.header}>
          <span className={styles.eyebrow}>Pembayaran</span>
          <h2 id="qris-modal-title" className={styles.title}>
            Scan QRIS untuk lanjut
          </h2>
          <p className={styles.subtitle}>
            {templateName} · sumber <strong>{sourceLabel}</strong>
          </p>
        </header>

        <div className={styles.qrisCard}>
          <svg
            className={styles.qrImage}
            viewBox={`-2 -2 ${MODULES + 4} ${MODULES + 4}`}
            role="img"
            aria-label="Kode QRIS contoh (mockup, bukan kode pembayaran asli)"
            shapeRendering="crispEdges"
          >
            <rect x={-2} y={-2} width={MODULES + 4} height={MODULES + 4} fill="#ffffff" />
            {cells.map((on, i) =>
              on ? (
                <rect
                  key={i}
                  x={i % MODULES}
                  y={Math.floor(i / MODULES)}
                  width={1}
                  height={1}
                  fill="#1a1a1a"
                />
              ) : null
            )}
          </svg>

          <div className={styles.qrisMeta}>
            <span className={styles.merchant}>MEMOIRE PHOTOBOOTH</span>
            <span className={styles.nmid}>NMID: ID2026000123456 (contoh)</span>
            <span className={styles.amount}>{rupiah(amount)}</span>
            <span className={styles.status}>
              <span className={styles.statusDot} aria-hidden="true" />
              Menunggu pembayaran
            </span>
          </div>
        </div>

        <p className={styles.note}>
          Mode mockup — belum terhubung ke QRIS sungguhan. Klik tombol di bawah untuk
          mensimulasikan pembayaran berhasil dan melanjutkan sesi foto.
        </p>

        <div className={styles.actions}>
          <button type="button" className={styles.secondaryButton} onClick={onCancel} disabled={checking}>
            Batal
          </button>
          <button type="button" className={styles.primaryButton} onClick={handlePaid} disabled={checking}>
            {checking ? "Mengecek pembayaran…" : "Saya sudah bayar →"}
          </button>
        </div>
      </div>
    </div>
  );
}
