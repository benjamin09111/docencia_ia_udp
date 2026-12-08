import { figureRoute } from "../../../../../modules/shared/server/figureRoute";

export const runtime = "nodejs";
export const maxDuration = 160;

/** Propone preguntas sobre una imagen de la actividad. No modifica nada. */
export const POST = figureRoute("image-questions", ["sectionIndex", "imageId", "count", "focus"]);
