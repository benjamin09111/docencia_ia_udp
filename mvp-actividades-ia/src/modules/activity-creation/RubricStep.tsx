"use client";

import type { WizardLimits } from "../shared/activityTypes";
import { DiscountsEditor } from "./DiscountsEditor";
import { WizardLabel } from "./WizardLabel";
import type { StepProps } from "./wizardState";

type Props = StepProps & { limits: WizardLimits };

/** Parámetros de la rúbrica. El Agente de Rúbricas crea niveles, criterios y descriptores. */
export function RubricStep({ draft, update, limits }: Props) {
  const total = Number(draft.totalPoints);
  const passPercent = Number(draft.passPercent);
  const decimas = draft.scale === "decimas";

  return <>
    <div className="field-grid">
      <label className="field"><WizardLabel required>Cómo se expresa la evaluación</WizardLabel>
        <small>Nota: puntaje total y exigencia. Décimas: máximo de décimas que se suman a la nota.</small>
        <select value={draft.scale} onChange={(event) => {
          const scale = event.target.value as "nota" | "decimas" | "";
          update({ scale, totalPoints: scale === "nota" ? "60" : "", passPercent: scale === "nota" ? "50" : "" });
        }} required>
          <option value="">Selecciona…</option>
          <option value="nota">Nota (puntaje y exigencia)</option>
          <option value="decimas">Décimas (se suman a la nota)</option>
        </select>
      </label>
      {draft.scale && (decimas
        ? <label className="field"><WizardLabel required>Máximo de décimas</WizardLabel>
          <small>Entre {limits.decimasMin} y {limits.decimasMax}; por ejemplo 2 permite de 0,1 a 2,0 décimas.</small>
          <input type="number" min={limits.decimasMin} max={limits.decimasMax} step={0.1} value={draft.totalPoints}
            onChange={(event) => update({ totalPoints: event.target.value })} required />
        </label>
        : <>
          <label className="field"><WizardLabel required>Puntaje total</WizardLabel>
            <small>Escala de 0 a 60 puntos; el punto base se asume y no se suma.</small>
            <input type="number" min={limits.totalPointsMin} max={limits.totalPointsMax} step={1} value={draft.totalPoints}
              onChange={(event) => update({ totalPoints: event.target.value })} required />
          </label>
          <label className="field"><WizardLabel required>Nivel de exigencia (%)</WizardLabel>
            <small>Porcentaje del puntaje para aprobar (nota 4,0).</small>
            <input type="number" min={limits.passPercentMin} max={limits.passPercentMax} step={1} value={draft.passPercent}
              onChange={(event) => update({ passPercent: event.target.value })} required />
          </label></>)}
      <label className="field"><WizardLabel>Cantidad de criterios (filas)</WizardLabel>
        <small>Opcional. Si lo omites, el Agente de Rúbricas decide la cantidad adecuada.</small>
        <input type="number" min={limits.criteriaMin} max={limits.criteriaMax} step={1} value={draft.criteriaCount}
          onChange={(event) => update({ criteriaCount: event.target.value })} />
      </label>
      <label className="field"><WizardLabel>Cantidad de niveles (columnas)</WizardLabel>
        <small>Opcional. Si lo omites, el Agente de Rúbricas decide la cantidad adecuada.</small>
        <input type="number" min={limits.levelsMin} max={limits.levelsMax} step={1} value={draft.levelCount}
          onChange={(event) => update({ levelCount: event.target.value })} />
      </label>
    </div>
    {!decimas && total > 0 && passPercent > 0 && <p className="type-hint">Puntaje de aprobación: <strong>{Math.round(total * passPercent) / 100}</strong> de {total} puntos.</p>}
    {decimas && total > 0 && <p className="type-hint">La rúbrica reparte hasta <strong>{total}</strong> décimas entre sus criterios; se suman a la nota.</p>}
    <label className="field" style={{ marginTop: "1rem" }}><WizardLabel>Indicaciones para el Agente de Rúbricas (opcional)</WizardLabel>
      <small>Qué priorizar al evaluar, aspectos que no deben faltar. (máx. {limits.rubricGuidanceMax} caracteres)</small>
      <textarea value={draft.guidance} maxLength={limits.rubricGuidanceMax} onChange={(event) => update({ guidance: event.target.value })} />
    </label>
    <DiscountsEditor enabled={draft.discountsEnabled}
      onEnabledChange={(discountsEnabled) => update({ discountsEnabled, discounts: discountsEnabled ? draft.discounts : [] })}
      value={draft.discounts} onChange={(discounts) => update({ discounts })} max={limits.discountsMax} />
  </>;
}
