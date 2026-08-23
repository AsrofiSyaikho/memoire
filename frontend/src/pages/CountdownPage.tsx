// Modul F5 — CountdownPage
// Jalur Kamera SAJA. Loop per slot: countdown -> capture frame ke canvas -> POST /capture/webcam
// Signature moment sesuai UI_DESIGN_AND_TEMPLATES.md ("animasi confetti saat capture
// berhasil"): flash putih singkat + ledakan confetti tiap kali satu slot terisi.
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, ApiError } from "../api/client";
import { useSession } from "../context/SessionContext";
import CountdownOverlay from "../components/CountdownOverlay";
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
  const { template, source, sessionId, cameraDeviceId, countdownDuration } = useSession();

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const cancelledRef = useRef(false);
  const startedRef = useRef(false);

  const [phase, setPhase] = useState<Phase>("connecting");
  const [display, setDisplay] = useState<string | number>("");
  const [slotFilled, setSlotFilled] = useState(0);
  const [slotTotal, setSlotTotal] = useState(template?.slot_count ?? 0);
  const [errorMessage, setErrorMessage] = useState("");

  // Confetti burst — id tiap capture supaya animasi bisa di-remount ulang.
  const [burstId, setBurstId] = useState<number | null>(null);

  // Guard: halaman ini cuma valid untuk jalur Kamera dengan device & durasi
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
      const progress = await api.getSessionProgress(sessionId);
      let filled = progress.slot_filled;
      const total = progress.slot_total;
      setSlotFilled(filled);
      setSlotTotal(total);

      while (filled < total) {
        if (cancelledRef.current) return;

        setPhase("counting");
        for (let s = countdownDuration; s >= 1; s--) {
          if (cancelledRef.current) return;
          setDisplay(s);
          await sleep(1000);
        }
        if (cancelledRef.current) return;

        setPhase("capturing");
        setDisplay("📸");
        const base64 = captureFrameAsBase64(videoRef.current);
        await api.captureWebcamFrame(sessionId, base64);
        filled += 1;
        setSlotFilled(filled);

        // Signature moment: confetti meledak tiap capture sukses.
        if (!cancelledRef.current) {
          const id = Date.now();
          setBurstId(id);
          window.setTimeout(() => {
            setBurstId((current) => (current === id ? null : current));
          }, 1100);
        }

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

        <div className={styles.slotProgress} aria-label={`${slotFilled} dari ${slotTotal} foto terisi`}>
          {Array.from({ length: slotTotal }, (_, i) => (
            <span key={i} className={`${styles.slotChip} ${i < slotFilled ? styles.slotChipFilled : ""}`}>
              {i < slotFilled ? "✓" : i + 1}
            </span>
          ))}
        </div>
      </header>

      <div
        className={styles.previewFrame}
        style={{
          aspectRatio: template.slot_layout[0]
            ? `${template.slot_layout[0].width} / ${template.slot_layout[0].height}`
            : "4 / 3",
        }}
      >
        <video ref={videoRef} className={styles.video} autoPlay playsInline muted />

        {phase === "connecting" && <CountdownOverlay display="Menyiapkan kamera..." variant="message" />}
        {phase === "counting" && <CountdownOverlay display={display} variant="number" />}
        {phase === "capturing" && (
          <>
            {/* Flash putih singkat saat shutter */}
            <div key={`flash-${display}`} className={styles.flash} aria-hidden="true" />
            <CountdownOverlay display={display} variant="flash" />
          </>
        )}
        {phase === "between-slots" && <CountdownOverlay display={display} variant="message" />}
        {phase === "compositing" && <CountdownOverlay display="Menyusun photostrip..." variant="message" />}

        {burstId !== null && <ConfettiBurst key={burstId} />}
      </div>

      {phase === "error" && (
        <div className={styles.errorBox}>
          <span className={styles.errorIcon} aria-hidden="true">
            😥
          </span>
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

/** Ledakan confetti CSS murni — 12 potongan kertas warna tema melesat dari
 *  tengah frame lalu memudar. Key={burstId} menjamin animasi jalan ulang
 *  tiap capture. Tidak menghalangi interaksi (pointer-events: none). */
const CONFETTI_PIECES = [
  { dx: "-90px", dy: "-130px", rot: "160deg", color: "var(--color-pink-pop)" },
  { dx: "70px", dy: "-150px", rot: "-200deg", color: "var(--color-sun-yellow)" },
  { dx: "140px", dy: "-60px", rot: "240deg", color: "var(--color-teal-bright)" },
  { dx: "160px", dy: "70px", rot: "-160deg", color: "var(--color-bold-purple)" },
  { dx: "80px", dy: "150px", rot: "210deg", color: "var(--color-pink-pop)" },
  { dx: "-70px", dy: "155px", rot: "-220deg", color: "var(--color-sun-yellow)" },
  { dx: "-150px", dy: "65px", rot: "190deg", color: "var(--color-teal-bright)" },
  { dx: "-160px", dy: "-70px", rot: "-180deg", color: "var(--color-bold-purple)" },
  { dx: "-30px", dy: "-170px", rot: "150deg", color: "var(--color-teal-bright)" },
  { dx: "35px", dy: "165px", rot: "-150deg", color: "var(--color-pink-pop)" },
  { dx: "-125px", dy: "-20px", rot: "230deg", color: "var(--color-sun-yellow)" },
  { dx: "120px", dy: "25px", rot: "-240deg", color: "var(--color-bold-purple)" },
];

function ConfettiBurst() {
  return (
    <div className={styles.confettiBurst} aria-hidden="true">
      {CONFETTI_PIECES.map((piece, i) => (
        <span
          key={i}
          className={styles.confettiPiece}
          style={
            {
              "--dx": piece.dx,
              "--dy": piece.dy,
              "--rot": piece.rot,
              background: piece.color,
              animationDelay: `${(i % 4) * 40}ms`,
            } as React.CSSProperties
          }
        />
      ))}
    </div>
  );
}
