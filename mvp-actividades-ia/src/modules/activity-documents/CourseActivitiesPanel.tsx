import Link from "next/link";
import type { ActivitySummary } from "../shared/activityTypes";
import { runActivityFlow } from "../shared/server/activityFlow";
import "../shared/activities.css";

/** Módulo de actividades dentro de la página del curso: lista las actividades guardadas (con su rúbrica). */
export async function CourseActivitiesPanel({ courseId, owner }: { courseId: string; owner: string }) {
  const result = await runActivityFlow<ActivitySummary[]>("list", owner, { courseId });
  const activities = result.ok ? result.data : [];
  const format = new Intl.DateTimeFormat("es-CL", { dateStyle: "medium", timeStyle: "short" });

  return <article className="info-card activities-panel">
    <div className="table-heading">
      <div><h2>Actividades del curso</h2><p>Actividades con su rúbrica, generadas por los agentes.</p></div>
      <div className="activity-actions">
        <Link className="button secondary" href="/my-agent">Mi agente</Link>
        <Link className="button secondary" href="/settings">Configuración</Link>
        <Link className="button secondary" href={`/courses/${courseId}/activities/import`}>Importar PDF o Word</Link>
        <Link className="button primary" href={`/courses/${courseId}/activities/new`}>+ Nueva actividad</Link>
      </div>
    </div>
    {!result.ok && <p className="notice error">No se pudieron cargar las actividades.</p>}
    {result.ok && activities.length === 0 && <p className="empty-copy">Aún no hay actividades. Crea la primera con el wizard.</p>}
    {activities.length > 0 && <table className="activity-list">
      <thead><tr><th>Actividad</th><th>Última modificación</th><th /></tr></thead>
      <tbody>{activities.map((activity) => <tr key={activity.id}>
        <td><Link href={`/courses/${courseId}/activities/${activity.id}`}><strong>{activity.title}</strong></Link></td>
        <td>{format.format(new Date(activity.updatedAt))}</td>
          <td className="row-actions">
           <Link className="table-link" href={`/courses/${courseId}/activities/${activity.id}`}>Ver ›</Link>
           <a className="table-link" href={`/api/activities/${activity.id}/pdf`}>PDF</a>
           <a className="table-link" href={`/api/activities/${activity.id}/pdf?format=docx`}>Word</a>
           <Link className="table-link" href={`/courses/${courseId}/activities/${activity.id}/edit`}>Editar</Link>
           <Link className="table-link" href={`/courses/${courseId}/activities/${activity.id}/reuse`}>Reutilizar</Link>
        </td>
      </tr>)}</tbody>
    </table>}
  </article>;
}
