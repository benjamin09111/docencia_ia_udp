import type { ActivityTypeOption, ClarificationAnswer, Discount, GenerationRequest, RubricParams, RubricScale, StoredActivity } from "../shared/activityTypes";

/** Estado del wizard: todo parte vacío; el docente define cada parámetro. */
export type WizardDraft = {
  contentIndex: string; activityDescription: string; activityTypeId: string; dynamicId: string; peoplePerGroup: string;
  modality: string; durationMinutes: string; dueDate: string; genderReviewEnabled: boolean;
  scale: RubricScale | ""; totalPoints: string; passPercent: string; criteriaCount: string; levelCount: string; guidance: string;
  discounts: Discount[]; discountsEnabled: boolean;
  clarificationAnswers: ClarificationAnswer[];
  examCreationMode: "general" | "detallada"; examQuestionCount: string; examQuestionPrompts: string[];
};

export const emptyDraft: WizardDraft = {
  contentIndex: "", activityDescription: "", activityTypeId: "", dynamicId: "", peoplePerGroup: "", modality: "", durationMinutes: "", dueDate: "", genderReviewEnabled: true,
  scale: "nota", totalPoints: "60", passPercent: "50", criteriaCount: "", levelCount: "", guidance: "", discounts: [], discountsEnabled: false, clarificationAnswers: [],
  examCreationMode: "general", examQuestionCount: "", examQuestionPrompts: [],
};

export function draftFromActivity(activity: StoredActivity): WizardDraft {
  const params = activity.wizardParams;
  const rubric = activity.rubricParams;
  return {
    ...emptyDraft,
    contentIndex: params.contentIndex === null ? "" : String(params.contentIndex),
    activityDescription: params.description ?? "",
    activityTypeId: params.activityTypeId ?? activity.document.actividad.tipo.id,
    dynamicId: params.dynamicId ?? activity.document.actividad.tipo.dinamica?.id ?? "",
    peoplePerGroup: params.peoplePerGroup === null ? "" : String(params.peoplePerGroup),
    modality: params.modality ?? activity.document.actividad.modalidad,
    durationMinutes: params.durationMinutes === null ? "" : String(params.durationMinutes),
    dueDate: params.dueDate ?? activity.document.actividad.fechaEntrega ?? "",
    genderReviewEnabled: params.genderReviewEnabled ?? true,
    scale: rubric?.scale ?? "",
    totalPoints: rubric ? String(rubric.totalPoints) : "",
    passPercent: rubric?.passPercent === null || !rubric ? "" : String(rubric.passPercent),
    criteriaCount: rubric?.criteriaCount === null || !rubric ? "" : String(rubric.criteriaCount),
    levelCount: rubric?.levelCount === null || !rubric ? "" : String(rubric.levelCount),
    guidance: rubric?.guidance ?? "",
    discounts: rubric?.discounts ?? [],
    discountsEnabled: rubric?.discountsEnabled ?? Boolean(rubric?.discounts?.length),
    clarificationAnswers: [],
    examCreationMode: params.examCreationMode ?? "general",
    examQuestionCount: params.examQuestionCount === null ? "" : String(params.examQuestionCount ?? ""),
    examQuestionPrompts: params.examQuestionPrompts ?? [],
  };
}

export type StepProps = { draft: WizardDraft; update: (patch: Partial<WizardDraft>) => void };
export type WizardStep = "type" | "dynamic" | "content" | "rubric" | "clarifications" | "review";

/** Errores mínimos antes de avanzar; la validación definitiva ocurre en el servidor. */
export function stepError(step: WizardStep, draft: WizardDraft, type?: ActivityTypeOption): string {
  if (step === "type" && !draft.activityTypeId) return "Elige el tipo de actividad.";
  if (step === "dynamic") {
    const dynamic = type?.dinamicas.find((item) => item.id === draft.dynamicId);
    if (!dynamic) return "Elige la dinámica.";
    if (dynamic?.pidePersonas && !draft.peoplePerGroup) return "Indica la cantidad de personas por grupo.";
  }
  if (step === "content") {
    if (!draft.contentIndex || !draft.activityDescription.trim() || !draft.modality) return "Completa contenido, descripción y modalidad.";
    if (type?.pideDuracion && !draft.durationMinutes) return "Indica la duración de la actividad.";
    if (type?.pideFechaEntrega && !draft.dueDate) return "Indica la fecha límite de entrega.";
    if (type?.id === "prueba_solemne" && draft.examCreationMode === "detallada") {
      const count = Number(draft.examQuestionCount);
      if (!Number.isInteger(count) || count < 1 || count > 10) return "Indica una cantidad válida de preguntas.";
      if (draft.examQuestionPrompts.length !== count || draft.examQuestionPrompts.some((item) => item.trim().length < 5)) {
        return "Completa la indicación de cada pregunta detallada.";
      }
    }
  }
  if (step === "rubric") return rubricError(draft);
  return "";
}

function rubricError(draft: WizardDraft): string {
  if (!draft.scale) return "Elige cómo se expresa la evaluación: nota o décimas.";
  if (!draft.totalPoints || (draft.scale === "nota" && !draft.passPercent)) return "Completa el puntaje y la exigencia de la rúbrica.";
  return "";
}

export function toRubricParams(draft: WizardDraft): RubricParams {
  const decimas = draft.scale === "decimas";
  return {
    scale: draft.scale === "decimas" ? "decimas" : "nota",
    totalPoints: Number(draft.totalPoints),
    passPercent: decimas ? null : Number(draft.passPercent),
    discounts: draft.discounts.map((item) => ({ situacion: item.situacion.trim(), cambio: item.cambio.trim() })),
    criteriaCount: draft.criteriaCount ? Number(draft.criteriaCount) : null,
    levelCount: draft.levelCount ? Number(draft.levelCount) : null,
    guidance: draft.guidance,
    discountsEnabled: draft.discountsEnabled,
  };
}

export function toRequest(courseId: string, draft: WizardDraft, type: ActivityTypeOption): GenerationRequest {
  return {
    courseId,
    contentIndex: Number(draft.contentIndex),
    activityDescription: draft.activityDescription,
    activityTypeId: draft.activityTypeId,
    dynamicId: draft.dynamicId || null,
    peoplePerGroup: draft.peoplePerGroup ? Number(draft.peoplePerGroup) : null,
    modality: draft.modality,
    durationMinutes: type.pideDuracion ? Number(draft.durationMinutes) : null,
    dueDate: type.pideFechaEntrega ? draft.dueDate : null,
    genderReviewEnabled: draft.genderReviewEnabled,
    clarificationAnswers: draft.clarificationAnswers,
    examCreationMode: draft.examCreationMode,
    examQuestionCount: draft.examCreationMode === "detallada" ? Number(draft.examQuestionCount) : null,
    examQuestionPrompts: draft.examCreationMode === "detallada" ? draft.examQuestionPrompts : [],
    rubric: type.requiereRubrica ? toRubricParams(draft) : null,
  };
}
