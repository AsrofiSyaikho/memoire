// Modul F6 — UploadStatusBadge
// Badge kecil buat nunjukin status "Simpan ke Google Drive" (pending/sukses/gagal)
// di ReviewPage. Presentational murni, nggak tau apa-apa soal upload logic-nya.
import styles from "./UploadStatusBadge.module.css";

export type UploadStatus = "pending" | "success" | "failed";

const LABELS: Record<UploadStatus, string> = {
  pending: "Mengunggah...",
  success: "Tersimpan di Drive",
  failed: "Gagal, coba lagi",
};

interface UploadStatusBadgeProps {
  status: UploadStatus;
}

export default function UploadStatusBadge({ status }: UploadStatusBadgeProps) {
  return (
    <span className={`${styles.badge} ${styles[status]}`}>
      {status === "pending" && <span className={styles.spinner} aria-hidden="true" />}
      {status === "success" && <span aria-hidden="true">✓</span>}
      {status === "failed" && <span aria-hidden="true">✕</span>}
      {LABELS[status]}
    </span>
  );
}