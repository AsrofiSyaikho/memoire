// [ADMIN] /admin/templates — kelola template:
// - daftar SEMUA template (aktif + nonaktif) dengan filter layout
// - tambah/ubah template lewat POPUP MODAL: nama/slug/layout/slot + unggah
//   PNG frame + tabel koordinat slot (x, y, lebar, tinggi per slot) — editor
//   minimal berbasis form angka, bukan visual editor (keputusan final PRD)
// - toggle nonaktif/aktif (soft delete, konfirmasi dulu)
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, ApiError } from "../../api/client";
import type { AdminTemplate, SlotLayoutInput } from "../../api/types";
import styles from "./AdminTemplatesPage.module.css";

const LAYOUT_FILTERS = [
  { key: "all", label: "Semua" },
  { key: "1x3", label: "1×3", match: (t: AdminTemplate) => t.slot_count === 3 },
  { key: "1x4", label: "1×4", match: (t: AdminTemplate) => t.slot_count === 4 && t.layout_type === "vertical" },
  { key: "2x2", label: "2×2", match: (t: AdminTemplate) => t.slot_count === 4 && t.layout_type === "grid" },
] as const;

/** Kapitalisasi huruf pertama — untuk tampilan nilai DB ("vertical" -> "Vertical"). */
function capitalize(raw: string): string {
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

const EMPTY_FORM = {
  name: "",
  slug: "",
  slot_count: 1,
  layout_type: "vertical",
  slot_layout: [{ x: 0, y: 0, width: 100, height: 100, rotation: 0 }] as SlotLayoutInput[],
};

const SLOT_FIELDS = ["x", "y", "width", "height", "rotation"] as const;
type SlotField = (typeof SLOT_FIELDS)[number];

const SLOT_FIELD_LABEL: Record<SlotField, string> = {
  x: "X",
  y: "Y",
  width: "Width",
  height: "Height",
  rotation: "R",
};

const PREVIEW_DEBOUNCE_MS = 500;

export default function AdminTemplatesPage() {
  const [templates, setTemplates] = useState<AdminTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [filter, setFilter] = useState<(typeof LAYOUT_FILTERS)[number]["key"]>("all");

  // State modal tambah/ubah: null = tertutup.
  const [editingId, setEditingId] = useState<number | "new" | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [frameFile, setFrameFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");

  // Live preview frame + overlay slot. previewUrl = object URL (file baru)
  // atau URL aset (mode Ubah, frame lama). Refs menyimpan "frame existing"
  // supaya preview bisa dikembalikan ke frame lama saat file baru di-clear.
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewDims, setPreviewDims] = useState<{ w: number; h: number } | null>(null);
  const [previewFromFile, setPreviewFromFile] = useState(false);
  const existingUrlRef = useRef<string | null>(null);
  const existingDimsRef = useRef<{ w: number; h: number } | null>(null);

  // Ukuran wrap preview (diukur ResizeObserver) -> box frame di-fit contain
  // dengan rasio PERSIS sama gambar. Overlay slot dihitung terhadap box ini,
  // jadi posisi selalu akurat untuk gambar rasio ekstrem (mis. strip 1:3).
  const previewWrapRef = useRef<HTMLDivElement | null>(null);
  const [wrapSize, setWrapSize] = useState({ w: 0, h: 0 });

  // Draft isian slot: teks mentah per input (boleh kosong/negatif sementara)
  // + slot ter-commit yang menggerakkan preview setelah debounce 0.5s.
  // Drafts juga disimpan di ref supaya commitDeferred selalu membaca nilai
  // terakhir (menghindari stale closure pada callback debounce).
  const toDrafts = (slots: SlotLayoutInput[]) =>
    slots.map((s) => [String(s.x), String(s.y), String(s.width), String(s.height), String(s.rotation ?? 0)]);
  const [slotDrafts, setSlotDrafts] = useState<string[][]>(() => toDrafts(form.slot_layout));
  const slotDraftsRef = useRef<string[][]>(slotDrafts);
  const [committedSlots, setCommittedSlots] = useState<SlotLayoutInput[]>(form.slot_layout);
  const formRef = useRef(form);
  formRef.current = form;
  // Nilai slot terkini (sinkron tanpa menunggu re-render) — sumber kebenaran
  // untuk mulai drag & commit debounce.
  const slotValuesRef = useRef<SlotLayoutInput[]>(form.slot_layout);
  const frameBoxRef = useRef<HTMLDivElement | null>(null);
  const debounceRef = useRef<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    try {
      setTemplates(await api.getAdminTemplates());
    } catch (err) {
      setLoadError(err instanceof ApiError ? err.message : "Gagal memuat template.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const rule = LAYOUT_FILTERS.find((f) => f.key === filter);
    if (!rule || !("match" in rule)) return templates;
    return templates.filter(rule.match);
  }, [templates, filter]);

  // Bersihkan timer debounce saat unmount.
  useEffect(() => {
    return () => {
      if (debounceRef.current !== null) window.clearTimeout(debounceRef.current);
    };
  }, []);

  // Ukur wrap preview setiap kali ukurannya berubah (modal dibuka, resize).
  useEffect(() => {
    if (editingId === null) return;
    const el = previewWrapRef.current;
    if (!el) return;
    const update = () => setWrapSize({ w: el.clientWidth, h: el.clientHeight });
    update();
    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(update);
      observer.observe(el);
      return () => observer.disconnect();
    }
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [editingId]);

  // Dimensi box frame hasil contain-fit (rasio dipertahankan persis).
  const fittedBox = useMemo(() => {
    if (!previewDims || wrapSize.w < 1 || wrapSize.h < 1) return null;
    const scale = Math.min(wrapSize.w / previewDims.w, wrapSize.h / previewDims.h);
    return {
      w: Math.max(1, Math.floor(previewDims.w * scale)),
      h: Math.max(1, Math.floor(previewDims.h * scale)),
    };
  }, [previewDims, wrapSize]);

  // Sinkronkan draft & commit ketika modal dibuka untuk template lain.
  useEffect(() => {
    if (editingId === null) return;
    const drafts = toDrafts(formRef.current.slot_layout);
    slotDraftsRef.current = drafts;
    slotValuesRef.current = formRef.current.slot_layout;
    setSlotDrafts(drafts);
    setCommittedSlots(formRef.current.slot_layout);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editingId]);

  // Saat modal terbuka: Esc menutup + lock scroll body.
  useEffect(() => {
    if (editingId === null) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") closeModal();
    }
    window.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [editingId]);

  function revokeFilePreview() {
    if (previewFromFile && previewUrl) URL.revokeObjectURL(previewUrl);
  }

  function openCreate() {
    revokeFilePreview();
    setEditingId("new");
    setForm(EMPTY_FORM);
    setFrameFile(null);
    setFormError("");
    existingUrlRef.current = null;
    existingDimsRef.current = null;
    setPreviewUrl(null);
    setPreviewDims(null);
    setPreviewFromFile(false);
  }

  function openEdit(t: AdminTemplate) {
    revokeFilePreview();
    setEditingId(t.id);
    setForm({
      name: t.name,
      slug: t.slug,
      slot_count: t.slot_count,
      layout_type: t.layout_type,
      slot_layout: t.slot_layout.map((s) => ({ ...s })),
    });
    setFrameFile(null);
    setFormError("");
    existingUrlRef.current = t.frame_asset_path ? api.getAssetUrl(t.frame_asset_path) : null;
    existingDimsRef.current = { w: t.canvas_width, h: t.canvas_height };
    if (existingUrlRef.current) {
      setPreviewUrl(existingUrlRef.current);
      setPreviewDims(existingDimsRef.current);
    } else {
      setPreviewUrl(null);
      setPreviewDims(null);
    }
    setPreviewFromFile(false);
  }

  function closeModal() {
    if (saving) return; // jangan tutup di tengah penyimpanan
    revokeFilePreview();
    setEditingId(null);
  }

  /** Pilih/ganti frame PNG: buat object URL + baca dimensi asli via Image()
   *  untuk live preview (sebelum backend mengukur ulang via sharp). */
  function handleFrameFileChange(file: File | null) {
    revokeFilePreview();
    setFrameFile(file);

    if (!file) {
      // Clear file -> kembali ke preview frame existing (mode Ubah).
      setPreviewFromFile(false);
      if (existingUrlRef.current && existingDimsRef.current) {
        setPreviewUrl(existingUrlRef.current);
        setPreviewDims(existingDimsRef.current);
      } else {
        setPreviewUrl(null);
        setPreviewDims(null);
      }
      return;
    }

    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      setPreviewUrl(url);
      setPreviewDims({ w: img.naturalWidth, h: img.naturalHeight });
      setPreviewFromFile(true);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setPreviewUrl(null);
      setPreviewDims(null);
      setPreviewFromFile(false);
      setFormError("File PNG tidak bisa dibaca browser — cek file dan coba lagi.");
    };
    img.src = url;
  }

  function setSlotCount(next: number) {
    const count = Math.max(1, Math.min(10, next)); // LOV 1–10
    setForm((prev) => {
      const slots = [...prev.slot_layout];
      while (slots.length < count) slots.push({ x: 0, y: 0, width: 100, height: 100, rotation: 0 });
      const sliced = slots.slice(0, count);
      slotValuesRef.current = sliced;
      return { ...prev, slot_count: count, slot_layout: sliced };
    });
    const drafts = [...slotDraftsRef.current];
    while (drafts.length < count) drafts.push(["0", "0", "100", "100", "0"]);
    slotDraftsRef.current = drafts.slice(0, count);
    setSlotDrafts(slotDraftsRef.current);
    setCommittedSlots((prev) => prev.slice(0, count));
  }

  /** Ketik = simpan draft mentah (boleh kosong). Commit ke form+preview
   *  di-debounce 500ms setelah ketikan terakhir. */
  function updateSlot(index: number, fieldIndex: number, raw: string) {
    const next = slotDraftsRef.current.map((d, i) =>
      i === index ? d.map((v, j) => (j === fieldIndex ? raw : v)) : d
    );
    slotDraftsRef.current = next;
    setSlotDrafts(next);
    if (debounceRef.current !== null) window.clearTimeout(debounceRef.current);
    debounceRef.current = window.setTimeout(() => {
      commitDrafts();
    }, PREVIEW_DEBOUNCE_MS);
  }

  /** Commit nilai draft terakhir ke form + preview. Nilai kosong/tidak valid
   *  -> kembalikan ke nilai terakhir yang valid (TIDAK dipaksa 0). */
  function commitDrafts() {
    if (debounceRef.current !== null) {
      window.clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
    const drafts = slotDraftsRef.current;
    const nextSlots = formRef.current.slot_layout.map((slot, i) => {
      const draft = drafts[i];
      if (!draft) return slot;
      const next = { ...slot };
      SLOT_FIELDS.forEach((field, j) => {
        const parsed = Number(draft[j]);
        if (draft[j] !== "" && draft[j] !== "-" && Number.isFinite(parsed)) {
          next[field] = field === "rotation" ? parsed : Math.max(0, parsed);
        }
      });
      return next;
    });
    const normalized = toDrafts(nextSlots);
    slotDraftsRef.current = normalized;
    slotValuesRef.current = nextSlots;
    setForm((prev) => ({ ...prev, slot_layout: nextSlots }));
    setCommittedSlots(nextSlots);
    setSlotDrafts(normalized);
  }

  /** Terapkan nilai slot baru (hasil drag) ke form + preview + input,
   *  langsung tanpa debounce supaya terasa instan. */
  function applySlotValues(index: number, next: SlotLayoutInput) {
    const slots = slotValuesRef.current.map((s, i) => (i === index ? next : s));
    slotValuesRef.current = slots;
    const drafts = toDrafts(slots);
    slotDraftsRef.current = drafts;
    setForm((prev) => ({ ...prev, slot_layout: slots }));
    setCommittedSlots(slots);
    setSlotDrafts(drafts);
  }

  /** Drag di live preview: mode "move" = geser posisi (x,y), mode "resize" =
   *  tarik handle pojok kanan-bawah (width,height). Delta mouse dipetakan ke
   *  px canvas via skala box preview; hasil selalu di-clamp ke dalam canvas. */
  function beginSlotDrag(
    event: React.MouseEvent,
    index: number,
    mode: "move" | "resize"
  ) {
    event.preventDefault();
    event.stopPropagation();
    const dims = previewDims;
    const boxEl = frameBoxRef.current;
    if (!dims || !boxEl || dims.w < 1 || dims.h < 1) return;
    const canvasW = dims.w;
    const canvasH = dims.h;

    if (debounceRef.current !== null) {
      window.clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
    commitDrafts(); // masukkan ketikan yang belum ter-commit sebelum mulai drag

    const boxRect = boxEl.getBoundingClientRect();
    const scaleX = dims.w / boxRect.width;
    const scaleY = dims.h / boxRect.height;
    const startClientX = event.clientX;
    const startClientY = event.clientY;
    const orig = slotValuesRef.current[index];
    if (!orig) return;

    function onMove(ev: MouseEvent) {
      const dx = (ev.clientX - startClientX) * scaleX;
      const dy = (ev.clientY - startClientY) * scaleY;
      const round = (v: number) => Math.round(v);
      let next: SlotLayoutInput;
      if (mode === "move") {
        next = {
          ...orig,
          x: round(Math.min(Math.max(orig.x + dx, 0), canvasW - orig.width)),
          y: round(Math.min(Math.max(orig.y + dy, 0), canvasH - orig.height)),
        };
      } else {
        next = {
          ...orig,
          width: round(Math.min(Math.max(orig.width + dx, 1), canvasW - orig.x)),
          height: round(Math.min(Math.max(orig.height + dy, 1), canvasH - orig.y)),
        };
      }
      applySlotValues(index, next);
    }

    function onUp() {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
      document.body.style.userSelect = "";
      document.body.style.cursor = "";
    }

    document.body.style.userSelect = "none";
    document.body.style.cursor = mode === "move" ? "move" : "nwse-resize";
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
  }

  async function handleSave(event: React.FormEvent) {
    event.preventDefault();
    if (!frameFile && editingId === "new") {
      setFormError("Frame PNG wajib diunggah untuk template baru.");
      return;
    }
    setSaving(true);
    setFormError("");
    try {
      const payload = {
        name: form.name,
        slug: form.slug,
        slot_count: form.slot_count,
        layout_type: form.layout_type,
        slot_layout: form.slot_layout,
        file: frameFile ?? undefined,
      };
      if (editingId === "new") {
        await api.createAdminTemplate({ ...payload, file: frameFile! });
        setNotice("Template baru tersimpan dengan status aktif.");
      } else if (typeof editingId === "number") {
        await api.updateAdminTemplate(editingId, payload);
        setNotice("Template diperbarui.");
      }
      setEditingId(null);
      await load();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : "Gagal menyimpan template.");
    } finally {
      setSaving(false);
    }
  }

  async function toggleStatus(t: AdminTemplate) {
    const verb = t.is_active ? "menonaktifkan" : "mengaktifkan";
    if (!window.confirm(`Yakin ${verb} template "${t.name}"?`)) return;
    try {
      await api.setAdminTemplateStatus(t.id, !t.is_active);
      setNotice(t.is_active ? "Template dinonaktifkan." : "Template diaktifkan.");
      await load();
    } catch (err) {
      setNotice(err instanceof ApiError ? err.message : "Gagal mengubah status template.");
    }
  }

  return (
    <section>
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>Kelola Template</h1>
          <p className={styles.subtitle}>
            Template nonaktif tidak muncul di layar pemilihan pengguna; riwayat sesi lama tetap aman.
          </p>
        </div>
        <button type="button" className={styles.addButton} onClick={openCreate}>
          + Tambah Template
        </button>
      </header>

      <div className={styles.filters}>
        {LAYOUT_FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            className={`${styles.filterChip} ${filter === f.key ? styles.filterChipActive : ""}`}
            onClick={() => setFilter(f.key)}
          >
            {f.label}
          </button>
        ))}
      </div>

      {notice && <p className={styles.notice}>{notice}</p>}
      {loadError && <p className={styles.error}>{loadError}</p>}

      {loading ? (
        <p className={styles.stateText}>Memuat template…</p>
      ) : filtered.length === 0 ? (
        <p className={styles.stateText}>Belum ada template pada filter ini.</p>
      ) : (
        <div className={styles.grid}>
          {filtered.map((t) => (
            <article key={t.id} className={`${styles.card} ${t.is_active ? "" : styles.cardInactive}`}>
              <span className={`${styles.badge} ${t.is_active ? styles.badgeActive : styles.badgeInactive}`}>
                {t.is_active ? "Aktif" : "Nonaktif"}
              </span>
              <div className={styles.thumbWrap}>
                {t.frame_asset_path ? (
                  <img
                    className={styles.thumb}
                    src={api.getAssetUrl(t.frame_asset_path)}
                    alt={`Frame ${t.name}`}
                    loading="lazy"
                  />
                ) : (
                  <div className={styles.thumbFallback}>{t.slot_count} slot</div>
                )}
              </div>
              <div className={styles.cardBody}>
                <h2 className={styles.cardTitle}>{t.name}</h2>
                <p className={styles.cardMeta}>
                  {t.slug} · {capitalize(t.layout_type)} · {t.slot_count} slot · canvas {t.canvas_width}×{t.canvas_height}
                </p>
                <div className={styles.cardActions}>
                  <button type="button" className={styles.smallButton} onClick={() => openEdit(t)}>
                    Ubah
                  </button>
                  <button
                    type="button"
                    className={`${styles.smallButton} ${t.is_active ? styles.smallButtonWarn : ""}`}
                    onClick={() => void toggleStatus(t)}
                  >
                    {t.is_active ? "Nonaktifkan" : "Aktifkan"}
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {editingId !== null && (
        <div className={styles.overlay} role="presentation" onMouseDown={closeModal}>
          <form
            className={styles.modal}
            role="dialog"
            aria-modal="true"
            aria-labelledby="tpl-form-title"
            onMouseDown={(e) => e.stopPropagation()}
            onSubmit={(e) => void handleSave(e)}
          >
            <header className={styles.modalHeader}>
              <h2 className={styles.formTitle} id="tpl-form-title">
                {editingId === "new" ? "Tambah Template" : "Ubah Template"}
              </h2>
              <button
                type="button"
                className={styles.closeButton}
                aria-label="Tutup"
                onClick={closeModal}
              >
                ×
              </button>
            </header>

            <div className={styles.modalBody}>
              <div className={styles.formRow}>
                <label className={styles.label}>
                  Nama
                  <input
                    className={styles.input}
                    placeholder="Contoh: Nama Template 1x3"
                    value={form.name}
                    required
                    onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                  />
                </label>
                <label className={styles.label}>
                  Slug
                  <input
                    className={styles.input}
                    value={form.slug}
                    required
                    placeholder="Contoh: slug-template-1x3"
                    onChange={(e) => setForm((p) => ({ ...p, slug: e.target.value }))}
                  />
                </label>
              </div>

              <div className={styles.formRow}>
                <label className={styles.label}>
                  Tipe Layout
                  <select
                    className={styles.input}
                    value={form.layout_type}
                    onChange={(e) => setForm((p) => ({ ...p, layout_type: e.target.value }))}
                  >
                    <option value="vertical">Vertical</option>
                    <option value="grid">Grid</option>
                    <option value="mixed">Mixed</option>
                  </select>
                </label>
                <label className={styles.label}>
                  Jumlah Slot
                  <select
                    className={styles.input}
                    value={form.slot_count}
                    onChange={(e) => setSlotCount(Number(e.target.value))}
                  >
                    {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {/* div, BUKAN label — kalau label, klik teks "Frame PNG" ikut
                  mengaktifkan input file di dalamnya (bug hitbox). Satu-satunya
                  pembuka file explorer = tombol "Pilih File" di bawah. */}
              <div className={styles.label}>
                <span className={styles.labelTitle}>
                  Frame PNG {editingId !== "new" && <em>(Kosongkan jika tidak diganti)</em>}
                </span>
                <div className={styles.fileRow}>
                  {/* Input disembunyikan (sr-only) di DALAM label-tombol — hitbox
                      pembuka file explorer HANYA tombol "Pilih File", bukan satu baris. */}
                  <label className={styles.fileButton}>
                    Pilih File
                    <input
                      className={styles.fileInputHidden}
                      type="file"
                      accept="image/png"
                      onChange={(e) => handleFrameFileChange(e.target.files?.[0] ?? null)}
                    />
                  </label>
                  <span className={styles.fileName} title={frameFile?.name}>
                    {frameFile ? frameFile.name : "Belum ada file dipilih"}
                  </span>
                  {frameFile && (
                    <button
                      type="button"
                      className={styles.fileClear}
                      aria-label="Hapus file terpilih"
                      onClick={() => handleFrameFileChange(null)}
                    >
                      ×
                    </button>
                  )}
                </div>
              </div>

              {/* DESKTOP: koordinat slot (kiri) + live preview (kanan) dalam
                  satu grid 2 kolom; layar sempit menumpuk vertikal. */}
              <div className={styles.editorGrid}>
              <fieldset className={styles.slotFieldset}>
                <legend className={styles.slotLegend}>
                  Koordinat slot (px, relatif kiri-atas canvas) — wajib sesuai lubang transparan PNG
                </legend>
                {slotDrafts.map((draft, i) => (
                  <div key={i} className={styles.slotRow}>
                    <span className={styles.slotIndex}>#{i + 1}</span>
                    {SLOT_FIELDS.map((field, j) => (
                      <label key={field} className={styles.slotField}>
                        {SLOT_FIELD_LABEL[field]}
                        <input
                          className={`${styles.input} ${styles.slotInput}`}
                          type="text"
                          inputMode="numeric"
                          autoComplete="off"
                          value={draft[j] ?? ""}
                          onBlur={commitDrafts}
                          onChange={(e) => updateSlot(i, j, e.target.value)}
                        />
                      </label>
                    ))}
                  </div>
                ))}
              </fieldset>

              {/* Live preview: frame + overlay kotak slot — DESKTOP: tampil di
                  SEBELAH KANAN koordinat (grid 2 kolom); layar sempit: di bawah.
                  Kotak slot interaktif: tarik = geser, handle pojok = resize. */}
              {previewUrl && previewDims && (
              <div className={styles.previewSection}>
                  <span className={styles.previewTitle}>
                    Live Preview — {previewDims.w}×{previewDims.h} px
                    {previewFromFile && " (file baru, belum tersimpan)"}
                  </span>
                  <div className={styles.previewCanvasWrap} ref={previewWrapRef}>
                    {/* Box berukuran PERSIS hasil contain-fit (dihitung JS dari
                        ukuran wrap & dimensi gambar) — overlay slot selalu
                        presisi untuk gambar rasio ekstrem seperti strip 1:3. */}
                    {fittedBox && (
                      <div
                        className={styles.previewFrameBox}
                        ref={frameBoxRef}
                        style={{ width: fittedBox.w, height: fittedBox.h }}
                      >
                        <img
                          className={styles.previewImage}
                          src={previewUrl}
                          alt="Preview frame template"
                        />
                        {committedSlots.map((slot, i) => {
                          const outOfBounds =
                            slot.x + slot.width > previewDims.w || slot.y + slot.height > previewDims.h;
                          const rotation = slot.rotation ?? 0;
                          return (
                            <div
                              key={i}
                              className={`${styles.previewSlot} ${outOfBounds ? styles.previewSlotBad : ""}`}
                              style={{
                                left: `${(slot.x / previewDims.w) * 100}%`,
                                top: `${(slot.y / previewDims.h) * 100}%`,
                                width: `${(slot.width / previewDims.w) * 100}%`,
                                height: `${(slot.height / previewDims.h) * 100}%`,
                                transform: rotation ? `rotate(${rotation}deg)` : undefined,
                              }}
                              onMouseDown={(e) => beginSlotDrag(e, i, "move")}
                              title="Tarik untuk geser posisi slot"
                            >
                              <span className={styles.previewSlotIndex}>{i + 1}</span>
                              <span
                                className={styles.previewSlotHandle}
                                style={
                                  rotation
                                    ? { transform: `rotate(${-rotation}deg)` }
                                    : undefined
                                }
                                onMouseDown={(e) => beginSlotDrag(e, i, "resize")}
                                title="Tarik untuk ubah ukuran slot"
                              />
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                  <span className={styles.previewHint}>
                    Tarik kotak = geser · tarik handle pojok = ubah ukuran. Perubahan langsung sinkron ke input koordinat. Merah = di luar batas canvas.
                  </span>
                </div>
              )}

              {/* Tutup .editorGrid — preview bisa saja tidak render (belum ada
                  frame), jadi penutup diletakkan di luar conditional. */}
              </div>

              {formError && <p className={styles.error}>{formError}</p>}
            </div>

            <footer className={styles.modalFooter}>
              <button type="submit" className={styles.primaryButton} disabled={saving}>
                {saving ? "Menyimpan…" : "Simpan"}
              </button>
              <button type="button" className={styles.smallButton} onClick={closeModal}>
                Batal
              </button>
            </footer>
          </form>
        </div>
      )}
    </section>
  );
}
