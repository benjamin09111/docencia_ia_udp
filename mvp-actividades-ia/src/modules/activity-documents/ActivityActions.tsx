"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";

export function ActivityActions({ activityId, courseId, hasRubric, legacy = false }: { activityId: string; courseId: string; hasRubric: boolean; legacy?: boolean }) {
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
    {hasRubric && <Link className="button secondary" href={`/courses/${courseId}/activities/${activityId}/edit`}>Editar rúbrica</Link>}
    <button className="button secondary danger-text" onClick={remove} disabled={busy}>{busy ? "Eliminando…" : "Eliminar"}</button>
    {error && <p className="notice error" role="alert">{error}</p>}
  </div>;
}
