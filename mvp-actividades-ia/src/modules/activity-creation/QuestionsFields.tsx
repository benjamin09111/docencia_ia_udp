"use client";

import type { ActivityTypeOption, WizardLimits } from "../shared/activityTypes";
import { questionWeightsFor } from "./weightMath";
import type { StepProps } from "./wizardState";
import { WizardLabel } from "./WizardLabel";

type Props = StepProps & { limits: WizardLimits; type: ActivityTypeOption };

/** Cantidad de preguntas (Prueba, Tarea y Laboratorio) y, si el docente quiere, una indicación para cada una. */
export function QuestionsFields({ draft, update, limits, type }: Props) {
  const count = Number(draft.examQuestionCount);
  const valid = Number.isInteger(count) && count >= 1 && count <= limits.examQuestionCountMax;
  const timeMax = type.minutosPorPregunta && draft.durationMinutes ? Math.max(Math.floor(Number(draft.durationMinutes) / type.minutosPorPregunta), 1) : null;
  const max = Math.min(limits.examQuestionCountMax, timeMax ?? limits.examQuestionCountMax);
  const prompts = Array.from({ length: valid ? count : 0 }, (_, index) => draft.examQuestionPrompts[index] ?? "");
  // La rúbrica tiene una fila por pregunta: al cambiar la cantidad, los pesos se reparten de nuevo.
  const setCount = (value: string) => {
    const next = Number(value);
    const ok = Number.isInteger(next) && next >= 1 && next <= limits.examQuestionCountMax;
    update({
      examQuestionCount: value,
      examQuestionPrompts: ok ? Array.from({ length: next }, (_, index) => draft.examQuestionPrompts[index] ?? "") : draft.examQuestionPrompts,
      ...(ok ? questionWeightsFor(next, draft.extraCriteria) : { questionWeights: [] }),
    });
  };
  return <fieldset className="detail-creation">
    <legend className="field"><WizardLabel required>Preguntas</WizardLabel></legend>
    <label className="field"><WizardLabel required>¿Cuántas preguntas tendrá?</WizardLabel>
      <small>La IA creará exactamente esa cantidad (máximo {max}{timeMax ? `, según la duración` : ""}) y la rúbrica tendrá una fila por cada una.
        Cuánto vale cada pregunta lo defines en el paso «Rúbrica».</small>
      <input type="number" min={1} max={max} step={1} value={draft.examQuestionCount} onChange={(event) => setCount(event.target.value)} required />
    </label>
    <label className="choice-row"><input type="radio" name="examCreationMode" checked={draft.examCreationMode === "general"}
      onChange={() => update({ examCreationMode: "general" })} />
      <span><strong>Creación general</strong><small>La IA decide los temas, tipos y progresión de las preguntas.</small></span>
    </label>
    <label className="choice-row"><input type="radio" name="examCreationMode" checked={draft.examCreationMode === "detallada"}
      onChange={() => update({ examCreationMode: "detallada", examQuestionPrompts: prompts })} />
      <span><strong>Creación detallada</strong><small>Defines una indicación específica para cada pregunta. Por ahora se trabaja solo con texto.</small></span>
    </label>
    {draft.examCreationMode === "detallada" && valid && <div className="detail-question-list">
      {prompts.map((prompt, index) => <label className="field" key={index}>
        <WizardLabel required>Pregunta {index + 1}: indicación para la IA</WizardLabel>
        <textarea rows={3} maxLength={limits.examQuestionPromptMax} value={prompt}
          placeholder="Ej.: Analiza conceptualmente una red neuronal y pregunta por activación, pérdida y sobreajuste."
          onChange={(event) => update({ examQuestionPrompts: prompts.map((item, at) => at === index ? event.target.value : item) })} required />
      </label>)}
    </div>}
  </fieldset>;
}
