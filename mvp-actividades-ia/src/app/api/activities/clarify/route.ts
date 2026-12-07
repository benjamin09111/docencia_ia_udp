import { runActivityFlow } from "../../../../modules/shared/server/activityFlow";
import { acquireGenerationSlot, errorResponse, flowResponse, guardRequest, readJson } from "../../../../modules/shared/server/requestGuards";

export const runtime = "nodejs";
export const maxDuration = 45;

/** Ejecuta solo el agente liviano de aclaraciones; no crea ni modifica actividades. */
export async function POST(request: Request) {
  const guard = await guardRequest(request, { mutation: true });
  if (guard.error) return guard.error;
  const parsed = await readJson(request, 32_000);
  if ("error" in parsed) return parsed.error;
  const slot = acquireGenerationSlot(guard.owner);
  if ("error" in slot) return slot.error;
  try {
    return flowResponse(await runActivityFlow("clarify", guard.owner, { request: parsed.body.request }));
  } finally {
    slot.release(true);
  }
}
