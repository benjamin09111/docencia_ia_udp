"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import type { StyleGuide, StyleOptions } from "../shared/activityTypes";
import { SaveStatus } from "../shared/SaveStatus";
import { useAutoSave } from "../shared/useAutoSave";

export function StyleEditor({ guide, limits }: { guide: StyleGuide; limits: StyleOptions["limits"] }) {
  const router = useRouter();
  const [text, setText] = useState(guide.reglas.join("\n"));
  const [enabled, setEnabled] = useState(guide.activa);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  // Se guarda sola al dejar de escribir; no gasta IA, solo guarda tus reglas.
  const save = useCallback(async (next: { text: string; enabled: boolean }) => {
    const rules = next.text.split("\n").map((line) => line.trim()).filter(Boolean);
    const response = await fetch("/api/style", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ rules, enabled: next.enabled }) }).catch(() => null);
    const result = await response?.json().catch(() => ({}));
    if (!response?.ok) throw new Error(typeof result?.error === "string" ? result.error : "No se pudo guardar.");
  }, []);
  const autosave = useAutoSave({ text, enabled }, save);

  async function remove() {
    if (!window.confirm("¿Borrar tu guía de estilo?")) return;
    setBusy(true);
    setMessage("");
    const response = await fetch("/api/style", { method: "DELETE" }).catch(() => null);
    setBusy(false);
    if (!response?.ok) return setMessage("No se pudo borrar la guía.");
    router.refresh();
  }

  return <section className="activity-card">
    <h2>Tu guía de estilo</h2>
    {guide.fuentes.length > 0 && <p className="section-note">Aprendida de: {guide.fuentes.join(", ")}</p>}
    <label className="field">Una regla por línea (máximo {limits.rules})
      <textarea rows={Math.min(14, guide.reglas.length + 3)} value={text} onChange={(event) => setText(event.target.value)} /></label>
    <label className="switch-row">
      <input type="checkbox" checked={enabled} onChange={(event) => setEnabled(event.target.checked)} />
      <span>Usarla al crear actividades<small>Si la apagas, el agente escribe con su estilo general.</small></span>
    </label>
    {message && <p className="notice error" role="alert">{message}</p>}
    <div className="activity-actions">
      <SaveStatus state={autosave.state} error={autosave.error} onRetry={() => void autosave.retry()} />
      <button className="button secondary danger-text" type="button" disabled={busy} onClick={remove}>Borrar guía</button>
    </div>
  </section>;
}
