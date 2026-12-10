"use client";

import type { ActivityTypeOption, WizardLimits } from "../shared/activityTypes";
import { DiscountsEditor } from "./DiscountsEditor";
import { QuestionWeights } from "./QuestionWeights";
import { WizardLabel } from "./WizardLabel";
import type { StepProps } from "./wizardState";

type Props = StepProps & { limits: WizardLimits; type?: ActivityTypeOption; labels?: string[]; locked?: boolean };

/** Parámetros de la rúbrica. En Prueba, Tarea y Laboratorio hay una fila por pregunta con su peso en %; el Agente de Rúbricas redacta los descriptores. */
export function RubricStep({ draft, update, limits, type, labels, locked = false }: Props) {
  const total = Number(draft.totalPoints);
  const passPercent = Number(draft.passPercent);
  const decimas = draft.scale === "decimas";
  const weighted = Boolean(type?.pideCantidadPreguntas);

  return <>
    <div className="field-grid">
      <label className="field"><WizardLabel required>Cómo se expresa la evaluación</WizardLabel>
        <small>Nota: 60 puntos y exigencia. Décimas: máximo de décimas que se suman a la nota.</small>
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
          <label className="field"><WizardLabel>Puntaje total</WizardLabel>
            <small>Siempre {draft.totalPoints} puntos: es la suma de todas las filas de la rúbrica.</small>
            <input type="number" value={draft.totalPoints} readOnly />
          </label>
          <label className="field"><WizardLabel required>Nivel de exigencia (%)</WizardLabel>
            <small>Porcentaje del puntaje para aprobar (nota 4,0).</small>
            <input type="number" min={limits.passPercentMin} max={limits.passPercentMax} step={1} value={draft.passPercent}
              onChange={(event) => update({ passPercent: event.target.value })} required />
          </label></>)}
      {!weighted && <label className="field"><WizardLabel>Cantidad de criterios (filas)</WizardLabel>
        <small>Opcional. Si lo omites, el Agente de Rúbricas decide la cantidad adecuada.</small>
        <input type="number" min={limits.criteriaMin} max={limits.criteriaMax} step={1} value={draft.criteriaCount}
          onChange={(event) => update({ criteriaCount: event.target.value })} />
      </label>}
      <label className="field"><WizardLabel>Cantidad de niveles (columnas)</WizardLabel>
        <small>{weighted ? `Por defecto ${limits.defaultLevels}: Alto, Medio y Bajo. Puedes pedir más.` : "Opcional. Si lo omites, el Agente de Rúbricas decide la cantidad adecuada."}</small>
        <input type="number" min={limits.levelsMin} max={limits.levelsMax} step={1} value={draft.levelCount} placeholder={weighted ? String(limits.defaultLevels) : undefined}
          onChange={(event) => update({ levelCount: event.target.value })} />
      </label>
    </div>
    {weighted && draft.scale && <QuestionWeights draft={draft} update={update} labels={labels} locked={locked} />}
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
