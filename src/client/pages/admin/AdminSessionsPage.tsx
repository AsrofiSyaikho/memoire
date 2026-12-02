// [ADMIN] /admin/sessions — riwayat sesi, READ-ONLY:
// - Admin TIDAK bisa mengirim ulang WhatsApp, mengubah, atau menghapus sesi.
// - Satu-satunya aksi: "Unduh" file final (disabled + keterangan kalau file
//   sudah dibersihkan Scheduler — keterangan "Foto sudah dihapus").
import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "../../api/client";
import type { AdminSessionRow } from "../../api/types";
import styles from "./AdminSessionsPage.module.css";

const SOURCE_LABEL: Record<string, string> = {
  webcam: "Kamera",
  dslr: "Kamera (DSLR)",
  upload: "Galeri",
};

function formatDate(sqlite: string): string {
  // SQLite datetime('now') = UTC "YYYY-MM-DD HH:MM:SS" → tampil lokal.
  const iso = sqlite.includes("T") ? sqlite : sqlite.replace(" ", "T") + "Z";
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? sqlite : date.toLocaleString();
}

export default function AdminSessionsPage() {
  const [sessions, setSessions] = useState<AdminSessionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setSessions(await api.getAdminSessions());
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal memuat riwayat sesi.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function downloadUrl(id: number): string {
    return api.getAdminSessionDownloadUrl(id);
  }

  return (
    <section>
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>Riwayat Sesi</h1>
          <p className={styles.subtitle}>
            Read-only — sesi tidak dapat diubah atau dihapus dari panel admin.
          </p>
        </div>
        <button type="button" className={styles.refreshButton} onClick={() => void load()}>
          ↻ Muat ulang
        </button>
      </header>

      {error && <p className={styles.error}>{error}</p>}

      {loading ? (
        <p className={styles.stateText}>Memuat riwayat…</p>
      ) : sessions.length === 0 ? (
        <p className={styles.stateText}>Belum ada sesi.</p>
      ) : (
        <div className={styles.tableWrap}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>#</th>
                <th>Tanggal</th>
                <th>Template</th>
                <th>Sumber</th>
                <th>Foto</th>
                <th>Status</th>
                <th>WhatsApp</th>
                <th>Hasil</th>
              </tr>
            </thead>
            <tbody>
              {sessions.map((s) => (
                <tr key={s.id}>
                  <td>{s.id}</td>
                  <td>{formatDate(s.created_at)}</td>
                  <td>{s.template_name ?? `#${s.template_id}`}</td>
                  <td>{SOURCE_LABEL[s.source] ?? s.source}</td>
                  <td>{s.photo_count}</td>
                  <td>{s.status}</td>
                  <td>
                    {s.wa_sent_at ? (
                      <span className={styles.waOk} title={s.wa_sent_at}>
                        Terkirim
                      </span>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td>
                    {s.files_deleted_at || !s.has_final_file ? (
                      <span className={styles.deleted}>Foto sudah dihapus</span>
                    ) : (
                      <a
                        className={styles.downloadLink}
                        href={downloadUrl(s.id)}
                        download={`photostrip-session-${s.id}.jpg`}
                      >
                        Unduh
                      </a>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
