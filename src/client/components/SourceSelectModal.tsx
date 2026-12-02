// SourceSelectModal — dulunya SourceSelectPage (route /source), sekarang jadi modal
// yang muncul di atas CustomizePage (Modul F9 — dulunya di atas TemplateSelectPage,
// sebelum /customize disisipkan di antaranya) saat klik "Lanjut". Logic pilih
// sumber + POST /sessions tetap sama persis, cuma sekarang ikut kirim
// border_style_key dari SessionContext (diisi user di CustomizePage). [F9 v2]
// `decorations` TIDAK lagi dikirim di sini — sekarang ditempel belakangan
// lewat PATCH /sessions/:id/decorations di DecoratePage, setelah foto jadi.
// URL tetap /customize selama modal terbuka; refresh browser = modal ketutup
// (kembali ke CustomizePage awal) karena memang tidak ada state di URL.
//
// [QRIS] Setelah sumber dipilih, muncul popup QRIS (mockup, lihat
// QrisPaymentModal.tsx) SEBELUM POST /sessions. Alur jadi:
//   Mulai → Pilih template → (Kamera|Galeri) → Popup QRIS → lanjut normal
import { useEffect, useState, type MouseEvent } from "react";
import { useNavigate } from "react-router-dom";
import { api, ApiError, setSessionToken } from "../api/client";
import type { SessionSource, Template } from "../api/types";
import { useSession } from "../context/SessionContext";
import CameraSourceCard from "./CameraSourceCard";
import QrisPaymentModal from "./QrisPaymentModal";
import styles from "./SourceSelectModal.module.css";

// const CAMERA_TIPS = [
//   {
//     summary: "Pakai OBS Virtual Camera?",
//     items: [
//       "Buka OBS, pastikan scene dengan kamera/capture card kamu sudah aktif.",
//       'Klik "Start Virtual Camera" di OBS sebelum lanjut ke halaman ini.',
//       "Refresh daftar device di browser kalau OBS Virtual Camera belum muncul.",
//     ],
//   },
// ];

interface SourceSelectModalProps {
  template: Template;
  onClose: () => void;
}

export default function SourceSelectModal({ template, onClose }: SourceSelectModalProps) {
  const navigate = useNavigate();
  const { setSource, setSessionId } = useSession();

  const [submitting, setSubmitting] = useState<SessionSource | null>(null);
  const [errorMessage, setErrorMessage] = useState<string>("");
  // Sumber yang sudah dipilih tapi belum dibayar — selama terisi, popup QRIS tampil.
  const [pendingSource, setPendingSource] = useState<SessionSource | null>(null);

  // Tutup modal pakai tombol Escape, kecuali sedang submit (POST /sessions
  // berjalan). Kalau popup QRIS terbuka, Escape menutup popup itu dulu.
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key !== "Escape" || submitting) return;
      if (pendingSource) {
        setPendingSource(null);
        return;
      }
      onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [submitting, onClose, pendingSource]);

  // Pilih sumber = buka popup QRIS dulu; sesi baru dibuat setelah "bayar".
  function handleSelect(source: SessionSource) {
    if (submitting) return;
    setErrorMessage("");
    setPendingSource(source);
  }

  async function handleQrisPaid() {
    const source = pendingSource;
    if (!source || submitting) return;
    setSubmitting(source);
    setPendingSource(null);
    try {
      const result = await api.createSession({
        template_id: template.id,
        source,
      });
      setSource(source);
      setSessionId(Number(result.id));
      setSessionToken(result.token);
      navigate("/preview");
    } catch (err) {
      setErrorMessage(err instanceof ApiError ? err.message : "Gagal membuat sesi baru.");
      setSubmitting(null);
    }
  }

  function handleBackdropClick(e: MouseEvent<HTMLDivElement>) {
    if (e.target === e.currentTarget && !submitting) {
      onClose();
    }
  }

  return (
    <div className={styles.backdrop} onClick={handleBackdropClick} role="presentation">
      <div className={styles.modal} role="dialog" aria-modal="true" aria-labelledby="source-modal-title">
        <button
          type="button"
          className={styles.closeButton}
          onClick={onClose}
          disabled={submitting !== null}
          aria-label="Tutup"
        >
          ✕
        </button>

        <header className={styles.header}>
          <span className={styles.eyebrow}>Langkah 2 dari 4</span>
          <h2 id="source-modal-title" className={styles.title}>
            Mau ambil foto dari mana?
          </h2>
          <p className={styles.subtitle}>
            Template: <strong>{template.name}</strong> · {template.slot_count} foto
          </p>
        </header>

        {errorMessage && <p className={styles.error}>{errorMessage}</p>}

        <div className={styles.grid}>
          <CameraSourceCard
            icon="📷"
            title="Kamera"
            description="Menggunakan kamera yang kamu inginkan melalui browser kamu."
            accent="var(--color-pink-pop)"
            onSelect={() => handleSelect("webcam")}
            loading={submitting === "webcam"}
            disabled={submitting !== null && submitting !== "webcam"}
            // tips={CAMERA_TIPS}
          />

          <CameraSourceCard
            icon="🖼️"
            title="Galeri"
            description="Unggah foto dari file yang sudah ada di perangkatmu."
            accent="var(--color-teal-bright)"
            onSelect={() => handleSelect("upload")}
            loading={submitting === "upload"}
            disabled={submitting !== null && submitting !== "upload"}
          />
        </div>

        {/* [QRIS] Mockup pembayaran — di atas modal ini, sebelum sesi dibuat. */}
        {pendingSource && (
          <QrisPaymentModal
            templateName={template.name}
            sourceLabel={pendingSource === "upload" ? "Galeri" : "Kamera"}
            amount={10000}
            onPaid={() => void handleQrisPaid()}
            onCancel={() => setPendingSource(null)}
          />
        )}
      </div>
    </div>
  );
}