import { runActivityFlow } from "../../../../modules/shared/server/activityFlow";
import { errorResponse, flowResponse, guardRequest, isUuid, readJson } from "../../../../modules/shared/server/requestGuards";

export const runtime = "nodejs";
type Context = { params: Promise<{ activityId: string }> };

async function prepare(request: Request, context: Context, mutation: boolean) {
  const guard = await guardRequest(request, { mutation });
  if (guard.error) return { error: guard.error };
  const { activityId } = await context.params;
  if (!isUuid(activityId)) return { error: errorResponse(404, "Actividad no encontrada") };
  return { owner: guard.owner, activityId };
}

export async function GET(request: Request, context: Context) {
  const target = await prepare(request, context, false);
  if (target.error) return target.error;
  return flowResponse(await runActivityFlow("get", target.owner, { activityId: target.activityId }));
}

export async function POST(request: Request, context: Context) {
  const target = await prepare(request, context, true);
  if (target.error) return target.error;
  const parsed = await readJson(request, 32_000);
  if ("error" in parsed) return parsed.error;
  return flowResponse(await runActivityFlow("regenerate", target.owner, {
    activityId: target.activityId, request: parsed.body.request,
  }));
}

export async function PUT(request: Request, context: Context) {
  const target = await prepare(request, context, true);
  if (target.error) return target.error;
  const parsed = await readJson(request, 150_000);
  if ("error" in parsed) return parsed.error;
  return flowResponse(await runActivityFlow("update", target.owner, { activityId: target.activityId, document: parsed.body.document }));
}

export async function DELETE(request: Request, context: Context) {
  const target = await prepare(request, context, true);
  if (target.error) return target.error;
  const result = await runActivityFlow<{ deleted: boolean }>("delete", target.owner, { activityId: target.activityId });
  if (result.ok && !result.data.deleted) return errorResponse(404, "Actividad no encontrada");
  return flowResponse(result);
}
