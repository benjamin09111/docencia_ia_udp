"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState, type MutableRefObject } from "react";
import { ANSWER_KEY_TYPES, EXAM_TYPES, type ActivityDocument, type SectionImage, type StoredActivity, type StudentHandout } from "../shared/activityTypes";
import { SaveStatus } from "../shared/SaveStatus";
import { useAutoSave } from "../shared/useAutoSave";
import { addQuestion, citeFigure } from "./addQuestion";
import { fromLines, SectionEditor } from "./SectionEditor";

/** Edición manual del texto de la actividad (sin gastar IA). Se guarda sola al dejar de escribir; el servidor valida todo otra vez.
 * `flushRef` deja a la pantalla que lo contiene (el asistente) guardar lo pendiente antes de salir. */
export function ContentEditor({ activity, onSaved, flushRef }: {
  activity: StoredActivity & { document: ActivityDocument & { entregable: StudentHandout } };
  onSaved?: (activity: StoredActivity) => void;
  flushRef?: MutableRefObject<(() => Promise<boolean>) | null>;
}) {
  const router = useRouter();
  const [title, setTitle] = useState(activity.document.actividad.titulo);
  const [objective, setObjective] = useState(activity.document.actividad.objetivo);
  const [handout, setHandout] = useState<StudentHandout>(activity.document.entregable);
  const exam = EXAM_TYPES.includes(activity.document.actividad.tipo.id);
  const answerKey = ANSWER_KEY_TYPES.includes(activity.document.actividad.tipo.id);
  const viewUrl = `/courses/${activity.courseId}/activities/${activity.id}`;
  const patch = (changes: Partial<StudentHandout>) => setHandout((current) => ({ ...current, ...changes }));

  // Actualización funcional: una subida que termina tarde no pisa lo que el docente escribió mientras tanto.
  const patchImages = (index: number, update: (images: SectionImage[]) => SectionImage[]) => setHandout((current) => ({
    ...current,
    secciones: current.secciones.map((section, position) => {
      if (position !== index) return section;
      const { imagenes = [], ...rest } = section;
      const next = update(imagenes);
      return next.length ? { ...rest, imagenes: next } : rest;
    }),
  }));

  const insertQuestion = (index: number, question: Parameters<typeof addQuestion>[1], imageId: string) => setHandout((current) => {
    const figure = current.secciones.flatMap((section) => section.imagenes ?? []).findIndex((image) => image.id === imageId) + 1;
    const cited = citeFigure(question, figure);
    return { ...current, secciones: current.secciones.map((section, position) => position === index ? addQuestion(section, cited, exam) : section) };
  });

  const persist = useCallback(async (next: { title: string; objective: string; handout: StudentHandout }) => {
    const document = { ...activity.document, actividad: { ...activity.document.actividad, titulo: next.title, objetivo: next.objective }, entregable: next.handout };
    const response = await fetch(`/api/activities/${activity.id}`, {
      method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ document }),
    }).catch(() => null);
    const body = await response?.json().catch(() => ({}));
    if (!response?.ok) throw new Error(typeof body?.error === "string" ? body.error : "No se pudieron guardar los cambios.");
    onSaved?.(body as StoredActivity);
  }, [activity, onSaved]);
  const autosave = useAutoSave({ title, objective, handout }, persist);
  if (flushRef) flushRef.current = autosave.flush;

  async function back() {
    if (await autosave.flush()) {
      router.push(viewUrl);
      router.refresh();
    }
  }

  return <div className="activity-card">
    <label className="field">Título de la actividad<input value={title} maxLength={160} onChange={(event) => setTitle(event.target.value)} /></label>
    <label className="field">Objetivo<textarea rows={2} value={objective} maxLength={800} onChange={(event) => setObjective(event.target.value)} /></label>
    <label className="field">Presentación<textarea rows={3} value={handout.presentacion} maxLength={1500} onChange={(event) => patch({ presentacion: event.target.value })} /></label>
    {handout.secciones.map((section, index) => <SectionEditor key={index} section={section} index={index} exam={exam}
      answerKey={answerKey} activityId={activity.id} onImages={(update) => patchImages(index, update)} onQuestion={(question, imageId) => insertQuestion(index, question, imageId)}
      onChange={(next) => patch({ secciones: handout.secciones.map((item, position) => position === index ? next : item) })} />)}
    {handout.secciones.length === 0 && <button type="button" className="button secondary figure-open"
      onClick={() => patch({ secciones: [{ titulo: "Material", contenido: "Observen el siguiente material y desarrollen la actividad." }] })}>
      Agregar un apartado (para poner imágenes)</button>}
    <label className="field">Instrucciones (una por línea)
      <textarea rows={4} defaultValue={handout.instrucciones.join("\n")} onChange={(event) => patch({ instrucciones: fromLines(event.target.value) })} /></label>
    <label className="field">Entrega<textarea rows={3} value={handout.entrega} maxLength={1000} onChange={(event) => patch({ entrega: event.target.value })} /></label>
    {handout.consideraciones && handout.consideraciones.length > 0 && <label className="field">Consideraciones (una por línea)
      <textarea rows={3} defaultValue={handout.consideraciones.join("\n")} onChange={(event) => patch({ consideraciones: fromLines(event.target.value) })} /></label>}
    <div className="wizard-actions">
      <SaveStatus state={autosave.state} error={autosave.error} onRetry={() => void autosave.retry()} />
      {!onSaved && <button type="button" className="button primary" onClick={back} disabled={autosave.state === "saving"}>Volver a la actividad</button>}
    </div>
  </div>;
}
