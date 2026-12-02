// [W1] WhatsappSendModal — popup isi nomor tujuan sebelum kirim photostrip.
// Dipanggil dari tombol "Kirim ke WhatsApp" di ReviewPage (keputusan user:
// tombol di kartu harus rapi, nomor diisi lewat modal — bukan input inline).
import { useEffect, useState, type FormEvent, type MouseEvent } from "react";
import styles from "./WhatsappSendModal.module.css";

interface WhatsappSendModalProps {
  /** Nomor akun pengirim (ditampilkan sebagai info). */
  accountPhone: string | null;
  sending: boolean;
  error: string;
  onClose: () => void;
  onSend: (phone: string) => void;
}

export default function WhatsappSendModal({
  accountPhone,
  sending,
  error,
  onClose,
  onSend,
}: WhatsappSendModalProps) {
  const [phone, setPhone] = useState("");

  // Tutup pakai Escape / klik backdrop — kecuali sedang mengirim.
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !sending) onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [sending, onClose]);

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!sending) onSend(phone.trim());
  }

  function handleBackdropClick(e: MouseEvent<HTMLDivElement>) {
    if (e.target === e.currentTarget && !sending) onClose();
  }

  return (
    <div className={styles.backdrop} onClick={handleBackdropClick} role="presentation">
      <div className={styles.modal} role="dialog" aria-modal="true" aria-labelledby="wa-send-title">
        <button type="button" className={styles.closeButton} onClick={onClose} disabled={sending} aria-label="Tutup">
          ✕
        </button>

        <header className={styles.header}>
          <h2 id="wa-send-title" className={styles.title}>
            Kirim ke WhatsApp
          </h2>
          <p className={styles.subtitle}>Masukkan nomor WhatsApp tujuan</p>
        </header>

        <form className={styles.form} onSubmit={handleSubmit}>
          <input
            type="tel"
            inputMode="tel"
            className={styles.phoneInput}
            placeholder="08xxxxxxxxxx"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            disabled={sending}
            autoFocus
            aria-label="Nomor WhatsApp tujuan"
          />
          <p className={styles.hint}>Format bebas: 08xx, +62xx, atau 62xx — otomatis dinormalkan.</p>

          {accountPhone && (
            <p className={styles.senderNote}>
              Dikirim via akun <strong>{accountPhone}</strong> dengan gambar photostrip terlampir.
            </p>
          )}

          {error && <p className={styles.error}>{error}</p>}

          <div className={styles.actions}>
            <button type="button" className={styles.cancelButton} onClick={onClose} disabled={sending}>
              Batal
            </button>
            <button type="submit" className={styles.sendButton} disabled={sending || !phone.trim()}>
              {sending ? "Mengirim…" : "Kirim"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
