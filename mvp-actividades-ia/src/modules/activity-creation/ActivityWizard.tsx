"use client";

import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import type { StoredActivity, WizardOptions } from "../shared/activityTypes";
import { ContentStep, TypeStep } from "./ContentAndTypeSteps";
import { RubricStep } from "./RubricStep";
import { emptyDraft, stepError, toRequest, type WizardDraft } from "./wizardState";

export function ActivityWizard({ options }: { options: WizardOptions }) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<WizardDraft>(emptyDraft);
  const [error, setError] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const update = useCallback((patch: Partial<WizardDraft>) => setDraft((current) => ({ ...current, ...patch })), []);
  const selectedType = options.activityTypes.find((type) => type.id === draft.activityTypeId);
  const withRubric = selectedType?.requiereRubrica ?? true;
  const steps = withRubric ? ["1. Tipo de actividad", "2. Contenido", "3. Rúbrica"] : ["1. Tipo de actividad", "2. Contenido"];
  const lastStep = steps.length - 1;

  function next() {
    const message = stepError(step, draft, selectedType);
    setError(message);
    if (!message) setStep((current) => current + 1);
  }

  async function generate() {
    const message = stepError(step, draft, selectedType);
    setError(message);
    if (message || !selectedType) return;
    setIsGenerating(true);
    try {
      const response = await fetch("/api/activities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ request: toRequest(options.course.id, draft, selectedType) }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(typeof body.error === "string" ? body.error : "No se pudo generar la actividad.");
      router.push(`/courses/${options.course.id}/activities/${(body as StoredActivity).id}`);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "No se pudo generar la actividad.");
      setIsGenerating(false);
    }
  }

  if (!options.course.contents.length) {
    return <div className="activity-card"><p>Este curso no tiene contenidos identificados en su programa, por lo que no se pueden crear actividades.</p></div>;
  }

  return <>
    <ol className="wizard-steps">{steps.map((label, index) =>
      <li key={label} className={index === step ? "current" : index < step ? "done" : ""}>{label}</li>)}</ol>
    <div className="activity-card">
      {step === 0 && <TypeStep draft={draft} update={update} options={options} />}
      {step === 1 && <ContentStep draft={draft} update={update} options={options} type={selectedType} />}
      {step === 2 && withRubric && <RubricStep draft={draft} update={update} limits={options.limits} suggested={options.suggestedDiscounts} />}
      {error && <p className="notice error" role="alert">{error}</p>}
      <div className="wizard-actions">
        <button className="button secondary" onClick={() => { setError(""); setStep((current) => current - 1); }} disabled={step === 0 || isGenerating}>Anterior</button>
        {step < lastStep
          ? <button className="button primary" onClick={next}>Siguiente</button>
          : <button className="button primary" onClick={generate} disabled={isGenerating}>
            {isGenerating ? "Generando…" : withRubric ? "Generar actividad y rúbrica" : "Generar actividad"}</button>}
      </div>
      {isGenerating && <div className="generation-status" role="status">
        <div className="loading-track"><span /></div>
        <span>{withRubric
          ? "El Agente de Actividades diseña la actividad y luego el Agente de Rúbricas construye la rúbrica. Puede tardar hasta un minuto."
          : "El Agente de Actividades está diseñando la actividad."}</span>
      </div>}
    </div>
  </>;
}
