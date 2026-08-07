// Modul F4 — LivePreviewPage
// Render beda per source: live video (getUserMedia) untuk Kamera, file-picker
// untuk Galeri. Lihat FLOW.md step 4-5 & UI_DESIGN_AND_TEMPLATES.md layar 4.
//
// [F9 v2] Border style dari CustomizePage sekarang benar-benar MASKING video
// live preview (khusus Kamera) lewat BorderMask (CSS clip-path, path yang
// SAMA dengan hasil final backend) — bukan lagi overlay "vibe-check" generik
// 400x300 seperti v1. Kotak preview sekarang ikut aspect-ratio SLOT ASLI dari
// template (bukan 4:3 generik), diambil dari slot pertama template.slot_layout
// (asumsi semua slot 1 template punya aspect-ratio sama — valid untuk 3
// template MVP saat ini). Overlay ini murni visual, tidak memengaruhi frame
// yang dikirim ke backend saat capture (lihat CountdownPage: capture dari
// <canvas> terpisah dari layer overlay ini; masking beneran terjadi di
// backend saat compositePhotostrip, per-slot, sama seperti di sini).
//
// Pembagian tanggung jawab dengan CountdownPage (F5):
// - Kamera: halaman ini cuma urus live preview + pilih device + pilih durasi
//   countdown, lalu handoff ke /countdown (device & durasi disimpan di context).
//   Capture frame sungguhan (POST /capture/webcam, loop per slot) itu tanggung
//   jawab CountdownPage.
// - Galeri: TIDAK ada halaman Countdown (lihat FLOW.md step 5) — jadi upload loop
//   penuh (POST /capture/upload per slot -> composite -> navigate ke /review)
//   diimplementasikan lengkap di halaman ini.
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, ApiError } from "../api/client";
import type { SessionProgress } from "../api/types";
import { useSession } from "../context/SessionContext";
import BorderMask from "../components/BorderMask";
import styles from "./LivePreviewPage.module.css";

interface UploadedPreview {
  slotIndex: number;
  previewUrl: string;
}

export default function LivePreviewPage() {
  const navigate = useNavigate();
  const {
    template,
    source,
    sessionId,
    cameraDeviceId,
    setCameraDeviceId,
    setCountdownDuration,
    borderStyleKey,
  } = useSession();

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId]);

  if (!template || !source || !sessionId) {
    return null;
  }

  const slotLabel = progress ? `${progress.slot_filled}/${progress.slot_total} foto terisi` : `${template.slot_count} foto dibutuhkan`;

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <span className={styles.eyebrow}>Langkah 4 dari 4</span>
        <h1 className={styles.title}>{source === "webcam" ? "Siap-siap!" : "Pilih fotomu"}</h1>
        <p className={styles.subtitle}>
          Template: <strong>{template.name}</strong> · {slotLabel}
        </p>
      </header>

      {source === "webcam" ? (
        <CameraCapture
          sessionId={sessionId}
          savedDeviceId={cameraDeviceId}
          borderStyleKey={borderStyleKey}
          slotAspect={
            template.slot_layout[0] ? `${template.slot_layout[0].width} / ${template.slot_layout[0].height}` : "4 / 3"
          }
          onBack={() => navigate("/customize")}
          onProceed={(deviceId, duration) => {
            setCameraDeviceId(deviceId);
            setCountdownDuration(duration);
            navigate("/countdown");
          }}
        />
      ) : (
        <GalleryUpload
          sessionId={sessionId}
          slotTotal={progress?.slot_total ?? template.slot_count}
          onProgressChange={setProgress}
          onBack={() => navigate("/customize")}
          onAllSlotsFilled={async () => {
            await api.compositeSession(sessionId);
            navigate("/review");
          }}
        />
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// CameraCapture
// ---------------------------------------------------------------------------

interface CameraCaptureProps {
  sessionId: number;
  savedDeviceId: string | null;
  borderStyleKey: string | null;
  slotAspect: string;
  onBack: () => void;
  onProceed: (deviceId: string, duration: 3 | 5) => void;
}

function CameraCapture({ savedDeviceId, borderStyleKey, slotAspect, onBack, onProceed }: CameraCaptureProps) {
  // ... (kode ref & state tetap sama) ...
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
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
            <p>{cameraError}</p>
            <button type="button" className={styles.retryButton} onClick={() => startStream(selectedDeviceId)}>
              Coba lagi
            </button>
          </div>
        ) : (
          <BorderMask borderStyleKey={borderStyleKey}>
            <video ref={videoRef} className={styles.video} autoPlay playsInline muted />
          </BorderMask>
        )}
      </div>

      {devices.length > 0 && (
        <label className={styles.deviceSelector}>
          Kamera:
          <select value={selectedDeviceId ?? ""} onChange={(e) => handleDeviceSelect(e.target.value)}>
            {devices.map((d, i) => (
              <option key={d.deviceId} value={d.deviceId}>
                {d.label || `Kamera ${i + 1}`}
              </option>
            ))}
          </select>
        </label>
      )}

      <div className={styles.durationPicker}>
        <span>Hitung mundur:</span>
        {([3, 5] as const).map((d) => (
          <button
            key={d}
            type="button"
            className={`${styles.durationButton} ${duration === d ? styles.durationButtonActive : ""}`}
            onClick={() => setDuration(d)}
          >
            {d} Detik
          </button>
        ))}
      </div>

      {/* CTA Bar dengan tombol Kembali & Ambil Gambar */}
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
          Ambil gambar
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
      {previews.length > 0 && (
        <div className={styles.previewGrid}>
          {previews.map((p) => (
            <img key={p.slotIndex} src={p.previewUrl} alt={`Slot ${p.slotIndex + 1}`} className={styles.previewThumb} />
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

      {/* CTA Bar dengan tombol Kembali & Pilih Foto */}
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