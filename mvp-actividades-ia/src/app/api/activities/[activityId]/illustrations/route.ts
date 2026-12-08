import { figureRoute } from "../../../../../modules/shared/server/figureRoute";

export const runtime = "nodejs";
export const maxDuration = 180;

/** Ilustración generada por un modelo de imagen a partir de la instrucción del docente. */
export const POST = figureRoute("add-illustration", ["request"], 201);
