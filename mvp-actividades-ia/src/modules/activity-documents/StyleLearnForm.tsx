"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import type { StyleOptions } from "../shared/activityTypes";

export function StyleLearnForm({ options }: { options: StyleOptions }) {
  const { guide, activities, limits } = options;
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = new FormData(event.currentTarget);
    if (guide && !window.confirm("La guía actual, con tus correcciones, se reemplazará. ¿Continuar?")) return;
    setBusy(true);
    setError("");
    const response = await fetch("/api/style", { method: "POST", body }).catch(() => null);
    const result = await response?.json().catch(() => ({}));
    setBusy(false);
    if (!response?.ok) return setError(typeof result?.error === "string" ? result.error : "No se pudo crear la guía.");
    router.refresh();
  }

  return <form className="activity-card" onSubmit={submit}>
    <h2>{guide ? "Volver a aprender" : "Enseñarle con tus pruebas"}</h2>
    <label className="field">Sube hasta {limits.files} archivos (PDF o Word)
      <small>No subas datos de estudiantes. El texto se envía al proveedor de IA; el archivo no se guarda.</small>
      <input type="file" name="file" multiple accept=".pdf,.docx" /></label>
    {activities.length > 0 && <fieldset className="discounts">
      <legend>O elige actividades guardadas (hasta {limits.activities})</legend>
      {activities.map((activity) => <label key={activity.id} className="switch-row">
        <input type="checkbox" name="activityId" value={activity.id} />
        <span>{activity.title}<small>{activity.course}</small></span>
      </label>)}
    </fieldset>}
    {error && <p className="notice error" role="alert">{error}</p>}
    <button className="button primary" type="submit" disabled={busy}>{busy ? "Leyendo tus pruebas…" : "Crear guía de estilo"}</button>
  </form>;
}
