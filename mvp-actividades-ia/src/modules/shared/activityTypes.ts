/** Contratos compartidos del módulo de actividades (reflejan agents/activities/schemas.py). */

export type DynamicOption = { id: string; titulo: string; descripcion: string; pidePersonas: boolean };
export type ActivityTypeOption = {
  id: string; titulo: string; descripcion: string; requiereRubrica: boolean; dinamicas: DynamicOption[];
  /** Prueba, Laboratorio y Recreativa piden duración; Tarea e Investigación, fecha límite de entrega. */
  pideDuracion: boolean; pideFechaEntrega: boolean;
};

export type WizardLimits = {
  descriptionMin: number; descriptionMax: number; durationMin: number; durationMax: number;
  totalPointsMin: number; totalPointsMax: number; passPercentMin: number; passPercentMax: number;
  criteriaMin: number; criteriaMax: number; levelsMin: number; levelsMax: number; levelNameMax: number; rubricGuidanceMax: number;
  peopleMin: number; peopleMax: number;
};

export type WizardOptions = {
  course: { id: string; name: string; code: string | null; contents: string[] };
  activityTypes: ActivityTypeOption[];
  modalities: string[];
  limits: WizardLimits;
};

export type GenerationRequest = {
  courseId: string;
  contentIndex: number;
  activityDescription: string;
  activityTypeId: string;
  dynamicId: string | null;
  peoplePerGroup: number | null;
  modality: string;
  durationMinutes: number | null;
  /** AAAA-MM-DDTHH:MM (hora local). */
  dueDate: string | null;
  rubric: RubricParams | null;
};

export type RubricParams = { totalPoints: number; passPercent: number; criteriaCount: number; levelCount: number; guidance: string };

export type ActivityStep = { paso: number; titulo: string; descripcion: string; minutos: number };
export type RubricLevel = { id: string; nombre: string; porcentaje: number };
export type RubricCriterion = { id: string; nombre: string; descripcion: string; puntaje: number; descriptores: Record<string, string> };

export type TeacherGuide = { preparacion: string[]; pasos: ActivityStep[]; cierre: string };
export type StudentHandout = { presentacion: string; secciones: { titulo: string; contenido: string }[]; instrucciones: string[]; entrega: string; consideraciones?: string[] };
export type ActivityRubric = { puntajeTotal: number; exigencia: number; puntajeAprobacion: number; niveles: RubricLevel[]; criterios: RubricCriterion[] };

/** Tres partes separadas: guía docente (solo pantalla), entregable del estudiante (PDF) y rúbrica. */
export type ActivityDocument = {
  actividad: {
    titulo: string; objetivo: string; contenido: string;
    tipo: { id: string; nombre: string; dinamica?: { id: string; nombre: string } }; personasPorGrupo?: number | null;
    modalidad: string; duracionMinutos: number | null; fechaEntrega?: string | null;
  };
  /** Solo en tipos con guía (Recreativa). No se exporta a PDF. */
  guiaDocente: TeacherGuide | null;
  /** Ausente en actividades creadas con el formato anterior. */
  entregable?: StudentHandout;
  /** null en actividades que no se califican (Recreativa). */
  rubrica: ActivityRubric | null;
};

export type ActivitySummary = { id: string; courseId: string; title: string; createdAt: string; updatedAt: string };
export type StoredActivity = ActivitySummary & { document: ActivityDocument; rubricParams: RubricParams | null };
