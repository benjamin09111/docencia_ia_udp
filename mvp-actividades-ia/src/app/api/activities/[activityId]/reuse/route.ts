import { figureRoute } from "../../../../../modules/shared/server/figureRoute";

export const runtime = "nodejs";
export const maxDuration = 300;

/** Copia la actividad o crea una versión nueva a partir de ella. La original no se modifica. */
export const POST = figureRoute("reuse", ["mode", "courseId", "contentIndex", "modality", "durationMinutes", "dueDate", "changes", "keepImages", "keepSections"], 201);
