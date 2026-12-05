import { runActivityFlow } from "../../../../../modules/shared/server/activityFlow";
import { acquireGenerationSlot, errorResponse, flowResponse, guardRequest, isUuid, readJson } from "../../../../../modules/shared/server/requestGuards";

export const runtime = "nodejs";
export const maxDuration = 300;

/** Reutiliza el paso «Rúbrica» del wizard: regenera solo la rúbrica de una actividad guardada. */
export async function POST(request: Request, { params }: { params: Promise<{ activityId: string }> }) {
  const guard = await guardRequest(request, { mutation: true });
  if (guard.error) return guard.error;
  const { activityId } = await params;
  if (!isUuid(activityId)) return errorResponse(404, "Actividad no encontrada");
  const parsed = await readJson(request, 8_000);
  if ("error" in parsed) return parsed.error;
  const slot = acquireGenerationSlot(guard.owner);
  if ("error" in slot) return slot.error;
  let usedAgents = true;
  try {
    const result = await runActivityFlow("regenerate-rubric", guard.owner, { activityId, rubric: parsed.body.rubric });
    usedAgents = result.ok || !["validation", "not_found"].includes(result.code);
    return flowResponse(result);
  } finally {
    slot.release(usedAgents);
  }
}
