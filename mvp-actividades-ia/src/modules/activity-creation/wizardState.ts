import type { ActivityTypeOption, Discount, GenerationRequest, RubricParams, RubricScale } from "../shared/activityTypes";

/** Estado del wizard: todo parte vacío; el docente define cada parámetro. */
export type WizardDraft = {
  contentIndex: string; activityDescription: string; activityTypeId: string; dynamicId: string; peoplePerGroup: string;
  modality: string; durationMinutes: string; dueDate: string;
  scale: RubricScale | ""; totalPoints: string; passPercent: string; criteriaCount: string; levelCount: string; guidance: string;
  discounts: Discount[];
};

export const emptyDraft: WizardDraft = {
  contentIndex: "", activityDescription: "", activityTypeId: "", dynamicId: "", peoplePerGroup: "", modality: "", durationMinutes: "", dueDate: "",
  scale: "", totalPoints: "", passPercent: "", criteriaCount: "", levelCount: "", guidance: "", discounts: [],
};

export type StepProps = { draft: WizardDraft; update: (patch: Partial<WizardDraft>) => void };

/** Errores mínimos antes de avanzar; la validación definitiva ocurre en el servidor. */
export function stepError(step: number, draft: WizardDraft, type?: ActivityTypeOption): string {
  if (step === 0) {
    if (!draft.activityTypeId) return "Elige el tipo de actividad.";
    const dynamic = type?.dinamicas.find((item) => item.id === draft.dynamicId);
    if (type?.dinamicas.length && !dynamic) return "Elige la dinámica.";
    if (dynamic?.pidePersonas && !draft.peoplePerGroup) return "Indica la cantidad de personas por grupo.";
  }
  if (step === 1) {
    if (!draft.contentIndex || !draft.activityDescription.trim() || !draft.modality) return "Completa contenido, descripción y modalidad.";
    if (type?.pideDuracion && !draft.durationMinutes) return "Indica la duración de la actividad.";
    if (type?.pideFechaEntrega && !draft.dueDate) return "Indica la fecha límite de entrega.";
  }
  if (step === 2) return rubricError(draft);
  return "";
}

function rubricError(draft: WizardDraft): string {
  if (!draft.scale) return "Elige cómo se expresa la evaluación: nota o décimas.";
  if (!draft.totalPoints || !draft.criteriaCount || !draft.levelCount || (draft.scale === "nota" && !draft.passPercent)) return "Completa los parámetros de la rúbrica.";
  if (draft.discounts.some((item) => !item.situacion.trim() || !item.cambio.trim())) return "Completa o quita las filas vacías de descuentos y condiciones.";
  return "";
}

export function toRubricParams(draft: WizardDraft): RubricParams {
  const decimas = draft.scale === "decimas";
  return {
    scale: draft.scale === "decimas" ? "decimas" : "nota",
    totalPoints: Number(draft.totalPoints),
    passPercent: decimas ? null : Number(draft.passPercent),
    discounts: draft.discounts.map((item) => ({ situacion: item.situacion.trim(), cambio: item.cambio.trim() })),
    criteriaCount: Number(draft.criteriaCount),
    levelCount: Number(draft.levelCount),
    guidance: draft.guidance,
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
    rubric: type.requiereRubrica ? toRubricParams(draft) : null,
  };
}
