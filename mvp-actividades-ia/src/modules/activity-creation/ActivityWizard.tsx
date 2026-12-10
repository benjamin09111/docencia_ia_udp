"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ClarificationResult, StoredActivity, WizardOptions } from "../shared/activityTypes";
import { ContentStep, DynamicStep, TypeStep } from "./ContentAndTypeSteps";
import { ClarificationStep } from "./ClarificationStep";
import { RubricStep } from "./RubricStep";
import { ReviewStep } from "./ReviewStep";
import { emptyDraft, stepError, toRequest, type WizardDraft, type WizardStep } from "./wizardState";

type Props = { options: WizardOptions; activityId?: string; initialDraft?: WizardDraft };

export function ActivityWizard({ options, activityId, initialDraft = emptyDraft }: Props) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<WizardDraft>(initialDraft);
  const [error, setError] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [reviewActivity, setReviewActivity] = useState<StoredActivity | null>(null);
  const [clarifications, setClarifications] = useState<ClarificationResult | null>(null);
  const flushEdits = useRef<(() => Promise<boolean>) | null>(null);
  const update = useCallback((patch: Partial<WizardDraft>) => setDraft((current) => ({ ...current, ...patch })), []);
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [step]);
  const selectedType = options.activityTypes.find((type) => type.id === draft.activityTypeId);
  const withRubric = selectedType?.requiereRubrica ?? true;
  const hasDynamic = selectedType?.id === "recreativa";
  const stepKinds: (WizardStep | "clarifications")[] = ["type", ...(hasDynamic ? ["dynamic" as const] : []), "content", ...(withRubric ? ["rubric" as const] : []), "clarifications", "review"];
  const steps = ["Tipo de actividad", ...(hasDynamic ? ["Dinámica"] : []), "Contenido", ...(withRubric ? ["Rúbrica"] : []), "Precisiones", "Revisión"];
  const currentStep = stepKinds[step];
  const lastStep = steps.length - 1;

  async function prepareReview(answers = draft.clarificationAnswers, stepAdvance = 1) {
    if (!selectedType) return;
    setIsGenerating(true);
    setError("");
    try {
      const response = await fetch(activityId ? `/api/activities/${activityId}` : "/api/activities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ request: toRequest(options.course.id, { ...draft, clarificationAnswers: answers }, selectedType) }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(typeof body.error === "string" ? body.error : "No se pudo generar la propuesta.");
      setReviewActivity(body as StoredActivity);
      setStep((current) => current + stepAdvance);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "No se pudo generar la propuesta.");
    } finally {
      setIsGenerating(false);
    }
  }

  async function askClarifications() {
    if (!selectedType) return;
    setIsGenerating(true);
    setError("");
    try {
      const response = await fetch("/api/activities/clarify", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ request: toRequest(options.course.id, draft, selectedType) }),
      });
      const body = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(typeof body.error === "string" ? body.error : "No se pudieron revisar las precisiones.");
      const result = body as ClarificationResult;
      setClarifications(result);
      if (!result.preguntas.length) {
        await prepareReview(draft.clarificationAnswers, 2);
      } else {
        setStep((current) => current + 1);
        setIsGenerating(false);
      }
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "No se pudieron revisar las precisiones.");
      setIsGenerating(false);
    }
  }

  function next() {
    const message = stepError(currentStep, draft, selectedType, options.limits);
    setError(message);
    if (message) return;
    if (stepKinds[step + 1] === "clarifications") void askClarifications();
    else setStep((current) => current + 1);
  }

  function goToPreviousStep(target: number) {
    if (target >= step || isGenerating) return;
    setError("");
    setStep(Math.max(0, target));
  }

  function previous() {
    if (step === 0 || isGenerating) return;
    setError("");
    setStep((current) => Math.max(0, current - 1));
  }

  async function confirmReview() {
    if (!reviewActivity) return;
    // Los cambios manuales se guardan solos; antes de salir se guarda lo que haya quedado pendiente.
    if (flushEdits.current && !(await flushEdits.current())) return setError("No se pudieron guardar tus últimos cambios. Revisa el aviso de la edición.");
    router.push(`/courses/${options.course.id}/activities/${reviewActivity.id}`);
    router.refresh();
  }

  function submitClarifications() {
    void prepareReview();
  }

  if (!options.course.contents.length) {
    return <div className="activity-card"><p>Este curso no tiene contenidos identificados en su programa, por lo que no se pueden crear actividades.</p></div>;
  }

  return <>
    <ol className="wizard-steps">{steps.map((label, index) =>
      <li key={label} className={index === step ? "current" : index < step ? "done" : ""}>
        {index < step
          ? <button className="wizard-step-button" type="button" onClick={() => goToPreviousStep(index)}
              aria-label={`Volver a ${label}`}>{label}</button>
          : label}
      </li>)}</ol>
    <div className="activity-card">
      {currentStep === "type" && <TypeStep draft={draft} update={update} options={options} />}
      {currentStep === "dynamic" && <DynamicStep draft={draft} update={update} options={options} />}
      {currentStep === "content" && <ContentStep draft={draft} update={update} options={options} type={selectedType} />}
      {currentStep === "rubric" && <RubricStep draft={draft} update={update} limits={options.limits} type={selectedType}
        labels={draft.examCreationMode === "detallada" ? draft.examQuestionPrompts.map((item, at) => `Pregunta ${at + 1}: ${item.slice(0, 50)}${item.length > 50 ? "…" : ""}`) : undefined} />}
      {currentStep === "clarifications" && clarifications && <ClarificationStep questions={clarifications.preguntas}
        answers={draft.clarificationAnswers} onChange={(clarificationAnswers) => update({ clarificationAnswers })}
        onSubmit={submitClarifications} onSkip={() => { update({ clarificationAnswers: [] }); void prepareReview([]); }} busy={isGenerating} />}
      {currentStep === "review" && reviewActivity && <ReviewStep activity={reviewActivity} onSaved={setReviewActivity} flushRef={flushEdits} />}
      {error && <p className="notice error" role="alert">{error}</p>}
      <div className="wizard-actions">
        <button type="button" className="button secondary" onClick={previous} disabled={step === 0 || isGenerating}>Anterior</button>
        {currentStep === "review"
          ? <button type="button" className="button primary" onClick={confirmReview} disabled={!reviewActivity}>Confirmar y abrir actividad</button>
          : step < lastStep
          ? <button type="button" className="button primary" onClick={next}>Siguiente</button>
          : null}
      </div>
      {isGenerating && <div className="generation-status" role="status">
        <div className="loading-track"><span /></div>
        <span>{currentStep === "clarifications" ? "Analizando si falta alguna precisión antes de generar." : "Los agentes están generando la propuesta para la etapa de Revisión."}</span>
      </div>}
    </div>
  </>;
}
