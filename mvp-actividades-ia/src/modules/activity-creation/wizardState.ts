import { ANSWER_KEY_TYPES, EXAM_TYPES, type ActivityTypeOption, type ClarificationAnswer, type Discount, type ExtraCriterion, type GenerationRequest, type RubricParams, type RubricScale, type StoredActivity, type WizardLimits } from "../shared/activityTypes";
import { evenWeights, weightsError, weightsFromSections } from "./weightMath";

/** Estado del wizard: todo parte vacío; el docente define cada parámetro. */
export type WizardDraft = {
  contentIndex: string; activityDescription: string; activityTypeId: string; dynamicId: string; peoplePerGroup: string;
  modality: string; durationMinutes: string; dueDate: string; genderReviewEnabled: boolean;
  scale: RubricScale | ""; totalPoints: string; passPercent: string; criteriaCount: string; levelCount: string; guidance: string;
  discounts: Discount[]; discountsEnabled: boolean;
  clarificationAnswers: ClarificationAnswer[];
  examCreationMode: "general" | "detallada"; examQuestionCount: string; examQuestionPrompts: string[];
  /** Prueba, Tarea y Laboratorio: peso en % de cada pregunta en la rúbrica y filas extra (todo suma 100). */
  questionWeights: number[]; extraCriteria: ExtraCriterion[];
};

export const emptyDraft: WizardDraft = {
  contentIndex: "", activityDescription: "", activityTypeId: "", dynamicId: "", peoplePerGroup: "", modality: "", durationMinutes: "", dueDate: "", genderReviewEnabled: true,
  scale: "nota", totalPoints: "60", passPercent: "50", criteriaCount: "", levelCount: "", guidance: "", discounts: [], discountsEnabled: false, clarificationAnswers: [],
  examCreationMode: "general", examQuestionCount: "", examQuestionPrompts: [], questionWeights: [], extraCriteria: [],
};

export function draftFromActivity(activity: StoredActivity): WizardDraft {
  const params = activity.wizardParams;
  const rubric = activity.rubricParams;
  const sections = activity.document.entregable?.secciones ?? [];
  const typeId = params.activityTypeId ?? activity.document.actividad.tipo.id;
  const count = ANSWER_KEY_TYPES.includes(typeId) ? params.examQuestionCount || sections.length : 0;
  const saved = rubric?.questionWeights?.length === count ? rubric : null;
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
    examQuestionCount: count ? String(count) : "",
    examQuestionPrompts: params.examQuestionPrompts ?? [],
    questionWeights: saved?.questionWeights ?? (EXAM_TYPES.includes(typeId) ? weightsFromSections(sections) : evenWeights(count)),
    extraCriteria: saved?.extraCriteria ?? [],
  };
}

export type StepProps = { draft: WizardDraft; update: (patch: Partial<WizardDraft>) => void };
export type WizardStep = "type" | "dynamic" | "content" | "rubric" | "clarifications" | "review";

/** Errores mínimos antes de avanzar; la validación definitiva ocurre en el servidor. */
export function stepError(step: WizardStep, draft: WizardDraft, type?: ActivityTypeOption, limits?: WizardLimits): string {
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
    if (type?.pideCantidadPreguntas) return questionsError(draft, type, limits);
  }
  if (step === "rubric") return rubricError(draft, type);
  return "";
}

/** Cantidad de preguntas (obligatoria en Prueba, Tarea y Laboratorio) y, en creación detallada, una indicación por pregunta. */
function questionsError(draft: WizardDraft, type: ActivityTypeOption, limits?: WizardLimits): string {
  const count = Number(draft.examQuestionCount);
  const max = limits?.examQuestionCountMax ?? 10;
  if (!draft.examQuestionCount || !Number.isInteger(count) || count < 1 || count > max) return `Indica cuántas preguntas tendrá (de 1 a ${max}).`;
  const allowed = type.minutosPorPregunta && draft.durationMinutes ? Math.floor(Number(draft.durationMinutes) / type.minutosPorPregunta) : max;
  if (count > Math.max(allowed, 1)) return `Con ${draft.durationMinutes} minutos caben como máximo ${Math.max(allowed, 1)} preguntas (una cada ${type.minutosPorPregunta} minutos).`;
  if (draft.examCreationMode === "detallada" && (draft.examQuestionPrompts.length !== count || draft.examQuestionPrompts.some((item) => item.trim().length < 5))) {
    return "Completa la indicación de cada pregunta detallada.";
  }
  return "";
}

function rubricError(draft: WizardDraft, type?: ActivityTypeOption): string {
  if (!draft.scale) return "Elige cómo se expresa la evaluación: nota o décimas.";
  if (!draft.totalPoints || (draft.scale === "nota" && !draft.passPercent)) return "Completa el puntaje y la exigencia de la rúbrica.";
  if (type?.pideCantidadPreguntas) return weightsError(draft.questionWeights, draft.extraCriteria);
  return "";
}

export function toRubricParams(draft: WizardDraft, weighted = false): RubricParams {
  const decimas = draft.scale === "decimas";
  return {
    ...(weighted ? { questionWeights: draft.questionWeights, extraCriteria: draft.extraCriteria.map((item) => ({ nombre: item.nombre.trim(), peso: item.peso })) } : {}),
    scale: draft.scale === "decimas" ? "decimas" : "nota",
    totalPoints: Number(draft.totalPoints),
    passPercent: decimas ? null : Number(draft.passPercent),
    discounts: draft.discounts.map((item) => ({ situacion: item.situacion.trim(), cambio: item.cambio.trim() })),
    criteriaCount: weighted ? draft.questionWeights.length + draft.extraCriteria.length : draft.criteriaCount ? Number(draft.criteriaCount) : null,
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
    examCreationMode: type.pideCantidadPreguntas ? draft.examCreationMode : "general",
    examQuestionCount: type.pideCantidadPreguntas ? Number(draft.examQuestionCount) : null,
    examQuestionPrompts: type.pideCantidadPreguntas && draft.examCreationMode === "detallada" ? draft.examQuestionPrompts : [],
    rubric: type.requiereRubrica ? toRubricParams(draft, type.pideCantidadPreguntas) : null,
  };
}
