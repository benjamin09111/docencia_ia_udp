"use client";

import type { HandoutSection } from "../shared/activityTypes";

const toLines = (value: string[] | undefined) => (value ?? []).join("\n");
export const fromLines = (value: string) => value.split("\n").map((line) => line.trim()).filter(Boolean);

type Props = { section: HandoutSection; index: number; exam: boolean; onChange: (section: HandoutSection) => void };

/** Edición manual de un problema o pregunta: el texto se puede corregir sin volver a llamar a los agentes. */
export function SectionEditor({ section, index, exam, onChange }: Props) {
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
    </div>)}
    {exam && <label className="field">Pauta de corrección (solo docente)
      <textarea rows={6} value={section.pauta ?? ""} maxLength={4000} onChange={(event) => set({ pauta: event.target.value })} />
    </label>}
  </fieldset>;
}
