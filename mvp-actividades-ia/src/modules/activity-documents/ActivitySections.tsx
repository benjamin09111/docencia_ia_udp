import type { TeacherGuide } from "../shared/activityTypes";

export { dueDateLabel, StudentHandoutSection } from "./HandoutView";
export { RubricSection } from "./RubricView";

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
