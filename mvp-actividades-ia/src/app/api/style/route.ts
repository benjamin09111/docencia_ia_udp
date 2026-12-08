import { runActivityFlow } from "../../../modules/shared/server/activityFlow";
import { acquireGenerationSlot, errorResponse, flowResponse, guardRequest, readJson } from "../../../modules/shared/server/requestGuards";

export const runtime = "nodejs";
export const maxDuration = 300;

const maxTotalSize = 7 * 1024 * 1024;

/** «Mi agente»: aprende de archivos y actividades elegidas. Los archivos no se guardan. */
export async function POST(request: Request) {
  const guard = await guardRequest(request, { mutation: true });
  if (guard.error) return guard.error;
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("multipart/form-data")) {
    return errorResponse(415, "Formato de solicitud no soportado");
  }
  const tooBig = "Los archivos deben sumar como máximo 7 MB.";
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (!declared || declared > maxTotalSize + 64_000) return errorResponse(413, tooBig);
  const form = await request.formData().catch(() => null);
  if (!form) return errorResponse(400, "Solicitud inválida");
  const uploads = form.getAll("file").filter((item): item is File => item instanceof File && item.size > 0);
  if (uploads.reduce((total, file) => total + file.size, 0) > maxTotalSize) return errorResponse(413, tooBig);
  const files = await Promise.all(uploads.map(async (file) => ({ filename: file.name, data: Buffer.from(await file.arrayBuffer()).toString("base64") })));
  const slot = acquireGenerationSlot(guard.owner);
  if ("error" in slot) return slot.error;
  let usedAgents = false;
  try {
    const result = await runActivityFlow("style-learn", guard.owner, { activityIds: form.getAll("activityId"), files });
    usedAgents = result.ok || result.code !== "validation";
    return flowResponse(result);
  } finally {
    slot.release(usedAgents);
  }
}

export async function PUT(request: Request) {
  const guard = await guardRequest(request, { mutation: true });
  if (guard.error) return guard.error;
  const parsed = await readJson(request, 16_000);
  if ("error" in parsed) return parsed.error;
  return flowResponse(await runActivityFlow("style-save", guard.owner, { rules: parsed.body.rules, enabled: parsed.body.enabled }));
}

export async function DELETE(request: Request) {
  const guard = await guardRequest(request, { mutation: true });
  if (guard.error) return guard.error;
  return flowResponse(await runActivityFlow("style-delete", guard.owner));
}
