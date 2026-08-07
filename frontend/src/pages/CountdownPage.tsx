// Modul F5 — CountdownPage
// Jalur Kamera SAJA (Galeri skip halaman ini sepenuhnya — lihat FLOW.md step 5
// & catatan pembagian tanggung jawab di checkpoint.md Modul F4).
// Alur: getUserMedia pakai device dari context (dipilih di LivePreviewPage) ->
// loop per slot: countdown -> capture frame ke canvas -> POST /capture/webcam ->
// jeda singkat -> ulang -> setelah semua slot terisi, composite -> navigate /review.
//
// [F9 v2] Video di-mask BENERAN ke bentuk border (BorderMask, clip-path) —
// sama seperti LivePreviewPage, gantiin overlay DecorationLayer generik v1.
// Kotak preview ikut aspect-ratio slot asli template. Overlay ini cuma
// visual, TIDAK ikut ke-capture — frame yang dikirim ke POST /capture/webcam
// diambil dari videoRef lewat captureFrameAsBase64() di bawah, terpisah total
// dari layer overlay ini (masking beneran terjadi di backend saat
// compositePhotostrip, per-slot).
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, ApiError } from "../api/client";
import { useSession } from "../context/SessionContext";
import CountdownOverlay from "../components/CountdownOverlay";
import BorderMask from "../components/BorderMask";
import styles from "./CountdownPage.module.css";

type Phase = "connecting" | "counting" | "capturing" | "between-slots" | "compositing" | "error";

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Ambil frame video saat ini jadi JPEG base64. Di-mirror horizontal supaya
 *  hasilnya konsisten sama apa yang user lihat di preview (yang juga di-mirror). */
function captureFrameAsBase64(video: HTMLVideoElement): string {
  const canvas = document.createElement("canvas");
  canvas.width = video.videoWidth;
  canvas.height = video.videoHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context tidak tersedia.");
  ctx.translate(canvas.width, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.92);
}

export default function CountdownPage() {
  const navigate = useNavigate();
  const { template, source, sessionId, cameraDeviceId, countdownDuration, borderStyleKey } =
    useSession();

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const cancelledRef = useRef(false);
  const startedRef = useRef(false);

  const [phase, setPhase] = useState<Phase>("connecting");
  const [display, setDisplay] = useState<string | number>("");
  const [slotFilled, setSlotFilled] = useState(0);
  const [slotTotal, setSlotTotal] = useState(template?.slot_count ?? 0);
  const [errorMessage, setErrorMessage] = useState("");

  // Guard: halaman ini cuma valid untuk jalur Kamera dengan device & durasi
  // yang sudah dipilih di LivePreviewPage. Kalau ada yang kosong, balik ke
  // titik yang sesuai supaya user melengkapi dulu.
  useEffect(() => {
    if (!template || !source || !sessionId) {
      navigate("/template", { replace: true });
    } else if (source !== "webcam") {
      navigate("/preview", { replace: true });
    } else if (!cameraDeviceId || !countdownDuration) {
      navigate("/preview", { replace: true });
    }
  }, [template, source, sessionId, cameraDeviceId, countdownDuration, navigate]);

  async function runCaptureLoop() {
    if (!sessionId || !cameraDeviceId || !countdownDuration || !videoRef.current) return;

    try {
      // Progress terbaru dari backend — bukan diasumsikan dari state lokal,
      // supaya aman kalau halaman ini di-retry setelah error di tengah jalan.
      const progress = await api.getSessionProgress(sessionId);
      let filled = progress.slot_filled;
      const total = progress.slot_total;
      setSlotFilled(filled);
      setSlotTotal(total);

      while (filled < total) {
        if (cancelledRef.current) return;

        // Hitung mundur untuk 1 slot.
        setPhase("counting");
        for (let s = countdownDuration; s >= 1; s--) {
          if (cancelledRef.current) return;
          setDisplay(s);
          await sleep(1000);
        }
        if (cancelledRef.current) return;

        // Capture + kirim ke backend.
        setPhase("capturing");
        setDisplay("📸");
        const base64 = captureFrameAsBase64(videoRef.current);
        await api.captureWebcamFrame(sessionId, base64);
        filled += 1;
        setSlotFilled(filled);

        if (cancelledRef.current) return;

        if (filled < total) {
          setPhase("between-slots");
          setDisplay("Mantap! ✨");
          await sleep(1200);
        }
      }

      if (cancelledRef.current) return;
      setPhase("compositing");
      await api.compositeSession(sessionId);
      navigate("/review");
    } catch (err) {
      if (cancelledRef.current) return;
      setErrorMessage(err instanceof ApiError ? err.message : "Gagal mengambil/mengirim foto.");
      setPhase("error");
    }
  }

  useEffect(() => {
    if (!cameraDeviceId || source !== "webcam") return;
    cancelledRef.current = false;

    async function connect() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { deviceId: { exact: cameraDeviceId! } },
        });
        if (cancelledRef.current) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }

        // Cegah loop capture jalan dobel (mis. React StrictMode double-invoke effect di dev).
        if (!startedRef.current) {
          startedRef.current = true;
          runCaptureLoop();
        }
      } catch {
        if (!cancelledRef.current) {
          setErrorMessage("Nggak bisa akses kamera yang tadi dipilih. Balik ke halaman sebelumnya dan coba lagi.");
          setPhase("error");
        }
      }
    }

    connect();

    return () => {
      cancelledRef.current = true;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cameraDeviceId]);

  function handleRetry() {
    setErrorMessage("");
    startedRef.current = false;
    cancelledRef.current = false;
    runCaptureLoop();
  }

  if (!template || !source || !sessionId || source !== "webcam" || !cameraDeviceId || !countdownDuration) {
    return null;
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <span className={styles.eyebrow}>
          Slot {Math.min(slotFilled + (phase === "counting" || phase === "capturing" ? 1 : 0), slotTotal)} dari {slotTotal}
        </span>
        <h1 className={styles.title}>{template.name}</h1>
      </header>

      <div
        className={styles.previewFrame}
        style={{
          aspectRatio: template.slot_layout[0]
            ? `${template.slot_layout[0].width} / ${template.slot_layout[0].height}`
            : "4 / 3",
        }}
      >
        <BorderMask borderStyleKey={borderStyleKey}>
          <video ref={videoRef} className={styles.video} autoPlay playsInline muted />
        </BorderMask>

        {phase === "connecting" && <CountdownOverlay display="Menyiapkan kamera..." variant="message" />}
        {phase === "counting" && <CountdownOverlay display={display} variant="number" />}
        {phase === "capturing" && <CountdownOverlay display={display} variant="flash" />}
        {phase === "between-slots" && <CountdownOverlay display={display} variant="message" />}
        {phase === "compositing" && <CountdownOverlay display="Menyusun photostrip..." variant="message" />}
      </div>

      {phase === "error" && (
        <div className={styles.errorBox}>
          <p>{errorMessage}</p>
          <div className={styles.errorActions}>
            <button type="button" className={styles.retryButton} onClick={handleRetry}>
              Coba lagi
            </button>
            <button type="button" className={styles.backButton} onClick={() => navigate("/preview")}>
              Kembali ke preview
            </button>
          </div>
        </div>
      )}
    </div>
  );
}