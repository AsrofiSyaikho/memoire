// [ADMIN] /admin/settings — dua pengaturan saja (keputusan final PRD):
// - Caption WhatsApp (dipakai pengiriman berikutnya, tanpa restart backend)
// - Masa Simpan Sesi (hari; dipakai cron pembersihan file)
import { useEffect, useState } from "react";
import { api, ApiError } from "../../api/client";
import styles from "./AdminSettingsPage.module.css";

export default function AdminSettingsPage() {
  const [caption, setCaption] = useState("");
  const [retentionDays, setRetentionDays] = useState(14);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    void (async () => {
      try {
        const settings = await api.getAdminSettings();
        setCaption(settings.wa_caption);
        setRetentionDays(settings.session_retention_days);
      } catch (err) {
        setError(err instanceof ApiError ? err.message : "Gagal memuat pengaturan.");
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await api.updateAdminSettings({
        wa_caption: caption,
        session_retention_days: retentionDays,
      });
      setNotice("Pengaturan tersimpan.");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal menyimpan pengaturan.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <section>
        <h1 className={styles.title}>Pengaturan</h1>
        <p className={styles.stateText}>Memuat pengaturan…</p>
      </section>
    );
  }

  return (
    <section>
      <h1 className={styles.title}>Pengaturan</h1>
      <p className={styles.subtitle}>Dua pengaturan saja — caption kirim WA dan masa simpan file foto.</p>

      <form className={styles.card} onSubmit={(e) => void handleSave(e)}>
        <label className={styles.label}>
          Caption WhatsApp
          <textarea
            className={styles.textarea}
            value={caption}
            rows={4}
            maxLength={500}
            onChange={(e) => setCaption(e.target.value)}
          />
          <span className={styles.hint}>
            Dipakai pada pengiriman WhatsApp berikutnya. Maksimal 500 karakter.
          </span>
        </label>

        <label className={styles.label}>
          Masa Simpan Sesi (hari)
          <input
            className={styles.input}
            type="number"
            min={1}
            max={3650}
            value={retentionDays}
            onChange={(e) => setRetentionDays(Number(e.target.value))}
          />
          <span className={styles.hint}>
            File foto (raw, lokal, final) dihapus otomatis oleh cron harian setelah lewat dari
            nilai ini. Data sesi tetap tersimpan sebagai riwayat. Default 14 hari.
          </span>
        </label>

        {error && <p className={styles.error}>{error}</p>}
        {notice && <p className={styles.notice}>{notice}</p>}

        <button type="submit" className={styles.saveButton} disabled={saving}>
          {saving ? "Menyimpan…" : "Simpan"}
        </button>
      </form>
    </section>
  );
}
