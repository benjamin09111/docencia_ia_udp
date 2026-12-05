import type { ActivityRubric, StudentHandout, TeacherGuide } from "../shared/activityTypes";

const round = (value: number) => Math.round(value * 100) / 100;
const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

/** "2026-12-12T23:59" → "12 de diciembre de 2026, 23:59 hrs." (igual que el PDF, sin depender de la zona horaria). */
export function dueDateLabel(value: string) {
  const [date, time] = value.split("T");
  const [year, month, day] = date.split("-").map(Number);
  return `${day} de ${MONTHS[month - 1]} de ${year}, ${time} hrs.`;
}

/** 1. Guía para el docente: cómo aplicar la actividad en clase. Solo se ve en pantalla. */
export function TeacherGuideSection({ guide }: { guide: TeacherGuide }) {
  return <section className="activity-card">
    <span className="eyebrow">1 · GUÍA PARA EL DOCENTE</span>
    <p className="section-note">Cómo aplicar la actividad en clase. No se incluye en el PDF del estudiante.</p>
    {guide.preparacion.length > 0 && <><h2>Preparación</h2>
      <ul className="detail-list">{guide.preparacion.map((item, index) => <li key={index}>{item}</li>)}</ul></>}
    <h2>Desarrollo</h2>
    <ol className="detail-list">{guide.pasos.map((step) => <li key={step.paso}>
      <strong>{step.titulo}</strong> <span className="score-tag">{step.minutos} min</span><p>{step.descripcion}</p>
    </li>)}</ol>
    <h2>Cierre</h2><p className="prose">{guide.cierre}</p>
  </section>;
}

/** 2. Entregable del estudiante: exactamente lo que se exporta a PDF. */
export function StudentHandoutSection({ handout, objective, number, dueDate, studentHeader }: {
  handout: StudentHandout; objective: string; number: number; dueDate?: string | null; studentHeader: boolean;
}) {
  return <section className="activity-card">
    <span className="eyebrow">{number} · ENTREGABLE PARA EL ESTUDIANTE (PDF)</span>
    {studentHeader && <p className="section-note">El PDF incluye el encabezado para Nombre, RUT y Sección del estudiante.</p>}
    <p className="prose">{handout.presentacion}</p>
    <h2>Objetivo</h2><p className="prose">{objective}</p>
    {handout.secciones.map((section, index) => <div key={index}><h2>{section.titulo}</h2><p className="prose">{section.contenido}</p></div>)}
    <h2>Instrucciones</h2>
    <ol className="detail-list">{handout.instrucciones.map((step, index) => <li key={index}>{step}</li>)}
      {dueDate && <li><strong>Fecha límite de entrega: {dueDateLabel(dueDate)}</strong></li>}</ol>
    <h2>Entrega</h2><p className="prose">{handout.entrega}</p>
    {handout.consideraciones && handout.consideraciones.length > 0 && <><h2>Consideraciones</h2>
      <ul className="detail-list">{handout.consideraciones.map((item, index) => <li key={index}>{item}</li>)}</ul></>}
  </section>;
}

/** 3. Rúbrica (solo actividades que se califican). */
export function RubricSection({ rubric, number }: { rubric: ActivityRubric; number: number }) {
  return <section className="activity-card">
    <span className="eyebrow">{number} · RÚBRICA</span>
    <div className="rubric-summary">
      <span>Puntaje total: <strong>{rubric.puntajeTotal}</strong></span>
      <span>Exigencia: <strong>{rubric.exigencia}%</strong></span>
      <span>Puntaje de aprobación: <strong>{rubric.puntajeAprobacion}</strong></span>
    </div>
    <table className="rubric-table">
      <thead><tr><th>Criterio</th>{rubric.niveles.map((level) => <th key={level.id}>{level.nombre} ({level.porcentaje}%)</th>)}</tr></thead>
      <tbody>{rubric.criterios.map((criterion) => <tr key={criterion.id}>
        <td className="criterion-cell"><strong>{criterion.nombre}</strong> <span className="score-tag">{criterion.puntaje} pts</span>
          {criterion.descripcion && <p className="criterion-description">{criterion.descripcion}</p>}</td>
        {rubric.niveles.map((level) => <td key={level.id}>{criterion.descriptores[level.id]}
          <span className="score-tag">{round(criterion.puntaje * level.porcentaje / 100)} pts</span></td>)}
      </tr>)}</tbody>
    </table>
  </section>;
}
