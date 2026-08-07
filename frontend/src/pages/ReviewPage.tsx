// Modul F6 — ReviewPage
// Preview photostrip final + retake + dua aksi independen (Simpan ke Google
// Drive / Download Hasil) + badge status. Lihat FLOW.md step 6 &
// UI_DESIGN_AND_TEMPLATES.md layar 6.
//
// Menggantikan SaveUploadPage.tsx (stub lama, layar terpisah) — fungsinya
// digabung ke sini sesuai rencana di checkpoint.md "Frontend Plan (F0-F8)".
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { api, ApiError } from "../api/client";
import { useSession } from "../context/SessionContext";
import UploadStatusBadge, { type UploadStatus } from "../components/UploadStatusBadge";
import styles from "./ReviewPage.module.css";

export default function ReviewPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { template, source, sessionId, setSessionId, borderStyleKey } = useSession();

  // [F9 v2] DecoratePage navigate ke sini dengan state.refreshedAt setelah
  // PATCH /sessions/:id/decorations sukses — dipakai buat cache-bust <img src>
  // (URL /sessions/:id/download tetap sama, tapi file di disk sudah berubah).
  const refreshedAt = (location.state as { refreshedAt?: number } | null)?.refreshedAt;

  useEffect(() => {
    if (!template || !source || !sessionId) {
      navigate("/template", { replace: true });
    }
  }, [template, source, sessionId, navigate]);

  // Ganti key <img> tiap kali kita perlu paksa reload gambar (mis. setelah retake
  // bikin sesi baru dengan id beda — src berubah otomatis, ini cuma jaga-jaga).
  const [imageFailed, setImageFailed] = useState(false);

  // ---- Google Drive ----
  const [driveConnected, setDriveConnected] = useState<boolean | null>(null); // null = belum tau
  const [uploadStatus, setUploadStatus] = useState<UploadStatus | null>(null);
  const [uploadError, setUploadError] = useState("");

  async function refreshDriveStatus() {
    try {
      const { authorized } = await api.getOAuthStatus();
      setDriveConnected(authorized);
    } catch {
      // Non-fatal — kalau gagal cek status, anggap belum konek, user bisa coba lagi.
      setDriveConnected(false);
    }
  }

  useEffect(() => {
    refreshDriveStatus();
    // User mungkin connect Google Drive di tab baru (oauth2/authorize) lalu
    // balik ke tab ini — re-check status begitu tab ini kembali fokus.
    window.addEventListener("focus", refreshDriveStatus);
    return () => window.removeEventListener("focus", refreshDriveStatus);
  }, []);

  async function handleUploadDrive() {
    if (!sessionId || !driveConnected) return;
    setUploadStatus("pending");
    setUploadError("");
    try {
      await api.uploadSessionToDrive(sessionId);
      setUploadStatus("success");
    } catch (err) {
      setUploadStatus("failed");
      setUploadError(err instanceof ApiError ? err.message : "Gagal menyimpan ke Google Drive.");
    }
  }

  // ---- Download ----
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState("");

  async function handleDownload() {
    if (!sessionId) return;
    setDownloading(true);
    setDownloadError("");
    try {
      const response = await fetch(api.getSessionDownloadUrl(sessionId));
      if (!response.ok) throw new Error();
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `memoire-session-${sessionId}.jpg`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      setDownloadError("Gagal mengunduh hasil. Coba lagi.");
    } finally {
      setDownloading(false);
    }
  }

  // ---- Retake ----
  // Backend menolak capture baru begitu sesi berstatus "completed" (lihat
  // checkpoint.md Modul 2), jadi "Ambil ulang" di MVP ini berarti bikin sesi
  // BARU dengan template+source yang sama, bukan lanjut sesi lama. Ini
  // simplifikasi yang disengaja — dicatat di checkpoint.md Modul F6.
  // [F9 v2] border_style_key yang sudah dipilih di CustomizePage otomatis
  // kebawa ke sesi baru — user TIDAK diarahkan balik ke /customize buat edit
  // ulang (keputusan eksplisit user, sama seperti v1). `decorations` TIDAK
  // ikut kebawa — sesi baru mulai tanpa stiker/emoji, user bisa tambah lagi
  // dari /decorate kalau mau, sama seperti sesi manapun.
  const [retaking, setRetaking] = useState(false);

  async function handleRetake() {
    if (!template || !source) return;
    setRetaking(true);
    try {
      const result = await api.createSession({
        template_id: template.id,
        source,
        border_style_key: borderStyleKey ?? undefined,
      });
      setSessionId(Number(result.id));
      navigate("/preview");
    } catch {
      setRetaking(false);
    }
  }

  if (!template || !source || !sessionId) {
    return null;
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <span className={styles.eyebrow}>Hasil kamu</span>
        <h1 className={styles.title}>Photostrip-nya jadi! 🎉</h1>
        <p className={styles.subtitle}>{template.name}</p>
      </header>

      <div className={styles.previewFrame}>
        {imageFailed ? (
          <div className={styles.previewError}>
            <p>Nggak bisa muat hasil photostrip.</p>
            <button type="button" className={styles.retryButton} onClick={() => setImageFailed(false)}>
              Coba lagi
            </button>
          </div>
        ) : (
          <img
            src={`${api.getSessionDownloadUrl(sessionId)}${refreshedAt ? `?v=${refreshedAt}` : ""}`}
            alt="Hasil photostrip"
            className={styles.previewImage}
            onError={() => setImageFailed(true)}
          />
        )}
      </div>

      {/* Kontainer tombol Ambil ulang & Tambah stiker/emoji secara sejajar */}
      <div className={styles.topActions}>
        <button type="button" className={styles.retakeButton} disabled={retaking} onClick={handleRetake}>
          {retaking ? "Menyiapkan..." : "↺ Ambil ulang foto"}
        </button>

        <button type="button" className={styles.decorateButton} onClick={() => navigate("/decorate")}>
          + Tambah stiker/emoji
        </button>
      </div>

      <div className={styles.actions}>
        <div className={styles.saveActions}>
          <div className={styles.saveAction}>
            {driveConnected === false ? (
              <button
                type="button"
                className={styles.secondaryButton}
                onClick={() => window.open(api.getOAuthAuthorizeUrl(), "_blank", "noopener")}
              >
                Hubungkan Google Drive
              </button>
            ) : (
              <button
                type="button"
                className={styles.primaryButton}
                disabled={driveConnected === null || uploadStatus === "pending"}
                onClick={handleUploadDrive}
              >
                Simpan ke Google Drive
              </button>
            )}
            {uploadStatus && <UploadStatusBadge status={uploadStatus} />}
            {uploadError && <p className={styles.error}>{uploadError}</p>}
          </div>

          <div className={styles.saveAction}>
            <button type="button" className={styles.primaryButton} disabled={downloading} onClick={handleDownload}>
              {downloading ? "Menyiapkan..." : "Download Hasil"}
            </button>
            {downloadError && <p className={styles.error}>{downloadError}</p>}
          </div>
        </div>

        <button type="button" className={styles.doneButton} onClick={() => navigate("/done")}>
          Selesai
        </button>
      </div>
    </div>
  );
}