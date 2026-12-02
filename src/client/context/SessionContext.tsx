import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import type { SessionSource, Template } from "../api/types";
import { setSessionToken } from "../api/client";

interface SessionContextValue {
  template: Template | null;
  setTemplate: (template: Template) => void;

  source: SessionSource | null;
  setSource: (source: SessionSource) => void;

  sessionId: number | null;
  setSessionId: (sessionId: number) => void;

  cameraDeviceId: string | null;
  setCameraDeviceId: (deviceId: string) => void;

  countdownDuration: 3 | 5 | null;
  setCountdownDuration: (duration: 3 | 5) => void;

  reset: () => void;
}

const SessionContext = createContext<SessionContextValue | undefined>(undefined);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [template, setTemplate] = useState<Template | null>(null);
  const [source, setSource] = useState<SessionSource | null>(null);
  const [sessionId, setSessionId] = useState<number | null>(null);
  const [cameraDeviceId, setCameraDeviceId] = useState<string | null>(null);
  const [countdownDuration, setCountdownDuration] = useState<3 | 5 | null>(null);

  const reset = useCallback(() => {
    // Token API sesi ikut dibuang supaya tidak ada sesi "yatim" yang masih bisa
    // dipanggil setelah context dikosongkan.
    setSessionToken(null);
    setTemplate(null);
    setSource(null);
    setSessionId(null);
    setCameraDeviceId(null);
    setCountdownDuration(null);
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
      reset,
    }),
    [template, source, sessionId, cameraDeviceId, countdownDuration, reset]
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