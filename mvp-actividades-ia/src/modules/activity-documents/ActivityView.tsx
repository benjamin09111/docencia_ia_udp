import type { StoredActivity } from "../shared/activityTypes";
import { ActivityActions } from "./ActivityActions";
import { dueDateLabel, RubricSection, StudentHandoutSection, TeacherGuideSection } from "./ActivitySections";

/** Vista de solo lectura: guía docente (si aplica), entregable del estudiante y rúbrica (si aplica). */
export function ActivityView({ activity }: { activity: StoredActivity }) {
  const { actividad, guiaDocente, entregable, rubrica } = activity.document;
  const handoutNumber = guiaDocente ? 2 : 1;
  return <>
    <div className="page-heading">
      <div>
        <span className="eyebrow">{[actividad.tipo.nombre, actividad.tipo.dinamica?.nombre, actividad.modalidad, actividad.duracionMinutos ? `${actividad.duracionMinutos} min` : null,
          actividad.fechaEntrega ? `entrega: ${dueDateLabel(actividad.fechaEntrega)}` : null,
          actividad.personasPorGrupo ? `${actividad.personasPorGrupo} personas por grupo` : null].filter(Boolean).join(" · ").toUpperCase()}</span>
        <h1>{actividad.titulo}</h1>
        <p>Contenido: {actividad.contenido}</p>
      </div>
      {entregable && <ActivityActions activityId={activity.id} courseId={activity.courseId} hasRubric={Boolean(rubrica)} />}
    </div>

    {!entregable ? <div className="activity-card">
      <p className="notice error">Esta actividad se creó con el formato anterior (sin guía docente ni entregable separados). Elimínala y créala de nuevo.</p>
      <ActivityActions activityId={activity.id} courseId={activity.courseId} hasRubric={false} legacy />
    </div> : <>
      {guiaDocente && <TeacherGuideSection guide={guiaDocente} />}
      <StudentHandoutSection handout={entregable} objective={actividad.objetivo} number={handoutNumber}
        dueDate={actividad.fechaEntrega} studentHeader={actividad.tipo.id === "prueba_solemne"} />
      {rubrica ? <RubricSection rubric={rubrica} number={handoutNumber + 1} />
        : <p className="type-hint">Esta actividad no se califica, por lo que no tiene rúbrica.</p>}
    </>}
  </>;
}
