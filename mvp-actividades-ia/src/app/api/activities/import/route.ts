import { runActivityFlow } from "../../../../modules/shared/server/activityFlow";
import { acquireGenerationSlot, errorResponse, flowResponse, guardRequest, isUuid } from "../../../../modules/shared/server/requestGuards";

export const runtime = "nodejs";
export const maxDuration = 300;

const maxFileSize = 5 * 1024 * 1024;

/** Importa un PDF o Word como actividad editable. El archivo no se guarda; Python valida su contenido. */
export async function POST(request: Request) {
  const guard = await guardRequest(request, { mutation: true });
  if (guard.error) return guard.error;
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("multipart/form-data")) {
    return errorResponse(415, "Formato de solicitud no soportado");
  }
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (!declared || declared > maxFileSize + 64_000) return errorResponse(413, "El archivo debe pesar como máximo 5 MB.");
  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!form || !(file instanceof File) || file.size === 0) return errorResponse(400, "Selecciona un archivo PDF o Word.");
  if (file.size > maxFileSize) return errorResponse(413, "El archivo debe pesar como máximo 5 MB.");
  const courseId = form.get("courseId");
  if (!isUuid(courseId)) return errorResponse(404, "Curso no encontrado");

  const text = (key: string) => form.get(key) || null;
  const number = (key: string) => (form.get(key) ? Number(form.get(key)) : null);
  const payload = {
    courseId, contentIndex: number("contentIndex"), activityTypeId: text("activityTypeId"), modality: text("modality"),
    durationMinutes: number("durationMinutes"), dueDate: text("dueDate"), totalPoints: number("totalPoints"),
    passPercent: number("passPercent"), filename: file.name, data: Buffer.from(await file.arrayBuffer()).toString("base64"),
  };
  const slot = acquireGenerationSlot(guard.owner);
  if ("error" in slot) return slot.error;
  let usedAgents = false;
  try {
    const result = await runActivityFlow("import-activity", guard.owner, payload);
    usedAgents = result.ok || !["validation", "not_found"].includes(result.code);
    return flowResponse(result, 201);
  } finally {
    slot.release(usedAgents);
  }
}
