import "server-only";
import { runActivityFlow, type FlowCommand } from "./activityFlow";
import { acquireGenerationSlot, errorResponse, flowResponse, guardRequest, isUuid, readJson } from "./requestGuards";

type Context = { params: Promise<{ activityId: string }> };

/** Ruta común de las acciones sobre una actividad (figuras, reutilizar): sesión, mismo origen, límite de ritmo y solo los campos esperados. */
export function figureRoute(command: FlowCommand, fields: string[], successStatus = 200) {
  return async function POST(request: Request, { params }: Context) {
    const guard = await guardRequest(request, { mutation: true });
    if (guard.error) return guard.error;
    const { activityId } = await params;
    if (!isUuid(activityId)) return errorResponse(404, "Actividad no encontrada");
    const parsed = await readJson(request, 8_000);
    if ("error" in parsed) return parsed.error;
    const slot = acquireGenerationSlot(guard.owner);
    if ("error" in slot) return slot.error;
    let usedAgents = false;
    try {
      const payload = Object.fromEntries(fields.map((field) => [field, parsed.body[field]]));
      const result = await runActivityFlow(command, guard.owner, { ...payload, activityId });
      usedAgents = result.ok || result.code !== "validation";
      return flowResponse(result, successStatus);
    } finally {
      slot.release(usedAgents);
    }
  };
}
