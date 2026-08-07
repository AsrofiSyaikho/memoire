// State sesi yang dibagi lintas halaman sepanjang satu alur capture
// (lihat FLOW.md): template dipilih di TemplateSelectPage, border style
// dipilih di CustomizePage (Modul F9 v2 — stiker/emoji SUDAH TIDAK di sini,
// lihat catatan di bawah), source & session_id diisi di SourceSelectModal,
// lalu dipakai LivePreviewPage → CountdownPage → ReviewPage. DonePage
// memanggil reset() untuk kembali ke kondisi awal sebelum balik ke HomePage.
//
// [F9 v2] `decorations` DICABUT dari context (dulu ada di v1) — stiker/emoji
// sekarang dipilih SETELAH foto jadi, di DecoratePage, dan disimpan sebagai
// state LOKAL halaman itu saja (dikirim langsung ke backend lewat
// PATCH /sessions/:id/decorations, tidak perlu nebeng lintas-halaman lewat
// context). `borderStyleKey` tetap di context karena masih dipilih SEBELUM
// capture dan dipakai di banyak halaman berikutnya (LivePreviewPage,
// CountdownPage, ReviewPage retake).
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import type { SessionSource, Template } from "../api/types";

interface SessionContextValue {
  template: Template | null;
  setTemplate: (template: Template) => void;

  source: SessionSource | null;
  setSource: (source: SessionSource) => void;

  sessionId: number | null;
  setSessionId: (sessionId: number) => void;

  /** deviceId video yang dipilih user di LivePreviewPage (F4) — dipakai lagi
   *  oleh CountdownPage (F5) supaya tidak perlu getUserMedia device-picker ulang. */
  cameraDeviceId: string | null;
  setCameraDeviceId: (deviceId: string) => void;

  /** Durasi countdown yang dipilih user di LivePreviewPage (F4), dipakai CountdownPage (F5). */
  countdownDuration: 3 | 5 | null;
  setCountdownDuration: (duration: 3 | 5) => void;

  /** [Modul F9] Border style dari CustomizePage — dikirim ke POST /sessions
   *  saat sesi dibuat, dan dipakai buat mask video real-time di
   *  LivePreviewPage/CountdownPage (lihat components/BorderMask.tsx). */
  borderStyleKey: string | null;
  setBorderStyleKey: (key: string | null) => void;

  /** Reset semua state sesi — dipanggil DonePage sebelum kembali ke HomePage. */
  reset: () => void;
}

const SessionContext = createContext<SessionContextValue | undefined>(undefined);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [template, setTemplate] = useState<Template | null>(null);
  const [source, setSource] = useState<SessionSource | null>(null);
  const [sessionId, setSessionId] = useState<number | null>(null);
  const [cameraDeviceId, setCameraDeviceId] = useState<string | null>(null);
  const [countdownDuration, setCountdownDuration] = useState<3 | 5 | null>(null);
  const [borderStyleKey, setBorderStyleKey] = useState<string | null>(null);

  const reset = useCallback(() => {
    setTemplate(null);
    setSource(null);
    setSessionId(null);
    setCameraDeviceId(null);
    setCountdownDuration(null);
    setBorderStyleKey(null);
  }, []);

  const value = useMemo<SessionContextValue>(
    () => ({
      template,
      setTemplate,
      source,
      setSource,
      sessionId,
      setSessionId,
      cameraDeviceId,
      setCameraDeviceId,
      countdownDuration,
      setCountdownDuration,
      borderStyleKey,
      setBorderStyleKey,
      reset,
    }),
    [template, source, sessionId, cameraDeviceId, countdownDuration, borderStyleKey, reset]
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  const ctx = useContext(SessionContext);
  if (!ctx) {
    throw new Error("useSession() dipanggil di luar <SessionProvider>");
  }
  return ctx;
}
