"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { ActivityDocument, StoredActivity, StudentHandout } from "../shared/activityTypes";
import { fromLines, SectionEditor } from "./SectionEditor";

/** Edición manual del texto de la actividad (sin gastar IA). Al guardar, el servidor valida todo otra vez. */
export function ContentEditor({ activity, onSaved }: {
  activity: StoredActivity & { document: ActivityDocument & { entregable: StudentHandout } };
  onSaved?: (activity: StoredActivity) => void;
}) {
  const router = useRouter();
  const [title, setTitle] = useState(activity.document.actividad.titulo);
  const [objective, setObjective] = useState(activity.document.actividad.objetivo);
  const [handout, setHandout] = useState<StudentHandout>(activity.document.entregable);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const exam = activity.document.actividad.tipo.id === "prueba_solemne";
  const viewUrl = `/courses/${activity.courseId}/activities/${activity.id}`;
  const patch = (changes: Partial<StudentHandout>) => setHandout((current) => ({ ...current, ...changes }));

  async function save() {
    setBusy(true);
    setError("");
    const document = { ...activity.document, actividad: { ...activity.document.actividad, titulo: title, objetivo: objective }, entregable: handout };
    const response = await fetch(`/api/activities/${activity.id}`, {
      method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ document }),
    });
    const body = await response.json().catch(() => ({}));
    if (!response.ok) {
      setError(typeof body.error === "string" ? body.error : "No se pudieron guardar los cambios.");
      return setBusy(false);
    }
    if (onSaved) onSaved(body as StoredActivity);
    else {
      router.push(viewUrl);
      router.refresh();
    }
  }

  return <div className="activity-card">
    <label className="field">Título de la actividad<input value={title} maxLength={160} onChange={(event) => setTitle(event.target.value)} /></label>
    <label className="field">Objetivo<textarea rows={2} value={objective} maxLength={800} onChange={(event) => setObjective(event.target.value)} /></label>
    <label className="field">Presentación<textarea rows={3} value={handout.presentacion} maxLength={1500} onChange={(event) => patch({ presentacion: event.target.value })} /></label>
    {handout.secciones.map((section, index) => <SectionEditor key={index} section={section} index={index} exam={exam}
      onChange={(next) => patch({ secciones: handout.secciones.map((item, position) => position === index ? next : item) })} />)}
    <label className="field">Instrucciones (una por línea)
      <textarea rows={4} defaultValue={handout.instrucciones.join("\n")} onChange={(event) => patch({ instrucciones: fromLines(event.target.value) })} /></label>
    <label className="field">Entrega<textarea rows={3} value={handout.entrega} maxLength={1000} onChange={(event) => patch({ entrega: event.target.value })} /></label>
    {handout.consideraciones && handout.consideraciones.length > 0 && <label className="field">Consideraciones (una por línea)
      <textarea rows={3} defaultValue={handout.consideraciones.join("\n")} onChange={(event) => patch({ consideraciones: fromLines(event.target.value) })} /></label>}
    {error && <p className="notice error" role="alert">{error}</p>}
    <div className="wizard-actions">
      <Link className="button secondary" href={viewUrl}>Cancelar</Link>
      <button className="button primary" onClick={save} disabled={busy}>{busy ? "Guardando…" : "Guardar cambios"}</button>
    </div>
  </div>;
}
