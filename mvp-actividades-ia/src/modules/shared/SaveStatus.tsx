"use client";

type Props = { state: "saved" | "dirty" | "saving" | "error"; error: string; onRetry: () => void };

/** Estado del autoguardado: reemplaza al botón «Guardar cambios». */
export function SaveStatus({ state, error, onRetry }: Props) {
  if (state === "error") {
    return <p className="notice error" role="alert">{error} <button type="button" className="button secondary" onClick={onRetry}>Reintentar</button></p>;
  }
  const label = { saved: "✔ Todos los cambios están guardados", dirty: "Cambios pendientes…", saving: "Guardando…" }[state];
  return <p className="section-note" role="status">{label}</p>;
}
