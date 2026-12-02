// Modul F4 — LivePreviewPage
// Render beda per source: live video untuk Kamera, file-picker untuk Galeri.
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, ApiError } from "../api/client";
import type { SessionProgress } from "../api/types";
import { useSession } from "../context/SessionContext";
import styles from "./LivePreviewPage.module.css";

interface UploadedPreview {
  slotIndex: number;
  previewUrl: string;
}

export default function LivePreviewPage() {
  const navigate = useNavigate();
  const { template, source, sessionId, cameraDeviceId, setCameraDeviceId, setCountdownDuration } = useSession();

  // Guard
  useEffect(() => {
    if (!template || !source || !sessionId) {
      navigate("/template", { replace: true });
    }
  }, [template, source, sessionId, navigate]);

  const [progress, setProgress] = useState<SessionProgress | null>(null);

  async function refreshProgress() {
    if (!sessionId) return;
    try {
      const p = await api.getSessionProgress(sessionId);
      setProgress(p);
      return p;
    } catch {
      return null;
    }
  }

  useEffect(() => {
    refreshProgress();
  }, [sessionId]);

  if (!template || !source || !sessionId) {
    return null;
  }

  const slotTotal = progress?.slot_total ?? template.slot_count;
  const slotFilled = progress?.slot_filled ?? 0;

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <span className={styles.eyebrow}>Langkah 3 dari 4</span>
        <h1 className={styles.title}>{source === "webcam" ? "Siap-siap!" : "Pilih fotomu"}</h1>
        <p className={styles.subtitle}>
          Template: <strong>{template.name}</strong>
        </p>

        <SlotProgress filled={slotFilled} total={slotTotal} />
      </header>

      {source === "webcam" ? (
        <CameraCapture
          sessionId={sessionId}
          savedDeviceId={cameraDeviceId}
          slotAspect={
            template.slot_layout[0] ? `${template.slot_layout[0].width} / ${template.slot_layout[0].height}` : "4 / 3"
          }
          onBack={() => navigate("/template")}
          onProceed={(deviceId, duration) => {
            setCameraDeviceId(deviceId);
            setCountdownDuration(duration);
            navigate("/countdown");
          }}
        />
      ) : (
        <GalleryUpload
          sessionId={sessionId}
          slotTotal={slotTotal}
          onProgressChange={setProgress}
          onBack={() => navigate("/template")}
          onAllSlotsFilled={async () => {
            await api.compositeSession(sessionId);
            navigate("/review");
          }}
        />
      )}
    </div>
  );
}

/** Chip progres slot: angka = belum terisi, ✓ = sudah terisi. */
function SlotProgress({ filled, total }: { filled: number; total: number }) {
  return (
    <div className={styles.slotProgress} aria-label={`${filled} dari ${total} foto terisi`}>
      {Array.from({ length: total }, (_, i) => (
        <span key={i} className={`${styles.slotChip} ${i < filled ? styles.slotChipFilled : ""}`}>
          {i < filled ? "✓" : i + 1}
        </span>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// CameraCapture
// ---------------------------------------------------------------------------

interface CameraCaptureProps {
  sessionId: number;
  savedDeviceId: string | null;
  slotAspect: string;
  onBack: () => void;
  onProceed: (deviceId: string, duration: 3 | 5) => void;
}

function CameraCapture({ savedDeviceId, slotAspect, onBack, onProceed }: CameraCaptureProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string | null>(savedDeviceId);
  const [duration, setDuration] = useState<3 | 5>(3);
  const [cameraError, setCameraError] = useState<string>("");
  const [isReady, setIsReady] = useState(false);

  function stopStream() {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  }

  async function startStream(deviceId: string | null) {
    setCameraError("");
    setIsReady(false);
    stopStream();
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: deviceId ? { deviceId: { exact: deviceId } } : true,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setIsReady(true);

      const list = await navigator.mediaDevices.enumerateDevices();
      const videoInputs = list.filter((d) => d.kind === "videoinput");
      setDevices(videoInputs);

      const activeId = stream.getVideoTracks()[0]?.getSettings().deviceId ?? deviceId;
      if (activeId) setSelectedDeviceId(activeId);
    } catch {
      setCameraError(
        "Nggak bisa akses kamera. Pastikan izin kamera browser diizinkan, dan device (webcam/capture card/OBS Virtual Camera) sudah tersambung."
      );
    }
  }

  useEffect(() => {
    startStream(savedDeviceId);

    function handleDeviceChange() {
      navigator.mediaDevices.enumerateDevices().then((list) => {
        const videoInputs = list.filter((d) => d.kind === "videoinput");
        setDevices(videoInputs);
        setSelectedDeviceId((current) => {
          if (current && !videoInputs.some((d) => d.deviceId === current)) {
            setCameraError("Device kamera terputus. Pilih device lain di bawah.");
            return null;
          }
          return current;
        });
      });
    }

    navigator.mediaDevices.addEventListener("devicechange", handleDeviceChange);
    return () => {
      navigator.mediaDevices.removeEventListener("devicechange", handleDeviceChange);
      stopStream();
    };
  }, []);

  function handleDeviceSelect(deviceId: string) {
    setSelectedDeviceId(deviceId);
    startStream(deviceId);
  }

  return (
    <div className={styles.cameraLayout}>
      <div className={styles.previewFrame} style={{ aspectRatio: slotAspect }}>
        {cameraError ? (
          <div className={styles.previewError}>
            <span className={styles.previewErrorIcon} aria-hidden="true">
              📷
            </span>
            <p>{cameraError}</p>
            <button type="button" className={styles.retryButton} onClick={() => startStream(selectedDeviceId)}>
              Coba lagi
            </button>
          </div>
        ) : (
          <video ref={videoRef} className={styles.video} autoPlay playsInline muted />
        )}
        {!cameraError && !isReady && <div className={styles.loadingVeil}>Menyiapkan kamera…</div>}
      </div>

      <div className={styles.controlsCard}>
        {devices.length > 0 && (
          <label className={styles.deviceSelector}>
            <span>Kamera</span>
            <select value={selectedDeviceId ?? ""} onChange={(e) => handleDeviceSelect(e.target.value)}>
              {devices.map((d, i) => (
                <option key={d.deviceId} value={d.deviceId}>
                  {d.label || `Kamera ${i + 1}`}
                </option>
              ))}
            </select>
          </label>
        )}

        <div className={styles.durationPicker} role="group" aria-label="Durasi hitung mundur">
          <span>Hitung mundur</span>
          {([3, 5] as const).map((d) => (
            <button
              key={d}
              type="button"
              aria-pressed={duration === d}
              className={`${styles.durationButton} ${duration === d ? styles.durationButtonActive : ""}`}
              onClick={() => setDuration(d)}
            >
              {d}s
            </button>
          ))}
        </div>
      </div>

      <div className={styles.ctaBar}>
        <button type="button" className={styles.backButton} onClick={onBack}>
          Kembali
        </button>
        <button
          type="button"
          className={styles.cta}
          disabled={!isReady || !selectedDeviceId}
          onClick={() => selectedDeviceId && onProceed(selectedDeviceId, duration)}
        >
          Ambil gambar 📸
        </button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// GalleryUpload
// ---------------------------------------------------------------------------

interface GalleryUploadProps {
  sessionId: number;
  slotTotal: number;
  onProgressChange: (progress: SessionProgress) => void;
  onBack: () => void;
  onAllSlotsFilled: () => void;
}

function GalleryUpload({ sessionId, slotTotal, onProgressChange, onBack, onAllSlotsFilled }: GalleryUploadProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [previews, setPreviews] = useState<UploadedPreview[]>([]);
  const [uploading, setUploading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setErrorMessage("");
    setUploading(true);
    try {
      const result = await api.captureUpload(sessionId, file);
      setPreviews((prev) => [...prev, { slotIndex: result.slot_index, previewUrl: URL.createObjectURL(file) }]);

      const updatedProgress = await api.getSessionProgress(sessionId);
      onProgressChange(updatedProgress);

      if (updatedProgress.ready_to_composite) {
        await onAllSlotsFilled();
      }
    } catch (err) {
      setErrorMessage(err instanceof ApiError ? err.message : "Gagal mengunggah foto.");
    } finally {
      setUploading(false);
    }
  }

  const remainingSlots = Math.max(slotTotal - previews.length, 0);

  return (
    <div className={styles.galleryLayout}>
      {/* Dropzone utama — klik di mana saja pada kartu ini untuk buka file picker */}
      <button
        type="button"
        className={`${styles.dropzone} ${uploading ? styles.dropzoneUploading : ""}`}
        onClick={() => fileInputRef.current?.click()}
        disabled={uploading || remainingSlots === 0}
      >
        <span className={styles.dropzoneIcon} aria-hidden="true">
          {uploading ? "⏳" : "🖼️"}
        </span>
        <span className={styles.dropzoneTitle}>
          {uploading ? "Mengunggah…" : `Pilih foto (${remainingSlots} lagi)`}
        </span>
        <span className={styles.dropzoneHint}>JPG · PNG · WebP · maks 15MB</span>
      </button>

      {(previews.length > 0 || remainingSlots > 0) && (
        <div className={styles.previewGrid}>
          {previews.map((p) => (
            <figure key={p.slotIndex} className={styles.thumbWrap}>
              <img src={p.previewUrl} alt={`Slot ${p.slotIndex + 1}`} className={styles.previewThumb} />
              <figcaption className={styles.thumbBadgeDone}>✓</figcaption>
            </figure>
          ))}
          {Array.from({ length: remainingSlots }, (_, i) => (
            <span key={`empty-${i}`} className={styles.thumbEmpty}>
              {previews.length + i + 1}
            </span>
          ))}
        </div>
      )}

      {errorMessage && <p className={styles.error}>{errorMessage}</p>}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className={styles.hiddenFileInput}
        onChange={handleFileChange}
        disabled={uploading || remainingSlots === 0}
      />

      <div className={styles.ctaBar}>
        <button type="button" className={styles.backButton} onClick={onBack}>
          Kembali
        </button>
        <button
          type="button"
          className={styles.cta}
          disabled={uploading || remainingSlots === 0}
          onClick={() => fileInputRef.current?.click()}
        >
          {uploading ? "Mengunggah..." : `Pilih foto (${remainingSlots} lagi)`}
        </button>
      </div>
    </div>
  );
}
