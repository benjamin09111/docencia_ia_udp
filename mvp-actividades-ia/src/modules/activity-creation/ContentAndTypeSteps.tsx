"use client";

import type { ActivityTypeOption, WizardOptions } from "../shared/activityTypes";
import type { StepProps } from "./wizardState";
import { WizardLabel } from "./WizardLabel";

type OptionsProps = StepProps & { options: WizardOptions };

/** Paso 1: tipo de actividad (catálogo en agents/catalog/activity_types.json). */
export function TypeStep({ draft, update, options }: OptionsProps) {
  return <><fieldset className="type-options">
     <legend className="field"><WizardLabel required>Tipo de actividad</WizardLabel></legend>
    {options.activityTypes.map((type) => <label key={type.id} className={`type-option${draft.activityTypeId === type.id ? " selected" : ""}`}>
      <input type="radio" name="activityType" value={type.id} checked={draft.activityTypeId === type.id}
        onChange={() => update({ activityTypeId: type.id, dynamicId: "", peoplePerGroup: "", durationMinutes: "", dueDate: "" })} />
      <span>
        <strong>{type.titulo}</strong>{!type.requiereRubrica && <span className="tag">Sin rúbrica</span>}
        <small>{type.descripcion}</small>
      </span>
    </label>)}
  </fieldset>
  </>;
}

export function DynamicStep({ draft, update, options }: OptionsProps) {
  const type = options.activityTypes.find((item) => item.id === draft.activityTypeId);
  const dynamic = type?.dinamicas.find((item) => item.id === draft.dynamicId);
  if (!type) return null;
  return <><fieldset className="type-options">
     <legend className="field"><WizardLabel required>Elige una dinámica</WizardLabel></legend>
    {type.dinamicas.map((item) => <label key={item.id} className={`type-option${draft.dynamicId === item.id ? " selected" : ""}`}>
      <input type="radio" name="dynamic" value={item.id} checked={draft.dynamicId === item.id}
        onChange={() => update({ dynamicId: item.id, peoplePerGroup: "" })} />
      <span><strong>{item.titulo}</strong><small>{item.descripcion}</small></span>
    </label>)}
  </fieldset>
  {dynamic?.pidePersonas && <label className="field"><WizardLabel required>Cantidad de personas por grupo</WizardLabel>
    <small>Entre {options.limits.peopleMin} y {options.limits.peopleMax}. El agente definirá un rol para cada persona.</small>
    <input type="number" min={options.limits.peopleMin} max={options.limits.peopleMax} step={1} value={draft.peoplePerGroup}
      onChange={(event) => update({ peoplePerGroup: event.target.value })} required />
  </label>}</>;
}

/** Paso de contenido, indicaciones para el agente, modalidad y duración o fecha límite. */
export function ContentStep({ draft, update, options, type }: OptionsProps & { type?: ActivityTypeOption }) {
  const { limits, course, modalities } = options;
  const isExam = type?.id === "prueba_solemne";
  const questionCount = Number(draft.examQuestionCount);
  const prompts = Array.from({ length: Number.isFinite(questionCount) ? questionCount : 0 },
    (_, index) => draft.examQuestionPrompts[index] ?? "");
  const setQuestionCount = (value: string) => {
    const count = Number(value);
    update({ examQuestionCount: value, examQuestionPrompts: Number.isFinite(count) ? Array.from({ length: count },
      (_, index) => draft.examQuestionPrompts[index] ?? "") : [] });
  };
  return <>
    <p className="type-hint"><strong>Tipo de actividad:</strong> {type?.titulo ?? "No seleccionado"}
      {draft.dynamicId && type?.dinamicas.find((item) => item.id === draft.dynamicId)?.titulo
        ? <> · <strong>Dinámica:</strong> {type.dinamicas.find((item) => item.id === draft.dynamicId)?.titulo}</>
        : null}</p>
    <label className="field"><WizardLabel required>Contenido del programa</WizardLabel>
      <select value={draft.contentIndex} onChange={(event) => update({ contentIndex: event.target.value })} required>
        <option value="">Selecciona un contenido…</option>
        {course.contents.map((content, index) => <option key={index} value={index}>{content}</option>)}
      </select>
    </label>
    <label className="field"><WizardLabel required>Descripción general de la actividad</WizardLabel>
      <small>Instrucciones para el Agente de Actividades: qué quieres lograr, contexto, nivel de los estudiantes. ({limits.descriptionMin}–{limits.descriptionMax} caracteres)</small>
      <textarea value={draft.activityDescription} maxLength={limits.descriptionMax}
        onChange={(event) => update({ activityDescription: event.target.value })} required />
    </label>
    <div className="field-grid">
      <label className="field"><WizardLabel required>Modalidad</WizardLabel>
        <select value={draft.modality} onChange={(event) => update({ modality: event.target.value })} required>
          <option value="">Selecciona…</option>
          {modalities.map((modality) => <option key={modality} value={modality}>{modality}</option>)}
        </select>
      </label>
      {type?.pideDuracion && <label className="field"><WizardLabel required>Duración de la actividad (minutos)</WizardLabel>
        <input type="number" min={limits.durationMin} max={limits.durationMax} step={1} value={draft.durationMinutes}
          onChange={(event) => update({ durationMinutes: event.target.value })} required />
      </label>}
      {type?.pideFechaEntrega && <label className="field"><WizardLabel required>Fecha límite de entrega</WizardLabel>
        <input type="datetime-local" value={draft.dueDate} onChange={(event) => update({ dueDate: event.target.value })} required />
      </label>}
    </div>
    <label className="switch-row">
      <input type="checkbox" checked={draft.genderReviewEnabled} onChange={(event) => update({ genderReviewEnabled: event.target.checked })} />
      <span><strong>Revisión de perspectiva de género (recomendada)</strong>
        <small>Un agente especializado revisará la actividad antes de entregarla y propondrá correcciones si detecta sesgos.
          Puedes desactivarla excepcionalmente.</small>
      </span>
    </label>
    {isExam && <fieldset className="detail-creation">
      <legend className="field"><WizardLabel required>Creación de la prueba</WizardLabel></legend>
      <label className="choice-row"><input type="radio" name="examCreationMode" checked={draft.examCreationMode === "general"}
        onChange={() => update({ examCreationMode: "general", examQuestionCount: "", examQuestionPrompts: [] })} />
        <span><strong>Creación general</strong><small>El agente decide la cantidad, tipos y progresión de las preguntas.</small></span>
      </label>
      <label className="choice-row"><input type="radio" name="examCreationMode" checked={draft.examCreationMode === "detallada"}
        onChange={() => update({ examCreationMode: "detallada", examQuestionCount: draft.examQuestionCount || "1", examQuestionPrompts: draft.examQuestionPrompts.length ? draft.examQuestionPrompts : [""] })} />
        <span><strong>Creación detallada</strong><small>Define una indicación específica para cada pregunta. Por ahora se trabaja solo con texto.</small></span>
      </label>
      {draft.examCreationMode === "detallada" && <div className="detail-question-list">
        <label className="field"><WizardLabel required>Cantidad de preguntas</WizardLabel>
          <input type="number" min={1} max={10} step={1} value={draft.examQuestionCount} onChange={(event) => setQuestionCount(event.target.value)} required />
        </label>
        {prompts.map((prompt, index) => <label className="field" key={index}>
          <WizardLabel required>Pregunta {index + 1}: indicación para el agente</WizardLabel>
          <textarea rows={3} maxLength={800} value={prompt}
            placeholder="Ej.: Analiza conceptualmente una red neuronal y pregunta por activación, pérdida y sobreajuste."
            onChange={(event) => update({ examQuestionPrompts: prompts.map((item, at) => at === index ? event.target.value : item) })} required />
        </label>)}
      </div>}
    </fieldset>}
  </>;
}
