// Modul F6 — ReviewPage
// Preview photostrip final. Frame PNG sudah termasuk di gambar backend.
//
// [W1] Aksi simpan utama kini "Kirim ke WhatsApp" (Baileys). Blok Google Drive
// TIDAK dihapus — kodenya dipertahankan & disembunyikan lewat flag
// SHOW_DRIVE_SECTION (keputusan user: "Gdrive pertahankan tapi buttonnya
// dibuat comment saja"). Set flag ke true untuk mengaktifkan kembali.
import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { api, ApiError, setSessionToken } from "../api/client";
import { useSession } from "../context/SessionContext";
import UploadStatusBadge, { type UploadStatus } from "../components/UploadStatusBadge";
import WhatsappSendModal from "../components/WhatsappSendModal";
import AmbientShapes from "../components/AmbientShapes";
import styles from "./ReviewPage.module.css";

const SHOW_DRIVE_SECTION = false;

export default function ReviewPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { template, source, sessionId, setSessionId } = useSession();

  const refreshedAt = (location.state as { refreshedAt?: number } | null)?.refreshedAt;

  useEffect(() => {
    if (!template || !source || !sessionId) {
      navigate("/template", { replace: true });
    }
  }, [template, source, sessionId, navigate]);

  const [imageFailed, setImageFailed] = useState(false);

  // ---- WhatsApp (Baileys) [W1] ----
  const [waConnected, setWaConnected] = useState<boolean | null>(null);
  const [waPhone, setWaPhone] = useState<string | null>(null);
  const [waModalOpen, setWaModalOpen] = useState(false);
  const [waStatus, setWaStatus] = useState<UploadStatus | null>(null);
  const [waError, setWaError] = useState("");

  async function refreshWhatsappStatus() {
    try {
      const state = await api.getWhatsappStatus();
      setWaConnected(state.connected);
      setWaPhone(state.phone);
    } catch {
      setWaConnected(false);
    }
  }

  useEffect(() => {
    refreshWhatsappStatus();
    window.addEventListener("focus", refreshWhatsappStatus);
    return () => window.removeEventListener("focus", refreshWhatsappStatus);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleSendWhatsapp(phone: string) {
    if (!sessionId || !waConnected) return;
    setWaStatus("pending");
    setWaError("");
    try {
      await api.sendSessionToWhatsapp(sessionId, phone);
      setWaStatus("success");
      setWaModalOpen(false);
    } catch (err) {
      setWaStatus("failed");
      // Error ditampilkan di dalam modal supaya user bisa langsung koreksi nomor.
      setWaError(err instanceof ApiError ? err.message : "Gagal mengirim ke WhatsApp.");
    }
  }

  // ---- Google Drive (disembunyikan, lihat SHOW_DRIVE_SECTION di atas) ----
  const [driveConnected, setDriveConnected] = useState<boolean | null>(null);
  const [uploadStatus, setUploadStatus] = useState<UploadStatus | null>(null);
  const [uploadError, setUploadError] = useState("");

  async function refreshDriveStatus() {
    try {
      const { authorized } = await api.getOAuthStatus();
      setDriveConnected(authorized);
    } catch {
      setDriveConnected(false);
    }
  }

  useEffect(() => {
    refreshDriveStatus();
    window.addEventListener("focus", refreshDriveStatus);
    return () => window.removeEventListener("focus", refreshDriveStatus);
    // eslint-disable-next-line react-hooks/exhaustive-deps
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

  // ---- Selesai: akhiri sesi + putus tautan WhatsApp ----
  // [WA per sesi] Kredensial WA hanya dipakai selama sesi ini. Klik "Selesai"
  // memanggil POST /whatsapp/logout (backend menghapus storage/wa-auth lalu
  // membuat QR baru), jadi sesi berikutnya wajib scan ulang.
  const [finishing, setFinishing] = useState(false);

  async function handleDone() {
    setFinishing(true);
    try {
      await api.logoutWhatsapp();
    } catch {
      // Gagal memutus (mis. backend sesaat tidak terjangkau) tidak boleh
      // menahan pengguna di layar ini.
    }
    navigate("/done");
  }

  // ---- Retake ----
  const [retaking, setRetaking] = useState(false);

  async function handleRetake() {
    if (!template || !source) return;
    setRetaking(true);
    try {
      const result = await api.createSession({
        template_id: template.id,
        source,
      });
      setSessionId(Number(result.id));
      setSessionToken(result.token);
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
      <AmbientShapes variant="b" />
      <header className={styles.header}>
        <span className={styles.eyebrow}>Langkah 4 dari 4</span>
        <h1 className={styles.title}>Photostrip-nya jadi! 🎉</h1>
        <p className={styles.subtitle}>{template.name}</p>
      </header>

      <div className={styles.previewFrame}>
        {imageFailed ? (
          <div className={styles.previewError}>
            <span className={styles.previewErrorIcon} aria-hidden="true">
              🖼️
            </span>
            <p>Nggak bisa muat hasil photostrip.</p>
            <button type="button" className={styles.retryButton} onClick={() => setImageFailed(false)}>
              Coba lagi
            </button>
          </div>
        ) : (
          <img
            src={api.getSessionDownloadUrl(sessionId, refreshedAt)}
            alt="Hasil photostrip"
            className={styles.previewImage}
            onError={() => setImageFailed(true)}
          />
        )}
      </div>

      {/* Grup 1 — edit hasil */}
      <div className={styles.editActions}>
        <button type="button" className={styles.pillButton} disabled={retaking} onClick={handleRetake}>
          ↺ {retaking ? "Menyiapkan..." : "Ambil ulang"}
        </button>

        <button type="button" className={`${styles.pillButton} ${styles.pillButtonYellow}`} onClick={() => navigate("/decorate")}>
          ✨ Tambah stiker/emoji
        </button>
      </div>

      {/* Grup 2 — simpan & bagikan */}
      <section className={styles.saveCard}>
        <h2 className={styles.saveCardTitle}>Simpan &amp; bagikan</h2>

        <div className={styles.saveGrid}>
          {/* [W1] Kirim ke WhatsApp — tombol rapi di kartu, nomor diisi lewat modal */}
          <div className={styles.saveAction}>
            {waConnected === false ? (
              <Link
                to="/whatsapp"
                state={{ from: "/review" }}
                className={`${styles.saveButton} ${styles.saveButtonTeal} ${styles.saveButtonLink}`}
              >
                Hubungkan WhatsApp
              </Link>
            ) : (
              <>
                <button
                  type="button"
                  className={styles.saveButton}
                  disabled={waConnected === null || waStatus === "pending"}
                  onClick={() => {
                    setWaError("");
                    setWaModalOpen(true);
                  }}
                >
                  {waStatus === "success" ? "Kirim lagi ke WA" : "Kirim ke WhatsApp"}
                </button>
                {waStatus && <UploadStatusBadge status={waStatus} context="whatsapp" />}
                {waPhone && <p className={styles.saveHint}>Dikirim via akun {waPhone}</p>}
              </>
            )}
          </div>

          <div className={styles.saveAction}>
            <button
              type="button"
              className={`${styles.saveButton} ${styles.saveButtonTeal}`}
              disabled={downloading}
              onClick={handleDownload}
            >
              {downloading ? "Menyiapkan..." : "Download Hasil"}
            </button>
            {downloadError && <p className={styles.error}>{downloadError}</p>}
          </div>

          {SHOW_DRIVE_SECTION && (
            <div className={styles.saveAction}>
              {driveConnected === false ? (
                <>
                  <button
                    type="button"
                    className={`${styles.saveButton} ${styles.saveButtonTeal}`}
                    onClick={() => window.open(api.getOAuthAuthorizeUrl(), "_blank", "noopener")}
                  >
                    Hubungkan Google Drive
                  </button>
                  <p className={styles.saveHint}>Sambungkan akun untuk simpan ke Drive</p>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    className={styles.saveButton}
                    disabled={driveConnected === null || uploadStatus === "pending"}
                    onClick={handleUploadDrive}
                  >
                    {uploadStatus === "success" ? "Tersimpan di Drive ✓" : "Simpan ke Google Drive"}
                  </button>
                  {uploadStatus && uploadStatus !== "success" && <UploadStatusBadge status={uploadStatus} />}
                  {uploadError && <p className={styles.error}>{uploadError}</p>}
                </>
              )}
            </div>
          )}
        </div>
      </section>

      <button
        type="button"
        className={styles.doneButton}
        disabled={finishing}
        onClick={handleDone}
      >
        {finishing ? "Memutus WhatsApp..." : "Selesai →"}
      </button>

      {/* [W1] Modal isi nomor tujuan */}
      {waModalOpen && waConnected && (
        <WhatsappSendModal
          accountPhone={waPhone}
          sending={waStatus === "pending"}
          error={waError}
          onClose={() => setWaModalOpen(false)}
          onSend={handleSendWhatsapp}
        />
      )}
    </div>
  );
}
