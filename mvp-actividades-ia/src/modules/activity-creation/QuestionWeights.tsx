"use client";

import { useMemo } from "react";
import { allocate, MAX_ROWS, questionWeightsFor, STEP, sum, weightsError } from "./weightMath";
import type { StepProps } from "./wizardState";

type Props = StepProps & { labels?: string[]; locked?: boolean };
const fmt = (value: number) => String(Math.round(value * 100) / 100).replace(".", ",");

/** Peso (%) de cada pregunta en la rúbrica. El docente da porcentajes y el sistema calcula los puntos: una fila por pregunta, nunca menos. */
export function QuestionWeights({ draft, update, labels = [], locked = false }: Props) {
  const { questionWeights: weights, extraCriteria: extras } = draft;
  const all = useMemo(() => [...weights, ...extras.map((item) => item.peso)], [weights, extras]);
  const total = Number(draft.totalPoints) || 0;
  const percent = sum(all);
  const error = weightsError(weights, extras);
  const points = useMemo(() => error ? null : allocate(all, total, draft.scale === "decimas" ? STEP.decimas : STEP.nota), [all, total, error, draft.scale]);
  const unit = draft.scale === "decimas" ? "décimas" : "pts";
  const biggest = weights.reduce((best, value, at) => value > weights[best] ? at : best, 0);
  const setWeight = (at: number, value: string) => update({ questionWeights: weights.map((item, position) => position === at ? Number(value) || 0 : item) });
  const setExtra = (at: number, patch: Partial<(typeof extras)[number]>) => update({ extraCriteria: extras.map((item, position) => position === at ? { ...item, ...patch } : item) });
  // Una fila extra se lleva parte del peso de la pregunta más pesada, así el total sigue en 100 %.
  const addExtra = () => {
    const take = Math.min(10, weights[biggest] - 1);
    update({ questionWeights: weights.map((item, at) => at === biggest ? item - take : item), extraCriteria: [...extras, { nombre: "", peso: take }] });
  };
  const removeExtra = (at: number) => update({ questionWeights: weights.map((item, position) => position === 0 ? item + extras[at].peso : item), extraCriteria: extras.filter((_, position) => position !== at) });
  const adjust = () => update({ questionWeights: weights.map((item, at) => at === biggest ? Math.max(1, item + 100 - percent) : item) });

  return <div className="weights">
    <p className="type-hint"><strong>Peso de cada pregunta.</strong> La rúbrica tiene una fila por pregunta (no puede tener menos). Indica qué porcentaje
      de la nota vale cada una; el sistema calcula los puntos sobre {fmt(total)} {unit}.{locked && " Los puntos de esta prueba ya están impresos: sus pesos no se pueden cambiar aquí."}</p>
    <table className="weights-table">
      <thead><tr><th>Fila de la rúbrica</th><th>Peso (%)</th><th>Puntos</th></tr></thead>
      <tbody>
        {weights.map((weight, at) => <tr key={`q${at}`}>
          <td>{labels[at] || `Pregunta ${at + 1}`}</td>
          <td><input type="number" min={1} max={100} step={1} value={weight} readOnly={locked} aria-label={`Peso de la pregunta ${at + 1} (%)`}
            onChange={(event) => setWeight(at, event.target.value)} /></td>
          <td>{points ? fmt(points[at]) : "—"}</td>
        </tr>)}
        {extras.map((extra, at) => <tr key={`e${at}`}>
          <td><input value={extra.nombre} maxLength={80} placeholder="Ej.: Redacción y orden" readOnly={locked} aria-label={`Nombre de la fila extra ${at + 1}`}
            onChange={(event) => setExtra(at, { nombre: event.target.value })} /></td>
          <td><input type="number" min={1} max={100} step={1} value={extra.peso} readOnly={locked} aria-label={`Peso de la fila extra ${at + 1} (%)`}
            onChange={(event) => setExtra(at, { peso: Number(event.target.value) || 0 })} /></td>
          <td>{points ? fmt(points[weights.length + at]) : "—"}
            {!locked && <button type="button" className="icon-button" aria-label={`Quitar la fila extra ${at + 1}`} onClick={() => removeExtra(at)}>✕</button>}</td>
        </tr>)}
      </tbody>
      <tfoot><tr className={error ? "weights-bad" : "weights-ok"}><td>Total</td><td>{percent} %</td><td>{points ? `${fmt(total)} ${unit}` : "—"}</td></tr></tfoot>
    </table>
    {error ? <p className="notice error" role="alert">{error}</p> : <p className="section-note">✔ Los pesos suman 100 %.</p>}
    {!locked && <div className="activity-actions">
      <button type="button" className="button secondary" onClick={() => update(questionWeightsFor(weights.length, extras))}>Repartir parejo</button>
      {percent !== 100 && <button type="button" className="button secondary" onClick={adjust}>Ajustar a 100 %</button>}
      <button type="button" className="button secondary" disabled={weights.length + extras.length >= MAX_ROWS || weights[biggest] < 2} onClick={addExtra}>+ Fila extra (ej. redacción)</button>
    </div>}
  </div>;
}
