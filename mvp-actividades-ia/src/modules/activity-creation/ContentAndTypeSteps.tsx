"use client";

import type { ActivityTypeOption, WizardOptions } from "../shared/activityTypes";
import type { StepProps } from "./wizardState";

type OptionsProps = StepProps & { options: WizardOptions };

/** Paso 1: tipo de actividad (catálogo en agents/catalog/activity_types.json). */
export function TypeStep({ draft, update, options }: OptionsProps) {
  const selected = options.activityTypes.find((type) => type.id === draft.activityTypeId);
  const dynamic = selected?.dinamicas.find((item) => item.id === draft.dynamicId);
  return <><fieldset className="type-options">
    <legend className="field">Tipo de actividad</legend>
    {options.activityTypes.map((type) => <label key={type.id} className={`type-option${draft.activityTypeId === type.id ? " selected" : ""}`}>
      <input type="radio" name="activityType" value={type.id} checked={draft.activityTypeId === type.id}
        onChange={() => update({ activityTypeId: type.id, dynamicId: "", peoplePerGroup: "", durationMinutes: "", dueDate: "" })} />
      <span>
        <strong>{type.titulo}</strong>{!type.requiereRubrica && <span className="tag">Sin rúbrica</span>}
        <small>{type.descripcion}</small>
      </span>
    </label>)}
  </fieldset>
  {selected && selected.dinamicas.length > 0 && <fieldset className="type-options">
    <legend className="field">Dinámica</legend>
    {selected.dinamicas.map((item) => <label key={item.id} className={`type-option${draft.dynamicId === item.id ? " selected" : ""}`}>
      <input type="radio" name="dynamic" value={item.id} checked={draft.dynamicId === item.id}
        onChange={() => update({ dynamicId: item.id, peoplePerGroup: "" })} />
      <span><strong>{item.titulo}</strong><small>{item.descripcion}</small></span>
    </label>)}
  </fieldset>}
  {dynamic?.pidePersonas && <label className="field">Cantidad de personas por grupo
    <small>Entre {options.limits.peopleMin} y {options.limits.peopleMax}. El agente definirá un rol para cada persona.</small>
    <input type="number" min={options.limits.peopleMin} max={options.limits.peopleMax} step={1} value={draft.peoplePerGroup}
      onChange={(event) => update({ peoplePerGroup: event.target.value })} required />
  </label>}
  </>;
}

/** Paso 2: contenido, indicaciones para el agente, modalidad y duración o fecha límite (según el tipo). */
export function ContentStep({ draft, update, options, type }: OptionsProps & { type?: ActivityTypeOption }) {
  const { limits, course, modalities } = options;
  return <>
    <label className="field">Contenido del programa
      <select value={draft.contentIndex} onChange={(event) => update({ contentIndex: event.target.value })} required>
        <option value="">Selecciona un contenido…</option>
        {course.contents.map((content, index) => <option key={index} value={index}>{content}</option>)}
      </select>
    </label>
    <label className="field">Descripción general de la actividad
      <small>Instrucciones para el Agente de Actividades: qué quieres lograr, contexto, nivel de los estudiantes. ({limits.descriptionMin}–{limits.descriptionMax} caracteres)</small>
      <textarea value={draft.activityDescription} maxLength={limits.descriptionMax}
        onChange={(event) => update({ activityDescription: event.target.value })} required />
    </label>
    <div className="field-grid">
      <label className="field">Modalidad
        <select value={draft.modality} onChange={(event) => update({ modality: event.target.value })} required>
          <option value="">Selecciona…</option>
          {modalities.map((modality) => <option key={modality} value={modality}>{modality}</option>)}
        </select>
      </label>
      {type?.pideDuracion && <label className="field">Duración de la actividad (minutos)
        <input type="number" min={limits.durationMin} max={limits.durationMax} step={1} value={draft.durationMinutes}
          onChange={(event) => update({ durationMinutes: event.target.value })} required />
      </label>}
      {type?.pideFechaEntrega && <label className="field">Fecha límite de entrega
        <input type="datetime-local" value={draft.dueDate} onChange={(event) => update({ dueDate: event.target.value })} required />
      </label>}
    </div>
  </>;
}
