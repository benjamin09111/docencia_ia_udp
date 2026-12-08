"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { StyleGuide, StyleOptions } from "../shared/activityTypes";

export function StyleEditor({ guide, limits }: { guide: StyleGuide; limits: StyleOptions["limits"] }) {
  const router = useRouter();
  const [text, setText] = useState(guide.reglas.join("\n"));
  const [enabled, setEnabled] = useState(guide.activa);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  async function send(method: "PUT" | "DELETE") {
    if (method === "DELETE" && !window.confirm("¿Borrar tu guía de estilo?")) return;
    setBusy(true);
    setMessage(null);
    const rules = text.split("\n").map((line) => line.trim()).filter(Boolean);
    const response = await fetch("/api/style", method === "PUT"
      ? { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ rules, enabled }) }
      : { method }).catch(() => null);
    const result = await response?.json().catch(() => ({}));
    setBusy(false);
    if (!response?.ok) return setMessage({ ok: false, text: typeof result?.error === "string" ? result.error : "No se pudo guardar." });
    setMessage({ ok: true, text: "Guardado." });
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
    {message && <p className={`notice ${message.ok ? "success" : "error"}`} role="alert">{message.text}</p>}
    <div className="activity-actions">
      <button className="button secondary danger-text" type="button" disabled={busy} onClick={() => send("DELETE")}>Borrar guía</button>
      <button className="button primary" type="button" disabled={busy} onClick={() => send("PUT")}>Guardar cambios</button>
    </div>
  </section>;
}
