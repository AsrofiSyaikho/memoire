// [ADMIN] /admin/sessions — riwayat sesi, READ-ONLY:
// - Admin TIDAK bisa mengirim ulang WhatsApp, mengubah, atau menghapus sesi.
// - Satu-satunya aksi: "Unduh" file final (disabled + keterangan kalau file
//   sudah dibersihkan Scheduler — keterangan "Foto sudah dihapus").
// - Klik id (#) untuk membuka detail sesi: public_id (token), waktu, template,
//   sumber, jumlah foto vs slot, status, WhatsApp, dan status file.
import { Fragment, useCallback, useEffect, useState, type ReactNode } from "react";
import { api, ApiError } from "../../api/client";
import type { AdminSessionRow } from "../../api/types";
import styles from "./AdminSessionsPage.module.css";

// Ukuran halaman riwayat sesi — harus sama dengan default di routes/admin.ts
// supaya tombol "Muat berikutnya" memakai offset yang benar (NFR-05).
const PAGE_SIZE = 25;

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
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [copiedId, setCopiedId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const page = await api.getAdminSessions({ limit: PAGE_SIZE, offset: 0 });
      setSessions(page.sessions);
      setTotal(page.total);
      setExpandedId(null);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal memuat riwayat sesi.");
    } finally {
      setLoading(false);
    }
  }, []);

  // Halaman berikutnya: offset = jumlah baris yang sudah dimuat (offset-
  // based pagination, bukan nomor halaman — aman walau ada sesi baru masuk).
  const loadMore = useCallback(async () => {
    if (loadingMore || sessions.length >= total) return;
    setLoadingMore(true);
    setError("");
    try {
      const page = await api.getAdminSessions({
        limit: PAGE_SIZE,
        offset: sessions.length,
      });
      setSessions((prev) => [...prev, ...page.sessions]);
      setTotal(page.total);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Gagal memuat sesi berikutnya.");
    } finally {
      setLoadingMore(false);
    }
  }, [loadingMore, sessions.length, total]);

  useEffect(() => {
    void load();
  }, [load]);

  function downloadUrl(id: number): string {
    return api.getAdminSessionDownloadUrl(id);
  }

  async function copyToken(session: AdminSessionRow) {
    if (!session.public_id) return;
    try {
      await navigator.clipboard.writeText(session.public_id);
      setCopiedId(session.id);
      window.setTimeout(() => {
        setCopiedId((current) => (current === session.id ? null : current));
      }, 1500);
    } catch {
      // Clipboard bisa diblokir browser (butuh https / izin) — token tetap
      // terbaca di layar, jadi tidak perlu perlakuan khusus.
    }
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
              {sessions.map((s) => {
                const expanded = expandedId === s.id;
                return (
                  <Fragment key={s.id}>
                    <tr>
                      <td>
                        <button
                          type="button"
                          className={styles.idButton}
                          aria-expanded={expanded}
                          onClick={() => setExpandedId(expanded ? null : s.id)}
                          title="Lihat detail sesi"
                        >
                          <span className={styles.chevron} aria-hidden="true">
                            {expanded ? "▾" : "▸"}
                          </span>
                          {s.id}
                        </button>
                      </td>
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

                    {expanded && (
                      <tr className={styles.detailRow}>
                        <td colSpan={8}>
                          <div className={styles.detailGrid}>
                            <DetailItem label="ID sesi" value={`#${s.id}`} />
                            <DetailItem
                              label="Token sesi"
                              value={
                                s.public_id ? (
                                  <span className={styles.tokenWrap}>
                                    <code className={styles.token}>{s.public_id}</code>
                                    <button
                                      type="button"
                                      className={styles.copyButton}
                                      onClick={() => void copyToken(s)}
                                    >
                                      {copiedId === s.id ? "Tersalin" : "Salin"}
                                    </button>
                                  </span>
                                ) : (
                                  "—"
                                )
                              }
                            />
                            <DetailItem label="Dibuat" value={formatDate(s.created_at)} />
                            <DetailItem
                              label="Template"
                              value={
                                <>
                                  {s.template_name ?? `#${s.template_id}`}
                                  {s.template_slug ? ` · ${s.template_slug}` : ""} (id{" "}
                                  {s.template_id})
                                </>
                              }
                            />
                            <DetailItem
                              label="Sumber"
                              value={SOURCE_LABEL[s.source] ?? s.source}
                            />
                            <DetailItem
                              label="Foto terisi"
                              value={
                                s.template_slot_count
                                  ? `${s.photo_count} / ${s.template_slot_count} slot`
                                  : String(s.photo_count)
                              }
                            />
                            <DetailItem label="Status" value={s.status} />
                            <DetailItem
                              label="WhatsApp terkirim"
                              value={s.wa_sent_at ? formatDate(s.wa_sent_at) : "—"}
                            />
                            <DetailItem
                              label="File hasil"
                              value={
                                s.files_deleted_at
                                  ? `Dihapus ${formatDate(s.files_deleted_at)}`
                                  : s.has_final_file
                                    ? "Tersedia"
                                    : "Tidak ada"
                              }
                            />
                            {s.wa_message_id && (
                              <DetailItem label="ID pesan WhatsApp" value={s.wa_message_id} />
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {!loading && sessions.length > 0 && (
        <div className={styles.pager}>
          <span className={styles.pageInfo}>
            Menampilkan {sessions.length} dari {total} sesi
          </span>
          {sessions.length < total && (
            <button
              type="button"
              className={styles.loadMoreButton}
              disabled={loadingMore}
              onClick={() => void loadMore()}
            >
              {loadingMore ? "Memuat…" : `Muat ${PAGE_SIZE} sesi berikutnya`}
            </button>
          )}
        </div>
      )}
    </section>
  );
}

function DetailItem({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className={styles.detailItem}>
      <span className={styles.detailLabel}>{label}</span>
      <span className={styles.detailValue}>{value}</span>
    </div>
  );
}
