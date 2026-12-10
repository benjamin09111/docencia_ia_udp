"use client";

import type { HandoutSection, SectionImage } from "../shared/activityTypes";
import type { ProposedQuestion } from "./ImageQuestions";
import { SectionImages } from "./SectionImages";

const toLines = (value: string[] | undefined) => (value ?? []).join("\n");
export const fromLines = (value: string) => value.split("\n").map((line) => line.trim()).filter(Boolean);

type Props = {
  section: HandoutSection; index: number; exam: boolean; answerKey: boolean; activityId: string; onChange: (section: HandoutSection) => void;
  onImages: (update: (images: SectionImage[]) => SectionImage[]) => void;
  onQuestion: (question: ProposedQuestion, imageId: string) => void;
};

/** Edición manual de un problema o pregunta: el texto se puede corregir sin volver a llamar a los agentes. */
export function SectionEditor({ section, index, exam, answerKey, activityId, onChange, onImages, onQuestion }: Props) {
  const set = (patch: Partial<HandoutSection>) => {
    const next = { ...section, ...patch };
    for (const key of ["especificaciones", "ejemplos", "partes"] as const) if (!next[key]?.length) delete next[key];
    if (!next.pauta?.trim()) delete next.pauta;
    onChange(next);
  };
  return <fieldset className="section-editor">
    <legend>{exam ? `Pregunta ${index + 1}` : `Problema ${index + 1}`}</legend>
    <label className="field">Título
      <input value={section.titulo} maxLength={120} onChange={(event) => set({ titulo: event.target.value })} />
    </label>
    <label className="field">{exam ? "Enunciado" : "Contexto"}
      <textarea rows={6} value={section.contenido} maxLength={4000} onChange={(event) => set({ contenido: event.target.value })} />
    </label>
    <SectionImages activityId={activityId} sectionIndex={index} images={section.imagenes ?? []} onChange={onImages} onQuestion={onQuestion} />
    {!exam && <label className="field">Especificaciones (una por línea)
      <textarea rows={4} value={toLines(section.especificaciones)} onChange={(event) => set({ especificaciones: fromLines(event.target.value) })} />
    </label>}
    {(section.ejemplos ?? []).map((example, at) => <div className="discount-row" key={at}>
      {(["entrada", "salida", "explicacion"] as const).map((field) => <input key={field} aria-label={`Ejemplo ${at + 1}: ${field}`} placeholder={field}
        value={example[field] ?? ""} onChange={(event) => set({ ejemplos: section.ejemplos?.map((item, position) => position === at ? { ...item, [field]: event.target.value } : item) })} />)}
    </div>)}
    {(section.partes ?? []).map((part, at) => <div className="discount-row" key={at}>
      <input aria-label={`Parte ${at + 1}`} value={part.texto} onChange={(event) => set({ partes: section.partes?.map((item, position) => position === at ? { ...item, texto: event.target.value } : item) })} />
      <input aria-label={`Puntos de la parte ${at + 1}`} type="number" min={0.1} step={0.1} value={part.puntos}
        onChange={(event) => set({ partes: section.partes?.map((item, position) => position === at ? { ...item, puntos: Number(event.target.value) } : item) })} />
      {(section.partes?.length ?? 0) > 1 && <button type="button" className="icon-button" aria-label={`Quitar la parte ${at + 1}`} title="Quitar; sus puntos pasan a la parte vecina"
        onClick={() => set({ partes: section.partes?.filter((_, position) => position !== at).map((item, position) => position === Math.max(at - 1, 0) ? { ...item, puntos: Math.round((item.puntos + part.puntos) * 100) / 100 } : item) })}>✕</button>}
    </div>)}
    {answerKey && <label className="field">{exam ? "Pauta de corrección (solo docente)" : "Respuesta esperada (solo docente)"}
      <textarea rows={6} value={section.pauta ?? ""} maxLength={4000} onChange={(event) => set({ pauta: event.target.value })} />
    </label>}
  </fieldset>;
}
