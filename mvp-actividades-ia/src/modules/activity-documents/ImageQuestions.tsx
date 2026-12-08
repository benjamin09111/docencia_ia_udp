"use client";

import { useState } from "react";
import { postActivity } from "./postActivity";

export type ProposedQuestion = { enunciado: string; respuestaEsperada: string };
type Proposal = { observaciones: string[]; advertencias: string[]; preguntas: ProposedQuestion[] };
type Props = { activityId: string; sectionIndex: number; imageId: string; onAdd: (question: ProposedQuestion) => void };

/** La IA mira la imagen del docente y propone preguntas; solo entran las que el docente agrega. */
export function ImageQuestions({ activityId, sectionIndex, imageId, onAdd }: Props) {
  const [open, setOpen] = useState(false);
  const [count, setCount] = useState(3);
  const [focus, setFocus] = useState("");
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const [added, setAdded] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function ask() {
    setBusy(true);
    setError("");
    const result = await postActivity<Proposal>(activityId, "image-questions", { sectionIndex, imageId, count, focus });
    if ("data" in result) {
      setProposal(result.data);
      setAdded([]);
    } else setError(result.error);
    setBusy(false);
  }

  if (!open) return <button type="button" className="button secondary figure-open" onClick={() => setOpen(true)}>Proponer preguntas sobre esta imagen</button>;
  return <div className="figure-request">
    <div className="field-grid">
      <label className="field">Cantidad
        <select value={count} onChange={(event) => setCount(Number(event.target.value))}>{[1, 2, 3, 4, 5].map((value) => <option key={value}>{value}</option>)}</select>
      </label>
      <label className="field">Enfoque (opcional)
        <input value={focus} maxLength={300} placeholder="Ejemplo: que analicen los puntos de falla" onChange={(event) => setFocus(event.target.value)} />
      </label>
    </div>
    <p className="section-note">La imagen se envía al proveedor de IA: no uses imágenes con datos personales.</p>
    {proposal && <>
      <details><summary>Lo que la IA ve en la imagen</summary><ul className="detail-list">{proposal.observaciones.map((item, at) => <li key={at}>{item}</li>)}</ul></details>
      {proposal.advertencias.map((item, at) => <p className="notice error" key={at}>{item}</p>)}
      <ol className="detail-list">{proposal.preguntas.map((question, at) => <li key={at}>
        <strong>{question.enunciado}</strong>
        <p>Respuesta esperada: {question.respuestaEsperada}</p>
        <button type="button" className="button secondary" disabled={added.includes(at)}
          onClick={() => { onAdd(question); setAdded((current) => [...current, at]); }}>{added.includes(at) ? "Agregada" : "Agregar a la actividad"}</button>
      </li>)}</ol>
    </>}
    {error && <p className="notice error" role="alert">{error}</p>}
    <div className="discount-actions">
      <button type="button" className="button primary" onClick={ask} disabled={busy}>{busy ? "Analizando…" : proposal ? "Proponer otras" : "Proponer preguntas"}</button>
      <button type="button" className="button secondary" onClick={() => setOpen(false)} disabled={busy}>Cerrar</button>
    </div>
  </div>;
}
