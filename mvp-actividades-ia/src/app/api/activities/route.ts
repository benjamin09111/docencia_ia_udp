import { runActivityFlow } from "../../../modules/shared/server/activityFlow";
import { acquireGenerationSlot, errorResponse, flowResponse, guardRequest, isUuid, readJson } from "../../../modules/shared/server/requestGuards";

export const runtime = "nodejs";
export const maxDuration = 300;

export async function GET(request: Request) {
  const guard = await guardRequest(request, { mutation: false });
  if (guard.error) return guard.error;
  const courseId = new URL(request.url).searchParams.get("courseId");
  if (!isUuid(courseId)) return errorResponse(400, "Curso inválido");
  return flowResponse(await runActivityFlow("list", guard.owner, { courseId }));
}

/** Genera una actividad con los agentes (Actividades → Rúbricas) y la guarda. */
export async function POST(request: Request) {
  const guard = await guardRequest(request, { mutation: true });
  if (guard.error) return guard.error;
  const parsed = await readJson(request, 32_000);
  if ("error" in parsed) return parsed.error;
  const slot = acquireGenerationSlot(guard.owner);
  if ("error" in slot) return slot.error;
  let usedAgents = true;
  try {
    const result = await runActivityFlow("generate", guard.owner, { request: parsed.body.request });
    usedAgents = result.ok || !["validation", "not_found"].includes(result.code);
    return flowResponse(result, 201);
  } finally {
    slot.release(usedAgents);
  }
}
