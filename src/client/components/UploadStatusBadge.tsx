// Modul F6 — UploadStatusBadge
// Badge kecil buat nunjukin status aksi simpan/kirim (pending/sukses/gagal)
// di ReviewPage. Presentational murni, nggak tau apa-apa soal logic-nya.
// [W1] Label kini tergantung konteks: "whatsapp" (kirim WA, aksi aktif) atau
// "drive" (upload Google Drive, blok disembunyikan tapi kode dipertahankan).
import styles from "./UploadStatusBadge.module.css";

export type UploadStatus = "pending" | "success" | "failed";

export type UploadBadgeContext = "whatsapp" | "drive";

const LABELS: Record<UploadStatus, Record<UploadBadgeContext, string>> = {
  pending: {
    whatsapp: "Mengirim...",
    drive: "Mengunggah...",
  },
  success: {
    whatsapp: "Terkirim ke WhatsApp",
    drive: "Tersimpan di Drive",
  },
  failed: {
    whatsapp: "Gagal, coba lagi",
    drive: "Gagal, coba lagi",
  },
};

interface UploadStatusBadgeProps {
  status: UploadStatus;
  /** Konteks aksi — menentukan label badge. Default "drive" (perilaku lama). */
  context?: UploadBadgeContext;
}

export default function UploadStatusBadge({ status, context = "drive" }: UploadStatusBadgeProps) {
  return (
    <span className={`${styles.badge} ${styles[status]}`}>
      {status === "pending" && <span className={styles.spinner} aria-hidden="true" />}
      {status === "success" && <span aria-hidden="true">✓</span>}
      {status === "failed" && <span aria-hidden="true">✕</span>}
      {LABELS[status][context]}
    </span>
  );
}
