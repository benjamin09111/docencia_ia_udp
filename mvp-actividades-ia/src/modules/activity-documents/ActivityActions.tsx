"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

type Props = { activityId: string; courseId: string; hasRubric: boolean; hasKey?: boolean; legacy?: boolean };

export function ActivityActions({ activityId, courseId, hasRubric, hasKey = false, legacy = false }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function remove() {
    if (!window.confirm("¿Eliminar esta actividad y su rúbrica? Esta acción no se puede deshacer.")) return;
    setBusy(true);
    const response = await fetch(`/api/activities/${activityId}`, { method: "DELETE" });
    if (!response.ok) {
      setBusy(false);
      return setError("No se pudo eliminar la actividad.");
    }
    router.push(`/courses/${courseId}`);
    router.refresh();
  }

  return <div className="activity-actions">
    {!legacy && <a className="button primary" href={`/api/activities/${activityId}/pdf`}>Descargar PDF del estudiante</a>}
    {!legacy && <a className="button secondary" href={`/api/activities/${activityId}/pdf?format=docx`}>Word del estudiante</a>}
    {hasRubric && <a className="button secondary" href={`/api/activities/${activityId}/pdf?doc=rubrica`}>PDF de la rúbrica</a>}
    {hasRubric && <a className="button secondary" href={`/api/activities/${activityId}/pdf?doc=rubrica&format=docx`}>Word de la rúbrica</a>}
    {hasKey && <a className="button secondary" href={`/api/activities/${activityId}/pdf?doc=pauta`}>PDF de la pauta (docente)</a>}
    {hasKey && <a className="button secondary" href={`/api/activities/${activityId}/pdf?doc=pauta&format=docx`}>Word de la pauta (docente)</a>}
    {!legacy && <Link className="button secondary" href={`/courses/${courseId}/activities/${activityId}/content`}>Editar contenido</Link>}
    {hasRubric && <Link className="button secondary" href={`/courses/${courseId}/activities/${activityId}/edit`}>Regenerar rúbrica</Link>}
    {!legacy && <Link className="button secondary" href={`/courses/${courseId}/activities/${activityId}/reuse`}>Reutilizar</Link>}
    <button className="button secondary danger-text" onClick={remove} disabled={busy}>{busy ? "Eliminando…" : "Eliminar"}</button>
    {error && <p className="notice error" role="alert">{error}</p>}
  </div>;
}
