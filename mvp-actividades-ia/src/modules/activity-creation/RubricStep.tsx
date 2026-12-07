"use client";

import type { Discount, WizardLimits } from "../shared/activityTypes";
import { DiscountsEditor } from "./DiscountsEditor";
import type { StepProps } from "./wizardState";

type Props = StepProps & { limits: WizardLimits; suggested: Discount[] };

/** Parámetros de la rúbrica. El Agente de Rúbricas crea niveles, criterios y descriptores. */
export function RubricStep({ draft, update, limits, suggested }: Props) {
  const total = Number(draft.totalPoints);
  const passPercent = Number(draft.passPercent);
  const decimas = draft.scale === "decimas";

  return <>
    <div className="field-grid">
      <label className="field">Cómo se expresa la evaluación
        <small>Nota: puntaje total y exigencia. Décimas: máximo de décimas que se suman a la nota.</small>
        <select value={draft.scale} onChange={(event) => update({ scale: event.target.value as "nota" | "decimas", totalPoints: "", passPercent: "" })} required>
          <option value="">Selecciona…</option>
          <option value="nota">Nota (puntaje y exigencia)</option>
          <option value="decimas">Décimas (se suman a la nota)</option>
        </select>
      </label>
      {draft.scale && (decimas
        ? <label className="field">Máximo de décimas
          <small>Entre {limits.decimasMin} y {limits.decimasMax}; por ejemplo 2 permite de 0,1 a 2,0 décimas.</small>
          <input type="number" min={limits.decimasMin} max={limits.decimasMax} step={0.1} value={draft.totalPoints}
            onChange={(event) => update({ totalPoints: event.target.value })} required />
        </label>
        : <>
          <label className="field">Puntaje total
            <input type="number" min={limits.totalPointsMin} max={limits.totalPointsMax} step={1} value={draft.totalPoints}
              onChange={(event) => update({ totalPoints: event.target.value })} required />
          </label>
          <label className="field">Nivel de exigencia (%)
            <small>Porcentaje del puntaje para aprobar (nota 4,0).</small>
            <input type="number" min={limits.passPercentMin} max={limits.passPercentMax} step={1} value={draft.passPercent}
              onChange={(event) => update({ passPercent: event.target.value })} required />
          </label></>)}
      <label className="field">Cantidad de criterios (filas)
        <input type="number" min={limits.criteriaMin} max={limits.criteriaMax} step={1} value={draft.criteriaCount}
          onChange={(event) => update({ criteriaCount: event.target.value })} required />
      </label>
      <label className="field">Cantidad de niveles (columnas)
        <small>Entre {limits.levelsMin} y {limits.levelsMax}. El agente define sus nombres y porcentajes.</small>
        <input type="number" min={limits.levelsMin} max={limits.levelsMax} step={1} value={draft.levelCount}
          onChange={(event) => update({ levelCount: event.target.value })} required />
      </label>
    </div>
    {!decimas && total > 0 && passPercent > 0 && <p className="type-hint">Puntaje de aprobación: <strong>{Math.round(total * passPercent) / 100}</strong> de {total} puntos.</p>}
    {decimas && total > 0 && <p className="type-hint">La rúbrica reparte hasta <strong>{total}</strong> décimas entre sus criterios; se suman a la nota.</p>}
    <label className="field" style={{ marginTop: "1rem" }}>Indicaciones para el Agente de Rúbricas (opcional)
      <small>Qué priorizar al evaluar, aspectos que no deben faltar. (máx. {limits.rubricGuidanceMax} caracteres)</small>
      <textarea value={draft.guidance} maxLength={limits.rubricGuidanceMax} onChange={(event) => update({ guidance: event.target.value })} />
    </label>
    <DiscountsEditor value={draft.discounts} onChange={(discounts) => update({ discounts })} max={limits.discountsMax} suggested={suggested} />
  </>;
}
