"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/** Guarda sola, y solo cuando el docente cambió algo: espera a que deje de escribir, nunca repite lo ya guardado y avisa si falla. */
export function useAutoSave<T>(value: T, save: (value: T) => Promise<void>, delay = 1500) {
  const snapshot = JSON.stringify(value);
  const [savedSnapshot, setSavedSnapshot] = useState(snapshot);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [failed, setFailed] = useState<string | null>(null);
  const latest = useRef({ value, snapshot, save });
  const saved = useRef(snapshot);
  const busy = useRef(false);
  useEffect(() => { latest.current = { value, snapshot, save }; });
  const dirty = snapshot !== savedSnapshot;

  const run = useCallback(async (): Promise<boolean> => {
    if (busy.current) return false;
    const { value: current, snapshot: now, save: action } = latest.current;
    busy.current = true;
    setSaving(true);
    setError("");
    try {
      await action(current);
      saved.current = now;
      setSavedSnapshot(now);
      setFailed(null);
      return true;
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "No se pudieron guardar los cambios.");
      setFailed(now);
      return false;
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }, []);

  useEffect(() => {
    if (!dirty || saving || failed === snapshot) return;
    const timer = setTimeout(() => void run(), delay);
    return () => clearTimeout(timer);
  }, [dirty, saving, failed, snapshot, delay, run]);

  useEffect(() => {
    if (!dirty && !saving) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, saving]);

  /** Guarda ya lo pendiente (antes de salir de la pantalla). Devuelve false si no se pudo. */
  const flush = useCallback(async (): Promise<boolean> => {
    while (busy.current) await new Promise((resolve) => setTimeout(resolve, 100));
    return latest.current.snapshot === saved.current ? true : run();
  }, [run]);

  const state = saving ? "saving" : failed === snapshot ? "error" : dirty ? "dirty" : "saved";
  return { state, error, flush, retry: run } as const;
}
