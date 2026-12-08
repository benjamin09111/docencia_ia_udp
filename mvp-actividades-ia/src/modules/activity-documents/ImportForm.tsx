"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import type { WizardOptions } from "../shared/activityTypes";

export function ImportForm({ options }: { options: WizardOptions }) {
  const { course, limits, modalities } = options;
  const types = options.activityTypes.filter((type) => type.dinamicas.length === 0);
  const router = useRouter();
  const [typeId, setTypeId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const type = types.find((item) => item.id === typeId);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = new FormData(event.currentTarget);
    body.set("courseId", course.id);
    setBusy(true);
    setError("");
    const response = await fetch("/api/activities/import", { method: "POST", body }).catch(() => null);
    const result = await response?.json().catch(() => ({}));
    if (!response?.ok) {
      setBusy(false);
      return setError(typeof result?.error === "string" ? result.error : "No se pudo importar el archivo.");
    }
    router.push(`/courses/${course.id}/activities/${result.id}`);
    router.refresh();
  }

  return <form className="activity-card" onSubmit={submit}>
    <label className="field">Archivo (PDF con texto o Word .docx, máximo 5 MB)
      <small>No subas archivos con nombres, RUT ni notas de estudiantes: el texto se envía al proveedor de IA.</small>
      <input type="file" name="file" required accept=".pdf,.docx" /></label>
    <div className="field-grid">
      <label className="field">Tipo
        <select name="activityTypeId" required value={typeId} onChange={(event) => setTypeId(event.target.value)}>
          <option value="">Selecciona un tipo</option>
          {types.map((item) => <option key={item.id} value={item.id}>{item.titulo}</option>)}
        </select></label>
      <label className="field">Contenido del curso
        <select name="contentIndex" required defaultValue="">
          <option value="">Selecciona un contenido</option>
          {course.contents.map((item, index) => <option key={index} value={index}>{item.slice(0, 120)}</option>)}
        </select></label>
      <label className="field">Modalidad
        <select name="modality" required defaultValue="">
          <option value="">Selecciona</option>
          {modalities.map((item) => <option key={item}>{item}</option>)}
        </select></label>
      {type?.pideDuracion && <label className="field">Duración (minutos)
        <input type="number" name="durationMinutes" required min={limits.durationMin} max={limits.durationMax} /></label>}
      {type?.pideFechaEntrega && <label className="field">Fecha de entrega que tuvo
        <input type="datetime-local" name="dueDate" required /></label>}
      {type?.requiereRubrica && <>
        <label className="field">Puntaje total
          <input type="number" name="totalPoints" required min={limits.totalPointsMin} max={limits.totalPointsMax} /></label>
        <label className="field">Exigencia (%)
          <input type="number" name="passPercent" required min={limits.passPercentMin} max={limits.passPercentMax} /></label>
      </>}
    </div>
    {error && <p className="notice error" role="alert">{error}</p>}
    <button className="button primary" type="submit" disabled={busy}>{busy ? "Importando… puede tardar un par de minutos" : "Importar"}</button>
  </form>;
}
