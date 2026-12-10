"use client";

import type { MutableRefObject } from "react";
import type { StoredActivity } from "../shared/activityTypes";
import { ContentEditor } from "../activity-documents/ContentEditor";
import { RubricSection, TeacherGuideSection } from "../activity-documents/ActivitySections";

type Props = { activity: StoredActivity; onSaved: (activity: StoredActivity) => void; flushRef: MutableRefObject<(() => Promise<boolean>) | null> };

/** Revisión humana previa a confirmar la actividad generada por los agentes. */
export function ReviewStep({ activity, onSaved, flushRef }: Props) {
  const feedback = activity.document.genderFeedback;
  if (!activity.document.entregable) {
    return <div className="type-hint">La propuesta no tiene un entregable editable. Revisa los parámetros y confirma para continuar.</div>;
  }
  return <div className="review-stack">
    <div className="type-hint"><strong>Revisión humana obligatoria.</strong> Los agentes generaron una propuesta.
      Edita lo necesario y confirma solo cuando el contenido, la rúbrica y las recomendaciones sean adecuados.</div>
    {feedback?.enabled && <section className="feedback-card">
      <h2>Perspectiva de género: feedback para aprender</h2>
      {feedback.hallazgos.length
        ? <><h3>Aspectos detectados</h3><ul className="detail-list">{feedback.hallazgos.map((item, index) => <li key={index}>{item}</li>)}</ul></>
        : <p>No se detectaron sesgos relevantes en la revisión automática.</p>}
      {feedback.correcciones.length > 0 && <><h3>Correcciones aplicadas o sugeridas</h3>
        <ul className="detail-list">{feedback.correcciones.map((item, index) => <li key={index}>{item}</li>)}</ul></>}
    </section>}
    {activity.document.guiaDocente && <TeacherGuideSection guide={activity.document.guiaDocente} />}
    <ContentEditor activity={activity as Parameters<typeof ContentEditor>[0]["activity"]} onSaved={onSaved} flushRef={flushRef} />
    {activity.document.rubrica && <section className="activity-card">
      <span className="eyebrow">RÚBRICA GENERADA</span>
      <RubricSection rubric={activity.document.rubrica} number={1} />
      <p className="section-note">Si necesitas cambiar sus parámetros, vuelve a la etapa Rúbrica y regenera antes de confirmar.</p>
    </section>}
    <p className="section-note">La edición de contenido se valida nuevamente en el servidor. Para cambiar parámetros o regenerar la rúbrica, vuelve a la etapa correspondiente antes de confirmar.</p>
  </div>;
}
