// Modul F2 — TemplateSelectPage
// Fetch GET /templates, user pilih 1, simpan ke SessionContext.
// [Modul F9] Klik "Lanjut" sekarang navigate ke /customize (bukan langsung
// buka SourceSelectModal seperti sebelumnya) — user pilih border style +
// stiker/emoji dulu di sana sebelum lanjut pilih sumber. Lihat compact.md &
// checkpoint.md "Frontend Plan (F9)".
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, ApiError } from "../api/client";
import type { Template } from "../api/types";
import { useSession } from "../context/SessionContext";
import TemplateCard from "../components/TemplateCard";
import styles from "./TemplateSelectPage.module.css";

export default function TemplateSelectPage() {
  const navigate = useNavigate();
  const { template: selectedTemplate, setTemplate } = useSession();

  const [templates, setTemplates] = useState<Template[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [errorMessage, setErrorMessage] = useState<string>("");
  // Preserve pilihan lama kalau user balik ke halaman ini (mis. dari /customize).
  const [selectedId, setSelectedId] = useState<number | null>(selectedTemplate?.id ?? null);

  useEffect(() => {
    let cancelled = false;

    async function loadTemplates() {
      setStatus("loading");
      try {
        const data = await api.getTemplates();
        if (cancelled) return;
        setTemplates(data);
        setStatus("ready");
      } catch (err) {
        if (cancelled) return;
        setErrorMessage(err instanceof ApiError ? err.message : "Gagal memuat template.");
        setStatus("error");
      }
    }

    loadTemplates();
    return () => {
      cancelled = true;
    };
  }, []);

  function handleContinue() {
    const chosen = templates.find((t) => t.id === selectedId);
    if (!chosen) return;
    setTemplate(chosen);
    navigate("/customize");
  }

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <span className={styles.eyebrow}>Langkah 1 dari 4</span>
        <h1 className={styles.title}>Pilih template photostrip-mu</h1>
        <p className={styles.subtitle}>Setiap template punya jumlah foto & susunan layout yang beda.</p>
      </header>

      {status === "loading" && <p className={styles.stateText}>Memuat template...</p>}

      {status === "error" && (
        <div className={styles.stateText}>
          <p>{errorMessage}</p>
          <button type="button" className={styles.retryButton} onClick={() => window.location.reload()}>
            Coba lagi
          </button>
        </div>
      )}

      {status === "ready" && (
        <div className={styles.grid}>
          {templates.map((t) => (
            <TemplateCard key={t.id} template={t} selected={t.id === selectedId} onSelect={() => setSelectedId(t.id)} />
          ))}
        </div>
      )}
    <div className={styles.ctaBar}>
      <button type="button" className={styles.backButton} onClick={() => navigate("/")}>
        Kembali
      </button>
      <button type="button" className={styles.cta} disabled={selectedId === null} onClick={handleContinue}>
        Lanjut
      </button>
    </div>
    </div>
  );
}