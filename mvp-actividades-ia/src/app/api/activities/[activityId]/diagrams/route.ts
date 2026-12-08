import { figureRoute } from "../../../../../modules/shared/server/figureRoute";

export const runtime = "nodejs";
export const maxDuration = 180;

/** Diagrama con IA: queda como imagen de la actividad; se agrega al documento solo al guardar. */
export const POST = figureRoute("add-diagram", ["sectionIndex", "request", "diagramType"], 201);
