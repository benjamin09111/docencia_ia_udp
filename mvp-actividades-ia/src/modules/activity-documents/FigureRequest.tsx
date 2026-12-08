"use client";

import { useState } from "react";
import type { SectionImage } from "../shared/activityTypes";
import { postActivity } from "./postActivity";

type Props = { activityId: string; sectionIndex: number; onCreated: (image: SectionImage) => void };

const KINDS = [
  ["ilustracion", "Ilustración o figura (la dibuja un modelo de imagen)"],
  ["auto", "Diagrama: que la IA elija el tipo"],
  ["flujo", "Diagrama de flujo o arquitectura"],
  ["secuencia", "Diagrama de secuencia"],
  ["clases", "Diagrama de clases UML"],
];

/** Crea una imagen a partir de una instrucción: ilustración (modelo de imagen) o diagrama (dibujado por la app). */
export function FigureRequest({ activityId, sectionIndex, onCreated }: Props) {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState("ilustracion");
  const [request, setRequest] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const illustration = kind === "ilustracion";

  async function create() {
    setBusy(true);
    setError("");
    const result = illustration
      ? await postActivity<SectionImage>(activityId, "illustrations", { request })
      : await postActivity<SectionImage>(activityId, "diagrams", { sectionIndex, request, diagramType: kind });
    if ("data" in result) {
      const { id, descripcion, tamano, leyenda } = result.data;
      onCreated({ id, descripcion, tamano, ...(leyenda ? { leyenda } : {}) });
      setOpen(false);
      setRequest("");
    } else setError(result.error);
    setBusy(false);
  }

  if (!open) return <button type="button" className="button secondary figure-open" onClick={() => setOpen(true)}>Crear imagen o diagrama con IA</button>;
  return <div className="figure-request">
    <label className="field">¿Qué quieres crear?
      <select value={kind} onChange={(event) => setKind(event.target.value)}>
        {KINDS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
    </label>
    <label className="field">Instrucción
      <textarea rows={3} value={request} maxLength={600} onChange={(event) => setRequest(event.target.value)}
        placeholder={illustration ? "Ejemplo: una topología en estrella con un switch y 5 computadores rotulados PC1 a PC5" : "Ejemplo: el flujo de revisión de un pull request, con las pruebas automáticas"} />
      <small>{illustration
        ? "Describe todo lo que debe verse y los textos exactos. Cerca de 1 centavo; tiene su propio límite diario."
        : "Toma el enunciado ya guardado. Menos de un centavo."} Revisa el resultado antes de guardar.</small>
    </label>
    {error && <p className="notice error" role="alert">{error}</p>}
    <div className="discount-actions">
      <button type="button" className="button primary" onClick={create} disabled={busy || request.trim().length < 10}>{busy ? "Creando…" : "Crear"}</button>
      <button type="button" className="button secondary" onClick={() => setOpen(false)} disabled={busy}>Cancelar</button>
    </div>
  </div>;
}
