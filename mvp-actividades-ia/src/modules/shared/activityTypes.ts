/** Contratos compartidos del módulo de actividades (reflejan agents/activities/schemas.py). */

export type DynamicOption = { id: string; titulo: string; descripcion: string; pidePersonas: boolean };
export type ActivityTypeOption = {
  id: string; titulo: string; descripcion: string; requiereRubrica: boolean; dinamicas: DynamicOption[];
  /** Prueba, Laboratorio y Recreativa piden duración; Tarea e Investigación, fecha límite de entrega. */
  pideDuracion: boolean; pideFechaEntrega: boolean;
  /** Prueba, Tarea y Laboratorio: se indica cuántas preguntas tendrá y la rúbrica lleva una fila por cada una. */
  pideCantidadPreguntas: boolean; minutosPorPregunta: number | null;
};

/** Tipos con formato de prueba escrita: partes con puntaje, nombre y RUT. */
export const EXAM_TYPES = ["prueba_solemne", "examen"];

/** Tipos cuyas preguntas llevan pauta (respuesta esperada) exclusiva del docente. */
export const ANSWER_KEY_TYPES = [...EXAM_TYPES, "tarea", "laboratorio_practico"];

export type WizardLimits = {
  descriptionMin: number; descriptionMax: number; durationMin: number; durationMax: number;
  totalPointsMin: number; totalPointsMax: number; passPercentMin: number; passPercentMax: number;
  decimasMin: number; decimasMax: number; discountsMax: number;
  criteriaMin: number; criteriaMax: number; levelsMin: number; levelsMax: number; levelNameMax: number; rubricGuidanceMax: number;
  peopleMin: number; peopleMax: number;
  examQuestionCountMin: number; examQuestionCountMax: number; examQuestionPromptMax: number; defaultLevels: number;
};

export type WizardOptions = {
  course: { id: string; name: string; code: string | null; contents: string[] };
  activityTypes: ActivityTypeOption[];
  modalities: string[];
  limits: WizardLimits;
  /** Descuentos y condiciones habituales de la facultad, para agregarlos con un clic. */
  suggestedDiscounts: Discount[];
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
  genderReviewEnabled: boolean;
  examCreationMode: "general" | "detallada";
  examQuestionCount: number | null;
  examQuestionPrompts: string[];
  clarificationAnswers: ClarificationAnswer[];
  rubric: RubricParams | null;
};

export type ClarificationQuestion = { id: string; pregunta: string; porQue: string };
export type ClarificationAnswer = { questionId: string; answer: string };
export type ClarificationResult = { necesitaAclaraciones: boolean; preguntas: ClarificationQuestion[] };

export type Discount = { situacion: string; cambio: string };
export type RubricScale = "nota" | "decimas";
/** En «décimas» totalPoints es el máximo de décimas que se suma a la nota y no hay exigencia (passPercent = null). */
export type RubricParams = {
  scale: RubricScale; totalPoints: number; passPercent: number | null; criteriaCount: number | null; levelCount: number | null;
  guidance: string; discounts: Discount[]; discountsEnabled?: boolean;
  /** Prueba, Tarea y Laboratorio: peso en % de cada pregunta (una fila por pregunta) y filas extra; todo suma 100. */
  questionWeights?: number[]; extraCriteria?: ExtraCriterion[];
};
export type ExtraCriterion = { nombre: string; peso: number };

export type ActivityStep = { paso: number; titulo: string; descripcion: string; minutos: number };
export type RubricLevel = { id: string; nombre: string; porcentaje: number };
export type RubricCriterion = { id: string; nombre: string; descripcion: string; puntaje: number; grupo?: string; descriptores: Record<string, string> };

export type TeacherGuide = { preparacion: string[]; pasos: ActivityStep[]; cierre: string };
export type HandoutExample = { entrada: string; salida: string; explicacion?: string };
/** Referencia a una imagen privada de la actividad; el archivo vive en el almacén, no en el documento. */
export type SectionImage = { id: string; descripcion: string; leyenda?: string; tamano: "pequena" | "mediana" | "completa" };
export type HandoutSection = {
  imagenes?: SectionImage[];
  titulo: string; contenido: string; especificaciones?: string[]; ejemplos?: HandoutExample[];
  /** Solo pruebas: ítems a responder con su puntaje, y solución modelo (exclusiva del docente). */
  partes?: { texto: string; puntos: number }[]; pauta?: string;
};
export type StudentHandout = { presentacion: string; secciones: HandoutSection[]; instrucciones: string[]; entrega: string; consideraciones?: string[] };
export type ActivityRubric = {
  escala?: RubricScale; puntajeTotal: number; exigencia: number | null; puntajeAprobacion: number | null;
  niveles: RubricLevel[]; criterios: RubricCriterion[]; descuentos?: Discount[];
};
export type GenderFeedback = { enabled: boolean; hallazgos: string[]; correcciones: string[] };

export type Renewal = {
  origen: string; indicaciones: string;
  informe: { cambios: string[]; seMantiene: string[]; pendientes: string[] } | null;
};
export type ReuseOptions = {
  source: {
    id: string; courseId: string; title: string; tipo: string; contenido: string; modalidad: string;
    duracionMinutos: number | null; imagenes: number; secciones: string[]; pideDuracion: boolean; pideFechaEntrega: boolean;
  };
  courses: { id: string; name: string; code: string | null; contents: string[] }[];
  modalities: string[];
  limits: { durationMin: number; durationMax: number; changesMax: number };
};

export type StyleGuide = { reglas: string[]; activa: boolean; fuentes: string[]; actualizada: string };
export type StyleOptions = {
  guide: StyleGuide | null;
  activities: { id: string; title: string; course: string }[];
  limits: { files: number; activities: number; rules: number; ruleChars: number };
};

export type LogoOptions = {
  platform: { id: string; nombre: string }[]; own: { id: string; nombre: string }[]; selected: string; limit: number;
};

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
  genderFeedback?: GenderFeedback;
  /** Solo en versiones creadas a partir de otra actividad. No se exporta. */
  renovacion?: Renewal;
  /** Solo en actividades importadas desde un archivo. No se exporta. */
  importacion?: { archivo: string; avisos: string[] };
  /** Generada usando la guía de estilo del docente («Mi agente»). */
  conEstilo?: boolean;
};

export type ActivitySummary = { id: string; courseId: string; title: string; createdAt: string; updatedAt: string };
export type ActivityWizardParams = {
  contentIndex: number | null; description: string | null; activityTypeId: string | null; dynamicId: string | null;
  peoplePerGroup: number | null; modality: string | null; durationMinutes: number | null; dueDate: string | null;
  genderReviewEnabled: boolean;
  examCreationMode: "general" | "detallada"; examQuestionCount: number | null; examQuestionPrompts: string[];
};
export type StoredActivity = ActivitySummary & {
  document: ActivityDocument; rubricParams: RubricParams | null; wizardParams: ActivityWizardParams;
};
